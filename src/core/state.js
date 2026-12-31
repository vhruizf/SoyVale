// Estado del juego, perfiles por correo y partidas guardadas en el teléfono (localStorage).
import { clamp } from './util.js';

export const VERSION = 5;
export const DEF = () => ({
  v: VERSION, pc: 'vale', day: 1, min: 7 * 60 + 30, money: 30, stars: 0,
  map: 'home', x: 8.5, y: 6.5, dir: 0,
  items: {}, hearts: {}, talked: {}, gifted: {}, flags: {}, met: {}, seen: {},
  needs: { e: 100, h: 70, f: 60, s: 50 },
  look: {}, outfit: {}, skating: false,
  plots: [0, 1, 2, 3, 4].map(() => ({ s: -1, w: 0 })), shells: [], harvest: 0,
  main: { ch: 0, step: 0, d: {} },
  side: {},          // id -> {st:'active'|'done', step, d}
  jobs: { delivery: 0, cafe: 0, fuel: 0, wash: 0, dogs: 0, tickets: 0, clerk: 0, ice: 0, busk: 0, cans: 0 },
  veh: { mode: 'walk', bike: null, car: null, rent: null },
  stats: { bike: 0, car: 0, scooter: 0, skate: 0, rides: 0, movies: 0, photos: [], npcsToday: {} },
  daily: null, sound: true, best: 0, played: 0, created: Date.now(),
});

export let S = DEF();
export const setS = v => { S = v; };

/* ---------- Perfiles (inicio de sesión con correo) ---------- */
const PKEY = 'vsr_profiles';
const ls = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch (e) { } },
};
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export function profiles() { try { return JSON.parse(ls.get(PKEY)) || { list: [], current: null }; } catch (e) { return { list: [], current: null }; } }
function saveProfiles(p) { ls.set(PKEY, JSON.stringify(p)); }
export function currentProfile() { const p = profiles(); return p.list.find(x => x.email === p.current) || null; }
export function login(email, name, extra = {}) {
  email = email.trim().toLowerCase();
  if (!EMAIL_RE.test(email)) throw new Error('Ese correo no parece válido');
  const p = profiles();
  let pr = p.list.find(x => x.email === email);
  if (!pr) { pr = { email, name: (name || email.split('@')[0]).slice(0, 18), created: Date.now(), last: Date.now(), google: /@(gmail|googlemail)\.com$/.test(email) }; p.list.push(pr); }
  if (extra.provider === 'google') { pr.verified = true; pr.google = true; if (extra.picture) pr.picture = extra.picture; }
  else { pr.last = Date.now(); if (name) pr.name = name.slice(0, 18); }
  p.current = email; saveProfiles(p); migrateLegacy(email); return pr;
}
export function logout() { const p = profiles(); p.current = null; saveProfiles(p); }
export function removeProfile(email) { const p = profiles(); p.list = p.list.filter(x => x.email !== email); if (p.current === email) p.current = null; saveProfiles(p); for (let i = 0; i < 3; i++) ls.del(slotKey(email, i)); }

/* ---------- Partidas: 3 espacios por perfil ---------- */
export let slot = 0;
export const setSlot = i => { slot = i; };
const slotKey = (email, i) => `vsr_save:${email}:${i}`;
export function slotInfo(i) {
  const pr = currentProfile(); if (!pr) return null;
  try { const d = JSON.parse(ls.get(slotKey(pr.email, i))); if (!d) return null; return { pc: d.pc, day: d.day, ch: d.main?.ch || 0, money: d.money, saved: d.saved || 0 }; } catch (e) { return null; }
}
export function loadSlot(i) {
  const pr = currentProfile(); if (!pr) return false;
  try {
    const d = JSON.parse(ls.get(slotKey(pr.email, i))); if (!d || d.v !== VERSION) return false;
    const base = DEF();
    S = Object.assign(base, d); S.needs = Object.assign(base.needs, d.needs); S.jobs = Object.assign(base.jobs, d.jobs);
    S.veh = Object.assign(base.veh, d.veh); S.stats = Object.assign(base.stats, d.stats); slot = i; return true;
  } catch (e) { return false; }
}
export function writeSave() {
  const pr = currentProfile(); if (!pr) return false;
  S.saved = Date.now(); return ls.set(slotKey(pr.email, slot), JSON.stringify(S));
}
export function deleteSlot(i) { const pr = currentProfile(); if (pr) ls.del(slotKey(pr.email, i)); }
export function exportSave() {
  const blob = new Blob([JSON.stringify({ game: 'valentina-sobre-ruedas', v: VERSION, save: S })], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `valentina_dia${S.day}.json`; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
export function importSave(text) {
  const d = JSON.parse(text); const s = d.save || d;
  if (!s || s.v !== VERSION) throw new Error('El archivo no es una partida de esta versión');
  S = Object.assign(DEF(), s); writeSave(); return true;
}
// Las partidas del juego anterior (v4, pixel art) no son compatibles: se recuerdan solo como dato.
function migrateLegacy(email) { const old = ls.get('valentina4'); if (old && !ls.get('vsr_legacy_note:' + email)) ls.set('vsr_legacy_note:' + email, '1'); }

/* ---------- Ayudantes de estado ---------- */
export const hour = () => Math.floor(S.min / 60);
export const has = k => (S.items[k] || 0) > 0;
export const hearts = id => Math.floor((S.hearts[id] || 0) / 10);
export const weekend = () => (S.day - 1) % 7 >= 5;
export const need = (k, d) => { S.needs[k] = clamp(S.needs[k] + d, 0, 100); };
export const DAYN = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
export const clock = () => { const h = hour(), m = Math.floor(S.min % 60 / 10) * 10; return `${h}:${String(m).padStart(2, '0')}`; };
export function nightLevel() { const h = S.min / 60; if (h < 5) return 1; if (h < 7) return 1 - (h - 5) / 2; if (h < 17.5) return 0; if (h < 20) return (h - 17.5) / 2.5; return 1; }
