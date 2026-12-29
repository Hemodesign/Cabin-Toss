// Ajetaan repon juuressa jokaisen muutoksen jälkeen: npm run paketoi
//  lib/           kirjastot ja fontit omana kopiona, jotta peli toimii ilman verkkoa
//  sw.js          offline-välimuistin tiedostolista ja versio
//  <nimi>.html    koko peli yhtenä ladattavana tiedostona
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { build } from 'esbuild';
process.chdir(path.join(import.meta.dirname, '..'));
const { name } = JSON.parse(fs.readFileSync('package.json')), base = { bundle: true, format: 'esm', minify: true, target: 'es2022', legalComments: 'inline', charset: 'utf8' };
fs.mkdirSync('lib', { recursive: true });
for (const [out, pkg] of [['three', 'three'], ['rapier', '@dimforge/rapier3d-compat']])
  await build({ ...base, stdin: { contents: `export * from '${pkg}';` + (out === 'rapier' ? `export { default } from '${pkg}';` : ''), resolveDir: '.' }, outfile: `lib/${out}.js` });
for (const [f, w] of [['figtree', 500], ['figtree', 700], ['zilla-slab', 700]]) fs.copyFileSync(`node_modules/@fontsource/${f}/files/${f}-latin-${w}-normal.woff2`, `lib/${f}-${w}.woff2`);
const lic = p => `=== ${p}\n` + fs.readFileSync(['LICENSE', 'LICENSE.md', 'LICENSE.txt'].map(f => `node_modules/${p}/${f}`).find(fs.existsSync), 'utf8').trim() + '\n';
fs.writeFileSync('lib/LISENSSIT.txt', ['three', '@fontsource/figtree', '@fontsource/zilla-slab'].map(lic).join('\n') + '\n=== @dimforge/rapier3d-compat\nApache License 2.0, https://github.com/dimforge/rapier.js\n');

// Offline-välimuisti
const pics = fs.readdirSync('img').sort().map(f => `img/${f}`), libs = fs.readdirSync('lib').filter(f => !f.endsWith('.txt')).sort().map(f => `lib/${f}`);
const list = ['index.html', ...['style.css', 'asennus.js', 'game.js', 'ele.js', 'heitto.js', 'scene.js', 'sim.js'].map(f => 'src/' + f), 'manifest.json', 'kuvake-192.png', 'kuvake-512.png', ...libs, ...pics], sum = crypto.createHash('sha256');
for (const f of list) sum.update(f).update(fs.readFileSync(f));
fs.writeFileSync('sw.js', `// Tehty komennolla npm run paketoi, älä muokkaa käsin
const APP = '${name}-', CACHE = APP + '${sum.digest('hex').slice(0, 12)}', FILES = ${JSON.stringify(['./', ...list])};
addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => skipWaiting())));
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith(APP) && n !== CACHE).map(n => caches.delete(n)))).then(() => clients.claim())));
addEventListener('fetch', e => { if (e.request.method === 'GET' && e.request.url.startsWith(registration.scope)) e.respondWith(caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request))); });
`);

// Yksi tiedosto
const mime = { jpg: 'image/jpeg', png: 'image/png', woff2: 'font/woff2' }, data = f => `data:${mime[f.split('.').pop()]};base64,${fs.readFileSync(f, 'base64')}`;
const js = (await build({ ...base, entryPoints: ['src/game.js'], write: false })).outputFiles[0].text;
let h = fs.readFileSync('index.html', 'utf8');
const swap = (re, text) => { if (!re.test(h)) throw new Error(`index.html: ei löydy ${re}`); h = h.replace(re, () => text); };
swap(/<link rel="stylesheet" href="src\/style.css">/, `<style>\n${fs.readFileSync('src/style.css', 'utf8').replace(/url\(\.\.\/(lib\/[^)]+)\)/g, (_, f) => `url(${data(f)})`)}\n</style>`);
swap(/<script type="importmap">[\s\S]*?<\/script>\n/, '');
swap(/<link rel="manifest"[^>]*>\n/, ''); swap(/<link rel="icon"[^>]*>\n/, `<link rel="icon" href="${data('kuvake-192.png')}">\n`); swap(/<link rel="apple-touch-icon"[^>]*>\n/, '');
swap(/<script type="module">[\s\S]*?<\/script>/, `<script>addEventListener('unhandledrejection',e=>{const g=document.getElementById('go');if(g.disabled){g.textContent='Lataus epäonnistui';document.getElementById('lead').textContent='Peli ei käynnistynyt: '+(e.reason?.message??e.reason)}});
window.FILES=${JSON.stringify(Object.fromEntries(pics.map(f => [f, data(f)])))}</script>\n<script type="module">${js.replace(/<\/script/gi, '<\\/script')}</script>`);
fs.writeFileSync(`${name}.html`, h);
console.log(`${name}.html ${(h.length / 1e6).toFixed(1)} Mt, offline ${(list.reduce((s, f) => s + fs.statSync(f).size, 0) / 1e6).toFixed(1)} Mt, ${list.length} tiedostoa`);
