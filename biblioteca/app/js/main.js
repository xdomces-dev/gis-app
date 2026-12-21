// Arranque: elige almacén, inicia sesión si hace falta, carga el catálogo y enruta.
import { h } from './util.js';
import { elegirAlmacen } from './store/index.js';
import { crearCatalogo } from './catalogo.js';
import { vistaCatalogo } from './ui/catalogo.js';
import { vistaRecurso } from './ui/recurso.js';
import { vistaNuevo, vistaDerivar } from './ui/formularios.js';
import { vistaTemas, vistaColecciones, vistaTiempo, vistaCriterios } from './ui/organizar.js';
import { vistaRespaldo } from './ui/respaldo.js';
import { vistaSecuencias, vistaSecuencia } from './ui/secuencias.js';
import { vistaImportar } from './ui/importar.js';
import { toast } from './ui/comun.js';

const app = document.getElementById('app');
const principal = () => document.getElementById('principal');

const RUTAS = [
  { re: /^#?\/?$/, vista: (c, el, p) => vistaCatalogo(c, el, p), nav: 'catalogo', reactiva: true },
  { re: /^#\/r\/([\w-]+)$/, vista: (c, el, p, m) => vistaRecurso(c, el, m[1]), nav: 'catalogo', reactiva: true },
  { re: /^#\/nuevo$/, vista: vistaNuevo, nav: 'nuevo' },
  { re: /^#\/derivar$/, vista: vistaDerivar, nav: 'catalogo' },
  { re: /^#\/importar$/, vista: vistaImportar, nav: 'importar' },
  { re: /^#\/temas$/, vista: vistaTemas, nav: 'temas', reactiva: true },
  { re: /^#\/colecciones$/, vista: vistaColecciones, nav: 'colecciones', reactiva: true },
  { re: /^#\/tiempo$/, vista: vistaTiempo, nav: 'tiempo', reactiva: true },
  { re: /^#\/criterios$/, vista: vistaCriterios, nav: 'criterios', reactiva: true },
  { re: /^#\/respaldo$/, vista: vistaRespaldo, nav: 'respaldo', reactiva: true },
  { re: /^#\/secuencias$/, vista: vistaSecuencias, nav: 'secuencias', reactiva: true },
  { re: /^#\/s\/([\w-]+)$/, vista: (c, el, p, m) => vistaSecuencia(c, el, m[1]), nav: 'secuencias', reactiva: true },
];

const NAV = [
  ['catalogo', '#/', '📚', 'Catálogo'], ['nuevo', '#/nuevo', '＋', 'Agregar'], ['importar', '#/importar', '📁', 'Importar carpeta'], ['tiempo', '#/tiempo', '🗓️', 'Vista temporal'], ['secuencias', '#/secuencias', '🔢', 'Secuencias'],
  ['temas', '#/temas', '🧭', 'Temas'], ['colecciones', '#/colecciones', '🗂️', 'Colecciones'], ['criterios', '#/criterios', '✦', 'Criterios'],
  ['respaldo', '#/respaldo', '💾', 'Respaldo'],
];

let rutaActual = null;
let repintarAlCerrar = false; // hubo cambios mientras una ventana estaba abierta

function resolver() {
  const [ruta, qs] = location.hash.split('?');
  const params = Object.fromEntries(new URLSearchParams(qs || ''));
  for (const r of RUTAS) { const m = r.re.exec(ruta || ''); if (m) return { r, m, params }; }
  return { r: RUTAS[0], m: [], params };
}

function pintar(cat, { porCambio = false } = {}) {
  const { r, m, params } = resolver();
  if (porCambio && !r.reactiva) return;
  if (porCambio && document.querySelector('.modal-fondo')) { repintarAlCerrar = true; return; }
  const scroll = porCambio ? window.scrollY : 0;
  rutaActual = r;
  document.querySelectorAll('.nav a').forEach(a => a.classList.toggle('activo', a.dataset.nav === r.nav));
  try {
    r.vista(cat, principal(), params, m);
  } catch (e) {
    console.error(e);
    principal().replaceChildren(h('div', { class: 'aviso' }, 'Error al mostrar esta pantalla: ' + e.message));
  }
  window.scrollTo(0, scroll);
  if (!porCambio) principal().focus({ preventScroll: true });
}

/** Barra «Reconectar Google Drive»: el permiso de Drive dura ~1 hora por pestaña. */
function avisoDrive(almacen, cat) {
  const el = h('div', { class: 'aviso-drive', role: 'status', hidden: true });
  if (!almacen.necesitaDrive) return el;
  const btn = h('button', { class: 'btn btn-sm btn-primario', type: 'button' }, 'Reconectar Google Drive');
  btn.addEventListener('click', async () => {
    btn.disabled = true;
    try { await almacen.reconectarDrive(); el.hidden = true; pintar(cat, { porCambio: true }); toast('Google Drive conectado'); }
    catch (e) { toast(e.message || String(e), 'error'); }
    btn.disabled = false;
  });
  el.append(h('span', {}, '☁️ Para ver, subir o descargar archivos hace falta reconectar Google Drive.'), btn);
  const revisar = () => { el.hidden = !almacen.necesitaDrive(); };
  revisar();
  document.addEventListener('drive-sin-token', () => { el.hidden = false; });
  setInterval(revisar, 60_000);
  return el;
}

function marco(cat, almacen) {
  const usuario = almacen.usuario();
  app.replaceChildren(
    h('a', { class: 'saltar', href: '#principal' }, 'Saltar al contenido'),
    h('header', { class: 'lateral' },
      h('div', { class: 'marca' }, h('span', { class: 'marca-icono', 'aria-hidden': 'true' }, '📚'), h('span', {}, 'Biblioteca', h('small', {}, 'Pedagógica'))),
      h('nav', { class: 'nav', 'aria-label': 'Secciones' }, NAV.map(([k, href, ico, txt]) => h('a', { href, dataset: { nav: k } }, h('span', { 'aria-hidden': 'true' }, ico), h('span', { class: 'nav-txt' }, txt)))),
      h('div', { class: 'sesion' },
        almacen.tipo === 'local' ? h('p', { class: 'modo-local', title: 'Los datos viven solo en este navegador. Haz respaldos.' }, 'Modo local') : null,
        usuario?.email && almacen.tipo === 'firebase' ? h('small', {}, usuario.email) : null,
        almacen.salir ? h('button', { class: 'btn btn-sm btn-tiza', type: 'button', onclick: async () => { await almacen.salir(); location.replace(location.pathname + location.search); } }, 'Salir') : null)),
    avisoDrive(almacen, cat),
    h('main', { id: 'principal', class: 'principal', tabindex: '-1' }));
  pintar(cat);
}

function pantallaLogin(almacen, error) {
  if (almacen.loginGoogle) return pantallaLoginGoogle(almacen, error);
  return new Promise((res) => {
    const msg = h('p', { class: 'error', role: 'alert' }, error || '');
    const form = h('form', { class: 'login' },
      h('div', { class: 'marca marca-login' }, h('span', { 'aria-hidden': 'true' }, '📚'), h('span', {}, 'Biblioteca', h('small', {}, 'Pedagógica'))),
      h('p', {}, 'Biblioteca privada. Entra con tu cuenta de la biblioteca.'),
      h('label', { class: 'campo' }, h('span', { class: 'campo-etq' }, 'Correo'), h('input', { type: 'email', name: 'correo', required: true, autocomplete: 'username' })),
      h('label', { class: 'campo' }, h('span', { class: 'campo-etq' }, 'Contraseña'), h('input', { type: 'password', name: 'contrasena', required: true, autocomplete: 'current-password' })),
      msg,
      h('button', { class: 'btn btn-primario', type: 'submit' }, 'Entrar'));
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      msg.textContent = '';
      try { res(await almacen.entrar(form.correo.value.trim(), form.contrasena.value)); }
      catch (err) { msg.textContent = /auth\//.test(err.code || '') ? 'Correo o contraseña incorrectos.' : (err.message || String(err)); }
    });
    app.replaceChildren(h('main', { class: 'pantalla-login' }, form));
  });
}

/** Entrar con Google: un clic da la sesión y el permiso para la carpeta de la biblioteca en Drive. */
function pantallaLoginGoogle(almacen, error) {
  return new Promise((res) => {
    const msg = h('p', { class: 'error', role: 'alert' }, error || '');
    const btn = h('button', { class: 'btn btn-primario', type: 'button' }, 'Entrar con Google');
    btn.addEventListener('click', async () => {
      msg.textContent = '';
      btn.disabled = true;
      try { res(await almacen.entrarConGoogle()); }
      catch (err) { msg.textContent = err.message || String(err); btn.disabled = false; }
    });
    app.replaceChildren(h('main', { class: 'pantalla-login' }, h('div', { class: 'login' },
      h('div', { class: 'marca marca-login' }, h('span', { 'aria-hidden': 'true' }, '📚'), h('span', {}, 'Biblioteca', h('small', {}, 'Pedagógica'))),
      h('p', {}, 'Biblioteca privada. Entra con tu cuenta de Google.'),
      h('p', { class: 'tenue' }, 'Google te pedirá permiso para que la biblioteca guarde sus archivos en una carpeta propia de tu Drive. Solo verá los archivos que ella cree.'),
      msg, btn)));
  });
}

let almacenActual = null;

async function arrancar() {
  app.replaceChildren(h('p', { class: 'cargando' }, 'Abriendo la biblioteca…'));
  const almacen = await elegirAlmacen();
  almacenActual = almacen;
  let usuario = null, error = '';
  try { usuario = await almacen.iniciar(); } catch (e) { error = e.message; }
  if (almacen.requiereLogin && !usuario) usuario = await pantallaLogin(almacen, error);
  else if (error) throw new Error(error);
  const cat = crearCatalogo(almacen);
  await cat.cargar();
  window.__biblioteca = cat; // útil para depurar desde la consola
  if (almacen.reclamada) setTimeout(() => toast('Listo: esta biblioteca quedó registrada a tu cuenta. Ninguna otra cuenta podrá entrar.'), 300);
  marco(cat, almacen);
  window.addEventListener('hashchange', () => pintar(cat));
  cat.alCambiar(() => pintar(cat, { porCambio: true }));
  document.addEventListener('modal-cerrado', () => { if (repintarAlCerrar) { repintarAlCerrar = false; pintar(cat, { porCambio: true }); } });
}

arrancar().catch(e => {
  console.error(e);
  const sinPermiso = /permission-denied|insufficient permissions|storage\/unauthorized/i.test((e.code || '') + ' ' + (e.message || ''));
  const texto = sinPermiso ? 'Sin permiso: esta cuenta no tiene acceso a la biblioteca.' : (e.message || String(e));
  app.replaceChildren(h('main', { class: 'pantalla-login' }, h('div', { class: 'login' },
    h('p', {}, h('strong', {}, 'No se pudo abrir la biblioteca.')), h('p', { role: 'alert' }, texto),
    sinPermiso && almacenActual?.usuario?.() ? h('p', { class: 'tenue' }, 'Identificador de esta cuenta (UID), para configurar el acceso: ', h('code', { class: 'mono' }, almacenActual.usuario().uid)) : null,
    almacenActual?.salir ? h('button', { class: 'btn btn-primario', type: 'button', onclick: async () => { await almacenActual.salir(); location.replace(location.pathname + location.search); } }, 'Salir') : null)));
});
