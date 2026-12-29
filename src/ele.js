// Heittoele: mitä sormi tai hiiri tekee kapulaan tarttumisen jälkeen. Ei riipu selaimesta, joten test.js testaa saman koodin.
// Heiton ratkaisee vain viimeinen yhtenäinen liike ylöspäin. Sitä ennen kapulaa voi heilutella, kääntää ja pitää paikallaan.
const GAIN = 0.9;                       // hiiri liikkuu herkemmin kuin sormi: sama heilautus vastaa näin suurta osaa sormen nopeudesta
const TURN = 24, CONE = 1.8;            // kääntö alkaa, kun sivuliikettä on TURN pikseliä ja CONE kertaa pystyliikkeen verran
const UP = 18, LEN = 70;                // lyhin heitto: nousu ja koko pituus (ruutu on 440 x 760 yksikköä)

export function gesture({ x, y, t }, unit = 1, mouse = false) {
  // Sormi viipyy hetken paikallaan jo tavallisen pyyhkäisyn alussa. LEAD lisää saman viiveen heittoon, jota ennen kapulaa on liikutettu.
  const WIN = mouse ? 60 : 100, LEAD = mouse ? 0 : 50, LATE = mouse ? 25 : 60;
  const first = { x, y, t };
  let base = y, p = first, s = [first], rot = 0, turning = false, swung = false, r = { x, y, rot };
  let o = { ...first, rot }, low = o, top = y;       // o = liikkeen alku aloituskohdan tasolla tai yllä, low = todellinen alku

  const from = (a, e) => { const dx = (e.x - a.x) / unit, up = (a.y - e.y) / unit; return { a, dx, up, len: Math.hypot(dx, up), ok: up >= UP && up * CONE > Math.abs(dx) }; };
  const stroke = e => { const f = from(o, e), g = from(low, e); return f.ok && f.len >= LEN || !(g.ok && g.len >= LEN) ? f : g; };

  const far = e => Math.hypot(e.x - p.x, e.y - p.y) / unit;
  function move(e) {
    // Pitkä väli tapahtumissa on tauko vain, jos sormi on lähes paikallaan. Iso hyppy tarkoittaa, että laite nykii kesken liikkeen.
    const gap = e.t - p.t > WIN + 10 && far(e) < 40 ? { x: p.x, y: p.y, t: e.t - 16 } : null;      // paikallaan pysyvä sormi ei lähetä tapahtumia
    if (gap) { rest(gap); restart(gap); s = [gap]; p = gap; }
    const n = { x: e.x, y: e.y, t: e.t };
    s.push(n); while (s.length > 2 && n.t - s[1].t >= WIN) s.shift();
    const full = n.t - s[0].t >= WIN * .8, idle = full && s[0].y - n.y < 8 * unit;
    if (full && Math.hypot(n.x - s[0].x, n.y - s[0].y) < 12 * unit) rest(n);
    if (idle || n.y > top + 4 * unit) restart(n);
    else {
      top = Math.min(top, n.y);
      if (n.y < base && p.y > base) { const k = (p.y - base) / (p.y - n.y); o = { x: p.x + (n.x - p.x) * k, y: base, t: p.t + (n.t - p.t) * k - LEAD, rot: low.rot }; }
      else if (n.y >= base) o = { x: n.x, y: base, t: n.t - LEAD, rot: low.rot };
    }
    p = n;
    if (stroke(n).ok) { if (turning) { turning = false; rot = o.rot; } swung = true; }
    else if (!turning && Math.abs(n.x - r.x) > TURN && Math.abs(n.x - r.x) > CONE * Math.abs(n.y - r.y)) turning = true;
    if (turning) { const d = n.x - r.x; rot = r.rot + Math.sign(d) * Math.max(0, Math.abs(d) - TURN); }      // takaisin alkukohtaan vienti palauttaa kulman
    return { rot, turning, lift: Math.min(0, n.y - base) };
  }
  const rest = n => { if (n.y - base > 40 * unit) { base = n.y; r = { x: n.x, y: n.y, rot }; } };       // lepo selvästi alempana: uusi aloituskohta
  function restart(n) {
    low = { x: n.x, y: n.y, t: n.t - LEAD, rot }; top = n.y; o = { ...low, y: Math.min(n.y, base) };
    if (swung) { swung = false; r = { x: n.x, y: n.y, rot }; }
  }
  // Irrotus: heitto { v yksikköä/ms, len yksikköä, dx, up } tai null. Hetken myöhästynyt irrotus lasketaan viimeisestä liikkeestä.
  function end(e) {
    const wait = far(e) > 4 ? 0 : e.t - p.t, last = wait > LATE ? p : (move(e), p);
    const f = stroke(last), held = wait > 250;
    return { toss: !held && f.ok && f.len >= LEN ? { v: f.len / Math.max(last.t - f.a.t, 16) * (mouse ? GAIN : 1), len: f.len, dx: f.dx, up: f.up } : null, held: held && f.ok, rot, turning, short: !turning && f.up > 8 };
  }
  return { move, end };
}
