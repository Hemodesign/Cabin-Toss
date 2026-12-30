// Peli: ohjaus, kamera, pistelasku ruudulla ja tallennus. Säännöt ja fysiikka: sim.js, maisema: scene.js.
import * as T from 'three';
import { ready, createSim, newMatch, playTurn, ranking, startLayout, PIN_H, LOG_H, R } from './sim.js';
import { gesture } from './ele.js';
import { aim, over, overSide, arc, MOUSE } from './heitto.js';
import { buildScene, makePin, makeLog, setWood, asset, VIEWS, WOODS } from './scene.js';

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const desk = matchMedia('(pointer:fine)').matches;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const MAX_D = 10;                       // näppäimistöheiton yläraja (m)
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
// Harjoitusheitto latauksen aikana: selain kääntää fysiikan koodin valmiiksi, eikä ensimmäinen oikea heitto nykäise
{ const s = createSim(); s.launch({ start: { x: 0, y: .8, z: -1.3 }, yaw: 0, dist: 3.5, el: .25 }); for (let i = 0; i < 260 && !s.step(); i++); s.free(); }
const sim = createSim();
const meshes = new Map(sim.pins.map(p => { const m = makePin(p.n); scene.add(m); return [p.n, m]; }));
const log = makeLog(); scene.add(log); setWood([...meshes.values()], log, store.wood);

// match = koko ottelu, who = heittovuorossa oleva, game = hänen pisteensä ja heittonsa
let match = newMatch(store.names, store.elim), who = 0, game = match.players[0].game, phase = 'title';    // title | aim | fly | count | lift | over
let yaw = 0, focus = 3.6, pull = 0, power = 0, charge = null;
let clock = 0, lift = null, outcome = null, saidLast = false;
const eye = new T.Vector3(0, 1.15, 0), look = new T.Vector3(1.8, .9, -8); let fov = 50, snap = true, shot = '', shotT = 0;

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
const DEG = Math.PI / 180;
// Kapulan asento heittäjän suhteen (pose). Mallin pituusakseli on y, joten poikittain = kaato kyljelleen.
const Z90 = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), Math.PI / 2), YAX = new T.Vector3(0, 1, 0), ax = new T.Vector3();
const flat = a => new T.Quaternion().setFromAxisAngle(YAX, a).multiply(Z90);
const pose = flat(0), axisOf = () => ax.set(0, 1, 0).applyQuaternion(pose);
function setPose(q) { pose.copy(q).normalize(); drawTurn(); }
function drawTurn() {
  const a = axisOf(), up = Math.abs(a.y), l = Math.hypot(a.x, a.z), s = a.x < 0 ? -1 : 1, d = Math.round(Math.atan2(-a.z * s, a.x * s) / DEG);
  const name = up > .97 ? 'Pystyssä' : up > .12 ? 'Kallellaan' : Math.abs(d) < 5 ? 'Poikittain' : Math.abs(d) > 85 ? 'Pitkittäin' : `Vinossa ${Math.abs(d)}°`;
  // Kuvake näyttää maata vasten olevan kapulan ylhäältä ja kallistetun heittäjän silmin
  $('turn').firstElementChild.style.transform = up > .12 ? `rotate(${Math.round(-Math.atan2(a.y * s, a.x * s) / DEG)}deg) scaleX(${Math.max(.4, Math.hypot(a.x, a.y)).toFixed(2)})` : `rotate(${-d}deg)`;
  $('turn').lastElementChild.textContent = name;
  $('turn').setAttribute('aria-label', `Kapulan asento: ${name}. Vaihda.`);
}
// Pyörityksen lopuksi melkein vaakasuora, poikittainen tai pitkittäinen asento napsahtaa kohdalleen
function settle() {
  const a = axisOf(); if (Math.abs(a.y) > .1) return;
  let t = Math.atan2(-a.z * Math.sign(a.x || 1), Math.abs(a.x)); if (Math.abs(t) < 5 * DEG) t = 0; if (Math.abs(t) > 85 * DEG) t = Math.PI / 2; setPose(flat(t));
}
// Napautus suoristaa kapulan ja vaihtaa poikittaisen ja pitkittäisen välillä
$('turn').onclick = () => { if (phase === 'aim') { const a = axisOf(); setPose(flat(Math.abs(a.x) > .99 ? Math.PI / 2 : 0)); } };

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
    $('title').textContent = 'Pölkky';
    $('lead').textContent = party ? 'Ensimmäisenä tasan 50 pisteeseen päässyt voittaa.' : 'Kerää tasan 50 pistettä mahdollisimman vähillä heitoilla.' + record;
    $('go').textContent = !begun() ? 'Pelaa' : multi() ? `Jatka peliä, vuorossa ${mine()}` : `Jatka peliä, ${game.score} pistettä`; $('fresh').hidden = !begun();
  }
  if (mode !== 'menu' && !multi()) { $('log').innerHTML = game.throws.map(chip).join(''); $('log').hidden = false; }
  $('partyNow').textContent = party ? store.names.join(', ') : 'Yksinpeli';
  marks();
}
const callTurn = () => { if (multi()) banner(mine(), 'heittää', 1500, true); };
function start(fresh) {
  if (fresh || match.over || !same()) { match = newMatch(store.names, store.elim); who = 0; game = match.players[0].game; store.saved = null; save(); sim.place(startLayout()); setPose(flat(0)); }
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
// Heitto lähtee siitä, missä kapula on kädessä, ja siinä asennossa, johon se on käännetty.
const face = (q = new T.Quaternion()) => q.setFromAxisAngle(YAX, -yaw);
function toss({ dist, el }, side, tumble = 0) {
  const p = log.position, s = { x: p.x, y: clamp(p.y, .3, 1.7), z: p.z }, rot = face().multiply(pose); yaw = clamp(yaw + side, -1.3, 1.3);
  sim.launch({ start: s, yaw, dist: clamp(dist, Math.hypot(s.x, s.z) + .3, 12), el, rot, tumble });
  phase = 'fly'; clock = 0; saidLast = false; pull = hand.x = hand.y = 0; power = 0; hud();
}

// Kapula kädessä: se seuraa hiirtä tai sormea vapaasti joka suuntaan, myös lähtökohdan alle ja lähemmäs heittäjää.
const hand = { x: 0, y: 0 }, hv = new T.Vector3();
function carry() {
  camera.updateMatrixWorld(); hv.copy(log.position).applyMatrix4(camera.matrixWorldInverse);
  const t = Math.tan(camera.fov * Math.PI / 360), m = 2 * t / innerHeight, up = -hand.y / innerHeight, w = t * camera.aspect;
  const x = clamp(hv.x / -hv.z + hand.x * m, -.94 * w, .94 * w), y = clamp(hv.y / -hv.z - hand.y * m, -.93 * t, .93 * t), d = -hv.z * (1 + clamp(up, -.25, 1) * (up < 0 ? .8 : .15));
  log.position.set(x * d, y * d, -d).applyMatrix4(camera.matrixWorld);
}

function place() {
  const s = startPoint(), away = -pull * 1.2; log.position.set(s.x + Math.sin(yaw) * away, s.y - pull * .5, s.z - Math.cos(yaw) * away);
  if (Math.hypot(hand.x, hand.y) > .5) carry();
}

let g = null; const cv = $('view');
// Tarttuuko kosketus kapulaan: etäisyys ruudulla kapulan akselista, reunus GRAB pikseliä kapulan pinnan ulkopuolella
const GRAB = 16, ends = [new T.Vector3(), new T.Vector3()];
// Kapulan keskipisteessä on näkymätön pallo. Keskeltä tartuttu kapula on kädessä (hold), päistä tai vierestä pallo pyörii (spin).
function grip(x, y) {
  log.updateWorldMatrix(true, false);
  const px = d => innerHeight / 2 / Math.tan(camera.fov * Math.PI / 360) / d, D = log.position.distanceTo(camera.position), r = R * px(D);
  const [a, b] = ends.map((v, i) => { v.set(0, i ? LOG_H / 2 : -LOG_H / 2, 0).applyMatrix4(log.matrixWorld).project(camera); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight }; });
  const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy), cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2, ball = Math.max(LOG_H / 2 * px(D) * 1.3, 80);
  const k = L ? ((x - cx) * dx + (y - cy) * dy) / L : 0, e = Math.abs(k) - L / 2, off = Math.hypot(Math.max(0, e), L ? ((x - cx) * dy - (y - cy) * dx) / L : Math.hypot(x - cx, y - cy));
  const kind = off < r + GRAB && Math.abs(k) < Math.max(L * .3, r + 6) ? 'hold' : off < r + GRAB || Math.hypot(x - cx, y - cy) < ball ? 'spin' : null;
  return { kind, cx, cy, ball };
}
// Ruudun piste pallon pinnalla kameran koordinaatistossa. Pallon reunan ulkopuolella veto kallistaa kapulaa ruudun tasossa.
const onBall = (q, x, y) => { const u = (x - q.cx) / q.ball, v = (q.cy - y) / q.ball, r = u * u + v * v; return new T.Vector3(u, v, r < .5 ? Math.sqrt(1 - r) : .5 / Math.sqrt(r)).normalize(); };
function roll(x, y) {
  const c = camera.quaternion, w = face(), d = new T.Quaternion().setFromUnitVectors(g.from, onBall(g.at, x, y));
  // kamera -> maailma -> heittäjän koordinaatisto
  const m = w.clone().invert().multiply(c); setPose(m.clone().multiply(d).multiply(m.invert()).multiply(g.pose));
}
cv.addEventListener('pointerdown', e => {
  if (phase === 'count' || phase === 'lift') return skip();
  if (phase !== 'aim' || g || e.button) return;
  if ($('banner').className) $('banner').hidden = true;
  cv.setPointerCapture(e.pointerId);
  const at0 = grip(e.clientX, e.clientY);
  g = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw, kind: at0.kind, at: at0, pose: pose.clone(), kept: pose.clone(), from: onBall(at0, e.clientX, e.clientY), still: performance.now(), dy: 0, lag: 0, over: false, raised: false };
  if (g.kind) { g.mouse = e.pointerType === 'mouse'; g.unit = g.mouse ? MOUSE : Math.min(innerWidth / 440, innerHeight / 760); g.ele = gesture(at(e), g.unit, g.mouse); }
});
const at = e => ({ x: e.clientX, y: e.clientY, t: e.timeStamp });
const cursor = e => { if (e.pointerType === 'mouse') cv.style.cursor = g ? 'grabbing' : phase !== 'aim' ? '' : { hold: 'grab', spin: 'crosshair' }[grip(e.clientX, e.clientY).kind] ?? 'move'; };
// Kulma ruudulla pystysuorasta: paikasta, josta kapulan isku alkoi (dx pikseliä sitten), kohtaan, jossa kasa on pelin alussa
const px = v => { v.project(camera); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight }; };
function toPile(dx) {
  const a = px(log.position.clone()), b = px(new T.Vector3(Math.sin(yaw) * 3.55, PIN_H / 2, -Math.cos(yaw) * 3.55)); return Math.atan2(b.x - a.x + dx, Math.max(b.y - a.y, 40));
}
// Pyöritys muuttuu heitoksi, kun liike on nopea ja nouseva. Kapula palaa silloin asentoon, jossa se oli ennen heittoliikettä.
const FLING = f => f && f.len >= 90 && f.v >= .9;
cv.addEventListener('pointermove', e => {
  cursor(e);
  if (!g || e.pointerId !== g.id) return;
  if (g.ele) {
    let f; for (const c of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) f = g.ele.move(at(c));
    g.still = performance.now();
    if (g.kind === 'spin' && FLING(f)) { g.kind = 'hold'; setPose(g.kept); }
    if (g.kind === 'spin') roll(e.clientX, e.clientY);
    else {
      // Yläkautta heitettäessä kapula jää ylös, vaikka sormi jatkaa alas, joten se lähtee ylhäältä
      const y = e.clientY - g.y; if (g.over = f.over) g.lag = -f.over; g.dy = y; hand.x = e.clientX - g.x; hand.y = y + g.lag;
      g.raised = f.raised;
    }
  }
  else { const w = 2 * Math.atan(Math.tan(fov * Math.PI / 360) * camera.aspect); yaw = clamp(g.yaw - (e.clientX - g.x) / innerWidth * w, -1.1, 1.1); }
});
const drop = e => {
  if (!g || e.pointerId !== g.id) return;
  const q = g, f = q.ele?.end(at(e));
  g = null; cursor(e);
  if (phase !== 'aim') return;
  const tap = Math.hypot(e.clientX - q.x, e.clientY - q.y) < 9;
  if (f && q.kind === 'spin' && FLING(f.toss)) { setPose(q.kept); q.kind = 'hold'; }
  if (f && q.kind === 'hold') {
    // Pyyhkäisyn vinous kääntää heittoa
    if (e.type === 'pointerup' && f.toss) return toss(aim(f.toss, q.mouse), clamp(Math.atan2(f.toss.dx, Math.max(f.toss.up, 1)) * .3, -.25, .25));
    if (e.type === 'pointerup' && f.over) {
      hand.x = e.clientX - q.x; hand.y = e.clientY - q.y - f.over.up * q.unit; place();      // lähtee siltä korkeudelta, jolle se nostettiin
      const side = overSide(f.over, toPile(f.over.dx * q.unit)); return toss(over(f.over, log.position, yaw + side), side, 9); }
    if (f.held) $('hint').textContent = 'Päästä irti kesken heilautuksen'; else if (f.short) $('hint').textContent = 'Pyyhkäise pidemmälle ylöspäin';
  } else if (f && !tap) settle();
  else if (e.type === 'pointerup' && tap) {
    const L = sim.layout().map(p => { const v = new T.Vector3(p.x, PIN_H / 2, p.z).project(camera); return { ...p, d: Math.hypot((v.x + 1) / 2 * innerWidth - e.clientX, (1 - v.y) / 2 * innerHeight - e.clientY) }; });
    const c = L.reduce((a, b) => a.d < b.d ? a : b); if (c.d < 60) { aimAt(c); hud(); }
  }
};
// Hiiren rulla kääntää kapulaa pystyakselin ympäri
cv.addEventListener('wheel', e => {
  if (phase !== 'aim' || e.ctrlKey || g?.kind === 'spin') return;
  setPose(new T.Quaternion().setFromAxisAngle(YAX, clamp(e.deltaY * (e.deltaMode ? 33 : 1), -100, 100) / 100 * 15 * DEG).multiply(pose));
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
addEventListener('keyup', e => { keys.delete(e.key); if (e.key === ' ' && charge !== null) { const p = power; charge = null; if (phase === 'aim') toss({ dist: p, el: arc(300) }, 0); } });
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
let prev = 0, acc = 0, tip = false; const TIP = 'Pyyhkäise alas, niin heität yläkautta';
function frame(ms) {
  requestAnimationFrame(frame);
  if (document.body.dataset.phase !== phase) document.body.dataset.phase = phase;
  const dt = Math.min((ms - prev) / 1000, .05); prev = ms; clock += dt;

  // Ohje, kun kapulaa pidetään ylhäällä paikallaan
  const up = phase === 'aim' && g?.kind === 'hold' && g.raised && performance.now() - g.still > 200, h = $('hint');
  if (up !== tip) { tip = up; if (up) h.textContent = TIP; else if (h.textContent === TIP) hud(); }
  if (phase === 'aim') {
    if (g?.kind === 'spin' && performance.now() - g.still > 250) g.kept.copy(pose);      // paikalleen pysähtynyt asento jää voimaan
    const k = (keys.has('ArrowRight') - keys.has('ArrowLeft')) * dt * .25; yaw = clamp(yaw + k, -1.1, 1.1);
    if (charge !== null) { charge += dt; power = MAX_D * (.5 - .5 * Math.cos(charge * 1.6)); pull = .08 * power / MAX_D; }
  }
  if (phase === 'fly') {
    acc += dt * (sim.land ? 1 : SLOWMO); let done = false;
    while (acc >= 1 / 240 && !done) { acc -= 1 / 240; done = sim.step(); }
    syncPins(); copy(log, sim.log);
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
    wantEye.set(Math.sin(yaw) * back, 1.15, -Math.cos(yaw) * back); wantLook.set(Math.sin(yaw) * (focus + .1), .02 + (phase === 'fly' && !sim.land ? clamp((log.position.y - .85) * 1.6, 0, .9) : 0), -Math.cos(yaw) * (focus + .1)); wf = 50 * near();
  }
  // Kamera lähtee uuteen paikkaan pehmeästi, ettei kuva nykäise irrotuksessa
  const mode = phase === 'aim' ? 'aim' : 'far'; if (mode !== shot) { shot = mode; shotT = 0; } shotT += dt;
  const soft = clamp(shotT / .5, 0, 1), rate = snap ? 1 : 1 - Math.exp(-dt * (phase === 'aim' ? 9 : 3) * soft * soft * (3 - 2 * soft)); snap = false;
  eye.lerp(wantEye, rate); look.lerp(wantLook, rate); fov += (wf - fov) * rate;
  camera.position.copy(eye); camera.lookAt(look); camera.fov = fov; camera.updateProjectionMatrix();
  view.lightAt(Math.sin(yaw) * focus, -Math.cos(yaw) * focus);

  log.visible = phase === 'aim' || phase === 'fly' || phase === 'count';
  if (phase === 'aim') {
    if (!g?.ele) { const k = Math.exp(-dt * 12); hand.x *= k; hand.y *= k; }      // irti päästetty kapula palaa lähtökohtaan
    else if (g.lag && !g.over) { g.lag *= Math.exp(-dt * 10); hand.y = g.dy + g.lag; }
    place();
    qa.copy(face(qy)).multiply(pose); log.quaternion.slerp(qa, 1 - Math.exp(-dt * (g?.kind === 'spin' ? 45 : 14)));
  }
  view.render(calm ? 0 : ms / 1000);
  for (const [el, n] of tags) { const v = meshes.get(n).position.clone(); v.y += .07; v.project(camera); el.style.transform = `translate(${(v.x + 1) / 2 * innerWidth}px,${(1 - v.y) / 2 * innerHeight}px)`; }
}
syncPins(); hud(); sheet('menu'); $('go').disabled = false;
requestAnimationFrame(frame);
