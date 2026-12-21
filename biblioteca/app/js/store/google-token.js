// Permiso de Google Drive con Google Identity Services (GIS), solo en el navegador.
// Alcance mínimo: drive.file → la app solo ve y maneja los archivos que ella misma crea.
// No hay secretos: el «client ID» de OAuth es público por diseño.

export const ALCANCES = 'openid email profile https://www.googleapis.com/auth/drive.file';
const CLAVE = 'bib-token-drive';

let cliente = null;
let cargando = null;

function cargarGIS() {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  if (cargando) return cargando;
  cargando = new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = () => res();
    s.onerror = () => rej(new Error('No se pudo cargar el inicio de sesión de Google'));
    document.head.appendChild(s);
  });
  return cargando;
}

/** Token guardado en esta pestaña (dura ~1 hora). null si no hay o ya venció. */
export function tokenGuardado() {
  try {
    const t = JSON.parse(sessionStorage.getItem(CLAVE) || 'null');
    return t && t.expira > Date.now() + 60_000 ? t.token : null;
  } catch { return null; }
}

function guardar(token, segundos) {
  try { sessionStorage.setItem(CLAVE, JSON.stringify({ token, expira: Date.now() + (Number(segundos) || 3600) * 1000 })); } catch { /* sin almacenamiento */ }
}

export function olvidarToken() {
  try { sessionStorage.removeItem(CLAVE); } catch { /* nada */ }
}

/**
 * Pide un token a Google. Debe llamarse desde un clic (abre una ventana de Google).
 * prompt: '' (sin preguntar si ya diste permiso) o 'consent'.
 */
export async function pedirToken(clientId, { prompt = '', pista = '' } = {}) {
  await cargarGIS();
  return new Promise((res, rej) => {
    const alTerminar = (r) => {
      if (r.error) { rej(new Error(r.error === 'access_denied' ? 'No se dio permiso a Google Drive.' : 'Google respondió: ' + r.error)); return; }
      if (!window.google.accounts.oauth2.hasGrantedAllScopes(r, 'https://www.googleapis.com/auth/drive.file')) {
        rej(new Error('Falta el permiso de Google Drive. Vuelve a entrar y marca la casilla de Drive.'));
        return;
      }
      guardar(r.access_token, r.expires_in);
      res(r.access_token);
    };
    if (!cliente) {
      cliente = window.google.accounts.oauth2.initTokenClient({ client_id: clientId, scope: ALCANCES, callback: alTerminar, error_callback: (e) => rej(new Error(e?.message || 'Se cerró la ventana de Google')) });
    } else {
      cliente.callback = alTerminar;
    }
    cliente.requestAccessToken({ prompt, login_hint: pista || undefined });
  });
}
