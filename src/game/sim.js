// Simulación del mundo: jugador con movimiento libre y colisiones, vehículos (bici, scooter de arriendo, auto con bencina),
// NPCs con horarios y tráfico (autos, bicis, scooters, patinadores y peatones).
import * as THREE from 'three';
import { S, hour, has } from '../core/state.js';
import { clamp, hash, pick, dist } from '../core/util.js';
import { MAPS, gi, CAR_OK } from '../world/maps.js';
import { addActor, removeActor, E } from '../render/engine.js';
import { makeHuman, makeAnimal, makeCar, makeBike, makeBoat, animate, spinWheels } from '../render/chars.js';
import { LOOK, NPCS, npcActive, schedFor, playerLook, crowdLook, pc } from './people.js';
import { sfx } from '../core/audio.js';
import { toast } from '../ui/ui.js';

export const W = { map: null, player: null, pv: null, npcs: [], traffic: [], cans: [], markers: [], t: 0, frame: 0 };
export const SPEED = { walk: 3, run: 4.6, skate: 5.2, bike: 6.5, scooter: 7, car: 10, boat: 4.2 };
export const RENT = { unlock: 2, perMin: .25, perTile: .1, fee: 3 };
export const FUEL = { tank: 30, perTile: .06, price: .9 };

/* ---------- colisiones ---------- */
export function solid(m, x, y, mode) {
  const i = Math.floor(x), j = Math.floor(y); if (i < 0 || j < 0 || i >= m.w || j >= m.h) return true; // el borde del mapa es el límite de la zona jugable
  const k = gi(m, i, j), sv = m.sol[k];
  if (sv === 2) return !(mode === 'swim' || mode === 'boat');
  if (sv) return true;
  if (mode === 'boat') return true; // la lancha solo anda por el agua
  if (mode === 'car') return !CAR_OK.has(m.g[k]);
  return false;
}
function collide(m, x, y, r, mode) { for (const [dx, dy] of [[-r, -r], [r, -r], [-r, r], [r, r], [0, -r], [0, r], [-r, 0], [r, 0]]) if (solid(m, x + dx, y + dy, mode)) return true; return false; }
export function moveBody(m, b, vx, vy, dt, r = .28, mode) {
  let nx = b.x + vx * dt, ny = b.y + vy * dt; let hit = false;
  if (!collide(m, nx, b.y, r, mode)) b.x = nx; else hit = true;
  if (!collide(m, b.x, ny, r, mode)) b.y = ny; else hit = true;
  return hit;
}

/* ---------- cuerpos: personas, animales y vehículos ocupan espacio ---------- */
export function bodies(skip) {
  const out = [];
  for (const n of W.npcs) if (n !== skip && !n.follow) out.push({ x: n.x, y: n.y, r: n.def.animal ? .22 : .3, ref: n });
  for (const a of W.traffic) {
    if (a === skip) continue; const q = lanePos(a);
    if (a.kind === 'car') { const ax = a.lane.axis === 'x', hl = Math.max(0, (a.len || 1.8) / 2 - .45); for (const o of [-hl, 0, hl]) out.push({ x: q.x + (ax ? o : 0), y: q.y + (ax ? 0 : o), r: .5, ref: a }); }
    else out.push({ x: q.x, y: q.y, r: a.kind === 'ped' ? .28 : .34, ref: a });
  }
  return out;
}
// empuja el cuerpo b fuera de los demás, sin meterlo en paredes
export function separate(m, b, r, list, mode) {
  let hit = false;
  for (const o of list) {
    let dx = b.x - o.x, dy = b.y - o.y, d = Math.hypot(dx, dy); const min = r + o.r; if (d >= min) continue;
    if (d < 1e-4) { dx = 1; dy = 0; d = 1; } hit = true;
    const push = min - d, nx = b.x + dx / d * push, ny = b.y + dy / d * push;
    if (!collide(m, nx, b.y, r, mode)) b.x = nx; if (!collide(m, b.x, ny, r, mode)) b.y = ny;
  }
  return hit;
}
const overlaps = (x, y, r, list) => list.some(o => Math.hypot(x - o.x, y - o.y) < r + o.r);

/* ---------- jugador ---------- */
export function spawnPlayer() {
  if (W.player) removeActor(W.player.o);
  if (W.pv) { removeActor(W.pv); W.pv = null; }
  const o = playerModel(S.veh.mode === 'skate'); addActor(o);
  W.player = { o, x: S.x, y: S.y, dir: S.dir || 0, vx: 0, vy: 0, speed: 0, mode: S.veh.mode || 'walk' };
  // si el punto de aparición quedó dentro de algo sólido, buscar el lugar libre más cercano
  const P0 = W.player, rr = .27; if (collide(W.map, P0.x, P0.y, rr)) { outer: for (let rad = .5; rad < 6; rad += .5) for (let a = 0; a < 16; a++) { const x = P0.x + Math.cos(a / 16 * Math.PI * 2) * rad, y = P0.y + Math.sin(a / 16 * Math.PI * 2) * rad; if (!collide(W.map, x, y, rr)) { P0.x = x; P0.y = y; S.x = x; S.y = y; break outer; } } }
  if (!W.map.outdoor && W.player.mode !== 'walk' && W.player.mode !== 'skate') W.player.mode = 'walk';
  setMode(W.player.mode, true);
}
// modelo del jugador: persona o gato (los gatos se ven un poco más grandes para distinguirlos)
export function playerModel(skates) { const P = pc(); if (P.animal) { const o = makeAnimal(P.animal, P.col); o.scale.setScalar(1.35); return o; } return makeHuman(playerLook(), { skates }); }
export function rebuildPlayer() { const p = W.player; if (!p) return; removeActor(p.o); p.o = playerModel(p.mode === 'skate'); addActor(p.o); setMode(p.mode, true); }
export function setMode(mode, silent) {
  if (pc().animal && mode !== 'boat') mode = 'walk';
  const p = W.player; const prev = p.mode; p.mode = mode; S.veh.mode = mode;
  if (W.pv) { removeActor(W.pv); W.pv = null; }
  if (mode === 'bike') W.pv = makeBike(S.veh.bike?.c || '#ff5fa8');
  else if (mode === 'scooter') W.pv = makeBike('#38d39f', 'scooter');
  else if (mode === 'car') W.pv = makeCar(S.veh.car?.c || '#e2655f');
  else if (mode === 'boat') W.pv = makeBoat();
  if (W.pv) addActor(W.pv);
  if ((prev === 'skate') !== (mode === 'skate')) { removeActor(p.o); p.o = playerModel(mode === 'skate'); addActor(p.o); }
  p.o.visible = mode !== 'car';
  if (!silent) sfx(mode === 'car' ? 'engine' : mode === 'walk' ? 'blip' : 'skate');
}
export function updatePlayer(dt, ax, run) {
  const p = W.player, m = W.map; if (!p) return;
  let sp = SPEED[p.mode] || 3; if (p.mode === 'walk' && run) sp = SPEED.run;
  const tile = m.g[gi(m, clamp(Math.floor(p.x), 0, m.w - 1), clamp(Math.floor(p.y), 0, m.h - 1))];
  if ((p.mode === 'bike' || p.mode === 'scooter' || p.mode === 'skate') && (tile === 'bike' || tile === 'bikex')) sp *= 1.18; // ciclovía
  if ((p.mode === 'bike' || p.mode === 'skate' || p.mode === 'scooter') && (tile === 'grass' || tile === 'sand' || tile === 'flower')) sp *= .55;
  if (p.mode === 'car' && S.veh.car && S.veh.car.fuel <= 0) { sp = 0; if (ax.m > .2 && W.t - (p.noFuelT || 0) > 3) { p.noFuelT = W.t; toast('¡Sin bencina! Busca un bidón o empuja hasta la bencinera.'); } }
  const acc = p.mode === 'walk' ? 14 : p.mode === 'car' ? 5 : 7, tx = ax.x * sp * ax.m, ty = ax.y * sp * ax.m;
  const k = 1 - Math.exp(-acc * dt); p.vx += (tx - p.vx) * k; p.vy += (ty - p.vy) * k;
  const ox = p.x, oy = p.y;
  const swimOK = p.mode === 'walk' && !!playerLook().swim; // con traje de baño se puede entrar al mar
  const inWater = tile === 'water' && p.mode === 'walk'; if (inWater) sp = 1.9;
  if (p.mode === 'walk' && !swimOK && W.map.beach && ax.m > .5 && W.t - (p.swimT || 0) > 4) { const fy = p.y + ax.y * .6, fx = p.x + ax.x * .6; if (m.g[gi(m, clamp(Math.floor(fx), 0, m.w - 1), clamp(Math.floor(fy), 0, m.h - 1))] === 'water') { p.swimT = W.t; toast('🩱 Ponte traje de baño en una caseta para nadar.'); } }
  const pr = p.mode === 'car' ? .42 : p.mode === 'boat' ? .4 : .26, pm = p.mode === 'car' && CAR_OK.has(m.g[gi(m, clamp(Math.floor(p.x), 0, m.w - 1), clamp(Math.floor(p.y), 0, m.h - 1))]) ? 'car' : p.mode === 'boat' ? 'boat' : swimOK ? 'swim' : null;
  let hit = moveBody(m, p, p.vx, p.vy, dt, pr, pm);
  if (separate(m, p, pr, bodies(), pm)) hit = true;
  const moved = dist(ox, oy, p.x, p.y); p.speed = moved / Math.max(dt, 1e-4);
  if (hit && p.speed < .3 && ax.m > .5 && W.t - (p.bumpT || 0) > .6) { p.bumpT = W.t; if (p.mode === 'car') sfx('bump'); }
  if (ax.m > .1) { const a = Math.atan2(p.vx, p.vy); let d = a - p.dir; d = Math.atan2(Math.sin(d), Math.cos(d)); p.dir += d * (1 - Math.exp(-(p.mode === 'car' ? 6 : 14) * dt)); }
  // consumo y cobros
  if (moved > 0) {
    S.stats[p.mode === 'scooter' ? 'scooter' : p.mode] = (S.stats[p.mode === 'scooter' ? 'scooter' : p.mode] || 0) + moved;
    if (p.mode === 'car' && S.veh.car) S.veh.car.fuel = Math.max(0, S.veh.car.fuel - moved * FUEL.perTile);
    if (p.mode === 'scooter' && S.veh.rent) S.veh.rent.dist += moved;
  }
  S.x = p.x; S.y = p.y; S.dir = p.dir;
  // malla
  const o = p.o; o.position.set(p.x, 0, p.y); o.rotation.y = p.dir;
  if (inWater) { o.position.y = (moved > .002 ? -.2 : -.55) + Math.sin(W.t * 3) * .04; ripples(p, moved > .002); } // nadando
  else if (W.rip) W.rip.forEach(r => { r.m.visible = false; });
  if (W.pv) { W.pv.position.set(p.x, 0, p.y); W.pv.rotation.y = p.dir; spinWheels(W.pv, moved * 4); if (p.mode !== 'car') { o.position.y = p.mode === 'bike' ? .3 : p.mode === 'boat' ? -.12 : .12; }
    if (p.mode === 'boat') { const b = Math.sin(W.t * 2.2) * .05; W.pv.position.y = b; o.position.y += b; W.pv.rotation.z = Math.sin(W.t * 1.7) * .05; } }
  if (W.ride) { // arriba de un juego del parque: el personaje va sentado en la cabina / carro / caballito
    const r = W.ride; r.obj.getWorldPosition(_rv); o.position.set(_rv.x, _rv.y + r.dy, _rv.z); const q = new THREE.Quaternion(); r.obj.getWorldQuaternion(q); o.quaternion.copy(q); if (r.flat) o.rotation.set(0, o.rotation.y, 0);
    animate(o, W.t, { speed: 0, mode: 'bike' }); return; }
  animate(o, W.t, { speed: p.speed, mode: inWater ? 'swim' : p.mode === 'walk' ? (run ? 'run' : 'walk') : p.mode, talk: W.talking === 'player' });
}
// ondas en el agua alrededor de quien nada (más seguidas y alargadas al avanzar)
const ripGeo = new THREE.RingGeometry(.7, 1, 32), ripMat = () => new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false });
function ripples(p, moving) {
  if (!W.rip) W.rip = Array.from({ length: 7 }, () => { const m = new THREE.Mesh(ripGeo, ripMat()); m.rotation.x = -Math.PI / 2; m.renderOrder = 3; return { m, a: 1, x: 0, y: 0 }; });
  W.ripT = (W.ripT || 0) - 1 / 60; if (W.ripT <= 0) { W.ripT = moving ? .22 : .7; const r = W.rip.find(q => q.a >= 1) || W.rip[0]; r.a = 0; r.x = p.x - Math.sin(p.dir) * (moving ? .35 : 0); r.y = p.y - Math.cos(p.dir) * (moving ? .35 : 0); r.dir = p.dir; r.mv = moving; }
  for (const r of W.rip) { if (!r.m.parent) addActor(r.m); if (r.a >= 1) { r.m.visible = false; continue; } r.a = Math.min(1, r.a + (r.mv ? .022 : .012)); const sc = .25 + r.a * (r.mv ? 1.1 : 1.4); r.m.visible = true; r.m.position.set(r.x, .03, r.y); r.m.scale.set(sc * (r.mv ? .7 : 1), sc, 1); r.m.rotation.z = r.dir || 0; r.m.material.opacity = (1 - r.a) * .55; }
}
const _rv = new THREE.Vector3();
// punto frente al jugador (para interactuar)
export function front(d = .9) { const p = W.player; return { x: p.x + Math.sin(p.dir) * d, y: p.y + Math.cos(p.dir) * d }; }

/* ---------- NPCs ---------- */
const lookOf = n => n.look ? LOOK[n.look] : null;
export function spawnNPCs() {
  for (const n of W.npcs) removeActor(n.o); W.npcs = [];
  for (const def of NPCS) {
    if (!npcActive(def)) continue; const s = schedFor(def); if (!s || s.map !== W.map.id) continue;
    const o = def.animal ? makeAnimal(def.animal, def.col) : makeHuman(lookOf(def)); addActor(o);
    const n = { def, id: def.id, o, x: s.x + .5, y: s.y + .5, hx: s.x + .5, hy: s.y + .5, wr: s.wr, dir: 0, tx: null, ty: null, wait: Math.random() * 3, speed: 0, phase: Math.random() * 6 };
    const m = W.map; if (m.indoor && Math.abs(n.x - m.ex - .5) < 1.7 && n.y > m.h - 3.2) { n.y = n.hy = m.h - 3.6; n.wr = Math.min(n.wr || 0, 1); }
    if (collide(m, n.x, n.y, .22)) { for (let rad = .5; rad < 5; rad += .5) { let ok = false; for (let a = 0; a < 12; a++) { const x = n.x + Math.cos(a * .5236) * rad, y = n.y + Math.sin(a * .5236) * rad; if (!collide(m, x, y, .22)) { n.x = n.hx = x; n.y = n.hy = y; ok = true; break; } } if (ok) break; } }
    o.position.set(n.x, 0, n.y); W.npcs.push(n);
  }
}
export function refreshNPCs() { // cambia de lugar según la hora
  const want = new Set(NPCS.filter(d => npcActive(d) && schedFor(d)?.map === W.map.id).map(d => d.id)), have = new Set(W.npcs.map(n => n.id));
  if ([...want].some(id => !have.has(id)) || [...have].some(id => !want.has(id))) spawnNPCs();
}
export function updateNPCs(dt) {
  const p = W.player; const others = n => [{ x: p.x, y: p.y, r: p.mode === 'car' ? .55 : .3 }, ...W.npcs.filter(o => o !== n && !o.follow).map(o => ({ x: o.x, y: o.y, r: o.def.animal ? .2 : .28 }))];
  for (const n of W.npcs) {
    if (W.talkNpc === n) { const a = Math.atan2(p.x - n.x, p.y - n.y); n.dir += Math.atan2(Math.sin(a - n.dir), Math.cos(a - n.dir)) * .2; n.speed = 0; }
    else if (n.follow) { const d = dist(n.x, n.y, p.x, p.y); if (d > 1.2) { const s = Math.min(SPEED.run * 1.1, d * 2); const vx = (p.x - n.x) / d * s, vy = (p.y - n.y) / d * s; const ox = n.x, oy = n.y; if (!overlaps(n.x + vx * dt, n.y + vy * dt, .2, others(n).slice(1))) moveBody(W.map, n, vx, vy, dt, .2); n.speed = dist(ox, oy, n.x, n.y) / dt; n.dir = Math.atan2(vx, vy); if (d > 8) { n.x = p.x - Math.sin(p.dir); n.y = p.y - Math.cos(p.dir); } } else n.speed = 0; }
    else if (n.wr > 0) {
      if (n.tx == null) { n.wait -= dt; if (n.wait <= 0) { n.tx = n.hx + (Math.random() * 2 - 1) * n.wr; n.ty = n.hy + (Math.random() * 2 - 1) * n.wr; } n.speed = 0; }
      else { const d = dist(n.x, n.y, n.tx, n.ty); if (d < .15) { n.tx = null; n.wait = 1.5 + Math.random() * 4; } else { const s = n.def.animal ? 1.4 : 1.2, vx = (n.tx - n.x) / d * s, vy = (n.ty - n.y) / d * s; const ox = n.x, oy = n.y;
        if (overlaps(n.x + vx * dt * 4, n.y + vy * dt * 4, n.def.animal ? .2 : .28, others(n))) { n.tx = null; n.wait = .8 + Math.random() * 1.5; }
        else if (moveBody(W.map, n, vx, vy, dt, .22) && dist(ox, oy, n.x, n.y) < .001) n.tx = null; n.speed = dist(ox, oy, n.x, n.y) / dt; n.dir = Math.atan2(vx, vy); } }
    } else n.speed = 0;
    n.o.position.set(n.x, 0, n.y); n.o.rotation.y = n.dir;
  }
}
export function pedNear(x, y, r = 1.1) { let best = null, bd = r; for (const a of W.traffic) { if (a.kind !== 'ped') continue; const q = lanePos(a), d = dist(x, y, q.x, q.y); if (d < bd) { bd = d; best = a; } } return best; }
export function npcNear(x, y, r = 1.3) { let best = null, bd = r; for (const n of W.npcs) { const d = dist(x, y, n.x, n.y); if (d < bd) { bd = d; best = n; } } return best; }

/* ---------- Tráfico ---------- */
const CAR_COLS = ['#e2655f', '#3fb6ff', '#ffc93c', '#ffffff', '#38d39f', '#7a4fd0', '#2c2c3c', '#ff8fc0', '#c9ccd2'];
const PEOPLE = Object.keys(LOOK).filter(k => !['vale', 'luna', 'matteo', 'victor', 'mama', 'papa'].includes(k));
export function spawnTraffic() {
  for (const a of W.traffic) { removeActor(a.o); if (a.rider) removeActor(a.rider); } W.traffic = [];
  const m = W.map; if (!m.outdoor || !m.lanes.length) return;
  const cars = m.lanes.filter(l => l.type === 'car'), bikes = m.lanes.filter(l => l.type === 'bike');
  const nCar = m.id === 'ba' ? 16 : 5, nBike = m.id === 'ba' ? 10 : 3, nPed = m.id === 'ba' ? 14 : 4;
  let id = 0;
  const len = l => l.axis === 'x' ? m.w : m.h;
  for (let i = 0; i < nCar; i++) { const l = cars[i % cars.length]; const kind = i % 7 === 3 ? 'van' : i === 5 ? 'bus' : 'car'; const o = makeCar(CAR_COLS[i % CAR_COLS.length], kind); addActor(o); W.traffic.push({ id: id++, kind: 'car', o, lane: l, s: hash(i, 3) * len(l), v: 0, max: kind === 'bus' ? 3.6 : 4.2 + hash(i, 5) * 1.6, len: o.userData.len, wait: 0 }); }
  for (let i = 0; i < nBike; i++) { const l = bikes[i % bikes.length]; const t = ['bike', 'scooter', 'skate', 'bike', 'delivery'][i % 5]; const look = crowdLook(i * 7 + 300); const rider = makeHuman(look, { skates: t === 'skate' }); addActor(rider); let o = rider; if (t !== 'skate') { o = makeBike(CAR_COLS[(i + 2) % CAR_COLS.length], t === 'scooter' ? 'scooter' : t === 'delivery' ? 'delivery' : 'bike'); addActor(o); } W.traffic.push({ id: id++, kind: t, o, rider, lane: l, s: hash(i, 7) * len(l), v: 0, max: t === 'skate' ? 2.6 : 3.2 + hash(i, 9), len: .8, wait: 0, ph: i }); }
  for (let i = 0; i < nPed; i++) { const l = sidewalk(m, i); if (!l) break; const lk = crowdLook(i * 7 + 1); const o = makeHuman(lk); addActor(o); W.traffic.push({ id: id++, kind: 'ped', look: lk, o, lane: l, s: hash(i, 11) * len(l), v: 0, max: 1 + hash(i, 13) * .5, len: .5, wait: 0, ph: i * 1.3 }); }
}
function sidewalk(m, i) { const cars = m.lanes.filter(l => l.type === 'car' && l.dir === 1); if (!cars.length) return null; const l = cars[i % cars.length]; const side = (i >> 1) % 2 ? 3 : -3; return { axis: l.axis, c: l.c + (l.axis === 'x' ? (side > 0 ? 2 : -3) : (side > 0 ? -3 : 2)), dir: i % 3 ? 1 : -1, type: 'ped' }; }
function lanePos(a) { const l = a.lane; return l.axis === 'x' ? { x: a.s, y: l.c } : { x: l.c, y: a.s }; }
export function updateTraffic(dt) {
  const m = W.map; if (!W.traffic.length) return; const p = W.player; const camx = E.camLook?.x || p.x, camz = E.camLook?.z || p.y;
  for (const a of W.traffic) {
    const l = a.lane, L = l.axis === 'x' ? m.w : m.h, dir = l.dir;
    // distancia al de adelante en el mismo carril
    let gap = 99;
    for (const b of W.traffic) { if (b === a || b.lane !== a.lane) continue; let d = (b.s - a.s) * dir; if (d < 0) d += L + 20; if (d < gap) gap = d - (a.len + b.len) / 2; }
    // el jugador tiene prioridad (cruces peatonales)
    const pos = lanePos(a); const ahead = { x: pos.x + (l.axis === 'x' ? dir : 0) * 1.2, y: pos.y + (l.axis === 'y' ? dir : 0) * 1.2 };
    const pd = dist(ahead.x, ahead.y, p.x, p.y);
    if (pd < (a.kind === 'car' ? 1.3 : a.kind === 'ped' ? .75 : .9)) { gap = 0; if (a.kind === 'car' && W.t - (a.honk || 0) > 4 && p.mode !== 'car' && a.v > .5) { a.honk = W.t; if (dist(pos.x, pos.y, p.x, p.y) < 6) sfx('honk'); } }
    // ceder en intersecciones (prioridad por id, con tiempo máximo)
    if (a.kind === 'car') {
      let block = false;
      for (const b of W.traffic) { if (b === a || b.kind !== 'car' || b.lane.axis === l.axis) continue; const bp = lanePos(b); const d = dist(ahead.x, ahead.y, bp.x, bp.y); if (d < 1.1 && b.id < a.id) { block = true; break; } }
      if (block) { a.wait += dt; if (a.wait < 2.5) gap = Math.min(gap, 0); } else a.wait = 0;
    }
    if (a.hold) gap = 0;
    const target = gap < .4 ? 0 : gap < 2 ? a.max * (gap - .4) / 1.6 : a.max;
    a.v += (target - a.v) * (1 - Math.exp(-(target < a.v ? 8 : 2) * dt));
    const prevS = a.s; a.s += a.v * dir * dt;
    // giros a la derecha en los cruces
    if (a.kind === 'car') {
      const dx = l.axis === 'x' ? dir : 0, dz = l.axis === 'y' ? dir : 0, rx = -dz, rz = dx;
      for (const pl of m.lanes) {
        if (pl.type !== 'car' || pl.axis === l.axis) continue;
        if ((prevS - pl.c) * (a.s - pl.c) > 0) continue;
        const px = pl.axis === 'x' ? pl.dir : 0, pz = pl.axis === 'y' ? pl.dir : 0;
        if (px === rx && pz === rz && hash(a.id, Math.floor(pl.c), Math.floor(W.t / 20)) < .3) { a.lane = pl; a.s = l.c; break; }
      }
    }
    // reaparecer por el otro extremo
    if (a.s > L + 6) a.s = -6; if (a.s < -6) a.s = L + 6;
    const q = lanePos(a), ang = a.lane.axis === 'x' ? (a.lane.dir > 0 ? Math.PI / 2 : -Math.PI / 2) : (a.lane.dir > 0 ? 0 : Math.PI);
    a.o.position.set(q.x, 0, q.y); let dr = (a.hold ? Math.atan2(p.x - q.x, p.y - q.y) : ang) - a.o.rotation.y; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); a.o.rotation.y += dr * Math.min(1, dt * 8);
    // animación escalonada por distancia
    const cd = Math.abs(q.x - camx) + Math.abs(q.y - camz); const vis = cd < 42; a.o.visible = vis; if (a.rider) a.rider.visible = vis;
    const every = cd < 14 ? 1 : cd < 26 ? 2 : 4;
    if (vis && (W.frame + a.id) % every === 0) {
      spinWheels(a.o, a.v * dt * every * 5);
      if (a.rider && a.rider !== a.o) { a.rider.position.set(q.x, a.kind === 'bike' || a.kind === 'delivery' ? .3 : .12, q.y); a.rider.rotation.y = a.o.rotation.y; animate(a.rider, W.t, { speed: a.v, mode: a.kind === 'delivery' ? 'bike' : a.kind }); }
      else if (a.kind === 'skate' || a.kind === 'ped') animate(a.o, W.t, { speed: a.v, mode: a.kind === 'skate' ? 'skate' : 'walk', phase: a.ph });
    }
    // empujón si un auto toca al jugador
    if (a.kind === 'car' && p.mode !== 'car' && dist(q.x, q.y, p.x, p.y) < .7) { const dx = p.x - q.x, dy = p.y - q.y, d = Math.hypot(dx, dy) || 1; moveBody(m, p, dx / d * 6, dy / d * 6, dt, .26); if (W.t - (p.hitT || 0) > 2) { p.hitT = W.t; sfx('bump'); toast('¡Cuidado con los autos! Cruza por el paso de cebra.'); } }
  }
  // NPCs de fondo con animación escalonada
  for (const n of W.npcs) { const cd = Math.abs(n.x - camx) + Math.abs(n.y - camz); const every = cd < 14 ? 1 : cd < 26 ? 2 : 4; if ((W.frame + n.phase * 10 | 0) % every === 0) animate(n.o, W.t, { speed: n.speed, phase: n.phase, talk: W.talking === n.id, wave: n.wave }); }
}

/* ---------- Latas para reciclar ---------- */
export function spawnCans() {
  for (const c of W.cans) removeActor(c.o); W.cans = [];
  if (W.map.id !== 'ba' || !S.flags.recycler) return;
  const m = W.map; const day = S.day;
  for (let i = 0; i < 40 && W.cans.length < 8; i++) { const x = Math.floor(hash(i, day, 5) * m.w), y = Math.floor(hash(i, day, 6) * m.h); const t = m.g[gi(m, x, y)]; if ((t === 'side' || t === 'stone' || t === 'path') && !m.o[gi(m, x, y)] && !(S.flags['can' + day + '_' + i])) { const o = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, .16, 8), new THREE.MeshStandardMaterial({ color: pick(['#e04848', '#3fb6ff', '#c9ccd2']), metalness: .8, roughness: .3 })); o.rotation.z = Math.PI / 2; o.position.set(x + .5, .06, y + .5); o.castShadow = true; addActor(o); W.cans.push({ o, x: x + .5, y: y + .5, key: 'can' + day + '_' + i }); } }
}

/* ---------- Marcadores (destinos de reparto, etc.) ---------- */
export function setMarker(x, y, col = '#ffd34d') {
  clearMarker(); const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.5, .06, 8, 24), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.5 })); ring.rotation.x = Math.PI / 2; ring.position.y = .05; g.add(ring);
  const ar = new THREE.Mesh(new THREE.ConeGeometry(.22, .4, 4), ring.material); ar.rotation.x = Math.PI; ar.position.y = 1.8; g.add(ar);
  g.position.set(x, 0, y); g.userData.tick = t => { ar.position.y = 1.7 + Math.sin(t * 4) * .15; ar.rotation.y = t * 2; ring.scale.setScalar(1 + Math.sin(t * 5) * .08); };
  addActor(g); W.marker = { g, x, y };
}
export function clearMarker() { if (W.marker) { removeActor(W.marker.g); W.marker = null; } }

export function nearObj(x, y, keys, r = 1.2) {
  const m = W.map; let best = null, bd = r;
  for (let j = Math.floor(y - 2); j <= y + 2; j++) for (let i = Math.floor(x - 2); i <= x + 2; i++) { if (i < 0 || j < 0 || i >= m.w || j >= m.h) continue; const o = m.o[gi(m, i, j)]; if (!o || (keys && !keys.includes(o))) continue; const d = dist(x, y, i + .5, j + .5); if (d < bd) { bd = d; best = { k: o, x: i, y: j }; } }
  return best;
}
export function nearFurn(x, y, r = 1.3) { const m = W.map; let best = null, bd = r; for (const f of m.objs) { const cx = clamp(x, f.x, f.x + f.w), cy = clamp(y, f.y, f.y + f.h); const d = dist(x, y, cx, cy); if (d < bd) { bd = d; best = f; } } return best; }
export const mapNow = () => MAPS[S.map];
export const inside = () => !!W.map?.indoor;
void hour; void has;
