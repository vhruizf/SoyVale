// Juego en línea: un jugador comparte un código de su partida y otro se une. Avanzan juntos la historia.
// Conexión directa entre teléfonos (WebRTC) usando el servidor público gratuito de PeerJS para encontrarse.
import * as THREE from 'three';
import { Peer } from 'peerjs';
import { S } from '../core/state.js';
import { NETS, playerLook, pc, PCS } from './people.js';
import { makeHuman, makeAnimal, animate } from '../render/chars.js';
import { addActor, removeActor } from '../render/engine.js';
import { W } from './sim.js';
import { LOCK, realObjective, curCh, CHAPTERS } from './story.js';

export const NET = { peer: null, conn: null, role: null, code: null, status: 'off', remote: null, onEvent: null, lastMain: '', lastSide: '', t: 0, shareSide: true, sleepMe: false, sleepRemote: false };
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const PREFIX = 'soyvale-luna-';
const emit = (type, data) => NET.onEvent && NET.onEvent(type, data);
export function peerOpts() {
  let o = {}; try { o = JSON.parse(localStorage.getItem('vsr_peer') || '{}'); } catch { o = {}; }
  return { debug: 0, config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }] }, ...o };
}
const mainKey = m => m.ch * 1000 + m.step;
function snapshot() {
  return { main: S.main, side: S.side, obj: realObjective(), shareSide: NET.shareSide };
}
let UID = () => null; export const setUidFn = f => { UID = f; };
function me() { const P = pc(); return { pc: S.pc, name: P.short || P.name, look: P.animal ? null : playerLook(), animal: P.animal || null, col: P.col || null, uid: UID() }; }
const setStatus = st => { NET.status = st; emit('status'); };
const remember = () => { S.flags.netLast = { code: NET.code, role: NET.role, name: NET.remote?.who?.name || S.flags.netLast?.name || '', uid: NET.remote?.who?.uid || S.flags.netLast?.uid || null }; };

/* ---------- conexión ---------- */
// crear partida (con un código nuevo o el mismo de antes para reconectar)
export function host(code) {
  return new Promise((res, rej) => {
    leave(false); code = code || Array.from({ length: 6 }, () => ABC[Math.floor(Math.random() * ABC.length)]).join('');
    NET.role = 'host'; NET.code = code; setStatus('connecting'); openHostPeer(res, rej);
  });
}
function openHostPeer(res, rej) {
  const peer = new Peer(PREFIX + NET.code, peerOpts()); NET.peer = peer;
  peer.on('open', () => { if (NET.status !== 'online') setStatus('waiting'); remember(); res && res(NET.code); res = null; });
  peer.on('connection', c => { if (NET.conn && NET.conn.open) { c.on('open', () => { c.send({ t: 'full' }); setTimeout(() => c.close(), 300); }); return; } bind(c); });
  peer.on('error', e => {
    if (e.type === 'unavailable-id') { setTimeout(() => { if (NET.role === 'host' && NET.peer === peer) { try { peer.destroy(); } catch { /* */ } openHostPeer(); } }, 4000); return; } // el código antiguo aún no se libera
    if (rej) { rej(e); rej = null; emit('error', e.type || String(e)); setStatus('off'); NET.role = null; }
  });
  peer.on('disconnected', () => { if (NET.role === 'host' && NET.peer === peer) setTimeout(() => { try { if (!peer.destroyed) peer.reconnect(); } catch { /* */ } }, 1500); });
}
// unirse con un código (reintenta solo si se corta)
export function join(code) {
  return new Promise((res, rej) => {
    leave(false); code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (code.length !== 6) { rej(new Error('code')); return; }
    NET.role = 'guest'; NET.code = code; setStatus('connecting');
    let done = false; const to = setTimeout(() => { if (!done) { done = true; emit('error', 'timeout'); leave(false); rej(new Error('timeout')); } }, 20000);
    guestConnect(() => { if (!done) { done = true; clearTimeout(to); res(); } }, e => { if (!done) { done = true; clearTimeout(to); emit('error', e.type || String(e)); leave(false); rej(e); } });
  });
}
function guestConnect(ok, fail) {
  const go = () => { const c = NET.peer.connect(PREFIX + NET.code, { reliable: true }); bind(c, ok); };
  if (NET.peer && !NET.peer.destroyed && NET.peer.open) { go(); return; }
  try { NET.peer?.destroy(); } catch { /* */ }
  const peer = new Peer(peerOpts()); NET.peer = peer;
  peer.on('open', go);
  peer.on('error', e => { if (fail) fail(e); });
  peer.on('disconnected', () => { setTimeout(() => { try { if (!peer.destroyed) peer.reconnect(); } catch { /* */ } }, 1500); });
}
// reconexión automática del invitado: reintenta cada 5 s durante 2 minutos
function startRetry() {
  if (NET.retry) return; const t0 = Date.now(); setStatus('reconnecting');
  const tick = () => {
    if (NET.status !== 'reconnecting') { NET.retry = null; return; }
    if (Date.now() - t0 > 120000) { NET.retry = null; setStatus('lost'); emit('lost'); return; }
    guestConnect(null, () => { }); NET.retry = setTimeout(tick, 5000);
  };
  tick();
}
// al volver a la app (Android pausa el juego en segundo plano)
export function wake() {
  if (NET.role === 'guest' && (NET.status === 'reconnecting' || (NET.status === 'online' && !(NET.conn && NET.conn.open)))) { clearTimeout(NET.retry); NET.retry = null; setStatus('reconnecting'); startRetry(); }
  if (NET.role === 'host' && NET.peer) { if (NET.peer.destroyed) openHostPeer(); else if (NET.peer.disconnected) try { NET.peer.reconnect(); } catch { /* */ } }
}
// salir: intencional = avisa al otro y no reconecta
export function leave(intentional = true) {
  if (intentional && NET.conn && NET.conn.open) try { NET.conn.send({ t: 'bye' }); } catch { /* */ }
  clearTimeout(NET.retry); NET.retry = null; const c = NET.conn, p = NET.peer; NET.conn = null; NET.peer = null;
  setTimeout(() => { try { c?.close(); } catch { /* */ } try { p?.destroy(); } catch { /* */ } }, intentional ? 250 : 0);
  NET.role = null; NET.rMain = null; NET.rSide = null; NET.sleepMe = NET.sleepRemote = false; dropRemote(); NETS.pc = null; setStatus('off');
}
function bind(c, onOpen) {
  c.on('open', () => {
    if (NET.conn && NET.conn !== c) try { NET.conn.close(); } catch { /* */ }
    NET.conn = c; clearTimeout(NET.retry); NET.retry = null; NET.lastWho = JSON.stringify(me()); NET.lastMain = ''; NET.lastSide = '';
    c.send({ t: 'hi', who: me(), snap: snapshot(), role: NET.role }); setStatus('online'); onOpen && onOpen();
  });
  c.on('data', d => { if (NET.conn === c) onData(d); });
  c.on('close', () => {
    if (NET.conn !== c) return; NET.conn = null; NET.rMain = null; NET.rSide = null; NET.sleepRemote = false; if (NET.remote?.o) NET.remote.o.visible = false;
    if (NET.byeGot) { NET.byeGot = false; return; }
    emit('drop');
    if (NET.role === 'guest') startRetry(); else if (NET.role === 'host') setStatus('waiting');
  });
  c.on('error', () => { });
}
export const send = d => { if (NET.conn && NET.conn.open) try { NET.conn.send(d); } catch { /* */ } };
export const online = () => NET.status === 'online' && !!(NET.conn && NET.conn.open);
export const isGuest = () => online() && NET.role === 'guest';

/* ---------- mensajes ---------- */
function onData(d) {
  if (!d || typeof d !== 'object') return;
  switch (d.t) {
    case 'full': emit('error', 'full'); leave(false); break;
    case 'hi': {
      const again = NET.remote?.who?.uid && NET.remote.who.uid === d.who.uid;
      NET.remote = { ...(NET.remote || {}), who: d.who, x: 0, y: 0, map: null }; NETS.pc = d.who.pc; buildRemote();
      if (d.snap) merge(d.snap, d.role === 'host'); remember();
      if (NET.role === 'host') send({ t: 'clk', d: S.day, m: S.min });
      emit(again ? 'rejoined' : 'joined', d.who); break;
    }
    case 'bye': NET.byeGot = true; emit('bye', NET.remote?.who?.name); if (NET.role === 'host') { dropRemote(); NETS.pc = null; NET.sleepRemote = false; setStatus('waiting'); } else leave(false); break;
    case 'who': if (NET.remote) { NET.remote.who = d.who; NETS.pc = d.who.pc; buildRemote(); emit('who', d.who); } break;
    case 'pos': if (NET.remote) { const r = NET.remote; r.map = d.m; r.tx = d.x; r.ty = d.y; r.dir = d.d; r.mode = d.mo; r.mv = d.v; if (r.x === 0 && r.y === 0) { r.x = d.x; r.y = d.y; } } break;
    case 'st': merge(d.snap, NET.role === 'guest'); break;
    case 'clk': if (NET.role === 'guest') { const dayCh = d.d !== S.day; S.day = d.d; S.min = d.m; if (dayCh) emit('newday'); } break; // reloj compartido: manda el anfitrión
    case 'zzz': NET.sleepRemote = !!d.on; emit('zzz', d.on); checkSleep(); break;
    case 'sleepNow': emit('sleepNow', d); break;
    case 'say': emit('say', d.text); if (NET.remote) NET.remote.bubble = { text: d.text, t: performance.now() }; break;
    case 'emote': emit('emote', d.e); if (NET.remote) NET.remote.bubble = { text: d.e, t: performance.now() }; break;
    case 'fadd': emit('fadd', d); break;
    case 'faddok': emit('faddok', d); break;
  }
}
// Cada uno juega su propia historia (y gana sus propios premios). Solo se guarda cuánto lleva el compañero,
// para que el que va adelantado espere.
function merge(sn, fromHost) {
  if (sn.main) { const before = NET.rMain ? mainKey(NET.rMain) : -1; NET.rMain = sn.main; NET.rObj = (sn.obj || '').replace(/\.$/, ''); if (mainKey(sn.main) > before && before >= 0) emit('partnerStep'); }
  if (sn.side) NET.rSide = sn.side;
  if (fromHost && typeof sn.shareSide === 'boolean') NET.shareSide = sn.shareSide;
}
/* ---------- dormir en línea: los dos se acuestan y pasan juntos al día siguiente ---------- */
export function wantSleep(on) { NET.sleepMe = !!on; send({ t: 'zzz', on: !!on }); checkSleep(); }
function checkSleep() {
  if (NET.role === 'host' && NET.sleepMe && NET.sleepRemote && online()) { NET.sleepMe = NET.sleepRemote = false; const msg = { t: 'sleepNow', day: S.day + 1 }; send(msg); emit('sleepNow', msg); }
}
export function forceSleepBoth() { const msg = { t: 'sleepNow', day: S.day + 1, force: 1 }; NET.sleepMe = NET.sleepRemote = false; send(msg); emit('sleepNow', msg); }
const rName = () => NET.remote?.who?.name || 'tu compañero';
export const partnerName = rName;
LOCK.main = () => {
  if (!online() || !NET.rMain || mainKey(S.main) <= mainKey(NET.rMain)) return null;
  const r = NET.rMain, ch = r.ch !== S.main.ch && CHAPTERS[r.ch] ? `cap. ${r.ch + 1}: ` : '';
  return { o: `⏳ Esperando a ${rName()}${NET.rObj ? ` (va en ${ch}${NET.rObj})` : ''}`, wait: 1 };
};
LOCK.side = q => {
  if (!online() || !NET.shareSide || !NET.rSide) return null;
  const my = S.side[q.id], r = NET.rSide[q.id]; const rr = !r ? -1 : r.st === 'done' ? 1e6 : (r.step || 0);
  if (!my || rr >= my.step) return null;
  return { o: r ? `⏳ Esperando a que ${rName()} avance en esta misión` : `⏳ ${rName()} también tiene que aceptar esta misión`, wait: 1 };
};
export const mainLocked = () => !!LOCK.main();
export function setShareSide(v) { NET.shareSide = !!v; send({ t: 'st', snap: snapshot() }); }
export function sayNet(text) { send({ t: 'say', text: String(text).slice(0, 120) }); }
export function emoteNet(e) { send({ t: 'emote', e }); }
export function whoChanged() { send({ t: 'who', who: me() }); }

/* ---------- cada cuadro ---------- */
export function netTick(dt) {
  if (!online() || !W.player) { if (NET.remote?.o) NET.remote.o.visible = false; return; }
  NET.t += dt; const p = W.player;
  if (NET.t >= .1) { NET.t = 0; send({ t: 'pos', m: W.map.id, x: +p.x.toFixed(2), y: +p.y.toFixed(2), d: +p.dir.toFixed(2), mo: p.mode, v: +(p.speed || 0).toFixed(1) }); }
  // avance de la historia: si cambió, se envía
  NET.ts = (NET.ts || 0) + dt; NET.th = (NET.th || 0) + dt; NET.tw = (NET.tw || 0) + dt;
  if (NET.ts >= .5) { NET.ts = 0; const m = JSON.stringify(S.main), s = JSON.stringify(S.side); if (m !== NET.lastMain || (NET.shareSide && s !== NET.lastSide)) { NET.lastMain = m; NET.lastSide = s; send({ t: 'st', snap: snapshot() }); } }
  if (NET.role === 'host' && NET.th >= 1) { NET.th = 0; send({ t: 'clk', d: S.day, m: S.min }); NET.tst = (NET.tst || 0) + 1; if (NET.tst >= 5) { NET.tst = 0; send({ t: 'st', snap: snapshot() }); } }
  if (NET.tw >= 2) { NET.tw = 0; const w = JSON.stringify(me()); if (w !== NET.lastWho) { if (NET.lastWho) send({ t: 'who', who: me() }); NET.lastWho = w; } } // cambió de ropa o de personaje
  const r = NET.remote; if (!r || !r.o) return;
  for (const k of ['o', 'tag', 'bub']) if (r[k] && !r[k].parent) addActor(r[k]); // al cambiar de mapa se limpia la escena
  const here = r.map === W.map.id; r.o.visible = here; if (r.tag) r.tag.visible = here; if (r.bub && !here) r.bub.visible = false; if (!here) return;
  if (r.tx != null) { const k = Math.min(1, dt * 10); if (Math.hypot(r.tx - r.x, r.ty - r.y) > 4) { r.x = r.tx; r.y = r.ty; } r.x += (r.tx - r.x) * k; r.y += (r.ty - r.y) * k; }
  const m = W.map, gx = Math.floor(r.x), gy = Math.floor(r.y), swim = r.mode === 'walk' && gx >= 0 && gy >= 0 && gx < m.w && gy < m.h && m.g[gy * m.w + gx] === 'water';
  r.o.position.set(r.x, swim ? (r.mv > .5 ? -.2 : -.55) + Math.sin(W.t * 3) * .04 : r.mode === 'skate' ? .12 : 0, r.y); r.o.rotation.y = r.dir || 0;
  animate(r.o, W.t, { speed: r.mv || 0, mode: swim ? 'swim' : r.mode === 'skate' ? 'skate' : (r.mv > 3.8 ? 'run' : 'walk') });
  if (r.tag) { r.tag.position.set(r.x, 2.25, r.y); r.tag.visible = true; }
  if (r.bub) { const b = r.bubble; const on = b && performance.now() - b.t < 4000; r.bub.visible = on; if (on) { if (r.bubTxt !== b.text) { r.bubTxt = b.text; r.bub.material.map = textSprite(b.text, '#ffffff', '#1a1030'); r.bub.material.needsUpdate = true; } r.bub.position.set(r.x, 2.7, r.y); } }
}
export function remoteNear(x, y, rad = 1.3) { const r = NET.remote; if (!online() || !r || !r.o || r.map !== W.map.id) return null; return Math.hypot(r.x - x, r.y - y) < rad ? r : null; }

/* ---------- avatar del otro jugador ---------- */
function textSprite(text, bg = '#ff5fa8', fg = '#ffffff') {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 512; c.height = 96;
  g.font = 'bold 44px system-ui, sans-serif'; const w = Math.min(500, g.measureText(text).width + 48);
  g.fillStyle = bg; g.beginPath(); g.roundRect((512 - w) / 2, 10, w, 76, 38); g.fill(); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 50, 470);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function dropRemote() { const r = NET.remote; if (!r) return; for (const k of ['o', 'tag', 'bub']) if (r[k]) removeActor(r[k]); NET.remote = null; }
function buildRemote() {
  const r = NET.remote; if (!r) return; for (const k of ['o', 'tag', 'bub']) if (r[k]) { removeActor(r[k]); r[k] = null; }
  const w = r.who || {}, P = PCS[w.pc] || {};
  r.o = w.animal ? makeAnimal(w.animal, w.col) : makeHuman(w.look || {}); if (w.animal) r.o.scale.setScalar(1.35); addActor(r.o);
  const mk = (tex, sx) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true })); s.scale.set(sx, sx * 96 / 512, 1); s.renderOrder = 10; addActor(s); return s; };
  r.tag = mk(textSprite('🌐 ' + (w.name || P.short || 'Amigo')), 2.3); r.bub = mk(textSprite('…', '#ffffff', '#1a1030'), 2.2); r.bub.visible = false;
}
