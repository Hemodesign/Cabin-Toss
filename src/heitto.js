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
// Yläkautta kapula lähtee ylhäältä lähes suoraan kohti maata: samat pituudet kuin alakautta, mutta kovempi vauhti. Kaukaisiin kohteisiin loivemmin.
export function over({ v, len }, mouse) {
  const { dist } = aim({ v, len: len * 1.4 }, mouse); return { dist, el: Math.min(.15, -.1 + .12 * (dist - 3.6)) };
}
export function aim({ v, len }, mouse) {
  const dist = Math.min(reach(v, mouse ? REACH_MOUSE : REACH), reach(v * (len / (mouse ? FULL_MOUSE : FULL)) ** 1.5, POWER));
  // Pitkä hiiriheitto kaartaa aina korkealta, ettei kapula iskeydy keiloihin matalana ja luonnottoman lujaa
  return { dist, el: mouse ? Math.max(arc(len), .2 + .12 * (dist - 3.6)) : arc(len) };
}
