// Citas con amigos: se acuerdan por chat (lugar + hora) y el amigo va de verdad a ese lugar a esa hora.
import { S, hour } from '../core/state.js';

export const ACTS = [
  { id: 'patinar', n: 'patinar en Jam & Roller', place: 'Jam & Roller', e: '🛼', map: 'rink', x: 10.5, y: 9.2, h: [10, 21] },
  { id: 'cine', n: 'ir al cine', place: 'el cine', e: '🎬', map: 'cinema', x: 7.5, y: 7.2, h: [13, 22] },
  { id: 'helado', n: 'tomar helado', place: 'la heladería', e: '🍦', map: 'ice', x: 6.5, y: 6.2, h: [11, 21] },
  { id: 'mall', n: 'ir de compras al mall', place: 'el Centro Comercial', e: '🛍️', map: 'mall', x: 15.5, y: 10.8, h: [10, 21] },
  { id: 'parque', n: 'ir al parque de diversiones', place: 'el parque de diversiones', e: '🎢', map: 'ba', x: 71.5, y: 15.5, h: [10, 20] },
  { id: 'playa', n: 'ir a la playa', place: 'la playa de Costa del Sol', e: '🏖️', map: 'cds', x: 20.5, y: 15.5, h: [10, 19] },
  { id: 'plaza', n: 'pasear por la plaza', place: 'la plaza', e: '🌳', map: 'ba', x: 44.5, y: 30.5, h: [9, 21] },
];
export const actById = id => ACTS.find(a => a.id === id);
const now = () => S.day * 24 + hour();
export const fmtH = h => `${String(Math.floor(h) % 24).padStart(2, '0')}:00`;
export const whenTxt = d => `${d.day === S.day ? 'hoy' : d.day === S.day + 1 ? 'mañana' : `el día ${d.day}`} a las ${fmtH(d.h)}`;
export const dates = () => (S.dates = S.dates || []);
// cita vigente de un amigo (desde media hora antes hasta 2 horas después)
export function activeDate(fid) {
  const t = S.day * 24 + S.min / 60;
  return dates().find(d => d.fid === fid && d.st === 'ok' && t >= d.day * 24 + d.h - .5 && t <= d.day * 24 + d.h + 2);
}
export function slotFree(day, h) { return !dates().some(d => d.st === 'ok' && Math.abs((d.day * 24 + d.h) - (day * 24 + h)) < 2.5); }
// horarios posibles para proponer: dos de hoy (si alcanza) y dos de mañana, dentro del horario del lugar
export function slotsFor(act) {
  const out = [], t0 = S.day * 24 + S.min / 60;
  for (let h = Math.ceil(hour() + 1); h <= act.h[1] - 1 && out.length < 2; h += 2) if (h >= act.h[0]) out.push({ day: S.day, h });
  for (const h of [Math.max(act.h[0], 11), Math.min(act.h[1] - 1, 17)]) if (!out.some(o => o.day === S.day + 1 && o.h === h)) out.push({ day: S.day + 1, h });
  return out.filter(o => o.day * 24 + o.h > t0 + .5);
}
export function cleanup() { const t = S.day * 24 + S.min / 60; S.dates = dates().filter(d => d.st === 'ok' || d.st === 'offer' ? t <= d.day * 24 + d.h + 6 : t <= d.day * 24 + d.h + 30); }
