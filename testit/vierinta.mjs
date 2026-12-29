// Kapulan vierintä tyhjällä kentällä eri kaarilla: node testit/vierinta.mjs
const { createSim, ready, R } = await import('../src/sim.js'); await ready();
const med = a => a.sort((x, y) => x - y)[a.length >> 1], q = (a, p) => a.sort((x, y) => x - y)[Math.floor((a.length - 1) * p)];
for (const turn of [0, Math.PI / 2]) for (const dist of [3, 4.5, 6.5]) { const row = [];
  for (const el of [.15, .3, .5, .7]) { const roll = [], ang = [], T = [], top = [];
    for (let i = 0; i < 14; i++) { const s = createSim(); s.place(s.layout().map((p, j) => ({ n: p.n, x: 20 + j, z: 20 }))); s.launch({ start: { x: 0, y: .52, z: -1.2 }, dist: dist + i * .031, yaw: (i % 5 - 2) * .02, turn, el });
      let t = 0, h = 0; while (!s.step()) { t++; if (s.land) h = Math.max(h, s.log.translation().y - R); }
      const p = s.log.translation(), Q = s.log.rotation(), ax = 2 * (Q.x * Q.y - Q.w * Q.z), az = 2 * (Q.y * Q.z + Q.w * Q.x); roll.push(Math.hypot(p.x - s.land.x, p.z - s.land.z)); let g = Math.abs(Math.atan2(az, ax) * 57.3 % 180); g = Math.min(g, 180 - g); ang.push(turn ? 90 - g : g); T.push(t / 240); top.push(h * 100); s.free(); }
    row.push(`el ${el}: ${q(roll, 0).toFixed(1)}/${med(roll).toFixed(1)}/${q(roll, 1).toFixed(1)} m ${med(ang).toFixed(0)}° ${med(top).toFixed(0)} cm ${med(T).toFixed(1)} s`); }
  console.log(turn ? 'pitkittäin' : 'poikittain', dist, '|', row.join(' | ')); }
