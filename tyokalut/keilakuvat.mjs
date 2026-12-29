// Valikon keilakuvat pelin omista malleista: node tyokalut/keilakuvat.mjs
import { createRequire } from 'node:module'; import http from 'node:http'; import fs from 'node:fs';
const { chromium } = createRequire('/')('playwright');
const page = `<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","@dimforge/rapier3d-compat":"/node_modules/@dimforge/rapier3d-compat/dist/rapier.mjs"}}</script><script type="module">
import * as T from 'three'; import { makePin, makeLog, setWood, WOODS } from '/src/scene.js'; await document.fonts.load('700 80px serif');
const r = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); r.setSize(320, 320); r.shadowMap.enabled = true;
const s = new T.Scene(), c = new T.PerspectiveCamera(15.5, 1, .05, 10); c.position.set(.05, .36, .72); c.lookAt(0, .068, 0);
s.add(new T.HemisphereLight('#e8f0f8', '#8a7a5a', 1.7)); const d = new T.DirectionalLight('#fff0d8', 2.1); d.position.set(-1.2, 1.4, 1); s.add(d);
const pins = [[2, -.062, -.03], [5, .062, -.03], [12, 0, .035]].map(([n, x, z]) => { const p = makePin(n); p.position.set(x, .075, z); s.add(p); return p; }), log = makeLog(); window.kuvat = {};
for (const k in WOODS) { setWood(pins, log, k); r.render(s, c); kuvat[k] = r.domElement.toDataURL('image/png'); } window.ok = 1;</script>`;
const srv = http.createServer((q, a) => { if (q.url === '/') return a.writeHead(200, { 'content-type': 'text/html' }).end(page); const f = '.' + q.url; if (!fs.existsSync(f)) return a.writeHead(404).end(); a.writeHead(200, { 'content-type': 'text/javascript' }); a.end(fs.readFileSync(f)); }).listen(0);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage(); p.on('pageerror', e => console.log('VIRHE', e.message));
await p.goto(`http://localhost:${srv.address().port}/`); await p.waitForFunction(() => window.ok, null, { timeout: 30000 });
for (const [k, u] of Object.entries(await p.evaluate(() => kuvat))) fs.writeFileSync(`img/k-${k}.png`, Buffer.from(u.split(',')[1], 'base64')); await b.close(); srv.close();
