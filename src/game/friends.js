// Amigos online: personas reales con las que ya jugaste en línea. Se ve quién tiene el juego abierto,
// se puede chatear (los mensajes quedan pendientes si el otro no está) e invitar a jugar.
// Cada teléfono queda "visible" para sus amigos con un identificador propio mientras el juego está abierto.
import { Peer } from 'peerjs';
import { currentProfile } from '../core/state.js';
import { peerOpts, setUidFn } from './net.js';

const PRE = 'soyvale-u-';
export const FR = { peer: null, conns: new Map(), email: null, onEvent: null, poll: null };
const emit = (t, d) => FR.onEvent && FR.onEvent(t, d);
const key = () => 'vsr_friends:' + (FR.email || '');
function load() { try { return JSON.parse(localStorage.getItem(key())) || { list: [], chats: {} }; } catch { return { list: [], chats: {} }; } }
let DB = { list: [], chats: {} };
const save = () => { try { localStorage.setItem(key(), JSON.stringify(DB)); } catch { /* */ } };
export function myUid() {
  const pr = currentProfile(); if (!pr) return null; const k = 'vsr_uid:' + pr.email; let u = localStorage.getItem(k);
  if (!u) { const A = 'abcdefghijkmnpqrstuvwxyz23456789'; u = Array.from({ length: 12 }, () => A[Math.floor(Math.random() * A.length)]).join(''); localStorage.setItem(k, u); }
  return u;
}
setUidFn(myUid);
let ME = () => ({ name: '', pc: '' }); export const setMeFn = f => { ME = f; };

export const friends = () => DB.list;
export const friendBy = uid => DB.list.find(f => f.uid === uid);
export const isFriend = uid => !!friendBy(uid);
export const isOn = uid => { const c = FR.conns.get(uid); return !!(c && c.open && c.ready); };
export const onlineCount = () => DB.list.filter(f => isOn(f.uid)).length;
export const chatOf = uid => (DB.chats[uid] = DB.chats[uid] || []);
export const unreadF = () => DB.list.reduce((a, f) => a + (f.unread || 0), 0);

export function addFriend(w) {
  if (!w || !w.uid || w.uid === myUid()) return; let f = friendBy(w.uid);
  if (!f) { f = { uid: w.uid, name: w.name, pc: w.pc, added: Date.now(), last: Date.now() }; DB.list.push(f); } else { f.name = w.name || f.name; f.pc = w.pc || f.pc; }
  save(); dial(w.uid); emit('list');
}
export function removeFriend(uid) { DB.list = DB.list.filter(f => f.uid !== uid); delete DB.chats[uid]; save(); const c = FR.conns.get(uid); FR.conns.delete(uid); try { c?.close(); } catch { /* */ } emit('list'); }

/* ---------- conexión con los amigos ---------- */
export function startFriends() {
  const pr = currentProfile(); if (!pr) return;
  if (FR.email === pr.email && FR.peer && !FR.peer.destroyed) { wakeFriends(); return; }
  stopFriends(); FR.email = pr.email; DB = load(); openPeer();
  FR.poll = setInterval(() => { for (const f of DB.list) if (!isOn(f.uid)) dial(f.uid); }, 20000);
}
export function stopFriends() { clearInterval(FR.poll); FR.poll = null; for (const c of FR.conns.values()) try { c.close(); } catch { /* */ } FR.conns.clear(); try { FR.peer?.destroy(); } catch { /* */ } FR.peer = null; }
function openPeer() {
  const uid = myUid(); if (!uid) return; const peer = new Peer(PRE + uid, peerOpts()); FR.peer = peer;
  peer.on('open', () => { for (const f of DB.list) dial(f.uid); emit('list'); });
  peer.on('connection', c => bindF(c));
  peer.on('error', e => {
    if (e.type === 'peer-unavailable') return; // ese amigo no tiene el juego abierto
    if (e.type === 'unavailable-id') { setTimeout(() => { if (FR.peer === peer) { try { peer.destroy(); } catch { /* */ } openPeer(); } }, 8000); }
  });
  peer.on('disconnected', () => setTimeout(() => { try { if (!peer.destroyed && FR.peer === peer) peer.reconnect(); } catch { /* */ } }, 2000));
}
export function wakeFriends() {
  if (!FR.email) return; if (!FR.peer || FR.peer.destroyed) { openPeer(); return; }
  if (FR.peer.disconnected) try { FR.peer.reconnect(); } catch { /* */ }
  for (const f of DB.list) if (!isOn(f.uid)) dial(f.uid);
}
function dial(uid) {
  if (!FR.peer || !FR.peer.open || isOn(uid)) return; const old = FR.conns.get(uid); if (old && !old.open && Date.now() - (old.t0 || 0) < 15000) return;
  const c = FR.peer.connect(PRE + uid, { reliable: true }); c.t0 = Date.now(); bindF(c, uid);
}
function bindF(c, uid0) {
  const uidOf = () => c.peer.slice(PRE.length) || uid0;
  c.on('open', () => { c.send({ t: 'fhi', uid: myUid(), ...ME() }); });
  c.on('data', d => onF(c, uidOf(), d));
  c.on('close', () => { const u = uidOf(); if (FR.conns.get(u) === c) { FR.conns.delete(u); const f = friendBy(u); if (f) { f.last = Date.now(); save(); } emit('list'); } });
  c.on('error', () => { });
  if (uid0) FR.conns.set(uid0, c);
}
function onF(c, uid, d) {
  if (!d || typeof d !== 'object') return;
  if (d.t === 'fhi') {
    const f = friendBy(uid); if (!f) { try { c.send({ t: 'fnotfriend' }); } catch { /* */ } setTimeout(() => c.close(), 300); return; } // solo amigos agregados
    const prev = FR.conns.get(uid); if (prev && prev !== c && prev.open && prev.ready) { if (myUid() < uid) { try { c.close(); } catch { /* */ } return; } try { prev.close(); } catch { /* */ } }
    FR.conns.set(uid, c); c.ready = true; f.name = d.name || f.name; f.pc = d.pc || f.pc; f.last = Date.now(); save();
    for (const m of chatOf(uid)) if (m.me && m.pend) c.send({ t: 'fmsg', id: m.id, text: m.t, at: m.at }); // entrega los pendientes
    emit('online', f); emit('list'); return;
  }
  if (!c.ready) return; const f = friendBy(uid); if (!f) return;
  switch (d.t) {
    case 'fmsg': { const l = chatOf(uid); if (!l.some(m => m.id === d.id && !m.me)) { l.push({ me: 0, t: String(d.text).slice(0, 200), at: d.at || Date.now(), id: d.id }); if (l.length > 80) l.splice(0, l.length - 80); f.unread = (f.unread || 0) + 1; save(); emit('msg', { f, text: d.text }); } c.send({ t: 'fack', id: d.id }); break; }
    case 'fack': { const m = chatOf(uid).find(x => x.id === d.id && x.me); if (m) { delete m.pend; save(); emit('chat', uid); } break; }
    case 'finvite': emit('invite', { f, code: d.code, fresh: !!d.fresh, auto: !!d.auto }); break;
    case 'faskjoin': emit('askjoin', { f }); break;
    case 'fnew': emit('newreq', { f }); break;
    case 'fnewok': emit('newok', { f }); break;
    case 'fno': emit('declined', { f, why: d.why }); break;
  }
}
const sendTo = (uid, d) => { const c = FR.conns.get(uid); if (c && c.open && c.ready) { try { c.send(d); return true; } catch { return false; } } return false; };
export function sendMsg(uid, text) {
  text = String(text || '').trim().slice(0, 200); if (!text) return; const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const m = { me: 1, t: text, at: Date.now(), id, pend: 1 }; const l = chatOf(uid); l.push(m); if (l.length > 80) l.splice(0, l.length - 80); save();
  if (!sendTo(uid, { t: 'fmsg', id, text, at: m.at })) dial(uid);
}
export const readChat = uid => { const f = friendBy(uid); if (f && f.unread) { f.unread = 0; save(); } };
export const sendInvite = (uid, code, o = {}) => sendTo(uid, { t: 'finvite', code, ...o });
export const askJoin = uid => sendTo(uid, { t: 'faskjoin' });
export const askNew = uid => sendTo(uid, { t: 'fnew' });
export const newOk = uid => sendTo(uid, { t: 'fnewok' });
export const decline = (uid, why) => sendTo(uid, { t: 'fno', why });
export function lastSeen(f) {
  if (isOn(f.uid)) return 'Conectado ahora'; const m = Math.round((Date.now() - (f.last || 0)) / 60000);
  return m < 2 ? 'Visto hace un momento' : m < 60 ? `Visto hace ${m} min` : m < 1440 ? `Visto hace ${Math.round(m / 60)} h` : `Visto hace ${Math.round(m / 1440)} días`;
}
