// Respaldo e importación. El ZIP de respaldo se puede abrir SIN la app:
//   LEEME.txt, indice.csv (legible en Excel), catalogo.json y archivos/<titulo>/<version>/<nombre>.

import { escribirZip, leerZip } from './zip.js';
import { TIPOS_RECURSO, ESTADOS_VERSION, ROLES_ARCHIVO } from './modelo.js';
import { convertirInventario, esInventarioChatGPT } from './inventario-chatgpt.js';
import { sha256 } from './util.js';

const seguro = (s) => String(s || '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').replace(/\s+/g, ' ').trim().slice(0, 80) || 'sin_nombre';

function csv(filas) {
  return '﻿' + filas.map(f => f.map(v => {
    const t = String(v ?? '');
    return /[",\n;]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
  }).join(',')).join('\r\n');
}

/** Rutas legibles dentro del ZIP para cada archivo guardado. */
function rutasLegibles(cat) {
  const usados = new Set();
  const mapa = new Map();
  for (const a of cat.datos.archivos.filter(x => x.ruta)) {
    const r = cat.recurso(a.recursoId);
    const v = cat.version(a.versionId);
    let ruta = `archivos/${seguro(r?.titulo)}/v${v?.numero ?? '?'}/${seguro(a.nombre)}`;
    let n = 2;
    while (usados.has(ruta)) ruta = `archivos/${seguro(r?.titulo)}/v${v?.numero ?? '?'}/${n++}_${seguro(a.nombre)}`;
    usados.add(ruta);
    mapa.set(a.id, ruta);
  }
  return mapa;
}

/**
 * Crea el ZIP de respaldo completo. alProgresar(hechos, total) opcional.
 * Devuelve { blob, faltantes: [nombres que no se pudieron leer] }.
 */
export async function crearRespaldoZip(cat, alProgresar = () => {}) {
  const json = cat.exportar();
  const rutas = rutasLegibles(cat);
  json.rutasEnZip = Object.fromEntries(rutas);
  const entradas = [];
  const faltantes = [];
  const conRuta = cat.datos.archivos.filter(a => a.ruta);
  let i = 0;
  for (const a of conRuta) {
    try { entradas.push({ nombre: rutas.get(a.id), datos: await cat.blobArchivo(a) }); }
    catch { faltantes.push(a.nombre); }
    alProgresar(++i, conRuta.length);
  }
  const filas = [['recurso', 'tipo', 'version', 'estado_version', 'rol', 'archivo', 'formato', 'ruta_en_zip_o_enlace', 'id_recurso', 'id_version', 'id_archivo']];
  for (const a of cat.datos.archivos) {
    const r = cat.recurso(a.recursoId), v = cat.version(a.versionId);
    filas.push([r?.titulo, TIPOS_RECURSO[r?.tipoRecurso] || '', v?.numero, ESTADOS_VERSION[v?.estado] || '', ROLES_ARCHIVO[a.rol] || a.rol, a.nombre, a.formato, rutas.get(a.id) || a.url, a.recursoId, a.versionId, a.id]);
  }
  const leeme = [
    'RESPALDO DE LA BIBLIOTECA PEDAGÓGICA',
    `Creado: ${json.exportadoEn}`,
    '',
    'Este archivo se puede usar sin la aplicación:',
    '- indice.csv: lista de todos los archivos con su recurso, versión y estado (se abre en Excel).',
    '- archivos/: los archivos originales, por recurso y número de versión.',
    '- catalogo.json: todas las fichas, versiones, relaciones, temas, usos, notas y criterios.',
    '',
    'Para restaurar: en la biblioteca, Respaldo › Importar, y elegir este ZIP.',
    faltantes.length ? `\nATENCIÓN: ${faltantes.length} archivo(s) no se pudieron leer y no están en este respaldo:\n- ${faltantes.join('\n- ')}` : '',
  ].join('\r\n');
  entradas.unshift(
    { nombre: 'LEEME.txt', datos: new Blob([leeme]) },
    { nombre: 'indice.csv', datos: new Blob([csv(filas)]) },
    { nombre: 'catalogo.json', datos: new Blob([JSON.stringify(json, null, 2)]) },
  );
  return { blob: await escribirZip(entradas), faltantes };
}

/**
 * Importa un archivo elegido por César: catálogo (JSON o ZIP de respaldo) o paquete de publicación (ZIP o JSON).
 * Devuelve { tipo: 'catalogo' | 'paquete', reporte }.
 */
export async function importarArchivo(cat, archivo) {
  const nombre = archivo.name || '';
  if (/\.json$/i.test(nombre)) {
    const json = JSON.parse(await archivo.text());
    if (json.formato === 'biblioteca-catalogo/1') return { tipo: 'catalogo', reporte: await cat.importarCatalogo(json) };
    if (json.formato === 'biblioteca-paquete/1') return { tipo: 'paquete', reporte: await cat.importarPaquete(json, new Map()) };
    if (esInventarioChatGPT(json)) return importarInventario(cat, json, new Map());
    throw new Error('JSON sin formato reconocido (se esperaba biblioteca-catalogo/1, biblioteca-paquete/1 o un inventario de ChatGPT)');
  }
  const contenido = await leerZip(archivo);
  const nombreInv = [...contenido.keys()].filter(k => /(^|\/)inventario\.json$/i.test(k)).sort((a, b) => a.length - b.length)[0];
  if (nombreInv && !contenido.has('catalogo.json')) {
    const inv = JSON.parse(await contenido.get(nombreInv).text());
    if (esInventarioChatGPT(inv)) {
      const pref = nombreInv.slice(0, nombreInv.length - 'inventario.json'.length); // ZIP con carpeta raíz
      const contenidoRel = new Map([...contenido].filter(([k]) => k.startsWith(pref)).map(([k, v]) => [k.slice(pref.length), v]));
      const basura = (k) => /\/$/.test(k) || /(^|\/)(__MACOSX\/|\.DS_Store$|Thumbs\.db$|desktop\.ini$)/i.test(k);
      const conCarpeta = [...contenidoRel.keys()].some(k => /^archivos\//i.test(k) && !basura(k));
      // Con carpeta «archivos/» solo cuenta lo que está dentro; sin ella, todo menos los metadatos de la raíz.
      const resto = new Map([...contenidoRel].filter(([k]) => k !== 'inventario.json' && !basura(k) &&
        (conCarpeta ? /^archivos\//i.test(k) : !(!k.includes('/') && /\.(csv|md|txt)$/i.test(k)))));
      return importarInventario(cat, inv, resto);
    }
  }
  if (contenido.has('catalogo.json')) {
    const json = JSON.parse(await contenido.get('catalogo.json').text());
    const blobs = new Map();
    for (const [id, rutaZip] of Object.entries(json.rutasEnZip || {})) {
      const a = (json.archivos || []).find(x => x.id === id);
      if (a && contenido.has(rutaZip)) blobs.set(a.ruta, contenido.get(rutaZip));
    }
    return { tipo: 'catalogo', reporte: await cat.importarCatalogo(json, blobs) };
  }
  const nombreManifest = [...contenido.keys()].find(k => /(^|\/)manifest\.json$/.test(k));
  if (nombreManifest) {
    const base = nombreManifest.slice(0, -'manifest.json'.length);
    const manifest = JSON.parse(await contenido.get(nombreManifest).text());
    const porNombre = new Map();
    for (const [k, v] of contenido) if (k.startsWith(base) && k !== nombreManifest) porNombre.set(k.slice(base.length), v);
    return { tipo: 'paquete', reporte: await cat.importarPaquete(manifest, porNombre) };
  }
  throw new Error('El ZIP no contiene catalogo.json ni manifest.json');
}

const base = (k) => k.split('/').pop();
const normNombre = (n) => String(n || '').normalize('NFC').trim().toLowerCase();

/**
 * Inventario de ChatGPT (JSON solo, o ZIP con inventario.json + archivos): crea las fichas
 * (todo «pendiente de revisión», sin duplicar) y, si vienen los archivos, los pone en su ficha.
 * Emparejamiento, del más seguro al menos: carpeta o prefijo con el ID del inventario
 * (archivos/GEO01-01/…, GEO01-01__nombre.png) → SHA-256 declarado → mismo nombre y mismo tamaño.
 * Un archivo del ZIP que no empareja con ninguna ficha se informa; no se crea nada a ciegas.
 */
async function importarInventario(cat, inv, entradas) {
  const { catalogo, reporte: conv } = convertirInventario(inv);
  const rep = await cat.importarCatalogo(catalogo);
  const r = { ...rep, recursos: conv.recursos, dudas: conv.dudas || [], completados: [], yaTenian: 0, sinFicha: [], fallos: [], pendientes: 0 };
  const shaInv = new Map((inv.archivos || []).filter(a => a.sha256).map(a => [a.id, String(a.sha256).toLowerCase()]));
  const deCatalogo = new Set(catalogo.archivos.map(a => a.id));
  const fichas = cat.datos.archivos.filter(a => deCatalogo.has(a.id));
  const usadas = new Set();
  const porId = new Map(fichas.filter(a => a.inventarioId).map(a => [a.inventarioId, a]));

  for (const [k, blob] of entradas) {
    let a = null;
    const partes = k.split('/');
    for (const p of partes.slice(0, -1)) if (porId.has(p)) a = porId.get(p);
    if (!a) {
      const m = /^([A-Za-z0-9][A-Za-z0-9_.-]*?)(?:__| - )/.exec(base(k));
      if (m && porId.has(m[1])) a = porId.get(m[1]);
    }
    if (!a && shaInv.size) {
      const h = await sha256(blob);
      for (const f of fichas) if (shaInv.get(f.inventarioId) === h) { a = f; break; }
    }
    if (!a) {
      const n = normNombre(base(k));
      const candidatos = fichas.filter(f => !usadas.has(f.id) && normNombre(f.nombre) === n && (f.tamano == null || f.tamano === blob.size));
      if (candidatos.length === 1) a = candidatos[0];
    }
    if (!a || usadas.has(a.id)) { r.sinFicha.push(k); continue; }
    usadas.add(a.id);
    const actual = cat.datos.archivos.find(x => x.id === a.id);
    if (!actual?.pendienteBinario) { r.yaTenian++; continue; }
    try {
      await cat.completarArchivo(a.id, { blob, nombre: a.nombre });
      r.completados.push(a.nombre);
    } catch (e) { r.fallos.push(`${a.nombre}: ${e.message}`); }
  }
  r.pendientes = cat.datos.archivos.filter(x => deCatalogo.has(x.id) && x.pendienteBinario).length;
  return { tipo: 'inventario', reporte: r };
}
