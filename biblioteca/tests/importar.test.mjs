import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearAlmacenMemoria } from '../app/js/store/memoria.js';
import { crearCatalogo } from '../app/js/catalogo.js';
import { agruparArchivos, revisarGrupos, importarGrupos } from '../app/js/importar-carpeta.js';

const f = (ruta, contenido, mime = '') => ({ ruta, nombre: ruta.split('/').pop(), tamano: contenido.length, mime, fecha: '2026-10-01T10:00:00.000Z', blob: new Blob([contenido], { type: mime }) });
const carpeta = () => [
  f('2026-2027/Historia/Mexicas.pptx', 'pptx'),
  f('2026-2027/Historia/Mexicas.pdf', 'pdf'),
  f('2026-2027/Historia/Mexicas.png', 'png', 'image/png'),
  f('2026-2027/Historia/copia/Mexicas.pdf', 'pdf'),
  f('2026-2027/Ciencias/juego_cuerpo.html', '<p>juego</p>', 'text/html'),
  f('2026-2027/Ciencias/~$notas.docx', 'x'),
  f('2026-2027/Ciencias/vacio.txt', ''),
];

test('agrupa por carpeta y nombre, asigna roles y omite temporales', () => {
  const { grupos, omitidos } = agruparArchivos(carpeta());
  assert.equal(omitidos.length, 2);
  const mex = grupos.find(g => g.carpeta === '2026-2027/Historia');
  assert.deepEqual(mex.archivos.map(a => a.rol).sort(), ['editable', 'final', 'miniatura']);
  assert.equal(mex.tipo, 'presentacion');
  assert.equal(grupos.find(g => g.titulo === 'juego cuerpo').tipo, 'actividad_interactiva');
});

test('importa una vez; la copia idéntica y el reintento no duplican', async () => {
  const cat = crearCatalogo(crearAlmacenMemoria()); await cat.cargar();
  const r1 = agruparArchivos(carpeta());
  await revisarGrupos(cat, r1.grupos);
  const copia = r1.grupos.find(g => g.carpeta.endsWith('/copia'));
  assert.equal(copia.estado, 'ya_importado', 'la copia idéntica dentro de la carpeta no se sube dos veces');
  const res = await importarGrupos(cat, r1.grupos);
  assert.equal(res.creados.length, 2);
  assert.equal(cat.datos.recursos.length, 2);
  const mex = cat.datos.recursos.find(r => r.titulo === 'Mexicas');
  assert.equal(cat.archivosDelRecurso(mex.id).length, 3, 'editable + PDF + miniatura en un solo recurso');
  assert.equal(mex.procedencia.tipoRecurso.origen, 'inferido');
  assert.deepEqual(mex.etiquetas, ['Historia']);
  assert.equal(cat.versionesDe(mex.id)[0].estado, 'pendiente_revision');
  assert.equal(cat.archivosDelRecurso(mex.id).find(a => a.nombre === 'Mexicas.pdf').fechaArchivo, '2026-10-01T10:00:00.000Z');

  const r2 = agruparArchivos(carpeta());
  await revisarGrupos(cat, r2.grupos);
  assert.ok(r2.grupos.every(g => g.estado === 'ya_importado'));
  const res2 = await importarGrupos(cat, r2.grupos);
  assert.equal(res2.creados.length, 0);
  assert.equal(cat.datos.recursos.length, 2, 'importar de nuevo la misma carpeta no duplica');
});

test('grupo parcial: sube solo lo nuevo y anota dónde estaba lo demás', async () => {
  const cat = crearCatalogo(crearAlmacenMemoria()); await cat.cargar();
  await cat.registrarRecurso({ ficha: { titulo: 'Ya existía' }, archivos: [{ blob: new Blob(['pdf']), nombre: 'otro.pdf', rol: 'final' }] });
  const { grupos } = agruparArchivos([f('X/Mexicas.pdf', 'pdf'), f('X/Mexicas.pptx', 'pptx')]);
  await revisarGrupos(cat, grupos);
  assert.equal(grupos[0].estado, 'parcial');
  const res = await importarGrupos(cat, grupos);
  const nuevo = cat.recurso(res.creados[0].recursoId);
  assert.deepEqual(cat.archivosDelRecurso(nuevo.id).map(a => a.nombre), ['Mexicas.pptx']);
  assert.match(cat.notasDe('recurso', nuevo.id)[0].texto, /Ya existía/);
});

test('sugiere no importar trámites y datos de alumnos (desmarcados, César decide)', async () => {
  const { sugerenciaExcluir } = await import('../app/js/importar-carpeta.js');
  assert.equal(sugerenciaExcluir('2026-2027/Direccion/Oficio_comision.docx'), 'trámite administrativo');
  assert.equal(sugerenciaExcluir('2026-2027/Lista de asistencia 2A.xlsx'), 'datos de alumnos');
  assert.equal(sugerenciaExcluir('2026-2027/CTE/Minuta octubre.pdf'), 'trámite administrativo');
  assert.equal(sugerenciaExcluir('2026-2027/Calificaciones_P1.xlsx'), 'datos de alumnos');
  assert.equal(sugerenciaExcluir('2026-2027/Historia/Mexicas.pptx'), '');
  assert.equal(sugerenciaExcluir('2026-2027/Planeacion/Planeacion semana 3.docx'), '', 'una planeación es material pedagógico');
  assert.equal(sugerenciaExcluir('2026-2027/Ciencias/Actividad celula.pdf'), '', '«actividad» no es «acta»');
  const { grupos } = agruparArchivos([f('X/Oficio comision.pdf', 'a'), f('X/Juego fracciones.html', 'b')]);
  assert.equal(grupos.find(g => g.titulo === 'Oficio comision').incluir, false);
  assert.equal(grupos.find(g => g.titulo === 'Juego fracciones').incluir, undefined);
  const cat = crearCatalogo(crearAlmacenMemoria()); await cat.cargar();
  await revisarGrupos(cat, grupos);
  const res = await importarGrupos(cat, grupos);
  assert.deepEqual(res.creados.map(c => c.titulo), ['Juego fracciones']);
});
