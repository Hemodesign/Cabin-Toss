// Pyyhkäisystä heitoksi. Vain kaksi asiaa ratkaisee: liikkeen nopeus ja pituus. Nopeus antaa heitolle pituutta ja pitkä liike nostaa kaarta.
// Ei riipu selaimesta, joten test.js testaa saman koodin.
export const MOUSE = 1.15;              // hiirieleen yksikkö pikseleinä: käden liike on sama ikkunan koosta riippumatta
// [nopeus, heiton pituus (m)]. Nopeus on yksikköä millisekunnissa, kun ruutu on 440 x 760 yksikköä. Keilat ovat alussa noin 3,5 metrissä:
// tavallinen heitto putoaa niiden eturiviin laajalla nopeusalueella, hidas jää lyhyeksi ja nopea lentää pitkälle.
// Pituus kasvaa tavallisen heiton jälkeen loivasti: vähän kovempi yltää kasan takariviin ja vasta selvästi kovempi lentää yli.
const REACH = [[0, 1.9], [.3, 2.2], [.56, 3.54], [2.3, 3.61], [2.8, 3.78], [3.3, 4.1], [3.9, 4.8], [5, 6.6], [7, 10]];
// Käsi heilauttaa hiirtä nopeammin kuin sormea, ja nopeus vaihtelee enemmän: tavallinen heilautus osuu keilojen tasalle ja kova yltää 7 metriin
const REACH_MOUSE = [[0, 1.9], [.3, 2.2], [.65, 3.54], [3, 3.59], [3.8, 4.2], [5, 5], [8, 7]];
// Voimaa kertyy vain matkalla: pieni liike heittää lyhyelle, vaikka se olisi yhtä nopea kuin kunnon heilautus.
// [voima, pisin mahdollinen heitto (m)]. Voima = nopeus x (liikkeen pituus / FULL) ^ 1,5
const FULL = 250, FULL_MOUSE = 215, POWER = [[0, 1.9], [.15, 2.05], [.4, 2.4], [.6, 2.8], [.85, 3.54], [2.3, 3.61], [2.8, 3.78], [3.3, 4.1], [3.9, 4.8], [5, 6.6], [7, 10]];
const reach = (v, P) => {
  const i = P.findIndex(p => p[0] >= v); if (i < 0) return P.at(-1)[1]; if (i === 0) return P[0][1];
  const [a, b] = [P[i - 1], P[i]]; return a[1] + (b[1] - a[1]) * (v - a[0]) / (b[0] - a[0]);
};
// Pyyhkäisyn pituus -> lähtökulma (rad): lyhyt lentää matalana, pitkä kaartaa korkealta
export const arc = len => .2 + .45 * Math.min(1, len / 650) ** 1.35;
// Yläkautta: pyyhkäisyn nopeus antaa lähtövauhdin (m/s) ja nostokorkeus lähtökorkeuden, putoamiskohta seuraa niistä.
// Matalalta kova heitto jyrää kasaan, samalla vauhdilla korkealta mennään yli, ja liian kova lentää yli matalaltakin.
const SPEED = [[0, .6], [.3, 1.2], [.55, 2.1], [.85, 3.6], [1.2, 5.6], [1.8, 5.95], [2.5, 6.3], [3.3, 7], [4.2, 8.5], [7, 12]], SHORT = 150;
export function over({ v, len }, start, yaw = 0) {
  const V = reach(v * Math.min(1, len / SHORT), SPEED), el = -.03 - .22 * Math.max(0, start.y - .66), s = V * Math.sin(el);
  const d = V * Math.cos(el) * (s + Math.sqrt(s * s + 2 * 9.81 * (start.y - .03))) / 9.81;      // lennon pituus maahan
  const ahead = start.x * Math.sin(yaw) - start.z * Math.cos(yaw), aside = start.x ** 2 + start.z ** 2 - ahead ** 2;
  return { dist: ahead + Math.sqrt(Math.max(.1, d * d - aside)), el, tumble: 9 * Math.min(1, V / 5.6) };      // kevyt heitto pyörii hitaammin, ettei se vieri maassa kasaan
}
// Suunta yläkautta (rad). dx, up = pyyhkäisy, toPile = kulma ruudulla kapulasta kasaan pystysuorasta mitattuna.
// Suoraan alas, kohti kasaa ja kaikki siltä väliltä lentää kasaan. Vasta selvästi sen ohi pyyhkäisy kääntää heittoa.
export function overSide({ dx, up }, toPile) {
  const a = Math.atan2(dx, up), lo = Math.min(0, toPile) - .16, hi = Math.max(0, toPile) + .16; return Math.max(-.2, Math.min(.2, (a - Math.max(lo, Math.min(hi, a))) * .3));
}
export function aim({ v, len }, mouse) {
  const dist = Math.min(reach(v, mouse ? REACH_MOUSE : REACH), reach(v * (len / (mouse ? FULL_MOUSE : FULL)) ** 1.5, POWER));
  // Pitkä hiiriheitto kaartaa aina korkealta, ettei kapula iskeydy keiloihin matalana ja luonnottoman lujaa
  return { dist, el: mouse ? Math.max(arc(len), .2 + .12 * (dist - 3.6)) : arc(len) };
}
