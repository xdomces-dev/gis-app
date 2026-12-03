#!/usr/bin/env node
// Convierte un inventario hecho en ChatGPT (schema_version 1.0: bloques, archivos, miembros_zip, relaciones)
// al formato de catálogo de la biblioteca (biblioteca-catalogo/1), para importarlo en la app:
// Respaldo › Importar.
//
// Reglas (de las instrucciones del propio inventario y de docs/biblioteca/BIBLIOTECARIO.md):
// - El inventario NO trae los archivos: cada archivo queda como ENLACE PRIVADO a ChatGPT con
//   «pendienteBinario: true». No se simula que estén guardados.
// - Nada queda aprobado: todas las versiones «pendiente de revisión»; todo lo clasificado, con origen «ia».
// - Fechas, grados y escuela no se inventan: lo desconocido queda vacío. La escuela y el ciclo del
//   inventario son contextuales (no prueban aplicación): van a la colección y a una nota, no a «usos».
// - IDs deterministas a partir de library_file_id → importar dos veces no duplica.
// - Las coincidencias SHA-256 solo prueban bytes idénticos.
//
// Uso:  node herramientas/inventario-chatgpt.mjs inventario.json --salida <carpeta privada>
// Genera: catalogo-<lote>.json (para importar) y simulacion.md (qué se creará y qué queda pendiente).

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { createHash } from 'node:crypto';
import { dentroDeRepoPublico } from './inventario.mjs';

const hoy = () => new Date().toISOString().slice(0, 10);
const corto = (s) => createHash('sha1').update(String(s)).digest('hex').slice(0, 12);

const TIPO = {
  presentacion: 'presentacion', portada_cuadernillo: 'cuadernillo_impreso', apunte_recortable: 'recortable',
  cuadernillo: 'cuadernillo_impreso', infografia: 'imagen', imagen: 'imagen',
};

function titulo(nombre) {
  return String(nombre).replace(/\.[^.]+$/, '').replace(/\(\d+\)$/, '').replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function clave(nombre) {
  return titulo(nombre).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/^vista previa\s+/, '').replace(/[^a-z0-9]+/g, ' ').trim();
}

function tipoDe(a) {
  if (TIPO[a.tipo_propuesto]) return TIPO[a.tipo_propuesto];
  if (a.tipo_propuesto === 'paquete' && /cuadernillo/i.test(a.nombre_archivo)) return 'cuadernillo_impreso';
  if (/infograf/i.test(a.nombre_archivo)) return 'imagen';
  return '';
}

function rolDe(a) {
  if (a.tipo_propuesto === 'vista_previa') return 'vista_previa';
  if (a.formato === 'pptx') return 'editable';
  return 'final';
}

/**
 * inv: objeto del inventario. Devuelve { catalogo, reporte }.
 * opciones.lote: nombre corto del lote (por defecto, hash del contenido).
 */
export function convertirInventario(inv, { lote = '', fecha = hoy() } = {}) {
  if (!inv || !Array.isArray(inv.archivos) || !Array.isArray(inv.bloques)) throw new Error('No parece un inventario (faltan bloques/archivos)');
  if (inv.archivos_binarios_incluidos) throw new Error('Este convertidor es para inventarios sin binarios');
  lote = lote || corto(JSON.stringify(inv.archivos.map(a => a.library_file_id)));
  const porId = new Map(inv.archivos.map(a => [a.id, a]));
  const miembrosPorPadre = new Map();
  for (const m of inv.miembros_zip || []) {
    if (!miembrosPorPadre.has(m.archivo_padre_id)) miembrosPorPadre.set(m.archivo_padre_id, []);
    miembrosPorPadre.get(m.archivo_padre_id).push(m);
  }
  const ids = { rec: (k) => 'rec_inv_' + corto(k), ver: (k) => 'ver_inv_' + corto(k), arc: (a) => 'arc_inv_' + corto(a.library_file_id), col: (b) => 'col_inv_' + corto(b) };
  const evidencia = (a) => `Inventario ChatGPT (lote ${lote}): ${a.clasificacion_confirmada ? 'clasificación revisada por ChatGPT' : 'clasificación propuesta'}; ${a.estado_revision || 'sin revisión'}`;

  // 1) Agrupar archivos en recursos.
  //    a) Relaciones explícitas: variantes → versiones del mismo recurso; componentes/caras → archivos de una versión.
  //    b) «Vista previa de X» → misma versión que X (si X existe en el mismo bloque).
  //    c) Lo demás: un recurso por archivo.
  const grupoDe = new Map(); // archivoId → { clave, versionDe }
  const grupos = new Map();  // clave → { archivos: [[archivo, numVersion]] }
  const asignar = (id, claveG, version) => {
    if (!porId.has(id) || grupoDe.has(id)) return;
    grupoDe.set(id, claveG);
    if (!grupos.has(claveG)) grupos.set(claveG, { archivos: [] });
    grupos.get(claveG).archivos.push([porId.get(id), version]);
  };
  const decisiones = [];
  for (const r of inv.relaciones || []) {
    const m = (r.miembros || []).filter(id => porId.has(id));
    if (m.length < 2) continue;
    const claveG = 'rel:' + m.join('+');
    if (/variante/.test(r.tipo)) { m.forEach((id, i) => asignar(id, claveG, i + 1)); decisiones.push(`${m.join(', ')}: variantes → un recurso con ${m.length} versiones (${r.evidencia || r.tipo}).`); }
    else if (/componentes|caras/.test(r.tipo)) { m.forEach(id => asignar(id, claveG, 1)); decisiones.push(`${m.join(', ')}: ${r.tipo} → un recurso con ${m.length} archivos.`); }
  }
  const principales = inv.archivos.filter(a => a.tipo_propuesto !== 'vista_previa');
  for (const a of principales) asignar(a.id, 'arc:' + a.id, 1);
  // Vista previa → el archivo principal del mismo bloque cuyo nombre contiene TODAS sus palabras.
  // Si hay más de un candidato no se adivina: queda como recurso aparte y se anota la duda.
  const palabras = (n) => new Set(clave(n).split(' ').filter(Boolean));
  const dudas = [];
  for (const v of inv.archivos.filter(a => a.tipo_propuesto === 'vista_previa')) {
    const pv = palabras(v.nombre_archivo);
    const candidatos = principales.filter(p => p.bloque_id === v.bloque_id && [...pv].every(w => palabras(p.nombre_archivo).has(w)));
    if (candidatos.length === 1) {
      const objetivo = candidatos[0];
      asignar(v.id, grupoDe.get(objetivo.id), grupos.get(grupoDe.get(objetivo.id)).archivos.find(([x]) => x.id === objetivo.id)[1]);
      decisiones.push(`${v.id} (${v.nombre_archivo}) es vista previa de ${objetivo.id} (${objetivo.nombre_archivo}): mismo recurso.`);
    } else {
      asignar(v.id, 'arc:' + v.id, 1);
      if (candidatos.length > 1) dudas.push(`${v.id} (${v.nombre_archivo}) podría ser vista previa de ${candidatos.map(c => c.id).join(' o ')}: se dejó aparte para que César decida.`);
    }
  }

  // 2) Construir catálogo.
  const cat = { formato: 'biblioteca-catalogo/1', modelo: 1, exportadoEn: new Date().toISOString(), almacen: 'inventario-chatgpt', recursos: [], versiones: [], archivos: [], temas: [], colecciones: [], contextos: [], notas: [], importaciones: [], criterios: [], secuencias: [] };
  for (const b of inv.bloques) {
    const escuelas = [...new Set(inv.archivos.filter(a => a.bloque_id === b.id).map(a => a.escuela_contextual).filter(Boolean))];
    const ciclos = [...new Set(inv.archivos.filter(a => a.bloque_id === b.id).map(a => a.ciclo_escolar).filter(Boolean))];
    cat.colecciones.push({ id: ids.col(b.id), nombre: b.nombre, tipo: 'proyecto', descripcion: `Bloque ${b.id} del inventario de ChatGPT. Escuela y ciclo son contextuales (no prueban aplicación en clase).`, escuela: escuelas.join(', '), ciclos, creadoEn: new Date().toISOString() });
  }
  const reporte = { recursos: 0, versiones: 0, archivos: 0, pendientesBinario: 0, conGrados: 0, sinTipo: 0, decisiones, dudas };
  for (const [k, g] of grupos) {
    const lista = g.archivos;
    const principal = lista.find(([a]) => a.tipo_propuesto !== 'vista_previa')?.[0] || lista[0][0];
    const recId = ids.rec(k);
    const tipo = tipoDe(principal);
    const grados = [...new Set(lista.flatMap(([a]) => (a.grados_confirmados || []).map(String)))].filter(x => ['1', '2', '3'].includes(x));
    const asignaturas = [...new Set(lista.flatMap(([a]) => a.asignaturas_confirmadas || []))];
    const campos = [...new Set(lista.flatMap(([a]) => a.campos_formativos || []))];
    const usos = [...new Set(lista.flatMap(([a]) => a.usos_confirmados || []))];
    const procedencia = {};
    const dato = () => ({ origen: 'ia', evidencia: evidencia(principal), fecha });
    if (tipo) procedencia.tipoRecurso = dato(); else reporte.sinTipo++;
    if (grados.length) { procedencia.grados = dato(); reporte.conGrados++; }
    if (asignaturas.length) procedencia.asignaturas = dato();
    if (campos.length) procedencia.camposFormativos = dato();
    if (usos.length) procedencia.usos = dato();
    procedencia.coleccionIds = dato();
    cat.recursos.push({
      id: recId, titulo: titulo(principal.nombre_archivo), descripcion: '', tipoRecurso: tipo,
      usos, grados, asignaturas, camposFormativos: campos, temaIds: [], coleccionIds: [ids.col(principal.bloque_id)],
      modalidades: [], gradualidad: '', etiquetas: [], versionElegidaId: null, versionRecomendadaId: null, archivado: false,
      procedencia, fuentes: [{ tipo: 'inventario-chatgpt', descripcion: `${principal.origen_descripcion || ''} · fuentes: ${(principal.fuentes_inventario || []).join(', ')}`.trim(), herramienta: 'chatgpt' }],
      creadoEn: new Date().toISOString(), actualizadoEn: new Date().toISOString(), modelo: 1,
    });
    reporte.recursos++;
    const versiones = [...new Set(lista.map(([, n]) => n))].sort((a, b) => a - b);
    const verIds = new Map();
    for (const n of versiones) {
      const vid = ids.ver(k + '#' + n);
      verIds.set(n, vid);
      cat.versiones.push({
        id: vid, recursoId: recId, numero: n, etiqueta: lista.filter(([, m]) => m === n).map(([a]) => a.id).join(' + '),
        relacion: n === 1 ? 'original' : 'correccion', origenVersionIds: n === 1 ? [] : [verIds.get(n - 1)],
        consigna: '', cambios: n === 1 ? '' : 'Variante con cambios según el inventario (sin aprobación).', notas: '',
        estado: 'pendiente_revision', evidenciasEstado: [], creadaPor: 'ia', creadoEn: new Date().toISOString(),
      });
      reporte.versiones++;
    }
    for (const [a, n] of lista) {
      const miembros = (miembrosPorPadre.get(a.id) || []).map(m => ({ id: m.id, nombre: m.nombre_interno, bytes: m.bytes, sha256: m.sha256, formato: m.formato, uso: m.uso_confirmado || '' }));
      cat.archivos.push({
        id: ids.arc(a), versionId: verIds.get(n), recursoId: recId, rol: rolDe(a), nombre: a.nombre_archivo,
        formato: String(a.formato || '').toUpperCase(), mime: '', tamano: a.bytes ?? null, hash: '', ruta: '',
        url: a.url_fuente_privada || '', fechaArchivo: a.fecha_creacion_material || '',
        pendienteBinario: true, enlacePrivado: 'ChatGPT', libraryFileId: a.library_file_id, inventarioId: a.id,
        miembrosZip: miembros, creadoEn: new Date().toISOString(),
      });
      reporte.archivos++; reporte.pendientesBinario++;
      const notas = [...(a.notas || [])];
      if (a.escuela_contextual || a.ciclo_escolar) notas.push(`Contexto según el inventario: ${[a.escuela_contextual, a.ciclo_escolar].filter(Boolean).join(', ')} (${a.evidencia_ciclo || 'sin evidencia de aplicación'}).`);
      if (a.estado_revision) notas.push(`Revisión en el inventario (${a.id}): ${a.estado_revision}.`);
      for (const t of notas) {
        const id = 'nota_inv_' + corto(recId + t); // misma nota en la misma ficha = una sola vez
        if (!cat.notas.some(n => n.id === id)) cat.notas.push({ id, sobreTipo: 'recurso', sobreId: recId, texto: t, tipo: 'nota', autor: 'ia', fecha: new Date().toISOString() });
      }
      if (!a.url_fuente_privada) reporte.dudas.push(`${a.id} (${a.nombre_archivo}) no tiene enlace de origen.`);
    }
  }
  for (const r of inv.relaciones || []) {
    if (r.tipo === 'contenido_identico_sha256') decisiones.push(`${r.miembros.join(' = ')}: mismos bytes (SHA-256); se conservan ambos dentro de su ZIP, no se fusionan.`);
  }
  cat.importaciones.push({ id: 'inv_chatgpt_' + lote, estado: 'completa', origen: 'ia', fecha: new Date().toISOString(), reporte: { recursos: reporte.recursos, archivos: reporte.archivos, nota: 'Solo fichas y enlaces; archivos pendientes de traer.' } });
  return { catalogo: cat, reporte, lote };
}

export function simulacionMarkdown({ reporte, lote }, inv) {
  const l = [
    `# Simulación de importación — inventario ChatGPT (lote ${lote})`, '',
    `Alcance declarado: ${inv.alcance || '—'}`, '',
    `- Recursos a crear: **${reporte.recursos}** (de ${inv.archivos.length} archivos principales)`,
    `- Versiones: ${reporte.versiones} — todas «pendiente de revisión»; ninguna aprobada`,
    `- Archivos: ${reporte.archivos} — **todos con el archivo pendiente** (solo enlace privado a ChatGPT)`,
    `- Recursos con grados indicados en el inventario: ${reporte.conGrados}; sin tipo claro: ${reporte.sinTipo}`,
    `- Colecciones (bloques): ${inv.bloques.map(b => b.nombre).join('; ')}`, '',
    '## Decisiones de agrupación', '', ...reporte.decisiones.map(d => '- ' + d), '',
    ...(reporte.dudas.length ? ['## Dudas (se dejaron sin decidir)', '', ...reporte.dudas.map(d => '- ' + d), ''] : []),
    '## Pendientes', '', ...(inv.pendientes || []).map(p => '- ' + p),
    '- Traer los archivos: descargarlos de ChatGPT y usar «Importar carpeta»; la app los reconoce por nombre y tamaño y los pone en su ficha.', '',
    'Importar dos veces este catálogo no duplica nada (IDs estables por library_file_id).',
  ];
  return l.join('\n') + '\n';
}

const esPrincipal = process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname);
if (esPrincipal) {
  const args = process.argv.slice(2);
  const entrada = args.find(a => !a.startsWith('--'));
  const i = args.indexOf('--salida');
  const salida = i >= 0 ? args[i + 1] : '';
  if (!entrada || !salida) { console.log('Uso: node herramientas/inventario-chatgpt.mjs inventario.json --salida <carpeta privada>'); process.exit(1); }
  if (dentroDeRepoPublico(resolve(salida))) { console.error('La salida está dentro del repositorio público. Elige una carpeta privada.'); process.exit(1); }
  const inv = JSON.parse(readFileSync(entrada, 'utf8'));
  const r = convertirInventario(inv);
  mkdirSync(salida, { recursive: true });
  const archivo = join(salida, `catalogo-inventario-${r.lote}.json`);
  writeFileSync(archivo, JSON.stringify(r.catalogo, null, 2));
  writeFileSync(join(salida, 'simulacion.md'), simulacionMarkdown(r, inv));
  console.log(simulacionMarkdown(r, inv));
  console.log('Catálogo para importar:', archivo);
}
