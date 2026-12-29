// Huojunnan kesto: aika, jonka keila on kallellaan (2–60°), maassa ja irti muista, viimeisen kosketuksen jälkeen
const { createSim, ready, PIN_H, R } = await import('../src/sim.js'); await ready();
const out = [], T = [], F = [];
const from = +(process.env.FROM ?? 0); for (let i = from; i < from + 170; i++) {
  const s = createSim(); s.place(s.layout().map(p => { const k = i % 3 ? 3 : 1; return { n: p.n, x: p.x * k, z: -3.5 + (p.z + 3.5) * k }; }));   // tiivis ja hajallaan
  s.launch({ start: { x: 0, y: .52, z: -1.2 }, dist: 3 + (i * .618 % 1) * 1.1, yaw: ((i * .7549 % 1) - .5) * .16, turn: i % 4 * .5, el: .2 + (i % 5) * .06 });
  const run = s.pins.map(() => 0), best = s.pins.map(() => 0); let t = 0;
  for (;;) { const d = s.step(); t += 1 / 240; const L = s.pins.map(p => ({ t: p.body.translation(), q: p.body.rotation(), w: p.body.angvel() }));
    L.forEach((p, j) => { const up = Math.abs(1 - 2 * (p.q.x ** 2 + p.q.z ** 2)), b = p.t.y - PIN_H / 2 * up - R * Math.sqrt(Math.max(0, 1 - up * up)), m = Math.hypot(p.w.x, p.w.y, p.w.z) > .3;
      const alone = [...L, { t: s.log.translation() }].every((o, i) => i === j || Math.hypot(o.t.x - p.t.x, o.t.z - p.t.z) > (i === 12 ? .15 : 2 * R + .012));
      if (m && up < .9994 && up > .5 && b < .006 && alone) { run[j] += 1 / 240; best[j] = Math.max(best[j], run[j]); } else if (!(up < .9994 && m)) run[j] = 0; });
    if (d) { if (best.some(x => x > 1.5)) { const j = best.findIndex(x => x > 1.5), p = L[j]; console.log("  pitkä", i, best[j].toFixed(1), 'up', (1 - 2 * (p.q.x ** 2 + p.q.z ** 2)).toFixed(3), 'w', p.w.x.toFixed(2), p.w.y.toFixed(2), p.w.z.toFixed(2), 'y', p.t.y.toFixed(3)); } break; } }
  T.push(t); F.push(s.result().fallen.length); out.push(...best.filter(x => x > .1)); s.free();
}
const q = (a, p) => a.sort((x, y) => x - y)[Math.floor((a.length - 1) * p)].toFixed(2);
console.log('huojunta s: n', out.length, 'med', q(out, .5), '90%', q(out, .9), 'max', q(out, 1), '>1.5 s:', out.filter(x => x > 1.5).length, '| heitto s med', q(T, .5), '90%', q(T, .9), 'max', q(T, 1), '| kaatui ka', (F.reduce((a, b) => a + b) / F.length).toFixed(2));
