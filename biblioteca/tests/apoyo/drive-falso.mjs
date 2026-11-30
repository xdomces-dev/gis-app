// API de Google Drive simulada en memoria (pruebas sin red).
export function driveFalso() {
  const archivos = new Map(); // id → { meta, blob }
  const subidas = new Map();
  const llamadas = [];
  let n = 0;
  const json = (o, status = 200, headers = {}) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json', ...headers } });
  async function pedir(url, op = {}) {
    llamadas.push({ url, metodo: op.method || 'GET', auth: op.headers?.Authorization });
    if (op.headers?.Authorization !== 'Bearer TOKEN') return json({ error: { message: 'Invalid Credentials' } }, 401);
    const u = new URL(url);
    if (u.pathname === '/drive/v3/files' && (op.method || 'GET') === 'GET') {
      const q = u.searchParams.get('q');
      const files = [...archivos.entries()].filter(([, f]) => q.includes("value='raiz'") && f.meta.appProperties?.biblioteca === 'raiz').map(([id, f]) => ({ id, name: f.meta.name }));
      return json({ files });
    }
    if (u.pathname === '/drive/v3/files' && op.method === 'POST') {
      const id = 'carpeta' + (++n); archivos.set(id, { meta: JSON.parse(op.body) }); return json({ id });
    }
    if (u.pathname === '/upload/drive/v3/files' && op.method === 'POST') {
      const sid = 'subida' + (++n); subidas.set(sid, JSON.parse(op.body));
      return json({}, 200, { Location: 'https://www.googleapis.com/upload/drive/v3/files?upload_id=' + sid });
    }
    if (u.pathname === '/upload/drive/v3/files' && op.method === 'PUT') {
      const meta = subidas.get(u.searchParams.get('upload_id'));
      const id = 'arch' + (++n); archivos.set(id, { meta, blob: op.body }); return json({ id });
    }
    const m = /^\/drive\/v3\/files\/([^/]+)$/.exec(u.pathname);
    if (m) {
      const f = archivos.get(decodeURIComponent(m[1]));
      if (!f) return json({ error: { message: 'File not found' } }, 404);
      if (u.searchParams.get('alt') === 'media') return new Response(f.blob);
      return json({ id: m[1], trashed: false });
    }
    return json({ error: { message: 'no simulado' } }, 400);
  }
  return { pedir, archivos, llamadas };
}

