// Avausheitot tiiviiseen ryhmään: montako kaatuu eri pituuksilla (ka 6 kaaresta/suunnasta)
const { createSim, ready } = await import('../src/sim.js'); await ready();
const row = [], T = [];
for (let d = 3.1; d < 3.95; d += .1) { let n = 0, le = 0; const N = 12;
  for (let i = 0; i < N; i++) { const s = createSim(); s.launch({ start: { x: 0, y: .52, z: -1.2 }, dist: d + (i % 4) * .025, yaw: (i % 3 - 1) * .008, el: .22 + (i % 4) * .05, turn: 0 }); let t = 0; while (!s.step()) t++; T.push(t / 240); const r = s.result(); n += r.fallen.length; le += r.leaning.length; s.free(); }
  row.push(d.toFixed(1) + ': ' + (n / N).toFixed(1) + '/' + (le / N).toFixed(1)); }
console.log('kaatui/nojaa', row.join('  '), '| max s', Math.max(...T).toFixed(1));
