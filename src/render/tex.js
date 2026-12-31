// Texturas procedurales (canvas): suelo de la ciudad con grietas, ciclovías y pasos de cebra; fachadas; letreros.
import * as THREE from 'three';
import { hash, shade } from '../core/util.js';
import { gi } from '../world/maps.js';

const GC = {
  grass: '#7fd35a', flower: '#86d65e', path: '#ead7b5', side: '#dcd8d2', bike: '#3fae6a', road: '#5a5d66', cross: '#5a5d66', bikex: '#3fae6a',
  sand: '#f6dc9c', water: '#2aa6e0', plank: '#c89060', parking: '#686b74', gas: '#8a8d96', stone: '#efc9a4', towel: '#f6dc9c',
  floor: '#d9a26a', mat: '#a05060',
};
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
export function toTex(c, srgb = true, rep) {
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; } t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}
function speckle(x, X, Y, w, h, col, n, sz, seed, a = 1) { n = Math.ceil(n * w * h / 576); x.fillStyle = col; x.globalAlpha = a; for (let i = 0; i < n; i++) { const px = X + hash(i, seed, 1) * w, py = Y + hash(i, seed, 2) * h; x.fillRect(px, py, sz, sz); } x.globalAlpha = 1; }

/* ---------- Suelo exterior: una textura grande para todo el mapa ---------- */
export function groundTexture(m, P = 24, K = 1) {
  const W = m.w * P, H = m.h * P, c = canvas(Math.round(W * K), Math.round(H * K)), x = c.getContext('2d'); x.scale(K, K);
  const at = (i, j) => (i < 0 || j < 0 || i >= m.w || j >= m.h) ? null : m.g[gi(m, i, j)];
  for (let j = 0; j < m.h; j++) for (let i = 0; i < m.w; i++) {
    const t = at(i, j), X = i * P, Y = j * P, s = hash(i, j, 7);
    let col = GC[t] || '#7fd35a';
    if (t === 'grass' || t === 'flower') col = shade(col, (s - .5) * .12);
    x.fillStyle = col; x.fillRect(X, Y, P, P);
    if (t === 'grass' || t === 'flower') {
      speckle(x, X, Y, P, P, '#5fb845', 10, 2, i * 99 + j, .7); speckle(x, X, Y, P, P, '#a8e878', 6, 2, i * 77 + j, .7);
      if (t === 'flower') for (let k = 0; k < 6; k++) { x.fillStyle = ['#ff7ab8', '#ffd34d', '#ffffff', '#b78cff'][k % 4]; x.beginPath(); x.arc(X + hash(i, j, k + 20) * P, Y + hash(i, j, k + 40) * P, 2.2, 0, 7); x.fill(); }
    } else if (t === 'side' || t === 'stone' || t === 'path') {
      // baldosas + grietas
      const g = t === 'side' ? 12 : t === 'stone' ? 12 : 24; x.strokeStyle = shade(col, -.07); x.lineWidth = 1;
      for (let k = 0; k <= P; k += g) { x.beginPath(); x.moveTo(X + k, Y); x.lineTo(X + k, Y + P); x.moveTo(X, Y + k); x.lineTo(X + P, Y + k); x.stroke(); }
      speckle(x, X, Y, P, P, shade(col, -.08), 14, 1.5, i * 31 + j, .8);
      if (s < .22) { x.strokeStyle = shade(col, -.3); x.lineWidth = 1; x.beginPath(); let px = X + hash(i, j, 3) * P, py = Y + hash(i, j, 4) * P; x.moveTo(px, py); for (let k = 0; k < 4; k++) { px += (hash(i, j, k + 9) - .5) * 12; py += (hash(i, j, k + 19) - .5) * 12; x.lineTo(px, py); } x.stroke(); }
    } else if (t === 'road' || t === 'parking' || t === 'gas' || t === 'cross') {
      speckle(x, X, Y, P, P, '#6b6e78', 24, 1.5, i * 13 + j, .9); speckle(x, X, Y, P, P, '#4b4e56', 18, 1.5, i * 17 + j, .9);
      if (s < .12) { x.strokeStyle = '#3e4048'; x.lineWidth = 1.2; x.beginPath(); let px = X + hash(i, j, 5) * P, py = Y + hash(i, j, 6) * P; x.moveTo(px, py); for (let k = 0; k < 5; k++) { px += (hash(i, j, k + 29) - .5) * 14; py += (hash(i, j, k + 39) - .5) * 14; x.lineTo(px, py); } x.stroke(); }
      if (s > .93) { x.fillStyle = '#4a4c54'; x.beginPath(); x.ellipse(X + P / 2, Y + P / 2, P * .3, P * .18, s * 6, 0, 7); x.fill(); } // parche de asfalto
    } else if (t === 'bike' || t === 'bikex') {
      speckle(x, X, Y, P, P, '#56c07e', 14, 1.5, i * 5 + j, .8);
    } else if (t === 'sand' || t === 'towel') { speckle(x, X, Y, P, P, '#e8c880', 16, 2, i * 3 + j); speckle(x, X, Y, P, P, '#fff0c8', 8, 2, i * 11 + j); }
    else if (t === 'plank') { x.fillStyle = '#a87048'; for (let k = 0; k < P; k += 6) x.fillRect(X, Y + k, P, 1); }
    if (t === 'towel') { x.fillStyle = ['#ff7ab8', '#3fb6ff', '#ffd34d'][i % 3]; x.fillRect(X + 3, Y + 2, P - 6, P - 4); x.fillStyle = '#fff8'; for (let k = 4; k < P - 4; k += 6) x.fillRect(X + 3, Y + k, P - 6, 2); }
  }
  // marcas viales
  for (let j = 0; j < m.h; j++) for (let i = 0; i < m.w; i++) {
    const t = at(i, j), X = i * P, Y = j * P;
    if (t === 'road') {
      // línea central amarilla entre dos carriles
      const hor = at(i, j - 1) === 'road' && at(i, j + 1) !== 'road' || at(i, j + 1) === 'road' && at(i, j - 1) !== 'road';
      const ver = at(i - 1, j) === 'road' && at(i + 1, j) !== 'road' || at(i + 1, j) === 'road' && at(i - 1, j) !== 'road';
      const inter = (at(i, j - 1) === 'road' || at(i, j - 1) === 'cross') && (at(i - 1, j) === 'road' || at(i - 1, j) === 'cross') && (at(i + 1, j) === 'road' || at(i + 1, j) === 'cross') && (at(i, j + 1) === 'road' || at(i, j + 1) === 'cross');
      if (!inter) {
        x.fillStyle = '#ffd34d';
        if (at(i, j + 1) === 'road' && at(i, j - 1) !== 'road' && at(i - 1, j) === 'road' && at(i + 1, j) === 'road') x.fillRect(X, Y + P - 1.5, P, 3);
        else if (at(i + 1, j) === 'road' && at(i - 1, j) !== 'road' && at(i, j - 1) === 'road' && at(i, j + 1) === 'road') x.fillRect(X + P - 1.5, Y, 3, P);
      }
      void hor; void ver;
    }
    if (t === 'cross') {
      const horRoad = at(i - 1, j) === 'road' || at(i + 1, j) === 'road';
      x.fillStyle = '#f4f4f4'; for (let k = 2; k < P; k += 6) { if (horRoad) x.fillRect(X, Y + k, P, 3); else x.fillRect(X + k, Y, 3, P); }
    }
    if (t === 'bike' && (i + j) % 6 === 0) { // pictograma de bici
      x.strokeStyle = '#ffffffcc'; x.lineWidth = 1.5; const cx = X + P / 2, cy = Y + P / 2; x.beginPath(); x.arc(cx - 5, cy + 2, 3.5, 0, 7); x.moveTo(cx + 8.5, cy + 2); x.arc(cx + 5, cy + 2, 3.5, 0, 7); x.moveTo(cx - 5, cy + 2); x.lineTo(cx - 1, cy - 4); x.lineTo(cx + 5, cy + 2); x.moveTo(cx - 1, cy - 4); x.lineTo(cx + 3, cy - 4); x.stroke();
    }
    if (t === 'bikex') { x.fillStyle = '#ffffff99'; for (let k = 2; k < P; k += 8) { x.fillRect(X + k, Y + 1, 4, 2); x.fillRect(X + k, Y + P - 3, 4, 2); } }
    if (t === 'parking') { const up = at(i, j - 1); if (up !== 'parking') { x.fillStyle = '#f4f4f4'; x.fillRect(X, Y, 2, P * .8); } }
    if (t === 'side') { // bordillo
      x.fillStyle = '#b9b6b0'; const nb = [[0, -1], [0, 1], [-1, 0], [1, 0]];
      for (const [dx, dy] of nb) { const n = at(i + dx, j + dy); if (n === 'bike' || n === 'road' || n === 'bikex') { if (dy === -1) x.fillRect(X, Y, P, 3); if (dy === 1) x.fillRect(X, Y + P - 3, P, 3); if (dx === -1) x.fillRect(X, Y, 3, P); if (dx === 1) x.fillRect(X + P - 3, Y, 3, P); } }
    }
    if (t === 'bike') { x.fillStyle = '#ffffffaa'; const nb = [[0, -1], [0, 1], [-1, 0], [1, 0]]; for (const [dx, dy] of nb) { const n = at(i + dx, j + dy); if (n === 'road') { if (dy === -1) x.fillRect(X, Y, P, 2); if (dy === 1) x.fillRect(X, Y + P - 2, P, 2); if (dx === -1) x.fillRect(X, Y, 2, P); if (dx === 1) x.fillRect(X + P - 2, Y, 2, P); } } }
    if (t === 'water') { x.fillStyle = '#ffffff22'; for (let k = 0; k < 3; k++) x.fillRect(X + hash(i, j, k) * P, Y + hash(i, j, k + 5) * P, 6, 1.5); }
    // orilla: espuma
    if (t === 'sand' && at(i, j + 1) === 'water') { x.fillStyle = '#ffffffb0'; x.fillRect(X, Y + P - 4, P, 4); }
  }
  // luz indirecta "horneada": oclusión suave alrededor de edificios, árboles y muebles. Se dibuja en una capa
  // pequeña (4 px por casilla), se desenfoca una sola vez y se multiplica ampliada sobre el suelo.
  const A = 4, ac = canvas(m.w * A, m.h * A), ax = ac.getContext('2d'); ax.fillStyle = '#fff'; ax.fillRect(0, 0, ac.width, ac.height);
  ax.fillStyle = '#9a8fa6'; for (const b of m.bld) ax.fillRect((b.x - .15) * A, (b.y - .1) * A, (b.w + .3) * A, (b.h + .35) * A);
  ax.fillStyle = '#b0a8b8';
  for (let j = 0; j < m.h; j++) for (let i = 0; i < m.w; i++) { const o = m.o[gi(m, i, j)]; if (o === 'tree' || o === 'palm' || o === 'bush') { ax.beginPath(); ax.arc((i + .5) * A, (j + .55) * A, A * (o === 'bush' ? .45 : .6), 0, 7); ax.fill(); } }
  const bc = canvas(ac.width, ac.height), bx = bc.getContext('2d'); bx.filter = `blur(${A * .45}px)`; bx.drawImage(ac, 0, 0);
  x.save(); x.globalCompositeOperation = 'multiply'; x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(bc, 0, 0, W, H); x.restore();
  return toTex(c);
}

/* ---------- Suelos interiores (repetibles) ---------- */
export function floorTexture(f) {
  const P = 64, c = canvas(P, P), x = c.getContext('2d'), a = f.a, b = f.b || shade(a, -.1);
  x.fillStyle = a; x.fillRect(0, 0, P, P);
  if (f.t === 'wood') { for (let k = 0; k < 4; k++) { x.fillStyle = shade(a, (hash(k, 1) - .5) * .15); x.fillRect(0, k * 16, P, 15); x.fillStyle = shade(a, -.25); x.fillRect(0, k * 16 + 15, P, 1); x.fillRect((hash(k, 2) * P) | 0, k * 16, 1, 15); } speckle(x, 0, 0, P, P, shade(a, -.15), 30, 1, 3); }
  else if (f.t === 'check') { x.fillStyle = b; x.fillRect(0, 0, 32, 32); x.fillRect(32, 32, 32, 32); }
  else if (f.t === 'tile') { x.fillStyle = b; x.fillRect(0, 31, P, 2); x.fillRect(31, 0, 2, P); x.fillRect(0, 0, P, 1); x.fillRect(0, 0, 1, P); speckle(x, 0, 0, P, P, shade(a, -.05), 20, 2, 5); }
  else if (f.t === 'carpet') { speckle(x, 0, 0, P, P, b, 220, 2, 9, .6); speckle(x, 0, 0, P, P, shade(a, .15), 120, 1, 11); }
  else if (f.t === 'rink') { for (let k = 0; k < 8; k++) { x.fillStyle = k % 2 ? a : b; x.fillRect(k * 8, 0, 8, P); } x.fillStyle = '#ffffff30'; x.fillRect(0, 0, P, 2); }
  const t = toTex(c, true, true); return t;
}

/* ---------- Fachadas ---------- */
export function facadeTexture(b, floors, wTiles) {
  const PX = 64, W = Math.max(2, wTiles) * PX, H = floors * 90, c = canvas(W, H), x = c.getContext('2d');
  const wall = b.wall || '#f3e6d6';
  const gr = x.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, shade(wall, .08)); gr.addColorStop(1, shade(wall, -.06)); x.fillStyle = gr; x.fillRect(0, 0, W, H);
  speckle(x, 0, 0, W, H, shade(wall, -.06), W * H / 260, 2, 21);
  // líneas de piso
  x.fillStyle = shade(wall, -.12); for (let f = 1; f < floors; f++) x.fillRect(0, H - f * 90, W, 4);
  const glass = b.kind === 'mall' || b.kind === 'tower';
  for (let f = 0; f < floors; f++) {
    const y0 = H - (f + 1) * 90;
    const n = Math.max(1, Math.round(W / PX));
    for (let k = 0; k < n; k++) {
      const wx = k * (W / n) + (W / n) * .18, ww = (W / n) * .64;
      if (f === 0 && b.kind !== 'tower' && b.kind !== 'house') { // vitrina
        x.fillStyle = '#5b7fa8'; x.fillRect(wx - 4, y0 + 22, ww + 8, 60);
        const g2 = x.createLinearGradient(wx, y0 + 22, wx + ww, y0 + 82); g2.addColorStop(0, '#bfe6ff'); g2.addColorStop(.5, '#8fc4ea'); g2.addColorStop(1, '#d8f0ff'); x.fillStyle = g2; x.fillRect(wx, y0 + 26, ww, 52);
        x.fillStyle = '#ffffff55'; x.beginPath(); x.moveTo(wx + 6, y0 + 78); x.lineTo(wx + 22, y0 + 26); x.lineTo(wx + 32, y0 + 26); x.lineTo(wx + 16, y0 + 78); x.fill();
        continue;
      }
      x.fillStyle = shade(wall, -.25); x.fillRect(wx - 3, y0 + 16, ww + 6, 56);
      const lit = hash(k, f, b.x) < .35;
      const g2 = x.createLinearGradient(wx, y0 + 18, wx, y0 + 70); g2.addColorStop(0, glass ? '#a8dcff' : '#9fc9ec'); g2.addColorStop(1, glass ? '#6aa8dc' : '#7aa6cf'); x.fillStyle = g2; x.fillRect(wx, y0 + 19, ww, 50);
      if (lit) { x.fillStyle = '#fff4c4'; x.globalAlpha = .25; x.fillRect(wx, y0 + 19, ww, 50); x.globalAlpha = 1; }
      x.fillStyle = '#ffffff66'; x.fillRect(wx + 4, y0 + 22, ww * .25, 3);
      x.fillStyle = shade(wall, -.3); x.fillRect(wx + ww / 2 - 1, y0 + 19, 2, 50); x.fillRect(wx - 5, y0 + 70, ww + 10, 5);
      if (b.kind === 'house' || b.kind === 'tower') { // balcones/macetas
        if (hash(k, f, 9) < .4) { x.fillStyle = '#5fb845'; x.fillRect(wx, y0 + 64, ww, 6); x.fillStyle = '#ff7ab8'; x.fillRect(wx + 4, y0 + 62, 4, 4); x.fillRect(wx + ww - 10, y0 + 62, 4, 4); }
        if (b.kind === 'tower' && f > 0) { x.fillStyle = '#ffffffaa'; x.fillRect(wx - 6, y0 + 72, ww + 12, 3); for (let q = wx - 6; q < wx + ww + 6; q += 6) x.fillRect(q, y0 + 60, 1.5, 12); }
      }
    }
  }
  // manchas de humedad / óxido cerca del suelo
  x.globalAlpha = .18; x.fillStyle = '#5a4030'; for (let k = 0; k < W; k += 9) x.fillRect(k, H - 8 - hash(k, 3) * 10, 6, 14); x.globalAlpha = 1;
  return toTex(c);
}
export function labelTexture(text, bg, fg = '#ffffff', neon) {
  const c = canvas(512, 128), x = c.getContext('2d');
  if (bg) { x.fillStyle = bg; x.beginPath(); x.roundRect(4, 4, 504, 120, 30); x.fill(); }
  x.font = '700 64px Fredoka, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  let s = 64; while (x.measureText(text).width > 470 && s > 20) { s -= 4; x.font = `700 ${s}px Fredoka, sans-serif`; }
  if (neon) { x.shadowColor = fg; x.shadowBlur = 18; }
  x.fillStyle = fg; x.fillText(text, 256, 68); x.shadowBlur = 0;
  return toTex(c);
}
export function stripeTexture(a, b) { const c = canvas(64, 8), x = c.getContext('2d'); for (let k = 0; k < 8; k++) { x.fillStyle = k % 2 ? a : b; x.fillRect(k * 8, 0, 8, 8); } return toTex(c, true, true); }
// textura de tela / metal oxidado para detalles
export function rustTexture() { const c = canvas(64, 64), x = c.getContext('2d'); x.fillStyle = '#8c8f96'; x.fillRect(0, 0, 64, 64); speckle(x, 0, 0, 64, 64, '#a0522d', 80, 3, 41, .5); speckle(x, 0, 0, 64, 64, '#6b3a1e', 40, 2, 43, .6); speckle(x, 0, 0, 64, 64, '#b8bcc4', 60, 1, 47); return toTex(c, true, true); }
export function fabricTexture(col) { const c = canvas(32, 32), x = c.getContext('2d'); x.fillStyle = col; x.fillRect(0, 0, 32, 32); x.globalAlpha = .15; for (let k = 0; k < 32; k += 2) { x.fillStyle = k % 4 ? '#000' : '#fff'; x.fillRect(k, 0, 1, 32); x.fillRect(0, k, 32, 1); } x.globalAlpha = 1; return toTex(c, true, true); }
