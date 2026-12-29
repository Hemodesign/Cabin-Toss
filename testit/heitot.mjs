// Ajaa pelin oikeassa selaimessa
import { createRequire } from 'node:module'; import http from 'node:http'; import fs from 'node:fs';
const { chromium } = createRequire('/')('playwright'); const out = process.argv[2];
const mime = { html: 'text/html', js: 'text/javascript', css: 'text/css', jpg: 'image/jpeg', png: 'image/png', json: 'application/json', woff2: 'font/woff2' };
const srv = http.createServer((q, r) => { const f = '.' + (q.url === '/' ? '/index.html' : q.url); if (!fs.existsSync(f)) return r.writeHead(404).end(); r.writeHead(200, { 'content-type': mime[f.split('.').pop()] }); r.end(q.url === '/src/game.js' ? fs.readFileSync(f, 'utf8') + '\nwindow.sim = sim; window.ote = () => !!g?.ele;' : fs.readFileSync(f)); }).listen(0);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: +(process.argv[3] || 390), height: +(process.argv[4] || 780) } });
p.on('console', m => ['error', 'warning'].includes(m.type()) && !/GPU stall|fonts/.test(m.text()) && console.log(m.type(), m.text().slice(0, 300))); p.on('pageerror', e => console.log('VIRHE', e.message));
await p.goto(`http://localhost:${srv.address().port}/`);
await p.waitForSelector('#go:enabled', { timeout: 40000 }); await p.waitForTimeout(1500);
await p.screenshot({ path: out + '-1.png' }); await p.click('#go'); await p.waitForTimeout(4000); await p.screenshot({ path: out + '-2.png' });
const W = p.viewportSize(), txt = () => p.evaluate(() => ['score', 'need', 'count', 'hint', 'throws'].map(i => document.getElementById(i).innerText.replace(/\n/g, ' ')).join(' | ') + ' | ' + document.getElementById('banner').innerText.replace(/\n/g, ' '));
// Pyyhkäisy synteettisillä aikaleimoilla: v = yksikköä/ms (ruutu 440 x 760), kesto 170 ms
const swipe = v => p.evaluate(v => { const c = document.getElementById('view'), k = Math.min(innerWidth / 440, innerHeight / 760); c.setPointerCapture = () => {}; const x = innerWidth / 2, y = innerHeight * (innerWidth > innerHeight * 1.2 ? .78 : .8);
  const f = (t, ts) => { const e = new PointerEvent(t, { pointerId: 1, clientX: x, clientY: y - v * ts * k, bubbles: true }); Object.defineProperty(e, 'timeStamp', { value: 1e3 + ts }); c.dispatchEvent(e); };
  f('pointerdown', 0); for (let i = 1; i <= 8; i++) f('pointermove', i * 20); f('pointerup', 170); }, v);
const phase = f => p.waitForFunction(f => f.includes(document.body.dataset.phase), f, { timeout: 40000 });
const far = [1,2,3,4,5,6,7,8,9,10,11,12].map(n => ({ n, x: n === 1 ? 0 : (n - 7) * .4 + .2, z: n === 1 ? -3.5 : -6 }));
if (process.argv[5]) { const [score, misses, v] = process.argv[5].split(',').map(Number);
  await p.evaluate(d => localStorage.setItem('cabintoss.v2', JSON.stringify(d)), { best: null, saved: { match: { elim: true, cur: 0, over: null, winner: null, players: [{ name: '', out: false, game: { score, misses, throws: [{ pts: 12, fallen: [12], score: 12 }], over: null } }] }, layout: far } });
  await p.reload(); await p.waitForSelector('#go:enabled'); await p.click('#go'); await phase(['aim']); await p.waitForTimeout(3000); await p.screenshot({ path: out + '-5.png' });
  await swipe(v); await phase(['over']); await p.waitForTimeout(2500); await p.screenshot({ path: out + '-6.png' }); console.log(await p.innerText('#title'), '|', await p.innerText('#lead'), await p.evaluate(() => localStorage.getItem('cabintoss.v2')));
  await p.click('#go'); await phase(['aim']); console.log('uusi:', await txt());
} else if (process.argv[6] === 'ele') {
  const drag = (dx, dy) => p.evaluate(([dx, dy]) => { const c = document.getElementById('view'); c.setPointerCapture = () => {}; const x = innerWidth / 2, y = innerHeight * .8;
    const f = (t, k) => { const e = new PointerEvent(t, { pointerId: 1, clientX: x + dx * k, clientY: y + dy * k, bubbles: true }); Object.defineProperty(e, 'timeStamp', { value: 1e3 + k * 170 }); c.dispatchEvent(e); };
    f('pointerdown', 0); for (let i = 1; i <= 10; i++) f('pointermove', i / 10); f('pointerup', 1); }, [dx, dy]);
  const st = () => p.evaluate(() => document.getElementById('turn').innerText + ' / ' + document.body.dataset.phase);
  await drag(90, 8); await p.waitForTimeout(900); console.log('kapulan veto oikealle, kulma ei muutu:', await st()); await p.screenshot({ path: out + '-5.png' });
  await drag(-200, -20); await p.waitForTimeout(500); console.log('kapulan veto vasemmalle:', await st());
  await p.click('#turn'); console.log('nappi:', await st());
  await drag(60, -270); await p.waitForTimeout(200); console.log('vino pyyhkäisy ylös:', await st());
  await phase(['count']); const nap = () => p.mouse.click(190, 350); await p.waitForTimeout(500); await p.screenshot({ path: out + '-6.png' });
  const t0 = Date.now(); await nap(); await phase(['aim']); await p.waitForTimeout(300); console.log('ohitus ms', Date.now() - t0 - 300, await st(), await txt()); await p.screenshot({ path: out + '-7.png' });
} else if (process.argv[6] === 'tahtays') {
  const [dx, dy, sx] = process.argv[7].split(',').map(Number);
  const f = (a, b, x, y, ms) => p.evaluate(([a, b, x, y, ms]) => { const c = document.getElementById('view'); c.setPointerCapture = () => {}; const g = (t, k) => { const e = new PointerEvent(t, { pointerId: 1, clientX: x + a * k, clientY: y + b * k, bubbles: true }); Object.defineProperty(e, 'timeStamp', { value: 1e3 + k * ms }); c.dispatchEvent(e); }; g('pointerdown', 0); for (let i = 1; i <= 8; i++) g('pointermove', i / 8); g('pointerup', 1); }, [a, b, x, y, ms]);
  await f(dx, dy, 195, 300, 200); await p.waitForTimeout(1500); await p.screenshot({ path: out + '-5.png' });
  await f(sx, -270, 195, 680, 170); await phase(['count']); await p.waitForTimeout(1500); await p.screenshot({ path: out + '-6.png' }); await p.mouse.click(190, 350); await phase(['aim']); console.log('veto', dx, dy, 'pyyhkäisyn sivuliike', sx, '|', await txt());
} else if (process.argv[6] === 'raja') {
  // Mistä korkeudesta kosketus tarttuu kapulaan (x keskellä), eri asennoissa
  const scan = () => p.evaluate(() => { const c = document.getElementById('view'), hit = []; c.setPointerCapture = () => {}; const h = document.getElementById('hint');
    for (let y = 200; y < innerHeight; y += 4) { const f = (t, Y) => c.dispatchEvent(new PointerEvent(t, { pointerId: 1, clientX: innerWidth / 2, clientY: Y, bubbles: true })); f('pointerdown', y); if (ote()) hit.push(y); f('pointermove', y); f('pointercancel', y); }
    return hit.length ? hit[0] + '–' + hit.at(-1) + ' / ' + innerHeight : 'ei osumaa'; });
  console.log('poikittain', await scan()); await p.click('#turn'); await p.waitForTimeout(1200); console.log('pitkittäin', await scan()); await p.screenshot({ path: out + '-5.png' });
} else if (process.argv[6] === 'taka') {
  // Sama heittoliike suoraan ja eripituisten alasvetojen jälkeen: putoamiskohdan ja lakikorkeuden pitää olla samat
  const back = +process.argv[7];
  await p.evaluate(back => { const c = document.getElementById('view'), k = Math.min(innerWidth / 440, innerHeight / 760); c.setPointerCapture = () => {}; const x = innerWidth / 2, y = innerHeight * .8;
    const f = (t, dy, ts) => { const e = new PointerEvent(t, { pointerId: 1, clientX: x, clientY: y + dy * k, bubbles: true }); Object.defineProperty(e, 'timeStamp', { value: 1e3 + ts }); c.dispatchEvent(e); };
    f('pointerdown', 0, 0); let T = 0; if (back) { for (let i = 1; i <= 10; i++) f('pointermove', back * i / 10, T = i * 40); } else T = 50;
    const n = Math.ceil((back / 1.4 + 160) / 20), a = T; for (let i = 1; i <= n; i++) f('pointermove', back - 1.4 * 20 * i, a + i * 20); f('pointerup', -1.4 * 185, a + back / 1.4 + 185); window.top_ = 0; (function m() { top_ = Math.max(top_, sim.log.translation().y); requestAnimationFrame(m); })(); }, back);
  await phase(['count']); await p.waitForTimeout(400); await p.mouse.click(190, 350); await phase(['aim']); console.log('alasveto', back, '|', await p.evaluate(() => `putosi x ${sim.land.x.toFixed(3)} z ${sim.land.z.toFixed(3)}, laki ${top_.toFixed(2)}`), '|', await txt());
} else for (const v of [1.8, 1, 2.75]) { await p.waitForTimeout(1200); await swipe(v); await phase(['count']); await p.waitForTimeout(700); if (v === 1.8) await p.screenshot({ path: out + '-3.png' }); await phase(['aim']); console.log(await txt()); }
await b.close(); srv.close();
