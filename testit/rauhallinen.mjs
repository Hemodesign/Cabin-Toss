// Rauhallinen perusheitto selaimessa: pehmeä alku ja loppu, irrotus vasta pysähdyksen jälkeen. Käyttö: node testit/rauhallinen.mjs kosketus|hiiri
import http from 'http'; import fs from 'fs'; import path from 'path'; import { createRequire } from 'module';
const { chromium } = createRequire('/')('playwright'), touch = process.argv[2] !== 'hiiri', root = path.join(import.meta.dirname, '..');
const mime = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', png: 'image/png', jpg: 'image/jpeg', woff2: 'font/woff2' };
const srv = http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': mime[f.split('.').pop()] || 'application/octet-stream' }); r.end(d); }); }).listen(0);
const b = await chromium.launch(), p = await b.newPage({ viewport: touch ? { width: 390, height: 780 } : { width: 1100, height: 640 }, serviceWorkers: 'block' }), bad = [];
p.on('pageerror', e => bad.push(e.message)); await p.goto(`http://localhost:${srv.address().port}/`); await p.waitForSelector('#go:not([disabled])', { timeout: 30000 }).catch(() => {});
await p.getByRole('button', { name: 'Pelaa' }).first().click(); await p.waitForTimeout(2500);
const say = () => p.evaluate(() => document.getElementById('hud').innerText.replace(/\s+/g, ' '));
for (const [L, T, lift] of [[260, 300, 70], [300, 400, 140]]) {
  await p.evaluate(([L, T, lift, touch]) => { const c = document.getElementById('view'); c.setPointerCapture = () => {}; const x = innerWidth / 2, y = innerHeight * (touch ? .8 : .78);
    const f = (t, dy, ts) => { const e = new PointerEvent(t, { pointerId: 1, pointerType: touch ? 'touch' : 'mouse', clientX: x, clientY: y - dy, bubbles: true }); Object.defineProperty(e, 'timeStamp', { value: 1e3 + ts }); c.dispatchEvent(e); };
    f('pointerdown', 0, 0); for (let q = 8; q <= T; q += 8) { const u = q / T; f('pointermove', L * u * u * (3 - 2 * u), 400 + q); } for (let q = 16; q < lift; q += 16) f('pointermove', L + (q % 32 ? .3 : 0), 400 + T + q); f('pointerup', L, 400 + T + lift); }, [L, T, lift, touch]);
  const wait = on => p.waitForFunction(on => document.getElementById('hint').textContent.includes('ja jatka') === on, on, { timeout: 25000 }).then(() => true, () => false);
  const ok = await wait(true), text = await say(); console.log(touch ? 'sormi' : 'hiiri', `${L} px ${T} ms, irrotus ${lift} ms myöhässä ->`, ok ? 'heitto lähti:' : 'EI LÄHTENYT:', text); if (!ok) process.exitCode = 1; await p.mouse.click(20, 300); await wait(false); await p.waitForTimeout(3000);
}
console.log('virheet', bad); await b.close(); srv.close();
