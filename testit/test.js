import assert from 'node:assert';
import { createSim, ready, applyThrow, newGame, newMatch, playTurn, ranking, startLayout, R } from '../src/sim.js';
import { gesture } from '../src/ele.js';
// Heittoele: heiluttelu, kääntö tai tauko ennen heittoa ei saa muuttaa heittoa
for (const mouse of [false, true]) {
  // Reitti: [dx, dy, kesto ms] peräkkäin, näyte 8 ms välein. Palauttaa heiton ja käännön.
  const path = (...legs) => { let x = 200, y = 650, t = 1000; const g = gesture({ x, y, t }, 1, mouse); for (const [dx, dy, ms] of legs) { if (!dx && !dy) { t += ms; continue; } const n = Math.max(1, Math.round(ms / 8)); for (let i = 1; i <= n; i++) g.move({ x: x + dx * i / n, y: y + dy * i / n, t: t + ms * i / n }); x += dx; y += dy; t += ms; } return g.end({ x, y, t: t + 4 }); };
  const flick = [20, -300, 160], want = path([0, 0, mouse ? 0 : 50], flick), cases = {
    'pieni sivuheilutus': [[12, 2, 90], [-20, -2, 120], [8, 0, 80]], 'iso sivuheilutus': [[60, 4, 150], [-110, -6, 260], [50, 2, 150]], 'nopea sivuheilutus': [[45, 0, 60], [-90, 0, 90], [45, 0, 60]],
    'ylös ja alas': [[0, -40, 120], [0, 40, 120], [0, -35, 100], [0, 35, 100]], 'nopeasti ylös ja alas': [[0, -60, 60], [0, 60, 60], [0, -60, 60], [0, 60, 60]], 'pyöritys': [[25, -20, 90], [-10, 30, 90], [-35, 5, 90], [20, -15, 90]],
    'nosto ja tauko': [[0, -60, 200], [0, 0, 400]], 'tauko': [[0, 0, 900]], 'heilutus ja tauko': [[40, 5, 150], [-40, -5, 150], [0, 0, 500]], 'alas ja tauko': [[0, 80, 200], [0, 0, 400]], 'kääntö ja tauko': [[100, 5, 300], [0, 0, 300]], 'alas ja heti ylös': [[5, 60, 150], [0, -60, 40]], 'sivulle ja heti ylös': [[80, 0, 200]],
  };
  assert(want.toss && want.rot === 0);
  for (const [name, legs] of Object.entries(cases)) { const f = path(...legs, flick); assert(f.toss, name + ' ei heitä');
    const dv = f.toss.v / want.toss.v - 1, dl = f.toss.len / want.toss.len - 1; console.log(mouse ? 'hiiri ' : 'sormi ', name.padEnd(24), 'nopeus', (dv * 100).toFixed(0) + ' %', 'pituus', (dl * 100).toFixed(0) + ' %', 'kääntö', Math.round(f.rot) + ' px');
    assert(Math.abs(dv) < .15 && Math.abs(dl) < .17 && Math.abs(f.rot) < (/sivulle|kääntö/.test(name) ? 80 : 12), name); }
  // Nykivä laite: tapahtumia harvakseltaan, heiton pitää silti lähteä samalla nopeudella
  for (const step of [16, 33, 50, 80, 120, 160]) for (const wig of [false, true]) { let t = 1000; const g = gesture({ x: 200, y: 650, t }, 1, mouse); if (wig) for (const x of [230, 170, 200]) g.move({ x, y: 650, t: t += Math.max(step, 60) }); else t += mouse ? 0 : 50;
    const t0 = t; while (t - t0 + step < 160) { t += step; g.move({ x: 200, y: 650 - 300 * (t - t0) / 160, t }); } const f = g.end({ x: 200, y: 350, t: t0 + 160 }); assert(f.toss, 'nykivä ' + step + wig); assert(Math.abs(f.toss.v / want.toss.v - 1) < .3, 'nykivä nopeus ' + step + ' ' + wig + ' ' + f.toss.v / want.toss.v); }
  for (const [name, legs] of Object.entries({ 'pelkkä kääntö': [[120, 8, 300]], 'hidas kääntö': [[90, -6, 1500]], 'nopea kääntö': [[-150, -20, 120]] })) { const f = path(...legs); assert(!f.toss && (mouse ? f.rot === 0 : Math.abs(f.rot) > 50), name); }
  for (const [name, legs] of Object.entries({ 'napautus': [[2, 1, 60]], 'heilutus ilman heittoa': [[30, 0, 100], [-30, 0, 100]], 'nosto ja pito': [[0, -200, 200], [0, 0, 600]], 'lyhyt': [[0, -40, 60]] })) assert(!path(...legs).toss, name);
}
// Takaheilautus hiirellä: sama käden huippunopeus antaa saman heiton, aloitti liikkeen lähtökohdasta tai sen alta
{ const swing = back => { let t = 0; const g = gesture({ x: 0, y: 600, t }, 1.15, true), PEAK = 3; for (let i = 1; i <= 25; i++) g.move({ x: 0, y: 600 + back * i / 25, t: t += 10 });
    const L = 320 + back, T = L * Math.PI / 2 / PEAK, t0 = t; let y; for (; t < t0 + T;) { t += 4; y = 600 + back - L * (1 - Math.cos(Math.PI / 2 * Math.min(1, (t - t0) / T))); g.move({ x: 0, y, t }); } return g.end({ x: 0, y, t: t + 4 }).toss; };
  const a = swing(0); for (const back of [30, 60, 100, 150]) { const b = swing(back); console.log('takaheilautus', back, 'nopeus', ((b.v / a.v - 1) * 100).toFixed(0) + ' %'); assert(Math.abs(b.v / a.v - 1) < .12, 'takaheilautus ' + back); } }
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
// Monta heittoa peräkkäin
{ const s = createSim(); let g = newGame(), n = 0;
  while (!g.over && n++ < 60) { const L = s.layout(), need = 50 - g.score, t = L.find(p => p.n === need) || L[n % 12];
    run(s, { dist: Math.hypot(t.x, t.z) - .15 + (Math.random() - .5) * .3, yaw: Math.atan2(t.x, -t.z) + (Math.random() - .5) * .03, turn: need <= 12 ? Math.PI / 2 : 0 });
    g = applyThrow(g, s.result().fallen).game; s.finish(s.raised()); }
  console.log('peli:', g.over, g.throws.map(t => t.score).join(' ')); }
console.log('OK');
