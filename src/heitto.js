// Pyyhkäisystä heitoksi: nopeus määrää pituuden ja liikkeen pituus kaaren korkeuden. Ei riipu selaimesta, joten test.js testaa saman koodin.
import { R } from './sim.js';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k;
const ramp = (v, a, b) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
export const MOUSE = 1.15;              // hiirieleen yksikkö pikseleinä: käden liike on sama ikkunan koosta riippumatta

// Heiton pituus tulee pyyhkäisyn nopeudesta: v = koko pyyhkäisyn keskinopeus
// yksikköinä millisekunnissa, kun ruutu on 440 x 760 yksikköä: 1 jää puolitiehen, 1,5 yltää eturiviin, 2 keskelle.
const REACH = [[0, 1.3], [1, 2.3], [1.5, 3.52], [2, 3.58], [2.3, 3.63], [2.75, 4.7], [3.5, 7], [5, 10]];
// Käsi heilauttaa hiirtä nopeammin kuin sormea, ja nopeus vaihtelee enemmän: tavallinen heilautus osuu keilojen tasalle ja kova yltää 7 metriin
const REACH_MOUSE = [[0, 1.3], [.6, 2.3], [1.1, 3.35], [1.4, 3.53], [2.6, 3.62], [3.4, 3.95], [4.5, 4.8], [6, 5.8], [8, 7]];
const reach = (v, P) => {
  const i = P.findIndex(p => p[0] >= v); if (i < 0) return P.at(-1)[1]; if (i === 0) return 1.3;
  const [a, b] = [P[i - 1], P[i]]; return a[1] + (b[1] - a[1]) * (v - a[0]) / (b[0] - a[0]);
};
// Liikkeen pituus -> lähtökulma (rad): lyhyt lentää matalana, pitkä kaartaa korkealta. high = pitkän liikkeen lisäkorkeuden osuus
export const arc = (len, high = 1) => .2 + .45 * clamp(len / 650, 0, 1) ** 1.35 + .5 * ramp(len, 320, 560) * high;
// Pitkä pyyhkäisy on väistämättä nopeampi. Osa nopeudesta menee korkeuteen, jotta korkean heiton saa myös lyhyeksi.
const calmed = (v, len, from, k) => v * Math.min(1, from / len) ** k;
// Ylempää irrotettu kapula lähtee loivemmin, jotta se tulee keiloille yhtä vauhdikkaasti
export const lower = (el, y) => Math.max(.05, el - .35 * Math.max(0, y - .57));

// toss: eleen { v, len }, start: kapulan paikka irrotettaessa. Palauttaa { dist, el }: putoamiskohdan matka viivalta ja lähtökulma.
export function aim({ v, len }, mouse, start) {
  if (mouse) {
    // Pitkä hiiriheitto kaartaa aina korkealta, ettei kapula iskeydy keiloihin matalana ja luonnottoman lujaa
    const dist = reach(calmed(v, len, 290, .7), REACH_MOUSE);
    return { dist, el: lower(Math.max(arc(len * MOUSE), .2 + .12 * (dist - 3.6)), start.y) };
  }
  // Sormella nopeus madaltaa kaarta. Nopea ja lyhyt pyyhkäisy on suora, kova heitto: sama lähtönopeus, mutta kulma lähes vaakasuora,
  // joten kapula tulee keiloille matalana eikä lennä yli. Nopea ja pitkä pyyhkäisy lentää kauas.
  const fast = ramp(v, 2, 3.2), flat = ramp(v, 1.9, 2.7) * (1 - ramp(len, 280, 440));
  const dist = reach(calmed(v, len, 350, .7 * (1 - fast)), REACH), el = lower(arc(len, 1 - fast) - .12 * fast, start.y);
  if (!flat) return { dist, el };
  const h = Math.hypot(start.x, start.z), d = Math.max(.3, dist - h), drop = start.y - R, g = 9.81;
  const u0 = Math.sqrt(g * d * d / (2 * Math.cos(el) ** 2 * (d * Math.tan(el) + drop))), hard = 5.4 + Math.max(0, u0 - 5.4) * .24;
  const u2 = mix(u0, hard, flat) ** 2, low = mix(el, -.06, flat);      // lähtönopeuden neliö: suora heitto jää noin 7 metriin sekunnissa
  const c = Math.cos(low), t = Math.sin(low);
  return { dist: h + c / g * (u2 * t + Math.sqrt(u2 * u2 * t * t + 2 * g * u2 * drop)), el: low };
}
