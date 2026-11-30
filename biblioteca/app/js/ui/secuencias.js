// Secuencias por ciclo: ordenar recursos, aplicarlos y clonarlos para otro ciclo sin tocar el historial.
import { h, poner, fmtFecha, hoyISO, normalizar } from '../util.js';
import { GRADOS, ESTADOS_VERSION, cicloDeFecha } from '../modelo.js';
import { modal, campo, casillas, leerCasillas, intentar, toast, vacio, chip, chipGrado, chipEstado, confirmar, select } from './comun.js';

function siguienteCiclo(c) {
  const [a] = String(c || cicloDeFecha(hoyISO())).split('-').map(Number);
  return `${a + 1}-${a + 2}`;
}

export function vistaSecuencias(cat, contenedor) {
  const secs = [...cat.datos.secuencias].sort((a, b) => b.ciclo.localeCompare(a.ciclo) || a.nombre.localeCompare(b.nombre, 'es'));
  const porCiclo = new Map();
  for (const s of secs) { if (!porCiclo.has(s.ciclo)) porCiclo.set(s.ciclo, []); porCiclo.get(s.ciclo).push(s); }
  poner(contenedor,
    h('div', { class: 'cab-vista' }, h('h1', {}, 'Secuencias por ciclo'),
      h('div', { class: 'acciones' }, h('button', { class: 'btn btn-primario', type: 'button', onclick: () => formSecuencia(cat) }, '＋ Nueva secuencia'))),
    h('p', { class: 'tenue' }, 'Ordena recursos para un ciclo y una escuela. Al empezar otro ciclo, clónala y reordénala según el diagnóstico: la del ciclo anterior queda intacta como historial.'),
    secs.length ? [...porCiclo].map(([ciclo, lista]) => h('section', {},
      h('h2', {}, 'Ciclo ' + ciclo),
      h('div', { class: 'tarjetas' }, lista.map(s => {
        const aplicados = s.pasos.filter(p => p.aplicado).length;
        const base = s.basadaEn ? cat.secuencia(s.basadaEn) : null;
        return h('article', { class: 'tarjeta tarjeta-col' }, h('div', { class: 'tarjeta-cuerpo' },
          h('div', { class: 'tarjeta-chips' }, s.grados.map(chipGrado), s.cerrada ? chip('Cerrada', 'chip-pendiente') : null),
          h('h3', {}, h('a', { href: '#/s/' + s.id }, s.nombre)),
          h('p', { class: 'tarjeta-meta' }, [s.escuela, `${s.pasos.length} paso(s)`, `${aplicados} aplicado(s)`].filter(Boolean).join(' · ')),
          base ? h('p', { class: 'tarjeta-meta' }, 'Basada en: ', h('a', { href: '#/s/' + base.id }, `${base.nombre} (${base.ciclo})`)) : null));
      })))) : vacio('Aún no hay secuencias.'));
}

function formSecuencia(cat, base = null) {
  modal(base ? `Clonar «${base.nombre}» para otro ciclo` : 'Nueva secuencia', (cerrar) => {
    const form = h('form', { class: 'formulario' },
      base ? h('p', {}, `Se copia el orden de ${base.pasos.length} paso(s), sin fechas ni marcas de aplicado. La secuencia de ${base.ciclo} no cambia.`) : null,
      campo('Nombre', h('input', { name: 'nombre', required: true, value: base?.nombre || '' })),
      campo('Ciclo', h('input', { name: 'ciclo', required: true, value: base ? siguienteCiclo(base.ciclo) : cicloDeFecha(hoyISO()), placeholder: 'AAAA-AAAA' })),
      campo('Escuela', h('input', { name: 'escuela', value: base?.escuela || cat.datos.contextos.at(-1)?.escuela || '' })),
      campo('Grados', casillas('grados', Object.fromEntries(GRADOS.map(g => [g, g + '°'])), base?.grados || [])),
      campo('Diagnóstico del grupo (motivo del orden)', h('textarea', { name: 'diagnostico', rows: 3, placeholder: 'p. ej. «Dominan Mesoamérica; reforzar lectura de mapas antes de la Conquista»' })),
      h('div', { class: 'fila-botones' }, h('button', { type: 'button', class: 'btn', onclick: cerrar }, 'Cancelar'), h('button', { type: 'submit', class: 'btn btn-primario' }, base ? 'Clonar' : 'Crear')));
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const d = { nombre: form.nombre.value, ciclo: form.ciclo.value.trim(), escuela: form.escuela.value, grados: leerCasillas(form, 'grados'), diagnostico: form.diagnostico.value };
      const s = await intentar(() => base ? cat.clonarSecuencia(base.id, d) : cat.crearSecuencia(d), base ? 'Secuencia clonada' : 'Secuencia creada');
      if (s) { cerrar(); location.hash = '#/s/' + s.id; }
    });
    return form;
  });
}

export function vistaSecuencia(cat, contenedor, id) {
  const s = cat.secuencia(id);
  if (!s) { poner(contenedor, vacio('Secuencia no encontrada.', h('a', { class: 'btn', href: '#/secuencias' }, 'Volver'))); return; }
  const base = s.basadaEn ? cat.secuencia(s.basadaEn) : null;
  const derivadas = cat.datos.secuencias.filter(x => x.basadaEn === s.id);
  const editable = !s.cerrada;

  const fila = (p, i) => {
    const r = cat.recurso(p.recursoId);
    const v = p.versionId ? cat.version(p.versionId) : null;
    const versiones = cat.versionesDe(p.recursoId);
    const fecha = h('input', { type: 'date', value: p.fechaPrevista, disabled: !editable || p.aplicado, 'aria-label': 'Fecha prevista' });
    fecha.addEventListener('change', () => intentar(() => cat.editarPaso(s.id, p.id, { fechaPrevista: fecha.value })));
    const selVer = select('versionId', Object.fromEntries([...versiones].reverse().map(x => [x.id, `v${x.numero} · ${ESTADOS_VERSION[x.estado]}`])), p.versionId || '', { vacio: 'Versión: la que esté elegida' });
    selVer.disabled = !editable || p.aplicado;
    selVer.setAttribute('aria-label', 'Versión a usar');
    selVer.addEventListener('change', () => intentar(() => cat.editarPaso(s.id, p.id, { versionId: selVer.value })));
    const cambio = p.ordenAnterior != null && p.ordenAnterior !== i + 1 ? chip(`antes ${p.ordenAnterior}°`, 'chip-relacion') : null;
    return h('li', { class: 'paso' + (p.aplicado ? ' paso-aplicado' : '') },
      h('span', { class: 'paso-num mono' }, String(i + 1)),
      h('div', { class: 'paso-cuerpo' },
        h('div', {}, r ? h('a', { href: '#/r/' + r.id }, r.titulo) : h('span', { class: 'tenue' }, 'Recurso no encontrado'), ' ', v ? chipEstado(v.estado) : null, cambio,
          p.aplicado ? chip(`✓ aplicado ${fmtFecha(p.fechaAplicada)}${p.ordenAplicado !== i + 1 ? ` (fue el ${p.ordenAplicado}°)` : ''}`, 'chip-uso') : null),
        p.nota ? h('small', { class: 'tenue' }, p.nota) : null,
        h('div', { class: 'paso-controles' },
          h('label', { class: 'fila' }, h('small', {}, 'Previsto'), fecha), selVer,
          editable ? h('span', { class: 'fila' },
            h('button', { class: 'btn-icono', type: 'button', 'aria-label': 'Subir', disabled: i === 0, onclick: () => intentar(() => cat.moverPaso(s.id, p.id, -1)) }, '↑'),
            h('button', { class: 'btn-icono', type: 'button', 'aria-label': 'Bajar', disabled: i === s.pasos.length - 1, onclick: () => intentar(() => cat.moverPaso(s.id, p.id, +1)) }, '↓'),
            !p.aplicado ? h('button', { class: 'btn btn-sm', type: 'button', onclick: () => aplicar(cat, s, p) }, '✓ Aplicado') : null,
            h('button', { class: 'btn-icono', type: 'button', 'aria-label': 'Nota', onclick: () => notaPaso(cat, s, p) }, '✎'),
            !p.aplicado ? h('button', { class: 'btn-icono', type: 'button', 'aria-label': 'Quitar de la secuencia', onclick: async () => { if (await confirmar('¿Quitar este paso? El recurso sigue en la biblioteca.')) intentar(() => cat.quitarPaso(s.id, p.id)); } }, '✕') : null) : null)));
  };

  poner(contenedor,
    h('div', { class: 'cab-vista' },
      h('div', {},
        h('p', { class: 'migas' }, h('a', { href: '#/secuencias' }, 'Secuencias'), ' › Ciclo ' + s.ciclo),
        h('h1', {}, s.nombre),
        h('div', { class: 'tarjeta-chips' }, s.grados.map(chipGrado), s.escuela ? chip(s.escuela) : null, s.cerrada ? chip('Cerrada ' + fmtFecha(s.cerradaEn), 'chip-pendiente') : null)),
      h('div', { class: 'acciones' },
        h('button', { class: 'btn', type: 'button', onclick: () => formSecuencia(cat, s) }, '⧉ Clonar para otro ciclo'),
        editable ? h('button', { class: 'btn', type: 'button', onclick: () => editarDatos(cat, s) }, '✎ Datos') : null,
        editable ? h('button', { class: 'btn', type: 'button', onclick: async () => { if (await confirmar('Cerrar la secuencia la deja como historial: ya no se podrá editar, solo clonar. ¿Cerrar?')) intentar(() => cat.cerrarSecuencia(s.id), 'Secuencia cerrada'); } }, '🔒 Cerrar ciclo') : null)),
    s.cerrada ? h('p', { class: 'aviso' }, 'Secuencia cerrada: es el registro de lo que se hizo. Para otro ciclo usa «Clonar».') : null,
    base ? h('p', {}, 'Basada en ', h('a', { href: '#/s/' + base.id }, `${base.nombre} (${base.ciclo})`), '. Los pasos marcados «antes n°» cambiaron de lugar respecto a esa secuencia.') : null,
    derivadas.length ? h('p', {}, 'Clonada en: ', derivadas.map(d => h('a', { class: 'chip', href: '#/s/' + d.id }, d.ciclo))) : null,
    s.diagnostico ? h('div', { class: 'bloque' }, h('h3', {}, 'Diagnóstico'), h('p', {}, s.diagnostico)) : null,
    h('ol', { class: 'pasos' }, s.pasos.map(fila)),
    !s.pasos.length ? vacio('Sin pasos todavía.') : null,
    editable ? buscadorPasos(cat, s) : null);
}

function buscadorPasos(cat, s) {
  const q = h('input', { type: 'search', placeholder: 'Agregar recurso: escribe parte del título…', 'aria-label': 'Buscar recurso para agregar' });
  const res = h('div', { class: 'temas-sugerencias' });
  q.addEventListener('input', () => {
    const t = normalizar(q.value);
    res.replaceChildren();
    if (t.length < 2) return;
    const lista = cat.datos.recursos.filter(r => !r.archivado && normalizar(r.titulo).includes(t)).slice(0, 8);
    for (const r of lista) res.appendChild(h('button', { type: 'button', class: 'sugerencia', onclick: () => intentar(() => cat.agregarPaso(s.id, { recursoId: r.id }), 'Paso agregado') }, r.titulo, r.grados.length ? h('small', {}, ' · ' + r.grados.map(g => g + '°').join(' ')) : null));
    if (!lista.length) res.appendChild(h('small', { class: 'tenue' }, 'Sin coincidencias.'));
  });
  return h('div', { class: 'bloque' }, h('h3', {}, 'Agregar paso'), q, res);
}

function aplicar(cat, s, p) {
  modal('Marcar como aplicado', (cerrar) => {
    const form = h('form', { class: 'formulario' },
      h('p', {}, `Se registra un uso en clase de «${cat.recurso(p.recursoId)?.titulo}» en ${s.ciclo}${s.escuela ? ', ' + s.escuela : ''}.`),
      campo('Fecha en que se aplicó', h('input', { type: 'date', name: 'fecha', value: hoyISO(), required: true })),
      h('div', { class: 'fila-botones' }, h('button', { type: 'button', class: 'btn', onclick: cerrar }, 'Cancelar'), h('button', { type: 'submit', class: 'btn btn-primario' }, 'Guardar')));
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (await intentar(() => cat.aplicarPaso(s.id, p.id, form.fecha.value), 'Aplicado y registrado en la vista temporal') !== undefined) cerrar();
    });
    return form;
  });
}

function notaPaso(cat, s, p) {
  modal('Nota del paso', (cerrar) => {
    const form = h('form', { class: 'formulario' },
      campo('Nota (adaptación, motivo del cambio de orden…)', h('textarea', { name: 'nota', rows: 3 }, p.nota)),
      h('div', { class: 'fila-botones' }, h('button', { type: 'button', class: 'btn', onclick: cerrar }, 'Cancelar'), h('button', { type: 'submit', class: 'btn btn-primario' }, 'Guardar')));
    form.addEventListener('submit', async (e) => { e.preventDefault(); await intentar(() => cat.editarPaso(s.id, p.id, { nota: form.nota.value }), 'Guardado'); cerrar(); });
    return form;
  });
}

function editarDatos(cat, s) {
  modal('Datos de la secuencia', (cerrar) => {
    const form = h('form', { class: 'formulario' },
      campo('Nombre', h('input', { name: 'nombre', value: s.nombre, required: true })),
      campo('Escuela', h('input', { name: 'escuela', value: s.escuela })),
      campo('Grados', casillas('grados', Object.fromEntries(GRADOS.map(g => [g, g + '°'])), s.grados)),
      campo('Diagnóstico', h('textarea', { name: 'diagnostico', rows: 4 }, s.diagnostico)),
      h('div', { class: 'fila-botones' }, h('button', { type: 'button', class: 'btn', onclick: cerrar }, 'Cancelar'), h('button', { type: 'submit', class: 'btn btn-primario' }, 'Guardar')));
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (await intentar(() => cat.editarSecuencia(s.id, { nombre: form.nombre.value.trim(), escuela: form.escuela.value, grados: leerCasillas(form, 'grados'), diagnostico: form.diagnostico.value }), 'Guardado') !== undefined) cerrar();
    });
    return form;
  });
}

export { toast };
