// Kuvat eri maisemista ja puulajeista: node testit/kaudet.mjs <alku> <l> <k> "" maisema:puu …
import { createRequire } from 'node:module'; import http from 'node:http'; import fs from 'node:fs';
const { chromium } = createRequire('/')('playwright'); const out = process.argv[2];
const mime = { html: 'text/html', js: 'text/javascript', css: 'text/css', jpg: 'image/jpeg', png: 'image/png', json: 'application/json', woff2: 'font/woff2' };
const srv = http.createServer((q, r) => { const f = '.' + (q.url === '/' ? '/index.html' : q.url); if (!fs.existsSync(f)) return r.writeHead(404).end(); r.writeHead(200, { 'content-type': mime[f.split('.').pop()] }); r.end(fs.readFileSync(f)); }).listen(0);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: +(process.argv[3] || 390), height: +(process.argv[4] || 780) } });
p.on('console', m => ['error', 'warning'].includes(m.type()) && !/GPU stall|fonts/.test(m.text()) && console.log(m.type(), m.text().slice(0, 300))); p.on('pageerror', e => console.log('VIRHE', e.message));
await p.goto(`http://localhost:${srv.address().port}/`);
await p.waitForSelector('#go:enabled', { timeout: 40000 }); await p.waitForTimeout(1500);

const errs = []; p.on('pageerror', e => errs.push(e.message));
for (const pair of process.argv.slice(6)) { const [sc, w] = pair.split(':'); await p.screenshot({ path: `${out}-${sc}-a.png` }); await p.click('#look');
  await p.click(`#scenes button[value=${sc}]`); await p.waitForFunction(k => document.querySelector(`#scenes [value=${k}]`).getAttribute('aria-checked') === 'true', sc); await p.click(`#woods button[value=${w}]`); await p.waitForTimeout(700); await p.screenshot({ path: `${out}-${sc}-v.png` });
  await p.click('#done'); await p.waitForTimeout(200); await p.screenshot({ path: `${out}-${sc}-b.png` }); await p.click('#go'); await p.waitForTimeout(2500); await p.screenshot({ path: `${out}-${sc}.png` }); await p.click('#menuBtn'); await p.waitForTimeout(200); }
const st = await p.evaluate(() => localStorage.getItem('cabintoss.v2')); await p.reload(); await p.waitForFunction(() => !document.getElementById('go').disabled);
console.log(st, '| ladattuna:', await p.evaluate(() => [...document.querySelectorAll('[aria-checked=true]')].map(b => b.textContent).join() + ' / ' + document.getElementById('lookNow').textContent), '| virheet', errs.length, errs[0] ?? ''); await b.close(); srv.close();
