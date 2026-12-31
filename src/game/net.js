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

export const NET = { peer: null, conn: null, role: null, code: null, status: 'off', remote: null, onEvent: null, lastMain: '', lastSide: '', t: 0, shareSide: true };
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const PREFIX = 'soyvale-luna-';
const emit = (type, data) => NET.onEvent && NET.onEvent(type, data);
function peerOpts() {
  let o = {}; try { o = JSON.parse(localStorage.getItem('vsr_peer') || '{}'); } catch { o = {}; }
  return { debug: 0, config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }] }, ...o };
}
const mainKey = m => m.ch * 1000 + m.step;
function snapshot() {
  return { main: S.main, side: S.side, obj: realObjective(), day: S.day, min: S.min, shareSide: NET.shareSide };
}
function me() { const P = pc(); return { pc: S.pc, name: P.short || P.name, look: P.animal ? null : playerLook(), animal: P.animal || null, col: P.col || null }; }

/* ---------- conexión ---------- */
export function host() {
  return new Promise((res, rej) => {
    leave(); const code = Array.from({ length: 6 }, () => ABC[Math.floor(Math.random() * ABC.length)]).join('');
    NET.status = 'connecting'; NET.role = 'host'; NET.code = code;
    const peer = new Peer(PREFIX + code, peerOpts()); NET.peer = peer;
    peer.on('open', () => { NET.status = 'waiting'; emit('status'); res(code); });
    peer.on('connection', c => { if (NET.conn && NET.conn.open) { c.on('open', () => { c.send({ t: 'full' }); setTimeout(() => c.close(), 300); }); return; } bind(c); });
    peer.on('error', e => { NET.status = 'error'; emit('error', e.type || String(e)); rej(e); });
    peer.on('disconnected', () => { if (NET.status !== 'off') try { peer.reconnect(); } catch { /* */ } });
  });
}
export function join(code) {
  return new Promise((res, rej) => {
    leave(); code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (code.length !== 6) { rej(new Error('code')); return; }
    NET.status = 'connecting'; NET.role = 'guest'; NET.code = code;
    const peer = new Peer(peerOpts()); NET.peer = peer; let done = false;
    const to = setTimeout(() => { if (!done) { done = true; emit('error', 'timeout'); leave(); rej(new Error('timeout')); } }, 20000);
    peer.on('open', () => { const c = peer.connect(PREFIX + code, { reliable: true }); bind(c, () => { if (!done) { done = true; clearTimeout(to); res(); } }); });
    peer.on('error', e => { if (!done) { done = true; clearTimeout(to); rej(e); } NET.status = 'error'; emit('error', e.type || String(e)); });
  });
}
export function leave() {
  try { NET.conn?.close(); } catch { /* */ } try { NET.peer?.destroy(); } catch { /* */ }
  NET.conn = null; NET.peer = null; NET.status = 'off'; NET.role = null; dropRemote(); NETS.pc = null; emit('status');
}
function bind(c, onOpen) {
  c.on('open', () => {
    NET.conn = c; NET.status = 'online'; NET.lastWho = JSON.stringify(me()); c.send({ t: 'hi', who: me(), snap: snapshot(), role: NET.role }); emit('status'); onOpen && onOpen();
  });
  c.on('data', d => onData(d));
  c.on('close', () => { if (NET.conn === c) { NET.conn = null; NET.rMain = null; NET.rSide = null; dropRemote(); NETS.pc = null; NET.status = NET.role === 'host' ? 'waiting' : 'off'; emit('left'); emit('status'); } });
  c.on('error', () => { });
}
export const send = d => { if (NET.conn && NET.conn.open) try { NET.conn.send(d); } catch { /* */ } };
export const online = () => NET.status === 'online';

/* ---------- mensajes ---------- */
function onData(d) {
  if (!d || typeof d !== 'object') return;
  switch (d.t) {
    case 'full': emit('error', 'full'); leave(); break;
    case 'hi': {
      NET.remote = { ...(NET.remote || {}), who: d.who, x: 0, y: 0, map: null }; NETS.pc = d.who.pc; buildRemote();
      if (d.snap) merge(d.snap, d.role === 'host');
      emit('joined', d.who); break;
    }
    case 'who': if (NET.remote) { NET.remote.who = d.who; NETS.pc = d.who.pc; buildRemote(); emit('who', d.who); } break;
    case 'pos': if (NET.remote) { const r = NET.remote; r.map = d.m; r.tx = d.x; r.ty = d.y; r.dir = d.d; r.mode = d.mo; r.mv = d.v; if (r.x === 0 && r.y === 0) { r.x = d.x; r.y = d.y; } } break;
    case 'st': merge(d.snap, NET.role === 'guest'); break;
    case 'say': emit('say', d.text); if (NET.remote) NET.remote.bubble = { text: d.text, t: performance.now() }; break;
    case 'emote': emit('emote', d.e); if (NET.remote) NET.remote.bubble = { text: d.e, t: performance.now() }; break;
  }
}
// Cada uno juega su propia historia (y gana sus propios premios). Solo se guarda cuánto lleva el compañero,
// para que el que va adelantado espere. El reloj lo manda el anfitrión.
function merge(sn, fromHost) {
  if (sn.main) { const before = NET.rMain ? mainKey(NET.rMain) : -1; NET.rMain = sn.main; NET.rObj = (sn.obj || '').replace(/\.$/, ''); if (mainKey(sn.main) > before && before >= 0) emit('partnerStep'); }
  if (sn.side) NET.rSide = sn.side;
  if (fromHost && typeof sn.shareSide === 'boolean') NET.shareSide = sn.shareSide;
  if (fromHost && typeof sn.day === 'number' && (sn.day !== S.day || Math.abs(sn.min - S.min) > 20)) { S.day = sn.day; S.min = sn.min; emit('merged'); }
}
const rName = () => NET.remote?.who?.name || 'tu compañero';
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
  if (NET.role === 'host' && NET.th >= 5) { NET.th = 0; send({ t: 'st', snap: snapshot() }); }
  if (NET.tw >= 2) { NET.tw = 0; const w = JSON.stringify(me()); if (w !== NET.lastWho) { if (NET.lastWho) send({ t: 'who', who: me() }); NET.lastWho = w; } } // cambió de ropa o de personaje
  const r = NET.remote; if (!r || !r.o) return;
  for (const k of ['o', 'tag', 'bub']) if (r[k] && !r[k].parent) addActor(r[k]); // al cambiar de mapa se limpia la escena
  const here = r.map === W.map.id; r.o.visible = here; if (r.tag) r.tag.visible = here; if (r.bub && !here) r.bub.visible = false; if (!here) return;
  if (r.tx != null) { const k = Math.min(1, dt * 10); if (Math.hypot(r.tx - r.x, r.ty - r.y) > 4) { r.x = r.tx; r.y = r.ty; } r.x += (r.tx - r.x) * k; r.y += (r.ty - r.y) * k; }
  r.o.position.set(r.x, r.mode === 'skate' ? .12 : 0, r.y); r.o.rotation.y = r.dir || 0;
  animate(r.o, W.t, { speed: r.mv || 0, mode: r.mode === 'skate' ? 'skate' : (r.mv > 3.8 ? 'run' : 'walk') });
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
