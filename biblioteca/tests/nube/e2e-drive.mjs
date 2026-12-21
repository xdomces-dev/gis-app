// Modo nube con archivos en Google Drive: catálogo en el emulador de Firestore y Drive simulado
// (las llamadas a googleapis.com se responden con una API falsa en memoria; no sale nada a internet).
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { driveFalso } from '../apoyo/drive-falso.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');

const app = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'app');
const puerto = 6000 + Math.floor(Math.random() * 90);
const srv = spawn('python3', ['-m', 'http.server', String(puerto), '--bind', '127.0.0.1', '--directory', app], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 900));

// Cuenta de prueba (si ya existe por una prueba anterior, se reutiliza) y catálogo vacío.
await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/projects/demo-biblioteca/accounts', {
  method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' },
  body: JSON.stringify({ localId: 'cesar123', email: 'cesar@prueba.local', password: 'prueba123' }),
});
await fetch('http://127.0.0.1:8080/emulator/v1/projects/demo-biblioteca/databases/(default)/documents', { method: 'DELETE' });

const tmp = mkdtempSync(join(tmpdir(), 'drive-'));
writeFileSync(join(tmp, 'portada.png'), Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'));
writeFileSync(join(tmp, 'secuencia.pdf'), '%PDF-1.4 prueba drive');

const drive = driveFalso();
const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
const nav = await chromium.launch(proxy ? { proxy: { server: proxy, bypass: '127.0.0.1,localhost' } } : {});
const ctx = await nav.newContext({ acceptDownloads: true });
await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
await ctx.route(/^https:\/\/www\.googleapis\.com\//, async (route) => {
  const req = route.request();
  const r = await drive.pedir(req.url(), { method: req.method(), headers: req.headers().authorization ? { Authorization: req.headers().authorization } : {}, body: req.postDataBuffer() || undefined });
  const headers = Object.fromEntries(r.headers.entries());
  await route.fulfill({ status: r.status, headers: { ...headers, 'Access-Control-Allow-Origin': '*', 'Access-Control-Expose-Headers': 'Location' }, body: Buffer.from(await r.arrayBuffer()) });
});
const conToken = () => sessionStorage.setItem('bib-token-drive', JSON.stringify({ token: 'TOKEN', expira: Date.now() + 3600e3 }));
const page = await ctx.newPage();
await page.addInitScript(conToken);
const errores = [];
page.on('pageerror', e => errores.push(e.message));
const base = `http://127.0.0.1:${puerto}/index.html?backend=firebase&emuladores=1&archivos=drive`;
const paso = (t) => console.log('✓ drive:', t);
try {
  await page.goto(base);
  await page.locator('input[name=correo]').fill('cesar@prueba.local');
  await page.locator('input[name=contrasena]').fill('prueba123');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await page.getByText('Tu biblioteca está vacía').waitFor({ timeout: 30000 });
  await page.goto(base + '#/nuevo');
  await page.locator('input[name=titulo]').fill('Secuencia de Geografía');
  await page.locator('.zona-archivos input[type=file]').setInputFiles([join(tmp, 'secuencia.pdf'), join(tmp, 'portada.png')]);
  await page.getByRole('button', { name: 'Guardar en la biblioteca' }).click();
  await page.waitForURL(/#\/r\//);
  await page.locator('.archivo img').waitFor({ timeout: 15000 });
  const enDrive = [...drive.archivos.values()];
  assert.equal(enDrive.filter(f => f.meta.mimeType === 'application/vnd.google-apps.folder').length, 1, 'una sola carpeta de la app');
  assert.deepEqual(enDrive.filter(f => f.blob).map(f => f.meta.name).sort(), ['portada.png', 'secuencia.pdf']);
  paso('sube los archivos a la carpeta de la app en Drive (con su nombre original) y la ficha a Firestore');
  await page.reload();
  await page.getByRole('heading', { name: 'Secuencia de Geografía' }).waitFor({ timeout: 30000 });
  const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: '⬇ Descargar' }).first().click()]);
  assert.ok(await d.path());
  paso('tras recargar, el archivo se descarga desde Drive');

  const otra = await ctx.newPage(); // pestaña nueva, sin permiso de Drive todavía
  await otra.goto(base + '#/');
  await otra.evaluate(() => sessionStorage.removeItem('bib-token-drive'));
  await otra.reload();
  await otra.locator('.aviso-drive', { hasText: 'reconectar Google Drive' }).waitFor({ timeout: 30000 });
  paso('sin permiso vigente de Drive aparece «Reconectar Google Drive»');
  assert.deepEqual(errores, []);
  console.log('E2E drive: todo pasó');
} catch (e) {
  console.error('✗ FALLÓ drive:', e.message, errores);
  await page.screenshot({ path: join(tmp, 'fallo-drive.png'), fullPage: true });
  console.error('Captura:', join(tmp, 'fallo-drive.png'));
  process.exitCode = 1;
} finally {
  await nav.close();
  srv.kill();
}
