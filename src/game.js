// Peli: ohjaus, kamera, pistelasku ruudulla ja tallennus. Säännöt ja fysiikka: sim.js, maisema: scene.js.
import * as T from 'three';
import { ready, createSim, newMatch, playTurn, ranking, startLayout, PIN_H, LOG_H, R } from './sim.js';
import { gesture } from './ele.js';
import { buildScene, makePin, makeLog, setWood, asset, VIEWS, WOODS } from './scene.js';

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const desk = matchMedia('(pointer:fine)').matches;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const MAX_D = 10;                       // näppäimistöheiton yläraja (m)
// Heiton pituus tulee pyyhkäisyn nopeudesta: v = koko pyyhkäisyn keskinopeus
// yksikköinä millisekunnissa, kun ruutu on 440 x 760 yksikköä: 1 jää puolitiehen, 1,5 yltää eturiviin, 2 keskelle.
const REACH = [[0, 1.3], [1, 2.3], [1.5, 3.47], [2, 3.58], [2.3, 3.65], [2.75, 4.7], [3.5, 7], [5, 10]];
// Käsi heilauttaa hiirtä nopeammin kuin sormea, ja nopeus vaihtelee enemmän: tavallinen heilautus osuu keilojen tasalle ja kova yltää 7 metriin
const REACH_MOUSE = [[0, 1.3], [.6, 2.3], [1.1, 3.35], [1.4, 3.55], [2.6, 3.65], [3.4, 3.95], [4.5, 4.8], [6, 5.8], [8, 7]];
const MOUSE = 1.15;                     // hiirieleen yksikkö pikseleinä: käden liike on sama ikkunan koosta riippumatta
const reach = (v, R = REACH) => {
  const i = R.findIndex(p => p[0] >= v); if (i < 0) return R.at(-1)[1]; if (i === 0) return 1.3;
  const [a, b] = [R[i - 1], R[i]]; return a[1] + (b[1] - a[1]) * (v - a[0]) / (b[0] - a[0]);
};
// Pyyhkäisyn pituus -> lähtökulma (rad): lyhyt lentää matalana, pitkä kaartaa korkealta
const arc = len => 0.2 + 0.45 * clamp(len / 650, 0, 1) ** 1.35;
// Pitkä hiiriheitto kaartaa aina korkealta, ettei kapula iskeydy keiloihin matalana ja luonnottoman lujaa
const arcMouse = (len, dist) => Math.max(arc(len), .2 + .12 * (dist - 3.6));
const SLOWMO = 0.75;                    // kapulan lento ennen maakosketusta, osuus todellisesta nopeudesta
const CAM = { y: 1.15, z: 0.3 };

// --- Tallennus (vain tässä selaimessa) ---
const KEY = 'cabintoss.v2';
let store = { best: null, scene: 'kesa', wood: 'manty', names: [], elim: true, saved: null };
try { store = { ...store, ...JSON.parse(localStorage.getItem(KEY)) }; } catch {}
if (!VIEWS[store.scene]) store.scene = 'puisto'; if (!WOODS[store.wood]) store.wood = 'manty';
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch {} };

// --- Alustus ---
await Promise.all([ready(), Promise.race([document.fonts?.load('700 80px "Zilla Slab"').catch(() => {}), new Promise(r => setTimeout(r, 2500))])]);
const view = await buildScene($('view'), store.scene), { scene, camera } = view;
const sim = createSim();
const meshes = new Map(sim.pins.map(p => { const m = makePin(p.n); scene.add(m); return [p.n, m]; }));
const log = makeLog(); scene.add(log); setWood([...meshes.values()], log, store.wood);

// match = koko ottelu, who = heittovuorossa oleva, game = hänen pisteensä ja heittonsa
let match = newMatch(store.names, store.elim), who = 0, game = match.players[0].game, phase = 'title';    // title | aim | fly | count | lift | over
let yaw = 0, focus = 3.6, turn = 0, pull = 0, power = 0, charge = null;
let clock = 0, lift = null, outcome = null, saidLast = false;
const eye = new T.Vector3(0, 1.15, 0), look = new T.Vector3(1.8, .9, -8); let fov = 50, snap = true;

if (store.saved) { try { const { match: m, layout } = store.saved; sim.place(layout); game = m.players[m.cur].game; who = m.cur; match = m; } catch { sim.place(startLayout()); store.saved = null; } }
const multi = () => match.players.length > 1;
const strict = () => !multi() || match.elim;
const mine = () => match.players[who].name;
// Kesken oleva peli jatkuu vain samoilla pelaajilla ja säännöillä
const same = () => match.players.map(p => p.name).join('\n') === store.names.join('\n') && (!multi() || match.elim === store.elim);
const begun = () => !match.over && match.players.some(p => p.game.throws.length) && same();

const needed = () => { const n = 50 - game.score; return n <= 12 ? n : 0; };
const polar = p => ({ yaw: Math.atan2(p.x, -p.z), d: Math.hypot(p.x, p.z) });
function aimAt(p) { const a = polar(p); yaw = clamp(a.yaw, -1.1, 1.1); focus = clamp(a.d, 2.2, 9); }
// Jokainen heitto alkaa samasta tähtäyksestä kuin peli: suoraan eteen, avausetäisyydelle
function aimHome() { yaw = 0; focus = 3.6; }

// --- Käyttöliittymä ---
const chip = t => `<li class="${t.pts ? '' : 'zero'}">${t.pts || 'huti'}</li>`;
function row(name, score, cls) { const li = document.createElement('li'), a = document.createElement('span'), b = document.createElement('b'); a.textContent = name; b.textContent = score; li.className = cls; li.append(a, b); return li; }
function hud() {
  $('score').textContent = game.score;
  const n = 50 - game.score;
  $('need').textContent = mine() || `Puuttuu ${n}`;
  $('count').textContent = mine() ? `Puuttuu ${n}` : `Heittoja ${game.throws.length}`;
  $('miss').hidden = !strict(); $('throws').hidden = multi(); $('board').hidden = !multi();
  $('board').replaceChildren(...match.players.map((p, i) => row(p.name, p.game.score, (i === who ? 'now' : '') + (p.out ? ' out' : ''))));
  $('miss').innerHTML = [0, 1, 2].map(i => `<s class="${i < game.misses ? 'on' : ''}"></s>`).join('');
  $('miss').setAttribute('aria-label', `Huteja peräkkäin ${game.misses} / 3`);
  $('throws').innerHTML = game.throws.slice(-5).map(chip).join('');
  drawTurn();
  const first = !game.throws.length;
  $('hint').textContent = phase === 'count' ? (desk ? 'Klikkaa ja jatka' : 'Napauta ja jatka') : phase !== 'aim' ? '' : strict() && game.misses === 2 ? `Vielä yksi huti ${multi() ? 'pudottaa pelistä' : 'päättää pelin'}` : needed() ? `Keila ${needed()} voittaa` : first ? (desk ? 'Tartu kapulaan ja heilauta hiirtä ylöspäin' : 'Pyyhkäise kapulaa ylöspäin') : '';
}
// Kapulan kulma: 0 = poikittain, ±90° = pitkittäin. Lähellä niitä kulma napsahtaa kohdalleen.
const DEG = Math.PI / 180;
function setTurn(a) {
  a = ((a + Math.PI / 2) % Math.PI + Math.PI) % Math.PI - Math.PI / 2;
  if (Math.abs(a) < 5 * DEG) a = 0; if (Math.abs(a) > 85 * DEG) a = Math.PI / 2;
  turn = a; drawTurn();
}
function drawTurn() {
  const d = Math.round(turn / DEG), name = d === 0 ? 'Poikittain' : d === 90 ? 'Pitkittäin' : `Vinossa ${Math.abs(d)}°`;
  $('turn').firstElementChild.style.transform = `rotate(${-d}deg)`; $('turn').lastElementChild.textContent = name;
  $('turn').setAttribute('aria-label', `Kapulan asento: ${name}. Vaihda.`);
}
// Kulmanappi: napautus vaihtaa ääriasentojen välillä, veto sivulle kääntää portaattomasti
let knob = null;
$('turn').onpointerdown = e => { if (phase === 'aim' && !e.button) { knob = { x: e.clientX, turn, moved: false }; e.currentTarget.setPointerCapture(e.pointerId); } };
$('turn').onpointermove = e => { if (!knob || phase !== 'aim') return; const d = e.clientX - knob.x; if (Math.abs(d) > 6) knob.moved = true; if (knob.moved) setTurn(knob.turn + d / 130 * Math.PI / 2); };
$('turn').onpointercancel = () => knob = null;
$('turn').onclick = () => { const dragged = knob?.moved; knob = null; if (phase === 'aim' && !dragged) setTurn(turn ? 0 : Math.PI / 2); };

let bannerT;
function banner(big, small, ms = 1900, name) { const b = $('banner'); b.className = name ? 'name' : ''; b.hidden = false; b.firstElementChild.textContent = big; b.lastElementChild.textContent = small; clearTimeout(bannerT); bannerT = setTimeout(() => b.hidden = true, ms); }

function sheet(mode) {
  const s = game.throws.length, best = store.best, party = store.names.length > 1;
  $('sheet').hidden = false; pane('home'); $('fresh').hidden = true; $('log').hidden = $('rank').hidden = true;
  const record = best ? ` Ennätyksesi on ${best} heittoa.` : '';
  $('go').textContent = 'Uusi peli';
  if (mode !== 'menu' && multi()) {
    const w = match.players[match.winner];
    $('title').textContent = `${w.name} voitti!`;
    $('lead').textContent = mode === 'win' ? `50 pistettä täynnä ${w.game.throws.length} heitolla.` : 'Muut putosivat pelistä kolmeen hutiin.';
    $('rank').replaceChildren(...ranking(match).map((p, i) => row(`${i + 1}. ${p.name}${p.out ? ' (putosi)' : ''}`, p.game.score, i ? '' : 'now'))); $('rank').hidden = false;
  } else if (mode === 'win') {
    $('title').textContent = `${s} heittoa`;
    $('lead').textContent = outcome.record ? '50 pistettä täynnä. ' + (outcome.old ? `Uusi ennätys! Edellinen oli ${outcome.old}.` : 'Ensimmäinen ennätyksesi on tallessa.') : '50 pistettä täynnä.' + record;
  } else if (mode === 'out') {
    $('title').textContent = 'Kolme hutia'; $('lead').textContent = `Peli päättyi ${game.score} pisteeseen.${record}`;
  } else {
    $('title').textContent = 'Mölkky';
    $('lead').textContent = party ? 'Ensimmäisenä tasan 50 pisteeseen päässyt voittaa.' : 'Kerää tasan 50 pistettä mahdollisimman vähillä heitoilla.' + record;
    $('go').textContent = !begun() ? 'Pelaa' : multi() ? `Jatka peliä, vuorossa ${mine()}` : `Jatka peliä, ${game.score} pistettä`; $('fresh').hidden = !begun();
  }
  if (mode !== 'menu' && !multi()) { $('log').innerHTML = game.throws.map(chip).join(''); $('log').hidden = false; }
  $('partyNow').textContent = party ? store.names.join(', ') : 'Yksinpeli';
  marks();
}
const callTurn = () => { if (multi()) banner(mine(), 'heittää', 1500, true); };
function start(fresh) {
  if (fresh || match.over || !same()) { match = newMatch(store.names, store.elim); who = 0; game = match.players[0].game; store.saved = null; save(); sim.place(startLayout()); turn = 0; }
  $('sheet').hidden = true; $('hud').hidden = false; phase = 'aim'; aimHome();
  pull = hand.x = hand.y = 0; syncPins(); hud(); callTurn();
}
$('go').onclick = () => start(false);
$('fresh').onclick = () => start(true);
// Valikon valinnat: maisema ja puulaji
const thumbs = { scenes: k => asset(`img/t-${k}.jpg`), woods: k => asset(`img/k-${k}.png`) };
function marks() {
  for (const b of document.querySelectorAll('.pick [role=radio]')) b.setAttribute('aria-checked', b.value === store[b.parentNode.dataset.key]);
  $('lookScene').src = thumbs.scenes(store.scene); $('lookWood').src = thumbs.woods(store.wood); $('lookNow').textContent = `${VIEWS[store.scene].name}, ${WOODS[store.wood].name.toLowerCase()}`;
}
function picker(id, list, pick) {
  $(id).append(...Object.entries(list).map(([k, v]) => {
    const b = document.createElement('button'), i = new Image(), t = document.createElement('span'); i.src = thumbs[id](k); i.alt = ''; t.textContent = v.name;
    b.value = k; b.setAttribute('role', 'radio'); b.append(i, t); b.onclick = () => pick(k, b, t); return b;
  }));
}
let wanted = store.scene;
picker('scenes', VIEWS, async (k, b, t) => {
  wanted = k; b.classList.add('busy');
  try { await view.setView(k, () => wanted === k); if (wanted === k) { store.scene = k; save(); snap = true; } }
  catch { t.textContent = 'Ei latautunut'; setTimeout(() => t.textContent = VIEWS[k].name, 2500); }
  b.classList.remove('busy'); marks();
});
picker('woods', WOODS, k => { store.wood = k; save(); setWood([...meshes.values()], log, k); marks(); });
const pane = id => { for (const p of ['home', 'choose', 'crew']) $(p).hidden = p !== id; };
$('look').onclick = () => { pane('choose'); $('hs').focus(); };
$('done').onclick = () => { pane('home'); $('look').focus(); };
// Pelaajat: monta nimeä kerralla pilkulla erotettuna, enintään 12
function crew() {
  $('names').replaceChildren(...store.names.map((n, i) => {
    const li = document.createElement('li'), t = document.createElement('span'), x = document.createElement('button'); t.textContent = n; x.textContent = '×'; x.setAttribute('aria-label', `Poista ${n}`);
    x.onclick = () => { store.names.splice(i, 1); save(); crew(); $('name').focus(); }; li.append(t, x); return li;
  }));
  $('crewHelp').textContent = store.names.length < 2 ? 'Lisää vähintään kaksi pelaajaa, niin heitätte vuorotellen. Muuten pelaat yksin.' : store.saved && !same() ? 'Kesken oleva peli alkaa alusta uusilla pelaajilla.' : '';
  $('crewHelp').hidden = !$('crewHelp').textContent;
  $('elim').hidden = store.names.length < 2; $('elim').setAttribute('aria-checked', store.elim); $('elim').lastElementChild.textContent = store.elim ? 'Kyllä' : 'Ei';
}
function addNames() {
  for (const n of $('name').value.split(',').map(t => t.trim().slice(0, 16)).filter(Boolean)) if (store.names.length < 12) {
    let u = n, k = 2; while (store.names.includes(u)) u = `${n} ${k++}`; store.names.push(u);
  }
  $('name').value = ''; save(); crew();
}
$('add').onsubmit = e => { e.preventDefault(); addNames(); $('name').focus(); };
$('elim').onclick = () => { store.elim = !store.elim; save(); crew(); };
$('party').onclick = () => { pane('crew'); crew(); if (desk) $('name').focus(); };
$('crewDone').onclick = () => { addNames(); if (phase === 'over') phase = 'title'; sheet('menu'); $('party').focus(); };
$('menuBtn').onclick = () => { if (phase === 'aim') { phase = 'title'; sheet('menu'); $('hud').hidden = true; } };

// --- Heitto ---
const startPoint = () => {
  const ang = pitch() + fov * Math.PI / 180 * (camera.aspect > 1.2 ? .28 : .3), r = 1.5, z = CAM.z - r;
  return { x: -Math.sin(yaw) * z, y: Math.max(.3, CAM.y - r * Math.tan(ang)), z: z * Math.cos(yaw) };
};
const pitch = () => Math.atan2(CAM.y - PIN_H / 2, focus + CAM.z) - aimFov() * Math.PI / 180 * .1;
// Leveällä näytöllä kuva tarkennetaan lähemmäs, jotta keilojen numerot erottuvat
const near = () => camera.aspect > 1.2 ? .8 : 1;
const aimFov = () => near() * clamp(2 * Math.atan(1.2 / (focus + .3)) * 180 / Math.PI, 17, 40);
function toss(dist, side, el) {
  const s = startPoint(); slide.copy(log.position).sub(s); yaw = clamp(yaw + side, -1.3, 1.3);
  sim.launch({ start: s, yaw, dist: clamp(dist, 1.3, 12), turn, el });
  phase = 'fly'; clock = 0; saidLast = false; pull = hand.x = hand.y = 0; power = 0; hud();
}

// Kapula kädessä: se seuraa hiirtä tai sormea vapaasti joka suuntaan, myös lähtökohdan alle ja lähemmäs heittäjää.
// Heitto lasketaan aina lähtöpisteestä. slide = ero, joka häivytetään lennon alussa, jotta kapula lähtee siitä missä se on.
const hand = { x: 0, y: 0 }, slide = new T.Vector3(), hv = new T.Vector3();
function carry() {
  camera.updateMatrixWorld(); hv.copy(log.position).applyMatrix4(camera.matrixWorldInverse);
  const t = Math.tan(camera.fov * Math.PI / 360), m = 2 * t / innerHeight, up = -hand.y / innerHeight, w = t * camera.aspect;
  const x = clamp(hv.x / -hv.z + hand.x * m, -.94 * w, .94 * w), y = clamp(hv.y / -hv.z - hand.y * m, -.93 * t, .93 * t), d = -hv.z * (1 + clamp(up, -.25, 1) * (up < 0 ? .8 : .5));
  log.position.set(x * d, y * d, -d).applyMatrix4(camera.matrixWorld);
}

let g = null; const cv = $('view');
// Tarttuuko kosketus kapulaan: etäisyys ruudulla kapulan akselista, reunus GRAB pikseliä kapulan pinnan ulkopuolella
const GRAB = 16, ends = [new T.Vector3(), new T.Vector3()];
function onLog(x, y) {
  log.updateWorldMatrix(true, false);
  const [a, b] = ends.map((v, i) => {
    v.set(0, i ? LOG_H / 2 : -LOG_H / 2, 0).applyMatrix4(log.matrixWorld);
    const r = R / v.distanceTo(camera.position) / Math.tan(camera.fov * Math.PI / 360) * innerHeight / 2;
    v.project(camera); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, r };
  });
  const dx = b.x - a.x, dy = b.y - a.y, k = clamp(((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(x - a.x - dx * k, y - a.y - dy * k) < a.r + (b.r - a.r) * k + GRAB;
}
cv.addEventListener('pointerdown', e => {
  if (phase === 'count' || phase === 'lift') return skip();
  if (phase !== 'aim' || g || e.button) return;
  if ($('banner').className) $('banner').hidden = true;
  cv.setPointerCapture(e.pointerId);
  g = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw };
  if (onLog(e.clientX, e.clientY)) g.ele = gesture(at(e), (g.mouse = e.pointerType === 'mouse') ? MOUSE : Math.min(innerWidth / 440, innerHeight / 760), g.mouse);
});
const at = e => ({ x: e.clientX, y: e.clientY, t: e.timeStamp });
const cursor = e => { if (e.pointerType === 'mouse') cv.style.cursor = g ? 'grabbing' : phase === 'aim' && onLog(e.clientX, e.clientY) ? 'grab' : phase === 'aim' ? 'move' : ''; };
cv.addEventListener('pointermove', e => {
  cursor(e);
  if (!g || e.pointerId !== g.id) return;
  if (g.ele) { for (const c of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) g.ele.move(at(c)); hand.x = e.clientX - g.x; hand.y = e.clientY - g.y; }
  else { const w = 2 * Math.atan(Math.tan(fov * Math.PI / 360) * camera.aspect); yaw = clamp(g.yaw - (e.clientX - g.x) / innerWidth * w, -1.1, 1.1); }
});
const drop = e => {
  if (!g || e.pointerId !== g.id) return;
  const q = g, f = q.ele?.end(at(e));
  g = null; cursor(e);
  if (phase !== 'aim') return;
  if (f) {
    // Pyyhkäisyn vinous kääntää heittoa
    if (e.type === 'pointerup' && f.toss) { const dist = q.mouse ? reach(f.toss.v, REACH_MOUSE) : reach(f.toss.v); return toss(dist, clamp(Math.atan2(f.toss.dx, Math.max(f.toss.up, 1)) * .3, -.25, .25), q.mouse ? arcMouse(f.toss.len, dist) : arc(f.toss.len)); }
    if (f.held) $('hint').textContent = 'Päästä irti kesken heilautuksen'; else if (f.short) $('hint').textContent = 'Pyyhkäise pidemmälle ylöspäin';
  } else if (e.type === 'pointerup' && Math.hypot(e.clientX - q.x, e.clientY - q.y) < 9) {
    const L = sim.layout().map(p => { const v = new T.Vector3(p.x, PIN_H / 2, p.z).project(camera); return { ...p, d: Math.hypot((v.x + 1) / 2 * innerWidth - e.clientX, (1 - v.y) / 2 * innerHeight - e.clientY) }; });
    const c = L.reduce((a, b) => a.d < b.d ? a : b); if (c.d < 60) { aimAt(c); hud(); }
  }
};
// Hiiren rulla kääntää kapulaa, myös kädessä
let wheel = 0;
cv.addEventListener('wheel', e => {
  if (phase !== 'aim' || e.ctrlKey) return;
  if (Math.abs(Math.sin(wheel - turn)) > .1) wheel = turn;     // kulmaa on vaihdettu muualta
  wheel += clamp(e.deltaY * (e.deltaMode ? 33 : 1), -100, 100) / 100 * 15 * DEG; setTurn(wheel);
}, { passive: true });
cv.addEventListener('pointerup', drop); cv.addEventListener('pointercancel', drop);

const keys = new Set();
addEventListener('keydown', e => {
  if (e.key === ' ' && !e.repeat && (phase === 'count' || phase === 'lift')) { e.preventDefault(); return skip(); }
  if (e.key === 'Escape' && !e.repeat) { if (phase === 'aim') $('menuBtn').click(); else if (phase === 'title' && !$('home').hidden) start(false); else if (!$('choose').hidden || !$('crew').hidden) pane('home'); return; }
  if (phase !== 'aim' || e.target.closest?.('button,summary,input')) return;
  if (e.key.startsWith('Arrow')) { keys.add(e.key); e.preventDefault(); }
  if (e.key === ' ') { e.preventDefault(); if (!e.repeat) charge = 0; }
  if (e.key.toLowerCase() === 'k' && !e.repeat) $('turn').click();
});
addEventListener('keyup', e => { keys.delete(e.key); if (e.key === ' ' && charge !== null) { const p = power; charge = null; if (phase === 'aim') toss(p, 0, arc(300)); } });
addEventListener('blur', () => { keys.clear(); if (charge !== null) { charge = null; power = 0; } });

// --- Heiton vaiheet ---
const tags = [];
function count() {
  const r = sim.result(), res = playTurn(match, r.fallen);
  phase = 'count'; clock = 0; match = res.match; game = match.players[who].game;
  outcome = { list: sim.raised(), event: res.event };
  if (!multi() && match.over === 'win') { const n = game.throws.length; outcome.old = store.best; outcome.record = !store.best || n < store.best; if (outcome.record) store.best = n; }
  store.saved = match.over ? null : { match, layout: outcome.list }; save();
  const one = r.fallen.length === 1, n = r.fallen.length;
  const what = !n ? (r.leaning.length ? 'Nojaavaa keilaa ei lasketa' : `Huti${strict() ? ` ${game.misses}/3` : ''}`) : one ? `Keila ${r.fallen[0]}` : `${n} keilaa kaatui`;
  const tilt = n && r.leaning.length ? `, ${r.leaning.length} nojaa` : '';
  if (res.event === 'bust') banner('25', `Yli meni: ${what.toLowerCase()}, pisteet putoavat 25:een`, 2600);
  else banner(n ? '+' + res.pts : 'Huti', n || r.leaning.length ? what + tilt : res.out ? `${mine()} putoaa pelistä` : strict() ? `${game.misses}/3 peräkkäin` : '');
  for (const id of [...r.fallen, ...r.leaning]) {
    const lean = r.leaning.includes(id), t = document.createElement('div'); t.className = 'tag' + (lean ? ' lean' : ''); t.textContent = id; $('tags').append(t); tags.push([t, id]);
  }
  hud();
}
// Napautus pistelaskun aikana: suoraan seuraavaan heittoon
function skip() {
  if (phase === 'count' && clock < .3) return;     // heiton oma kosketus ei ohita tulosta
  $('tags').textContent = ''; tags.length = 0; $('banner').hidden = true; endLift(); snap = true;
}
function beginLift() {
  phase = 'lift'; clock = 0; $('tags').textContent = ''; tags.length = 0;
  lift = outcome.list.map(p => { const m = meshes.get(p.n); return { m, p0: m.position.clone(), q0: m.quaternion.clone(), p1: new T.Vector3(p.x, PIN_H / 2, p.z) }; });
}
function endLift() {
  sim.finish(outcome.list); syncPins(); lift = null;
  if (match.over) { phase = 'over'; $('hud').hidden = true; sheet(match.over); return; }
  who = match.cur; game = match.players[who].game; phase = 'aim'; aimHome();
  hud(); callTurn();
}
const copy = (m, b) => { m.position.copy(b.translation()); m.quaternion.copy(b.rotation()); };
function syncPins() { for (const p of sim.pins) copy(meshes.get(p.n), p.body); }

// --- Ruudunpäivitys ---
const wantEye = new T.Vector3(), wantLook = new T.Vector3(), qa = new T.Quaternion(), qy = new T.Quaternion(), UP = new T.Vector3(0, 1, 0), ID = new T.Quaternion();
let prev = 0, acc = 0;
function frame(ms) {
  requestAnimationFrame(frame);
  if (document.body.dataset.phase !== phase) document.body.dataset.phase = phase;
  const dt = Math.min((ms - prev) / 1000, .05); prev = ms; clock += dt;

  if (phase === 'aim') {
    const k = (keys.has('ArrowRight') - keys.has('ArrowLeft')) * dt * .25; yaw = clamp(yaw + k, -1.1, 1.1);
    if (charge !== null) { charge += dt; power = MAX_D * (.5 - .5 * Math.cos(charge * 1.6)); pull = .08 * power / MAX_D; }
  }
  if (phase === 'fly') {
    acc += dt * (sim.land ? 1 : SLOWMO); let done = false;
    while (acc >= 1 / 240 && !done) { acc -= 1 / 240; done = sim.step(); }
    syncPins(); copy(log, sim.log); const k = clamp(1 - clock / .4, 0, 1); log.position.addScaledVector(slide, k * k * (3 - 2 * k));
    if (done) { acc = 0; count(); }
  }
  if (phase === 'count' && clock > (tags.length ? 1.7 : 1)) beginLift();
  if (phase === 'lift') {
    const u = clamp(clock / .7, 0, 1), s = u * u * (3 - 2 * u);
    for (const l of lift) { l.m.position.lerpVectors(l.p0, l.p1, s); l.m.quaternion.slerpQuaternions(l.q0, ID, s); if (l.q0.angleTo(ID) > .2) l.m.position.y += Math.sin(Math.PI * u) * .05; }
    if (u === 1) endLift();
  }

  // Kamera: pihakuva alussa, tähdätessä heittäjän takaa, lennon aikana lähemmäs keiloja
  let wf;
  if (phase === 'title' || phase === 'over') {
    const wide = camera.aspect > .9, t = calm ? 0 : Math.sin(ms / 9000) * .25;
    wantEye.set(wide ? -.6 + t : -.75 + t * .3, CAM.y, wide ? -1.1 : -1.6); wantLook.set(...view.view.look[+wide]); wf = wide ? 30 : 58;
  } else if (phase === 'aim' || calm) {
    const c = Math.cos(yaw), s = Math.sin(yaw), p = pitch();
    wantEye.set(-s * CAM.z, CAM.y, c * CAM.z); wantLook.set(wantEye.x + s * 5, CAM.y - Math.tan(p) * 5, wantEye.z - c * 5); wf = aimFov();
  } else {
    const back = Math.max(.2, focus - 1.9);
    wantEye.set(Math.sin(yaw) * back, 1.15, -Math.cos(yaw) * back); wantLook.set(Math.sin(yaw) * (focus + .1), .02, -Math.cos(yaw) * (focus + .1)); wf = 50 * near();
  }
  const rate = snap ? 1 : 1 - Math.exp(-dt * (phase === 'aim' ? 9 : phase === 'fly' && !sim.land ? 1.8 : 2.6)); snap = false;
  eye.lerp(wantEye, rate); look.lerp(wantLook, rate); fov += (wf - fov) * rate;
  camera.position.copy(eye); camera.lookAt(look); camera.fov = fov; camera.updateProjectionMatrix();
  view.lightAt(Math.sin(yaw) * focus, -Math.cos(yaw) * focus);

  log.visible = phase === 'aim' || phase === 'fly' || phase === 'count';
  if (phase === 'aim') {
    const s = startPoint(), away = -pull * 1.2;
    log.position.set(s.x + Math.sin(yaw) * away, s.y - pull * .5, s.z - Math.cos(yaw) * away);
    if (!g?.ele) { const k = Math.exp(-dt * 12); hand.x *= k; hand.y *= k; }      // irti päästetty kapula palaa lähtökohtaan
    if (Math.hypot(hand.x, hand.y) > .5) carry();
    qy.setFromAxisAngle(UP, turn - yaw);
    qa.setFromEuler(new T.Euler(0, 0, Math.PI / 2)).premultiply(qy); log.quaternion.slerp(qa, 1 - Math.exp(-dt * 14));
  }
  view.render(calm ? 0 : ms / 1000);
  for (const [el, n] of tags) { const v = meshes.get(n).position.clone(); v.y += .07; v.project(camera); el.style.transform = `translate(${(v.x + 1) / 2 * innerWidth}px,${(1 - v.y) / 2 * innerHeight}px)`; }
}
syncPins(); hud(); sheet('menu'); $('go').disabled = false;
requestAnimationFrame(frame);
