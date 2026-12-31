// Personajes cartoon de bordes suaves con esqueleto (huesos jerárquicos) y vehículos.
import * as THREE from 'three';
import { shade } from '../core/util.js';

const MATS = new Map();
export function mat(col, o = {}) {
  const k = col + JSON.stringify(o); let m = MATS.get(k);
  if (!m) { m = new THREE.MeshStandardMaterial({ color: col, roughness: o.r ?? .62, metalness: o.m ?? 0, emissive: o.e || '#000000', emissiveIntensity: o.ei ?? 1, transparent: !!o.t, opacity: o.op ?? 1, envMapIntensity: o.env ?? 1 }); MATS.set(k, m); }
  return m;
}
const G = {
  sph: new THREE.SphereGeometry(1, 20, 14), sphLo: new THREE.SphereGeometry(1, 10, 8),
  cap: new THREE.CapsuleGeometry(1, 1, 6, 12), cyl: new THREE.CylinderGeometry(1, 1, 1, 14), box: new THREE.BoxGeometry(1, 1, 1),
  half: new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), torus: new THREE.TorusGeometry(1, .28, 8, 18), cone: new THREE.ConeGeometry(1, 1, 12),
};
// caja de bordes redondeados (para vehículos y muebles)
const RB = new Map();
export function rbox(w, h, d, r = .08) {
  const k = [w, h, d, r].map(v => v.toFixed(2)).join(); if (RB.has(k)) return RB.get(k);
  const s = new THREE.Shape(), x = w / 2 - r, y = d / 2 - r;
  s.moveTo(-x, -d / 2); s.lineTo(x, -d / 2); s.quadraticCurveTo(w / 2, -d / 2, w / 2, -y); s.lineTo(w / 2, y); s.quadraticCurveTo(w / 2, d / 2, x, d / 2); s.lineTo(-x, d / 2); s.quadraticCurveTo(-w / 2, d / 2, -w / 2, y); s.lineTo(-w / 2, -y); s.quadraticCurveTo(-w / 2, -d / 2, -x, -d / 2);
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(.01, h - 2 * r), bevelEnabled: true, bevelThickness: r, bevelSize: r * .9, bevelSegments: 3, curveSegments: 4 });
  g.rotateX(-Math.PI / 2); g.translate(0, r, 0); g.computeVertexNormals(); RB.set(k, g); return g;
}
function mesh(g, m, sx = 1, sy = 1, sz = 1, x = 0, y = 0, z = 0, parent) { const o = new THREE.Mesh(g, m); o.scale.set(sx, sy, sz); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; if (parent) parent.add(o); return o; }
function bone(parent, x, y, z) { const b = new THREE.Object3D(); b.position.set(x, y, z); parent.add(b); return b; }

/* ---------- Personaje humano ---------- */
export function makeHuman(L, opts = {}) {
  const root = new THREE.Group(); const kid = L.kid ? .82 : 1; const S = (opts.scale || 1) * kid;
  const body = bone(root, 0, 0, 0); body.scale.setScalar(S);
  const skin = mat(L.skin || '#f5c9a6', { r: .55 }), hairM = mat(L.hair || '#4a3020', { r: .5 }), shirtM = mat(L.shirt || '#58a0e0', { r: .8 }), pantsM = mat(L.pants || '#384068', { r: .85 });
  const shoeM = mat(L.shoes || '#f4f4f4', { r: .5 });
  const hips = bone(body, 0, .42, 0);
  // piernas (hueso cadera → rodilla)
  const legs = [];
  for (const s of [-1, 1]) {
    const lg = bone(hips, s * .075, 0, 0);
    mesh(G.cap, L.socks && L.skirt ? mat(L.socks) : (L.skirt ? skin : pantsM), .06, .12, .06, 0, -.17, 0, lg);
    if (L.skirt && L.socks) mesh(G.cap, mat(L.socks), .062, .06, .062, 0, -.28, 0, lg);
    const foot = mesh(G.sph, shoeM, .07, .05, .1, 0, -.38, .03, lg);
    if (opts.skates) { mesh(G.box, mat('#ff5fa8'), .09, .03, .2, 0, -.42, .03, lg); for (const z of [-.06, .1]) mesh(G.cyl, mat('#ffffff'), .03, .03, .03, 0, -.45, z, lg).rotation.z = Math.PI / 2; }
    void foot; legs.push(lg);
  }
  // torso
  const torso = bone(hips, 0, .02, 0);
  if (L.skirt) mesh(G.cone, pantsM, .2, .2, .17, 0, .02, 0, torso);
  else mesh(G.cap, pantsM, .15, .06, .1, 0, .03, 0, torso);
  mesh(G.cap, shirtM, .15, .14, .11, 0, .2, 0, torso);
  if (L.jacket) { mesh(G.cap, mat(L.jacket, { r: .75 }), .165, .12, .12, 0, .22, -.005, torso); mesh(G.box, shirtM, .08, .2, .02, 0, .22, .115, torso); }
  if (L.print) { mesh(G.sph, mat('#ff5fa8'), .045, .04, .02, -.05, .22, .105, torso); mesh(G.sph, mat('#ff5fa8'), .045, .04, .02, .05, .22, .105, torso); }
  if (L.apron) mesh(G.box, mat(L.apron), .2, .25, .02, 0, .14, .11, torso);
  if (L.hood) mesh(G.torus, shirtM, .1, .1, .1, 0, .34, -.04, torso).rotation.x = Math.PI / 2.4;
  // brazos (hombro → codo)
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = bone(torso, s * .17, .3, 0);
    mesh(G.cap, L.arms ? mat(L.arms, { r: .9 }) : (L.jacket ? mat(L.jacket) : shirtM), .05, .1, .05, 0, -.08, 0, sh);
    const fore = bone(sh, 0, -.18, 0);
    mesh(G.cap, L.arms ? mat(L.arms, { r: .9 }) : skin, .042, .07, .042, 0, -.05, 0, fore);
    mesh(G.sph, skin, .045, .045, .045, 0, -.13, 0, fore);
    sh.rotation.z = s * .12; arms.push(sh);
  }
  // cabeza grande (estilo cartoon)
  const neck = bone(torso, 0, .38, 0); mesh(G.cyl, skin, .05, .06, .05, 0, .02, 0, neck);
  const head = bone(neck, 0, .2, 0);
  mesh(G.sph, skin, .2, .21, .19, 0, 0, 0, head);
  for (const s of [-1, 1]) mesh(G.sph, skin, .04, .055, .03, s * .19, -.01, 0, head);
  // cara: ojos grandes brillantes
  const eyes = [];
  for (const s of [-1, 1]) {
    const e = bone(head, s * .075, .0, .165);
    mesh(G.sph, mat('#ffffff', { r: .2 }), .048, .058, .025, 0, 0, 0, e);
    mesh(G.sph, mat(L.eye || '#5a3424', { r: .15 }), .034, .044, .02, 0, -.004, .012, e);
    mesh(G.sph, mat('#111111', { r: .1 }), .019, .025, .012, 0, -.004, .024, e);
    mesh(G.sph, mat('#ffffff', { e: '#ffffff', ei: .6 }), .011, .011, .008, -.012, .016, .032, e);
    mesh(G.box, hairM, .06, .012, .01, 0, .075, .012, e).rotation.z = -s * .15;
    eyes.push(e);
  }
  for (const s of [-1, 1]) mesh(G.sph, mat('#ff9db0', { r: .9, t: 1, op: .55 }), .035, .02, .01, s * .11, -.06, .165, head);
  mesh(G.sph, mat(shade(L.skin || '#f5c9a6', -.08)), .018, .015, .015, 0, -.04, .19, head);
  const mouth = mesh(G.sph, mat('#9a2a40', { r: .5 }), .035, .012, .01, 0, -.1, .17, head);
  if (L.beard) mesh(G.sph, mat(L.beard), .17, .12, .15, 0, -.08, .04, head);
  // pelo
  const st = L.style || 'short';
  if (st === 'curly') { for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; mesh(G.sphLo, hairM, .09, .09, .09, Math.cos(a) * .16, .1 + Math.sin(i * 1.7) * .03, Math.sin(a) * .14 - .02, head); } mesh(G.half, hairM, .215, .19, .2, 0, .02, -.01, head); }
  else {
    mesh(G.half, hairM, .218, st === 'swoop' ? .2 : .17, .205, 0, .04, -.01, head);
    mesh(G.sph, hairM, .2, .1, .08, st === 'swoop' ? .03 : 0, .14, .1, head).rotation.z = st === 'swoop' ? -.3 : 0; // flequillo
    if (st === 'long' || st === 'braids') mesh(G.cap, hairM, .19, .14, .1, 0, -.12, -.1, head);
    if (st === 'long') { for (const s of [-1, 1]) mesh(G.cap, hairM, .06, .14, .06, s * .17, -.12, -.02, head); }
    if (st === 'braids') for (const s of [-1, 1]) { const br = bone(head, s * .16, -.08, -.05); for (let i = 0; i < 4; i++) mesh(G.sphLo, hairM, .05 - i * .004, .05, .05, 0, -i * .075, 0, br); mesh(G.sph, mat(L.ribbon || '#fff'), .035, .02, .035, 0, -.21, 0, br); }
    if (st === 'pony') { const p = bone(head, 0, .05, -.2); mesh(G.cap, hairM, .06, .14, .06, 0, -.12, -.03, p).rotation.x = .3; root.userData.pony = p; }
    if (st === 'bun') mesh(G.sph, hairM, .09, .09, .09, 0, .2, -.08, head);
  }
  if (L.cap) { mesh(G.half, mat(L.cap), .225, .13, .215, 0, .08, 0, head); mesh(G.cyl, mat(L.cap), .14, .012, .1, 0, .09, .19, head); }
  if (L.glasses) for (const s of [-1, 1]) mesh(G.torus, mat('#3c3c5a', { r: .3 }), .055, .055, .03, s * .075, 0, .19, head);
  if (L.earrings) for (const s of [-1, 1]) mesh(G.sph, mat('#ffd34d', { m: .8, r: .25 }), .015, .015, .015, s * .2, -.07, 0, head);
  if (L.hero) mesh(G.sph, mat('#ffffff'), .02, .02, .02, -.1, .18, .12, head);
  root.userData.rig = { body, hips, torso, legs, arms, head, eyes, mouth, kid };
  root.userData.h = 1.25 * S;
  return root;
}

/* ---------- Animales ---------- */
export function makeAnimal(kind, col) {
  const root = new THREE.Group(); const tab = col === 'tabby', tux = col === 'tux';
  const c = tab ? '#a08462' : tux ? '#2c2832' : col || (kind === 'dog' ? '#c98a52' : '#f0a050'); const M = mat(c, { r: .9 }), W = mat('#f4f4f4', { r: .9 });
  const S = kind === 'dog' ? 1.15 : 1; const b = bone(root, 0, 0, 0); b.scale.setScalar(S);
  mesh(G.cap, M, .09, .16, .09, 0, .16, 0, b).rotation.x = Math.PI / 2;
  if (tux) mesh(G.sph, W, .07, .07, .06, 0, .15, .1, b);
  const head = bone(b, 0, .27, .17); mesh(G.sph, M, .11, .1, .1, 0, 0, 0, head);
  if (tux) mesh(G.sph, W, .06, .045, .04, 0, -.04, .07, head);
  if (kind === 'dog') { for (const s of [-1, 1]) mesh(G.sph, mat(shade(c, -.25)), .035, .07, .03, s * .1, -.02, 0, head); mesh(G.sph, M, .05, .045, .06, 0, -.03, .09, head); mesh(G.sph, mat('#222'), .02, .016, .016, 0, -.01, .15, head); }
  else for (const s of [-1, 1]) mesh(G.cone, M, .04, .07, .03, s * .06, .1, 0, head).rotation.z = -s * .25;
  for (const s of [-1, 1]) { mesh(G.sph, mat(tux ? '#f2d33c' : tab ? '#a6c03c' : '#3a2416', { r: .2 }), .022, .028, .015, s * .045, .015, .088, head); mesh(G.sph, mat('#ffffff', { e: '#fff', ei: .5 }), .007, .007, .006, s * .045 - .007, .025, .1, head); }
  const legs = []; for (const [x, z] of [[-.05, .1], [.05, .1], [-.05, -.1], [.05, -.1]]) { const l = bone(b, x, .1, z); mesh(G.cap, tux && z > 0 ? W : M, .025, .05, .025, 0, -.05, 0, l); legs.push(l); }
  const tail = bone(b, 0, .2, -.17); mesh(G.cap, M, .02, .12, .02, 0, .08, -.02, tail).rotation.x = -.5;
  if (tab) for (let i = 0; i < 3; i++) mesh(G.box, mat('#6b5236'), .14, .012, .02, 0, .24, -.06 + i * .07, b);
  root.userData.rig = { animal: 1, head, legs, tail, body: b }; root.userData.h = .45;
  return root;
}

/* ---------- Animación (con LOD por distancia) ---------- */
export function animate(o, t, st) {
  const r = o.userData.rig; if (!r) return;
  const sp = st.speed || 0, mode = st.mode || 'walk';
  if (r.animal) { const k = Math.sin(t * 12) * Math.min(1, sp * .6); r.legs.forEach((l, i) => l.rotation.x = (i % 3 === 0 ? 1 : -1) * k * .7); r.tail.rotation.z = Math.sin(t * 3) * .4; r.head.rotation.y = Math.sin(t * .7) * .3; r.body.position.y = sp > .1 ? Math.abs(Math.sin(t * 12)) * .02 : Math.sin(t * 2) * .005; return; }
  const ph = st.phase || 0; let k;
  if (mode === 'skate' && sp > .1) { // patinaje: zancadas largas laterales
    k = Math.sin(t * 5 + ph); r.legs[0].rotation.set(0, 0, -.1 - Math.max(0, k) * .35); r.legs[1].rotation.set(0, 0, .1 + Math.max(0, -k) * .35);
    r.hips.rotation.z = k * .06; r.torso.rotation.x = .25; r.arms[0].rotation.set(-k * .5, 0, -.5); r.arms[1].rotation.set(k * .5, 0, .5); r.body.position.y = 0; r.hips.position.y = .4 + Math.abs(k) * .015;
  } else if ((mode === 'bike' || mode === 'scooter' || mode === 'car' || mode === 'sit') ) {
    if (mode === 'bike') { k = t * (2 + sp * 2.5); r.legs[0].rotation.set(-.9 + Math.sin(k) * .5, 0, 0); r.legs[1].rotation.set(-.9 - Math.sin(k) * .5, 0, 0); r.arms.forEach(a => a.rotation.set(-1.1, 0, 0)); r.torso.rotation.x = .35; }
    else if (mode === 'scooter') { r.legs[0].rotation.set(0, 0, 0); r.legs[1].rotation.set(.15, 0, 0); r.arms.forEach(a => a.rotation.set(-1.2, 0, 0)); r.torso.rotation.x = .1; }
    else { r.legs.forEach(l => l.rotation.set(-1.4, 0, 0)); r.arms.forEach(a => a.rotation.set(-.9, 0, 0)); r.torso.rotation.x = 0; }
    r.hips.rotation.z = 0;
  } else if (sp > .1) {
    const f = mode === 'run' ? 13 : 9; k = Math.sin(t * f + ph); const amp = Math.min(1, sp / 3) * .7;
    r.legs[0].rotation.set(k * amp, 0, 0); r.legs[1].rotation.set(-k * amp, 0, 0); r.arms[0].rotation.set(-k * amp * .9, 0, -.1); r.arms[1].rotation.set(k * amp * .9, 0, .1);
    r.body.position.y = Math.abs(Math.cos(t * f + ph)) * .035; r.torso.rotation.x = .05; r.hips.rotation.z = 0; r.hips.position.y = .42;
  } else { // reposo: respiración
    const b = Math.sin(t * 2 + ph); r.legs.forEach(l => l.rotation.set(0, 0, 0)); r.arms[0].rotation.set(0, 0, -.12 - b * .02); r.arms[1].rotation.set(0, 0, .12 + b * .02);
    r.body.position.y = 0; r.torso.rotation.x = 0; r.torso.scale.y = 1 + b * .012; r.hips.rotation.z = 0; r.hips.position.y = .42;
  }
  if (st.wave) { r.arms[1].rotation.set(0, 0, 2.6 + Math.sin(t * 10) * .3); }
  // parpadeo y boca
  const bl = (Math.floor(t * 8 + ph * 10) % 34) === 0; r.eyes.forEach(e => e.scale.y = bl ? .1 : 1);
  r.mouth.scale.y = .012 * (st.talk ? 1 + Math.abs(Math.sin(t * 18)) * 2.5 : 1);
  r.head.rotation.y = st.look || 0;
}

/* ---------- Vehículos ---------- */
export function makeCar(col, kind = 'car') {
  const g = new THREE.Group(); const body = mat(col, { r: .25, m: .35, env: 1.4 }), glass = mat('#1d2a3a', { r: .05, m: .6, env: 2 }), tire = mat('#1a1a1e', { r: .9 }), rim = mat('#c9ccd2', { r: .3, m: .8 });
  const L = kind === 'bus' ? 3.4 : kind === 'van' ? 1.8 : 1.55, W = kind === 'bus' ? .95 : .78, H = kind === 'bus' ? .95 : .34;
  mesh(rbox(W, H, L, .1), body, 1, 1, 1, 0, .14, 0, g);
  if (kind === 'bus') { mesh(rbox(W * .98, .32, L * .96, .06), glass, 1, 1, 1, 0, .62, 0, g); mesh(G.box, mat('#ffffff'), W * 1.01, .08, L * .9, 0, .5, 0, g); }
  else { mesh(rbox(W * .86, .3, L * (kind === 'van' ? .7 : .55), .12), body, 1, 1, 1, 0, .44, kind === 'van' ? -.1 : -.05, g); mesh(rbox(W * .88, .22, L * (kind === 'van' ? .66 : .5), .1), glass, 1, 1, 1, 0, .49, kind === 'van' ? -.1 : -.05, g); }
  for (const s of [-1, 1]) { mesh(G.sph, mat('#fff8d0', { e: '#fff3b0', ei: 0 }), .06, .04, .03, s * W * .32, .3, L / 2, g).name = 'head'; mesh(G.sph, mat('#ff3040', { e: '#ff2030', ei: .3 }), .06, .035, .03, s * W * .34, .32, -L / 2, g); }
  const wheels = [];
  for (const [x, z] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) { const w = bone(g, x * W * .45, .14, z * L * .32); const t = mesh(G.cyl, tire, .14, .08, .14, 0, 0, 0, w); t.rotation.z = Math.PI / 2; const rm = mesh(G.cyl, rim, .07, .085, .07, 0, 0, 0, w); rm.rotation.z = Math.PI / 2; wheels.push(w); }
  g.userData.wheels = wheels; g.userData.len = L; return g;
}
export function makeBike(col = '#ff5fa8', kind = 'bike') {
  const g = new THREE.Group(); const fr = mat(col, { r: .3, m: .5 }), tire = mat('#1a1a1e', { r: .9 }), metal = mat('#c9ccd2', { r: .3, m: .9 });
  const wheels = [];
  if (kind === 'scooter') {
    for (const z of [-.28, .28]) { const w = bone(g, 0, .08, z); mesh(G.torus, tire, .08, .08, .1, 0, 0, 0, w).rotation.y = Math.PI / 2; wheels.push(w); }
    mesh(rbox(.14, .04, .55, .02), fr, 1, 1, 1, 0, .1, 0, g); mesh(G.cyl, metal, .015, .75, .015, 0, .45, .28, g).rotation.x = -.15; mesh(G.cyl, mat('#222'), .015, .3, .015, 0, .8, .33, g).rotation.z = Math.PI / 2;
    mesh(G.box, mat('#38d39f', { e: '#38d39f', ei: .6 }), .06, .03, .03, 0, .75, .34, g);
  } else {
    for (const z of [-.32, .32]) { const w = bone(g, 0, .22, z); mesh(G.torus, tire, .2, .2, .18, 0, 0, 0, w).rotation.y = Math.PI / 2; wheels.push(w); }
    const bar = (a, b) => { const v = new THREE.Vector3().subVectors(b, a); const o = mesh(G.cyl, fr, .018, v.length(), .018, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, g); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()); };
    const V = (y, z) => new THREE.Vector3(0, y, z);
    bar(V(.22, -.32), V(.25, 0)); bar(V(.25, 0), V(.5, -.08)); bar(V(.5, -.08), V(.22, -.32)); bar(V(.25, 0), V(.52, .25)); bar(V(.5, -.08), V(.52, .25)); bar(V(.52, .25), V(.22, .32));
    mesh(G.sph, mat('#222'), .06, .025, .1, 0, .58, -.1, g); mesh(G.cyl, metal, .012, .3, .012, 0, .66, .27, g).rotation.z = Math.PI / 2;
    if (kind === 'delivery') mesh(rbox(.3, .3, .3, .04), mat('#ff7a3d'), 1, 1, 1, 0, .72, -.35, g);
  }
  g.userData.wheels = wheels; return g;
}
export function spinWheels(o, d) { const w = o.userData.wheels; if (!w) return; for (const x of w) x.rotation.x += d; }
