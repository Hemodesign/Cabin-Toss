// Ladattava versio suoraan tiedostona ilman verkkoa: node testit/tiedosto.mjs <cabin-toss.html> <kuvien alku>
import { createRequire } from 'node:module'; import path from 'node:path';
const { chromium } = createRequire('/')('playwright'), [, , file, out] = process.argv;
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), c = await b.newContext({ viewport: { width: 390, height: 780 }, offline: true }), p = await c.newPage();
const err = []; p.on('pageerror', e => err.push(e.message)); p.on('console', m => m.type() === 'error' && err.push(m.text())); p.on('request', r => /^https?:/.test(r.url()) && err.push('verkkopyyntö ' + r.url()));
await p.goto('file://' + path.resolve(file)); await p.waitForSelector('#go:enabled', { timeout: 40000 }); await p.waitForTimeout(500); await p.screenshot({ path: out + '-k.png' }); await p.click('#look');
for (const k of ['kevat', 'syksy', 'talvi']) { await p.click(`#scenes [value=${k}]`); await p.waitForFunction(k => document.querySelector(`#scenes [value=${k}]`).getAttribute('aria-checked') === 'true', k); await p.waitForTimeout(600); }
await p.screenshot({ path: out + '-v.png' }); await p.click('#done'); await p.click('#go'); await p.waitForTimeout(2500);
{ const m = await c.newCDPSession(p), t0 = Date.now() / 1000, ev = (type, i) => m.send('Input.dispatchMouseEvent', { type, x: 195, y: 672 - 34 * i, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, timestamp: t0 + i * .018 });
  await ev('mousePressed', 0); for (let i = 1; i <= 8; i++) await ev('mouseMoved', i); await ev('mouseReleased', 8); }
await p.waitForFunction(() => document.body.dataset.phase === 'count', null, { timeout: 30000 }); await p.waitForTimeout(600); await p.screenshot({ path: out + '-h.png' });
console.log(await p.textContent('#banner'), '|', 'fontit', await p.evaluate(() => [...document.fonts].map(f => f.family + ' ' + f.status).join(', '))); await p.waitForTimeout(3000);
await p.reload(); await p.waitForSelector('#go:enabled'); console.log('uudelleen avattuna:', await p.textContent('#lookNow'), '|', await p.textContent('#go'), '| virheet', err.length, err.slice(0, 3)); await b.close();
