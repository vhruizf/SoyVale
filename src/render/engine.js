// Motor 3D: cámara diorama, sol con mapa de sombras que sigue al jugador, luz indirecta (hemisférica + AO horneado),
// neblina, luces nocturnas, posproceso (bloom, tilt-shift, gradación de color, destello solar, SMAA) y resolución dinámica.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildWorld } from './world.js';
import { clamp, lerp } from '../core/util.js';

const TiltShift = {
  uniforms: { tDiffuse: { value: null }, dir: { value: new THREE.Vector2(1, 0) }, res: { value: new THREE.Vector2(1, 1) }, focus: { value: .5 }, band: { value: .12 }, amount: { value: 5 } },
  vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform sampler2D tDiffuse;uniform vec2 dir,res;uniform float focus,band,amount;varying vec2 vUv;
  void main(){float d=abs(vUv.y-focus);float b=smoothstep(band,band+.38,d)*amount;if(b<.05){gl_FragColor=texture2D(tDiffuse,vUv);return;}vec2 st=dir/res*b;vec4 c=vec4(0.);float w=0.;
  for(int i=-6;i<=6;i++){float f=float(i)/6.;float k=exp(-f*f*2.5);c+=texture2D(tDiffuse,vUv+st*f)*k;w+=k;}gl_FragColor=c/w;}`,
};
const Grade = {
  uniforms: { tDiffuse: { value: null }, sat: { value: 1.25 }, con: { value: 1.08 }, tint: { value: new THREE.Color(1, 1, 1) }, lift: { value: new THREE.Color(0, 0, 0) }, vig: { value: .32 }, sunPos: { value: new THREE.Vector2(.8, 1.1) }, flare: { value: .3 }, flareCol: { value: new THREE.Color(1, .85, .6) }, aspect: { value: 1 }, haze: { value: .0 }, hazeCol: { value: new THREE.Color(1, .9, .8) }, t: { value: 0 } },
  vertexShader: TiltShift.vertexShader,
  fragmentShader: `uniform sampler2D tDiffuse;uniform float sat,con,vig,flare,aspect,haze,t;uniform vec3 tint,lift,flareCol,hazeCol;uniform vec2 sunPos;varying vec2 vUv;
  float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
  void main(){vec3 c=texture2D(tDiffuse,vUv).rgb;float l=dot(c,vec3(.299,.587,.114));c=mix(vec3(l),c,sat);c=(c-.5)*con+.5;c=c*tint+lift*(1.-c);
  vec2 p=vUv-.5;p.x*=aspect;vec2 s=sunPos-.5;s.x*=aspect;
  // destello solar: halo + fantasmas a lo largo del eje sol-centro
  float dd=length(p-s);vec3 fl=flareCol*(exp(-dd*3.5)*.55+exp(-dd*14.)*.6);
  for(int i=1;i<=4;i++){float k=float(i)*.45;vec2 g=s*(1.-k*1.1);float r=length(p-g);fl+=flareCol*vec3(.6,.8,1.)*smoothstep(.07+k*.03,.0,r)*.12/k;}
  float streak=exp(-abs(p.y-s.y)*40.)*exp(-abs(p.x-s.x)*1.5)*.25;fl+=flareCol*streak;
  c+=fl*flare;
  c=mix(c,hazeCol,haze*smoothstep(-.1,.6,p.y));
  c*=1.-vig*dot(p,p)*1.6;
  c+=(hash(vUv*vec2(1920.,1080.)+t)-.5)*.012;
  gl_FragColor=vec4(max(c,0.),1.);}`,
};

export const E = { ready: false, actors: new Set(), world: null, scale: 1 };
const lightPool = [];
export function initEngine(canvas) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
  r.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene(); const camera = new THREE.PerspectiveCamera(30, 1, .5, 260);
  const pm = new THREE.PMREMGenerator(r); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .35;
  const hemi = new THREE.HemisphereLight('#bfe3ff', '#7a9a5a', 1.2); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff2dc', 2.6); sun.castShadow = true;
  const low = /Android|iPhone|iPad/i.test(navigator.userAgent);
  sun.shadow.mapSize.set(low ? 1536 : 2048, low ? 1536 : 2048); const sc = sun.shadow.camera; sc.left = -26; sc.right = 26; sc.top = 26; sc.bottom = -26; sc.near = 1; sc.far = 120;
  sun.shadow.bias = -.0006; sun.shadow.normalBias = .03; sun.shadow.radius = 3; scene.add(sun); scene.add(sun.target);
  for (let i = 0; i < 6; i++) { const p = new THREE.PointLight('#ffd890', 0, 9, 1.6); scene.add(p); lightPool.push(p); }
  // cielo con degradé
  const skyU = { top: { value: new THREE.Color('#5fb8ff') }, bot: { value: new THREE.Color('#dff2ff') } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(240, 24, 12), new THREE.ShaderMaterial({ uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false, vertexShader: 'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 top,bot;varying vec3 vP;void main(){float h=normalize(vP).y;gl_FragColor=vec4(mix(bot,top,smoothstep(-.05,.5,h)),1.);}' }));
  scene.add(sky); scene.fog = new THREE.Fog('#dff2ff', 40, 120);
  const composer = new EffectComposer(r);
  const rp = new RenderPass(scene, camera); composer.addPass(rp);
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .4, .55, .82); composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const tsH = new ShaderPass(TiltShift), tsV = new ShaderPass(TiltShift); tsV.uniforms.dir.value.set(0, 1); composer.addPass(tsH); composer.addPass(tsV);
  const grade = new ShaderPass(Grade); composer.addPass(grade);
  const smaa = new SMAAPass(1, 1); composer.addPass(smaa);
  Object.assign(E, { r, scene, camera, hemi, sun, sky, skyU, composer, bloom, tsH, tsV, grade, smaa, low, ready: true, camPos: new THREE.Vector3(), camLook: new THREE.Vector3(), zoom: 1 });
  E.maxScale = 1; resize(); addEventListener('resize', resize);
  return E;
}
export function resize() {
  if (!E.ready) return; const w = innerWidth, h = innerHeight;
  E.maxScale = Math.max(1, Math.min(devicePixelRatio || 1, 1080 / Math.min(h, w * 9 / 16) || 1, 2.5)); E.minScale = Math.min(E.maxScale, Math.max(1, (devicePixelRatio || 1) * .6));
  E.scale = E.scale ? clamp(E.scale, E.minScale, E.maxScale) : E.maxScale;
  applyScale(w, h);
}
function applyScale(w = innerWidth, h = innerHeight) {
  E.r.setPixelRatio(E.scale); E.r.setSize(w, h, false); E.composer.setPixelRatio(E.scale); E.composer.setSize(w, h);
  E.camera.aspect = w / h; E.camera.updateProjectionMatrix();
  const rw = w * E.scale, rh = h * E.scale; for (const p of [E.tsH, E.tsV]) p.uniforms.res.value.set(rw, rh); E.grade.uniforms.aspect.value = w / h;
  E.tsAmt = 5 * E.scale; // radio máximo en píxeles de render (≈5 px de pantalla)
}
// resolución dinámica: busca 60 FPS ajustando la escala de píxeles
// Pantallas de 60 Hz nunca bajan de 16,7 ms: se sube la escala cuando vamos a la par del refresco y se baja solo
// ante caídas sostenidas, con un piso nítido (nunca por debajo de la resolución nativa en CSS).
let ft = 16.7, lastAdj = 0, slow = 0;
function dynRes(dt, now) {
  ft = lerp(ft, dt * 1000, .04); if (now - lastAdj < 3) return;
  const top = Math.min(E.maxScale, E.maxScaleQ || 2.5);
  if (ft > 24) { slow++; lastAdj = now; if (E.scale > E.minScale + .01) { E.scale = Math.max(E.minScale, E.scale - .15); applyScale(); } else if (slow > 4 && E.bloom.enabled) { E.bloom.enabled = false; } }
  else if (ft < 18.5 && E.scale < top - .01) { slow = Math.max(0, slow - 1); E.scale = Math.min(top, E.scale + .1); lastAdj = now; applyScale(); }
}

// Los mapas exteriores se construyen una sola vez y quedan en memoria: salir de una casa ya no reconstruye la ciudad.
const WORLDS = {};
export function setWorld(m) {
  if (E.world) { E.scene.remove(E.world.group); if (!E.world.cached) disposeTree(E.world.group); else unfadeAll(E.world); }
  for (const a of E.actors) E.scene.remove(a);
  E.actors.clear();
  E.world = WORLDS[m.id] || buildWorld(m, { r: E.r }); if (m.outdoor) { WORLDS[m.id] = E.world; E.world.cached = true; }
  E.scene.add(E.world.group); E.litT = 0; E.map = m; E.indoor = !!m.indoor;
  E.sky.visible = !m.indoor;
  E.scene.fog.near = m.indoor ? 60 : 34; E.scene.fog.far = m.indoor ? 200 : 110;
  E.zoom = m.indoor ? clamp(Math.max(m.w / 17, m.h / 11.5), .62, 1.3) : .82;
}
function disposeTree(o) { o.traverse(n => { if (n.geometry && !n.geometry.userData.keep) n.geometry.dispose(); const ms = Array.isArray(n.material) ? n.material : [n.material]; for (const m of ms) if (m && !m.userData?.shared) { for (const k of ['map', 'emissiveMap']) if (m[k]) m[k].dispose(); } }); }
export function addActor(o) { E.scene.add(o); E.actors.add(o); return o; }
export function removeActor(o) { E.scene.remove(o); E.actors.delete(o); }

/* ---------- Luz según la hora ---------- */
const C = (h) => new THREE.Color(h);
const KEYS = [ // hora: sol, intensidad, cielo arriba, horizonte, hemi cielo, hemi suelo, tinte, exposición
  [0, '#5a6aa8', .25, '#0b1030', '#26305a', '#4a5aa0', '#202a40', '#8fa0ff', .85],
  [5.5, '#ff9a70', .5, '#3a3a78', '#ff9e8a', '#8a8ac8', '#5a4a50', '#ffb8a8', .95],
  [7.5, '#ffe2b8', 1.6, '#58b0ff', '#ffe8c8', '#bfe3ff', '#8aa060', '#fff0e0', 1.05],
  [12, '#fff6e8', 2.0, '#4aa8ff', '#e0f2ff', '#c8e8ff', '#8ab06a', '#ffffff', 1.05],
  [17, '#ffd8a0', 1.8, '#5aa8f0', '#ffe0b8', '#d0e0ff', '#a0a070', '#fff2e0', 1.05],
  [19, '#ff8a50', 1.0, '#6a5ab0', '#ff9a68', '#c8a0d0', '#806050', '#ffc8a0', 1],
  [20.5, '#7a70c0', .4, '#1a1a50', '#5a4a8a', '#5a6ab0', '#303050', '#a8a8ff', .9],
  [24, '#5a6aa8', .25, '#0b1030', '#26305a', '#4a5aa0', '#202a40', '#8fa0ff', .85],
];
function sample(h) { let i = 0; while (i < KEYS.length - 2 && h >= KEYS[i + 1][0]) i++; const a = KEYS[i], b = KEYS[i + 1], k = clamp((h - a[0]) / (b[0] - a[0]), 0, 1); const mix = j => C(a[j]).lerp(C(b[j]), k); return { sun: mix(1), si: lerp(a[2], b[2], k), top: mix(3), hor: mix(4), hs: mix(5), hg: mix(6), tint: mix(7), exp: lerp(a[8], b[8], k) }; }

const _v = new THREE.Vector3(), _w = new THREE.Vector3();
function nearest(list, x, z, n) { const best = []; for (const l of list) { const d = (l.x - x) ** 2 + (l.z - z) ** 2; if (best.length < n || d < best[best.length - 1][1]) { best.push([l, d]); best.sort((a, b) => a[1] - b[1]); if (best.length > n) best.pop(); } } return best; }
// Edificios que tapan al jugador se vuelven transparentes (se clonan sus materiales solo mientras están atenuados)
const _ray = new THREE.Ray(), _hit = new THREE.Vector3(), _pt = new THREE.Vector3();
function fadeTick(dt, fx, fz) {
  const W = E.world; if (!W.blds || !W.blds.length) return;
  _pt.set(fx, .9, fz); _ray.origin.copy(E.camera.position); _ray.direction.copy(_pt).sub(E.camera.position); const len = _ray.direction.length(); _ray.direction.normalize();
  for (const g of W.blds) {
    const b = g.userData.box; let want = 1;
    if (Math.abs(b.min.x - fx) < 14 || Math.abs(b.max.x - fx) < 14) { const h = _ray.intersectBox(b, _hit); if (h && h.distanceTo(_ray.origin) < len - .3 && !(fx > b.min.x && fx < b.max.x && fz > b.min.z && fz < b.max.z)) want = .22; }
    const cur = g.userData.op ?? 1; if (Math.abs(cur - want) < .01) continue;
    const op = cur + (want - cur) * Math.min(1, dt * 8); setOpacity(g, Math.abs(op - want) < .02 ? want : op);
  }
}
function setOpacity(g, op) {
  g.userData.op = op;
  g.traverse(o => { if (!o.isMesh) return; const ms = Array.isArray(o.material) ? 'arr' : 'one';
    if (op < 1 && !o.userData.orig) { o.userData.orig = o.material; o.material = ms === 'arr' ? o.material.map(m => { const c = m.clone(); c.transparent = true; c.depthWrite = false; return c; }) : Object.assign(o.material.clone(), { transparent: true, depthWrite: false }); o.castShadow0 = o.castShadow; }
    if (o.userData.orig) { if (op >= 1) { const cl = o.material; o.material = o.userData.orig; o.userData.orig = null; (Array.isArray(cl) ? cl : [cl]).forEach(m => m.dispose()); } else (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { m.opacity = op; }); }
  });
}
function unfadeAll(W) { for (const g of W.blds || []) if ((g.userData.op ?? 1) < 1) setOpacity(g, 1); }
export function frame(dt, t, focus, hourF, night, opt = {}) {
  if (!E.ready || !E.world) return;
  dynRes(dt, t);
  const m = E.map, L = sample(hourF);
  // cámara diorama
  // zoom del usuario (pellizco) y, con el teléfono vertical, encuadre más alejado para ver más mapa a los lados
  const asp = innerWidth / innerHeight, portrait = asp < 1 ? clamp(1 / asp, 1, 2.1) * .78 : 1;
  const z = E.zoom * (opt.zoom || 1) * (E.userZoom || 1) * Math.max(1, portrait), off = E.indoor ? _v.set(0, 13 * z, 11.5 * z) : _v.set(0, 17 * z, 14.5 * z);
  let fx = focus.x, fz = focus.z;
  if (E.indoor) { fx = clamp(fx, Math.min(m.w / 2, 6), Math.max(m.w / 2, m.w - 6)); fz = clamp(fz, Math.min(m.h / 2, 4), Math.max(m.h / 2, m.h - 3)); }
  _w.set(fx + (E.pan?.x || 0), 0, fz + (E.indoor ? -.5 : 0) + (E.pan?.z || 0));
  if (opt.snap) { E.camLook.copy(_w); } else E.camLook.lerp(_w, 1 - Math.exp(-dt * 6));
  E.camPos.copy(E.camLook).add(off); E.camera.position.copy(E.camPos); E.camera.lookAt(E.camLook);
  // sol que sigue al jugador (con ajuste al texel para evitar parpadeo de sombras)
  const sunAng = (hourF - 6) / 12 * Math.PI, el = E.indoor ? .9 : Math.max(.18, Math.sin(clamp(sunAng, .15, Math.PI - .15)));
  const dir = _v.set(Math.cos(sunAng) * -1, el * 1.4, -.55).normalize();
  const texel = 52 / E.sun.shadow.mapSize.x; const cx = Math.round(E.camLook.x / texel) * texel, cz = Math.round(E.camLook.z / texel) * texel;
  E.sun.target.position.set(cx, 0, cz); E.sun.position.set(cx + dir.x * 50, dir.y * 50, cz + dir.z * 50);
  E.sun.color.copy(L.sun); E.sun.intensity = E.indoor ? 1.3 : L.si * (night > .9 ? .5 : 1);
  E.hemi.color.copy(E.indoor ? C('#fff4e8') : L.hs); E.hemi.groundColor.copy(E.indoor ? C('#a08070') : L.hg); E.hemi.intensity = E.indoor ? (E.map.id === 'mall' ? .75 : 1) : .55 + (1 - night) * .2;
  E.skyU.top.value.copy(L.top); E.skyU.bot.value.copy(L.hor); E.scene.fog.color.copy(L.hor);
  E.r.toneMappingExposure = E.indoor ? (E.map.id === 'mall' ? .9 : 1) : L.exp; E.scene.environmentIntensity = E.indoor ? (E.map.id === 'mall' ? .25 : .38) : .35 * (1 - night * .75);
  // luces nocturnas: las 6 más cercanas al jugador
  const lamps = E.world.lamps, nl = E.indoor ? 1 : night;
  // ordenar luces cercanas solo cada medio segundo (antes se hacía en cada cuadro y generaba tirones)
  if (!E.litT || t - E.litT > .5 || t < E.litT) { E.litT = t; E.cand = lamps.length ? nearest(lamps, fx, fz, 8) : []; E.neonC = nearest(E.world.neon, fx, fz, 2); }
  const cand = E.cand, neon = E.neonC;
  for (let i = 0; i < lightPool.length; i++) {
    const p = lightPool[i]; let src = null, col = '#ffd890', I = 0, dist = 8;
    if (i < 2 && neon[i] && nl > .2) { src = neon[i][0]; col = src.c; I = 3 * nl; dist = 6; }
    else { const c = cand[i - Math.min(2, neon.length)] || cand[i]; if (c) { src = c[0]; col = src.c || (E.indoor ? '#fff0d8' : '#ffd890'); I = (src.indoor ? 5 : src.big ? 5 : 3.2) * nl; dist = src.indoor ? 11 : src.big ? 12 : 8; } }
    if (src) { p.position.set(src.x, src.y, src.z); p.color.set(col); p.intensity = I; p.distance = dist; } else p.intensity = 0;
  }
  E.world.update(t, nl, dt); if (!E.indoor && !opt.snap) fadeTick(dt, fx, fz);
  for (const a of E.actors) if (a.userData.tick) a.userData.tick(t, dt);
  // posproceso
  E.bloom.strength = E.indoor ? (E.map.neon ? .7 : .3) : .32 + night * .6; E.bloom.threshold = E.indoor ? (E.map.neon ? 1.1 : 1.35) : 1.5 - night * .75;
  const g = E.grade.uniforms; g.tint.value.copy(L.tint).lerp(C('#ffffff'), .55); g.lift.value.set(0, 0, .012 + night * .02); g.sat.value = 1.34 + (opt.sat || 0); g.con.value = 1.12; g.t.value = t % 10;
  const golden = Math.max(0, 1 - Math.abs(hourF - 18.3) / 1.6) + Math.max(0, 1 - Math.abs(hourF - 6.8) / 1.2);
  g.flare.value = E.indoor ? 0 : (1 - night) * (.12 + golden * .55); g.flareCol.value.copy(L.sun);
  g.sunPos.value.set(.5 + Math.cos(sunAng) * -.55, 1.15); g.haze.value = E.indoor ? 0 : .03 + golden * .12; g.hazeCol.value.copy(L.hor);
  g.vig.value = .3 + night * .15;
  E.tsH.uniforms.focus.value = E.tsV.uniforms.focus.value = opt.focusY ?? .47; E.tsH.uniforms.amount.value = E.tsV.uniforms.amount.value = (E.tsAmt || 4) * (E.indoor ? .5 : 1) * (E.tiltOn === false ? 0 : 1); E.tsH.uniforms.band.value = E.tsV.uniforms.band.value = E.indoor ? .32 : .24;
  if (opt.noFx || E.forceNoFx) E.r.render(E.scene, E.camera); else E.composer.render(dt);
}
// proyecta un punto del mundo a la pantalla (para globos de texto y marcadores)
export function toScreen(x, y, z) { _v.set(x, y, z).project(E.camera); return { x: (_v.x + 1) / 2 * innerWidth, y: (1 - _v.y) / 2 * innerHeight, vis: _v.z < 1 }; }
export function pickGround(cx, cy) { const n = new THREE.Vector2(cx / innerWidth * 2 - 1, -(cy / innerHeight) * 2 + 1); const rc = new THREE.Raycaster(); rc.setFromCamera(n, E.camera); const p = new THREE.Vector3(); rc.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p); return p; }
