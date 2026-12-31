/* Misión AMI — renderizador 3D (Three.js)
 *
 * Mejoras gráficas:
 *  - Procedural instancing: árboles, pasto con viento, casas, postes, crucetas, aisladores,
 *    transformadores, luminarias, conos de luz y autos usan InstancedMesh generados por código.
 *  - Directional light: sol con sombras que cambia de ángulo y color según la hora del día.
 *  - Rigged 3D mesh: Vale, Nico y los vecinos son SkinnedMesh con esqueleto y animación de caminar.
 *  - PBR textures: albedo / normal / roughness / emissive generados proceduralmente (suelo, fachadas,
 *    techos, postes) + pintura con clearcoat en la camioneta y entorno PMREM para reflejos.
 *  - Planar reflections: la pileta de la plaza es un Reflector (espejo plano en tiempo real).
 *  - Emissive bloom: baliza, focos, LED de medidores, luminarias, ventanas y anillo GPS brillan (UnrealBloom).
 *  - Volumetric lights: conos de luz volumétricos (shader aditivo con ruido) en luminarias, focos y baliza.
 *  - Color grading: pase final con lift/gamma/gain, contraste, saturación, balance de blancos,
 *    split-toning y viñeta que cambian del día al atardecer.
 *
 * El juego (docs/game.js) sigue siendo dueño de la lógica; este módulo solo dibuja.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';

const QUALITY = {
  alto:  { pr: 2,   shadows: 2048, bloom: true,  reflect: 512, vol: true,  grade: true,  grass: 6000, aniso: 8 },
  medio: { pr: 1.5, shadows: 1024, bloom: true,  reflect: 256, vol: true,  grade: true,  grass: 3000, aniso: 4 },
  bajo:  { pr: 1,   shadows: 0,    bloom: false, reflect: 0,   vol: false, grade: false, grass: 900,  aniso: 1 },
};

// ---------------------------------------------------------------- utilidades
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
function hash(x, y) { let h = x * 374761393 + y * 668265263; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return lerp(lerp(hash(xi, yi), hash(xi + 1, yi), u), lerp(hash(xi, yi + 1), hash(xi + 1, yi + 1), u), v);
}
function fbm(x, y, o = 4) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * vnoise(x * f, y * f); f *= 2; a *= 0.5; } return s; }
function rng(seed) { let a = seed | 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function makeCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function tex(canvas, { srgb = false, rx = 1, ry = 1, aniso = 4 } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = aniso;
  return t;
}
// Mapa de alturas -> mapa de normales (espacio tangente, convención OpenGL)
function normalCanvas(w, h, H, strength) {
  const c = makeCanvas(w, h), g = c.getContext('2d'), img = g.createImageData(w, h), d = img.data;
  const at = (x, y) => H[((y + h) % h) * w + ((x + w) % w)];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let nx = -(at(x + 1, y) - at(x - 1, y)) * strength, ny = (at(x, y + 1) - at(x, y - 1)) * strength, nz = 1;
    const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    const i = (y * w + x) * 4;
    d[i] = (nx * 0.5 + 0.5) * 255; d[i + 1] = (ny * 0.5 + 0.5) * 255; d[i + 2] = (nz * 0.5 + 0.5) * 255; d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0); return c;
}
function grayCanvas(w, h, F) {
  const c = makeCanvas(w, h), g = c.getContext('2d'), img = g.createImageData(w, h), d = img.data;
  for (let i = 0; i < w * h; i++) { const v = clamp(F[i], 0, 1) * 255; d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255; }
  g.putImageData(img, 0, 0); return c;
}

// ---------------------------------------------------------------- texturas PBR procedurales
function facadeTextures(big, aniso) {
  const w = 512, h = big ? 256 : 192;
  const A = makeCanvas(w, h), a = A.getContext('2d');
  const E = makeCanvas(w, h), e = E.getContext('2d');
  const H = new Float32Array(w * h), R = new Float32Array(w * h);
  a.fillStyle = '#f3f1ec'; a.fillRect(0, 0, w, h);
  e.fillStyle = '#000'; e.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const n = fbm(x / 9, y / 9, 3); H[y * w + x] = n * 0.35; R[y * w + x] = 0.85 + n * 0.1; }
  for (let i = 0; i < 1400; i++) { a.fillStyle = `rgba(0,0,0,${Math.random() * 0.05})`; a.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  a.fillStyle = '#c9c4b8'; a.fillRect(0, h - 16, w, 16); // zócalo
  const wins = [];
  if (big) {
    for (const wy of [40, 150]) for (let x = 20; x < w - 40; x += 120) wins.push([x, wy, 96, 62]);
    for (let x = 0; x < w; x += 128) { a.fillStyle = 'rgba(0,0,0,.08)'; a.fillRect(x, 0, 2, h); }
  } else {
    wins.push([40, 48, 80, 64], [w - 120, 48, 80, 64]);
  }
  const rect = (x0, y0, ww, hh, f) => { for (let y = y0; y < y0 + hh; y++) for (let x = x0; x < x0 + ww; x++) if (x >= 0 && y >= 0 && x < w && y < h) f(y * w + x); };
  for (const [x, y, ww, hh] of wins) {
    a.fillStyle = '#ffffff'; a.fillRect(x - 6, y - 6, ww + 12, hh + 12);
    const gr = a.createLinearGradient(x, y, x + ww, y + hh); gr.addColorStop(0, '#5d7f9c'); gr.addColorStop(1, '#2b3f55');
    a.fillStyle = gr; a.fillRect(x, y, ww, hh);
    a.fillStyle = 'rgba(255,255,255,.25)'; a.fillRect(x + 4, y + 4, ww * 0.35, 6);
    a.fillStyle = '#e8e8e8'; a.fillRect(x + ww / 2 - 2, y, 4, hh); a.fillRect(x, y + hh / 2 - 2, ww, 4);
    e.fillStyle = '#ffd9a0'; e.fillRect(x, y, ww, hh);
    e.fillStyle = '#000'; e.fillRect(x + ww / 2 - 2, y, 4, hh); e.fillRect(x, y + hh / 2 - 2, ww, 4);
    rect(x - 6, y - 6, ww + 12, hh + 12, i => { H[i] = 0.55; R[i] = 0.45; });
    rect(x, y, ww, hh, i => { H[i] = 0.0; R[i] = 0.08; });
  }
  const dx = w / 2 - 34, dy = h - (big ? 120 : 112);
  a.fillStyle = big ? '#55606b' : '#6b4630'; a.fillRect(dx, dy, 68, h - dy);
  a.fillStyle = 'rgba(255,255,255,.15)'; a.fillRect(dx + 6, dy + 8, 56, 2);
  rect(dx, dy, 68, h - dy, i => { H[i] = 0.1; R[i] = big ? 0.35 : 0.6; });
  return {
    map: tex(A, { srgb: true, aniso }), emissiveMap: tex(E, { srgb: true, aniso }),
    normalMap: tex(normalCanvas(w, h, H, 3), { aniso }), roughnessMap: tex(grayCanvas(w, h, R), { aniso }),
  };
}
function roofTileTextures(aniso) {
  const w = 256, h = 256, A = makeCanvas(w, h), a = A.getContext('2d'), H = new Float32Array(w * h), R = new Float32Array(w * h);
  const img = a.createImageData(w, h), d = img.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const row = Math.floor(y / 32), off = (row % 2) * 16, tx = ((x + off) % 32) / 32, ty = (y % 32) / 32;
    const hh = Math.sin(tx * Math.PI) * 0.6 + ty * 0.4 + fbm(x / 6, y / 6, 2) * 0.15;
    H[y * w + x] = hh; R[y * w + x] = 0.65 + fbm(x / 20, y / 20) * 0.25;
    const v = 200 + hh * 50 - (ty > 0.92 ? 60 : 0) + (hash(Math.floor((x + off) / 32), row) - 0.5) * 30;
    const i = (y * w + x) * 4; d[i] = d[i + 1] = d[i + 2] = clamp(v, 0, 255); d[i + 3] = 255;
  }
  a.putImageData(img, 0, 0);
  return { map: tex(A, { srgb: true, rx: 2, ry: 1, aniso }), normalMap: tex(normalCanvas(w, h, H, 4), { rx: 2, ry: 1, aniso }), roughnessMap: tex(grayCanvas(w, h, R), { rx: 2, ry: 1, aniso }) };
}
function concreteTextures(aniso, scale = 1) {
  const w = 128, h = 128, H = new Float32Array(w * h), R = new Float32Array(w * h), A = makeCanvas(w, h), a = A.getContext('2d');
  const img = a.createImageData(w, h), d = img.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const n = fbm(x / 5, y / 5, 4); H[y * w + x] = n; R[y * w + x] = 0.7 + n * 0.25;
    const v = 205 + (n - 0.5) * 60 + (hash(x, y) - 0.5) * 18; const i = (y * w + x) * 4; d[i] = d[i + 1] = d[i + 2] = clamp(v, 0, 255); d[i + 3] = 255;
  }
  a.putImageData(img, 0, 0);
  return { map: tex(A, { srgb: true, rx: scale, ry: scale, aniso }), normalMap: tex(normalCanvas(w, h, H, 2.5), { rx: scale, ry: scale, aniso }), roughnessMap: tex(grayCanvas(w, h, R), { rx: scale, ry: scale, aniso }) };
}
function groundPBR(o) {
  const { MW, MH, T, tAt, aniso } = o, P = 16, w = MW * P, h = MH * P;
  const H = new Float32Array(w * h), R = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const tx = Math.floor(x / P), ty = Math.floor(y / P), lx = x % P, ly = y % P, t = tAt(tx, ty), i = y * w + x;
    let hh = 0, r = 0.9;
    switch (t) {
      case T.ROAD: hh = hash(x, y) * 0.25 + fbm(x / 3, y / 3, 2) * 0.2; r = 0.88 + hash(y, x) * 0.08; break;
      case T.WALK: hh = (lx === 0 || ly === 0 || lx === P / 2) ? 0 : 0.5 + hash(x, y) * 0.08; r = 0.78; break;
      case T.DIRT: hh = fbm(x / 4, y / 4, 3) * 0.9; r = 0.97; break;
      case T.LOT: hh = hash(x, y) * 0.2; r = 0.82; break;
      case T.FIELD: hh = Math.abs(Math.sin(y / P * Math.PI * 4)) * 0.8 + hash(x, y) * 0.1; r = 0.96; break;
      case T.WATER: hh = 0; r = 0.04; break;
      default: hh = fbm(x / 2, y / 2, 3) * 0.7 + hash(x, y) * 0.25; r = 0.95;
    }
    H[i] = hh; R[i] = r;
  }
  return { normalMap: tex(normalCanvas(w, h, H, 1.6), { aniso }), roughnessMap: tex(grayCanvas(w, h, R), { aniso }) };
}

// ---------------------------------------------------------------- shaders
const VOL_VERT = /* glsl */`
  varying float vH; varying vec3 vN; varying vec3 vV; varying vec3 vW;
  void main() {
    vec4 p = vec4(position, 1.0);
    vec3 n = normal;
    #ifdef USE_INSTANCING
      p = instanceMatrix * p;
      n = mat3(instanceMatrix) * n;
    #endif
    vec4 w = modelMatrix * p;
    vW = w.xyz; vH = uv.y;
    vN = normalize(mat3(modelMatrix) * n);
    vV = cameraPosition - w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const VOL_FRAG = /* glsl */`
  uniform vec3 uColor; uniform float uIntensity; uniform float uTime;
  varying float vH; varying vec3 vN; varying vec3 vV; varying vec3 vW;
  void main() {
    float facing = abs(dot(normalize(vN), normalize(vV)));
    float a = pow(vH, 1.6) * pow(facing, 1.3);
    float dust = 0.72 + 0.28 * sin(vW.y * 7.0 + uTime * 1.7 + vW.x * 2.3 + vW.z * 1.9);
    a *= dust * uIntensity;
    gl_FragColor = vec4(uColor * a, a);
  }`;
const GRADE = {
  uniforms: {
    tDiffuse: { value: null }, uContrast: { value: 1.05 }, uSat: { value: 1.08 }, uVignette: { value: 0.35 },
    uLift: { value: new THREE.Vector3(0, 0, 0) }, uGamma: { value: new THREE.Vector3(1, 1, 1) }, uGain: { value: new THREE.Vector3(1, 1, 1) },
    uWB: { value: new THREE.Vector3(1, 1, 1) }, uShadowTint: { value: new THREE.Vector3(0.0, 0.03, 0.06) }, uHiTint: { value: new THREE.Vector3(0.05, 0.03, 0.0) },
  },
  vertexShader: /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform float uContrast, uSat, uVignette;
    uniform vec3 uLift, uGamma, uGain, uWB, uShadowTint, uHiTint;
    varying vec2 vUv;
    void main() {
      vec3 c = texture2D(tDiffuse, vUv).rgb * uWB;
      c = uGain * (c + uLift * (1.0 - c));
      c = pow(max(c, 0.0), 1.0 / uGamma);
      c = (c - 0.5) * uContrast + 0.5;
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, uSat);
      c += uShadowTint * (1.0 - l) + uHiTint * l;
      vec2 d = vUv - 0.5;
      c *= 1.0 - uVignette * dot(d, d) * 1.8;
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
    }`,
};

// ---------------------------------------------------------------- personaje con esqueleto (rigged)
function buildCharacter({ shirt, vest, helmet, pants = '#1f2a44', worker = true }) {
  const bones = {};
  const mk = (name, x, y, z, parent) => { const b = new THREE.Bone(); b.name = name; b.position.set(x, y, z); if (parent) parent.add(b); bones[name] = b; return b; };
  const hips = mk('hips', 0, 0.42, 0);
  const spine = mk('spine', 0, 0.12, 0, hips);
  mk('head', 0, 0.26, 0, spine);
  mk('legL', -0.07, -0.02, 0, hips); mk('legR', 0.07, -0.02, 0, hips);
  mk('armL', -0.16, 0.2, 0, spine); mk('armR', 0.16, 0.2, 0, spine);
  const list = [hips, spine, bones.head, bones.legL, bones.legR, bones.armL, bones.armR];
  const idx = n => list.indexOf(bones[n]);
  const parts = [];
  const part = (sx, sy, sz, x, y, z, color, bone, mat = 0) => parts.push({ sx, sy, sz, x, y, z, color: new THREE.Color(color), bone: idx(bone), mat });
  // piernas y botas
  for (const s of [-1, 1]) {
    const b = s < 0 ? 'legL' : 'legR';
    part(0.095, 0.38, 0.11, 0.07 * s, 0.21, 0, pants, b);
    part(0.105, 0.06, 0.15, 0.07 * s, 0.03, 0.02, '#1b1b1b', b);
  }
  // torso
  part(0.26, 0.3, 0.16, 0, 0.58, 0, shirt, 'spine');
  if (worker) {
    part(0.272, 0.25, 0.172, 0, 0.6, 0, vest, 'spine');
    part(0.276, 0.03, 0.176, 0, 0.56, 0, '#d8dde3', 'spine', 1);
    part(0.03, 0.25, 0.176, -0.06, 0.6, 0, '#d8dde3', 'spine', 1);
    part(0.03, 0.25, 0.176, 0.06, 0.6, 0, '#d8dde3', 'spine', 1);
  }
  // brazos y guantes
  for (const s of [-1, 1]) {
    const b = s < 0 ? 'armL' : 'armR';
    part(0.075, 0.3, 0.085, 0.18 * s, 0.6, 0, shirt, b);
    part(0.08, 0.07, 0.09, 0.18 * s, 0.43, 0, worker ? '#f2f2f2' : '#d9a477', b);
  }
  // cabeza
  part(0.16, 0.16, 0.16, 0, 0.88, 0, '#e0ac7e', 'head');
  part(0.03, 0.03, 0.01, -0.04, 0.9, 0.082, '#222', 'head'); part(0.03, 0.03, 0.01, 0.04, 0.9, 0.082, '#222', 'head');
  if (worker) {
    part(0.2, 0.075, 0.2, 0, 0.99, 0, helmet, 'head');
    part(0.22, 0.02, 0.25, 0, 0.955, 0.02, helmet, 'head');
    part(0.2, 0.13, 0.04, 0, 0.87, -0.1, '#f26b1d', 'head');      // cubrenuca
    part(0.04, 0.13, 0.15, -0.1, 0.87, -0.02, '#f26b1d', 'head');
    part(0.04, 0.13, 0.15, 0.1, 0.87, -0.02, '#f26b1d', 'head');
  } else {
    part(0.17, 0.05, 0.17, 0, 0.97, -0.005, '#4a3020', 'head');
  }
  parts.sort((p, q) => p.mat - q.mat);
  const pos = [], nor = [], col = [], si = [], sw = [];
  let count0 = 0;
  for (const p of parts) {
    const g = new THREE.BoxGeometry(p.sx, p.sy, p.sz).toNonIndexed(); g.translate(p.x, p.y, p.z);
    const P = g.attributes.position.array, N = g.attributes.normal.array;
    for (let i = 0; i < P.length / 3; i++) {
      pos.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); nor.push(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]);
      col.push(p.color.r, p.color.g, p.color.b); si.push(p.bone, 0, 0, 0); sw.push(1, 0, 0, 0);
      if (p.mat === 0) count0++;
    }
    g.dispose();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  geo.addGroup(0, count0, 0); geo.addGroup(count0, pos.length / 3 - count0, 1);
  const body = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0 });
  const stripes = new THREE.MeshStandardMaterial({ color: 0xdfe5ea, roughness: 0.3, metalness: 0.4, emissive: 0xeef4ff, emissiveIntensity: 0.15 });
  const mesh = new THREE.SkinnedMesh(geo, [body, stripes]);
  mesh.add(hips); mesh.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(list));
  mesh.castShadow = true; mesh.frustumCulled = false;
  const root = new THREE.Group(); root.add(mesh);
  return { root, bones, stripes, phase: Math.random() * 6, face: 0, lx: null, ly: null, speed: 0 };
}
function animateCharacter(c, x, z, dt, forceMove) {
  if (c.lx === null) { c.lx = x; c.ly = z; }
  const dx = x - c.lx, dz = z - c.ly, d = Math.hypot(dx, dz);
  c.lx = x; c.ly = z;
  const sp = dt > 0 ? d / dt : 0;
  c.speed = lerp(c.speed, clamp(sp / 3.2, 0, 1), clamp(dt * 10, 0, 1));
  const moving = forceMove !== undefined ? forceMove : c.speed > 0.08;
  if (d > 0.002) { const target = Math.atan2(dx, dz); let df = target - c.face; while (df > Math.PI) df -= Math.PI * 2; while (df < -Math.PI) df += Math.PI * 2; c.face += df * clamp(dt * 12, 0, 1); }
  const amp = moving ? clamp(c.speed * 1.4, 0.35, 1) : 0;
  c.phase += dt * (moving ? 11 : 2);
  const s = Math.sin(c.phase), b = c.bones;
  b.legL.rotation.x = s * 0.75 * amp; b.legR.rotation.x = -s * 0.75 * amp;
  b.armL.rotation.x = -s * 0.6 * amp; b.armR.rotation.x = s * 0.6 * amp;
  b.armL.rotation.z = -0.05; b.armR.rotation.z = 0.05;
  b.hips.position.y = 0.42 + Math.abs(s) * 0.025 * amp + (moving ? 0 : Math.sin(c.phase) * 0.004);
  b.spine.rotation.y = s * 0.08 * amp;
  b.head.rotation.y = -s * 0.05 * amp;
  c.root.position.set(x, 0, z); c.root.rotation.y = c.face;
}

// ---------------------------------------------------------------- creación de la escena
export function create(o) {
  const Q = QUALITY[o.quality] || QUALITY.medio;
  const { TILE, MW, MH, T, tAt } = o;
  const U = v => v / TILE;
  const renderer = new THREE.WebGLRenderer({ canvas: o.canvas, antialias: o.quality !== 'bajo', powerPreference: 'high-performance', alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, Q.pr));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = Q.shadows > 0;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const aniso = Math.min(Q.aniso, renderer.capabilities.getMaxAnisotropy());

  const scene = new THREE.Scene();
  const skyCol = new THREE.Color('#a9cdf0');
  scene.background = skyCol.clone();
  scene.fog = new THREE.Fog(skyCol.clone(), 30, 75);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 220);

  // ---- entorno PBR: cielo degradado -> PMREM
  {
    const sky = new THREE.Scene();
    const geo = new THREE.SphereGeometry(10, 32, 16);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `varying vec3 vP; void main(){ float h = normalize(vP).y;
        vec3 top = vec3(0.25,0.45,0.85), hor = vec3(0.85,0.9,0.95), gnd = vec3(0.22,0.25,0.18);
        vec3 c = h > 0.0 ? mix(hor, top, pow(h, 0.6)) : mix(hor, gnd, pow(-h, 0.4));
        float sun = pow(max(dot(normalize(vP), normalize(vec3(0.3,0.8,-0.5))), 0.0), 64.0);
        gl_FragColor = vec4(c + sun * vec3(6.0,5.5,4.5), 1.0); }`,
    });
    sky.add(new THREE.Mesh(geo, mat));
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(sky, 0.02).texture;
    scene.environmentIntensity = 0.55;
    pm.dispose(); geo.dispose(); mat.dispose();
  }

  // ---- luces
  const hemi = new THREE.HemisphereLight(0xcfe3ff, 0x5b6b3c, 0.55);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff3df, 2.6);
  sun.castShadow = Q.shadows > 0;
  if (sun.castShadow) {
    sun.shadow.mapSize.set(Q.shadows, Q.shadows);
    const sc = sun.shadow.camera; sc.left = -16; sc.right = 16; sc.top = 16; sc.bottom = -16; sc.near = 1; sc.far = 80;
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  }
  scene.add(sun); scene.add(sun.target);

  // ---- suelo (albedo = mapa del juego, normal/roughness procedurales)
  const groundTex = tex(o.ground, { srgb: true, aniso });
  groundTex.wrapS = groundTex.wrapT = THREE.ClampToEdgeWrapping;
  const gp = groundPBR({ MW, MH, T, tAt, aniso });
  for (const t of [gp.normalMap, gp.roughnessMap]) t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(MW, MH),
    new THREE.MeshStandardMaterial({ map: groundTex, normalMap: gp.normalMap, normalScale: new THREE.Vector2(0.6, 0.6), roughnessMap: gp.roughnessMap, roughness: 1, metalness: 0 }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(MW / 2, 0, MH / 2); ground.receiveShadow = true;
  scene.add(ground);
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: '#4f7f38', roughness: 1 }));
  outer.rotation.x = -Math.PI / 2; outer.position.set(MW / 2, -0.02, MH / 2); outer.receiveShadow = true;
  scene.add(outer);

  const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(), tmpP = new THREE.Vector3(), tmpE = new THREE.Euler(), tmpC = new THREE.Color();
  const compose = (x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) => { tmpE.set(rx, ry, rz); tmpQ.setFromEuler(tmpE); tmpP.set(x, y, z); tmpS.set(sx, sy, sz); return tmpM.compose(tmpP, tmpQ, tmpS); };
  const R = rng(4242);

  // ---- edificios
  const fac = facadeTextures(false, aniso), facBig = facadeTextures(true, aniso), roofT = roofTileTextures(aniso), flatT = concreteTextures(aniso, 3);
  const winMats = [];
  const houseWallMat = new THREE.MeshStandardMaterial({ ...fac, emissive: 0xffc98a, emissiveIntensity: 0, roughness: 1, metalness: 0 });
  winMats.push(houseWallMat);
  const houses = o.buildings.filter(b => b.kind === 'house' || b.kind === 'farm');
  const specials = o.buildings.filter(b => b.kind !== 'house' && b.kind !== 'farm');
  const wallGeo = new THREE.BoxGeometry(1, 1, 1); wallGeo.translate(0, 0.5, 0);
  const houseWalls = new THREE.InstancedMesh(wallGeo, houseWallMat, houses.length);
  // geometría de techo a dos aguas (prisma), cumbrera a lo largo de X
  const roofGeo = (() => {
    const v = [-0.5, 0, 0.5, 0.5, 0, 0.5, 0.5, 1, 0, -0.5, 1, 0, 0.5, 0, -0.5, -0.5, 0, -0.5, -0.5, 1, 0, 0.5, 1, 0];
    const g = new THREE.BufferGeometry();
    const P = [], UV = [];
    const quad = (a, b, c, d) => { P.push(...a, ...b, ...c, ...a, ...c, ...d); UV.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1); };
    const V = i => v.slice(i * 3, i * 3 + 3);
    quad(V(0), V(1), V(2), V(3)); quad(V(4), V(5), V(6), V(7));
    P.push(...V(1), ...V(4), ...V(7), ...V(5), ...V(0), ...V(6)); UV.push(0, 0, 1, 0, 0.5, 1, 0, 0, 1, 0, 0.5, 1);
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
    g.computeVertexNormals(); return g;
  })();
  const houseRoofs = new THREE.InstancedMesh(roofGeo, new THREE.MeshStandardMaterial({ ...roofT, roughness: 1, metalness: 0, side: THREE.DoubleSide }), houses.length);
  houses.forEach((b, i) => {
    const cx = b.x + b.w / 2, cz = b.y + b.h / 2, wh = b.kind === 'farm' ? 1.0 : 1.15;
    const rot = (b.w === b.h && R() < 0.5) ? Math.PI / 2 : 0;
    houseWalls.setMatrixAt(i, compose(cx, 0, cz, 0, b.w - 0.25, wh, b.h - 0.25));
    houseWalls.setColorAt(i, tmpC.set(b.wall));
    houseRoofs.setMatrixAt(i, compose(cx, wh, cz, rot, (rot ? b.h : b.w) - 0.05, 0.75, (rot ? b.w : b.h) - 0.05));
    houseRoofs.setColorAt(i, tmpC.set(b.roof));
  });
  for (const m of [houseWalls, houseRoofs]) { m.castShadow = true; m.receiveShadow = true; scene.add(m); }

  const HEIGHT = { bodega: 1.9, base: 1.7, mall: 2.4, super: 1.7, clinic: 2.1, bencina: 1.2, school: 1.7, factory: 2.5, taller: 1.7 };
  const signTex = (label, bgc, fg) => {
    const c = makeCanvas(512, 96), g = c.getContext('2d');
    g.fillStyle = bgc; g.fillRect(0, 0, 512, 96);
    g.fillStyle = fg; g.font = 'bold 54px "Trebuchet MS", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, 256, 50);
    return tex(c, { srgb: true, aniso });
  };
  for (const b of specials) {
    const h = HEIGHT[b.kind] || 1.6, cx = b.x + b.w / 2, cz = b.y + b.h / 2;
    const fm = { ...facBig };
    for (const k of Object.keys(fm)) { fm[k] = fm[k].clone(); fm[k].repeat.set(Math.max(1, Math.round(b.w / 2.5)), Math.max(1, Math.round(h / 1.2))); fm[k].needsUpdate = true; }
    const wall = new THREE.MeshStandardMaterial({ ...fm, color: b.wall, emissive: 0xffd7a0, emissiveIntensity: 0, roughness: 1, metalness: 0 });
    winMats.push(wall);
    const ft = { ...flatT }; for (const k of Object.keys(ft)) { ft[k] = ft[k].clone(); ft[k].repeat.set(b.w / 2, b.h / 2); ft[k].needsUpdate = true; }
    const roof = new THREE.MeshStandardMaterial({ ...ft, color: b.roof, roughness: 1, metalness: 0 });
    const m = new THREE.Mesh(new THREE.BoxGeometry(b.w - 0.15, h, b.h - 0.15), [wall, wall, roof, roof, wall, wall]);
    m.position.set(cx, h / 2, cz); m.castShadow = m.receiveShadow = true; scene.add(m);
    // parapeto
    const par = new THREE.Mesh(new THREE.BoxGeometry(b.w - 0.05, 0.12, b.h - 0.05), new THREE.MeshStandardMaterial({ color: '#d8d8d8', roughness: 0.8 }));
    par.position.set(cx, h + 0.06, cz); par.castShadow = true; scene.add(par);
    if (b.label) {
      const s = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(b.w - 0.4, 3.2), 0.55),
        new THREE.MeshStandardMaterial({ map: signTex(b.label, b.kind === 'base' ? '#1f4fa3' : '#ffffff', b.kind === 'base' ? '#ffd21f' : '#14213d'), emissive: 0xffffff, emissiveIntensity: 0.25, roughness: 0.4 }));
      s.material.emissiveMap = s.material.map;
      s.position.set(cx, h - 0.35, b.y + b.h - 0.07 + 0.01); scene.add(s);
    }
    if (b.kind === 'factory') {
      const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 2.2, 16), new THREE.MeshStandardMaterial({ ...concreteTextures(aniso, 1), color: '#9a5a4a', roughness: 1 }));
      ch.position.set(b.x + 1, h + 1.1, b.y + 0.8); ch.castShadow = true; scene.add(ch);
    }
  }

  // ---- bencinera: techo con luces emisivas y surtidores
  const emissiveMats = [];
  for (const p of o.pumps) {
    const x = U(p.x), z = U(p.y);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.18, 2.4), new THREE.MeshStandardMaterial({ color: '#d35400', roughness: 0.5, metalness: 0.3 }));
    canopy.position.set(x, 1.6, z); canopy.castShadow = true; scene.add(canopy);
    const light = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.02, 0.2), new THREE.MeshStandardMaterial({ color: '#fff', emissive: 0xffffff, emissiveIntensity: 1.5 }));
    light.position.set(x, 1.5, z); scene.add(light); emissiveMats.push([light.material, 1.2, 3]);
    for (const dx of [-1.4, 1.4]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.6, 8), new THREE.MeshStandardMaterial({ color: '#ddd', metalness: 0.8, roughness: 0.3 })); post.position.set(x + dx, 0.8, z); post.castShadow = true; scene.add(post); }
    for (const dx of [-0.55, 0.55]) {
      const pump = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.7, 0.3), new THREE.MeshStandardMaterial({ color: '#e74c3c', roughness: 0.35, metalness: 0.2 }));
      pump.position.set(x + dx, 0.35, z); pump.castShadow = true; scene.add(pump);
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.14), new THREE.MeshStandardMaterial({ color: '#111', emissive: 0x7fffd4, emissiveIntensity: 1.6 }));
      scr.position.set(x + dx, 0.5, z + 0.151); scene.add(scr);
    }
  }

  // ---- pileta con reflejo plano (Planar reflection)
  {
    const fx = 45, fz = 11;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.1, 10, 40), new THREE.MeshStandardMaterial({ ...concreteTextures(aniso, 2), color: '#cfcfcf', roughness: 0.9 }));
    rim.rotation.x = Math.PI / 2; rim.position.set(fx, 0.1, fz); rim.castShadow = rim.receiveShadow = true; scene.add(rim);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 0.6, 16), rim.material);
    col.position.set(fx, 0.3, fz); col.castShadow = true; scene.add(col);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.2, 0.1, 20), rim.material); bowl.position.set(fx, 0.62, fz); scene.add(bowl);
    let water;
    if (Q.reflect) {
      water = new Reflector(new THREE.CircleGeometry(0.98, 48), { textureWidth: Q.reflect, textureHeight: Q.reflect, color: 0x8fb4cf, clipBias: 0.003 });
    } else {
      water = new THREE.Mesh(new THREE.CircleGeometry(0.98, 48), new THREE.MeshStandardMaterial({ color: '#3d8fd6', roughness: 0.05, metalness: 0.6 }));
    }
    water.rotation.x = -Math.PI / 2; water.position.set(fx, 0.08, fz); scene.add(water);
  }

  // ---- árboles (procedural instancing)
  const treeTiles = [];
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) if (tAt(x, y) === T.TREE) treeTiles.push([x, y]);
  const trunkGeo = new THREE.CylinderGeometry(0.06, 0.1, 0.7, 7); trunkGeo.translate(0, 0.35, 0);
  const canopyGeo = new THREE.IcosahedronGeometry(0.5, 1);
  const leafT = concreteTextures(aniso, 2);
  const trunks = new THREE.InstancedMesh(trunkGeo, new THREE.MeshStandardMaterial({ color: '#6b4a2b', roughness: 0.95 }), treeTiles.length + 40);
  const canopies = new THREE.InstancedMesh(canopyGeo, new THREE.MeshStandardMaterial({ normalMap: leafT.normalMap, roughness: 0.85, flatShading: true }), (treeTiles.length + 40) * 2);
  let tc = 0, cc = 0;
  const addTree = (x, z, s) => {
    trunks.setMatrixAt(tc++, compose(x, 0, z, R() * 6, s, s, s));
    const g = 0.75 + R() * 0.35;
    canopies.setMatrixAt(cc, compose(x, 0.85 * s, z, R() * 6, s * (0.9 + R() * 0.3), s * (0.85 + R() * 0.3), s * (0.9 + R() * 0.3)));
    canopies.setColorAt(cc++, tmpC.setRGB(0.12 * g, 0.36 * g, 0.12 * g));
    canopies.setMatrixAt(cc, compose(x + (R() - 0.5) * 0.3, 1.15 * s, z + (R() - 0.5) * 0.3, R() * 6, s * 0.65, s * 0.6, s * 0.65));
    canopies.setColorAt(cc++, tmpC.setRGB(0.17 * g, 0.45 * g, 0.15 * g));
  };
  for (const [x, y] of treeTiles) addTree(x + 0.5 + (R() - 0.5) * 0.3, y + 0.5 + (R() - 0.5) * 0.3, 0.85 + R() * 0.45);
  trunks.count = tc; canopies.count = cc;
  for (const m of [trunks, canopies]) { m.castShadow = true; m.receiveShadow = true; scene.add(m); }

  // ---- pasto con viento (procedural instancing + shader)
  const windU = { value: 0 };
  {
    const blade = new THREE.BufferGeometry();
    const P = [], N = [];
    for (let k = 0; k < 3; k++) {
      const a = k * Math.PI / 3, c = Math.cos(a) * 0.06, s = Math.sin(a) * 0.06;
      P.push(-c, 0, -s, c, 0, s, 0, 0.22, 0); N.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
    }
    blade.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); blade.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    const gm = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, side: THREE.DoubleSide });
    gm.onBeforeCompile = sh => {
      sh.uniforms.uWind = windU;
      sh.vertexShader = 'uniform float uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 ip = vec3(instanceMatrix[3][0], 0.0, instanceMatrix[3][2]);
        #else
          vec3 ip = vec3(0.0);
        #endif
        float sway = sin(uWind * 1.8 + ip.x * 0.9 + ip.z * 0.6) * 0.5 + sin(uWind * 3.1 + ip.x * 2.1) * 0.25;
        transformed.x += sway * position.y * 0.35; transformed.z += sway * position.y * 0.15;`);
    };
    const grassTiles = [];
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) { const t = tAt(x, y); if (t === T.GRASS || t === T.FIELD) grassTiles.push([x, y, t]); }
    const grass = new THREE.InstancedMesh(blade, gm, Q.grass);
    for (let i = 0; i < Q.grass; i++) {
      const [x, y, t] = grassTiles[Math.floor(R() * grassTiles.length)];
      const s = 0.7 + R() * 0.9;
      grass.setMatrixAt(i, compose(x + R(), 0, y + R(), R() * 6, s, s * (t === T.FIELD ? 1.4 : 1), s));
      const g = 0.7 + R() * 0.4;
      grass.setColorAt(i, t === T.FIELD ? tmpC.setRGB(0.25 * g, 0.42 * g, 0.12 * g) : tmpC.setRGB(0.2 * g, 0.48 * g, 0.16 * g));
    }
    grass.receiveShadow = true; scene.add(grass);
  }

  // ---- red de media tensión: postes, crucetas, aisladores, transformadores, luminarias (instancing)
  const poleInfo = o.poles.map(p => {
    const x = p.x + 0.5, z = p.y + 0.875;
    const horiz = o.wires.some(([a, b]) => (a === p || b === p) && a.y === b.y);
    // dirección hacia la calle (para el brazo de la luminaria y el medidor)
    let dx = 0, dz = 1;
    for (const [ddx, ddz] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) { const t = tAt(p.x + ddx, p.y + ddz); if (t === T.ROAD || t === T.DIRT) { dx = ddx; dz = ddz; break; } }
    return { p, x, z, horiz, dx, dz };
  });
  const concrete = concreteTextures(aniso, 1);
  const poleGeo = new THREE.CylinderGeometry(0.05, 0.075, 2.7, 8); poleGeo.translate(0, 1.35, 0);
  const poles = new THREE.InstancedMesh(poleGeo, new THREE.MeshStandardMaterial({ ...concrete, roughness: 1 }), poleInfo.length);
  const armGeo = new THREE.BoxGeometry(1.0, 0.06, 0.07);
  const arms = new THREE.InstancedMesh(armGeo, new THREE.MeshStandardMaterial({ color: '#7a7a7a', roughness: 0.6, metalness: 0.5 }), poleInfo.length);
  const insGeo = new THREE.CylinderGeometry(0.03, 0.04, 0.09, 8);
  const ins = new THREE.InstancedMesh(insGeo, new THREE.MeshStandardMaterial({ color: '#e9eef2', roughness: 0.15, metalness: 0.1 }), poleInfo.length * 3);
  const sedPoles = poleInfo.filter(pi => pi.p.sed >= 0);
  const trGeo = new THREE.CylinderGeometry(0.19, 0.19, 0.48, 16);
  const transformers = new THREE.InstancedMesh(trGeo, new THREE.MeshStandardMaterial({ color: '#8d979f', roughness: 0.35, metalness: 0.75 }), sedPoles.length);
  sedPoles.forEach((pi, i) => transformers.setMatrixAt(i, compose(pi.x - pi.dx * 0.2, 1.85, pi.z - pi.dz * 0.2)));
  const lampPoles = poleInfo.filter(pi => pi.p.sed < 0);
  const lampArmGeo = new THREE.BoxGeometry(0.6, 0.04, 0.04); lampArmGeo.translate(0.3, 0, 0);
  const lampArms = new THREE.InstancedMesh(lampArmGeo, arms.material, lampPoles.length);
  const lampHeadMat = new THREE.MeshStandardMaterial({ color: '#f0f0f0', emissive: 0xffd9a0, emissiveIntensity: 0, roughness: 0.3 });
  const lampHeads = new THREE.InstancedMesh(new THREE.BoxGeometry(0.22, 0.06, 0.12), lampHeadMat, lampPoles.length);
  lampPoles.forEach((pi, i) => {
    const ang = Math.atan2(-pi.dz, pi.dx);
    lampArms.setMatrixAt(i, compose(pi.x, 2.25, pi.z, ang));
    lampHeads.setMatrixAt(i, compose(pi.x + pi.dx * 0.6, 2.22, pi.z + pi.dz * 0.6, ang));
  });
  // conos volumétricos bajo las luminarias
  const beamGeo = new THREE.ConeGeometry(1, 1, 24, 1, true); beamGeo.translate(0, -0.5, 0);
  const volMat = (color, intensity) => new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uIntensity: { value: intensity }, uTime: windU },
    vertexShader: VOL_VERT, fragmentShader: VOL_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const lampVolMat = volMat('#ffd59a', 0);
  const lampVols = new THREE.InstancedMesh(beamGeo, lampVolMat, lampPoles.length);
  lampPoles.forEach((pi, i) => lampVols.setMatrixAt(i, compose(pi.x + pi.dx * 0.6, 2.2, pi.z + pi.dz * 0.6, 0, 0.85, 2.2, 0.85)));
  lampVols.visible = false; lampVols.renderOrder = 10;
  for (const m of [poles, arms, transformers, lampArms, lampHeads]) { m.castShadow = true; m.receiveShadow = true; }
  scene.add(poles, arms, ins, transformers, lampArms, lampHeads);
  if (Q.vol) scene.add(lampVols);

  // cables con catenaria
  {
    const pts = [];
    const top = pi => ({ x: pi.x, z: pi.z, y: 2.62, ox: pi.horiz ? 0 : 1, oz: pi.horiz ? 1 : 0 });
    const byPole = new Map(poleInfo.map(pi => [pi.p, pi]));
    for (const [a, b] of o.wires) {
      const A = top(byPole.get(a)), B = top(byPole.get(b));
      for (const off of [-0.42, 0, 0.42]) {
        const ax = A.x + A.ox * off, az = A.z + A.oz * off, bx = B.x + B.ox * off, bz = B.z + B.oz * off;
        const N = 10;
        for (let k = 0; k < N; k++) {
          const t0 = k / N, t1 = (k + 1) / N, s0 = 4 * t0 * (1 - t0) * 0.3, s1 = 4 * t1 * (1 - t1) * 0.3;
          pts.push(lerp(ax, bx, t0), A.y - s0, lerp(az, bz, t0), lerp(ax, bx, t1), A.y - s1, lerp(az, bz, t1));
        }
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    scene.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#2a2a2a', transparent: true, opacity: 0.8 })));
  }

  // elementos dinámicos según el estado de cada SED
  const meterGeo = new THREE.BoxGeometry(0.16, 0.24, 0.1);
  const meters = new THREE.InstancedMesh(meterGeo, new THREE.MeshStandardMaterial({ color: '#f4f4f4', roughness: 0.3, metalness: 0.1 }), sedPoles.length);
  const ledMat = new THREE.MeshStandardMaterial({ color: '#0a3', emissive: 0x22ff66, emissiveIntensity: 3 });
  const leds = new THREE.InstancedMesh(new THREE.SphereGeometry(0.025, 8, 6), ledMat, sedPoles.length);
  const podaTrees = new THREE.InstancedMesh(canopyGeo, canopies.material, sedPoles.length * 2);
  const gateGeo = new THREE.BoxGeometry(1.0, 0.38, 0.05); gateGeo.translate(0, 0.19, 0);
  const gates = new THREE.InstancedMesh(gateGeo, new THREE.MeshStandardMaterial({ color: '#7a5230', roughness: 0.9 }), sedPoles.length);
  for (const m of [meters, podaTrees, gates]) { m.castShadow = true; m.count = 0; }
  leds.count = 0;
  podaTrees.setColorAt(0, tmpC.setRGB(0.13, 0.38, 0.13));
  scene.add(meters, leds, podaTrees, gates);
  // anillo del GPS
  const gpsRing = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.045, 8, 40), new THREE.MeshStandardMaterial({ color: '#ffd21f', emissive: 0xffc400, emissiveIntensity: 2.5 }));
  gpsRing.rotation.x = Math.PI / 2; gpsRing.visible = false; scene.add(gpsRing);

  let sig = '';
  function updateDynamic(st) {
    const s = sedPoles.map(pi => { const v = st.sedVis(pi.p.sed); return (v.badPole ? 1 : 0) + (v.tree ? 2 : 0) + (v.gate ? 4 : 0) + (v.installed ? 8 : 0); }).join(',');
    if (s === sig) return; sig = s;
    let nm = 0, np = 0, ng = 0;
    poleInfo.forEach((pi, i) => {
      const v = pi.p.sed >= 0 ? st.sedVis(pi.p.sed) : {};
      const tilt = v.badPole ? 0.2 : 0;
      poles.setMatrixAt(i, compose(pi.x, 0, pi.z, 0, 1, 1, 1, tilt * pi.dz, -tilt * pi.dx));
      poles.setColorAt(i, v.badPole ? tmpC.set('#6b4a2f') : tmpC.set('#ffffff'));
      const ax = pi.x + Math.sin(tilt) * 2.55 * (pi.dx), az = pi.z + Math.sin(tilt) * 2.55 * (pi.dz);
      const ry = pi.horiz ? Math.PI / 2 : 0;
      arms.setMatrixAt(i, compose(ax, 2.55, az, ry));
      for (let k = 0; k < 3; k++) { const off = (k - 1) * 0.42; ins.setMatrixAt(i * 3 + k, compose(ax + (pi.horiz ? 0 : off), 2.62, az + (pi.horiz ? off : 0))); }
      if (pi.p.sed < 0) return;
      if (v.installed) {
        meters.setMatrixAt(nm, compose(pi.x + pi.dx * 0.1, 1.1, pi.z + pi.dz * 0.1, Math.atan2(pi.dx, pi.dz)));
        leds.setMatrixAt(nm, compose(pi.x + pi.dx * 0.16, 1.05, pi.z + pi.dz * 0.16)); nm++;
      }
      if (v.tree) {
        podaTrees.setMatrixAt(np, compose(pi.x - pi.dx * 0.3 + 0.25, 2.2, pi.z - pi.dz * 0.3, 0.5, 1.3, 1.1, 1.3)); podaTrees.setColorAt(np++, tmpC.setRGB(0.13, 0.38, 0.13));
        podaTrees.setMatrixAt(np, compose(pi.x - pi.dx * 0.3 - 0.2, 2.6, pi.z - pi.dz * 0.3 + 0.1, 1, 0.9, 0.8, 0.9)); podaTrees.setColorAt(np++, tmpC.setRGB(0.17, 0.46, 0.15));
      }
      if (v.gate) gates.setMatrixAt(ng++, compose(pi.x - pi.dx * 0.45, 0, pi.z - pi.dz * 0.45, Math.atan2(pi.dz, pi.dx) + Math.PI / 2));
    });
    meters.count = leds.count = nm; podaTrees.count = np; gates.count = ng;
    for (const m of [poles, arms, ins, meters, leds, podaTrees, gates]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    poles.computeBoundingSphere(); meters.computeBoundingSphere(); leds.computeBoundingSphere(); podaTrees.computeBoundingSphere(); gates.computeBoundingSphere();
  }

  // ---- camioneta
  const truck = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({ color: '#e9ecef', metalness: 0.1, roughness: 0.45, clearcoat: 0.6, clearcoatRoughness: 0.25 });
  const glass = new THREE.MeshPhysicalMaterial({ color: '#1b2633', metalness: 0.9, roughness: 0.05 });
  const dark = new THREE.MeshStandardMaterial({ color: '#1b1b1b', roughness: 0.85 });
  const blue = new THREE.MeshStandardMaterial({ color: '#1f4fa3', roughness: 0.4, metalness: 0.3 });
  const yellow = new THREE.MeshStandardMaterial({ color: '#f2c200', roughness: 0.4, metalness: 0.5 });
  const beaconMat = new THREE.MeshStandardMaterial({ color: '#ff8c1a', emissive: 0xff8c1a, emissiveIntensity: 2 });
  const headMat = new THREE.MeshStandardMaterial({ color: '#fff6d0', emissive: 0xfff2c0, emissiveIntensity: 0.4 });
  const tailMat = new THREE.MeshStandardMaterial({ color: '#c0392b', emissive: 0xff2010, emissiveIntensity: 0.6 });
  const box = (sx, sy, sz, x, y, z, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); b.position.set(x, y, z); b.castShadow = true; b.receiveShadow = true; truck.add(b); return b; };
  box(1.62, 0.3, 0.72, 0, 0.38, 0, paint);                       // chasis
  box(0.62, 0.36, 0.68, 0.22, 0.71, 0, paint);                   // cabina
  box(0.04, 0.3, 0.6, 0.54, 0.72, 0, glass).rotation.z = -0.35;  // parabrisas
  box(0.5, 0.22, 0.69, 0.22, 0.74, 0, glass);                    // ventanas laterales
  box(0.3, 0.12, 0.7, 0.66, 0.56, 0, paint);                     // capó
  box(0.68, 0.2, 0.04, -0.46, 0.62, 0.34, paint); box(0.68, 0.2, 0.04, -0.46, 0.62, -0.34, paint); box(0.04, 0.2, 0.7, -0.8, 0.62, 0, paint);
  box(1.3, 0.04, 0.02, -0.05, 0.4, 0.365, blue); box(1.3, 0.04, 0.02, -0.05, 0.4, -0.365, blue);
  for (const zz of [-0.18, 0.18]) box(1.2, 0.04, 0.04, -0.2, 0.98, zz, yellow);
  for (let k = 0; k < 8; k++) box(0.03, 0.03, 0.36, -0.75 + k * 0.15, 0.98, 0, yellow);
  for (const zz of [-0.25, 0.25]) box(0.04, 0.32, 0.04, -0.72, 0.82, zz, dark);
  const beacon = box(0.1, 0.06, 0.42, 0.24, 0.92, 0, beaconMat); beacon.castShadow = false;
  box(0.02, 0.06, 0.12, 0.815, 0.5, 0.24, headMat).castShadow = false; box(0.02, 0.06, 0.12, 0.815, 0.5, -0.24, headMat).castShadow = false;
  box(0.02, 0.06, 0.1, -0.815, 0.5, 0.26, tailMat).castShadow = false; box(0.02, 0.06, 0.1, -0.815, 0.5, -0.26, tailMat).castShadow = false;
  const wheelGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.12, 16); wheelGeo.rotateX(Math.PI / 2);
  const rim = new THREE.MeshStandardMaterial({ color: '#b8bcc2', metalness: 0.9, roughness: 0.25 });
  const wheels = [];
  for (const [wx, wz] of [[0.5, 0.33], [0.5, -0.33], [-0.5, 0.33], [-0.5, -0.33]]) {
    const w = new THREE.Mesh(wheelGeo, dark); w.position.set(wx, 0.17, wz); w.castShadow = true; truck.add(w); wheels.push(w);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.13, 12).rotateX(Math.PI / 2), rim); w.add(hub);
  }
  // luces volumétricas: focos y baliza giratoria
  const headVolMat = volMat('#fff1c8', 0.0), beaconVolMat = volMat('#ff9a2a', 0.0);
  const headBeams = [];
  for (const zz of [-0.24, 0.24]) {
    const b = new THREE.Mesh(beamGeo, headVolMat); b.position.set(0.82, 0.5, zz); b.rotation.z = Math.PI / 2 - 0.12; b.scale.set(0.55, 3.2, 0.55); b.renderOrder = 10;
    if (Q.vol) truck.add(b); headBeams.push(b);
  }
  const beaconPivot = new THREE.Group(); beaconPivot.position.set(0.24, 0.93, 0); truck.add(beaconPivot);
  for (const s of [1, -1]) {
    const b = new THREE.Mesh(beamGeo, beaconVolMat); b.rotation.z = s * Math.PI / 2; b.scale.set(0.35, 2.4, 0.35); b.renderOrder = 10;
    if (Q.vol) beaconPivot.add(b);
  }
  scene.add(truck);

  // ---- autos (instancing con color por instancia)
  const MAXCARS = 24;
  const carBodyGeo = new THREE.BoxGeometry(1.1, 0.28, 0.56); carBodyGeo.translate(0, 0.28, 0);
  const carBodies = new THREE.InstancedMesh(carBodyGeo, new THREE.MeshPhysicalMaterial({ color: '#ffffff', metalness: 0.15, roughness: 0.4, clearcoat: 0.5, clearcoatRoughness: 0.25 }), MAXCARS);
  const carCabGeo = new THREE.BoxGeometry(0.55, 0.22, 0.5); carCabGeo.translate(-0.05, 0.53, 0);
  const carCabs = new THREE.InstancedMesh(carCabGeo, glass, MAXCARS);
  const carWheelGeo = new THREE.BoxGeometry(0.9, 0.16, 0.6); carWheelGeo.translate(0, 0.1, 0);
  const carWheels = new THREE.InstancedMesh(carWheelGeo, dark, MAXCARS);
  const tailGeo = new THREE.BoxGeometry(0.02, 0.06, 0.44); tailGeo.translate(-0.56, 0.32, 0);
  const carTails = new THREE.InstancedMesh(tailGeo, tailMat, MAXCARS);
  for (let i = 0; i < MAXCARS; i++) carBodies.setColorAt(i, tmpC.set('#ffffff'));
  for (const m of [carBodies, carCabs, carWheels]) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; }
  carTails.frustumCulled = false;
  scene.add(carBodies, carCabs, carWheels, carTails);

  // ---- personajes con esqueleto
  const vale = buildCharacter({ shirt: '#2f5fb3', vest: '#c6e83a', helmet: '#ffd21f' });
  const nico = buildCharacter({ shirt: '#2f5fb3', vest: '#ff9f1c', helmet: '#ffffff' });
  scene.add(vale.root, nico.root);
  const npcChars = [];
  const boss = buildCharacter({ shirt: '#1f4fa3', pants: '#333', worker: false });
  scene.add(boss.root);

  // ---- postprocesado
  let composer = null, bloom = null, grade = null;
  if (Q.bloom || Q.grade) {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    if (Q.bloom) { bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.4, 1.6); composer.addPass(bloom); }
    composer.addPass(new OutputPass());
    if (Q.grade) { grade = new ShaderPass(GRADE); composer.addPass(grade); }
  }

  let W = 1, H = 1;
  function resize(w, h) {
    W = w; H = h;
    renderer.setSize(w, h, true);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    if (composer) { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h); }
  }

  // ---- iluminación según la hora del día
  const sunDir = new THREE.Vector3();
  function timeOfDay(min) {
    const t = clamp((min - 510) / (1080 - 510), 0, 1);      // 08:30 -> 18:00
    const late = clamp((min - 990) / 90, 0, 1);              // 16:30 -> 18:00
    const lampOn = clamp((min - 1020) / 40, 0, 1);           // fotocelda desde 17:00
    const az = lerp(-1.2, 1.25, t);                          // este -> oeste (sol por el norte)
    const el = lerp(0.55, 1.15, Math.sin(Math.PI * clamp(t * 0.85 + 0.1, 0, 1))) - late * 0.55;
    sunDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize();
    sun.color.setRGB(1, lerp(0.96, 0.72, late), lerp(0.9, 0.5, late));
    sun.intensity = lerp(2.7, 1.9, late);
    hemi.intensity = lerp(0.6, 0.42, late);
    hemi.color.setRGB(lerp(0.82, 0.95, late), lerp(0.89, 0.78, late), lerp(1, 0.75, late));
    const sky = tmpC.setRGB(lerp(0.66, 0.95, late), lerp(0.8, 0.68, late), lerp(0.94, 0.58, late));
    scene.background.copy(sky); scene.fog.color.copy(sky);
    const winGlow = late * 0.9 + lampOn * 0.6;
    for (const m of winMats) m.emissiveIntensity = winGlow;
    lampHeadMat.emissiveIntensity = lampOn * 4;
    lampVolMat.uniforms.uIntensity.value = lampOn * 0.22;
    lampVols.visible = lampOn > 0.01;
    for (const [m, a, b] of emissiveMats) m.emissiveIntensity = lerp(a, b, late);
    if (grade) {
      const u = grade.uniforms;
      u.uWB.value.set(lerp(0.99, 1.07, late), 1.0, lerp(1.02, 0.9, late));
      u.uContrast.value = lerp(1.06, 1.12, late);
      u.uSat.value = lerp(1.1, 1.18, late);
      u.uVignette.value = lerp(0.32, 0.5, late);
      u.uLift.value.set(lerp(0.01, 0.03, late), lerp(0.015, 0.01, late), lerp(0.03, 0.02, late));
      u.uGain.value.set(lerp(1.0, 1.04, late), lerp(1.0, 0.98, late), lerp(1.0, 0.94, late));
      u.uShadowTint.value.set(0, lerp(0.02, 0.0, late), lerp(0.04, 0.05, late));
      u.uHiTint.value.set(lerp(0.02, 0.06, late), lerp(0.015, 0.025, late), 0);
    }
    if (bloom) { bloom.strength = lerp(0.45, 0.75, late); bloom.threshold = lerp(2.2, 1.2, late); }
    return { late, lampOn };
  }

  const camTarget = new THREE.Vector3(), camPos = new THREE.Vector3();
  let camDist = 10, lastT = 0;
  function placeSun() {
    sun.position.copy(camTarget).addScaledVector(sunDir, 30);
    sun.target.position.copy(camTarget); sun.target.updateMatrixWorld();
  }
  function draw() { if (composer) composer.render(); else renderer.render(scene, camera); }

  function render(st) {
    const dt = clamp(st.t - lastT, 0, 0.1); lastT = st.t;
    windU.value = st.t;
    const tod = timeOfDay(st.min);
    updateDynamic(st);
    // camioneta
    truck.position.set(U(st.TR.x), 0, U(st.TR.y)); truck.rotation.y = -st.TR.a;
    for (const w of wheels) w.rotation.z -= U(st.TR.v) * dt / 0.17;
    const parked = !st.inTruck;
    const blink = parked && Math.floor(st.t * 3) % 2 === 0;
    beaconMat.emissiveIntensity = parked ? (blink ? 6 : 1.5) : 0.6;
    beaconPivot.rotation.y = st.t * 6;
    beaconVolMat.uniforms.uIntensity.value = parked ? 0.22 : 0;
    headMat.emissiveIntensity = st.inTruck ? 1.4 + tod.late * 3 : 0.3;
    headVolMat.uniforms.uIntensity.value = st.inTruck ? 0.05 + tod.late * 0.2 : 0;
    tailMat.emissiveIntensity = st.inTruck && st.TR.v < 5 ? 3 : 0.8;
    // personajes
    vale.root.visible = nico.root.visible = !st.inTruck;
    if (!st.inTruck) { animateCharacter(vale, U(st.P.x), U(st.P.y), dt); animateCharacter(nico, U(st.PT.x), U(st.PT.y), dt); }
    else { vale.lx = nico.lx = null; }
    while (npcChars.length < st.npcs.length) { const n = st.npcs[npcChars.length]; const c = buildCharacter({ shirt: n.shirt, pants: '#3a3a4a', worker: false }); scene.add(c.root); npcChars.push(c); }
    st.npcs.forEach((n, i) => animateCharacter(npcChars[i], U(n.x), U(n.y), dt));
    animateCharacter(boss, U(st.boss.x), U(st.boss.y), dt); boss.face = 0;
    const night = 0.12 + tod.late * 0.5 + tod.lampOn * 0.6;
    vale.stripes.emissiveIntensity = nico.stripes.emissiveIntensity = night;
    // autos
    const nc = Math.min(MAXCARS, st.cars.length);
    for (let i = 0; i < nc; i++) {
      const c = st.cars[i], a = [0, Math.PI / 2, Math.PI, -Math.PI / 2][c.d];
      compose(U(c.x), 0, U(c.y), -a);
      carBodies.setMatrixAt(i, tmpM); carCabs.setMatrixAt(i, tmpM); carWheels.setMatrixAt(i, tmpM); carTails.setMatrixAt(i, tmpM);
      carBodies.setColorAt(i, tmpC.set(c.color));
    }
    for (const m of [carBodies, carCabs, carWheels, carTails]) { m.count = nc; m.instanceMatrix.needsUpdate = true; }
    carBodies.instanceColor.needsUpdate = true;
    // LED parpadeante y anillo GPS
    ledMat.emissiveIntensity = Math.floor(st.t * 2) % 2 ? 4 : 0.6;
    if (st.gps >= 0) {
      const s = o.SEDS[st.gps]; const pulse = 1 + Math.sin(st.t * 5) * 0.12;
      gpsRing.visible = true; gpsRing.position.set(U(s.px), 0.06, U(s.py)); gpsRing.scale.set(pulse, pulse, pulse);
    } else gpsRing.visible = false;
    // cámara (vista 3/4 desde el sur, como el 2D: arriba = norte)
    const want = st.inTruck ? 15 : 10.5;
    const aspectAdj = clamp(1.4 / camera.aspect, 1, 2.2);
    camDist = lerp(camDist, want * aspectAdj, clamp(dt * 3, 0, 1));
    camTarget.set(U(st.cam.x), 0, U(st.cam.y) + 0.6);
    const pitch = 0.98;
    camPos.set(camTarget.x, camTarget.y + Math.sin(pitch) * camDist, camTarget.z + Math.cos(pitch) * camDist);
    camera.position.copy(camPos); camera.lookAt(camTarget);
    scene.fog.near = camDist * 2.6; scene.fog.far = camDist * 6.5;
    placeSun();
    draw();
  }

  function renderTitle(t) {
    windU.value = t;
    timeOfDay(16 * 60 + 50);
    lampVols.visible = false;
    const a = t * 0.05, cx = 30, cz = 24, r = 24;
    camTarget.set(cx, 0, cz);
    camera.position.set(cx + Math.sin(a) * r, 15, cz + Math.cos(a) * r); camera.lookAt(camTarget);
    scene.fog.near = 30; scene.fog.far = 80;
    vale.root.visible = nico.root.visible = false;
    placeSun();
    draw();
  }

  const pv = new THREE.Vector3();
  function project(xPx, yPx, h = 0) {
    pv.set(U(xPx), h, U(yPx)).project(camera);
    return { x: (pv.x + 1) / 2 * W, y: (1 - pv.y) / 2 * H, vis: pv.z < 1 && pv.z > -1 };
  }

  return { render, renderTitle, project, resize, renderer, quality: o.quality };
}

export function supported() {
  try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch (e) { return false; }
}

window.R3D = { create, supported };
