// Personajes cartoon de bordes suaves con esqueleto (huesos jerárquicos) y vehículos.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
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
  const skin = mat(L.skin || '#f5c9a6', { r: .55 }), hairM = mat(L.hair || '#4a3020', { r: .5 }), shirtM = L.swim === 'trunks' ? skin : mat(L.shirt || '#58a0e0', { r: .8 }), pantsM = mat(L.pants || '#384068', { r: .85 });
  const shoeM = mat(L.shoes || '#f4f4f4', { r: .5 });
  const tall = L.tall || 1, wide = L.wide || 1; // estatura y contextura: cada personaje con su silueta
  const hips = bone(body, 0, .42 * tall, 0);
  // piernas (hueso cadera → rodilla)
  const legs = [];
  for (const s of [-1, 1]) {
    const lg = bone(hips, s * .075 * wide, 0, 0); lg.scale.y = tall;
    mesh(G.cap, L.swim ? skin : L.socks && L.skirt ? mat(L.socks) : (L.skirt ? skin : pantsM), .06, .12, .06, 0, -.17, 0, lg);
    if (L.skirt && L.socks) mesh(G.cap, mat(L.socks), .062, .06, .062, 0, -.28, 0, lg);
    const foot = L.sandals ? (mesh(G.sph, skin, .06, .04, .09, 0, -.37, .03, lg), mesh(G.box, shoeM, .11, .02, .19, 0, -.41, .03, lg), mesh(G.box, shoeM, .1, .02, .02, 0, -.38, .06, lg)) : mesh(G.sph, shoeM, .07, .05, .1, 0, -.38, .03, lg);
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
  if (L.stripe) mesh(G.cap, mat(L.stripe, { r: .8 }), .152, .03, .112, 0, .2, 0, torso);
  if (L.bag) { const bm = mat(L.bag, { r: .7 }); mesh(rbox(.26, .3, .12, .04), bm, 1, 1, 1, 0, .06, -.17, torso); for (const s2 of [-1, 1]) mesh(G.box, bm, .035, .3, .03, s2 * .08, .2, .1, torso); }
  if (L.moon) { mesh(G.torus, mat('#d4a640', { m: .8, r: .3 }), .07, .07, .012, 0, .3, .07, torso).rotation.x = -1.2; mesh(G.torus, mat(L.moon, { r: .3 }), .028, .028, .03, 0, .23, .118, torso); }
  if (L.scarf) { const sm = mat(L.scarf, { r: .95 }); mesh(G.torus, sm, .1, .1, .16, 0, .34, 0, torso).rotation.x = Math.PI / 2; mesh(G.box, sm, .06, .16, .03, .06, .24, .11, torso); }
  if (L.bow) mesh(G.sph, mat(L.bow), .05, .025, .02, 0, .33, .1, torso);
  for (const o of torso.children) if (o.isMesh) { o.scale.x *= wide; o.scale.z *= wide; o.position.z *= wide; }
  // brazos (hombro → codo)
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = bone(torso, s * .17 * wide, .3, 0);
    if (L.ruffle) mesh(G.sph, L.jacket ? mat(L.jacket) : shirtM, .075, .03, .07, s * .01, .03, 0, sh).rotation.z = -s * .4;
    mesh(G.cap, L.swim ? skin : L.arms ? mat(L.arms, { r: .9 }) : (L.jacket ? mat(L.jacket) : shirtM), .05, .1, .05, 0, -.08, 0, sh);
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
    mesh(G.box, L.brows ? mat(L.brows) : hairM, .064, L.thickBrows ? .02 : .012, .01, 0, L.thickBrows ? .078 : .075, .012, e).rotation.z = -s * (L.thickBrows ? .08 : .15);
    eyes.push(e);
  }
  for (const s of [-1, 1]) mesh(G.sph, mat('#ff9db0', { r: .9, t: 1, op: .55 }), .035, .02, .01, s * .11, -.06, .165, head);
  mesh(G.sph, mat(shade(L.skin || '#f5c9a6', -.08)), .018, .015, .015, 0, -.04, .19, head);
  const mouth = mesh(G.sph, mat('#9a2a40', { r: .5 }), .035, .012, .01, 0, -.1, .17, head);
  if (L.beard) { const bm = mat(L.beard, { r: .9 }); mesh(G.sph, bm, .18, .1, .155, 0, -.135, .035, head); for (const s of [-1, 1]) mesh(G.sph, bm, .05, .09, .09, s * .165, -.07, .02, head); mesh(G.box, bm, .09, .022, .02, 0, -.072, .178, head); // barba completa hasta las patillas
    if (L.beardGrey) mesh(G.sph, mat(L.beardGrey, { r: .9 }), .03, .05, .03, .01, -.21, .14, head); } // mechón canoso en la barbilla
  if (L.stache) mesh(G.cap, mat(L.stache), .016, .05, .016, 0, -.075, .185, head).rotation.z = Math.PI / 2;
  if (L.freckles) { const fm = mat(shade(L.skin || '#f5c9a6', -.28)); for (const s of [-1, 1]) for (const [a, b] of [[.08, -.04], [.105, -.05], [.09, -.065], [.12, -.035]]) mesh(G.sphLo, fm, .007, .007, .004, s * a, b, .183, head); }
  // pelo
  const st = L.style || 'short';
  const back = (sx, sy, sz, y, z) => mesh(G.sph, hairM, sx, sy, sz, 0, y, z, head);
  if (st === 'curly') { for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; mesh(G.sphLo, hairM, .09, .09, .09, Math.cos(a) * .16, .1 + Math.sin(i * 1.7) * .03, Math.sin(a) * .14 - .02, head); } mesh(G.half, hairM, .215, .19, .2, 0, .02, -.01, head); }
  else if (st === 'afro') { mesh(G.sphLo, hairM, .3, .27, .28, 0, .1, -.04, head); }
  else if (st === 'bald') { for (const s of [-1, 1]) mesh(G.sph, hairM, .05, .07, .1, s * .19, .03, -.06, head); mesh(G.sph, hairM, .17, .07, .06, 0, .01, -.16, head); }
  else if (st === 'buzz') { mesh(G.half, hairM, .207, .16, .197, 0, .05, -.005, head); }
  else if (st === 'mohawk') { mesh(G.half, mat(shade(L.hair || '#4a3020', -.3)), .205, .14, .195, 0, .05, 0, head); for (let i = 0; i < 5; i++) mesh(G.cone, hairM, .045, .14, .07, 0, .2 + Math.sin(i / 4 * Math.PI) * .03, .14 - i * .075, head).rotation.x = -.5 + i * .25; }
  else if (st === 'spiky') { mesh(G.half, hairM, .215, .17, .205, 0, .04, -.01, head); for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; const c = mesh(G.cone, hairM, .05, .13, .05, Math.cos(a) * .12, .2, Math.sin(a) * .11, head); c.rotation.set(Math.sin(a) * .6, 0, -Math.cos(a) * .6); } }
  else if (st === 'longmid') { // pelo largo y liso con raya al medio, sin flequillo, hasta el pecho
    mesh(G.half, hairM, .222, .19, .21, 0, .03, -.01, head);
    mesh(G.box, skin, .008, .01, .12, 0, .22, .06, head); // raya al medio
    for (const s of [-1, 1]) { mesh(G.sph, hairM, .06, .14, .13, s * .178, -.01, -.03, head); mesh(G.cap, hairM, .06, .26, .06, s * .16, -.26, .03, head); } // mechones largos adelante de los hombros
    mesh(G.cap, hairM, .2, .3, .09, 0, -.24, -.12, head); }
  else if (st === 'lowpony') { // peinado de Vale: pelo liso tirado hacia atrás, raya al medio y cola baja
    mesh(G.half, hairM, .217, .19, .205, 0, .03, -.01, head);
    mesh(G.box, skin, .008, .01, .12, 0, .215, .06, head); // raya al medio
    for (const s of [-1, 1]) mesh(G.sph, hairM, .05, .12, .12, s * .175, -.0, -.04, head);
    back(.17, .16, .1, -.04, -.13);
    const p = bone(head, 0, -.1, -.2); mesh(G.sph, mat(L.ribbon || '#2a1a14'), .04, .04, .04, 0, 0, .01, p); mesh(G.cap, hairM, .055, .2, .05, 0, -.17, -.02, p).rotation.x = .12; root.userData.pony = p; }
  else if (st === 'curtain') { // peinado de Víctor: melena hasta la mandíbula con flequillo cortina abierto al medio
    mesh(G.half, hairM, .225, .2, .215, 0, .03, -.01, head);
    back(.2, .19, .12, -.06, -.11);
    for (const s of [-1, 1]) { mesh(G.sph, hairM, .07, .16, .13, s * .175, -.05, -.01, head); const f = mesh(G.sph, hairM, .11, .06, .07, s * .085, .12, .14, head); f.rotation.z = s * .5; mesh(G.sph, hairM, .05, .1, .04, s * .155, .02, .14, head); } }
  else if (st === 'bob') { mesh(G.half, hairM, .222, .19, .212, 0, .03, -.01, head); mesh(G.cyl, hairM, .225, .2, .21, 0, -.04, -.02, head); mesh(G.box, hairM, .3, .06, .05, 0, .13, .15, head); }
  else if (st === 'pigtails') { mesh(G.half, hairM, .217, .18, .205, 0, .04, -.01, head); mesh(G.sph, hairM, .2, .09, .08, 0, .14, .1, head); for (const s of [-1, 1]) { const p = bone(head, s * .2, .1, -.06); mesh(G.sph, mat(L.ribbon || '#ff5fa8'), .04, .04, .04, 0, 0, 0, p); mesh(G.cap, hairM, .06, .12, .06, s * .04, -.1, 0, p).rotation.z = s * .35; } }
  else {
    mesh(G.half, hairM, .218, st === 'swoop' ? .2 : .17, .205, 0, .04, -.01, head);
    mesh(G.sph, hairM, .2, .1, .08, st === 'swoop' ? .03 : 0, .14, .1, head).rotation.z = st === 'swoop' ? -.3 : 0; // flequillo
    if (st === 'long' || st === 'braids') mesh(G.cap, hairM, .19, .14, .1, 0, -.12, -.1, head);
    if (st === 'long') { for (const s of [-1, 1]) mesh(G.cap, hairM, .06, .14, .06, s * .17, -.12, -.02, head); }
    if (st === 'braids') for (const s of [-1, 1]) { const br = bone(head, s * .16, -.08, -.05); for (let i = 0; i < 4; i++) mesh(G.sphLo, hairM, .05 - i * .004, .05, .05, 0, -i * .075, 0, br); mesh(G.sph, mat(L.ribbon || '#fff'), .035, .02, .035, 0, -.21, 0, br); }
    if (st === 'pony') { const p = bone(head, 0, .05, -.2); mesh(G.cap, hairM, .06, .14, .06, 0, -.12, -.03, p).rotation.x = .3; root.userData.pony = p; }
    if (st === 'bun') mesh(G.sph, hairM, .09, .09, .09, 0, .2, -.08, head);
  }
  if (L.band) mesh(G.torus, mat(L.band), .2, .2, .12, 0, .12, 0, head).rotation.x = Math.PI / 2 - .35;
  if (L.beanie) { mesh(G.half, mat(L.beanie, { r: .95 }), .228, .17, .218, 0, .08, 0, head); mesh(G.cyl, mat(shade(L.beanie, -.15), { r: .95 }), .228, .05, .218, 0, .09, 0, head); mesh(G.sphLo, mat('#ffffff', { r: 1 }), .05, .05, .05, 0, .27, 0, head); }
  if (L.phones) { const pm = mat(L.phones, { r: .3 }); mesh(G.torus, pm, .22, .22, .1, 0, .04, 0, head).rotation.y = Math.PI / 2; for (const s of [-1, 1]) mesh(G.cyl, pm, .06, .04, .06, s * .21, -.01, 0, head).rotation.z = Math.PI / 2; }
  if (L.cap) { mesh(G.half, mat(L.cap), .225, .13, .215, 0, .08, 0, head); mesh(G.cyl, mat(L.capBrim || L.cap), .14, .012, .1, 0, .11, .19, head).rotation.x = -.15; if (L.capPatch) mesh(G.sph, mat(L.capPatch), .03, .022, .008, 0, .13, .205, head); }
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
  if (mode !== 'swim') { r.body.rotation.x = 0; r.head.rotation.x = 0; }
  if (mode === 'swim') { // nado: crol al avanzar, flotar moviendo brazos y piernas al estar quieto
    r.hips.rotation.z = 0; r.hips.position.y = .42;
    if (sp > .2) {
      const f = 5.5; k = t * f + ph; r.body.rotation.x = 1.35; r.body.position.y = .12 + Math.sin(k * 2) * .015; r.torso.rotation.x = 0;
      r.arms[0].rotation.set(-k % (Math.PI * 2), 0, -.15); r.arms[1].rotation.set(-(k + Math.PI) % (Math.PI * 2), 0, .15); // brazadas alternadas
      const kick = Math.sin(t * 16 + ph) * .35; r.legs[0].rotation.set(kick, 0, 0); r.legs[1].rotation.set(-kick, 0, 0); // patada
      r.head.rotation.x = -1.05; r.torso.rotation.y = Math.sin(k) * .18; st.look = Math.max(0, Math.sin(k)) * .6; // gira la cabeza para respirar
    } else {
      const b = Math.sin(t * 2.6 + ph); r.body.rotation.x = .18; r.body.position.y = b * .03; r.torso.rotation.x = 0; r.torso.rotation.y = 0;
      r.arms[0].rotation.set(-.3, 0, -1.2 - b * .35); r.arms[1].rotation.set(-.3, 0, 1.2 + b * .35); // brazos abiertos remando
      r.legs[0].rotation.set(-.4 + Math.sin(t * 3 + ph) * .45, 0, 0); r.legs[1].rotation.set(-.4 - Math.sin(t * 3 + ph) * .45, 0, 0); r.head.rotation.x = -.15;
    }
  } else if (mode === 'skate' && sp > .1) { // patinaje: zancadas largas laterales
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
// caja redondeada centrada en su altura y con el ancho real (rbox apoya la base en y=0 y el bisel la ensancha)
const RBC = new Map(); const rboxC = (w, h, d, r) => { const k = [w, h, d, r].map(v => v.toFixed(3)).join(); if (!RBC.has(k)) { const g = rbox(Math.max(.02, w - 1.8 * r), h, Math.max(.02, d - 1.8 * r), r).clone(); g.translate(0, -h / 2, 0); g.userData.keep = true; RBC.set(k, g); } return RBC.get(k); };
// une las mallas hijas directas que comparten material (un vehículo pasa de ~40 a ~10 llamadas de dibujo)
function mergeChildren(g) {
  const by = new Map();
  for (const o of g.children) if (o.isMesh && !Array.isArray(o.material)) (by.get(o.material) || by.set(o.material, []).get(o.material)).push(o);
  for (const [m, list] of by) {
    if (list.length < 2) continue;
    const geos = list.map(o => { o.updateMatrix(); const q = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); q.applyMatrix4(o.matrix); for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k); return q; });
    if (!geos.every(q => q.attributes.uv && q.attributes.normal)) { geos.forEach(q => q.dispose()); continue; }
    const mg = mergeGeometries(geos, false); geos.forEach(q => q.dispose()); if (!mg) continue;
    const mm = new THREE.Mesh(mg, m); mm.castShadow = list.some(o => o.castShadow); mm.receiveShadow = true;
    for (const o of list) g.remove(o); g.add(mm);
  }
}
export function makeCar(col, kind = 'car') {
  const g = new THREE.Group();
  const body = mat(col, { r: .22, m: .35, env: 1.4 }), glass = mat('#16324a', { r: .04, m: .7, env: 2.2 }), tire = mat('#1b1b20', { r: .85 }), rim = mat('#d5d8de', { r: .25, m: .85 });
  const dark = mat('#2a2c33', { r: .6 }), chrome = mat('#e8eaee', { r: .15, m: .9 }), plate = mat('#f4f4f0'), white = mat('#ffffff', { r: .4 });
  const head = mat('#fffbe8', { e: '#fff3b0', ei: .25 }), tail = mat('#ff3a48', { e: '#ff2030', ei: .5 }), sig = mat('#ffae3a', { e: '#ff9a20', ei: .3 });
  const bus = kind === 'bus', van = kind === 'van';
  const L = bus ? 3.6 : van ? 1.85 : 1.7, W = bus ? 1.0 : van ? .84 : .8, R = bus ? .17 : .15; // largo, ancho, radio de rueda
  const wheels = [];
  const wheel = (x, z) => { const w = bone(g, x, R, z); const t = mesh(G.cyl, tire, R, .11, R, 0, 0, 0, w); t.rotation.z = Math.PI / 2; const rm = mesh(G.cyl, rim, R * .6, .115, R * .6, 0, 0, 0, w); rm.rotation.z = Math.PI / 2; const hb = mesh(G.cyl, dark, R * .22, .12, R * .22, 0, 0, 0, w); hb.rotation.z = Math.PI / 2; wheels.push(w); };
  if (bus) {
    mesh(rboxC(W, .95, L, .1), body, 1, 1, 1, 0, .66, 0, g);                        // carrocería
    mesh(G.box, white, W + .012, .12, L * .98, 0, .36, 0, g);                        // franja inferior
    mesh(rboxC(W + .02, .36, L * .9, .05), glass, 1, 1, 1, 0, .86, -.04, g);         // banda de ventanas
    for (let k = -3; k <= 3; k++) mesh(G.box, body, W + .03, .36, .05, 0, .86, k * L * .125, g); // parantes entre ventanas
    mesh(G.box, glass, W * .9, .55, .03, 0, .82, L / 2 + .005, g);                   // parabrisas
    mesh(G.box, mat('#1a1a2a', { e: '#ffd34d', ei: .8 }), W * .7, .12, .03, 0, 1.06, L / 2 + .01, g); // letrero de destino
    for (const z of [L * .3, -L * .08]) mesh(G.box, mat('#2a4a66', { r: .1, m: .5 }), .03, .7, .38, W / 2 + .01, .55, z, g); // puertas
    mesh(rboxC(W * .6, .14, L * .3, .05), mat('#d8dbe0', { r: .5, m: .3 }), 1, 1, 1, 0, 1.2, -.3, g); // aire acondicionado
    for (const s of [-1, 1]) { mesh(G.box, head, .16, .08, .03, s * W * .33, .4, L / 2 + .01, g).name = 'head'; mesh(G.box, tail, .1, .18, .03, s * W * .4, .5, -L / 2 - .01, g); }
    mesh(G.box, dark, W * 1.02, .12, .08, 0, .22, L / 2, g); mesh(G.box, dark, W * 1.02, .12, .08, 0, .22, -L / 2, g);
    for (const z of [L * .33, -L * .3]) for (const x of [-1, 1]) wheel(x * (W / 2 - .03), z);
  } else {
    const bodyH = van ? .5 : .3, bodyY = R + .02 + bodyH / 2;
    mesh(rboxC(W, bodyH, L, .09), body, 1, 1, 1, 0, bodyY, 0, g);                     // carrocería baja
    const top = bodyY + bodyH / 2;
    if (van) {
      mesh(rboxC(W * .96, .3, L * .7, .1), body, 1, 1, 1, 0, top + .14, -.2, g);
      mesh(rboxC(W * .98, .2, L * .55, .05), glass, 1, 1, 1, 0, top + .14, -.12, g);   // ventanas laterales
      const ws = mesh(G.box, glass, W * .86, .3, .03, 0, top + .1, L * .16, g); ws.rotation.x = -.5; // parabrisas
    } else {
      const cz = -.08, cl = L * .5;
      mesh(rboxC(W * .88, .24, cl * .96, .06), glass, 1, 1, 1, 0, top + .12, cz, g);     // vidrios (asoman por los lados)
      mesh(rboxC(W * .84, .06, cl * .78, .03), body, 1, 1, 1, 0, top + .255, cz - .02, g); // techo
      mesh(G.box, body, W * .89, .22, .05, 0, top + .12, cz, g);                         // pilar central
      for (const s of [-1, 1]) mesh(G.box, body, W * .89, .22, .04, 0, top + .12, cz + s * cl * .46, g); // pilares A y C
      const ws = mesh(G.box, glass, W * .8, .26, .02, 0, top + .1, cz + cl * .52, g); ws.rotation.x = -.85; // parabrisas inclinado
      const rw = mesh(G.box, glass, W * .8, .24, .02, 0, top + .1, cz - cl * .52, g); rw.rotation.x = .75;
    }
    // detalles: parachoques, parrilla, focos, patente, espejos, manillas y línea de puertas
    mesh(G.box, dark, W * 1.01, .09, .08, 0, R + .05, L / 2 - .01, g); mesh(G.box, dark, W * 1.01, .09, .08, 0, R + .05, -L / 2 + .01, g);
    mesh(G.box, dark, W * .42, .07, .02, 0, bodyY + .02, L / 2 + .005, g);
    mesh(G.box, plate, .2, .06, .02, 0, R + .06, L / 2 + .035, g); mesh(G.box, plate, .2, .06, .02, 0, R + .06, -L / 2 - .035, g);
    for (const s of [-1, 1]) {
      mesh(G.box, head, .16, .06, .02, s * W * .32, bodyY + .04, L / 2 + .005, g).name = 'head';
      mesh(G.box, tail, .16, .06, .02, s * W * .32, bodyY + .04, -L / 2 - .005, g);
      mesh(G.box, sig, .05, .04, .02, s * W * .45, bodyY + .04, L / 2 + .006, g);
      mesh(G.box, body, .1, .05, .06, s * (W / 2 + .04), top + .06, (van ? L * .12 : L * .14), g);    // espejo
      mesh(G.box, chrome, .015, .02, .08, s * (W / 2 + .003), bodyY + .06, L * .02, g);              // manilla
      mesh(G.box, dark, .01, bodyH * .7, .012, s * (W / 2 + .002), bodyY, -L * .08, g);               // línea de puerta
    }
    for (const [x, z] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) wheel(x * (W / 2 - .02), z * L * .31);
  }
  g.traverse(o => { if (o.isMesh && o.scale.x < .05 && o.scale.z < .05) o.castShadow = false; });
  mergeChildren(g); for (const w of wheels) mergeChildren(w);
  g.userData.wheels = wheels; g.userData.len = L; return g;
}
export function makeBoat() { // lancha a motor
  const g = new THREE.Group(); const hull = mat('#ffffff', { r: .3, m: .1, env: 1.2 }), stripe = mat('#3fb6ff', { r: .3 }), wood = mat('#b9773f', { r: .8 });
  const h = mesh(rbox(.9, .3, 1.7, .14), hull, 1, 1, 1, 0, .02, 0, g); void h;
  mesh(G.cone, hull, .45, .5, .3, 0, .16, .95, g).rotation.x = Math.PI / 2;
  mesh(G.box, stripe, .93, .07, 1.6, 0, .24, 0, g); mesh(G.box, wood, .7, .05, .3, 0, .3, -.15, g); mesh(G.box, wood, .7, .05, .25, 0, .3, .45, g);
  mesh(G.box, mat('#cfeaff', { r: .05, m: .4 }), .6, .25, .03, 0, .45, .55, g).rotation.x = -.4;
  mesh(rbox(.22, .35, .2, .05), mat('#2a2c33', { r: .4 }), 1, 1, 1, 0, .15, -.92, g); mesh(G.cyl, mat('#2a2c33'), .03, .3, .03, 0, -.05, -.95, g);
  g.userData.wheels = []; return g;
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
