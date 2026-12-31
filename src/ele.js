// Heittoele: mitä sormi tai hiiri tekee kapulaan tarttumisen jälkeen. Ei riipu selaimesta, joten test.js testaa saman koodin.
// Heiton ratkaisee vain viimeinen yhtenäinen liike ylöspäin. Sitä ennen kapulaa voi liikuttaa vapaasti ja pitää paikallaan.
// Poikkeus: ylös nostetun kapulan nopea pyyhkäisy alas on heitto yläkautta (over).
const CONE = 1.8;                       // heitossa on sivuliikettä enintään CONE kertaa nousun verran
const ONSET = .3;                       // liike alkaa ja loppuu, kun vauhtia on tämä osuus huipusta
const GRACE = 250;                      // rauhallinen käsi pysähtyy ennen irrotusta: heitto on voimassa vielä näin kauan (ms)
const RAISE = 110, SMASH = .45;         // yläkautta: liike alkaa näin paljon tartuntakohdan yläpuolelta ja on vähintään näin nopea
const UP = 18, LEN = 70;                // lyhin heitto: nousu ja koko pituus (ruutu on 440 x 760 yksikköä)

export function gesture({ x, y, t }, unit = 1, mouse = false, down = false) {
  const WIN = mouse ? 60 : 100, LATE = mouse ? 25 : 60, PEAK = 90;
  const first = { x, y, t }; let fresh = !down;      // fresh: suora pyyhkäisy, kapulaa ei ole vielä pidetty kädessä
  let kept = null;                       // juuri pysähtynyt heilautus { toss, t, y }
  let base = y, p = first, s = [first], h = [first];
  let o = first, low = o, top = y;       // o = liikkeen alku aloituskohdan tasolla tai yllä, low = todellinen alku

  const from = (a, e) => { const dx = (e.x - a.x) / unit, up = (a.y - e.y) / unit; return { a, dx, up, len: Math.hypot(dx, up), ok: up >= UP && up * CONE > Math.abs(dx) }; };
  const stroke = e => { const f = from(o, e), g = from(low, e); return f.ok && f.len >= LEN || !(g.ok && g.len >= LEN) ? f : g; };

  // Liike alas on sama ele ylösalaisin, korkeimmasta kohdasta alkaen
  let hi = first, flip = null; const turned = e => ({ x: e.x, y: -e.y, t: e.t });
  const smash = (f, e) => f && f.v >= SMASH && first.y - (e.y - f.up * unit) >= RAISE * unit ? f : null;
  function overhand(e) {
    if (e.y <= hi.y) { hi = { x: e.x, y: e.y, t: e.t }; flip = null; return 0; }
    flip ??= gesture(turned(hi), unit, mouse, true); const f = flip.move(turned(e)); return f.len >= 40 && smash(f, e) ? f.up * unit : 0;      // isku menossa: matka alas pikseleinä
  }

  const far = e => Math.hypot(e.x - p.x, e.y - p.y) / unit;
  function move(e) {
    const over = down ? 0 : overhand(e);
    // Pitkä väli tapahtumissa on tauko vain, jos sormi on lähes paikallaan. Iso hyppy tarkoittaa, että laite nykii kesken liikkeen.
    const gap = e.t - p.t > WIN + 10 && far(e) < 40 ? { x: p.x, y: p.y, t: e.t - 16 } : null;      // paikallaan pysyvä sormi ei lähetä tapahtumia
    if (gap) { rest(gap); restart(gap); s = [gap]; p = gap; }
    const n = { x: e.x, y: e.y, t: e.t };
    s.push(n); while (s.length > 2 && n.t - s[1].t >= WIN) s.shift();
    const full = n.t - s[0].t >= WIN * .8, idle = full && s[0].y - n.y < 8 * unit;
    if (full && Math.hypot(n.x - s[0].x, n.y - s[0].y) < 12 * unit) rest(n);
    if (kept && (n.t - kept.t > GRACE || Math.hypot(n.x - kept.x, n.y - kept.y) > 25 * unit)) kept = null;
    if (idle) keep();
    if (idle || n.y > top + 4 * unit) restart(n);
    else {
      top = Math.min(top, n.y);
      if (n.y < base && p.y > base) { const k = (p.y - base) / (p.y - n.y); o = { x: p.x + (n.x - p.x) * k, y: base, t: p.t + (n.t - p.t) * k }; }
      else if (n.y >= base) o = { x: n.x, y: base, t: n.t };
    }
    p = n; if (h.at(-1).t < n.t || h.length === 1) h.push(n);
    const f = stroke(n); return { ...f.ok ? { len: f.len, up: f.up, v: mouse ? peak() : average(n) } : { len: 0, up: 0, v: 0 }, over, raised: first.y - n.y >= RAISE * unit };      // liike juuri nyt
  }
  const result = (f, e) => f.ok && f.len >= LEN ? { v: mouse ? peak() : average(e), len: f.len, dx: f.dx, up: f.up } : null;
  function keep() { const q = result(stroke(p), p); if (q && q.v >= .25) kept = { toss: q, t: s[0].t, x: p.x, y: p.y }; }
  const rest = n => { if (n.y - base > 40 * unit) base = n.y; };       // lepo selvästi alempana: uusi aloituskohta
  function restart(n) {
    fresh = false;
    h = [{ x: n.x, y: n.y, t: n.t }];
    low = { x: n.x, y: n.y, t: n.t }; top = n.y; o = { ...low, y: Math.min(n.y, base) };
  }
  // Hiirellä nopeus mitataan heilautuksen nopeimmasta PEAK millisekunnista:
  // hidas alku ei vähennä voimaa, eikä alempaa aloitettu heilautus lisää sitä.
  function peak() {
    const a = h[0], b = h.at(-1), W = Math.min(PEAK, b.t - a.t); if (W < 16) return Math.hypot(b.x - a.x, b.y - a.y) / unit / 16;
    let best = 0, i = 0;
    for (const e of h) {
      const t = e.t - W; if (t < a.t) continue;
      while (h[i + 1].t < t) i++;
      const p = h[i], q = h[i + 1], k = (t - p.t) / (q.t - p.t || 1);
      best = Math.max(best, Math.hypot(e.x - p.x - (q.x - p.x) * k, e.y - p.y - (q.y - p.y) * k) / unit / W);
    }
    return best;
  }
  // Sormella nopeus on pyyhkäisyn keskinopeus. Suorassa pyyhkäisyssä sormi on kosketuksessa jo vauhdissa, joten mittaus alkaa siitä.
  // Kädessä pidetyn kapulan heilautus mitataan siitä, kun vauhtia on ONSET-osuus huipusta: pitäminen, liikuttelu ja hidas alku eivät vaikuta.
  function average(e) {
    const sp = h.map((n, i) => { let j = i; while (j > 0 && n.t - h[j].t < 20) j--; return i ? Math.hypot(n.x - h[j].x, n.y - h[j].y) / Math.max(n.t - h[j].t, 8) : 0; });
    const peak = Math.max(...sp), top = sp.indexOf(peak); let i = top, k = h.length - 1;
    while (k > top && sp[k] < ONSET * peak) k--;      // lopun hidastus ja pysähdys eivät vähennä voimaa
    while (i > 0 && sp[i] >= ONSET * peak) i--;
    const b = k === h.length - 1 ? e : h[k], v = (a, touch) => Math.hypot(b.x - a.x, b.y - a.y) / unit / Math.max(b.t - a.t + touch, 40);
    return fresh ? v(first, 0) : v(h[i], 10);      // 10 ms: sormen viive ruudulle osuessa suorassa pyyhkäisyssä
  }
  // Irrotus: heitto { v yksikköä/ms, len yksikköä, dx, up } tai null, over = sama yläkautta. Hetken myöhästynyt irrotus lasketaan viimeisestä liikkeestä.
  function end(e) {
    const over = flip && smash(flip.end(turned(e)).toss, e);
    const wait = far(e) > 4 ? 0 : e.t - p.t, last = wait > LATE ? p : (move(e), p);
    const f = stroke(last), held = wait > GRACE, late = kept && e.t - kept.t <= GRACE && far(e) < 25 ? kept.toss : null;
    const toss = held ? null : result(f, last) ?? late; return { toss, over: toss ? null : over, held: held && f.ok, short: f.up > 8 };
  }
  return { move, end };
}
