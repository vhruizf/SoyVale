// Arranque: pantallas de inicio → partida → bucle de juego a 60 FPS.
import { APP_VERSION } from './version.js';
import { NET, host, join, leave as netLeave, wake as netWake } from './game/net.js';
import { startFriends, wakeFriends, stopFriends } from './game/friends.js';
import { $, clamp } from './core/util.js';
import { S, setS, DEF, loadSlot, writeSave, nightLevel, currentProfile, slotInfo, setSlot } from './core/state.js';
import { audioInit, suspendAudio, playMusic, setVolume } from './core/audio.js';
import { buildAll, MAPS } from './world/maps.js';
import { initEngine, setWorld, frame, E } from './render/engine.js';
import { setPortraitResolver, setNameColor, renderPortrait, H, toast, uiWatch } from './ui/ui.js';
import { loginScreen, slotScreen, charScreen, hideScreens } from './ui/screens.js';
import { setupTouch, setPressHandler, axis, IN, applyCtl, setupView, viewTick, VIEW } from './game/input.js';
import { W, updatePlayer, updateNPCs, updateTraffic } from './game/sim.js';
import { G, enterMap, interact, pressB, phoneMenu, gameTick, hud, chapterCard, applyQuality, talkTo, TESTS } from './game/game.js';
import { PCS, pc, NPCS, LOOK, COLORS, playerLook } from './game/people.js';
import { CHAPTERS } from './game/story.js';

// La pantalla de carga se pinta primero; el trabajo pesado empieza en el cuadro siguiente.
const ltx = t => { const e = $('ltx'); if (e) e.textContent = t; };
const nextFrame = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
async function init() {
await nextFrame(); ltx('Construyendo las calles…');
buildAll();
await nextFrame(); ltx('Encendiendo las luces…');
initEngine($('gl'));
setupTouch(); setupView($('gl')); applyCtl(); addEventListener('resize', () => applyCtl());
setPortraitResolver(name => {
  if (name === pc().name || name === pc().short) return pc().animal ? { animal: pc().animal, col: pc().col, right: 1 } : { look: playerLook(), right: 1 };
  const n = NPCS.find(q => q.name === name); if (n) return n.animal ? { animal: n.animal, col: n.col } : { look: LOOK[n.look] };
  if (G.pedLooks[name]) return { look: G.pedLooks[name] };
  if (name === 'Merlina') return { animal: 'cat', col: 'tux' }; if (name === 'Mishi') return { animal: 'cat', col: '#f0a050' };
  return null;
});
setNameColor(name => COLORS[name] || (name === pc().name ? '#e05890' : '#7a4fd0'));

{ const sp = document.querySelector('#loader .logo span'); if (sp) sp.insertAdjacentHTML('afterend', `<em class="ver">Versión ${APP_VERSION}</em>`); }
let inGame = false;
setPressHandler(b => { if (!inGame) return; if (b === 'a') interact(); else if (b === 'b') pressB(); else if (b === 'start') phoneMenu(); });
window.onAppPause = () => { if (inGame) writeSave(); suspendAudio(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) window.onAppPause(); else { netWake(); wakeFriends(); } });

/* ---------- Bucle ---------- */
let last = performance.now() / 1000; const title = { x: 30, z: 30 };
function loop(now) {
  const t = now / 1000, dt = Math.min(.05, t - last); last = t;
  if (inGame && W.player) {
    const free = !G.busy && !H.length, ax = free ? axis() : { x: 0, y: 0, m: 0 }; updatePlayer(dt, ax, IN.run); updateNPCs(dt); updateTraffic(dt); gameTick(dt);
    viewTick(dt, ax.m > .2 || W.player.mode === 'car'); E.userZoom = VIEW.zoom; E.pan = VIEW.pan;
    const fo = W.ride ? { x: W.player.o.position.x, z: W.player.o.position.z - W.player.o.position.y * .75 } : { x: W.player.x, z: W.player.y }; // en la noria la cámara sube con el personaje
    frame(dt, t, fo, (S.min / 60) % 24, nightLevel(), {});
  } else if (E.world) {
    title.x = 44 + Math.sin(t * .05) * 22; title.z = 32 + Math.cos(t * .04) * 14; updateTraffic(dt); W.t += dt; W.frame++;
    frame(dt, t, title, 17.6, 0, { snap: 1 });
  }
  uiWatch(now); const uo = H.length > 0; if (uo !== document.body.classList.contains('ui-open')) document.body.classList.toggle('ui-open', uo);
  renderPortrait(now);
  requestAnimationFrame(loop);
}

/* ---------- Flujo de inicio ---------- */
async function boot0() { await bootWorld(); await nextFrame(); await nextFrame(); hideLoader(); await boot(true); }
async function bootWorld() { W.map = MAPS.ba; setWorld(MAPS.ba); W.player = { x: 44, y: 32, mode: 'walk' }; const { spawnTraffic } = await import('./game/sim.js'); spawnTraffic(); }
async function boot(already) {
  inGame = false; hideHUD(); if (!already) await bootWorld();
  for (; ;) {
    if (!currentProfile()) await loginScreen();
    const r = await slotScreen(); if (r.logout) { stopFriends(); continue; }
    if (r.exists && loadSlot(r.slot)) { hideScreens(); start(false); return; }
    const ch = await charScreen(); if (!ch) continue;
    const s = DEF(); s.pc = ch; s.map = PCS[ch].home; [s.x, s.y] = PCS[ch].spawn; s.money = 20; setS(s); writeSave(); hideScreens(); start(true); return;
  }
}
function hideHUD() { for (const id of ['hud', 'obj', 'veh', 'hint']) $(id).hidden = true; document.body.classList.remove('ingame'); }
async function start(isNew) {
  audioInit(); setVolume(S.sound !== false); applyQuality(); W.player = null;
  enterMap(S.map, S.x, S.y, { quiet: 1 }); inGame = true; document.body.classList.add('ingame'); hud();
  G.onQuit = () => { netLeave(true); inGame = false; boot(); };
  // partida nueva con un amigo online: usa un espacio libre y el mismo personaje
  G.newGame = async () => { writeSave(); let i = 0; while (i < 3 && slotInfo(i)) i++; if (i >= 3) return false; const ch = S.pc; const s = DEF(); s.pc = ch; s.map = PCS[ch].home; [s.x, s.y] = PCS[ch].spawn; s.money = 20; setSlot(i); setS(s); writeSave(); await start(true); return true; };
  startFriends();
  if (isNew) { await chapterCard(CHAPTERS[0]); toast('Muévete con el joystick o las flechas. A: hablar/usar · B: patines/vehículo · MENÚ: teléfono'); }
}
ltx('Levantando los edificios…'); await nextFrame();
requestAnimationFrame(loop);
await boot0();
}
function hideLoader() { const l = $('loader'); if (!l || l.classList.contains('out')) return; l.classList.add('out'); setTimeout(() => l.remove(), 700); }
init();
window.__game = { S: () => S, W, G, MAPS, enterMap, interact, pressB, phoneMenu, talkTo, E, NET, netHost: host, netJoin: join, ...TESTS };
void clamp; void playMusic;
