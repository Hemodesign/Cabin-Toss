// Napautus ei käännä kuvaa, veto kääntää, ja kuinka ylös kapulan pyöritysalue ulottuu: node testit/kuva.mjs <leveys> <korkeus> [kosketus]
import { createRequire } from 'node:module'; import http from 'node:http'; import fs from 'node:fs'; const { chromium } = createRequire('/')('playwright');
const [,, w, h, tapa] = process.argv, touch = tapa === 'kosketus', W = +w, H = +h, mime = { html: 'text/html', js: 'text/javascript', css: 'text/css', jpg: 'image/jpeg', png: 'image/png', json: 'application/json', woff2: 'font/woff2' };
const lisa = `\nwindow.tila = () => ({ yaw, fov: aimFov(), phase }); window.keilat = () => sim.layout().map(p => { const v = new T.Vector3(p.x, PIN_H / 2, p.z).project(camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; });
window.alue = () => { camera.updateMatrixWorld(); const v = log.position.clone().project(camera), x = (v.x + 1) / 2 * innerWidth, y = (1 - v.y) / 2 * innerHeight; let up = 0, down = 0; while (grip(x, y - up).kind) up++; while (grip(x, y + down).kind) down++; return { x: Math.round(x), y: Math.round(y), up, down }; };`;
const srv = http.createServer((q, r) => { const f = '.' + (q.url === '/' ? '/index.html' : q.url); if (!fs.existsSync(f)) return r.writeHead(404).end(); r.writeHead(200, { 'content-type': mime[f.split('.').pop()] }); r.end(q.url === '/src/game.js' ? fs.readFileSync(f, 'utf8') + lisa : fs.readFileSync(f)); }).listen(0);
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: W, height: H }, hasTouch: touch, isMobile: touch, serviceWorkers: 'block' }), bad = []; p.on('pageerror', e => bad.push(e.message));
await p.goto(`http://localhost:${srv.address().port}/`); await p.waitForSelector('#go:enabled', { timeout: 40000 }); await p.click('#go'); await p.waitForTimeout(2500);
const tila = () => p.evaluate(() => JSON.stringify(tila())), alku = await tila(), virhe = t => { console.log('VIRHE:', t); process.exitCode = 1; };
// reunimmaiset keilat: niiden napautus käänsi ennen kuvan
const K = (await p.evaluate(() => keilat())).sort((a, b) => a[0] - b[0]);
for (const [x, y] of [K[0], K.at(-1), [W * .5, H * .3]]) { touch ? await p.touchscreen.tap(x, y) : await p.mouse.click(x, y); await p.waitForTimeout(200); if (await tila() !== alku) virhe('napautus käänsi kuvaa ' + await tila()); }
const a = await p.evaluate(() => alue()); console.log(`kapula ${a.x},${a.y} | alue ylös ${a.up} px, alas ${a.down} px`);
const y = a.y - a.up - 5; if (!touch) { await p.mouse.move(a.x, y); await p.mouse.down(); await p.mouse.move(a.x + 80, y, { steps: 5 }); await p.mouse.up(); }
else { const c = await p.context().newCDPSession(p), ev = (type, x) => c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] }); await ev('touchStart', a.x); for (let i = 1; i <= 5; i++) await ev('touchMove', a.x + 16 * i); await ev('touchEnd'); }
await p.waitForTimeout(200); const t = JSON.parse(await tila()); console.log('veto heti alueen yläpuolelta: suunta', t.yaw.toFixed(3), t.phase); if (Math.abs(t.yaw) < .02) virhe('veto ei kääntänyt kuvaa');
console.log('virheet', bad); await b.close(); srv.close();
