import { APP_VERSION } from '../version.js';
// Pantallas de inicio: sesión (Google o correo), partidas guardadas y elección de personaje.
import { $, el, esc } from '../core/util.js';
import { profiles, login, logout, removeProfile, currentProfile, slotInfo, deleteSlot, EMAIL_RE, importSave, setSlot } from '../core/state.js';
import { renderGoogleButton, googleMode, googleSignOut } from '../core/auth.js';
import { PCS, NAMES } from '../game/people.js';
import { drawPortrait, drawAnimalPortrait, pushH, popH } from './ui.js';
import { sfx, audioInit } from '../core/audio.js';

const box = () => $('screens');
function clear() { box().innerHTML = ''; }
const BG = '<div class="scr-bg"><i></i><i></i><i></i><i></i><i></i></div>';

export function loginScreen() {
  return new Promise(done => {
    clear(); const s = el('div', 'scr', box(), BG); const c = el('div', 'card', s);
    c.innerHTML = `<div class="logo sv"><b>Soy Vale<i>☾</i></b><span>Luna Edition</span><em class="ver">Versión ${APP_VERSION}</em></div><h2>Inicia sesión para guardar tu progreso</h2>`;
    const finish = pr => { sfx('get'); popH(h); done(pr); };
    const gbox = el('div', 'gbox', c); const err = el('div', 'err', c);
    const showErr = m => { err.textContent = m; };
    const gm = googleMode();
    if (gm) renderGoogleButton(gbox, u => { try { finish(login(u.email, u.name, u)); } catch (e) { showErr(e.message); } }, showErr);
    else gbox.innerHTML = '<button class="btn gbtn dis" id="gdis"><span class="g">G</span> Iniciar sesión con Google</button>';
    el('div', 'or', c, '<span>o con tu correo</span>');
    const f = el('form', 'frm', c, `<input id="lmail" type="email" inputmode="email" autocomplete="email" placeholder="tu.correo@gmail.com" required>
      <input id="lname" type="text" maxlength="18" placeholder="Tu nombre (opcional)">
      <button class="btn pink" type="submit">Entrar</button>`);
    f.onsubmit = e => { e.preventDefault(); audioInit(); const m = $('lmail').value.trim(); if (!EMAIL_RE.test(m)) { showErr('Escribe un correo válido, por ejemplo vale@gmail.com'); return; } try { finish(login(m, $('lname').value.trim())); } catch (x) { showErr(x.message); } };
    if ($('gdis')) $('gdis').onclick = () => showErr('El inicio con Google funciona en el APK de Android. En el navegador falta configurar el ID de cliente (ver config.js). Mientras tanto puedes entrar con tu correo de Gmail.');
    const P = profiles();
    if (P.list.length) {
      const l = el('div', 'profs', c, '<h4>Perfiles en este teléfono</h4>');
      for (const p of P.list.sort((a, b) => b.last - a.last)) {
        const r = el('div', 'prof', l, `<span class="av">${p.picture ? `<img src="${esc(p.picture)}" referrerpolicy="no-referrer">` : esc(p.name[0] || '?').toUpperCase()}</span><span class="pm"><b>${esc(p.name)}</b><small>${esc(p.email)}${p.verified ? ' · Google ✓' : ''}</small></span><span class="del" title="Borrar perfil">✕</span>`);
        r.onclick = e => { audioInit(); if (e.target.classList.contains('del')) { if (confirm('¿Borrar el perfil ' + p.email + ' y sus partidas de este teléfono?')) { removeProfile(p.email); r.remove(); } return; } finish(login(p.email)); };
      }
    }
    el('p', 'small', c, 'Tus partidas se guardan en este teléfono, separadas por correo.');
    const h = () => { }; pushH(h);
  });
}

export function slotScreen() {
  return new Promise(done => {
    clear(); const pr = currentProfile(); const s = el('div', 'scr', box(), BG); const c = el('div', 'card wide', s);
    c.innerHTML = `<div class="vline">Soy Vale · Luna Edition · Versión ${APP_VERSION}</div><div class="who">${pr.picture ? `<img src="${esc(pr.picture)}" referrerpolicy="no-referrer">` : ''}<span>Hola, <b>${esc(pr.name)}</b></span><small>${esc(pr.email)}</small></div><h2>Elige una partida</h2>`;
    const g = el('div', 'slots', c);
    let sel = 0; const items = [];
    for (let i = 0; i < 3; i++) {
      const inf = slotInfo(i); const it = el('div', 'slot', g);
      if (inf) { const p = PCS[inf.pc] || PCS.vale; it.innerHTML = `<canvas width="256" height="256"></canvas><b>${p.name}</b><small>Día ${inf.day} · Cap. ${inf.ch + 1}/24 · $${Math.floor(inf.money)}</small><small>${inf.saved ? new Date(inf.saved).toLocaleString('es') : ''}</small><span class="del">Borrar</span>`; (p.animal ? drawAnimalPortrait(it.querySelector('canvas').getContext('2d'), p.animal, p.col, 0, false, 0, '#c9b3ff') : drawPortrait(it.querySelector('canvas').getContext('2d'), p.look, 0, false, 0, '#c9b3ff')); }
      else it.innerHTML = `<div class="new">＋</div><b>Partida nueva</b><small>Espacio ${i + 1}</small>`;
      it.onclick = e => { audioInit(); if (e.target.classList.contains('del')) { if (confirm('¿Borrar esta partida?')) { deleteSlot(i); slotScreen().then(done); } return; } sfx('sel'); popH(h); setSlot(i); done({ slot: i, exists: !!inf }); };
      items.push(it);
    }
    const bar = el('div', 'row', c);
    const imp = el('button', 'btn ghost', bar, 'Importar partida'); const out = el('button', 'btn ghost', bar, 'Cambiar de cuenta');
    imp.onclick = () => { const f = document.createElement('input'); f.type = 'file'; f.accept = '.json,application/json'; f.onchange = () => { const r = new FileReader(); r.onload = () => { try { const fr = [0, 1, 2].find(i => !slotInfo(i)); if (fr === undefined) { alert('No hay espacios libres. Borra una partida primero.'); return; } setSlot(fr); importSave(r.result); slotScreen().then(done); } catch (e) { alert(e.message); } }; r.readAsText(f.files[0]); }; f.click(); };
    out.onclick = () => { googleSignOut(); logout(); popH(h); done({ logout: true }); };
    const h = b => { if (b === 'left' || b === 'up') sel = (sel + 2) % 3; else if (b === 'right' || b === 'down') sel = (sel + 1) % 3; else if (b === 'a') items[sel].click(); items.forEach((x, i) => x.classList.toggle('sel', i === sel)); };
    pushH(h); items[0].classList.add('sel');
  });
}

export function charScreen() {
  return new Promise(done => {
    clear(); const s = el('div', 'scr chsel', box(), BG);
    const top = el('div', 'sel-top', s, '<h1>¿Con quién quieres jugar?</h1>');
    const row = el('div', 'chars', s); const ids = ['vale', 'victor', 'luna', 'matteo', 'nina', 'simon', 'mama', 'papa', 'bartolo', 'merlina']; let sel = 0; const N = ids.length;
    const cards = ids.map((id, i) => { const p = PCS[id]; const c = el('div', 'c', row, `<canvas width="256" height="256"></canvas><b>${p.short}</b><small>${p.tag || (id === 'victor' ? 'Hermano de Vale' : id === 'luna' ? 'Patinadora estrella' : id === 'matteo' ? 'Rey de los giros' : 'La nueva del barrio')}</small>`); c.onclick = () => { if (sel === i) go(); else { sel = i; upd(); sfx('blip'); } }; return c; });
    const bot = el('div', 'sel-bottom', s, '<div class="nm"></div><div class="ds"></div>');
    const nav = el('div', 'sel-nav', s); const back = el('button', 'btn ghost', nav, '← Volver'); const ok = el('button', 'btn pink', nav, '¡Jugar!');
    let t0 = performance.now(), raf;
    const upd = () => { cards.forEach((c, i) => c.classList.toggle('sel', i === sel)); cards[sel].scrollIntoView({ block: 'nearest', inline: 'nearest' }); const p = PCS[ids[sel]]; bot.querySelector('.nm').textContent = p.name; bot.querySelector('.ds').textContent = p.desc; };
    const BGS = ['#ff9ccc', '#b7b9d6', '#8fd3ff', '#8fe0c8', '#a8c0ff', '#ffc890', '#ffb0b8', '#b0d8a0', '#e0c8a0', '#d0d0e0'];
    const draw = t => { cards.forEach((c, i) => { const P = PCS[ids[i]], cx = c.querySelector('canvas').getContext('2d'), mo = i === sel && Math.floor(t / 400) % 3 === 0 ? 1 : 0, bl = Math.floor((t + i * 700) / 120) % 28 === 0; if (P.animal) drawAnimalPortrait(cx, P.animal, P.col, mo, bl, t, BGS[i]); else drawPortrait(cx, P.look, mo, bl, t, BGS[i]); }); raf = requestAnimationFrame(draw); };
    const go = () => { cancelAnimationFrame(raf); popH(h); sfx('get'); done(ids[sel]); };
    back.onclick = () => { cancelAnimationFrame(raf); popH(h); done(null); }; ok.onclick = go;
    const h = b => { if (b === 'left' || b === 'up') { sel = (sel + N - 1) % N; upd(); sfx('blip'); } else if (b === 'right' || b === 'down') { sel = (sel + 1) % N; upd(); sfx('blip'); } else if (b === 'a') go(); else if (b === 'b') back.onclick(); };
    pushH(h); upd(); raf = requestAnimationFrame(draw);
  });
}
export function hideScreens() { clear(); }
