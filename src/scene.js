// Maisemat, nurmikko sekä keilojen ja kapulan mallit.
import * as T from 'three';
import { R, PIN_H, LOG_H } from './sim.js';

let seed = 7;
const rnd = (a = 1, b) => { seed = (seed * 16807) % 2147483647; const r = seed / 2147483647; return b === undefined ? r * a : a + r * (b - a); };
const lam = (color, o) => new T.MeshLambertMaterial({ color, ...o });

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}

// Puulajit: pohjaväri, syyn sävyt ja määrä, oksankohdat, poikkileikkaus ja vuosirenkaat
export const WOODS = {
  koivu: { name: 'Koivu', base: '#efdfbf', grain: ['176,140,92', '255,250,232'], lines: 34, alpha: .2, flecks: '150,108,66', end: '#f8efd8', ring: 'rgba(170,130,80,.18)' },
  tammi: { name: 'Tammi', base: '#b5834c', grain: ['112,70,32', '216,170,112'], lines: 95, alpha: .3, flecks: '226,186,130', end: '#d3a970', ring: 'rgba(92,54,20,.45)' },
  kuusi: { name: 'Kuusi', base: '#f2deac', grain: ['206,150,76', '255,246,214'], lines: 46, alpha: .5, straight: true, knots: 1, end: '#f9eabf', ring: 'rgba(196,138,62,.42)' },
  manty: { name: 'Mänty', base: '#e6b672', grain: ['168,92,34', '255,224,164'], lines: 60, alpha: .36, knots: 2, end: '#f4d394', ring: 'rgba(170,92,34,.38)' },
};
const woodSide = w => canvasTex(256, 128, (g, W, h) => {
  g.fillStyle = w.base; g.fillRect(0, 0, W, h);
  for (let i = 0; i < w.lines; i++) {
    g.strokeStyle = `rgba(${w.grain[+(rnd() < .4)]},${rnd(.3, 1) * w.alpha})`; g.lineWidth = rnd(.5, 2.5);
    const x = rnd(W), d = w.straight ? 1 : 6; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + rnd(-d, d), h / 3, x + rnd(-d, d), h * .66, x + rnd(-d / 2, d / 2), h); g.stroke();
  }
  if (w.flecks) for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(${w.flecks},${rnd(.15, .45)})`; g.fillRect(rnd(W), rnd(h), rnd(.8, 1.6), rnd(3, 9)); }
  for (let i = 0; i < (w.knots || 0) * 2; i++) {
    const x = rnd(20, W - 20), y = rnd(20, h - 20), r = rnd(3, 5.5);
    for (let k = 3; k >= 0; k--) { g.fillStyle = `rgba(160,104,54,${k ? .07 : .2})`; g.beginPath(); g.ellipse(x, y, r * (1 + k * .45), r * (1.2 + k * .8), 0, 0, 7); g.fill(); }
  }
});

function endTex(num, w) {
  return canvasTex(128, 128, (g, W) => {
    g.fillStyle = w.end; g.fillRect(0, 0, W, W);
    g.strokeStyle = w.ring; g.lineWidth = 2;
    for (let r = 8; r < 64; r += 9) { g.beginPath(); g.arc(64, 64, r, 0, 7); g.stroke(); }
    if (!num) return;
    g.fillStyle = '#26150a'; g.font = `700 ${num > 9 ? 84 : 100}px "Zilla Slab",Rockwell,Georgia,serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(num, 64, 70);
  });
}

// Keila: yläpää on leikattu vinoksi heittäjää kohti ja numero on leikkauspinnalla
export function makePin(n) {
  const geo = new T.CylinderGeometry(R, R, PIN_H, 28, 1), p = geo.attributes.position, uv = geo.attributes.uv, top = geo.groups[1];
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setY(i, PIN_H / 2 - (p.getZ(i) + R) * 0.85);
  for (let i = top.start; i < top.start + top.count; i++) { const v = geo.index.getX(i); uv.setXY(v, p.getX(v) / (2 * R) + .5, .5 - p.getZ(v) / (2 * R)); }
  const flat = geo.toNonIndexed(); flat.computeVertexNormals();
  // Kylki sileäksi, leikkauspinta jää tasaiseksi
  const fp = flat.attributes.position, fn = flat.attributes.normal, s = geo.groups[0];
  for (let i = s.start; i < s.start + s.count; i++) { const x = fp.getX(i) / R, z = fp.getZ(i) / R; fn.setXYZ(i, x, 0, z); }
  geo.groups.forEach(g => flat.addGroup(g.start, g.count, g.materialIndex));
  const m = new T.Mesh(flat, [lam('#fff'), lam('#fff', { emissive: '#30230f' }), lam('#fff')]);
  m.userData.n = n;
  m.castShadow = m.receiveShadow = true;
  return m;
}

// Puulajin vaihto kaikkiin kappaleisiin; kylki ja tyhjä pää ovat yhteisiä, numerot omia
let worn = [];
export function setWood(pins, log, key) {
  const w = WOODS[key], side = woodSide(w), end = endTex(0, w), tops = pins.map(p => endTex(p.userData.n, w));
  const put = (m, t) => { m.map = t; m.needsUpdate = true; };
  pins.forEach((p, i) => { put(p.material[0], side); put(p.material[1], tops[i]); put(p.material[2], end); });
  put(log.material[0], side); put(log.material[1], end);
  worn.forEach(t => t.dispose()); worn = [side, end, ...tops];
}

export function makeLog() {
  const e = lam('#fff');
  const m = new T.Mesh(new T.CylinderGeometry(R, R, LOG_H, 28), [lam('#f0d2a4'), e, e]);
  m.castShadow = m.receiveShadow = true;
  return m;
}

// Valokuvamaisema sylinterin sisäpinnalla. Se seuraa kameraa, joten horisontti pysyy silmien korkeudella.
// span: kuvan leveys asteina, horizon: silmien korkeudelle osuva kohta ylhäältä (puistossa hieman horisontin yllä, jotta puut mahtuvat heittonäkymään), center: kohta heittolinjalla, look: aloitusnäkymän suunta (pysty, leveä),
// tint: lähinurmen sävy, blades: korsien sävy
// Ladattavassa yhden tiedoston versiossa kuvat ovat sivun sisällä (tyokalut/paketoi.mjs)
export const asset = path => globalThis.FILES?.[path] ?? path;

const yard = { span: 60, horizon: .45, center: .385, tint: [1.38, 1.62, 1.2], blades: '#ffffff', sky: '#6f9fc4', sun: ['#ffd8a0', 2.9, -6, 3.3, .4], look: [[-.9, -.55, -7], [-2, .62, -8]] };
export const VIEWS = {
  puisto: { name: 'Puisto', img: 'img/puisto.jpg', span: 36, horizon: .519, center: .5, tint: [1.55, 1.95, 2.5], blades: '#ffffff', sky: '#5f8fd0', sun: ['#fff0d2', 3.0, -5, 4.2, 1.6], look: [[-.75, -.75, -7], [-1.6, .5, -8]] },
  kevat: { ...yard, name: 'Kevät', img: 'img/kevat.jpg', tint: [1.45, 1.75, 2.1], blades: '#d8ffb0', sky: '#8fb2dc', sun: ['#fff0d8', 2.9, -6, 3.3, .4] },
  kesa: { ...yard, name: 'Kesä', img: 'img/yard.jpg' },
  syksy: { ...yard, name: 'Syksy', img: 'img/syksy.jpg', tint: [1.35, 1.35, 1.0], blades: '#ffe08a', leaves: true },
  talvi: { ...yard, name: 'Talvi', img: 'img/talvi.jpg', tint: [1.32, 1.34, 1.37], snow: true, sky: '#9db4dc', sun: ['#ffeedd', 2.6, -6, 3.0, .4] },
};
function backdrop(tex, V) {
  const SPAN = V.span * Math.PI / 180, rad = 200, H = rad * SPAN * tex.image.height / tex.image.width, turns = Math.PI * 2 / SPAN;
  tex.wrapS = T.MirroredRepeatWrapping; tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
  const geo = new T.CylinderGeometry(rad, rad, H, 96, 1, true), uv = geo.attributes.uv, p = geo.attributes.position;
  // u kasvaa oikealle, kun katsotaan suuntaan -z; sauma jää selän taakse
  for (let i = 0; i < uv.count; i++) uv.setX(i, V.center + (.5 - uv.getX(i)) * turns);
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + H * (V.horizon - .5));
  const g = new T.Group(), m = new T.Mesh(geo, new T.MeshBasicMaterial({ map: tex, side: T.BackSide, depthWrite: false }));
  g.add(m);
  g.renderOrder = -2; m.renderOrder = -2; m.frustumCulled = false; return g;
}

export async function buildScene(canvas, first) {
  const load = new T.TextureLoader(), pics = {}, pic = n => pics[n] ??= load.loadAsync(asset(VIEWS[n].img)).then(t => backdrop(t, VIEWS[n]), e => { delete pics[n]; throw e; });
  const TILE = 1.5;
  const ground = async file => { const t = await load.loadAsync(asset(file)); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 16; t.repeat.set(40 / TILE, 40 / TILE); return t; };
  const [, grass] = await Promise.all([pic(first), ground('img/grass.jpg')]);
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(34, 1, .05, 600);
  scene.background = new T.Color();
  scene.add(new T.HemisphereLight('#dfe9f5', '#8a8f55', 2.0));
  const sun = new T.DirectionalLight('#ffd8a0', 2.9);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .004; sun.shadow.radius = 3;
  Object.assign(sun.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: 1, far: 16 });
  scene.add(sun, sun.target);
  const lightAt = (x, z) => { sun.target.position.set(x, 0, z); const [,, a, b, c] = VIEWS[current].sun; sun.position.set(x + a, b, z + c); };
  const tint = { value: new T.Vector3() }, patches = { value: .32 };   // patches: nurmen laikukkuus
  let back = null, current = first;
  let lawnParts = null, snow = null;
  // Maiseman vaihto: kuva, valo ja nurmen sävy vaihtuvat yhdessä
  const setView = async (n, still = () => true) => {
    const V = VIEWS[n], [b] = await Promise.all([pic(n), V.snow && (snow ??= ground('img/lumi.jpg').catch(e => { snow = null; throw e; }))]), ice = V.snow && await snow;
    if (!still()) return;
    if (back) scene.remove(back); scene.add(back = b); current = n; document.body.classList.toggle("snow", !!V.snow);
    scene.background.set(V.sky); sun.color.set(V.sun[0]); sun.intensity = V.sun[1]; tint.value.set(...V.tint); patches.value = V.snow ? .05 : .32; lightAt(0, -3.6);
    const { gm, blades, leaves } = lawnParts; gm.map = V.snow ? ice : grass; blades.visible = !V.snow; if (V.blades) blades.material.color.set(V.blades); leaves.visible = !!V.leaves;
  };

  // Nurmikko tai hanki: valokuvapinta lähellä, häivytys maisemakuvan omaan nurmikkoon kauempana
  const gm = lam('#fff', { map: grass, transparent: true, depthWrite: false });
  gm.onBeforeCompile = s => {
    s.uniforms.tint = tint; s.uniforms.patches = patches;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW; uniform vec3 tint; uniform float patches;
      float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      diffuseColor.rgb*=tint*(1.+patches*(n2(vW.xz*1.3)*.6+n2(vW.xz*4.1)*.4-.5));
      diffuseColor.a*=1.-smoothstep(3.6,7.8,distance(vW.xz,cameraPosition.xz));`);
  };
  const lawn = new T.Mesh(new T.PlaneGeometry(40, 40), gm); lawn.rotation.x = -Math.PI / 2; lawn.receiveShadow = true; lawn.renderOrder = -1; scene.add(lawn);

  // Yksittäiset korret keilojen ympärillä
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, .15, 1, .25], 3)); geo.setAttribute('normal', new T.Float32BufferAttribute([0, 1, .2, 0, 1, .2, 0, 1, .2], 3));
  const im = new T.InstancedMesh(geo, lam('#fff', { side: T.DoubleSide }), 16000), o = new T.Object3D(), c = new T.Color();
  for (let i = 0; i < im.count; i++) {
    const z = -1.6 - 5.4 * rnd() ** 1.1; o.position.set(rnd(-1, 1) * (.7 - z * .3), 0, z); o.rotation.set(rnd(-.5, .5), rnd(-1.4, 1.4), rnd(-.5, .5)); o.scale.set(.0028 * rnd(.7, 1.3), rnd(.007, .02), .02); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
    im.setColorAt(i, c.setHSL(rnd(.2, .25), rnd(.5, .7), rnd(.16, .34)));
  }
  im.receiveShadow = true; im.frustumCulled = false; scene.add(im);
  // Syksyn pudonneet lehdet
  const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute([-.5, 0, 0, 0, .12, .34, .5, 0, 0, -.5, 0, 0, .5, 0, 0, 0, .12, -.34], 3)); lg.computeVertexNormals();
  const lv = new T.InstancedMesh(lg, lam('#fff', { side: T.DoubleSide }), 1100);
  for (let i = 0; i < lv.count; i++) {
    const z = -1.3 - 6.5 * rnd(); o.position.set(rnd(-1, 1) * (.8 - z * .35), rnd(.006, .014), z); o.rotation.set(rnd(-.35, .35), rnd(6.3), rnd(-.35, .35)); o.scale.setScalar(rnd(.018, .034)); o.updateMatrix(); lv.setMatrixAt(i, o.matrix);
    lv.setColorAt(i, c.setHSL(rnd(.075, .135), rnd(.75, .95), rnd(.26, .46)));
  }
  lv.castShadow = lv.receiveShadow = true; lv.frustumCulled = false; scene.add(lv);
  lawnParts = { gm, blades: im, leaves: lv };
  await setView(first);

  const resize = () => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
  addEventListener('resize', resize); resize();
  return {
    scene, camera, lightAt, setView, get view() { return VIEWS[current]; },
    render() { back.position.copy(camera.position); renderer.render(scene, camera); },
  };
}
