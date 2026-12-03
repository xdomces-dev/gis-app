// Archivos de la biblioteca en el Google Drive de César (D-17).
// - Todo va a una carpeta «Biblioteca Pedagógica (archivos de la app)» que la app crea.
// - Con el permiso drive.file la app solo ve lo que ella creó; el resto del Drive no.
// - Se sube con «subida reanudable» (sirve para archivos grandes).
// - La ruta guardada en el catálogo es «drive:<id del archivo>».
// No borra nada en Drive.

const API = 'https://www.googleapis.com/drive/v3';
const SUBIDA = 'https://www.googleapis.com/upload/drive/v3/files';
export const NOMBRE_CARPETA = 'Biblioteca Pedagógica (archivos de la app)';

export class SinTokenDrive extends Error {
  constructor() { super('Hace falta reconectar Google Drive.'); this.code = 'drive/sin-token'; }
}

/**
 * obtenerToken(): devuelve el token vigente o lanza SinTokenDrive.
 * pedir: fetch inyectable (pruebas).
 */
export function crearArchivosDrive({ obtenerToken, pedir = (...a) => fetch(...a) }) {
  let carpetaId = null;
  const urls = new Map();

  async function llamar(url, opciones = {}, intento = 0) {
    const token = await obtenerToken();
    const r = await pedir(url, { ...opciones, headers: { ...(opciones.headers || {}), Authorization: 'Bearer ' + token } });
    if (r.status === 401) throw new SinTokenDrive();
    if ((r.status === 429 || r.status >= 500) && intento < 3) {
      await new Promise(ok => setTimeout(ok, 500 * 2 ** intento));
      return llamar(url, opciones, intento + 1);
    }
    if (!r.ok) {
      let detalle = '';
      try { detalle = (await r.json())?.error?.message || ''; } catch { /* sin cuerpo */ }
      if (r.status === 403 && /storage quota|quota/i.test(detalle)) throw new Error('Tu Google Drive está lleno. Libera espacio o amplía el almacenamiento.');
      throw new Error(`Google Drive respondió ${r.status}${detalle ? ': ' + detalle : ''}`);
    }
    return r;
  }

  async function carpeta() {
    if (carpetaId) return carpetaId;
    const q = encodeURIComponent("appProperties has { key='biblioteca' and value='raiz' } and trashed = false and mimeType = 'application/vnd.google-apps.folder'");
    const lista = await (await llamar(`${API}/files?q=${q}&fields=files(id,name)&spaces=drive`)).json();
    if (lista.files?.length) { carpetaId = lista.files[0].id; return carpetaId; }
    const creada = await (await llamar(`${API}/files?fields=id`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: NOMBRE_CARPETA, mimeType: 'application/vnd.google-apps.folder', appProperties: { biblioteca: 'raiz' } }),
    })).json();
    carpetaId = creada.id;
    return carpetaId;
  }

  const idDe = (ruta) => {
    if (!String(ruta).startsWith('drive:')) throw new Error('Este archivo no está en Drive: ' + ruta);
    return ruta.slice(6);
  };

  return {
    tipo: 'drive',
    async subirArchivo(ruta, blob, meta = {}) {
      const padre = await carpeta();
      const metadatos = {
        name: meta.nombre || ruta.split('/').pop(),
        parents: [padre],
        mimeType: meta.mime || blob.type || 'application/octet-stream',
        appProperties: { biblioteca: 'archivo', ruta: String(ruta).slice(0, 100), recursoId: String(meta.recursoId || '').slice(0, 100), hash: String(meta.hash || '').slice(0, 64) },
      };
      const inicio = await llamar(`${SUBIDA}?uploadType=resumable&fields=id`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': metadatos.mimeType, 'X-Upload-Content-Length': String(blob.size) },
        body: JSON.stringify(metadatos),
      });
      const destino = inicio.headers.get('Location');
      if (!destino) throw new Error('Google Drive no devolvió la dirección de subida');
      const r = await llamar(destino, { method: 'PUT', headers: { 'Content-Type': metadatos.mimeType }, body: blob });
      const { id } = await r.json();
      if (!id) throw new Error('Google Drive no confirmó el archivo');
      return { ruta: 'drive:' + id };
    },
    async leerArchivo(ruta) {
      const r = await llamar(`${API}/files/${encodeURIComponent(idDe(ruta))}?alt=media`);
      return r.blob();
    },
    async urlArchivo(ruta) {
      if (urls.has(ruta)) return urls.get(ruta);
      const u = URL.createObjectURL(await this.leerArchivo(ruta));
      urls.set(ruta, u);
      return u;
    },
    async existeArchivo(ruta) {
      if (!String(ruta).startsWith('drive:')) return false;
      try {
        const f = await (await llamar(`${API}/files/${encodeURIComponent(idDe(ruta))}?fields=id,trashed`)).json();
        return !!f.id && !f.trashed;
      } catch (e) {
        if (e instanceof SinTokenDrive) throw e;
        return false;
      }
    },
  };
}
