import assert from 'node:assert';
import { createSim, ready, applyThrow, newGame, newMatch, playTurn, ranking, startLayout, R } from '../src/sim.js';
import { gesture } from '../src/ele.js';
import { aim, over, overSide } from '../src/heitto.js';
// Heittoele: heiluttelu, kääntö tai tauko ennen heittoa ei saa muuttaa heittoa
for (const mouse of [false, true]) {
  // Reitti: [dx, dy, kesto ms] peräkkäin, näyte 8 ms välein. Palauttaa heiton ja käännön.
  const path = (...legs) => { let x = 200, y = 650, t = 1000; const g = gesture({ x, y, t }, 1, mouse); for (const [dx, dy, ms] of legs) { if (!dx && !dy) { t += ms; continue; } const n = Math.max(1, Math.round(ms / 8)); for (let i = 1; i <= n; i++) g.move({ x: x + dx * i / n, y: y + dy * i / n, t: t + ms * i / n }); x += dx; y += dy; t += ms; } return g.end({ x, y, t: t + 4 }); };
  const flick = [20, -300, 160], want = path([0, 0, mouse ? 0 : 10], flick), cases = {
    'pieni sivuheilutus': [[12, 2, 90], [-20, -2, 120], [8, 0, 80]], 'iso sivuheilutus': [[60, 4, 150], [-110, -6, 260], [50, 2, 150]], 'nopea sivuheilutus': [[45, 0, 60], [-90, 0, 90], [45, 0, 60]],
    'ylös ja alas': [[0, -40, 120], [0, 40, 120], [0, -35, 100], [0, 35, 100]], 'nopeasti ylös ja alas': [[0, -60, 60], [0, 60, 60], [0, -60, 60], [0, 60, 60]], 'pyöritys': [[25, -20, 90], [-10, 30, 90], [-35, 5, 90], [20, -15, 90]],
    'nosto ja tauko': [[0, -60, 200], [0, 0, 400]], 'tauko': [[0, 0, 900]], 'heilutus ja tauko': [[40, 5, 150], [-40, -5, 150], [0, 0, 500]], 'alas ja tauko': [[0, 80, 200], [0, 0, 400]], 'kääntö ja tauko': [[100, 5, 300], [0, 0, 300]], 'alas ja heti ylös': [[5, 60, 150], [0, -60, 40]], 'sivulle ja heti ylös': [[80, 0, 200]],
  };
  assert(want.toss);
  for (const [name, legs] of Object.entries(cases)) { const f = path(...legs, flick); assert(f.toss, name + ' ei heitä');
    const dv = f.toss.v / want.toss.v - 1, dl = f.toss.len / want.toss.len - 1; console.log(mouse ? 'hiiri ' : 'sormi ', name.padEnd(24), 'nopeus', (dv * 100).toFixed(0) + ' %', 'pituus', (dl * 100).toFixed(0) + ' %');
    assert(Math.abs(dv) < .15 && Math.abs(dl) < .17, name); }
  // Nykivä laite: tapahtumia harvakseltaan, heiton pitää silti lähteä samalla nopeudella
  for (const step of [16, 33, 50, 80, 120, 160]) for (const wig of [false, true]) { let t = 1000; const g = gesture({ x: 200, y: 650, t }, 1, mouse); if (wig) for (const x of [230, 170, 200]) g.move({ x, y: 650, t: t += Math.max(step, 60) }); else t += mouse ? 0 : 10;
    const t0 = t; while (t - t0 + step < 160) { t += step; g.move({ x: 200, y: 650 - 300 * (t - t0) / 160, t }); } const f = g.end({ x: 200, y: 350, t: t0 + 160 }); assert(f.toss, 'nykivä ' + step + wig); assert(Math.abs(f.toss.v / want.toss.v - 1) < .3, 'nykivä nopeus ' + step + ' ' + wig + ' ' + f.toss.v / want.toss.v); }
  for (const [name, legs] of Object.entries({ 'pelkkä kääntö': [[120, 8, 300]], 'hidas kääntö': [[90, -6, 1500]], 'nopea kääntö': [[-150, -20, 120]] })) { const f = path(...legs); assert(!f.toss, name); }
  for (const [name, legs] of Object.entries({ 'napautus': [[2, 1, 60]], 'heilutus ilman heittoa': [[30, 0, 100], [-30, 0, 100]], 'nosto ja pito': [[0, -200, 200], [0, 0, 600]], 'lyhyt': [[0, -40, 60]] })) assert(!path(...legs).toss, name);
}
// Kapulan pitäminen kädessä ja takaheilautus: sama käden huippunopeus antaa saman heiton kuin suora pyyhkäisy.
// Suorassa pyyhkäisyssä sormi on kosketuksessa jo vauhdissa, kädessä pidetty kapula kiihtyy levosta.
for (const mouse of [false, true]) for (const PEAK of [1.6, 3, 4.5]) { const A = Math.asin(.3);
  const swing = (held, back = 0) => { let t = 0; const g = gesture({ x: 0, y: 600, t }, 1, mouse); if (back) for (let i = 1; i <= 25; i++) g.move({ x: 0, y: 600 + back * i / 25, t: t += 10 }); t += held;
    const L = 320 + back, w = PEAK / L, a = held || back ? 0 : A, y = q => 600 + back - L * (Math.cos(a) - Math.cos(a + q * w)), T = (Math.PI / 2 - a) / w; let q = 0; if (!held && !back) t += 12;
    while (q < T) { q = Math.min(T, q + 8); g.move({ x: 0, y: y(q), t: t + q }); } return g.end({ x: 0, y: y(T), t: t + T + 4 }).toss; };
  const a = swing(0), row = []; for (const [held, back] of [[300, 0], [3000, 0], [0, 30], [0, 100], [400, 60], [400, 150]]) { const d = swing(held, back).v / a.v - 1; row.push(`${held} ms/${back} px: ${(d * 100).toFixed(0)} %`); assert(Math.abs(d) < (mouse ? .2 : .15), `kädessä ${held} ${back} ${d}`); }
  console.log(mouse ? 'hiiri' : 'sormi', 'huippu', PEAK, 'suora', a.v.toFixed(2), '| kädessä/takaveto', row.join(', ')); }
// Säännöt
let g = newGame();
g = applyThrow(g, [12]).game; assert.equal(g.score, 12);
g = applyThrow(g, [12, 11]).game; assert.equal(g.score, 14);
assert.equal(applyThrow({ ...g, score: 45 }, [6]).game.score, 25);
assert.equal(applyThrow({ ...g, score: 45 }, [5]).game.over, 'win');
let m = applyThrow(applyThrow(g, []).game, []).game;
assert.equal(applyThrow(m, [3]).game.misses, 0);
assert.equal(applyThrow(m, []).game.over, 'out');
// Moninpeli
{ const go = (m, ...f) => f.reduce((m, x) => playTurn(m, x).match, m), sc = m => m.players.map(p => p.game.score);
  let m = go(newMatch(['A', 'B', 'C']), [12], [1, 2], [7]); assert.deepEqual([sc(m), m.cur], [[12, 2, 7], 0]);
  m = go(m, [], [5], [5], [], [5], [5]); assert.equal(m.players[0].game.misses, 2); m = go(m, []); assert(m.players[0].out && m.cur === 1 && !m.over);          // A putoaa
  m = go(m, [1], [1]); assert.equal(m.cur, 1);                                                                                                       // A ohitetaan
  m = go(m, [], [1], [], [1], []); assert.deepEqual([m.over, m.winner, ranking(m).map(p => p.name).join('')], ['last', 2, 'CBA']);
  let n = go(newMatch(['A', 'B'], false), [], [1], [], [1], [], [1], []); assert(!n.over && !n.players[0].out && n.cur === 1);                       // sääntö pois
  n = go(newMatch(['A', 'B']), [12], [12], [12], [12], [12], [12], [12]); assert.deepEqual([sc(n), n.over], [[48, 36], null]); n = go(n, [1], [3]); assert.deepEqual(sc(n), [25, 37]);
  n = go(newMatch(['A', 'B']), [10], [12], [10], [12], [10], [12], [10], [12], [10]); assert.deepEqual([n.over, n.winner], ['win', 0]);
  let y = go(newMatch(), [], [], []); assert.equal(y.over, 'out'); }
// Fysiikka
await ready();
const start = { x: 0, y: 0.52, z: -1.2 };
const run = (sim, o) => { sim.launch({ start, yaw: 0, ...o }); let i = 1; while (!sim.step()) i++; return i / 240; };
for (const end of [false, true]) for (const dist of [2, 2.6, 3, 3.3, 3.6, 3.9, 4.5, 6]) for (const yaw of [0, .03, .06]) {
  const sim = createSim(), c0 = performance.now(), t = run(sim, { dist, yaw, turn: end ? Math.PI / 2 : 0 }), ms = performance.now() - c0, r = sim.result(), l = sim.raised();
  for (const a of l) for (const b of l) if (a.n < b.n) assert(Math.hypot(a.x - b.x, a.z - b.z) >= 2 * R - 1e-4, 'päällekkäin');
  assert(l.every(p => Number.isFinite(p.x)));
  console.log(end ? 'pitkittäin' : 'poikittain', dist, yaw, 't', t.toFixed(1), 'ms/s', (ms / t).toFixed(0), 'land', sim.land?.z.toFixed(2), 'log', sim.log.translation().z.toFixed(2), 'kaatui', r.fallen.length, r.fallen.join(), 'nojaa', r.leaning.join(), 'levisi', Math.max(...l.map(p => Math.hypot(p.x, p.z + 3.6))).toFixed(2));
}
const s = createSim(); run(s, { dist: 6, yaw: .5 }); assert.deepEqual(s.result().fallen, []); 
for (const el of [.28, .38, .5]) for (const end of [false, true]) console.log('kaari', el, end ? 'pitkittäin' : 'poikittain', [3, 3.2, 3.4, 3.6, 3.8, 4].map(dist => { const s = createSim(); run(s, { dist, el, turn: end ? Math.PI / 2 : 0, yaw: .01 }); return dist + ':' + s.result().fallen.length; }).join(' '));
for (const deg of [-60, -30, 30, 60]) { const s = createSim(); s.launch({ start, yaw: .1, dist: 3.6, turn: deg * Math.PI / 180 }); const q = s.log.rotation(), ax = 2 * (q.x * q.y - q.w * q.z), az = 2 * (q.y * q.z + q.w * q.x), want = deg * Math.PI / 180 - .1;
  assert(Math.abs(Math.abs(ax * Math.cos(want) - az * Math.sin(want)) - 1) < 1e-6, 'kapulan kulma'); while (!s.step()); console.log('kulma', deg, 'kaatui', s.result().fallen.length, 'kapula x', s.log.translation().x.toFixed(2)); }
// Rauhallinen perusheitto: liike alkaa ja loppuu pehmeästi, ja ote irtoaa hetken pysähdyksen jälkeen
for (const mouse of [false, true]) {
  const calm = (L, T, held, lift, back = 0) => { let t = 0; const g = gesture({ x: 0, y: 600, t }, 1, mouse), t0 = held; for (let q = 8; q <= T; q += 8) { const u = q / T; g.move({ x: 0, y: 600 - L * u * u * (3 - 2 * u), t: t = t0 + q }); }
    for (let i = 1; back && i <= 10; i++) g.move({ x: 0, y: 600 - L + back * i / 10, t: t += 8 }); for (let q = 16; q < lift; q += 16) g.move({ x: 0, y: 600 - L + back + (q % 32 ? .3 : 0), t: t + q }); return g.end({ x: 0, y: 600 - L + back, t: t + lift }); };
  for (const L of [270, 320, 380]) for (const T of L < 300 ? [200, 304] : [200, 304, 400]) for (const held of [0, 500]) for (const lift of [5, 70, 140, 200]) {
    const f = calm(L, T, held, lift).toss, name = `rauhallinen ${mouse ? 'hiiri' : 'sormi'} ${L} yks ${T} ms, pito ${held}, irrotus ${lift}`; assert(f, name); const d = aim(f, mouse).dist; assert(d > 3.45 && d < 3.75, `${name}: ${d}`); }
  assert(!calm(300, 304, 0, 400).toss, 'pysähdys peruu heiton'); assert(!calm(300, 304, 0, 30, 120).toss, 'takaisin vedetty ei lähde');
}
// Heitot sormella ja hiirellä: nopeus määrää pituuden ja liikkeen pituus kaaren
for (const mouse of [false, true]) { const go = (v, len) => { let top = 0, hits = 0, a; for (let i = 0; i < 6; i++) { const start = { x: 0, y: .57 + len * .00115, z: -1.4 }, s = createSim(); a = aim({ v: v * (1 + (i - 2.5) * .01), len }, mouse); s.launch({ start, yaw: (i - 2.5) * .01, dist: Math.max(a.dist, 1.7), el: a.el }); const y0 = start.y; while (!s.step()) top = Math.max(top, s.log.translation().y - y0); hits += s.result().fallen.length > 0; } console.log(mouse ? 'hiiri  ' : 'puhelin', 'v', v, 'pituus', len, '->', a.dist.toFixed(2), 'm, nousu', top.toFixed(2), 'm, osumia', hits + '/6'); return { dist: a.dist, top, hits }; };
  // Perusheitto nousee selvään kaareen ja putoaa eturiviin, hidas jää lyhyeksi, nopea lentää yli ja pitkä liike kaartaa korkeammalta
  for (const v of mouse ? [.9, 1.4, 2, 2.8] : [.9, 1.4, 1.9, 2.3]) for (const len of [245, 340]) { const r = go(v, len); assert(r.top > .05 && r.hits >= 5, 'perusheitto'); }
  // Pieni ja kevyt liike jää selvästi vajaaksi
  for (const v of [.6, .9, 1.2]) for (const len of [80, 110, 140]) { const r = go(v, len); assert(r.dist < 3 && r.hits === 0, 'pieni ja kevyt'); }
  assert(go(.32, 240).dist < 2.6, 'lyhyt'); assert(go(mouse ? 6 : 4.7, 240).dist > 5, 'pitkä'); assert(go(1.5, 480).top > go(1.5, 240).top + .05, 'kaari'); }
// Sormella vähän kovempi heitto pitenee vähän, eikä pituus hyppää missään kohdassa
for (const len of [250, 340, 450]) { const d = v => aim({ v, len }, false).dist; assert(d(2.8) < 3.85 && d(3.2) < 4.1 && d(4) < 5.1, 'vähän kovempi'); for (let v = 1; v < 6; v += .1) assert(d(v + .1) - d(v) < .18, `hyppy ${len} ${v}`); }
// Yläkautta: nosto, pito ja nopea pyyhkäisy alas. ups = lisäksi heilautus takaisin ylös
for (const mouse of [false, true]) { const smash = (up, down, T, { stop = 400, wait = 8, ups = 0 } = {}) => { let t = 0; const g = gesture({ x: 0, y: 600, t }, 1, mouse), go = (a, d, T) => { const t0 = t; for (let q = 8; q <= T; q += 8) { const u = q / T; g.move({ x: 0, y: a + d * u * u * (3 - 2 * u), t: t = t0 + q }); } };
    go(600, -up, 400); t += stop; go(600 - up, down, T); if (ups) go(600 - up + down, -ups, 200); return g.end({ x: 0, y: 600 - up + down - ups, t: t + wait }); };
  for (const up of [180, 300]) for (const [down, T] of [[220, 160], [260, 240], [320, 240]]) for (const stop of [30, 400]) { const e = smash(up, down, T, { stop }), name = `yläkautta ${mouse} ${up} ${down} ${T} ${stop}`; assert(e.over && !e.toss, name); const a = over(e.over, { x: 0, y: .84, z: -1.4 }); assert(a.dist > 3.3 && a.dist < 3.9, `${name}: ${a.dist}`); }
  const far = (d, T) => over(smash(260, d, T).over, { x: 0, y: .84, z: -1.4 }).dist, D = [[100, 180], [220, 450], [220, 350], [220, 260], [260, 180]].map(a => far(...a)); console.log('yläkautta lyhyestä pitkään', mouse ? 'hiiri' : 'sormi', D.map(d => d.toFixed(2)).join(' '));
  assert(D[0] < 2.3 && D[1] < 2.7 && D[2] < 3.05 && D[4] > 3.4 && D.slice(2).every((d, i) => d > D[i + 1] + .05), 'lyhyt heitto yläkautta');
  assert(!smash(260, 260, 1200).over, 'hidas laskeminen'); assert(!smash(40, 220, 160).over, 'ei nostettu'); assert(!smash(260, 260, 200, { wait: 500 }).over, 'pysäytetty'); assert(!smash(260, 0, 0, { stop: 500 }).toss, 'pelkkä nosto');
  const b = smash(200, 260, 200, { ups: 280 }); assert(b.toss && !b.over, 'takaheilautus ja tavallinen heitto'); }
for (const turn of [0, Math.PI / 4, Math.PI / 2]) { let hits = 0, fell = 0; for (let i = 0; i < 6; i++) { const s = createSim(); s.launch({ start: { x: 0, y: .84, z: -1.4 }, yaw: (i - 2.5) * .01, turn, tumble: 9, ...over({ v: 1.8, len: 260 }, { x: 0, y: .84, z: -1.4 }) }); let n = 0; while (!s.step()) assert(n++ < 6000, 'pysähtyy'); hits += s.result().fallen.length > 0; fell += s.result().fallen.length / 6; } console.log('yläkautta, kapula', Math.round(turn * 57.3) + '°', 'osumia', hits + '/6', 'kaatui', fell.toFixed(1)); assert(hits >= 5, 'yläkautta osuu'); }
// Yläkautta nopeus ja nostokorkeus ratkaisevat putoamiskohdan
{ const go = (y, v, x = 0) => { let hits = 0, a; const start = { x, y, z: -1.45 }; for (let i = 0; i < 6; i++) { const s = createSim(), yaw = (i - 2.5) * .01; a = over({ v, len: 260 }, start, yaw); s.launch({ start, yaw, tumble: 9, ...a }); while (!s.step()); hits += s.result().fallen.length > 0; } console.log('yläkautta korkeus', y, 'v', v, 'x', x, '->', a.dist.toFixed(2), 'm, osumia', hits + '/6'); return { dist: a.dist, hits }; };
  for (const y of [.66, .85, 1.05]) { const D = [.8, 1.5, 2.2, 3.3, 4.5, 7].map(v => go(y, v)); D.slice(1).forEach((d, i) => assert(d.dist > D[i].dist + .08, 'kovempi lentää pidemmälle')); assert(D[0].dist < 2.9 && D[0].hits === 0, 'kevyt jää vajaaksi'); assert(D[2].hits >= 5, 'reipas osuu'); assert(D[4].hits <= 1 && D[5].hits === 0, 'liian kova menee yli'); }
  assert(go(.66, 3.2).hits >= 5 && go(1.1, 3.2).hits <= 3, 'matala ja kova jyrää, korkea ja kova menee yli'); assert(go(1.1, 2.5).dist > go(.66, 2.5).dist + .15, 'korkealta pidemmälle');
  for (const x of [-.3, .3]) assert(go(.85, 2.2, x).hits >= 5, 'sivulta kasaan'); }
{ const deg = Math.PI / 180, go = (a, pile) => overSide({ dx: Math.sin(a * deg), up: Math.cos(a * deg) }, pile * deg); assert(go(0, -30) === 0 && go(-30, -30) === 0 && go(-15, -30) === 0 && go(8, 0) === 0, 'kohti kasaa'); assert(go(30, 0) > .05 && go(-60, -30) < -.05 && go(80, 0) <= .2, 'sivulle'); }
// Monta heittoa peräkkäin
{ const s = createSim(); let g = newGame(), n = 0;
  while (!g.over && n++ < 60) { const L = s.layout(), need = 50 - g.score, t = L.find(p => p.n === need) || L[n % 12];
    run(s, { dist: Math.hypot(t.x, t.z) - .15 + (Math.random() - .5) * .3, yaw: Math.atan2(t.x, -t.z) + (Math.random() - .5) * .03, turn: need <= 12 ? Math.PI / 2 : 0 });
    g = applyThrow(g, s.result().fallen).game; s.finish(s.raised()); }
  console.log('peli:', g.over, g.throws.map(t => t.score).join(' ')); }
console.log('OK');
