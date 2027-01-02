// Interfaz: diálogos con retrato animado, menús, paneles, avisos y transiciones.
import { $, el, clamp, shade, wait } from '../core/util.js';
import { sfx } from '../core/audio.js';

/* ---------- Pila de controles: el último que se abre recibe los botones ---------- */
export const H = [];
export const pushH = f => H.push(f);
export const popH = f => { const i = H.lastIndexOf(f); if (i >= 0) H.splice(i, 1); };
const app = () => $('app');

/* ---------- Retratos ---------- */
let resolvePortrait = () => null;
export const setPortraitResolver = f => { resolvePortrait = f; };
const speak = { who: null, typing: false, name: '' };
export let nameColor = () => '#7a4fd0';
export const setNameColor = f => { nameColor = f; };
function setSpeaker(name) {
  const info = name ? resolvePortrait(name) : null, c = $('por'); speak.who = info; speak.name = name;
  const d = $('dlg'), nm = $('dname'); d.classList.remove('pl', 'pr'); nm.classList.remove('pl');
  if (!info) { c.hidden = true; return; }
  c.hidden = false; c.className = info.right ? 'r' : 'l'; d.classList.add(info.right ? 'pr' : 'pl'); if (!info.right) nm.classList.add('pl');
}
function ell(x, cx, cy, rx, ry, col, rot = 0) { x.fillStyle = col; x.beginPath(); x.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2); x.fill(); }
function rr(x, X, Y, w, h, r, col) { x.fillStyle = col; x.beginPath(); x.roundRect(X, Y, w, h, r); x.fill(); }
export function drawPortrait(x, L, mouth, blink, t, bg) {
  const W = 256; x.clearRect(0, 0, W, W);
  const g = x.createRadialGradient(128, 110, 20, 128, 128, 128); g.addColorStop(0, shade(bg, .65)); g.addColorStop(1, shade(bg, .2));
  x.fillStyle = g; x.beginPath(); x.arc(128, 128, 124, 0, Math.PI * 2); x.fill();
  x.save(); x.beginPath(); x.arc(128, 128, 124, 0, Math.PI * 2); x.clip();
  const bob = Math.sin(t / 400) * 2; x.translate(0, bob);
  const sk = L.skin || '#f5c9a6', skd = shade(sk, -.12), hr = L.hair || '#4a3020', hrd = shade(hr, -.25), hrl = shade(hr, .25), sh = L.shirt || '#58a0e0';
  const st = L.style || 'short';
  // pelo de atrás
  if (st === 'long' || st === 'curly') { rr(x, 54, 70, 148, 170, 60, hrd); }
  if (st === 'longmid') { rr(x, 50, 70, 156, 190, 50, hrd); }
  if (st === 'braids') { for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) ell(x, 128 + s * 66, 150 + i * 20, 15 - i, 13, i % 2 ? hr : hrd); ell(x, 128 + s * 66, 172, 10, 5, L.ribbon || '#fff'); ell(x, 128 + s * 66, 212, 10, 5, L.ribbon || '#fff'); } }
  if (st === 'pony') ell(x, 196, 120, 22, 50, hrd, .3);
  if (st === 'bun') ell(x, 128, 40, 30, 26, hr);
  if (st === 'afro') ell(x, 128, 92, 100, 88, hr);
  if (st === 'curtain' || st === 'bob') rr(x, 56, 74, 144, st === 'bob' ? 104 : 118, 50, hrd);
  if (st === 'lowpony') ell(x, 186, 206, 16, 40, hrd, -.25);
  if (st === 'pigtails') for (const s of [-1, 1]) { ell(x, 128 + s * 84, 100, 22, 40, hrd, s * .5); ell(x, 128 + s * 70, 74, 9, 9, L.ribbon || '#ff5fa8'); }
  // cuerpo
  rr(x, 46, 196, 164, 120, 60, sh); rr(x, 46, 196, 164, 18, 9, shade(sh, .12));
  if (L.hood) { rr(x, 60, 186, 136, 30, 15, shade(sh, -.1)); x.fillStyle = '#fff'; x.fillRect(110, 214, 4, 30); x.fillRect(142, 214, 4, 30); }
  if (L.ruffle) for (const s of [-1, 1]) ell(x, 128 + s * 76, 206, 26, 14, shade(sh, .1), s * .3);
  if (L.stripe) { x.fillStyle = L.stripe; x.fillRect(46, 232, 164, 12); }
  if (L.bag) { x.fillStyle = L.bag; x.fillRect(74, 196, 14, 70); x.fillRect(168, 196, 14, 70); }
  if (L.scarf) { rr(x, 82, 186, 92, 26, 13, L.scarf); rr(x, 136, 200, 20, 50, 8, shade(L.scarf, -.1)); }
  if (L.bow) { x.fillStyle = L.bow; x.beginPath(); x.moveTo(128, 204); x.lineTo(108, 194); x.lineTo(108, 214); x.fill(); x.beginPath(); x.moveTo(128, 204); x.lineTo(148, 194); x.lineTo(148, 214); x.fill(); }
  if (L.moon) { x.strokeStyle = '#d4a640'; x.lineWidth = 2; x.beginPath(); x.moveTo(106, 196); x.quadraticCurveTo(128, 244, 150, 196); x.stroke(); x.fillStyle = L.moon; x.beginPath(); x.arc(128, 232, 9, 0, Math.PI * 2); x.fill(); x.fillStyle = sh; x.beginPath(); x.arc(133, 229, 8, 0, Math.PI * 2); x.fill(); }
  if (L.print) { ell(x, 112, 240, 16, 12, '#ff5fa8'); ell(x, 144, 240, 16, 12, '#ff5fa8'); ell(x, 104, 252, 5, 5, '#5fc8ff'); ell(x, 152, 252, 5, 5, '#5fc8ff'); }
  rr(x, 110, 170, 36, 36, 14, skd);
  // cabeza
  ell(x, 128, 120, 64, 66, sk); ell(x, 64, 124, 10, 14, skd); ell(x, 192, 124, 10, 14, skd);
  // ojos
  for (const s of [-1, 1]) {
    const ex = 128 + s * 26, ey = 124;
    if (blink) { x.strokeStyle = '#3a2028'; x.lineWidth = 4; x.lineCap = 'round'; x.beginPath(); x.arc(ex, ey - 2, 12, .2, Math.PI - .2); x.stroke(); }
    else { ell(x, ex, ey, 14, 17, '#fff'); ell(x, ex + s, ey + 2, 10, 13, L.eye || '#6b3f22'); ell(x, ex + s, ey + 3, 5.5, 7, '#1c1016'); ell(x, ex - 3, ey - 4, 4, 4, '#fff'); ell(x, ex + 4, ey + 6, 2, 2, '#fff'); }
    x.strokeStyle = L.brows || hrd; x.lineWidth = L.thickBrows ? 8 : 5; x.lineCap = 'round'; x.beginPath(); x.moveTo(ex - 12, ey - 26 + (s > 0 ? 0 : 0)); x.quadraticCurveTo(ex, ey - 32, ex + 12, ey - 26); x.stroke();
  }
  ell(x, 88, 148, 12, 7, '#ff9db0aa'); ell(x, 168, 148, 12, 7, '#ff9db0aa');
  if (L.freckles) for (const s of [-1, 1]) for (const [a, b] of [[34, 140], [44, 146], [38, 152], [50, 138], [28, 148]]) ell(x, 128 + s * a, b, 2.2, 2.2, shade(sk, -.3));
  x.strokeStyle = skd; x.lineWidth = 3; x.beginPath(); x.moveTo(128, 136); x.quadraticCurveTo(124, 146, 130, 148); x.stroke();
  // boca
  if (L.beard) { x.fillStyle = L.beard; x.beginPath(); x.ellipse(128, 156, 58, 44, 0, 0, Math.PI); x.fill(); rr(x, 70, 120, 14, 40, 7, L.beard); rr(x, 172, 120, 14, 40, 7, L.beard); rr(x, 100, 150, 56, 12, 6, L.beard); if (L.beardGrey) rr(x, 124, 180, 10, 18, 5, L.beardGrey); x.fillStyle = shade(sk, -.05); x.beginPath(); x.ellipse(128, 166, 18, 7, 0, 0, Math.PI * 2); x.fill(); }
  if (L.stache) { x.fillStyle = L.stache; x.beginPath(); x.ellipse(116, 152, 14, 6, .2, 0, Math.PI * 2); x.ellipse(140, 152, 14, 6, -.2, 0, Math.PI * 2); x.fill(); }
  const my = 162;
  if (mouth === 0) { x.strokeStyle = '#a3384f'; x.lineWidth = 4; x.beginPath(); x.arc(128, my - 8, 12, .35, Math.PI - .35); x.stroke(); }
  else { const h = mouth === 1 ? 8 : 14; ell(x, 128, my, 12, h, '#7a1f33'); ell(x, 128, my + h * .45, 8, h * .4, '#ff7a90'); x.fillStyle = '#fff'; x.fillRect(119, my - h + 1, 18, 4); }
  // pelo de adelante
  x.fillStyle = hr;
  if (st === 'short' || st === 'cap') { x.beginPath(); x.ellipse(128, 82, 68, 42, 0, Math.PI, 0); x.fill(); ell(x, 70, 100, 14, 26, hr); ell(x, 186, 100, 14, 26, hr); }
  else if (st === 'curly') { for (let i = 0; i < 9; i++) ell(x, 70 + i * 14.5, 70 + Math.sin(i) * 6, 18, 18, i % 2 ? hr : hrl); ell(x, 64, 120, 14, 36, hr); ell(x, 192, 120, 14, 36, hr); }
  else if (st === 'afro') { x.beginPath(); x.ellipse(128, 80, 74, 40, 0, Math.PI, 0); x.fill(); }
  else if (st === 'bald') { ell(x, 66, 110, 10, 20, hr); ell(x, 190, 110, 10, 20, hr); ell(x, 108, 72, 14, 8, '#ffffff55', -.4); }
  else if (st === 'buzz') { x.globalAlpha = .85; x.beginPath(); x.ellipse(128, 86, 66, 36, 0, Math.PI, 0); x.fill(); x.globalAlpha = 1; }
  else if (st === 'mohawk') { x.fillStyle = shade(hr, -.3); x.beginPath(); x.ellipse(128, 86, 66, 34, 0, Math.PI, 0); x.fill(); x.fillStyle = hr; for (let i = 0; i < 5; i++) { x.beginPath(); x.moveTo(110 + i * 4, 70); x.lineTo(128, 14 + Math.abs(i - 2) * 8); x.lineTo(146 - i * 4, 70); x.fill(); } }
  else if (st === 'spiky') { x.beginPath(); x.ellipse(128, 86, 70, 40, 0, Math.PI, 0); x.fill(); for (let i = 0; i < 7; i++) { const a = Math.PI + i / 6 * Math.PI; x.beginPath(); x.moveTo(128 + Math.cos(a) * 52, 80 + Math.sin(a) * 30); x.lineTo(128 + Math.cos(a) * 84, 76 + Math.sin(a) * 64); x.lineTo(128 + Math.cos(a + .35) * 52, 80 + Math.sin(a + .35) * 30); x.fill(); } }
  else if (st === 'longmid') { x.beginPath(); x.ellipse(128, 92, 72, 46, 0, Math.PI, 0); x.fill(); rr(x, 50, 90, 24, 150, 12, hr); rr(x, 182, 90, 24, 150, 12, hr); x.strokeStyle = shade(sk, -.05); x.lineWidth = 3; x.beginPath(); x.moveTo(128, 50); x.lineTo(128, 70); x.stroke(); x.strokeStyle = hrl; x.lineWidth = 3; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(128 + s * 6, 54); x.quadraticCurveTo(128 + s * 52, 60, 128 + s * 66, 120); x.stroke(); } }
  else if (st === 'lowpony') { x.beginPath(); x.ellipse(128, 92, 70, 44, 0, Math.PI, 0); x.fill(); ell(x, 64, 112, 11, 28, hr); ell(x, 192, 112, 11, 28, hr); x.strokeStyle = shade(sk, -.05); x.lineWidth = 3; x.beginPath(); x.moveTo(128, 50); x.lineTo(128, 70); x.stroke(); x.strokeStyle = hrl; x.lineWidth = 3; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(128 + s * 6, 54); x.quadraticCurveTo(128 + s * 50, 58, 128 + s * 62, 92); x.stroke(); } }
  else if (st === 'curtain') { x.beginPath(); x.ellipse(128, 86, 74, 46, 0, Math.PI, 0); x.fill(); for (const s of [-1, 1]) { x.beginPath(); x.moveTo(128 + s * 4, 52); x.quadraticCurveTo(128 + s * 30, 66, 128 + s * 52, 112); x.lineTo(128 + s * 74, 120); x.lineTo(128 + s * 72, 70); x.fill(); ell(x, 128 + s * 66, 144, 16, 46, hr); } }
  else if (st === 'bob') { x.beginPath(); x.ellipse(128, 86, 72, 46, 0, Math.PI, 0); x.fill(); x.fillRect(58, 80, 140, 18); ell(x, 64, 138, 14, 40, hr); ell(x, 192, 138, 14, 40, hr); }
  else { x.beginPath(); x.ellipse(128, 86, 70, 46, 0, Math.PI, 0); x.fill(); x.beginPath(); x.moveTo(62, 90); x.quadraticCurveTo(100, 118, 128, 80); x.quadraticCurveTo(160, 116, 196, 92); x.lineTo(196, 80); x.lineTo(62, 80); x.fill(); ell(x, 64, 130, 13, 44, hr); ell(x, 192, 130, 13, 44, hr); }
  if (st !== 'bald' && st !== 'lowpony' && st !== 'longmid') { x.strokeStyle = hrl; x.lineWidth = 5; x.beginPath(); x.arc(110, 80, 34, 3.6, 4.5); x.stroke(); }
  if (L.band) { x.strokeStyle = L.band; x.lineWidth = 9; x.beginPath(); x.ellipse(128, 96, 68, 44, 0, Math.PI + .25, -.25); x.stroke(); }
  if (L.beanie) { x.fillStyle = L.beanie; x.beginPath(); x.ellipse(128, 80, 72, 46, 0, Math.PI, 0); x.fill(); rr(x, 56, 72, 144, 18, 8, shade(L.beanie, -.15)); ell(x, 128, 30, 13, 13, '#fff'); }
  if (L.phones) { x.strokeStyle = L.phones; x.lineWidth = 9; x.beginPath(); x.ellipse(128, 110, 72, 76, 0, Math.PI + .2, -.2); x.stroke(); ell(x, 60, 124, 13, 20, L.phones); ell(x, 196, 124, 13, 20, L.phones); }
  if (st === 'braids') { ell(x, 128, 60, 6, 6, L.ribbon || '#fff'); }
  if (L.cap || st === 'cap') { const c = L.cap || '#e04848'; x.fillStyle = c; x.beginPath(); x.ellipse(128, 70, 70, 40, 0, Math.PI, 0); x.fill(); rr(x, 58, 66, 140, 14, 7, L.capBrim || shade(c, -.15)); ell(x, 128, 34, 7, 5, shade(c, .2)); if (L.capPatch) rr(x, 116, 46, 24, 10, 5, L.capPatch); }
  if (L.glasses) { x.strokeStyle = '#3c3c5a'; x.lineWidth = 5; for (const s of [-1, 1]) { x.beginPath(); x.roundRect(128 + s * 26 - 20, 106, 40, 34, 10); x.stroke(); } x.beginPath(); x.moveTo(122, 118); x.lineTo(134, 118); x.stroke(); }
  if (L.earrings) { ell(x, 64, 146, 5, 5, '#ffd34d'); ell(x, 192, 146, 5, 5, '#ffd34d'); }
  if (L.hero) { x.fillStyle = '#bff3ff'; for (const [a, b] of [[94, 140], [166, 136]]) { x.beginPath(); x.moveTo(a, b - 6); x.lineTo(a + 3, b); x.lineTo(a, b + 6); x.lineTo(a - 3, b); x.fill(); } }
  x.restore();
}
export function drawAnimalPortrait(x, kind, col, mouth, blink, t, bg) {
  const W = 256; x.clearRect(0, 0, W, W); const g = x.createRadialGradient(128, 110, 20, 128, 128, 128); g.addColorStop(0, shade(bg, .65)); g.addColorStop(1, shade(bg, .2));
  x.fillStyle = g; x.beginPath(); x.arc(128, 128, 124, 0, Math.PI * 2); x.fill(); x.save(); x.translate(0, Math.sin(t / 400) * 2);
  const tab = col === 'tabby', tux = col === 'tux'; const c = tab ? '#a08462' : tux ? '#2c2832' : col || (kind === 'dog' ? '#c98a52' : '#f0a050');
  if (kind === 'dog') { ell(x, 70, 110, 26, 50, shade(c, -.25), .3); ell(x, 186, 110, 26, 50, shade(c, -.25), -.3); }
  else { for (const s of [-1, 1]) { x.fillStyle = c; x.beginPath(); x.moveTo(128 + s * 30, 70); x.lineTo(128 + s * 66, 30); x.lineTo(128 + s * 70, 100); x.fill(); } }
  ell(x, 128, 210, 70, 50, c); ell(x, 128, 130, 72, 64, c);
  if (tux) { ell(x, 128, 166, 34, 28, '#f4f4f4'); ell(x, 128, 220, 36, 34, '#f4f4f4'); }
  if (tab) { x.strokeStyle = '#6b5236'; x.lineWidth = 6; for (const dx of [-16, 0, 16]) { x.beginPath(); x.moveTo(128 + dx, 70); x.lineTo(128 + dx, 92); x.stroke(); } }
  const eye = tux ? '#f2d33c' : tab ? '#a6c03c' : '#3a2416';
  for (const s of [-1, 1]) { const ex = 128 + s * 28; if (blink) { x.strokeStyle = '#201820'; x.lineWidth = 4; x.beginPath(); x.arc(ex, 124, 10, .2, Math.PI - .2); x.stroke(); } else { ell(x, ex, 124, 14, 16, eye); ell(x, ex, 125, kind === 'dog' ? 8 : 4, 12, '#120a0a'); ell(x, ex - 4, 118, 4, 4, '#fff'); } }
  ell(x, 128, 148, 10, 7, kind === 'dog' ? '#2a1a1a' : '#ff8fa8'); if (mouth) ell(x, 128, 166, 10, 6 + mouth * 3, '#7a1f33');
  x.strokeStyle = '#ffffffcc'; x.lineWidth = 2; if (kind !== 'dog') for (const s of [-1, 1]) for (const dy of [0, 8]) { x.beginPath(); x.moveTo(128 + s * 22, 150 + dy); x.lineTo(128 + s * 74, 144 + dy * 1.5); x.stroke(); }
  x.restore();
}
export function renderPortrait(t) {
  const info = speak.who; if (!info) return; const c = $('por'); if (c.hidden) return; const x = c.getContext('2d');
  const mouth = speak.typing ? [0, 1, 2, 1][Math.floor(t / 90) % 4] : 0, blink = Math.floor(t / 110) % 30 === 0;
  const bg = nameColor(speak.name) || '#9a8bd0';
  x.save(); if (info.right) { x.translate(256, 0); x.scale(-1, 1); }
  if (info.look) drawPortrait(x, info.look, mouth, blink, t, bg); else drawAnimalPortrait(x, info.animal, info.col, mouth, blink, t, bg);
  x.restore();
}

/* ---------- Diálogo ---------- */
// Diálogos: se muestran de a uno. Si llega otro mientras hay uno abierto, espera su turno
// (antes el segundo tapaba al primero y el primero quedaba "abierto" invisible: se escondían los controles y el juego quedaba trabado).
let sayQ = Promise.resolve(), sayOn = null;
export function hideDlg(force) { if (sayOn && !force) return; $('dlg').hidden = true; $('dname').hidden = true; $('por').hidden = true; speak.who = null; }
export function say(name, text, keep = false) {
  if (Array.isArray(text)) { let p = Promise.resolve(); text.forEach((t, i) => { p = p.then(() => say(name, t, keep && i === text.length - 1)); }); return p; }
  text = String(text);
  const run = () => new Promise(res => {
    const d = $('dlg'), tx = $('dtx'), nm = $('dname'), ar = $('darr');
    d.hidden = false; d.className = 'box'; nm.hidden = !name; nm.textContent = name || ''; nm.style.background = nameColor(name) || '#7a4fd0'; tx.textContent = ''; ar.hidden = true;
    setSpeaker(name); speak.typing = true;
    let i = 0, fin = false, iv, ended = false;
    const end = hide => { if (ended) return; ended = true; popH(h); d.onclick = null; if (sayOn === me) sayOn = null; if (hide) hideDlg(true); res(); };
    const finish = () => { if (fin) return; fin = true; speak.typing = false; clearInterval(iv); tx.textContent = text; if (keep) end(false); else ar.hidden = false; };
    const h = b => { if (b !== 'a' && b !== 'b') return; if (!fin) { finish(); return; } sfx('sel'); end(true); };
    const me = { h, kill: () => { clearInterval(iv); speak.typing = false; end(false); } }; h.dlg = me; sayOn = me;
    pushH(h); d.onclick = () => h('a');
    iv = setInterval(() => { i++; tx.textContent = text.slice(0, i); if (i % 3 === 0 && text[i - 1] !== ' ') sfx('blip'); if (i >= text.length) finish(); }, 20);
  });
  const p = sayQ.then(run); sayQ = p.catch(() => { }); return p;
}
// Red de seguridad (se llama en cada cuadro): si quedó un diálogo "abierto" pero su caja no se ve, se cierra solo.
let ghostT = 0;
export function uiWatch(now) {
  const ghost = H.find(f => f.dlg) && $('dlg').hidden;
  if (!ghost) { ghostT = 0; return; }
  if (!ghostT) ghostT = now; else if (now - ghostT > 1200) { ghostT = 0; for (const f of H.filter(f => f.dlg)) f.dlg.kill(); }
}
export function choose(items, o = {}) {
  return new Promise(res => {
    const bx = el('div', 'box list', app()); items = items.map(it => typeof it === 'string' ? { label: it } : it);
    if (o.pos === 'center') { bx.style.left = '50%'; bx.style.top = '50%'; bx.style.transform = 'translate(-50%,-50%)'; bx.style.maxHeight = '80%'; }
    else if (o.pos === 'menu') { bx.style.right = '2%'; bx.style.top = '4%'; bx.style.maxHeight = '88%'; }
    else { bx.style.right = '3%'; bx.style.bottom = $('dlg').hidden ? '5%' : 'calc(3% + 9.5em)'; }
    if (o.title) el('div', 't', bx).textContent = o.title;
    let sel = clamp(o.sel || 0, 0, items.length - 1);
    // el mismo toque que abrió el menú (al soltar el dedo) no debe elegir una opción: se ignoran toques del primer instante
    const t0 = performance.now(); let armed = false; const arm = () => { armed = true; }; bx.addEventListener('pointerdown', arm, true);
    const rows = items.map((it, i) => { const r = el('div', 'it', bx); r.append(it.label); if (it.sub) el('span', 'sub', r).textContent = it.sub; if (it.dis) r.classList.add('dis'); r.onclick = e => { e.stopPropagation(); if (!armed || performance.now() - t0 < 250) return; sel = i; render(); pk(); }; return r; });
    const render = () => { rows.forEach((r, i) => r.classList.toggle('sel', i === sel)); rows[sel] && rows[sel].scrollIntoView({ block: 'nearest' }); };
    const done = v => { popH(h); bx.remove(); res(v); };
    const pk = () => { sfx('sel'); done(sel); };
    const h = b => { if (b === 'up') { sel = (sel + rows.length - 1) % rows.length; render(); sfx('blip'); } else if (b === 'down') { sel = (sel + 1) % rows.length; render(); sfx('blip'); } else if (b === 'a') pk(); else if (b === 'b') { if (o.cancel !== undefined) { sfx('blip'); done(o.cancel); } } };
    pushH(h); render();
  });
}
export async function ask(name, text, opts) { await say(name, text, true); const c = choose(opts, { cancel: opts.length - 1 }); sayQ = sayQ.then(() => c).catch(() => { }); const i = await c; hideDlg(); return i; } // otro diálogo espera a que se responda la pregunta
export function panel(html, onBuild) {
  return new Promise(res => {
    const p = el('div', 'box panel', app()); p.innerHTML = '<span class="x">✕ Cerrar</span>' + html;
    const done = () => { popH(h); p.remove(); res(); };
    const h = b => { if (b === 'b' || b === 'a' || b === 'start') done(); else if (b === 'up') p.scrollTop -= 40; else if (b === 'down') p.scrollTop += 40; };
    const t0 = performance.now(); let armed = false; p.addEventListener('pointerdown', () => { armed = true; }, true);
    p.querySelector('.x').onclick = () => { if (armed && performance.now() - t0 > 250) done(); }; pushH(h); if (onBuild) onBuild(p, done);
  });
}
export function toast(msg) { const t = el('div', 'box toast', $('toasts')); t.textContent = msg; setTimeout(() => { t.style.opacity = '0'; setTimeout(() => t.remove(), 450); }, 2600); }
let banT = 0;
export function banner(txt) { const b = $('banner'); b.textContent = txt; b.classList.add('on'); clearTimeout(banT); banT = setTimeout(() => b.classList.remove('on'), 2200); }

/* ---------- Fundido ---------- */
let fadeV = 0;
export function setFade(v, text) { fadeV = v; $('fade').style.opacity = v; $('fadetx').textContent = v > .9 ? (text || '') : ''; }
export function animFade(target, ms, text) { return new Promise(res => { const st = performance.now(), from = fadeV; const f = t => { const k = Math.min(1, (t - st) / ms); setFade(from + (target - from) * k, text); if (k < 1) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); }); }
export async function transition(fn, text, hold = 0) { const h = () => { }; pushH(h); await animFade(1, 260, text); await fn(); if (hold) await wait(hold); await animFade(0, 300, text); popH(h); }
export const setFadeText = t => { $('fadetx').textContent = t; };
