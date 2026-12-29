// Pelin fysiikka ja säännöt. Ei piirtoa: samaa tiedostoa käyttävät peli ja testit.
// Mitat metreinä. Heittäjä on origossa ja heittää suuntaan -z.
import RAPIER from '@dimforge/rapier3d-compat';

export const R = 0.0295, PIN_H = 0.15, LOG_H = 0.225, LINE = 3.5, STEP = 1 / 240;
const DRAG = 0.9; // vierintävastus nurmikolla, m/s²
const ROCK = 5, SETTLE = 40, REST = 0.35;   // huojunnan vaimennus (1/s), loppuasettuminen (1/s), rauha viime osumasta (s)
// Kapulan maaosuma: nurmi painuu ja jarruttaa sitä enemmän, mitä kovempaa kapula tulee ylhäältä (SOIL: menetetty vaakanopeus / pystynopeus).
// Loppu pystyvauhdista palautuu pomppuna (BOUNCE), ja maan muodot (bump) kääntävät (YAW) ja kallistavat (TILT) kapulaa.
const SOIL = 0.35, BOUNCE = 0.24, YAW = 1.4, TILT = 1.7, LOG_DRAG = 2;
// Maan epätasaisuus on paikan funktio (-1…1, kuoppien väli noin 10–20 cm): sama heitto samaan kohtaan käyttäytyy samoin
const bump = (x, z, k) => (Math.sin(x * 41 + z * 23 + k * 2.1) + Math.sin(x * -29 + z * 47 + k * 4.7) + Math.sin(x * 67 + z * 61 + k)) / 2.2;
const GAP = 2 * R + 0.0015;

// Alkuasetelma edestä taakse
const ROWS = [[1, 2], [3, 10, 4], [5, 11, 12, 6], [7, 9, 8]];
export const startLayout = () => ROWS.flatMap((row, i) => row.map((n, j) => ({
  n, x: (j - (row.length - 1) / 2) * GAP, z: -LINE - i * GAP * 0.87,
})));

// --- Säännöt -------------------------------------------------------------
export const newGame = () => ({ score: 0, misses: 0, throws: [], over: null });

// strict: kolmas peräkkäinen huti päättää pelaajan pelin
export function applyThrow(game, fallen, strict = true) {
  const pts = fallen.length === 1 ? fallen[0] : fallen.length;
  let score = game.score + pts, event = pts ? 'hit' : 'miss', over = null;
  const misses = pts ? 0 : game.misses + 1;
  if (score > 50) { score = 25; event = 'bust'; }
  if (score === 50) { event = 'win'; over = 'win'; }
  if (strict && misses === 3) { event = 'out'; over = 'out'; }
  return { game: { score, misses, over, throws: [...game.throws, { pts, fallen, score }] }, pts, event };
}

// --- Fysiikka ------------------------------------------------------------
// Ottelu: yksi pelaaja kerää 50 pistettä mahdollisimman vähillä heitoilla, useampi heittää vuorotellen samoihin keiloihin.
// Moninpelin voittaa ensimmäisenä tasan 50:een päässyt tai viimeinen, joka ei ole pudonnut (elim).
export const newMatch = (names = [], elim = true) => ({ elim, cur: 0, over: null, winner: null, players: (names.length ? names : ['']).map(name => ({ name, out: false, game: newGame() })) });

export function playTurn(match, fallen) {
  const { cur, elim } = match, players = [...match.players], solo = players.length === 1;
  const res = applyThrow(players[cur].game, fallen, solo || elim), out = !solo && res.game.over === 'out';
  players[cur] = { ...players[cur], game: res.game, out };
  let over = null, winner = null, next = cur;
  if (res.game.over === 'win') { over = 'win'; winner = cur; }
  else if (solo) over = res.game.over;
  else if (players.filter(p => !p.out).length === 1) { over = 'last'; winner = players.findIndex(p => !p.out); }
  else do next = (next + 1) % players.length; while (players[next].out);
  return { ...res, out, match: { ...match, players, over, winner, cur: next } };
}
// Voittaja ensin, sitten mukana olevat pisteiden mukaan, pudonneet viimeisinä
export const ranking = m => m.players.map((p, i) => ({ ...p, i })).sort((a, b) => (b.i === m.winner) - (a.i === m.winner) || a.out - b.out || b.game.score - a.game.score);

export const ready = () => RAPIER.init();

export function createSim() {
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  world.timestep = STEP;
  world.lengthUnit = 0.1;                       // pienet kappaleet: tarkemmat toleranssit
  const events = new RAPIER.EventQueue(true);
  const { Min, Average } = RAPIER.CoefficientCombineRule;

  const ground = world.createCollider(RAPIER.ColliderDesc.cuboid(60, 0.5, 60).setTranslation(0, -0.5, 0)
    .setFriction(0.55).setRestitution(0.05).setRestitutionCombineRule(Min));

  const make = (mass, h) => {
    const b = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setCcdEnabled(true));
    world.createCollider(RAPIER.ColliderDesc.cylinder(h / 2, R).setMass(mass)
      .setFriction(0.4).setRestitution(0.35).setFrictionCombineRule(Average)
      .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS), b);
    return b;
  };
  const pins = startLayout().map(p => ({ n: p.n, body: make(0.2, PIN_H) }));
  const log = make(0.7, LOG_H);
  log.setEnabled(false);
  const all = [log, ...pins.map(p => p.body)];

  let flying = false, landed = false, time = 0, quiet = 0, land = null;
  const hitAt = new Map();                      // milloin kappale viimeksi osui toiseen puuhun

  const stand = (b, x, z) => {
    b.setTranslation({ x, y: PIN_H / 2, z }, false);
    b.setRotation({ x: 0, y: 0, z: 0, w: 1 }, false);
    b.setLinvel({ x: 0, y: 0, z: 0 }, false); b.setAngvel({ x: 0, y: 0, z: 0 }, false);
    b.sleep();
  };
  const place = list => { for (const s of list) stand(pins.find(p => p.n === s.n).body, s.x, s.z); };
  place(startLayout());

  // Kappaleen pituusakseli maailman koordinaateissa
  const axis = b => {
    const { x, y, z, w } = b.rotation();
    return { x: 2 * (x * y - w * z), y: 1 - 2 * (x * x + z * z), z: 2 * (y * z + w * x) };
  };
  const len = v => Math.hypot(v.x, v.y, v.z);

  // Keila on kaatunut vain, jos se makaa kokonaan maassa. Nojaavaa ei lasketa.
  const state = p => {
    const up = axis(p.body).y, y = p.body.translation().y;
    if (up > 0.97 && y < PIN_H / 2 + 0.01) return 'up';
    return Math.abs(up) < 0.12 && y < R * 1.35 ? 'down' : 'lean';
  };

  const TIP = Math.cos(Math.atan(2 * R / PIN_H));   // tätä kallellaan olevampi keila kaatuu omalla painollaan
  // Alareunallaan huojuva keila: nurmi painuu ja syö liikkeen parissa heilahduksessa. Vain takaisin pystyyn palaava
  // liike ja reunalla kiertäminen vaimenevat, joten kaatuminen ei hidastu. Ilmassa oleva keila jää rauhaan.
  // Kun keila on irti muista, viime osumasta on REST sekuntia (toista koskettavalla nelinkertaisesti) eikä liike-energia riitä kaatumiseen reunan yli, kaikki liike vaimenee.
  const EDGE = Math.hypot(PIN_H / 2, R), INERTIA = (3 * R * R + PIN_H * PIN_H) / 12 + EDGE * EDGE;
  const touching = b => {
    const c = b.collider(0); let hit = false;
    world.contactPairsWith(c, o => { if (o.handle !== ground.handle) world.contactPair(c, o, m => { if (m.numContacts() > 0) hit = true; }); });
    return hit;
  };
  const rock = b => {
    const a = axis(b), up = Math.abs(a.y), bottom = b.translation().y - PIN_H / 2 * up - R * Math.sqrt(Math.max(0, 1 - up * up));
    if (bottom > 0.004) return;
    const w = b.angvel(), rising = (w.z * a.x - w.x * a.z) * Math.sign(a.y) > 0, ky = Math.exp(-ROCK * STEP);
    const calm = time - (hitAt.get(b) ?? 0), stays = calm > REST && up > TIP && INERTIA * (w.x * w.x + w.z * w.z) / 2 < 9.81 * (EDGE - PIN_H / 2 * up - R * Math.sqrt(Math.max(0, 1 - up * up))) && (calm > REST * 4 || !touching(b));
    const k = stays ? Math.exp(-(up > 0.98 ? SETTLE : ROCK) * STEP) : rising ? ky : 1;   // lähes pystyssä: nopea asettuminen
    const roll = (w.x * a.x + w.y * a.y + w.z * a.z) * (1 - ky);   // pyöriminen keilan oman akselin ympäri
    b.setAngvel({ x: (w.x - a.x * roll) * k, y: (w.y - a.y * roll) * ky, z: (w.z - a.z * roll) * k }, false);
    if (stays) { const v = b.linvel(); b.setLinvel({ x: v.x * k, y: v.y, z: v.z * k }, false); }
  };

  // Kapula iskeytyy maahan pystynopeudella vin
  const dent = vin => {
    const a = axis(log), t = log.translation(), v = log.linvel(), w = log.angvel(), sp = Math.hypot(v.x, v.z), n = k => bump(t.x, t.z, k);
    const keep = Math.max(0.12, 1 - SOIL * (1 + 0.3 * n(0)) * vin / (sp + 1e-6)), flat = Math.max(0, 1 - 3 * Math.abs(a.y));
    log.setLinvel({ x: v.x * keep, y: Math.max(v.y, BOUNCE * (1 + 0.6 * n(1)) * vin * flat), z: v.z * keep }, true);
    const roll = (w.x * a.x + w.y * a.y + w.z * a.z) * (keep - 1), tilt = TILT * n(2) * vin * flat;
    log.setAngvel({ x: w.x + a.x * roll - a.z * tilt, y: w.y + a.y * roll + YAW * n(3) * vin, z: w.z + a.z * roll + a.x * tilt }, true);
  };

  return {
    pins, log, place,
    get flying() { return flying; },
    get land() { return land; },
    layout: () => pins.map(p => { const t = p.body.translation(); return { n: p.n, x: t.x, z: t.z }; }),

    // start: kapulan lähtöpiste, yaw: suunta (0 = -z, + oikealle), dist: matka viivalta putoamiskohtaan, el: lähtökulma (rad),
    // turn: kapulan kulma ylhäältä katsottuna (0 = poikittain, ±PI/2 = pitkittäin), tai rot: mikä tahansa asento kvaterniona
    launch({ start, yaw, dist, turn = 0, el = 0.2, rot, tumble = 0 }) {
      const tx = Math.sin(yaw) * dist - start.x, tz = -Math.cos(yaw) * dist - start.z;
      const d = Math.max(0.3, Math.hypot(tx, tz));
      const v = Math.sqrt(9.81 * d * d / (2 * Math.cos(el) ** 2 * (d * Math.tan(el) + start.y - R)));
      const h = v * Math.cos(el), a = yaw - turn, c = Math.cos(a / 2), s = Math.sin(a / 2), k = Math.SQRT1_2;
      log.setEnabled(true);
      log.setTranslation(start, true);
      // Kierto pystyakselin ympäri kertaa kaato kyljelleen
      log.setRotation(rot ? { x: rot.x, y: rot.y, z: rot.z, w: rot.w } : { x: -s * k, y: -s * k, z: c * k, w: c * k }, true);
      log.setLinvel({ x: tx / d * h, y: v * Math.sin(el), z: tz / d * h }, true);
      // Kapula pyörii eteenpäin oman akselinsa ympäri sitä enemmän, mitä poikittaisempi se on. Asento säilyy lennossa.
      const u = axis(log), spin = -h * 4 * (u.x * Math.cos(yaw) + u.z * Math.sin(yaw));
      log.setAngvel({ x: u.x * spin, y: u.y * spin, z: u.z * spin }, true);
      // Yläkautta heitetty kapula pyörii koko matkan eteenpäin, pitkittäin tai pystyssä siis päittäin ympäri
      if (tumble) log.setAngvel({ x: -Math.cos(yaw) * tumble, y: 0, z: -Math.sin(yaw) * tumble }, true);
      flying = true; landed = false; land = null; time = quiet = 0; hitAt.clear();
    },

    // Yksi askel. Palauttaa true, kun kaikki on pysähtynyt.
    step() {
      const before = all.map(b => b.linvel());
      world.step(events);
      time += STEP;
      let thud = 0;
      const speed = h => { const i = all.findIndex(b => b.collider(0).handle === h); return i < 0 ? null : before[i]; };
      events.drainCollisionEvents((a, b, on) => {
        if (!on) return;
        if (!landed && (a === log.collider(0).handle || b === log.collider(0).handle)) {
          landed = true; const t = log.translation(); land = { x: t.x, z: t.z };
        }
        const g = a === ground.handle || b === ground.handle, va = speed(a), vb = speed(b);
        const v = g ? Math.abs((va || vb).y) : va && vb ? Math.hypot(va.x - vb.x, va.y - vb.y, va.z - vb.z) : 0;
        if (!g && v > 0.15) for (const h of [a, b]) hitAt.set(all.find(q => q.collider(0).handle === h), time);
        if (g && v > 0.3 && (a === log.collider(0).handle || b === log.collider(0).handle)) thud = Math.max(thud, v);
      });
      if (thud) dent(thud);
      // Nurmikko jarruttaa maassa vieriviä kappaleita
      for (const b of all) {
        const low = b.translation().y < R * 1.5;
        b.setLinearDamping(low ? 0.5 : 0.05); b.setAngularDamping(low ? 1 : 0.1);
        if (b.isSleeping()) continue;
        if (!low) { if (b !== log) rock(b); continue; }
        const v = b.linvel(), w = b.angvel(), sp = Math.hypot(v.x, v.z), k = Math.max(0, 1 - (b === log ? LOG_DRAG : DRAG) * STEP / (sp + 1e-6));
        b.setLinvel({ x: v.x * k, y: v.y, z: v.z * k }, false);
        b.setAngvel({ x: w.x * k, y: w.y * k, z: w.z * k }, false);
      }
      const still = all.every(b => b.isSleeping() || (len(b.linvel()) < 0.05 && len(b.angvel()) < 0.7));
      quiet = still && landed ? quiet + STEP : 0;
      return quiet > 0.35 || time > 8;
    },

    result() {
      const s = pins.map(p => ({ n: p.n, s: state(p) }));
      return { fallen: s.filter(p => p.s === 'down').map(p => p.n).sort((a, b) => a - b), leaning: s.filter(p => p.s === 'lean').map(p => p.n) };
    },

    // Uudet pystypaikat: kaatunut nousee alapäänsä kohdalle, päällekkäiset siirtyvät erilleen
    raised() {
      const out = pins.map(p => {
        const up = state(p) === 'up', a = axis(p.body), k = up ? 0 : PIN_H / 2, t = p.body.translation();
        return { n: p.n, up, x: t.x - a.x * k, z: t.z - a.z * k };
      });
      for (let i = 0; i < 200; i++) {
        let moved = false;
        for (const a of out) for (const b of out) {
          if (a.n >= b.n) continue;
          let dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
          if (d >= GAP - 1e-6) continue;
          if (d < 1e-5) { dx = 1; dz = 0; d = 1e-5; }
          const L = Math.hypot(dx, dz), push = GAP + 0.0005 - d;
          const wa = a.up === b.up ? 0.5 : a.up ? 0 : 1;
          a.x -= dx / L * push * wa; a.z -= dz / L * push * wa;
          b.x += dx / L * push * (1 - wa); b.z += dz / L * push * (1 - wa);
          moved = true;
        }
        if (!moved) break;
      }
      return out.map(({ n, x, z }) => ({ n, x, z }));
    },

    finish(list) {
      flying = false;
      log.setEnabled(false);
      place(list);
    },
    free() { world.free(); events.free(); },
  };
}
