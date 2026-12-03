// Importar una carpeta completa (Fase 5). Solo lee los archivos elegidos; no modifica nada en el equipo.
//
// Reglas:
// - Archivos del mismo material = misma carpeta + mismo nombre sin extensión
//   (p. ej. «Mexicas.pptx» y «Mexicas.pdf» → un recurso con editable + final). No se crean tres propuestas.
// - Lo que ya está en la biblioteca (misma huella SHA-256) no se vuelve a subir.
// - Repetir la importación de la misma carpeta no duplica nada (clave por huellas del grupo).
// - Todo lo deducido (tipo, etiquetas por carpeta) queda como «inferido», no confirmado.

import { sha256, normalizar } from './util.js';
import { extension, categoriaFormato } from './modelo.js';

const DUDOSOS = [/^~\$/, /\.(tmp|crdownload|part|partial|download|lnk|ini|db)$/i, /^\.DS_Store$/, /^Thumbs\.db$/i, /^desktop\.ini$/i];

export function esDudoso(nombre, tamano) {
  return tamano === 0 || DUDOSOS.some(re => re.test(nombre)) || nombre.startsWith('.');
}

// Sugerencias para NO importar (César decide; solo se desmarcan en la revisión).
// Se buscan en el nombre del archivo y de sus carpetas, sin acentos ni mayúsculas.
export const PATRONES_EXCLUIR = [
  ['datos de alumnos', /\b(lista(s)? de (asistencia|alumnos)|asistencia|calificaciones|boleta(s)?|curp|expediente(s)?|inscripcion(es)?|reinscripcion|datos (personales|de alumnos)|tutores|padres de familia|directorio|kardex|historial academico|certificado(s)?|nee|usaer|ficha (medica|de identificacion)|evidencias? de alumnos)\b/],
  ['trámite administrativo', /\b(oficio(s)?|acta(s)?|minuta(s)?|constancia(s)?|solicitud(es)?|formato(s)? (oficial|sep)|siged|sisep|siae|estadistica 911|911|plantilla de personal|nomina|incidencia(s)?|permiso(s)?|justificante(s)?|recibo(s)?|factura(s)?|comprobante(s)?|inventario|reporte (mensual|administrativo)|informe (de )?(supervision|direccion)|ruta de mejora|pemc|consejo tecnico|cte|carta compromiso|carta bajo protesta|curriculum|cv)\b/],
];

export function sugerenciaExcluir(ruta) {
  const t = normalizar(ruta).replace(/[_\-.]+/g, ' ');
  for (const [motivo, re] of PATRONES_EXCLUIR) if (re.test(t)) return motivo;
  return '';
}

const TIPO_POR_CATEGORIA = { presentacion: 'presentacion', html: 'actividad_interactiva', video: 'video', imagen: 'imagen' };

function base(nombre) {
  return nombre.replace(/\.[^.]+$/, '');
}

function titulo(nombre) {
  return base(nombre).replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim() || nombre;
}

/**
 * archivos: [{ ruta: 'Historia/Colon/Mexicas.pdf', nombre, tamano, mime, fecha, blob }]
 * Devuelve { grupos: [{ clave, carpeta, titulo, archivos: [...] }], omitidos: [{ ruta, motivo }] }
 */
export function agruparArchivos(archivos) {
  const grupos = new Map();
  const omitidos = [];
  for (const a of archivos) {
    if (esDudoso(a.nombre, a.tamano)) { omitidos.push({ ruta: a.ruta, motivo: a.tamano === 0 ? 'archivo vacío' : 'temporal o del sistema' }); continue; }
    const partes = a.ruta.split('/');
    const carpeta = partes.slice(0, -1).join('/');
    const clave = carpeta + '/' + normalizar(base(a.nombre));
    if (!grupos.has(clave)) grupos.set(clave, { clave, carpeta, titulo: titulo(a.nombre), archivos: [] });
    grupos.get(clave).archivos.push(a);
  }
  for (const g of grupos.values()) {
    const cats = g.archivos.map(a => categoriaFormato(a));
    const hayOtro = cats.some(c => c !== 'imagen');
    for (const a of g.archivos) {
      const c = categoriaFormato(a);
      a.rol = ['pptx', 'ppt', 'docx', 'doc', 'odt', 'odp', 'key', 'xlsx', 'xls', 'ods'].includes(extension(a.nombre)) ? 'editable'
        : (c === 'imagen' && hayOtro ? 'miniatura' : 'final');
    }
    const principal = g.archivos.find(a => a.rol === 'final') || g.archivos[0];
    g.sugerencia = sugerenciaExcluir(g.clave + ' ' + g.archivos.map(a => a.ruta).join(' '));
    if (g.sugerencia) g.incluir = false;
    g.tipo = TIPO_POR_CATEGORIA[categoriaFormato(principal)] || (g.archivos.some(a => categoriaFormato(a) === 'presentacion') ? 'presentacion' : '');
  }
  return { grupos: [...grupos.values()].sort((a, b) => a.clave.localeCompare(b.clave, 'es')), omitidos };
}

/** Calcula huellas y marca qué ya existe en la biblioteca. */
export async function revisarGrupos(cat, grupos, alProgresar = () => {}) {
  const existentes = new Map(cat.datos.archivos.filter(a => a.hash).map(a => [a.hash, a]));
  // Fichas que esperan su archivo (p. ej. inventario de ChatGPT): se reconocen por nombre y tamaño.
  const pendientes = new Map(cat.datos.archivos.filter(a => a.pendienteBinario && a.tamano != null).map(a => [normalizar(a.nombre) + '|' + a.tamano, a]));
  const vistos = new Map(); // hash → primera ruta en esta misma carpeta (duplicados internos)
  const total = grupos.reduce((s, g) => s + g.archivos.length, 0);
  let n = 0;
  // Primero los grupos más completos y menos profundos: así, de dos copias idénticas,
  // la que se considera «original» es la que está junto a sus demás archivos.
  const orden = [...grupos].sort((a, b) => b.archivos.length - a.archivos.length || a.carpeta.split('/').length - b.carpeta.split('/').length);
  for (const g of orden) {
    for (const a of g.archivos) {
      a.hash = a.hash || await sha256(a.blob);
      a.yaEnBiblioteca = existentes.get(a.hash) || null;
      a.repetidoEn = !a.yaEnBiblioteca && vistos.has(a.hash) ? vistos.get(a.hash) : null;
      const clavePendiente = normalizar(a.nombre) + '|' + a.tamano;
      a.completa = !a.yaEnBiblioteca && !a.repetidoEn && pendientes.has(clavePendiente) ? pendientes.get(clavePendiente) : null;
      if (a.completa) pendientes.delete(clavePendiente); // un archivo completa una sola ficha
      if (!vistos.has(a.hash)) vistos.set(a.hash, a.ruta);
      alProgresar(++n, total);
    }
    g.completan = g.archivos.filter(a => a.completa);
    g.nuevos = g.archivos.filter(a => !a.yaEnBiblioteca && !a.repetidoEn && !a.completa);
    g.estado = g.nuevos.length === 0 && g.completan.length === 0 ? 'ya_importado'
      : g.nuevos.length === 0 ? 'completa_fichas'
      : (g.nuevos.length < g.archivos.length ? 'parcial' : 'nuevo');
    // Un archivo que completa una ficha esperada es material ya reconocido: no se desmarca por su nombre.
    if (g.completan.length && !g.nuevos.length) g.incluir = undefined;
  }
  return grupos;
}

/**
 * Importa los grupos con archivos nuevos. Devuelve un reporte por grupo.
 * escuela/ciclo opcionales: contexto de origen (no fecha de aplicación).
 */
export async function importarGrupos(cat, grupos, { alProgresar = () => {} } = {}) {
  const res = { creados: [], omitidos: [], fallos: [] };
  const aImportar = grupos.filter(g => g.estado !== 'ya_importado' && g.incluir !== false);
  let i = 0;
  for (const g of grupos) if (g.estado === 'ya_importado' || g.incluir === false) res.omitidos.push({ titulo: g.titulo, motivo: g.estado === 'ya_importado' ? 'ya estaba en la biblioteca' : 'excluido' });
  for (const g of aImportar) {
    for (const a of g.completan || []) {
      try {
        await cat.completarArchivo(a.completa.id, { blob: a.blob, nombre: a.nombre, mime: a.mime, hash: a.hash, fechaArchivo: a.fecha });
        res.completados = (res.completados || 0) + 1;
      } catch (e) { res.fallos.push({ titulo: g.titulo, fallos: [{ nombre: a.nombre, error: e.message || String(e) }] }); }
    }
    if (!g.nuevos.length) { alProgresar(++i, aImportar.length); continue; }
    const clave = 'carpeta_' + (await sha256(new TextEncoder().encode(g.nuevos.map(a => a.hash).sort().join('|')).buffer)).slice(0, 32);
    const carpetas = g.carpeta.split('/').filter(Boolean);
    const evidencia = 'Importación de carpeta: ' + (g.carpeta || '(raíz)');
    try {
      const rep = await cat.registrarRecurso({
        ficha: { titulo: g.titulo, tipoRecurso: g.tipo, etiquetas: carpetas.slice(1) },
        archivos: g.nuevos.map(a => ({ blob: a.blob, nombre: a.nombre, mime: a.mime, rol: a.rol, hash: a.hash, fechaArchivo: a.fecha })),
        origen: 'inferido', evidencia, claveIdempotencia: clave,
        version: { estado: 'pendiente_revision' },
        fuentes: [{ tipo: 'carpeta', descripcion: g.carpeta || '(raíz)' }],
      });
      if (g.estado === 'parcial') {
        const ya = g.archivos.filter(a => a.yaEnBiblioteca).map(a => `${a.nombre} → ${cat.recurso(a.yaEnBiblioteca.recursoId)?.titulo}`);
        if (ya.length && !rep.repetida) await cat.agregarNota({ sobreTipo: 'recurso', sobreId: rep.recursoId, tipo: 'nota', autor: 'ia', texto: 'Al importar, estos archivos del mismo grupo ya estaban en la biblioteca: ' + ya.join('; ') });
      }
      if (rep.fallos?.length) res.fallos.push({ titulo: g.titulo, fallos: rep.fallos });
      res.creados.push({ titulo: g.titulo, recursoId: rep.recursoId, repetida: !!rep.repetida });
    } catch (e) {
      res.fallos.push({ titulo: g.titulo, fallos: [{ nombre: '(ficha)', error: e.message || String(e) }] });
    }
    alProgresar(++i, aImportar.length);
  }
  return res;
}
