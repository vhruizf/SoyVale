// Minijuegos en 2D vectorial suave (canvas #c2): ritmo, precisión, memoria de pedidos, tapping y vuelto.
import { $, clamp, pick, shade } from '../core/util.js';
import { pushH, popH } from '../ui/ui.js';
import { sfx, playMusic, audioTime, TRACKS, hasAudio } from '../core/audio.js';

const cv = () => $('c2');
function open() { const c = cv(); c.classList.add('on'); c.width = innerWidth * Math.min(2, devicePixelRatio || 1); c.height = innerHeight * Math.min(2, devicePixelRatio || 1); const x = c.getContext('2d'); x.setTransform(c.width / innerWidth, 0, 0, c.height / innerHeight, 0, 0); return x; }
function close() { const c = cv(); c.classList.remove('on'); c.getContext('2d').clearRect(0, 0, c.width, c.height); c.onpointerdown = null; }
function bg(x, w, h, a = '#7a4fd0', b = '#ff5fa8') { const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, shade(a, -.2)); g.addColorStop(1, shade(b, -.25)); x.fillStyle = g; x.globalAlpha = .93; x.fillRect(0, 0, w, h); x.globalAlpha = 1; }
function txt(x, s, X, Y, size = 24, col = '#fff', al = 'center', w = 700) { x.font = `${w} ${size}px Fredoka, sans-serif`; x.textAlign = al; x.textBaseline = 'middle'; x.fillStyle = '#0005'; x.fillText(s, X + 1.5, Y + 2); x.fillStyle = col; x.fillText(s, X, Y); }
function rrect(x, X, Y, w, h, r, col) { x.fillStyle = col; x.beginPath(); x.roundRect(X, Y, w, h, r); x.fill(); }
const U = () => Math.min(innerWidth, innerHeight) / 100;

/* ---------- Ritmo: 4 carriles ---------- */
export function rhythmGame({ title = '¡Al ritmo!', track = 'rink', bars = 8, speed = 1, diff = 1 } = {}) {
  return new Promise(res => {
    const x = open(); const tr = TRACKS[track]; const sd = 60 / tr.bpm / 2; const t0 = (hasAudio() ? audioTime() : performance.now() / 1000) + 2.2;
    playMusic(track, hasAudio() ? t0 : undefined);
    const notes = []; const N = tr.len * Math.ceil(bars / 4);
    for (let i = 0; i < N; i++) { const L = tr.lead[i % tr.len]; if (L && (i % 2 === 0 || diff > 1.3)) notes.push({ t: t0 + i * sd, lane: Math.floor((L.f * 7) % 4), hit: 0 }); }
    let score = 0, combo = 0, best = 0, perfect = 0, judge = '', jt = 0, done = false; const lanesDn = [0, 0, 0, 0];
    const KEYS = ['left', 'down', 'up', 'right']; const now = () => hasAudio() ? audioTime() : performance.now() / 1000;
    const hit = lane => { lanesDn[lane] = now(); const tn = now(); let bestN = null, bd = .2; for (const n of notes) if (!n.hit && n.lane === lane) { const d = Math.abs(n.t - tn); if (d < bd) { bd = d; bestN = n; } } if (bestN) { bestN.hit = bd < .06 ? 2 : 1; score += bd < .06 ? 100 : 50; combo++; best = Math.max(best, combo); if (bd < .06) perfect++; judge = bd < .06 ? '¡Perfecto!' : '¡Bien!'; sfx(bd < .06 ? 'perfect' : 'good'); } else { combo = 0; judge = 'Uy...'; sfx('miss'); } jt = tn; };
    const h = b => { const i = KEYS.indexOf(b); if (i >= 0) hit(i); else if (b === 'a') hit(1); else if (b === 'b' && false) end(); };
    pushH(h);
    cv().onpointerdown = e => { const w = innerWidth, lw = Math.min(w * .8, 520), lx = (w - lw) / 2; const i = Math.floor((e.clientX - lx) / (lw / 4)); if (i >= 0 && i < 4) hit(i); };
    const end = () => { if (done) return; done = true; popH(h); close(); const total = notes.length * 100; res({ score, ratio: total ? score / total : 0, best, perfect }); };
    const draw = () => {
      if (done) return; const w = innerWidth, hh = innerHeight, tn = now(); bg(x, w, hh, '#3a2a7a', '#ff5fa8');
      const lw = Math.min(w * .8, 520), lx = (w - lw) / 2, hitY = hh * .82, cols = ['#ff5fa8', '#3fb6ff', '#38d39f', '#ffc93c'], ar = ['◀', '▼', '▲', '▶'];
      txt(x, title, w / 2, hh * .07, U() * 5); txt(x, `${score}`, w - 20, hh * .07, U() * 5, '#ffd34d', 'right');
      for (let i = 0; i < 4; i++) { rrect(x, lx + i * lw / 4 + 4, 0, lw / 4 - 8, hh, 14, '#ffffff10'); const pr = tn - lanesDn[i] < .12; x.beginPath(); x.arc(lx + (i + .5) * lw / 4, hitY, lw / 10, 0, 7); x.fillStyle = pr ? cols[i] : '#ffffff22'; x.fill(); x.lineWidth = 4; x.strokeStyle = cols[i]; x.stroke(); txt(x, ar[i], lx + (i + .5) * lw / 4, hitY, lw / 14); }
      for (const n of notes) { if (n.hit === 2 || n.hit === 1) continue; const dy = (n.t - tn) * hh * .55 * speed; const y = hitY - dy; if (y < -40 || y > hh + 40) { if (y > hh && !n.miss) { n.miss = 1; combo = 0; } continue; } x.beginPath(); x.arc(lx + (n.lane + .5) * lw / 4, y, lw / 12, 0, 7); x.fillStyle = cols[n.lane]; x.fill(); x.fillStyle = '#fff8'; x.beginPath(); x.arc(lx + (n.lane + .5) * lw / 4 - lw / 40, y - lw / 40, lw / 40, 0, 7); x.fill(); }
      if (tn - jt < .5) txt(x, judge, w / 2, hh * .5, U() * 7, judge === 'Uy...' ? '#ffb0b0' : '#fff6b0');
      if (combo > 3) txt(x, `combo ${combo}`, w / 2, hh * .58, U() * 4, '#bfe6ff');
      if (tn < t0) txt(x, String(Math.ceil(t0 - tn)), w / 2, hh * .4, U() * 14);
      if (notes.length && tn > notes[notes.length - 1].t + 1) { end(); return; }
      requestAnimationFrame(draw);
    };
    draw();
  });
}

/* ---------- Precisión: detener el indicador en la zona ---------- */
export function timingGame({ title, rounds = 3, zone = .18, speed = 1.2, label = 'Presiona A en la zona verde', color = '#38d39f', icon = '⛽' } = {}) {
  return new Promise(res => {
    const x = open(); let r = 0, pos = 0, dir = 1, results = [], center = .3 + Math.random() * .4, done = false, flash = 0, msg = '';
    const h = b => { if (b !== 'a') return; const d = Math.abs(pos - center); const ok = d < zone / 2; results.push(ok ? (d < zone / 6 ? 1 : .7) : 0); sfx(ok ? (d < zone / 6 ? 'perfect' : 'good') : 'miss'); msg = ok ? (d < zone / 6 ? '¡Perfecto!' : '¡Bien!') : 'Fuera...'; flash = performance.now(); r++; center = .2 + Math.random() * .6; if (r >= rounds) setTimeout(end, 600); };
    pushH(h); cv().onpointerdown = () => h('a');
    const end = () => { if (done) return; done = true; popH(h); close(); const s = results.reduce((a, b) => a + b, 0) / rounds; res({ ratio: s }); };
    let last = performance.now();
    const draw = t => { if (done) return; const dt = (t - last) / 1000; last = t; pos += dir * dt * speed * (1 + r * .25); if (pos > 1) { pos = 1; dir = -1; } if (pos < 0) { pos = 0; dir = 1; }
      const w = innerWidth, hh = innerHeight; bg(x, w, hh, '#1f6fb0', '#38d39f'); txt(x, title, w / 2, hh * .12, U() * 5.5); txt(x, label, w / 2, hh * .2, U() * 3.2, '#e8f8ff', 'center', 500);
      txt(x, icon, w / 2, hh * .38, U() * 14);
      const bw = Math.min(w * .8, 600), bx = (w - bw) / 2, by = hh * .6; rrect(x, bx, by, bw, 40, 20, '#ffffff33'); rrect(x, bx + (center - zone / 2) * bw, by, zone * bw, 40, 20, color); rrect(x, bx + (center - zone / 6) * bw, by, zone / 3 * bw, 40, 20, '#fff6b0');
      x.fillStyle = '#fff'; x.beginPath(); x.roundRect(bx + pos * bw - 6, by - 14, 12, 68, 6); x.fill();
      txt(x, `${Math.min(r + 1, rounds)} / ${rounds}`, w / 2, hh * .75, U() * 4); if (t - flash < 600) txt(x, msg, w / 2, hh * .5, U() * 6, '#fff6b0');
      requestAnimationFrame(draw); };
    requestAnimationFrame(draw);
  });
}

/* ---------- Memoria de pedidos (heladería, café, tienda) ---------- */
export function orderGame({ title, items, rounds = 3, len = 3, color = '#ff8fbd' } = {}) {
  return new Promise(res => {
    const x = open(); let r = 0, order = [], got = [], phase = 'show', t0 = performance.now(), ok = 0, done = false, sel = 0, msg = '', mt = 0;
    const newOrder = () => { order = Array.from({ length: Math.min(len + Math.floor(r / 2), 5) }, () => pick(items)); got = []; phase = 'show'; t0 = performance.now(); };
    newOrder();
    const choose = i => { if (phase !== 'pick') return; const it = items[i]; got.push(it); sfx('sel'); if (it !== order[got.length - 1]) { msg = 'Ese no era...'; mt = performance.now(); sfx('miss'); next(false); } else if (got.length === order.length) { msg = '¡Pedido perfecto!'; mt = performance.now(); sfx('coin'); next(true); } };
    const next = good => { if (good) ok++; r++; phase = 'wait'; setTimeout(() => { if (r >= rounds) end(); else newOrder(); }, 900); };
    const h = b => { if (b === 'left') sel = (sel + items.length - 1) % items.length; else if (b === 'right') sel = (sel + 1) % items.length; else if (b === 'up') sel = Math.max(0, sel - 4); else if (b === 'down') sel = Math.min(items.length - 1, sel + 4); else if (b === 'a') choose(sel); };
    pushH(h);
    const layout = () => { const w = innerWidth, hh = innerHeight, n = items.length, cols = Math.min(4, n), bw = Math.min(150, w * .2), gap = 12, gx = (w - cols * bw - (cols - 1) * gap) / 2; return items.map((it, i) => ({ x: gx + (i % cols) * (bw + gap), y: hh * .55 + Math.floor(i / cols) * (bw * .7 + gap), w: bw, h: bw * .7 })); };
    cv().onpointerdown = e => { layout().forEach((b, i) => { if (e.clientX > b.x && e.clientX < b.x + b.w && e.clientY > b.y && e.clientY < b.y + b.h) { sel = i; choose(i); } }); };
    const end = () => { if (done) return; done = true; popH(h); close(); res({ ratio: ok / rounds, ok }); };
    const draw = t => { if (done) return; const w = innerWidth, hh = innerHeight; bg(x, w, hh, color, '#ffd34d'); txt(x, title, w / 2, hh * .08, U() * 5.5);
      const showFor = 1400 + order.length * 500;
      if (phase === 'show' && t - t0 > showFor) phase = 'pick';
      rrect(x, w * .15, hh * .16, w * .7, hh * .3, 24, '#ffffffdd');
      txt(x, phase === 'show' ? 'Memoriza el pedido:' : phase === 'pick' ? `Arma el pedido (${got.length}/${order.length})` : '', w / 2, hh * .2, U() * 3.5, '#7a4fd0');
      const n = order.length; order.forEach((it, i) => { const cx = w / 2 + (i - (n - 1) / 2) * Math.min(120, w * .13); const show = phase === 'show' || i < got.length; txt(x, show ? it.e : '?', cx, hh * .32, U() * 8, '#000'); if (show) txt(x, it.n, cx, hh * .41, U() * 2.4, '#7a4fd0', 'center', 500); });
      layout().forEach((b, i) => { rrect(x, b.x, b.y, b.w, b.h, 18, i === sel ? '#ffffff' : '#ffffffaa'); if (i === sel) { x.strokeStyle = '#7a4fd0'; x.lineWidth = 4; x.beginPath(); x.roundRect(b.x, b.y, b.w, b.h, 18); x.stroke(); } txt(x, items[i].e, b.x + b.w / 2, b.y + b.h * .4, b.h * .42, '#000'); txt(x, items[i].n, b.x + b.w / 2, b.y + b.h * .8, b.h * .16, '#5a3a8a', 'center', 600); });
      txt(x, `Pedido ${Math.min(r + 1, rounds)} de ${rounds}`, w / 2, hh * .97, U() * 3); if (t - mt < 900) txt(x, msg, w / 2, hh * .49, U() * 5, '#fff');
      requestAnimationFrame(draw); };
    requestAnimationFrame(draw);
  });
}

/* ---------- Tapping (lavar autos, empujar, limpiar) ---------- */
export function mashGame({ title, label = '¡Presiona A muchas veces!', icon = '🧽', time = 6, need = 30 } = {}) {
  return new Promise(res => {
    const x = open(); let n = 0, t0 = performance.now(), done = false, pop = 0;
    const h = b => { if (b === 'a' || b === 'b') { n++; pop = performance.now(); if (n % 3 === 0) sfx('blip'); } }; pushH(h); cv().onpointerdown = () => h('a');
    const end = () => { if (done) return; done = true; popH(h); close(); res({ ratio: clamp(n / need, 0, 1), n }); };
    const draw = t => { if (done) return; const w = innerWidth, hh = innerHeight, el = (t - t0) / 1000; if (el > time) { end(); return; } bg(x, w, hh, '#3fb6ff', '#38d39f'); txt(x, title, w / 2, hh * .12, U() * 5.5); txt(x, label, w / 2, hh * .2, U() * 3.2, '#e8f8ff', 'center', 500);
      const s = 1 + Math.max(0, 1 - (t - pop) / 150) * .2; x.save(); x.translate(w / 2, hh * .45); x.scale(s, s); txt(x, icon, 0, 0, U() * 18); x.restore();
      for (let i = 0; i < Math.min(n, 30); i++) { x.globalAlpha = .5; x.fillStyle = '#fff'; x.beginPath(); x.arc(w / 2 + Math.sin(i * 2.3 + t / 300) * w * .25, hh * .45 + Math.cos(i * 1.7 + t / 400) * hh * .2, 6 + i % 5 * 3, 0, 7); x.fill(); x.globalAlpha = 1; }
      const bw = Math.min(w * .8, 600), bx = (w - bw) / 2; rrect(x, bx, hh * .75, bw, 30, 15, '#ffffff33'); rrect(x, bx, hh * .75, bw * clamp(n / need, 0, 1), 30, 15, '#ffd34d');
      txt(x, `${Math.ceil(time - el)} s`, w / 2, hh * .86, U() * 4); requestAnimationFrame(draw); };
    requestAnimationFrame(draw);
  });
}

/* ---------- Dar el vuelto ---------- */
export function changeGame({ title = 'Boletería', rounds = 3 } = {}) {
  return new Promise(res => {
    const x = open(); let r = 0, ok = 0, done = false, q, sel = 0, msg = '', mt = 0;
    const gen = () => { const price = [3, 4, 5, 6, 7, 8, 12, 15][Math.floor(Math.random() * 8)]; const paid = price < 10 ? (Math.random() < .5 ? 10 : 20) : 20; const ans = paid - price; const opts = new Set([ans]); while (opts.size < 4) opts.add(Math.max(1, ans + Math.floor(Math.random() * 7) - 3)); q = { price, paid, ans, opts: [...opts].sort(() => Math.random() - .5) }; sel = 0; };
    gen();
    const pickA = i => { const good = q.opts[i] === q.ans; if (good) { ok++; sfx('cash'); msg = '¡Correcto!'; } else { sfx('miss'); msg = `Era $${q.ans}`; } mt = performance.now(); r++; if (r >= rounds) setTimeout(end, 800); else gen(); };
    const h = b => { if (b === 'left' || b === 'up') sel = (sel + 3) % 4; else if (b === 'right' || b === 'down') sel = (sel + 1) % 4; else if (b === 'a') pickA(sel); }; pushH(h);
    const boxes = () => { const w = innerWidth, hh = innerHeight, bw = Math.min(140, w * .2); return [0, 1, 2, 3].map(i => ({ x: w / 2 + (i - 1.5) * (bw + 14) - bw / 2, y: hh * .62, w: bw, h: bw * .6 })); };
    cv().onpointerdown = e => boxes().forEach((b, i) => { if (e.clientX > b.x && e.clientX < b.x + b.w && e.clientY > b.y && e.clientY < b.y + b.h) pickA(i); });
    const end = () => { if (done) return; done = true; popH(h); close(); res({ ratio: ok / rounds, ok }); };
    const draw = t => { if (done) return; const w = innerWidth, hh = innerHeight; bg(x, w, hh, '#ffc93c', '#ff5fa8'); txt(x, title, w / 2, hh * .1, U() * 5.5);
      txt(x, `Entrada: $${q.price}`, w / 2, hh * .28, U() * 5); txt(x, `El cliente paga con $${q.paid}`, w / 2, hh * .38, U() * 4); txt(x, '¿Cuánto vuelto le das?', w / 2, hh * .5, U() * 3.5, '#fff6d8', 'center', 500);
      boxes().forEach((b, i) => { rrect(x, b.x, b.y, b.w, b.h, 16, i === sel ? '#fff' : '#ffffffaa'); txt(x, `$${q.opts[i]}`, b.x + b.w / 2, b.y + b.h / 2, b.h * .4, '#7a4fd0'); });
      if (t - mt < 800) txt(x, msg, w / 2, hh * .85, U() * 5); requestAnimationFrame(draw); };
    requestAnimationFrame(draw);
  });
}
