// Almacén de archivos en Google Drive con una «API falsa» (sin red).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearArchivosDrive, SinTokenDrive, NOMBRE_CARPETA } from '../app/js/store/drive.js';
import { crearAlmacenMemoria } from '../app/js/store/memoria.js';
import { crearCatalogo } from '../app/js/catalogo.js';
import { driveFalso } from './apoyo/drive-falso.mjs';

test('Drive: crea su carpeta una vez, sube a ella y lee de vuelta', async () => {
  const f = driveFalso();
  const d = crearArchivosDrive({ obtenerToken: async () => 'TOKEN', pedir: f.pedir });
  const { ruta } = await d.subirArchivo('rec/ver/arc.pdf', new Blob(['hola']), { mime: 'application/pdf', nombre: 'Mexicas.pdf', recursoId: 'rec_1' });
  const { ruta: ruta2 } = await d.subirArchivo('rec/ver/arc2.png', new Blob(['png']), { nombre: 'portada.png' });
  assert.match(ruta, /^drive:arch\d+$/);
  const carpetas = [...f.archivos.values()].filter(x => x.meta.mimeType === 'application/vnd.google-apps.folder');
  assert.equal(carpetas.length, 1);
  assert.equal(carpetas[0].meta.name, NOMBRE_CARPETA);
  const sub = f.archivos.get(ruta.slice(6));
  assert.equal(sub.meta.name, 'Mexicas.pdf', 'en Drive se ve el nombre original');
  assert.deepEqual(sub.meta.parents, [[...f.archivos.keys()][0]]);
  assert.equal(await (await d.leerArchivo(ruta)).text(), 'hola');
  assert.equal(await d.existeArchivo(ruta2), true);
  assert.equal(await d.existeArchivo('drive:noexiste'), false);
  assert.equal(await d.existeArchivo('rec/ver/local.pdf'), false);
  assert.ok(f.llamadas.every(l => l.auth === 'Bearer TOKEN'));
});

test('Drive: sin permiso vigente avisa para reconectar (no falla en silencio)', async () => {
  const f = driveFalso();
  const sin = crearArchivosDrive({ obtenerToken: async () => { throw new SinTokenDrive(); }, pedir: f.pedir });
  await assert.rejects(sin.subirArchivo('x', new Blob(['a'])), /reconectar Google Drive/);
  const vencido = crearArchivosDrive({ obtenerToken: async () => 'VIEJO', pedir: f.pedir });
  await assert.rejects(vencido.leerArchivo('drive:x'), (e) => e.code === 'drive/sin-token');
});

test('catálogo + Drive: guarda con ruta drive:, y restaurar un respaldo local sube y actualiza rutas sin duplicar', async () => {
  // Biblioteca «local» con un archivo
  const local = crearCatalogo(crearAlmacenMemoria()); await local.cargar();
  await local.registrarRecurso({ ficha: { titulo: 'Rúbrica' }, archivos: [{ blob: new Blob(['contenido']), nombre: 'rubrica.pdf', rol: 'final' }] });
  const json = JSON.parse(JSON.stringify(local.exportar()));
  const blobs = new Map();
  for (const a of local.datos.archivos) blobs.set(a.ruta, await local.blobArchivo(a));
  // Biblioteca «nube»: catálogo en memoria + archivos en Drive falso
  const f = driveFalso();
  const d = crearArchivosDrive({ obtenerToken: async () => 'TOKEN', pedir: f.pedir });
  const mem = crearAlmacenMemoria();
  const nube = crearCatalogo({ ...mem, tipo: 'firebase', subirArchivo: d.subirArchivo, leerArchivo: d.leerArchivo, urlArchivo: d.urlArchivo.bind(d), existeArchivo: d.existeArchivo });
  await nube.cargar();
  const r1 = await nube.importarCatalogo(json, blobs);
  assert.equal(r1.archivosRestaurados, 1);
  const arch = nube.datos.archivos[0];
  assert.match(arch.ruta, /^drive:/);
  assert.equal(await (await nube.blobArchivo(arch)).text(), 'contenido');
  const r2 = await nube.importarCatalogo(json, blobs);
  assert.equal(r2.archivosRestaurados, 0, 'importar otra vez no vuelve a subir a Drive');
  const rep = await nube.registrarRecurso({ ficha: { titulo: 'Nuevo' }, archivos: [{ blob: new Blob(['x']), nombre: 'nuevo.html', rol: 'final' }] });
  assert.match(nube.archivosDelRecurso(rep.recursoId)[0].ruta, /^drive:/);
});
