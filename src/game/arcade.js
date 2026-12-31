// Máquinas del Arcade: juegos clásicos con diseño propio (culebrita, defensores espaciales, rompe-ladrillos, tenis retro y bloques que caen).
// Se juegan con el joystick o las flechas, A para la acción y B para salir.
import { $, clamp } from '../core/util.js';
import { pushH, popH } from '../ui/ui.js';
import { sfx } from '../core/audio.js';
import { axis } from './input.js';

export const ARCADE = [
  { id: 'snake', n: 'Culebrita', c: '#38d39f', d: 'Come frutas y crece sin chocar.' },
  { id: 'invaders', n: 'Defensores Gatunos', c: '#ff5fa8', d: 'Bartolo defiende la Tierra de los blobs del espacio.' },
  { id: 'bricks', n: 'Rompe-ladrillos', c: '#3fb6ff', d: 'Haz rebotar la pelota y rompe todos los ladrillos.' },
  { id: 'pong', n: 'Tenis Retro', c: '#ffd34d', d: 'El primero en llegar a 5 puntos gana.' },
  { id: 'blocks', n: 'Bloques Caídos', c: '#b78cff', d: 'Completa filas con las piezas que caen.' },
];

const PIX = '"Press Start 2P", "Courier New", monospace';
export function arcadeGame(id) {
  return new Promise(res => {
    const c = $('c2'); c.classList.add('on'); document.body.classList.add('arcade');
    const dpr = Math.min(2, devicePixelRatio || 1); c.width = innerWidth * dpr; c.height = innerHeight * dpr; const x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0);
    const W = innerWidth, H = innerHeight;
    // pantalla de la máquina: 4:3 centrada
    const sh = Math.min(H * .86, W * .62 * 3 / 4), sw = sh * 4 / 3, sx = (W - sw) / 2, sy = (H - sh) / 2;
    const G = GAMES[id](); let done = false, last = performance.now(), over = 0, best = +(localStorage.getItem('vsr_hi_' + id) || 0);
    const q = []; // botones pulsados
    const h = b => { if (b === 'b') { finish(); return; } q.push(b); };
    pushH(h);
    c.onpointerdown = e => { const px = (e.clientX - sx) / sw, py = (e.clientY - sy) / sh; if (G.tap) G.tap(px, py); else q.push('a'); };
    function finish() { if (done) return; done = true; popH(h); c.classList.remove('on'); document.body.classList.remove('arcade'); c.onpointerdown = null; x.clearRect(0, 0, W, H); if (G.score > best) localStorage.setItem('vsr_hi_' + id, G.score); res({ score: G.score, ratio: clamp(G.score / G.goal, 0, 1) }); }
    const frame = now => {
      if (done) return; const dt = Math.min(.05, (now - last) / 1000); last = now;
      const ax = axis();
      if (!G.over) { G.step(dt, ax, q.splice(0)); } else { over += dt; if (q.splice(0).includes('a') && over > .8) { finish(); return; } }
      // marco de la máquina
      x.fillStyle = '#120c24'; x.fillRect(0, 0, W, H);
      x.fillStyle = ARCADE.find(a => a.id === id).c; x.globalAlpha = .25; x.fillRect(sx - 14, sy - 14, sw + 28, sh + 28); x.globalAlpha = 1;
      x.save(); x.beginPath(); x.rect(sx, sy, sw, sh); x.clip(); x.translate(sx, sy); x.scale(sw / 320, sh / 240);
      x.fillStyle = '#05040c'; x.fillRect(0, 0, 320, 240);
      G.draw(x);
      // líneas de barrido (estilo pantalla antigua)
      x.fillStyle = '#ffffff08'; for (let y = 0; y < 240; y += 3) x.fillRect(0, y, 320, 1);
      x.restore();
      x.font = `${Math.round(sh / 22)}px ${PIX}`; x.textBaseline = 'top'; x.fillStyle = '#fff'; x.textAlign = 'left';
      x.fillText(`PUNTOS ${G.score}`, sx, sy - sh / 14); x.textAlign = 'right'; x.fillText(`RÉCORD ${Math.max(best, G.score)}`, sx + sw, sy - sh / 14);
      x.textAlign = 'center'; x.font = `${Math.round(sh / 30)}px ${PIX}`; x.fillStyle = '#ffffffaa'; x.fillText(G.over ? 'A: salir' : (G.help || 'Joystick: mover · A: acción · B: salir'), W / 2, sy + sh + 8);
      if (G.over) { x.fillStyle = '#000a'; x.fillRect(sx, sy + sh * .38, sw, sh * .24); x.fillStyle = G.win ? '#ffd34d' : '#ff6b8a'; x.font = `${Math.round(sh / 14)}px ${PIX}`; x.fillText(G.win ? '¡GANASTE!' : 'FIN DEL JUEGO', W / 2, sy + sh * .43); }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
}

const dirOf = (ax, b) => { for (const k of b) if (['up', 'down', 'left', 'right'].includes(k)) return k; if (Math.abs(ax.x) > .5 || Math.abs(ax.y) > .5) return Math.abs(ax.x) > Math.abs(ax.y) ? (ax.x > 0 ? 'right' : 'left') : (ax.y > 0 ? 'down' : 'up'); return null; };
const px = (x, col, X, Y, w, h) => { x.fillStyle = col; x.fillRect(Math.round(X), Math.round(Y), w, h); };
function txt(x, s, X, Y, size, col) { x.font = `${size}px ${PIX}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = col; x.fillText(s, X, Y); }

const GAMES = {
  /* ---- Culebrita ---- */
  snake() {
    const C = 16, R = 15, cs = 20, sn = [[5, 7], [4, 7], [3, 7]]; let d = [1, 0], nd = d, t = 0, food = null, sp = .16;
    const place = () => { do food = [Math.floor(Math.random() * C), Math.floor(Math.random() * (R - 3)) + 1]; while (sn.some(s => s[0] === food[0] && s[1] === food[1])); };
    place();
    return { score: 0, goal: 250, help: 'Joystick: girar · B: salir',
      step(dt, ax, b) { const k = dirOf(ax, b); const m = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[k]; if (m && (m[0] !== -d[0] || m[1] !== -d[1])) nd = m;
        t += dt; if (t < sp) return; t = 0; d = nd; const hd = [sn[0][0] + d[0], sn[0][1] + d[1]];
        if (hd[0] < 0 || hd[1] < 1 || hd[0] >= C || hd[1] >= R - 2 || sn.some(s => s[0] === hd[0] && s[1] === hd[1])) { this.over = 1; sfx('miss'); return; }
        sn.unshift(hd); if (hd[0] === food[0] && hd[1] === food[1]) { this.score += 10; sp = Math.max(.07, sp - .006); sfx('coin'); place(); } else sn.pop(); },
      draw(x) { for (let i = 0; i < C; i++) for (let j = 1; j < R - 2; j++) if ((i + j) % 2) px(x, '#0c1a14', i * cs, j * cs - 4, cs, cs);
        px(x, '#ff5f6b', food[0] * cs + 4, food[1] * cs, cs - 8, cs - 8); px(x, '#6bd06b', food[0] * cs + 9, food[1] * cs - 6, 3, 6);
        sn.forEach((s, i) => px(x, i ? (i % 2 ? '#38d39f' : '#2fb37c') : '#a8ffd8', s[0] * cs + 1, s[1] * cs - 3, cs - 2, cs - 2));
        px(x, '#111', sn[0][0] * cs + 5, sn[0][1] * cs + 2, 3, 3); px(x, '#111', sn[0][0] * cs + 12, sn[0][1] * cs + 2, 3, 3); } };
  },
  /* ---- Defensores Gatunos (disparos fijos) ---- */
  invaders() {
    let pxp = 160, shots = [], bombs = [], inv = [], dir = 1, sp = 14, lives = 3, wave = 1, cd = 0, anim = 0, inv0 = 0;
    const spawn = () => { inv = []; for (let r = 0; r < 4; r++) for (let c = 0; c < 8; c++) inv.push({ x: 40 + c * 30, y: 30 + r * 22, r, alive: 1 }); sp = 12 + wave * 4; };
    spawn(); const stars = Array.from({ length: 40 }, () => [Math.random() * 320, Math.random() * 240]);
    return { score: 0, goal: 600,
      step(dt, ax, b) { anim += dt; inv0 = Math.max(0, inv0 - dt); pxp = clamp(pxp + ax.x * 150 * dt, 12, 308); cd -= dt;
        if (b.includes('a') && cd <= 0 && shots.length < 3) { shots.push({ x: pxp, y: 212 }); cd = .28; sfx('blip'); }
        for (const s of shots) s.y -= 260 * dt; shots = shots.filter(s => s.y > 0);
        const live = inv.filter(i => i.alive); let edge = false; for (const i of live) { i.x += dir * sp * dt; if (i.x < 10 || i.x > 310) edge = true; }
        if (edge) { dir *= -1; for (const i of live) i.y += 8; }
        if (Math.random() < dt * (.8 + wave * .3) && live.length) { const sh = live[Math.floor(Math.random() * live.length)]; bombs.push({ x: sh.x, y: sh.y + 8 }); }
        for (const bb of bombs) bb.y += 110 * dt; bombs = bombs.filter(bb => bb.y < 240);
        for (const s of shots) for (const i of live) if (i.alive && Math.abs(s.x - i.x) < 11 && Math.abs(s.y - i.y) < 9) { i.alive = 0; s.y = -9; this.score += (4 - i.r) * 10; sp += 1.2; sfx('coin'); }
        for (const bb of bombs) if (!inv0 && Math.abs(bb.x - pxp) < 12 && bb.y > 205 && bb.y < 225) { bb.y = 999; lives--; inv0 = 1.5; sfx('miss'); if (lives <= 0) this.over = 1; }
        if (live.some(i => i.alive && i.y > 200)) this.over = 1;
        if (!inv.some(i => i.alive)) { wave++; this.score += 100; spawn(); sfx('get'); } },
      draw(x) { for (const [a, b] of stars) px(x, '#ffffff55', a, b, 1, 1);
        const cols = ['#ff5fa8', '#b78cff', '#5ff0ff', '#38d39f'];
        for (const i of inv) if (i.alive) { const f = Math.floor(anim * 3) % 2; px(x, cols[i.r], i.x - 9, i.y - 6, 18, 10); px(x, '#05040c', i.x - 5, i.y - 3, 3, 3); px(x, '#05040c', i.x + 2, i.y - 3, 3, 3); px(x, cols[i.r], i.x - 10 + (f ? 2 : 0), i.y + 4, 4, 4); px(x, cols[i.r], i.x + 6 - (f ? 2 : 0), i.y + 4, 4, 4); }
        if (!(inv0 && Math.floor(inv0 * 10) % 2)) { px(x, '#a08462', pxp - 10, 210, 20, 10); px(x, '#a08462', pxp - 10, 205, 5, 5); px(x, '#a08462', pxp + 5, 205, 5, 5); px(x, '#5ff0ff', pxp - 2, 200, 4, 6); px(x, '#111', pxp - 6, 213, 2, 2); px(x, '#111', pxp + 4, 213, 2, 2); }
        for (const s of shots) px(x, '#ffd34d', s.x - 1, s.y, 2, 7); for (const bb of bombs) px(x, '#ff6b6b', bb.x - 2, bb.y, 4, 6);
        for (let k = 0; k < lives; k++) px(x, '#ff5fa8', 8 + k * 12, 228, 8, 6); txt(x, `OLA ${wave}`, 280, 232, 8, '#fff'); } };
  },
  /* ---- Rompe-ladrillos ---- */
  bricks() {
    let pad = 160, bx = 160, by = 190, vx = 90, vy = -140, stuck = true, lives = 3, level = 1, br = [];
    const build = () => { br = []; for (let r = 0; r < 6; r++) for (let c = 0; c < 10; c++) if (level < 2 || (r + c) % 4) br.push({ x: 10 + c * 30, y: 24 + r * 12, r, hp: r < level - 1 ? 2 : 1 }); };
    build(); const cols = ['#ff5f6b', '#ff9a5c', '#ffd34d', '#38d39f', '#3fb6ff', '#b78cff'];
    return { score: 0, goal: 700,
      step(dt, ax, b) { pad = clamp(pad + ax.x * 220 * dt, 22, 298);
        if (stuck) { bx = pad; by = 212; if (b.includes('a') || b.includes('up')) { stuck = false; vx = (Math.random() - .5) * 160; vy = -150 - level * 10; sfx('blip'); } return; }
        bx += vx * dt; by += vy * dt; if (bx < 4 || bx > 316) { vx *= -1; bx = clamp(bx, 4, 316); } if (by < 4) { vy = Math.abs(vy); }
        if (by > 214 && by < 222 && Math.abs(bx - pad) < 24 && vy > 0) { vy = -Math.abs(vy) * 1.02; vx = (bx - pad) * 7; sfx('blip'); }
        if (by > 240) { lives--; stuck = true; sfx('miss'); if (lives <= 0) this.over = 1; }
        for (const k of br) if (k.hp > 0 && bx > k.x && bx < k.x + 28 && by > k.y && by < k.y + 10) { k.hp--; vy *= -1; if (!k.hp) this.score += 10 * (6 - k.r); sfx('coin'); break; }
        if (!br.some(k => k.hp > 0)) { level++; this.score += 150; build(); stuck = true; sfx('get'); } },
      draw(x) { for (const k of br) if (k.hp > 0) { px(x, cols[k.r], k.x, k.y, 28, 10); px(x, '#ffffff55', k.x, k.y, 28, 2); if (k.hp > 1) px(x, '#00000055', k.x + 10, k.y + 3, 8, 4); }
        px(x, '#e8e8ff', pad - 22, 216, 44, 6); px(x, '#ff5fa8', pad - 22, 216, 6, 6); px(x, '#ff5fa8', pad + 16, 216, 6, 6); px(x, '#fff', bx - 3, by - 3, 6, 6);
        for (let k = 0; k < lives; k++) px(x, '#fff', 8 + k * 10, 230, 6, 6); if (stuck) txt(x, 'A: LANZAR', 160, 150, 10, '#ffd34d'); } };
  },
  /* ---- Tenis Retro ---- */
  pong() {
    let py = 120, cy = 120, bx = 160, by = 120, vx = -140, vy = 60, me = 0, cpu = 0, wait = 1;
    const serve = d => { bx = 160; by = 120; vx = 140 * d; vy = (Math.random() - .5) * 140; wait = .8; };
    return { score: 0, goal: 500, help: 'Joystick: subir y bajar · B: salir',
      step(dt, ax, b) { py = clamp(py + ax.y * 200 * dt, 24, 216);
        cy += clamp(by - cy, -110 * dt * (1 + me * .08), 110 * dt * (1 + me * .08)); cy = clamp(cy, 24, 216);
        if (wait > 0) { wait -= dt; return; }
        bx += vx * dt; by += vy * dt; if (by < 4 || by > 236) vy *= -1;
        if (bx < 20 && bx > 10 && Math.abs(by - py) < 22 && vx < 0) { vx = Math.abs(vx) * 1.06; vy = (by - py) * 6; sfx('blip'); this.score += 10; }
        if (bx > 300 && bx < 310 && Math.abs(by - cy) < 22 && vx > 0) { vx = -Math.abs(vx) * 1.04; vy = (by - cy) * 6; sfx('blip'); }
        if (bx < 0) { cpu++; sfx('miss'); serve(1); } if (bx > 320) { me++; this.score += 100; sfx('coin'); serve(-1); }
        if (me >= 5) { this.over = 1; this.win = 1; this.score += 200; } else if (cpu >= 5) this.over = 1; },
      draw(x) { for (let y = 0; y < 240; y += 12) px(x, '#ffffff44', 159, y, 2, 6); txt(x, String(me), 120, 24, 20, '#fff'); txt(x, String(cpu), 200, 24, 20, '#fff');
        px(x, '#ffd34d', 10, py - 20, 6, 40); px(x, '#ff5fa8', 304, cy - 20, 6, 40); px(x, '#fff', bx - 3, by - 3, 6, 6); } };
  },
  /* ---- Bloques Caídos ---- */
  blocks() {
    const CW = 10, CH = 20, cs = 11, ox = 105, oy = 10, grid = Array.from({ length: CH }, () => Array(CW).fill(0));
    const SH = [[[1, 1, 1, 1]], [[1, 1], [1, 1]], [[0, 1, 0], [1, 1, 1]], [[1, 0, 0], [1, 1, 1]], [[0, 0, 1], [1, 1, 1]], [[1, 1, 0], [0, 1, 1]], [[0, 1, 1], [1, 1, 0]]];
    const cols = ['', '#5ff0ff', '#ffd34d', '#b78cff', '#3f7aff', '#ff9a5c', '#ff5f6b', '#38d39f'];
    let cur, nxt = Math.floor(Math.random() * 7), t = 0, sp = .6, lines = 0, das = 0;
    const rot = m => m[0].map((_, i) => m.map(r => r[i]).reverse());
    const fits = (m, X, Y) => m.every((r, j) => r.every((v, i) => !v || (X + i >= 0 && X + i < CW && Y + j < CH && (Y + j < 0 || !grid[Y + j][X + i]))));
    const newP = () => { const k = nxt; nxt = Math.floor(Math.random() * 7); cur = { m: SH[k], k: k + 1, x: 3, y: -1 }; if (!fits(cur.m, cur.x, cur.y + 1)) return false; return true; };
    newP();
    return { score: 0, goal: 800, help: 'Joystick: mover/bajar · A: girar · B: salir',
      step(dt, ax, b) {
        for (const k of b) { if (k === 'left' && fits(cur.m, cur.x - 1, cur.y)) { cur.x--; das = .25; } if (k === 'right' && fits(cur.m, cur.x + 1, cur.y)) { cur.x++; das = .25; } if (k === 'a' || k === 'up') { const r = rot(cur.m); for (const dx of [0, -1, 1, -2, 2]) if (fits(r, cur.x + dx, cur.y)) { cur.m = r; cur.x += dx; sfx('blip'); break; } } }
        das -= dt; if (das <= 0 && Math.abs(ax.x) > .6) { const d = Math.sign(ax.x); if (fits(cur.m, cur.x + d, cur.y)) cur.x += d; das = .12; }
        t += dt * (ax.y > .6 || b.includes('down') ? 8 : 1); if (t < sp) return; t = 0;
        if (fits(cur.m, cur.x, cur.y + 1)) { cur.y++; return; }
        cur.m.forEach((r, j) => r.forEach((v, i) => { if (v && cur.y + j >= 0) grid[cur.y + j][cur.x + i] = cur.k; }));
        if (cur.y < 0) { this.over = 1; sfx('miss'); return; }
        let n = 0; for (let j = CH - 1; j >= 0; j--) if (grid[j].every(v => v)) { grid.splice(j, 1); grid.unshift(Array(CW).fill(0)); n++; j++; }
        if (n) { lines += n; this.score += [0, 40, 100, 300, 800][n]; sp = Math.max(.12, .6 - lines * .02); sfx(n > 1 ? 'perfect' : 'coin'); }
        if (!newP()) { this.over = 1; sfx('miss'); } },
      draw(x) { px(x, '#1a1430', ox - 2, oy - 2, CW * cs + 4, CH * cs + 4); px(x, '#05040c', ox, oy, CW * cs, CH * cs);
        const cell = (i, j, k) => { px(x, cols[k], ox + i * cs, oy + j * cs, cs - 1, cs - 1); px(x, '#ffffff44', ox + i * cs, oy + j * cs, cs - 1, 2); };
        grid.forEach((r, j) => r.forEach((v, i) => v && cell(i, j, v)));
        let gy = cur.y; while (fits(cur.m, cur.x, gy + 1)) gy++; cur.m.forEach((r, j) => r.forEach((v, i) => { if (v && gy + j >= 0) { x.strokeStyle = cols[cur.k] + '88'; x.strokeRect(ox + (cur.x + i) * cs + .5, oy + (gy + j) * cs + .5, cs - 2, cs - 2); } }));
        cur.m.forEach((r, j) => r.forEach((v, i) => v && cur.y + j >= 0 && cell(cur.x + i, cur.y + j, cur.k)));
        txt(x, 'SIGUE', 265, 30, 8, '#fff'); SH[nxt].forEach((r, j) => r.forEach((v, i) => v && px(x, cols[nxt + 1], 245 + i * 10, 45 + j * 10, 9, 9)));
        txt(x, 'FILAS', 265, 110, 8, '#fff'); txt(x, String(lines), 265, 126, 12, '#ffd34d'); } };
  },
};
