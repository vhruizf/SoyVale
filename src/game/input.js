// Entrada: teclado, joystick virtual y botones táctiles. Los botones van primero a la pila de la interfaz (H).
import { $, TOUCH } from '../core/util.js';
import { H } from '../ui/ui.js';
import { audioInit } from '../core/audio.js';

export const IN = { x: 0, y: 0, keys: new Set(), run: false };
let onPress = () => { };
export const setPressHandler = f => { onPress = f; };
export function press(b) { audioInit(); if (H.length) { H[H.length - 1](b); return; } onPress(b); }
window.press = press;
const KM = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Enter: 'a', Space: 'a', KeyZ: 'a', KeyE: 'a', KeyX: 'b', Escape: 'b', Backspace: 'b', KeyQ: 'b', KeyM: 'start', Tab: 'start', KeyP: 'start' };
addEventListener('keydown', e => {
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
  const b = KM[e.code]; if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') IN.run = true;
  if (!b) return; e.preventDefault(); if (IN.keys.has(e.code)) return; IN.keys.add(e.code);
  if (H.length || !['up', 'down', 'left', 'right'].includes(b)) press(b);
});
addEventListener('keyup', e => { IN.keys.delete(e.code); if (e.code.startsWith('Shift')) IN.run = false; });
export function axis() {
  let x = IN.x, y = IN.y; const k = IN.keys;
  if (k.has('ArrowLeft') || k.has('KeyA')) x -= 1; if (k.has('ArrowRight') || k.has('KeyD')) x += 1;
  if (k.has('ArrowUp') || k.has('KeyW')) y -= 1; if (k.has('ArrowDown') || k.has('KeyS')) y += 1;
  const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } return { x, y, m: Math.min(1, l) };
}
export function setupTouch() {
  if (TOUCH) document.body.classList.add('touch');
  const st = $('stick'), kn = $('knob'); let id = null, cx = 0, cy = 0, lastDir = null;
  const R = () => st.getBoundingClientRect().width * .42;
  st.addEventListener('pointerdown', e => { if (EDIT) return; audioInit(); id = e.pointerId; st.setPointerCapture(id); const r = st.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; mv(e); });
  const mv = e => { if (e.pointerId !== id) return; let dx = e.clientX - cx, dy = e.clientY - cy; const l = Math.hypot(dx, dy), r = R(); if (l > r) { dx *= r / l; dy *= r / l; } kn.style.transform = `translate(${dx}px,${dy}px)`; IN.x = dx / r; IN.y = dy / r; IN.run = l > r * .95;
    // en menús, el joystick navega
    if (H.length) { const d = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); if (l > r * .6 && d !== lastDir) { lastDir = d; press(d); } else if (l < r * .3) lastDir = null; } };
  st.addEventListener('pointermove', mv);
  const up = e => { if (e.pointerId !== id) return; id = null; IN.x = IN.y = 0; IN.run = false; kn.style.transform = ''; lastDir = null; };
  st.addEventListener('pointerup', up); st.addEventListener('pointercancel', up);
  for (const [el, b] of [['bA', 'a'], ['bB', 'b'], ['bM', 'start']]) { const e = $(el); e.addEventListener('pointerdown', ev => { if (EDIT) return; ev.preventDefault(); e.classList.add('dn'); press(b); }); const u = () => e.classList.remove('dn'); e.addEventListener('pointerup', u); e.addEventListener('pointerleave', u); }
}

/* ---------- Ubicación de los controles táctiles (se guarda en este teléfono) ---------- */
// der: movimiento a la izquierda, acciones a la derecha · izq: al revés (zurdos) · libre: cada control donde quieras
let EDIT = false;
const CK = 'vsr_controles', CTL = ['stick', 'bA', 'bB', 'bM'];
export function ctlPrefs() { try { return { mode: 'der', size: 1, ...JSON.parse(localStorage.getItem(CK) || '{}') }; } catch { return { mode: 'der', size: 1 }; } }
export function saveCtl(p) { localStorage.setItem(CK, JSON.stringify(p)); applyCtl(p); }
export function applyCtl(p = ctlPrefs()) {
  document.body.classList.toggle('ctl-izq', p.mode === 'izq');
  document.documentElement.style.setProperty('--ctl', p.size || 1);
  for (const id of CTL) {
    const e = $(id); e.style.left = e.style.top = e.style.right = e.style.bottom = '';
    const q = p.mode === 'libre' && p.pos && p.pos[id];
    if (q) { e.style.left = `min(calc(100% - ${e.offsetWidth || 60}px), ${q[0] * 100}%)`; e.style.top = `min(calc(100% - ${e.offsetHeight || 60}px), ${q[1] * 100}%)`; e.style.right = e.style.bottom = 'auto'; }
  }
}
// Modo edición: se arrastra cada control; "Listo" guarda las posiciones como fracción de la pantalla.
export function editCtl() {
  return new Promise(res => {
    EDIT = true; document.body.classList.add('ctl-edit');
    const ov = document.createElement('div'); ov.id = 'ctledit';
    ov.innerHTML = '<div class="box"><b>Arrastra el joystick y los botones donde quieras</b><div><button class="btn ghost" data-k="r">Restablecer</button><button class="btn pink" data-k="ok">Listo</button></div></div>';
    document.body.appendChild(ov);
    const pos = {}; const offs = [];
    for (const id of CTL) {
      const e = $(id); const r = e.getBoundingClientRect(); pos[id] = [r.left / innerWidth, r.top / innerHeight];
      let pid = null, ox = 0, oy = 0;
      const down = ev => { pid = ev.pointerId; e.setPointerCapture(pid); const b = e.getBoundingClientRect(); ox = ev.clientX - b.left; oy = ev.clientY - b.top; ev.preventDefault(); ev.stopPropagation(); };
      const move = ev => { if (ev.pointerId !== pid) return; const x = Math.max(0, Math.min(innerWidth - e.offsetWidth, ev.clientX - ox)), y = Math.max(0, Math.min(innerHeight - e.offsetHeight, ev.clientY - oy)); e.style.left = x + 'px'; e.style.top = y + 'px'; e.style.right = e.style.bottom = 'auto'; pos[id] = [x / innerWidth, y / innerHeight]; };
      const up = ev => { if (ev.pointerId === pid) pid = null; };
      e.addEventListener('pointerdown', down, true); e.addEventListener('pointermove', move); e.addEventListener('pointerup', up);
      offs.push(() => { e.removeEventListener('pointerdown', down, true); e.removeEventListener('pointermove', move); e.removeEventListener('pointerup', up); });
    }
    const end = save => { offs.forEach(f => f()); ov.remove(); document.body.classList.remove('ctl-edit'); setTimeout(() => { EDIT = false; }, 50); const p = ctlPrefs(); if (save) saveCtl({ ...p, mode: 'libre', pos }); else saveCtl({ ...p, mode: 'der', pos: null }); res(); };
    ov.querySelector('[data-k=ok]').onclick = () => end(true);
    ov.querySelector('[data-k=r]').onclick = () => end(false);
  });
}

/* ---------- Zoom con dos dedos y mover la vista arrastrando (vertical y horizontal) ---------- */
export const VIEW = { zoom: +(localStorage.getItem('vsr_zoom') || 1), pan: { x: 0, z: 0 }, dragging: false };
export function setZoom(z) { VIEW.zoom = Math.min(1.9, Math.max(.45, z)); localStorage.setItem('vsr_zoom', VIEW.zoom.toFixed(2)); }
export function setupView(canvas) {
  const pts = new Map(); let d0 = 0, z0 = 1, last = null;
  canvas.addEventListener('pointerdown', e => { if (H.length) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); canvas.setPointerCapture(e.pointerId); if (pts.size === 2) { const [a, b] = [...pts.values()]; d0 = Math.hypot(a.x - b.x, a.y - b.y); z0 = VIEW.zoom; } last = { x: e.clientX, y: e.clientY }; });
  canvas.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size >= 2) { const [a, b] = [...pts.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); if (d0 > 10) setZoom(z0 * d0 / d); }
    else if (last) { const k = 26 * VIEW.zoom / Math.max(innerHeight, 320); const dx = e.clientX - last.x, dy = e.clientY - last.y; if (Math.abs(dx) + Math.abs(dy) > 0) { VIEW.pan.x -= dx * k; VIEW.pan.z -= dy * k * 1.25; VIEW.dragging = true; const L = 14; VIEW.pan.x = Math.max(-L, Math.min(L, VIEW.pan.x)); VIEW.pan.z = Math.max(-L, Math.min(L, VIEW.pan.z)); } last = { x: e.clientX, y: e.clientY }; }
  });
  const up = e => { pts.delete(e.pointerId); if (pts.size === 1) { const [a] = [...pts.values()]; last = { x: a.x, y: a.y }; } if (!pts.size) { last = null; VIEW.dragging = false; } };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', e => { e.preventDefault(); setZoom(VIEW.zoom * (e.deltaY > 0 ? 1.08 : 1 / 1.08)); }, { passive: false });
  canvas.addEventListener('dblclick', () => { VIEW.pan.x = VIEW.pan.z = 0; });
  addEventListener('keydown', e => { if (e.code === 'Equal' || e.code === 'NumpadAdd') setZoom(VIEW.zoom / 1.1); if (e.code === 'Minus' || e.code === 'NumpadSubtract') setZoom(VIEW.zoom * 1.1); });
}
// la vista vuelve sola al personaje cuando camina
export function viewTick(dt, moving) { if (VIEW.dragging || !moving) return; const k = Math.min(1, dt * 2.5); VIEW.pan.x -= VIEW.pan.x * k; VIEW.pan.z -= VIEW.pan.z * k; }
