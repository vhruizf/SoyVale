// Construye la escena 3D de un mapa: suelo, edificios de proporciones reales, vegetación instanciada, mobiliario e interiores.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { hash, shade } from '../core/util.js';
import { gi } from '../world/maps.js';
import { groundTexture, floorTexture, facadeTexture, labelTexture, stripeTexture, rustTexture, fabricTexture } from './tex.js';
import { mat, rbox, makeCar, makeBike } from './chars.js';

const FLOOR_H = 1.5;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
function M(x, y, z, sx = 1, sy = 1, sz = 1, ry = 0, rx = 0, rz = 0) { _e.set(rx, ry, rz); _q.setFromEuler(_e); return _m.compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz)).clone(); }
function inst(group, geo, material, mats, { cast = true, recv = true, colors } = {}) {
  if (!mats.length) return null; const im = new THREE.InstancedMesh(geo, material, mats.length);
  mats.forEach((m, i) => im.setMatrixAt(i, m)); if (colors) colors.forEach((c, i) => im.setColorAt(i, new THREE.Color(c)));
  im.castShadow = cast; im.receiveShadow = recv; im.instanceMatrix.needsUpdate = true; group.add(im); return im;
}
function box(group, w, h, d, m, x, y, z, ry = 0, cast = true) { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.rotation.y = ry; o.castShadow = cast; o.receiveShadow = true; group.add(o); return o; }
function rb(group, w, h, d, m, x, y, z, r = .05, ry = 0) { const o = new THREE.Mesh(rbox(w, h, d, r), m); o.position.set(x, y, z); o.rotation.y = ry; o.castShadow = true; o.receiveShadow = true; group.add(o); return o; }
function cyl(group, rt, rbm, h, m, x, y, z, seg = 12) { const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rbm, h, seg), m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; group.add(o); return o; }
function sph(group, r, m, x, y, z, sx = 1, sy = 1, sz = 1) { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; o.receiveShadow = true; group.add(o); return o; }
// geometría con "ruido" para follaje orgánico
function blobGeo(seed, detail = 1) { const g = new THREE.IcosahedronGeometry(1, detail); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + (hash(i, seed, 3) - .5) * .28; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } g.computeVertexNormals(); return g; }

export function buildWorld(m, env) {
  const group = new THREE.Group(); const lamps = [], anim = [], neon = [], glow = [];
  const W = new THREE.Group(); group.add(W);
  const lampMat = new THREE.MeshStandardMaterial({ color: '#fff6dc', emissive: '#ffd890', emissiveIntensity: 0, roughness: .3 });
  glow.push({ m: lampMat, day: 0, night: 2.2 });
  if (m.indoor) buildRoom(m, group, lamps, anim, neon, glow, env);
  else buildOutdoor(m, group, lamps, anim, neon, glow, lampMat, env);
  // optimización: dentro de cada edificio se fusionan las mallas que comparten material (menos llamadas de dibujo)
  // y se guarda su caja para poder volverlo transparente cuando tapa al jugador
  const blds = [];
  group.updateMatrixWorld(true);
  group.traverse(o => { if (o.userData.bld) blds.push(o); });
  for (const g of blds) { mergeStatic(g); g.userData.box = new THREE.Box3().setFromObject(g); }
  return {
    group, lamps, anim, neon, glow, blds, rides: group.userData.rides || {}, update(t, night, dt) {
      for (const a of anim) a(t, dt, night);
      for (const g of glow) g.m.emissiveIntensity = g.day + (g.night - g.day) * night;
    },
  };
}

function mergeStatic(G) {
  const buckets = new Map(), inv = new THREE.Matrix4().copy(G.matrixWorld).invert();
  G.traverse(o => { if (!o.isMesh || o.isInstancedMesh || Array.isArray(o.material) || o.userData.dyn) return; const k = o.material.uuid + (o.castShadow ? 'c' : '') + (o.receiveShadow ? 'r' : ''); (buckets.get(k) || buckets.set(k, []).get(k)).push(o); });
  for (const list of buckets.values()) {
    if (list.length < 2) continue;
    const geos = list.map(o => { let g = o.geometry.clone(); if (!g.index) { } g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); return g; });
    const allIdx = geos.every(g => g.index), noIdx = geos.every(g => !g.index); if (!allIdx && !noIdx) { geos.forEach(g => g.dispose()); continue; }
    if (!geos.every(g => g.attributes.uv && g.attributes.normal)) { geos.forEach(g => g.dispose()); continue; }
    const mg = mergeGeometries(geos, false); geos.forEach(g => g.dispose()); if (!mg) continue;
    const mesh = new THREE.Mesh(mg, list[0].material); mesh.castShadow = list[0].castShadow; mesh.receiveShadow = list[0].receiveShadow;
    for (const o of list) o.parent.remove(o); G.add(mesh);
  }
}

/* ======================= EXTERIOR ======================= */
function buildOutdoor(m, group, lamps, anim, neon, glow, lampMat, env) {
  // suelo con textura de alta resolución + plano extendido alrededor
  const R = env && env.r, maxT = R ? R.capabilities.maxTextureSize : 4096, K = Math.max(1, Math.min(5 / 3, maxT / (Math.max(m.w, m.h) * 24))); const gt = groundTexture(m, 24, K); if (R) gt.anisotropy = R.capabilities.getMaxAnisotropy();
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(m.w, m.h), new THREE.MeshStandardMaterial({ map: gt, roughness: .92 }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(m.w / 2, 0, m.h / 2); ground.receiveShadow = true; group.add(ground);
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(m.w + 160, m.h + 160), new THREE.MeshStandardMaterial({ color: m.beach ? '#f0d494' : '#6cc24e', roughness: 1 }));
  outer.rotation.x = -Math.PI / 2; outer.position.set(m.w / 2, -.04, m.h / 2); outer.receiveShadow = true; group.add(outer);
  buildSurroundings(m, group, lamps, anim, neon, glow, lampMat, env);
  // límite de la zona jugable: vallas rojiblancas en veredas y ciclovías donde las calles salen del mapa
  const bar = [], barM = new THREE.MeshStandardMaterial({ map: stripeTexture('#ff5f5f', '#ffffff'), roughness: .6 });
  const edge = (i, j, ax) => { const t = m.g[gi(m, i, j)]; if (t === 'side' || t === 'bike' || t === 'bikex' || t === 'cross') bar.push([i + .5, j + .5, ax]); };
  for (let i = 0; i < m.w; i++) { edge(i, 0, 'x'); edge(i, m.h - 1, 'x'); } for (let j = 1; j < m.h - 1; j++) { edge(0, j, 'z'); edge(m.w - 1, j, 'z'); }
  for (const [x, z, ax] of bar) { const zz = ax === 'x' ? (z < 1 ? .15 : m.h - .15) : z, xx = ax === 'z' ? (x < 1 ? .15 : m.w - .15) : x; const b1 = new THREE.Mesh(new THREE.BoxGeometry(ax === 'x' ? .95 : .08, .32, ax === 'x' ? .08 : .95), barM); b1.position.set(xx, .62, zz); b1.castShadow = true; group.add(b1); for (const o of [-.38, .38]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(.06, .6, .06), mat('#e8e8e8')); leg.position.set(xx + (ax === 'x' ? o : 0), .3, zz + (ax === 'z' ? o : 0)); group.add(leg); } }
  // agua brillante (refleja el cielo con el mapa de entorno)
  const water = [];
  for (let j = 0; j < m.h; j++) for (let i = 0; i < m.w; i++) if (m.g[gi(m, i, j)] === 'water') water.push(M(i + .5, -.06, j + .5, 1, 1, 1, 0, -Math.PI / 2));
  if (water.length) {
    const wm = new THREE.MeshStandardMaterial({ color: '#1f8fd0', roughness: .06, metalness: .15, envMapIntensity: 1.6, transparent: true, opacity: .9 });
    const wg = new THREE.PlaneGeometry(1, 1, 2, 2); const im = inst(group, wg, wm, water, { cast: false });
    wm.onBeforeCompile = sh => { sh.uniforms.uT = { value: 0 }; wm.userData.sh = sh; sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvec4 wp=instanceMatrix*vec4(position,1.);transformed.z+=sin(wp.x*1.7+uT*1.6)*.02+cos(wp.z*1.3+uT*1.2)*.02+sin((wp.x+wp.z)*.6+uT*.9)*.012;'); sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n'); };
    anim.push(t => { if (wm.userData.sh) wm.userData.sh.uniforms.uT.value = t; }); void im;
    // olas de espuma que llegan a la orilla y se retiran
    const shore = []; for (let j = 1; j < m.h; j++) for (let i = 0; i < m.w; i++) if (m.g[gi(m, i, j)] === 'water' && m.g[gi(m, i, j - 1)] !== 'water' && m.g[gi(m, i, j - 1)] !== 'plank') shore.push(M(i + .5, 0, j + .5, 1.02, .28, 1, 0, -Math.PI / 2));
    if (shore.length) for (let w = 0; w < 2; w++) {
      const fm = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false }); const fim = inst(group, new THREE.PlaneGeometry(1, 1), fm, shore, { cast: false }); fim.renderOrder = 2;
      anim.push(t => { const ph = (t * .22 + w * .5) % 1; fim.position.set(0, .03, .75 - ph * 1.15); fim.scale.set(1, 1, 1); fm.opacity = Math.sin(ph * Math.PI) * .55 * (ph < .7 ? 1 : (1 - ph) / .3); });
    }
    if (m.beach) { const sea = new THREE.Mesh(new THREE.PlaneGeometry(m.w + 160, 80), wm.clone()); sea.material.onBeforeCompile = () => { }; sea.rotation.x = -Math.PI / 2; sea.position.set(m.w / 2, -.07, m.h + 40); group.add(sea); }
  }
  // bordillos en relieve
  const curbs = [];
  for (let j = 0; j < m.h; j++) for (let i = 0; i < m.w; i++) {
    if (m.g[gi(m, i, j)] !== 'side') continue;
    const n = (x, y) => x < 0 || y < 0 || x >= m.w || y >= m.h ? null : m.g[gi(m, x, y)];
    if (n(i, j - 1) === 'bike') curbs.push(M(i + .5, .03, j + .04, 1, .06, .08)); if (n(i, j + 1) === 'bike') curbs.push(M(i + .5, .03, j + .96, 1, .06, .08));
    if (n(i - 1, j) === 'bike') curbs.push(M(i + .04, .03, j + .5, .08, .06, 1)); if (n(i + 1, j) === 'bike') curbs.push(M(i + .96, .03, j + .5, .08, .06, 1));
  }
  inst(group, new THREE.BoxGeometry(1, 1, 1), mat('#c9c5bd', { r: .9 }), curbs, { cast: false });
  for (const b of m.bld) buildBuilding(b, group, neon, glow, anim, env);
  buildProps(m, group, lamps, anim, glow, lampMat);
  const rides = {}; group.userData.rides = rides;
  for (const o of m.objs) buildBig(o, group, anim, glow, lamps, rides);
}

/* ---------- Alrededores: la ciudad continúa más allá de la zona jugable ---------- */
// Se genera un mapa virtual más grande (con un anillo de P casillas): las calles siguen hacia afuera con sus
// ciclovías y veredas, y el resto se llena con manzanas de edificios, casas, árboles y faroles. Se dibuja con el
// mismo pipeline que la ciudad (textura de suelo, edificios, props), pero sin colisiones ni NPCs.
const RING = 28;
function buildSurroundings(m, group, lamps, anim, neon, glow, lampMat, env) {
  const P = RING, W = m.w + P * 2, H = m.h + P * 2;
  const ext = { id: m.id + '_ext', w: W, h: H, g: Array(W * H).fill(m.beach ? 'sand' : 'grass'), o: Array(W * H).fill(null), bld: [] };
  const inner = (i, j, pad = 0) => i >= P - pad && j >= P - pad && i < P + m.w + pad && j < P + m.h + pad;
  const set = (i, j, t) => { if (i >= 0 && j >= 0 && i < W && j < H && !inner(i, j)) ext.g[j * W + i] = t; };
  const G = (i, j) => i < 0 || j < 0 || i >= W || j >= H ? 'x' : ext.g[j * W + i];
  const R = hashRand(m.w * 131 + m.h);
  // mar al sur en la playa
  if (m.beach) for (let j = P + m.h; j < H; j++) for (let i = 0; i < W; i++) set(i, j, 'water');
  // calles: deducidas de los carriles de autos (carril -1 está en y0 + 2.5)
  const sx = [], sy = [];
  for (const ln of m.lanes) if (ln.type === 'car' && ((ln.axis === 'x' && ln.dir === -1) || (ln.axis === 'y' && ln.dir === 1))) (ln.axis === 'x' ? sy : sx).push(Math.round(ln.c - 2.5));
  const prof = ['side', 'bike', 'road', 'road', 'bike', 'side'];
  for (const y0 of sy) for (let i = 0; i < W; i++) prof.forEach((t, k) => { const j = P + y0 + k; if (G(i, j) !== 'water') set(i, j, t); });
  for (const x0 of sx) for (let j = 0; j < H; j++) prof.forEach((t, k) => { const i = P + x0 + k; if (G(i, j) !== 'water') set(i, j, t); });
  // una avenida perimetral a 10 casillas del borde, para que las calles no terminen en el pasto
  if (!m.beach) {
    const y1 = P - 10, y2 = P + m.h + 4, x1 = P - 10, x2 = P + m.w + 4;
    for (let i = x1; i < x2 + 6; i++) for (const y0 of [y1, y2]) prof.forEach((t, k) => set(i, y0 + k, t));
    for (let j = y1; j < y2 + 6; j++) for (const x0 of [x1, x2]) prof.forEach((t, k) => set(x0 + k, j, t));
    // cruces: calzada en el centro y paso de cebra en los bordes
    const xs = [x1, x2, ...sx.map(x => P + x)], ys = [y1, y2, ...sy.map(y => P + y)];
    for (const x0 of xs) for (const y0 of ys) {
      if (inner(x0 + 2, y0 + 2)) continue;
      const ix = [x0 + 1, x0 + 2, x0 + 3, x0 + 4], iy = [y0 + 1, y0 + 2, y0 + 3, y0 + 4];
      const hasH = G(x0 - 1, y0 + 2) === 'road' || G(x0 + 6, y0 + 2) === 'road', hasV = G(x0 + 2, y0 - 1) === 'road' || G(x0 + 2, y0 + 6) === 'road';
      if (!(hasH && hasV)) continue;
      for (const y of iy) for (const x of ix) set(x, y, 'road');
      for (const x of ix) { if (G(x, y0 - 1) === 'bike') set(x, y0, 'cross'); if (G(x, y0 + 6) === 'bike') set(x, y0 + 5, 'cross'); }
      for (const y of iy) { if (G(x0 - 1, y) === 'bike') set(x0, y, 'cross'); if (G(x0 + 6, y) === 'bike') set(x0 + 5, y, 'cross'); }
    }
  }
  // manzanas: edificios y casas donde haya pasto libre (dejando la franja de árboles junto a la ciudad)
  const free = (x, y, w, h) => { for (let j = y - 1; j <= y + h; j++) for (let i = x - 1; i <= x + w; i++) { if (inner(i, j, 2) || G(i, j) !== (m.beach ? 'sand' : 'grass')) return false; } return true; };
  const WALLS = ['#f3e6d6', '#ffd9c2', '#d8ecf7', '#fbe7a1', '#e6dcf5', '#f7c9c9', '#cfe8d0', '#eadfce', '#c9d6e8'];
  const ROOFS = ['#e2655f', '#7a6cc4', '#4f9bd9', '#e8925a', '#5fae7a', '#a0626c', '#8a8f9c'];
  for (let tries = 0; tries < 900 && ext.bld.length < (m.beach ? 14 : 36); tries++) {
    const house = R() < .4, w = house ? 3 + Math.floor(R() * 2) : 4 + Math.floor(R() * 5), h = house ? 3 : 4 + Math.floor(R() * 3);
    const x = Math.floor(R() * (W - w)), y = Math.floor(R() * (H - h));
    if (!free(x, y, w, h) || (m.beach && y + h > P + 4)) continue;
    const dist = Math.max(P - x - w, x - P - m.w, P - y - h, y - P - m.h, 0);
    const b = { x, y, w, h, floors: house ? 1 + (R() < .3) : Math.min(8, 2 + Math.floor(R() * 3 + dist / 6)), wall: WALLS[Math.floor(R() * WALLS.length)], roof: ROOFS[Math.floor(R() * ROOFS.length)], kind: house ? 'house' : null, door: Math.floor(w / 2), awning: !house && R() < .35 ? ROOFS[Math.floor(R() * ROOFS.length)] : null };
    ext.bld.push(b);
    for (let j = y - 1; j <= y + h; j++) for (let i = x - 1; i <= x + w; i++) set(i, j, house ? 'path' : 'side');
  }
  // árboles, arbustos y flores en el pasto restante; faroles e hidrantes en las veredas
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    if (inner(i, j, 1)) continue; const t = G(i, j), k = j * W + i, r = R();
    if (t === 'grass') { if (r < .16) ext.o[k] = 'tree'; else if (r < .2) ext.o[k] = 'bush'; else if (r < .215) ext.o[k] = 'fbed'; }
    else if (t === 'sand' && r < .018 && G(i, j + 2) !== 'water') ext.o[k] = 'palm';
    else if (t === 'side') {
      const nearRoad = ['bike'].includes(G(i + 1, j)) || ['bike'].includes(G(i - 1, j)) || ['bike'].includes(G(i, j + 1)) || ['bike'].includes(G(i, j - 1));
      if (nearRoad && (i + j) % 7 === 0) ext.o[k] = 'lamp'; else if (nearRoad && (i * 3 + j) % 23 === 0) ext.o[k] = 'hydr'; else if (!nearRoad && r < .05) ext.o[k] = 'tree';
    }
  }
  // dibujar: suelo del anillo (debajo del suelo principal), edificios y props, desplazados -P
  const off = new THREE.Group(); off.position.set(-P, 0, -P); group.add(off);
  const gt = groundTexture(ext, 16, 1); const Rr = env && env.r; if (Rr) gt.anisotropy = Rr.capabilities.getMaxAnisotropy();
  const gm = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshStandardMaterial({ map: gt, roughness: .92 }));
  gm.rotation.x = -Math.PI / 2; gm.position.set(W / 2, -.012, H / 2); gm.receiveShadow = true; off.add(gm);
  for (const b of ext.bld) buildBuilding(b, off, neon, glow, anim, env);
  const extLamps = [];
  buildProps(ext, off, extLamps, anim, glow, lampMat);
  for (const l of extLamps) lamps.push({ x: l.x - P, y: l.y, z: l.z - P });
}
function hashRand(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

/* ---------- Edificios ---------- */
function buildBuilding(b, group, neon, glow, anim, env) {
  const G = new THREE.Group(); group.add(G); G.userData.bld = 1;
  const floors = b.floors || 2, H = floors * FLOOR_H, x0 = b.x, z0 = b.y, w = b.w, d = b.h - .15;
  const cx = x0 + w / 2, cz = z0 + d / 2;
  const glassy = b.kind === 'mall';
  const front = facadeTexture(b, floors, w), side = facadeTexture({ ...b, x: b.x + 7 }, floors, d);
  const wallM = (tex) => new THREE.MeshStandardMaterial({ map: tex, roughness: glassy ? .25 : .85, metalness: glassy ? .3 : 0, envMapIntensity: glassy ? 1.5 : .6 });
  const fm = wallM(front), sm = wallM(side), top = mat(shade(b.roof || '#888', -.1), { r: .9 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, H, d), [sm, sm, top, top, fm, fm]);
  body.position.set(cx, H / 2, cz); body.castShadow = true; body.receiveShadow = true; G.add(body);
  // zócalo y cornisa
  box(G, w + .08, .25, d + .08, mat(shade(b.wall || '#ccc', -.3), { r: .9 }), cx, .125, cz);
  box(G, w + .14, .14, d + .14, mat(shade(b.wall || '#ccc', .15)), cx, H + .07, cz);
  // techo según tipo
  const roofM = mat(b.roof || '#888', { r: .7 });
  if (b.kind === 'house') {
    const rg = new THREE.CylinderGeometry(0, Math.hypot(w, d) * .55, 1.2, 4, 1); rg.rotateY(Math.PI / 4); const r = new THREE.Mesh(rg, roofM); r.scale.set(w / Math.hypot(w, d) * 1.45, 1, d / Math.hypot(w, d) * 1.45); r.position.set(cx, H + .7, cz); r.castShadow = true; G.add(r);
    box(G, .35, .9, .35, mat('#b0544a'), cx + w * .25, H + 1, cz - d * .2); // chimenea
  } else if (b.kind === 'arena' || b.kind === 'terminal') {
    const rg = new THREE.CylinderGeometry(d / 2, d / 2, w + .1, 24, 1, false, 0, Math.PI); rg.rotateZ(Math.PI / 2); rg.rotateX(Math.PI / 2);
    const r = new THREE.Mesh(rg, mat(b.roof, { r: .35, m: .4 })); r.scale.y = .45; r.position.set(cx, H, cz); r.castShadow = true; G.add(r);
  } else {
    // parapeto + equipos de aire acondicionado (metal oxidado) + estanque de agua
    const pm = mat(shade(b.wall || '#ccc', -.1));
    box(G, w + .1, .35, .1, pm, cx, H + .25, z0 - .05 + .05); box(G, w + .1, .35, .1, pm, cx, H + .25, z0 + d); box(G, .1, .35, d, pm, x0, H + .25, cz); box(G, .1, .35, d, pm, x0 + w, H + .25, cz);
    const rust = new THREE.MeshStandardMaterial({ map: rustTexture(), roughness: .7, metalness: .6 });
    const n = Math.max(1, Math.floor(w * d / 18));
    for (let i = 0; i < n; i++) { const ax = x0 + .8 + hash(i, b.x, 1) * (w - 1.6), az = z0 + .8 + hash(i, b.y, 2) * (d - 1.6); box(G, .7, .5, .55, rust, ax, H + .32, az); cyl(G, .18, .18, .05, mat('#333'), ax, H + .6, az); }
    if (floors >= 3) { cyl(G, .45, .45, .9, rust, x0 + w - 1, H + .9, z0 + 1); for (const [a, c] of [[-.3, -.3], [.3, -.3], [-.3, .3], [.3, .3]]) cyl(G, .04, .04, .5, mat('#555'), x0 + w - 1 + a, H + .25, z0 + 1 + c, 6); }
    if (b.kind === 'mall') { // claraboya de vidrio
      const gm = new THREE.MeshStandardMaterial({ color: '#bfe6ff', roughness: .05, metalness: .5, envMapIntensity: 2, transparent: true, opacity: .75 });
      const sk = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, w * .5, 16, 1, false, 0, Math.PI), gm); sk.rotation.z = Math.PI / 2; sk.rotation.y = Math.PI / 2; sk.rotation.set(0, 0, Math.PI / 2); sk.position.set(cx, H, cz); sk.scale.set(1, 1, .6); G.add(sk);
    }
  }
  // puerta
  const dx = x0 + b.door + .5, dz = z0 + d;
  box(G, .9, 1.25, .12, mat('#3b3550', { r: .4 }), dx, .62, dz + .01, 0, false);
  const doorGlass = new THREE.MeshStandardMaterial({ color: '#9fd0f0', roughness: .05, metalness: .4, envMapIntensity: 2, emissive: '#ffcf80', emissiveIntensity: 0 });
  glow.push({ m: doorGlass, day: 0, night: .8 });
  box(G, .74, 1.1, .05, doorGlass, dx, .6, dz + .07, 0, false);
  box(G, 1.1, .1, .25, mat(shade(b.wall || '#ccc', -.35)), dx, 1.3, dz + .1);
  // toldo a rayas
  if (b.awning) { const st = stripeTexture(b.awning, '#ffffff'); st.repeat.set(w, 1); const am = new THREE.MeshStandardMaterial({ map: st, roughness: .9, side: THREE.DoubleSide }); const aw = new THREE.Mesh(new THREE.PlaneGeometry(w - .2, .9), am); aw.position.set(cx, 1.75, dz + .4); aw.rotation.x = -Math.PI / 3; aw.castShadow = true; G.add(aw); }
  // letrero (neón de noche)
  if (b.label) {
    const col = b.neon || b.roof || '#7a4fd0'; const tx = labelTexture(b.label, b.neon ? '#1d1630' : '#ffffff', b.neon ? b.neon : col, !!b.neon);
    const lm = new THREE.MeshStandardMaterial({ map: tx, emissiveMap: tx, emissive: '#ffffff', emissiveIntensity: b.neon ? .35 : .05, roughness: .4, transparent: true });
    const lw = Math.min(w - .4, Math.max(2.2, b.label.length * .32)); const ly = b.kind === 'tower' ? 2.2 : Math.min(H - .45, FLOOR_H * 1.55);
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(lw, lw / 4), lm); sg.position.set(cx, ly, dz + .09); G.add(sg);
    glow.push({ m: lm, day: b.neon ? .35 : .05, night: b.neon ? 2.6 : .9 });
    if (b.neon) neon.push({ x: cx, y: ly, z: dz + .6, c: b.neon });
  }
  void anim; void env;
}

/* ---------- Mobiliario urbano y vegetación (instancias) ---------- */
function buildProps(m, group, lamps, anim, glow, lampMat) {
  const L = {}; const add = (k, mx) => (L[k] = L[k] || []).push(mx);
  for (let j = 0; j < m.h; j++) for (let i = 0; i < m.w; i++) {
    const o = m.o[gi(m, i, j)]; if (!o) continue; const x = i + .5, z = j + .5, h = hash(i, j, 11);
    switch (o) {
      case 'tree': { const s = .85 + h * .5; add('trunk', M(x, .6 * s, z, .12 * s, 1.2 * s, .12 * s)); add('leaf', M(x, 1.55 * s, z, .75 * s, .65 * s, .75 * s, h * 6)); add('leaf2', M(x + .2 * s, 1.95 * s, z - .1, .5 * s, .45 * s, .5 * s, h * 3)); add('leaf', M(x - .25 * s, 1.75 * s, z + .15, .45 * s, .4 * s, .45 * s, h * 9)); add('leafC', s); break; }
      case 'palm': { const s = .9 + h * .4; for (let k = 0; k < 5; k++) add('palmt', M(x + Math.sin(k * .5) * .08 * k, .35 + k * .5 * s, z, .1 - k * .008, .55 * s, .1 - k * .008, 0, 0, .06 * k)); for (let k = 0; k < 7; k++) add('frond', M(x + .2, 2.6 * s, z, 1, 1, 1, k / 7 * Math.PI * 2, -.5)); break; }
      case 'bush': add('bush', M(x, .3, z, .45, .38, .45, h * 6)); break;
      case 'flowerbed': case 'fbed': add('bedbox', M(x, .12, z, .9, .24, .9)); add('bush', M(x, .32, z, .38, .2, .38)); for (let k = 0; k < 5; k++) add('flower', M(x + (hash(i, j, k) - .5) * .6, .48, z + (hash(i, j, k + 9) - .5) * .6, .06, .06, .06)); break;
      case 'lamp': add('pole', M(x, 1.25, z, .05, 2.5, .05)); add('lamphead', M(x, 2.5, z, .22, .12, .22)); lamps.push({ x, y: 2.4, z }); break;
      case 'bench': add('benchseat', M(x, .38, z, .95, .06, .32)); add('benchback', M(x, .62, z - .14, .95, .3, .05)); add('benchleg', M(x - .38, .18, z, .06, .36, .3)); add('benchleg', M(x + .38, .18, z, .06, .36, .3)); break;
      case 'fence': add('fence', M(x, .35, z, .08, .7, .08)); { const r = m.o[gi(m, i + 1, j)] === 'fence', dn = j + 1 < m.h && m.o[gi(m, i, j + 1)] === 'fence'; if (r) add('rail', M(x + .5, .45, z, 1, .06, .04)); if (dn) add('rail', M(x, .45, z + .5, .04, .06, 1)); } break;
      case 'rental': add('dock', M(x, .25, z, .9, .5, .3)); add('dockscr', M(x, .55, z + .16, .3, .2, .03)); for (let k = -1; k <= 1; k += 2) add('scooterg', M(x + k * .25, 0, z + .4, 1, 1, 1)); break;
      case 'pump': add('pumpb', M(x, .55, z, .45, 1.1, .35)); add('pumps', M(x, .8, z + .18, .3, .25, .02)); break;
      case 'plot': add('soil', M(x, .06, z, .9, .12, .9)); break;
      case 'mail': add('pole', M(x, .45, z, .04, .9, .04)); add('mailbox', M(x, .95, z, .3, .22, .4)); break;
      case 'hydr': add('hydr', M(x, .25, z, .12, .5, .12)); break;
      case 'stop': add('pole', M(x - .3, 1.1, z, .05, 2.2, .05)); add('pole', M(x + .3, 1.1, z, .05, 2.2, .05)); add('shelter', M(x, 2.2, z, 1, .06, .6)); add('glassp', M(x, 1.2, z - .28, .9, 1.4, .03)); add('benchseat', M(x, .4, z - .1, .8, .06, .3)); break;
      case 'trash': add('trash', M(x, .3, z, .2, .6, .2)); break;
      case 'sign': case 'board': add('pole', M(x - .3, .5, z, .05, 1, .05)); add('pole', M(x + .3, .5, z, .05, 1, .05)); add('signb', M(x, 1.05, z, .9, .6, .06)); break;
      case 'statue': add('ped', M(x, .4, z, .6, .8, .6)); add('statue', M(x, 1.25, z, .22, .55, .22)); add('statueh', M(x, 1.95, z, .18, .18, .18)); break;
      case 'umb': add('pole', M(x, .8, z, .03, 1.6, .03)); add('umbtop', M(x, 1.6, z, .9, .3, .9)); break;
      case 'rock': add('rock', M(x, .15, z, .5, .35, .45, h * 6)); break;
      case 'rockp': add('rock', M(x, .2, z, .62, .45, .55, h * 6)); add('rock', M(x + .3, .1, z + .25, .3, .22, .3, h * 9)); add('moss', M(x - .15, .42, z, .3, .08, .25)); break;
      case 'kioskb': add('kiosk', M(x, .6, z, .9, 1.2, .8)); add('kroofb', M(x, 1.3, z, 1.15, .15, 1.05)); add('cone', M(x, 1.62, z, .14, .3, .14)); add('scoop', M(x, 1.82, z, .16, .14, .16)); break;
      case 'cabana': add('cabw', M(x, .95, z, .85, 1.9, .85)); add('kroof', M(x, 1.95, z, 1, .12, 1)); add('cabd', M(x, .85, z + .43, .5, 1.5, .02)); break;
      case 'boat': add('boath', M(x, -.02, z, .85, .3, 1.6)); add('boats', M(x, .2, z, .88, .06, 1.5)); add('boatm', M(x, .12, z - .85, .2, .3, .18)); break;
      case 'castle': add('sandc', M(x, .2, z, .5, .4, .5)); add('sandc', M(x, .5, z, .3, .3, .3)); break;
      case 'kiosk': case 'tickets': case 'tickets2': add('kiosk', M(x, .6, z, .9, 1.2, .8)); add('kroof', M(x, 1.3, z, 1.1, .15, 1)); break;
      case 'ringtoss': add('kiosk', M(x, .5, z, .9, 1, .8)); add('kroof', M(x, 1.15, z, 1.1, .15, 1)); break;
    }
  }
  const leafM = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .85, vertexColors: false });
  const defs = {
    trunk: [new THREE.CylinderGeometry(.7, 1, 1, 8), mat('#8a5a3a', { r: .95 })], leaf: [blobGeo(1, 1), leafM], leaf2: [blobGeo(2, 1), leafM], bush: [blobGeo(3, 1), mat('#4fae45', { r: .9 })],
    palmt: [new THREE.CylinderGeometry(1, 1.1, 1, 8), mat('#a07850', { r: .95 })], frond: [frondGeo(), mat('#3fae55', { r: .8 })],
    bedbox: [new THREE.BoxGeometry(1, 1, 1), mat('#a8715a', { r: .9 })], flower: [new THREE.SphereGeometry(1, 6, 5), mat('#ff7ab8', { r: .6 })],
    pole: [new THREE.CylinderGeometry(1, 1, 1, 8), mat('#3d4250', { r: .4, m: .6 })], lamphead: [new THREE.SphereGeometry(1, 12, 8), lampMat],
    benchseat: [new THREE.BoxGeometry(1, 1, 1), mat('#b9773f', { r: .8 })], benchback: [new THREE.BoxGeometry(1, 1, 1), mat('#b9773f', { r: .8 })], benchleg: [new THREE.BoxGeometry(1, 1, 1), mat('#3d4250', { m: .6, r: .4 })],
    fence: [new THREE.BoxGeometry(1, 1, 1), mat('#ffffff', { r: .7 })], rail: [new THREE.BoxGeometry(1, 1, 1), mat('#ffffff', { r: .7 })],
    dock: [rbox(1, 1, 1, .1), mat('#38d39f', { r: .4 })], dockscr: [new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: '#103020', emissive: '#38d39f', emissiveIntensity: .8 })],
    pumpb: [rbox(1, 1, 1, .08), mat('#ff7a3d', { r: .4 })], pumps: [new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: '#102030', emissive: '#7fd3ff', emissiveIntensity: .7 })],
    soil: [new THREE.BoxGeometry(1, 1, 1), mat('#7a5034', { r: 1 })], mailbox: [rbox(1, 1, 1, .1), mat('#3fb6ff', { r: .4, m: .3 })], hydr: [new THREE.CylinderGeometry(1, 1.2, 1, 10), mat('#e04848', { r: .4 })],
    shelter: [new THREE.BoxGeometry(1, 1, 1), mat('#3d4250', { m: .6 })], glassp: [new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: '#cfeaff', roughness: .05, metalness: .3, transparent: true, opacity: .4, envMapIntensity: 2 })],
    trash: [new THREE.CylinderGeometry(1, .85, 1, 10), mat('#2fb37c', { r: .5 })], signb: [rbox(1, 1, 1, .05), mat('#ffffff', { r: .6 })],
    ped: [new THREE.BoxGeometry(1, 1, 1), mat('#d9d0c4', { r: .8 })], statue: [new THREE.CapsuleGeometry(1, 1.2, 4, 8), mat('#b8a070', { m: .8, r: .35 })], statueh: [new THREE.SphereGeometry(1, 12, 8), mat('#b8a070', { m: .8, r: .35 })],
    umbtop: [new THREE.ConeGeometry(1, 1, 10), mat('#ff7ab8', { r: .8 })], rock: [blobGeo(5, 0), mat('#8f8a86', { r: .9 })], sandc: [new THREE.CylinderGeometry(1, 1, 1, 8), mat('#e8c880', { r: 1 })],
    kiosk: [rbox(1, 1, 1, .06), mat('#ffffff', { r: .6 })], kroofb: [new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ map: stripeTexture('#3fb6ff', '#ffffff'), roughness: .8 })],
    cone: [new THREE.ConeGeometry(1, 1, 10), mat('#e0a050', { r: .8 })], scoop: [new THREE.SphereGeometry(1, 10, 8), mat('#ffb0cf', { r: .7 })], moss: [new THREE.SphereGeometry(1, 8, 6), mat('#4a7a3a', { r: 1 })],
    cabw: [new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ map: stripeTexture('#38d39f', '#ffffff'), roughness: .8 })], cabd: [new THREE.BoxGeometry(1, 1, 1), mat('#2a8a6a', { r: .6 })],
    boath: [rbox(1, 1, 1, .15), mat('#ffffff', { r: .3 })], boats: [new THREE.BoxGeometry(1, 1, 1), mat('#ff5fa8', { r: .4 })], boatm: [rbox(1, 1, 1, .05), mat('#2a2c33', { r: .4 })], kroof: [new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ map: stripeTexture('#ff5fa8', '#ffffff'), roughness: .8 })],
  };
  for (const k in L) {
    if (k === 'leafC' || k === 'scooterg') continue; const d = defs[k]; if (!d) continue;
    const colors = (k === 'leaf' || k === 'leaf2') ? L[k].map((_, i) => ['#5cbf4a', '#6fcf52', '#49a83f', '#86d65e', '#3f9e47'][Math.floor(hash(i, k.length, 3) * 5)]) : k === 'flower' ? L[k].map((_, i) => ['#ff7ab8', '#ffd34d', '#ffffff', '#b78cff', '#ff5f5f'][i % 5]) : null;
    const im = inst(group, d[0], d[1], L[k], { colors, cast: k !== 'soil' });
    if (k === 'leaf' || k === 'leaf2' || k === 'frond') swayInstances(im, anim);
  }
  // scooters de arriendo (mallas sueltas, pocas)
  for (const mx of L.scooterg || []) { const s = makeBike('#38d39f', 'scooter'); s.applyMatrix4(mx); s.rotation.y = 0; group.add(s); }
}
function frondGeo() { const g = new THREE.PlaneGeometry(.35, 1.6, 1, 6); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) + .8; p.setZ(i, -y * y * .25); p.setY(i, y); } g.rotateX(-Math.PI / 2); g.translate(0, 0, .8); g.computeVertexNormals(); const m = new THREE.Mesh(g); m.material.side = THREE.DoubleSide; return g; }
// balanceo de follaje en el vertex shader (barato)
function swayInstances(im, anim) {
  const m = im.material; if (m.userData.sway) return; m.userData.sway = 1; m.side = THREE.DoubleSide;
  m.onBeforeCompile = sh => { sh.uniforms.uT = { value: 0 }; m.userData.sh = sh; sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat ph=instanceMatrix[3].x*.7+instanceMatrix[3].z*.5;transformed.x+=sin(uT*1.6+ph)*.06*(position.y+1.);transformed.z+=cos(uT*1.3+ph)*.04*(position.y+1.);'); };
  anim.push(t => { if (m.userData.sh) m.userData.sh.uniforms.uT.value = t; });
}

/* ---------- Elementos gigantes animados ---------- */
function buildBig(o, group, anim, glow, lamps, rides = {}) {
  const G = new THREE.Group(); group.add(G); const cx = o.x + o.w / 2, cz = o.y + o.h / 2;
  if (o.k === 'fountain') {
    cyl(G, 1.4, 1.5, .5, mat('#e6dccd', { r: .7 }), cx, .25, cz, 24);
    const wm = new THREE.MeshStandardMaterial({ color: '#4fc3f7', roughness: .05, metalness: .2, envMapIntensity: 2, transparent: true, opacity: .85 });
    const w = cyl(G, 1.25, 1.25, .05, wm, cx, .48, cz, 24); w.castShadow = false;
    cyl(G, .3, .4, 1, mat('#e6dccd'), cx, .9, cz, 12); cyl(G, .7, .5, .15, mat('#e6dccd'), cx, 1.4, cz, 16);
    const jets = []; for (let k = 0; k < 8; k++) { const j = sph(G, .06, mat('#d8f4ff', { e: '#bfeaff', ei: .3, t: 1, op: .8 }), cx, 1.5, cz); j.castShadow = false; jets.push(j); }
    anim.push(t => jets.forEach((j, k) => { const ph = (t * .9 + k / 8) % 1, a = k / 8 * Math.PI * 2; j.position.set(cx + Math.cos(a) * ph * 1.1, 1.5 + ph * 1.4 - ph * ph * 1.9, cz + Math.sin(a) * ph * 1.1); }));
  } else if (o.k === 'ferris') {
    // noria gigante: proyecta una sombra enorme sobre el parque
    const R = 4.6, hub = new THREE.Group(); hub.position.set(cx, R + 1.2, cz); G.add(hub);
    const steel = mat('#f4f4f8', { m: .6, r: .3 });
    for (const s of [-1, 1]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(.1, .14, R + 1.6, 8), steel); leg.position.set(cx + s * 1.8, (R + 1.2) / 2, cz); leg.rotation.z = s * .35; leg.castShadow = true; G.add(leg); }
    for (const zz of [-.35, .35]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(R, .07, 8, 48), steel); ring.position.z = zz; ring.castShadow = true; hub.add(ring); }
    const bulbM = new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#ff7ad0', emissiveIntensity: .2 }); glow.push({ m: bulbM, day: .2, night: 3 });
    const cars = [];
    for (let k = 0; k < 12; k++) {
      const a = k / 12 * Math.PI * 2; const sp = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, R, 6), steel); sp.position.set(Math.cos(a) * R / 2, Math.sin(a) * R / 2, 0); sp.rotation.z = a - Math.PI / 2; sp.castShadow = true; hub.add(sp);
      const b = new THREE.Mesh(new THREE.SphereGeometry(.09, 8, 6), bulbM); b.position.set(Math.cos(a) * R, Math.sin(a) * R, .45); hub.add(b);
      const gon = new THREE.Group(); const cab = new THREE.Mesh(rbox(.8, .7, .8, .15), mat(['#ff5fa8', '#3fb6ff', '#ffc93c', '#38d39f'][k % 4], { r: .4, m: .2 })); cab.position.y = -.7; cab.castShadow = true; gon.add(cab);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(.55, .3, 8), mat('#ffffff')); roof.position.y = -.2; gon.add(roof); hub.add(gon); cars.push({ g: gon, a });
    }
    anim.push(t => { const r = t * .12; hub.rotation.z = r; for (const c of cars) { const a = c.a + r; c.g.position.set(Math.cos(a) * R, Math.sin(a) * R, 0); c.g.rotation.z = -r; } });
    lamps.push({ x: cx, y: R + 1.2, z: cz + .8, c: '#ff7ad0', big: 1 });
    rides.ferris = { obj: cars[0].g, dy: -1.05, rot: () => 0 }; // asiento: primera cabina
  } else if (o.k === 'coaster') {
    const pts = []; for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; pts.push(new THREE.Vector3(cx + Math.cos(a) * 2.8, 1.2 + (Math.sin(a * 2) + 1) * 1.3 + (k === 3 ? 1.2 : 0), cz + Math.sin(a) * 1.8)); }
    const curve = new THREE.CatmullRomCurve3(pts, true);
    const track = new THREE.Mesh(new THREE.TubeGeometry(curve, 160, .09, 6, true), mat('#ff3d6e', { m: .5, r: .35 })); track.castShadow = true; G.add(track);
    const rust = new THREE.MeshStandardMaterial({ map: rustTexture(), roughness: .6, metalness: .7 });
    for (let k = 0; k < 16; k++) { const p = curve.getPoint(k / 16); const c = new THREE.Mesh(new THREE.CylinderGeometry(.05, .07, p.y, 6), rust); c.position.set(p.x, p.y / 2, p.z); c.castShadow = true; G.add(c); }
    const train = []; for (let k = 0; k < 3; k++) { const c = new THREE.Mesh(rbox(.45, .3, .6, .1), mat(['#ffc93c', '#3fb6ff', '#38d39f'][k], { r: .3, m: .3 })); c.castShadow = true; G.add(c); train.push(c); }
    rides.coaster = { obj: train[0], dy: .05, rot: o3 => o3.rotation.y };
    anim.push(t => train.forEach((c, k) => { const u = (t * .08 + k * .02) % 1; const p = curve.getPointAt(u), q = curve.getPointAt((u + .005) % 1); c.position.copy(p).y += .2; c.lookAt(q.x, q.y + .2, q.z); }));
  } else if (o.k === 'carousel') {
    const base = new THREE.Group(); base.position.set(cx, 0, cz); G.add(base);
    cyl(G, 1.9, 2, .25, mat('#ffffff'), cx, .12, cz, 24);
    const top = new THREE.Mesh(new THREE.ConeGeometry(2.2, 1, 16), new THREE.MeshStandardMaterial({ map: stripeTexture('#ff5fa8', '#fff4c4'), roughness: .7 })); top.position.y = 2.6; top.castShadow = true; base.add(top);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.15, .15, 2.4, 10), mat('#ffd34d', { m: .8, r: .3 })); pole.position.y = 1.2; base.add(pole);
    const horses = []; for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; const hg = new THREE.Group(); const hb = new THREE.Mesh(new THREE.CapsuleGeometry(.14, .35, 4, 8), mat(['#ffffff', '#ffb0cf', '#bfe6ff'][k % 3], { r: .4 })); hb.rotation.z = Math.PI / 2; hb.castShadow = true; hg.add(hb); const hh = new THREE.Mesh(new THREE.SphereGeometry(.12, 10, 8), hb.material); hh.position.set(.25, .2, 0); hg.add(hh); const p = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, 2.2, 6), mat('#ffd34d', { m: .8, r: .3 })); p.position.y = .2; hg.add(p); hg.position.set(Math.cos(a) * 1.4, .9, Math.sin(a) * 1.4); hg.rotation.y = -a; base.add(hg); horses.push(hg); }
    const bulbM = new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#ffd34d', emissiveIntensity: .2 }); glow.push({ m: bulbM, day: .3, night: 3 });
    for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; const b = new THREE.Mesh(new THREE.SphereGeometry(.07, 6, 5), bulbM); b.position.set(Math.cos(a) * 2.1, 2.15, Math.sin(a) * 2.1); base.add(b); }
    rides.carousel = { obj: horses[0], dy: .05, rot: () => 0, roof: top };
    anim.push(t => { base.rotation.y = t * .5; horses.forEach((h, k) => h.position.y = .9 + Math.sin(t * 2 + k) * .15); });
    lamps.push({ x: cx, y: 2, z: cz, c: '#ffd34d', big: 1 });
  } else if (o.k === 'busv') {
    const b = makeCar('#3fb6ff', 'bus'); b.position.set(cx, 0, cz); b.rotation.y = Math.PI / 2; G.add(b);
  } else if (o.k === 'canopy') {
    // techo de la bencinera con luz por debajo
    const under = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#fff4d8', emissiveIntensity: .2, roughness: .5 }); glow.push({ m: under, day: .2, night: 1.6 });
    const roof = new THREE.Mesh(rbox(o.w, .35, o.h, .08), [mat('#ff7a3d'), under]); roof.position.set(o.x + o.w / 2, 2.6, o.y + o.h / 2); roof.castShadow = true; G.add(roof);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(o.w - .1, .12, o.h - .1), under); strip.position.set(o.x + o.w / 2, 2.55, o.y + o.h / 2); G.add(strip);
    for (const [a, c] of [[1.5, 1.5], [o.w - 1.5, 1.5], [1.5, o.h - 1.5], [o.w - 1.5, o.h - 1.5]]) cyl(G, .12, .12, 2.6, mat('#e8e8ec', { m: .6, r: .3 }), o.x + a, 1.3, o.y + c);
    const lb = labelTexture('BENCINERA SOL', '#ff7a3d', '#ffffff'); const lm = new THREE.MeshStandardMaterial({ map: lb, emissiveMap: lb, emissive: '#fff', emissiveIntensity: .2 }); glow.push({ m: lm, day: .2, night: 1.4 });
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(3.4, .85), lm); sg.position.set(o.x + o.w / 2, 2.6, o.y + o.h + .02); G.add(sg);
    lamps.push({ x: o.x + o.w / 2, y: 2.3, z: o.y + o.h / 2, c: '#fff4d8', big: 1 });
  }
}

/* ======================= INTERIORES ======================= */
function buildRoom(m, group, lamps, anim, neon, glow, env) {
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(m.w, m.h), new THREE.MeshStandardMaterial({ map: floorTexture(m.floor || { t: 'wood', a: '#d9a26a' }), roughness: m.floor?.t === 'rink' ? .18 : .55, metalness: 0, envMapIntensity: m.floor?.t === 'rink' ? 1.2 : .5 }));
  fl.material.map.repeat.set(m.w / 2, m.h / 2); fl.rotation.x = -Math.PI / 2; fl.position.set(m.w / 2, 0, m.h / 2); fl.receiveShadow = true; group.add(fl);
  const wallH = 2.6, wm = new THREE.MeshStandardMaterial({ color: m.wall || '#ffe3d6', roughness: .9 });
  box(group, m.w, wallH, .3, wm, m.w / 2, wallH / 2, .85, 0); // pared del fondo (fila 0 es pared)
  box(group, m.w, .2, .32, mat(shade(m.wall || '#ffe3d6', -.25)), m.w / 2, .1, 1.0, 0);
  box(group, .3, wallH * .45, m.h, wm, -.15, wallH * .225, m.h / 2); box(group, .3, wallH * .45, m.h, wm, m.w + .15, wallH * .225, m.h / 2);
  // alfombra de entrada
  const ex = m.ex; box(group, 1, .02, .8, mat('#a05060', { r: 1 }), ex + .5, .01, m.h - .5, 0, false);
  const back = 1.0; // z de la pared
  for (const f of m.furn) furniture(f, group, back, anim, glow, neon, m);
  // luces de techo
  const cols = m.light === 'neon' ? ['#ff5fa8', '#5ff0ff', '#b78cff'] : m.light === 'dim' ? ['#ffb070'] : ['#fff0d8'];
  if (m.lampsAt) for (const [lx, lz] of m.lampsAt) lamps.push({ x: lx, y: 2.4, z: lz, c: cols[0], indoor: 1 });
  else for (let i = 0; i < Math.max(1, Math.floor(m.w / 6)); i++) lamps.push({ x: (i + .5) * m.w / Math.max(1, Math.floor(m.w / 6)), y: 2.6, z: m.h * .5, c: cols[i % cols.length], indoor: 1 });
  void env;
}
function furniture(f, G, back, anim, glow, neon, m) {
  const x = f.x + f.w / 2, z = f.y + f.h / 2, w = f.w, d = f.h, e = f.e || {}; const wallZ = back + .16;
  switch (f.k) {
    case 'bed': rb(G, w * .9, .35, d * .95, mat('#ffffff'), x, 0, z, .06); rb(G, w * .92, .14, d * .7, new THREE.MeshStandardMaterial({ map: fabricTexture(e.c || '#ff8fc0'), roughness: .95 }), x, .33, z + d * .12, .07); rb(G, w * .7, .14, .3, mat('#ffffff', { r: .95 }), x, .36, z - d * .35, .07); box(G, w * .95, .7, .08, mat('#b9773f'), x, .35, f.y + .05); break;
    case 'sofa': rb(G, w, .4, .8, new THREE.MeshStandardMaterial({ map: fabricTexture(e.c || '#8878c8'), roughness: .95 }), x, 0, z, .12); rb(G, w, .5, .25, new THREE.MeshStandardMaterial({ map: fabricTexture(shade(e.c || '#8878c8', -.1)), roughness: .95 }), x, .3, z - .3, .1); break;
    case 'tv': box(G, w * .9, .55, .06, new THREE.MeshStandardMaterial({ color: '#111', emissive: '#4fa8ff', emissiveIntensity: .5, roughness: .1, metalness: .5 }), x, f.y <= 1 ? 1.1 : .72, f.y <= 1 ? wallZ : z - .05); box(G, w * .7, .4, .4, mat('#6b4a3a'), x, .2, z); break;
    case 'table': case 'tableR': if (f.k === 'tableR') { cyl(G, .4, .4, .05, mat('#ffffff', { r: .3 }), x, .72, z, 20); cyl(G, .05, .05, .7, mat('#888', { m: .8 }), x, .36, z); } else { rb(G, w * .95, .07, d * .9, mat('#c58a52'), x, .7, z, .02); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(G, .06, .7, .06, mat('#8a5a3a'), x + a * w * .4, .35, z + b * d * .35); } break;
    case 'chair': rb(G, .4, .06, .4, mat('#e8a048'), x, .42, z, .02); box(G, .4, .4, .05, mat('#e8a048'), x, .65, z - .18); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(G, .04, .42, .04, mat('#555'), x + a * .16, .21, z + b * .16); break;
    case 'fridge': rb(G, .8, 1.8, .7, mat('#f0f4f8', { r: .25, m: .3 }), x, 0, z, .06); break;
    case 'stove': rb(G, .8, .9, .7, mat('#e8e8ec', { r: .3, m: .4 }), x, 0, z, .04); for (const a of [-.2, .2]) cyl(G, .12, .12, .02, mat('#222'), x + a, .91, z); break;
    case 'kcounter': case 'counter': case 'cafebar': case 'register': rb(G, w, .95, d * .8, mat(f.k === 'cafebar' ? '#7a4f2a' : '#f2e6da', { r: .5 }), x, 0, z, .04); rb(G, w + .05, .06, d * .85, mat(f.k === 'cafebar' ? '#2a1a14' : '#ffffff', { r: .2 }), x, .95, z, .02);
      if (f.k === 'cafebar') { rb(G, .5, .55, .4, mat('#c9ccd2', { m: .9, r: .25 }), x + w * .35, 1, z, .05); for (let k = 0; k < 4; k++) cyl(G, .06, .05, .12, mat('#ffffff'), x - w * .3 + k * .25, 1.05, z); } break;
    case 'menuboard': { const tx = labelTexture('CAFÉ ★ JAM', '#2a1a14', '#ffd34d', true); const mm = new THREE.MeshStandardMaterial({ map: tx, emissiveMap: tx, emissive: '#fff', emissiveIntensity: .6 }); glow.push({ m: mm, day: .6, night: 1.2 }); const p = new THREE.Mesh(new THREE.PlaneGeometry(w * .9, w * .225), mm); p.position.set(x, 1.9, wallZ); G.add(p); break; }
    case 'coffee': rb(G, .7, 1, .6, mat('#3a3a40', { m: .7, r: .3 }), x, 0, z, .06); break;
    case 'plant': cyl(G, .22, .16, .4, mat('#d0814d'), x, .2, z); sph(G, .35, mat('#4fae45', { r: .9 }), x, .65, z, 1, 1.2, 1); break;
    case 'bookshelf': rb(G, .9, 1.9, .4, mat('#9a6a44'), x, 0, z - .2, .03); for (let k = 0; k < 4; k++) for (let q = 0; q < 5; q++) box(G, .13, .3, .25, mat(['#e05050', '#3fb6ff', '#ffc93c', '#38d39f', '#b78cff'][(k + q) % 5]), x - .3 + q * .15, .3 + k * .45, z - .2); break;
    case 'desk': case 'tdesk': case 'sdesk': rb(G, w * .9, .06, .6, mat('#c58a52'), x, .72, z, .02); box(G, .06, .72, .5, mat('#8a5a3a'), x - w * .4, .36, z); box(G, .06, .72, .5, mat('#8a5a3a'), x + w * .4, .36, z); break;
    case 'window': { const gm = new THREE.MeshStandardMaterial({ color: '#bfe6ff', emissive: '#bfe6ff', emissiveIntensity: .7, roughness: .05, metalness: .3 }); glow.push({ m: gm, day: .9, night: .05 }); box(G, w * .9, 1.1, .04, gm, x, 1.4, wallZ); box(G, w * .9 + .1, .08, .1, mat('#ffffff'), x, .85, wallZ + .04); box(G, .06, 1.1, .06, mat('#ffffff'), x, 1.4, wallZ + .02); break; }
    case 'mirror': box(G, .6, .9, .03, new THREE.MeshStandardMaterial({ color: '#dff2ff', roughness: 0, metalness: 1, envMapIntensity: 2 }), x, 1.4, wallZ); break;
    case 'clock': cyl(G, .22, .22, .05, mat('#ffffff'), x, 2, wallZ).rotation.x = Math.PI / 2; break;
    case 'poster': case 'banner': case 'skatewall': case 'neonsign': case 'blackboard': case 'screen': case 'depboard': case 'foam': case 'fridgewall': case 'toolwall': {
      const c = f.k === 'blackboard' ? '#2f4a3a' : f.k === 'screen' ? '#f4f4f4' : f.k === 'depboard' ? '#1d2030' : f.k === 'foam' ? '#4a3a6a' : f.k === 'fridgewall' ? '#e8f4ff' : e.c || '#ff5fa8';
      const em = f.k === 'neonsign' || f.k === 'screen' || f.k === 'depboard'; const pm = new THREE.MeshStandardMaterial({ color: c, emissive: em ? c : '#000', emissiveIntensity: em ? .6 : 0, roughness: .6 });
      if (f.k === 'neonsign') { const tx = labelTexture('♥ JAM & ROLLER ♥', null, '#ff5fa8', true); pm.map = tx; pm.emissiveMap = tx; pm.transparent = true; pm.color.set('#ffffff'); pm.emissive.set('#ffffff'); glow.push({ m: pm, day: 1.5, night: 2.5 }); neon.push({ x, y: 2, z: wallZ + .5, c: '#ff5fa8' }); }
      if (f.k === 'depboard') { const tx = labelTexture('COSTA DEL SOL  09:00 ✓', '#1d2030', '#ffd34d', true); pm.map = tx; pm.emissiveMap = tx; pm.color.set('#fff'); pm.emissive.set('#fff'); }
      const hh = f.k === 'fridgewall' ? 1.8 : f.k === 'blackboard' || f.k === 'screen' ? 1.4 : .9; const p = new THREE.Mesh(new THREE.PlaneGeometry(w * .9, hh), pm); p.position.set(x, f.k === 'fridgewall' ? .9 : 1.6, wallZ); G.add(p); break; }
    case 'rinkzone': { // pista con bordes acolchados
      const rm = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .12, metalness: 0, envMapIntensity: 1.5, transparent: true, opacity: .25 }); const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), rm); p.rotation.x = -Math.PI / 2; p.position.set(x, .005, z); p.receiveShadow = true; G.add(p);
      const pad = mat('#ff5fa8', { r: .6 }); box(G, w, .35, .12, pad, x, .17, f.y); box(G, w, .35, .12, pad, x, .17, f.y + d); box(G, .12, .35, d, pad, f.x, .17, z); box(G, .12, .35, d, pad, f.x + w, .17, z); break; }
    case 'stage': rb(G, w, .3, d * .9, mat('#3a2a5a'), x, 0, z, .04); break;
    case 'speaker': rb(G, .6, 1.2, .5, mat('#1d1a26', { r: .4 }), x, 0, z, .05); for (const y of [.35, .85]) cyl(G, .18, .18, .02, mat('#444', { m: .5 }), x, y, z + .26).rotation.x = Math.PI / 2; break;
    case 'disco': { const dm = new THREE.MeshStandardMaterial({ color: '#ffffff', metalness: 1, roughness: .1, envMapIntensity: 3 }); const s = sph(G, .35, dm, x, 2.3, z + 1.5); anim.push(t => s.rotation.y = t); break; }
    case 'bench': rb(G, w * .9, .08, .35, mat('#b9773f'), x, .4, z, .02); box(G, .06, .4, .3, mat('#555'), x - w * .4, .2, z); box(G, .06, .4, .3, mat('#555'), x + w * .4, .2, z); break;
    case 'seats': for (let k = 0; k < w; k++) { rb(G, .8, .45, .7, mat('#c03050', { r: .8 }), f.x + k + .5, 0, z, .1); rb(G, .8, .5, .15, mat('#c03050', { r: .8 }), f.x + k + .5, .4, z + .3, .06); } break;
    case 'icecase': rb(G, w, .9, .8, mat('#ffffff'), x, 0, z, .04); { const gm = new THREE.MeshStandardMaterial({ color: '#dff4ff', roughness: .05, metalness: .2, transparent: true, opacity: .45, envMapIntensity: 2 }); box(G, w - .1, .35, .7, gm, x, 1.08, z); for (let k = 0; k < w * 2; k++) sph(G, .12, mat(['#ff9ccc', '#fff0a0', '#a8e6c8', '#c89060', '#ffffff'][k % 5], { r: .8 }), f.x + .3 + k * .5, .98, z); } break;
    case 'rack': case 'racks2': for (let k = 0; k < w * 3; k++) box(G, .25, .7, .05, mat(['#ff5fa8', '#3fb6ff', '#ffc93c', '#b78cff'][k % 4], { r: .9 }), f.x + .2 + k * .3, 1, z); box(G, w, .04, .04, mat('#888', { m: .9 }), x, 1.4, z); break;
    case 'mannequin': cyl(G, .15, .2, .8, mat('#f0e6e0'), x, .9, z); sph(G, .14, mat('#f0e6e0'), x, 1.45, z); cyl(G, .2, .2, .05, mat('#888'), x, .03, z); break;
    case 'salon': rb(G, .7, .5, .7, mat('#ff8fc0', { r: .4 }), x, .2, z, .1); cyl(G, .06, .1, .4, mat('#888', { m: .9 }), x, .2, z); break;
    case 'sink': rb(G, .7, .9, .5, mat('#ffffff', { r: .2 }), x, 0, z, .05); break;
    case 'piano': rb(G, w, 1, .6, mat('#111', { r: .15, m: .2 }), x, 0, z, .04); box(G, w * .9, .04, .2, mat('#ffffff'), x, 1.01, z + .2); break;
    case 'drums': for (const [a, b, r] of [[-.4, 0, .25], [.3, -.1, .3], [0, .3, .2]]) cyl(G, r, r, .35, mat('#e04848', { r: .3, m: .3 }), x + a, .4, z + b, 16); break;
    case 'amp': case 'guitar': rb(G, .5, .6, .4, mat('#222'), x, 0, z, .04); break;
    case 'mic': cyl(G, .02, .02, 1.4, mat('#888', { m: .9 }), x, .7, z); sph(G, .06, mat('#333', { m: .8 }), x, 1.45, z); break;
    case 'mixer': rb(G, w, .9, .6, mat('#2a2a35'), x, 0, z, .04); box(G, w * .9, .05, .5, new THREE.MeshStandardMaterial({ color: '#111', emissive: '#5ff0ff', emissiveIntensity: .4 }), x, .93, z); break;
    case 'shelf': case 'foodshelf': rb(G, w, 1.5, .5, mat('#e8e0d0'), x, 0, z, .03); for (let k = 0; k < w * 4; k++) for (let q = 0; q < 3; q++) box(G, .18, .25, .25, mat(['#ff7a3d', '#ffd34d', '#3fb6ff', '#38d39f', '#ff5fa8'][(k + q) % 5]), f.x + .15 + k * .24, .3 + q * .45, z); break;
    case 'fruit': rb(G, w, .7, .6, mat('#b9773f'), x, 0, z, .03); for (let k = 0; k < 10; k++) sph(G, .09, mat(['#ff5050', '#ffd34d', '#7fd35a', '#ff9a3d'][k % 4]), f.x + .15 + (k % 5) * .35, .78, z - .1 + Math.floor(k / 5) * .2); break;
    case 'cage': rb(G, .8, .7, .6, mat('#e8f4f0', { t: 1, op: .7 }), x, .5, z, .03); box(G, .82, .5, .62, mat('#c9ccd2', { m: .8 }), x, .25, z); break;
    case 'cabinet': { rb(G, .8, 1.7, .7, mat(['#7a4fd0', '#ff5fa8', '#3fb6ff', '#38d39f'][(e.n || 0) % 4], { r: .4 }), x, 0, z, .05); const sm = new THREE.MeshStandardMaterial({ color: '#111', emissive: ['#ff5fa8', '#5ff0ff', '#ffd34d', '#38d39f'][(e.n || 0) % 4], emissiveIntensity: 1.2 }); box(G, .6, .45, .02, sm, x, 1.25, z + .41); glow.push({ m: sm, day: 1, night: 1.5 }); if (e.n !== undefined) { const nm = ['CULEBRITA', 'DEFENSORES', 'LADRILLOS', 'TENIS', 'BLOQUES', 'ESTRELLAS'][e.n % 6]; const lt = new THREE.Mesh(new THREE.PlaneGeometry(.7, .16), new THREE.MeshBasicMaterial({ map: labelTexture(nm, '#1a1030', '#5ff0ff', true) })); lt.position.set(x, 1.58, z + .42); G.add(lt); } break; }
    case 'claw': rb(G, .9, 1.9, .8, mat('#ffc93c'), x, 0, z, .05); box(G, .8, .8, .7, new THREE.MeshStandardMaterial({ color: '#dff4ff', transparent: true, opacity: .35, roughness: 0 }), x, 1.4, z); break;
    case 'popcorn': rb(G, .6, 1.2, .5, mat('#e04848'), x, 0, z, .05); break;
    case 'trophy': rb(G, w * .9, 1, .4, mat('#9a6a44'), x, 0, z - .1, .03); for (let k = 0; k < 3; k++) cyl(G, .1, .05, .3, mat('#ffd34d', { m: .9, r: .2 }), x - .5 + k * .5, 1.15, z - .1); break;
    case 'surfboard': { const s = new THREE.Mesh(new THREE.CapsuleGeometry(.15, 1.3, 4, 10), mat(e.c || '#60c0f0', { r: .3 })); s.scale.z = .25; s.position.set(x, 1.2, wallZ + .05); G.add(s); break; }
    case 'boards': for (let k = 0; k < 3; k++) { const s = new THREE.Mesh(new THREE.CapsuleGeometry(.15, 1.2, 4, 10), mat(['#ff5fa8', '#ffd34d', '#38d39f'][k], { r: .3 })); s.scale.z = .25; s.position.set(f.x + .5 + k * .9, .8, z); s.rotation.x = .2; s.castShadow = true; G.add(s); } break;
    case 'shopfront': { const sm = new THREE.MeshStandardMaterial({ color: '#cfeaff', roughness: .05, metalness: .4, envMapIntensity: 2, transparent: true, opacity: .6 }); box(G, w * .95, 2.2, .1, sm, x, 1.1, f.y + d - .1); box(G, w, .25, .4, mat(e.c || '#7a4fd0'), x, 2.35, f.y + d - .1); const tx = labelTexture(e.n || 'TIENDA', e.c || '#7a4fd0', '#fff'); const lm = new THREE.MeshStandardMaterial({ map: tx, emissiveMap: tx, emissive: '#fff', emissiveIntensity: .5 }); const p = new THREE.Mesh(new THREE.PlaneGeometry(w * .7, w * .175), lm); p.position.set(x, 2.35, f.y + d + .12); G.add(p); for (let k = 0; k < w; k++) rb(G, .5, .9, .4, mat(['#ff5fa8', '#3fb6ff', '#ffc93c', '#b78cff'][k % 4]), f.x + .5 + k, 0, f.y + .4, .05); break; }
    case 'fountainI': { cyl(G, w * .45, w * .5, .45, mat('#ffffff', { r: .4 }), x, .22, z, 24); const wm = new THREE.MeshStandardMaterial({ color: '#4fc3f7', roughness: .03, metalness: .2, envMapIntensity: 2 }); cyl(G, w * .42, w * .42, .04, wm, x, .44, z, 24).castShadow = false; cyl(G, .12, .12, 1.2, mat('#ffffff'), x, 1, z); break; }
    case 'foodcourt': rb(G, w, 1, .7, mat('#ffc93c'), x, 0, z, .05); box(G, w, .6, .05, new THREE.MeshStandardMaterial({ color: '#2a1a14', emissive: '#ffd34d', emissiveIntensity: .5 }), x, 2, f.y + .4); break;
    case 'escalator': rb(G, w, 1.2, d, mat('#c9ccd2', { m: .8, r: .25 }), x, 0, z, .05); break;
    case 'parcels': for (let k = 0; k < w * d * 3; k++) rb(G, .35, .3, .35, mat('#c9955a', { r: .9 }), f.x + .25 + (k % (w * 2)) * .45, (Math.floor(k / (w * 2)) % 3) * .31, f.y + .3 + Math.floor(k / (w * 6)) * .4, .02); break;
    case 'bikerack': for (let k = 0; k < w; k++) { const b = makeBike(['#ff5fa8', '#3fb6ff', '#ffc93c', '#38d39f'][k % 4]); b.position.set(f.x + .5 + k, 0, z); b.rotation.y = Math.PI / 2; G.add(b); } break;
    case 'pwall': { // tabique interior bajo (vista de maqueta: se ve al personaje por encima)
      const c = e.c || m.wall || '#ffe3d6', H = .95; box(G, w, H, d, mat(c, { r: .9 }), x, H / 2, z); box(G, w + .04, .06, d + .04, mat(shade(c, -.18)), x, H + .03, z); box(G, w + .02, .12, d + .02, mat(shade(c, -.28)), x, .06, z, 0, false); break; }
    case 'floorzone': { const t = floorTexture({ t: e.t || 'tile', a: e.a || '#e8eef2', b: e.b }); t.repeat.set(w / 2, d / 2); const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: t, roughness: e.t === 'tile' ? .3 : .6 })); p.rotation.x = -Math.PI / 2; p.position.set(x, .006, z); p.receiveShadow = true; G.add(p); break; }
    case 'closet': { const c = e.c || '#f2e6da'; rb(G, w * .92, 1.9, .6, mat(c, { r: .6 }), x, 0, z - .1, .04); for (const s2 of [-1, 1]) { box(G, w * .43, 1.7, .02, mat(shade(c, .05), { r: .5 }), x + s2 * w * .23, .98, z + .21); box(G, .03, .25, .04, mat('#c9a050', { m: .8, r: .3 }), x + s2 * .05, 1, z + .23); } break; }
    case 'toilet': rb(G, .42, .4, .5, mat('#ffffff', { r: .15 }), x, 0, z + .05, .12); rb(G, .44, .5, .18, mat('#ffffff', { r: .15 }), x, .3, z - .2, .05); cyl(G, .19, .19, .03, mat('#e8eef4', { r: .2 }), x, .42, z + .08, 18); break;
    case 'bathtub': rb(G, w * .95, .55, d * .85, mat('#ffffff', { r: .12 }), x, 0, z, .14); { const wt = new THREE.Mesh(new THREE.PlaneGeometry(w * .8, d * .6), new THREE.MeshStandardMaterial({ color: '#9fdcf5', roughness: .05, metalness: .1, transparent: true, opacity: .8 })); wt.rotation.x = -Math.PI / 2; wt.position.set(x, .5, z); G.add(wt); } cyl(G, .03, .03, .3, mat('#c9ccd2', { m: .9, r: .2 }), x - w * .4, .7, z - d * .3); break;
    case 'bsink': rb(G, .55, .8, .45, mat('#f4f4f4', { r: .3 }), x, 0, z, .05); cyl(G, .17, .13, .08, mat('#ffffff', { r: .1 }), x, .82, z); cyl(G, .02, .02, .18, mat('#c9ccd2', { m: .9, r: .2 }), x, .92, z - .16); box(G, .45, .55, .03, new THREE.MeshStandardMaterial({ color: '#cfe8f4', roughness: .02, metalness: .9 }), x, 1.45, z - .2); break;
    case 'nightstand': rb(G, .45, .5, .4, mat(e.c || '#c58a52'), x, 0, z, .04); cyl(G, .08, .12, .3, mat('#fff2d0', { e: '#ffd890', ei: .4 }), x, .65, z); break;
    case 'rug': { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: fabricTexture(e.c || '#e078a0'), roughness: 1 })); p.rotation.x = -Math.PI / 2; p.position.set(x, .012, z); p.receiveShadow = true; G.add(p); break; }
    case 'track': break;
    default: rb(G, w * .8, .8, d * .8, mat('#c9b3ff'), x, 0, z, .05);
  }
  void m;
}
