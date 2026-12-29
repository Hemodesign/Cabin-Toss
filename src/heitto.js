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
// Rauhallinen perusheitto yltää keiloille laajalla nopeusalueella: [hidas raja, alue alkaa]. Vain pitkä rauhallinen liike (korkea heitto) jää lyhyeksi.
const CALM = { touch: [.25, .6], mouse: [.3, .65] };
const reach = (v, P) => {
  const i = P.findIndex(p => p[0] >= v); if (i < 0) return P.at(-1)[1]; if (i === 0) return 1.3;
  const [a, b] = [P[i - 1], P[i]]; return a[1] + (b[1] - a[1]) * (v - a[0]) / (b[0] - a[0]);
};
// Liikkeen pituus -> lähtökulma (rad): lyhyt lentää matalana, pitkä kaartaa korkealta. high = pitkän liikkeen lisäkorkeuden osuus
export const arc = (len, high = 1) => .2 + .45 * clamp(len / 650, 0, 1) ** 1.35 + .5 * ramp(len, 320, 560) * high;
// Pitkä pyyhkäisy on väistämättä nopeampi. Osa nopeudesta menee korkeuteen, jotta korkean heiton saa myös lyhyeksi.
const calmed = (v, len, from, k) => v * Math.min(1, from / len) ** k;
// Ylempää irrotettu kapula lähtee loivemmin, jotta se tulee keiloille yhtä vauhdikkaasti
export const lower = (el, y) => Math.max(Math.min(el, .26), el - .2 * Math.max(0, y - .57));

// toss: eleen { v, len }, start: kapulan paikka irrotettaessa. Palauttaa { dist, el }: putoamiskohdan matka viivalta ja lähtökulma.
// Nopeus madaltaa kaarta. Nopea ja lyhyt liike on suora, kova heitto: lähtökulma on lähes vaakasuora, joten kapula tulee keiloille
// matalana eikä lennä yli. Nopea ja pitkä lentää kauas. from: pituus, jota pidempi liike vaimenee, fast ja flat: nopeusrajat, short: pituusrajat, hard: suoran heiton lähtönopeus (m/s).
const TOUCH = { reach: REACH, from: 350, size: 1, calm: CALM.touch, fast: [2.4, 3.4], flat: [2.5, 3.2], short: [280, 440], hard: 5.3 };
const CURSOR = { reach: REACH_MOUSE, from: 290, size: MOUSE, calm: CALM.mouse, fast: [3.4, 5], flat: [3.4, 4.4], short: [300, 420], hard: 5.3 };
export function aim({ v, len }, mouse, start) {
  const P = mouse ? CURSOR : TOUCH, fast = ramp(v, ...P.fast), flat = ramp(v, ...P.flat) * (1 - ramp(len, ...P.short)), brief = 1 - ramp(len, ...P.short);
  let dist = reach(calmed(v, len, P.from, .7 * (1 - fast)), P.reach);
  if (dist < 3.56) dist = mix(mix(Math.min(dist, 2), 3.56, clamp((v - P.calm[0]) / (P.calm[1] - P.calm[0]), 0, 1)), dist, ramp(len, 440, 540));
  // Tavallinen lyhyt heilautus putoaa keilojen eturiviin, vaikka se olisi reipas
  if (dist > 3.6) dist = mix(dist, Math.min(dist, 3.6 + .25 * flat * (dist - 3.6)), brief);
  // Pitkälle lentävä hiiriheitto kaartaa vähintään hieman, ettei lähtönopeus kasva luonnottomaksi
  const rise = mouse ? (.2 + .12 * (dist - 3.6)) * (1 - .4 * fast) : 0;
  const el = lower(Math.max(arc(len * P.size, 1 - fast) - .12 * fast * (1 - brief), rise), start.y);
  if (!flat) return { dist, el };
  const h = Math.hypot(start.x, start.z), d = Math.max(.3, dist - h), drop = start.y - R, g = 9.81;
  const u0 = Math.sqrt(g * d * d / (2 * Math.cos(el) ** 2 * (d * Math.tan(el) + drop))), hard = P.hard + Math.max(0, u0 - P.hard) * .16;
  const u2 = mix(u0, hard, flat) ** 2, low = mix(el, .03, flat);      // lähtönopeuden neliö: suora heitto jää noin 7 metriin sekunnissa
  const c = Math.cos(low), t = Math.sin(low);
  return { dist: h + c / g * (u2 * t + Math.sqrt(u2 * u2 * t * t + 2 * g * u2 * drop)), el: low };
}
