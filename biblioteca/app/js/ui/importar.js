// Pantalla «Importar carpeta»: elegir una carpeta, revisar qué se agregará y confirmar.
import { h, poner, fmtBytes } from '../util.js';
import { TIPOS_RECURSO, ROLES_ARCHIVO } from '../modelo.js';
import { agruparArchivos, revisarGrupos, importarGrupos } from '../importar-carpeta.js';
import { intentar, toast, chip } from './comun.js';

let estado = null; // { grupos, omitidos } de la carpeta elegida (sobrevive a los repintados)
let resultado = null;

export function vistaImportar(cat, contenedor) {
  const input = h('input', { type: 'file', multiple: true, 'aria-label': 'Elegir carpeta' });
  input.webkitdirectory = true;
  const progreso = h('progress', { max: 1, value: 0, hidden: true });
  const aviso = h('p', { class: 'tenue', role: 'status' });

  input.addEventListener('change', async () => {
    const files = [...input.files];
    if (!files.length) return;
    resultado = null;
    aviso.textContent = `Leyendo ${files.length} archivo(s) y calculando huellas…`;
    progreso.hidden = false;
    const lista = files.map(f => ({ ruta: f.webkitRelativePath || f.name, nombre: f.name, tamano: f.size, mime: f.type, fecha: f.lastModified ? new Date(f.lastModified).toISOString() : '', blob: f }));
    const r = agruparArchivos(lista);
    await intentar(() => revisarGrupos(cat, r.grupos, (i, n) => { progreso.max = n || 1; progreso.value = i; }));
    progreso.hidden = true;
    estado = r;
    vistaImportar(cat, contenedor);
  });

  const cuerpo = [];
  if (estado) {
    const nuevos = estado.grupos.filter(g => g.estado !== 'ya_importado');
    const completan = estado.grupos.reduce((s, g) => s + (g.completan?.length || 0), 0);
    const ya = estado.grupos.length - nuevos.length;
    const btn = h('button', { class: 'btn btn-primario', type: 'button' }, `Importar ${nuevos.filter(g => g.incluir !== false).length} material(es)`);
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      progreso.hidden = false;
      aviso.textContent = 'Importando… no cierres esta pestaña.';
      const r = await intentar(() => importarGrupos(cat, estado.grupos, { alProgresar: (i, n) => { progreso.max = n || 1; progreso.value = i; } }));
      if (r) { resultado = r; estado = null; toast(`${r.creados.length} material(es) importados${r.fallos.length ? `, ${r.fallos.length} con fallos` : ''}`, r.fallos.length ? 'error' : 'ok'); }
      vistaImportar(cat, contenedor);
    });
    cuerpo.push(
      h('div', { class: 'bloque' },
        h('h2', {}, 'Revisión antes de importar'),
        completan ? h('p', {}, h('strong', {}, `${completan} archivo(s) son los que faltaban en fichas ya registradas`), ' (por ejemplo, del inventario de ChatGPT): se guardarán en esas fichas, sin crear duplicados.') : null,
        h('p', {}, `${estado.grupos.length} material(es) encontrados: ${nuevos.length} nuevos o con archivos nuevos, ${ya} ya estaban en la biblioteca. ${estado.omitidos.length} archivo(s) omitidos (temporales, vacíos o del sistema).`),
        estado.grupos.some(g => g.sugerencia && g.estado !== 'ya_importado') ? h('p', { class: 'aviso-mini' }, `${estado.grupos.filter(g => g.sugerencia && g.estado !== 'ya_importado').length} material(es) parecen trámites administrativos o tienen datos de alumnos: quedaron desmarcados. Revísalos; si alguno sí es material de clase, márcalo.`) : null,
        h('p', { class: 'tenue' }, 'Se agrupan por carpeta y nombre: «Tema.pptx» y «Tema.pdf» quedan en un mismo material. Tipo y etiquetas se deducen y quedan como «inferidos» hasta que los confirmes. Todo entra como «pendiente de revisión».'),
        h('div', { class: 'fila-botones izq' }, btn, h('button', { class: 'btn', type: 'button', onclick: () => { estado = null; vistaImportar(cat, contenedor); } }, 'Cancelar'))),
      h('ul', { class: 'lista-importar' }, estado.grupos.map(g => {
        const casilla = h('input', { type: 'checkbox', checked: g.estado !== 'ya_importado' && g.incluir !== false, disabled: g.estado === 'ya_importado', 'aria-label': 'Incluir ' + g.titulo });
        casilla.addEventListener('change', () => { g.incluir = casilla.checked; btn.textContent = `Importar ${nuevos.filter(x => x.incluir !== false).length} material(es)`; });
        return h('li', { class: 'grupo-' + g.estado },
          h('label', { class: 'casilla' }, casilla, h('strong', {}, g.titulo)),
          g.completan?.length ? chip(`Completa ${g.completan.length} ficha(s) pendiente(s)`, 'chip-uso') : null,
          g.estado === 'ya_importado' ? chip('Ya en la biblioteca', 'chip-uso') : g.estado === 'parcial' ? chip('Algunos archivos ya estaban', 'chip-pendiente') : null,
          g.sugerencia && g.estado !== 'ya_importado' ? chip('¿' + g.sugerencia + '? desmarcado', 'chip-pendiente') : null,
          g.tipo ? chip(TIPOS_RECURSO[g.tipo], 'chip-tipo') : null,
          h('small', { class: 'tenue' }, ' ' + (g.carpeta || '(raíz)')),
          h('ul', { class: 'lista-compacta' }, g.archivos.map(a => h('li', {}, a.nombre, h('small', { class: 'tenue' }, ` · ${ROLES_ARCHIVO[a.rol]} · ${fmtBytes(a.tamano)}`),
            a.yaEnBiblioteca ? h('small', {}, ' · ya está en ', h('a', { href: '#/r/' + a.yaEnBiblioteca.recursoId }, cat.recurso(a.yaEnBiblioteca.recursoId)?.titulo || 'otro recurso')) : null,
            a.repetidoEn ? h('small', {}, ' · copia idéntica de ' + a.repetidoEn) : null,
            a.completa ? h('small', {}, ' · va a su ficha: ', h('a', { href: '#/r/' + a.completa.recursoId }, cat.recurso(a.completa.recursoId)?.titulo || 'ficha')) : null))));
      })),
      estado.omitidos.length ? h('details', {}, h('summary', {}, `Omitidos (${estado.omitidos.length})`), h('ul', { class: 'lista-compacta' }, estado.omitidos.map(o => h('li', {}, `${o.ruta} — ${o.motivo}`)))) : null);
  }
  if (resultado) {
    cuerpo.push(h('div', { class: 'aviso', role: 'status' },
      h('p', {}, h('strong', {}, `Importación terminada: ${resultado.creados.filter(c => !c.repetida).length} material(es) nuevos.`), ` ${resultado.completados ? resultado.completados + ' archivo(s) completaron fichas pendientes. ' : ''}${resultado.omitidos.length} omitidos.`),
      resultado.fallos.length ? h('p', {}, 'Con fallos: ' + resultado.fallos.map(f => `${f.titulo} (${f.fallos.map(x => x.nombre + ': ' + x.error).join(', ')})`).join('; ') + '. Vuelve a elegir la carpeta para reintentar: lo ya guardado no se repite.') : null,
      h('p', {}, h('a', { href: '#/?sinClasificar=1' }, 'Ver los materiales por clasificar'))));
  }

  poner(contenedor,
    h('div', { class: 'cab-vista' }, h('h1', {}, 'Importar carpeta')),
    h('div', { class: 'bloque' },
      h('p', {}, 'Elige una carpeta (por ejemplo la del ciclo 2026–2027). La biblioteca solo lee los archivos: no los mueve ni los borra de tu equipo.'),
      h('label', { class: 'zona-archivos' }, h('span', {}, '📁 Elegir carpeta'), h('small', {}, 'Funciona en Chrome o Edge de computadora.'), input),
      progreso, aviso),
    cuerpo);
}

export { fmtBytes };
