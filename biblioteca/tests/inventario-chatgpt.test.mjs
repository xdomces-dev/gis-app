import { test } from 'node:test';
import assert from 'node:assert/strict';
import { convertirInventario, simulacionMarkdown } from '../herramientas/inventario-chatgpt.mjs';
import { crearAlmacenMemoria } from '../app/js/store/memoria.js';
import { crearCatalogo } from '../app/js/catalogo.js';
import { agruparArchivos, revisarGrupos, importarGrupos } from '../app/js/importar-carpeta.js';

// Inventario ficticio con la misma forma que el de ChatGPT (schema_version 1.0).
const a = (id, nombre, extra = {}) => ({
  id, library_file_id: 'libfile_' + id, nombre_archivo: nombre, bloque_id: id.startsWith('G') ? 'GEO-01' : 'LEN-01',
  formato: nombre.split('.').pop(), tipo_propuesto: 'imagen_por_clasificar', clasificacion_confirmada: false,
  ciclo_escolar: '2026-2027', evidencia_ciclo: 'Contexto docente; aplicación por confirmar', escuela_contextual: 'Escuela X',
  asignaturas_confirmadas: [], campos_formativos: [], grados_confirmados: [], fecha_registro_fuente: '2026-11-27T10:00:00Z',
  fecha_creacion_material: null, fecha_aplicacion: null, bytes: 100, estado_revision: 'Localizado', estado_aprobacion: 'pendiente_de_verificar',
  origen_descripcion: 'Generado', herramienta_origen: null, url_fuente_privada: 'https://chatgpt.com/library?file_id=libfile_' + id,
  url_descarga_directa: null, firebase_storage_path: null, estado_importacion: 'no_importado', usos_confirmados: [], fuentes_inventario: ['libfile_x'], notas: [], ...extra,
});
const inv = () => ({
  schema_version: '1.0', alcance: 'prueba', archivos_binarios_incluidos: false,
  bloques: [{ id: 'GEO-01', nombre: 'Diversidad cultural' }, { id: 'LEN-01', nombre: 'Diversidad lingüística' }],
  archivos: [
    a('G1', 'Diversidad_cultural_15_culturas.pptx', { tipo_propuesto: 'presentacion', clasificacion_confirmada: true, grados_confirmados: [1, 2, 3], bytes: 600 }),
    a('G2', 'Diversidad_cultural_15_culturas_v2.pptx', { tipo_propuesto: 'presentacion', bytes: 650 }),
    a('G3', 'Portada.png', { tipo_propuesto: 'portada_cuadernillo' }),
    a('G4', 'Pagina 1.png', { bytes: 101 }),
    a('L1', 'Diccionario_Lexico.pptx', { tipo_propuesto: 'presentacion', bytes: 700 }),
    a('L2', 'Vista_previa_Diccionario_Lexico.png', { tipo_propuesto: 'vista_previa', bytes: 55 }),
    a('L3', 'Cuadernillo_Diccionario.zip', { tipo_propuesto: 'paquete', bytes: 900 }),
  ],
  miembros_zip: [{ id: 'L3-M01', archivo_padre_id: 'L3', nombre_interno: '01.png', bytes: 10, sha256: 'ab', formato: 'png', uso_confirmado: 'imprimir' }],
  relaciones: [
    { tipo: 'variantes_con_cambios', miembros: ['G1', 'G2'], evidencia: 'cambios textuales; no aprobación' },
    { tipo: 'componentes_cuadernillo', miembros: ['G3', 'G4'] },
  ],
  pendientes: ['Traer archivos'],
});

test('convierte sin aprobar nada ni inventar datos', () => {
  const { catalogo: c, reporte } = convertirInventario(inv(), { lote: 't' });
  assert.equal(reporte.recursos, 4, 'variantes juntas, cuadernillo junto, vista previa con su pptx, zip');
  assert.ok(c.versiones.every(v => v.estado === 'pendiente_revision' && v.creadaPor === 'ia'));
  assert.ok(c.archivos.every(x => x.pendienteBinario && !x.ruta && x.url.startsWith('https://chatgpt.com/')));
  const pres = c.recursos.find(r => r.titulo.startsWith('Diversidad cultural 15 culturas'));
  assert.equal(c.versiones.filter(v => v.recursoId === pres.id).length, 2, 'las variantes son versiones');
  assert.deepEqual(pres.grados, ['1', '2', '3']);
  assert.equal(pres.procedencia.grados.origen, 'ia');
  const dicc = c.recursos.find(r => r.titulo === 'Diccionario Lexico');
  assert.deepEqual(c.archivos.filter(x => x.recursoId === dicc.id).map(x => x.rol).sort(), ['editable', 'vista_previa']);
  assert.equal(c.archivos.find(x => x.inventarioId === 'L3').miembrosZip.length, 1);
  assert.equal(c.contextos.length, 0, 'escuela/ciclo contextuales no se convierten en usos en clase');
  assert.ok(c.recursos.every(r => r.coleccionIds.length === 1));
  assert.match(simulacionMarkdown({ reporte, lote: 't' }, inv()), /ninguna aprobada/);
});

test('importar dos veces no duplica; el archivo real completa su ficha sin crear otra', async () => {
  const cat = crearCatalogo(crearAlmacenMemoria()); await cat.cargar();
  const { catalogo } = convertirInventario(inv(), { lote: 't' });
  const r1 = await cat.importarCatalogo(JSON.parse(JSON.stringify(catalogo)));
  const r2 = await cat.importarCatalogo(JSON.parse(JSON.stringify(catalogo)));
  assert.ok(r1.nuevos > 0);
  assert.equal(r2.nuevos, 0);
  assert.equal(cat.archivosPendientes().length, 7);
  const n = cat.datos.recursos.length;
  // César descarga de ChatGPT el pptx (mismo nombre y tamaño) y otro archivo nuevo.
  const f = (ruta, bytes) => ({ ruta, nombre: ruta.split('/').pop(), tamano: bytes, mime: '', fecha: '', blob: new Blob(['x'.repeat(bytes)]) });
  const { grupos } = agruparArchivos([f('Descargas/Diccionario_Lexico.pptx', 700), f('Descargas/Nuevo juego.html', 40)]);
  await revisarGrupos(cat, grupos);
  assert.equal(grupos.find(g => g.titulo === 'Diccionario Lexico').estado, 'completa_fichas');
  const res = await importarGrupos(cat, grupos);
  assert.equal(res.completados, 1);
  assert.equal(cat.datos.recursos.length, n + 1, 'solo el archivo nuevo crea recurso');
  const completado = cat.datos.archivos.find(x => x.nombre === 'Diccionario_Lexico.pptx');
  assert.equal(completado.pendienteBinario, false);
  assert.ok(completado.ruta && completado.urlFuente.startsWith('https://chatgpt.com/'));
  assert.equal((await (await cat.blobArchivo(completado)).text()).length, 700);
  assert.equal(cat.archivosPendientes().length, 6);
  await assert.rejects(cat.completarArchivo(completado.id, { blob: new Blob(['y']) }), /ya tiene/);
});

test('Respaldo › Importar: ZIP de ChatGPT con inventario.json + archivos crea fichas y les pone su archivo', async () => {
  const { escribirZip } = await import('../app/js/zip.js');
  const { importarArchivo } = await import('../app/js/respaldo.js');
  const cat = crearCatalogo(crearAlmacenMemoria()); await cat.cargar();
  const enc = (t) => new TextEncoder().encode(t);
  const zipBlob = await escribirZip([
    { nombre: 'Lote 1/inventario.json', datos: enc(JSON.stringify(inv())) },
    { nombre: 'Lote 1/LEEME.md', datos: enc('notas') },
    { nombre: 'Lote 1/archivos/G1/Diversidad_cultural_15_culturas.pptx', datos: enc('x'.repeat(600)) }, // por carpeta con ID
    { nombre: 'Lote 1/archivos/L1__Diccionario_Lexico.pptx', datos: enc('y'.repeat(700)) },              // por prefijo con ID
    { nombre: 'Lote 1/archivos/Portada.png', datos: enc('z'.repeat(100)) },                              // por nombre y tamaño
    { nombre: 'Lote 1/archivos/Pagina 1.png', datos: enc('w'.repeat(5)) },                               // tamaño distinto: no se adivina
    { nombre: 'Lote 1/archivos/Otro.pdf', datos: enc('q') },
  ]);
  const f = new File([zipBlob], 'Biblioteca_ChatGPT_lote1.zip');
  const { tipo, reporte: r } = await importarArchivo(cat, f);
  assert.equal(tipo, 'inventario');
  assert.equal(r.completados.length, 3);
  assert.deepEqual(r.sinFicha.sort(), ['archivos/Otro.pdf', 'archivos/Pagina 1.png']);
  assert.equal(r.pendientes, 4);
  assert.ok(cat.datos.versiones.every(v => v.estado === 'pendiente_revision'));
  const g1 = cat.datos.archivos.find(x => x.inventarioId === 'G1');
  assert.equal((await (await cat.blobArchivo(g1)).text()).length, 600);
  // Repetir el mismo ZIP no duplica ni vuelve a subir.
  const n = { rec: cat.datos.recursos.length, arc: cat.datos.archivos.length };
  const { reporte: r2 } = await importarArchivo(cat, new File([zipBlob], 'Biblioteca_ChatGPT_lote1.zip'));
  assert.equal(r2.nuevos, 0);
  assert.equal(r2.completados.length, 0);
  assert.equal(r2.yaTenian, 3);
  assert.deepEqual({ rec: cat.datos.recursos.length, arc: cat.datos.archivos.length }, n);
  // También acepta el inventario.json solo (sin archivos).
  const cat2 = crearCatalogo(crearAlmacenMemoria()); await cat2.cargar();
  const solo = await importarArchivo(cat2, new File([JSON.stringify(inv())], 'inventario.json'));
  assert.equal(solo.tipo, 'inventario');
  assert.equal(cat2.archivosPendientes().length, 7);
});
