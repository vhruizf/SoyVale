// Controlador del juego: mapas, puertas, conversaciones, misiones, tiendas, trabajos, vehículos, HUD y menú del teléfono.
import { S, hour, has, hearts, writeSave, clock, DAYN, nightLevel, currentProfile, exportSave, logout } from '../core/state.js';
import { $, clamp, pick, dist, esc, wait, hash } from '../core/util.js';
import { MAPS, gi, CAR_OK } from '../world/maps.js';
import { setWorld, addActor, removeActor, E } from '../render/engine.js';
import { makeCar, makeAnimal } from '../render/chars.js';
import { say, ask, choose, panel, toast, banner, transition, hideDlg, H, pushH, popH } from '../ui/ui.js';
import { sfx, playMusic, setVolume } from '../core/audio.js';
import { W, spawnPlayer, spawnNPCs, spawnTraffic, spawnCans, setMode, front, npcNear, pedNear, nearObj, nearFurn, setMarker, clearMarker, refreshNPCs, rebuildPlayer, RENT, FUEL } from './sim.js';
import { NPCS, npcById, schedFor, pc, fmt, LINES, INTRO, EVENTS, GIFTS, NAMES, friends, COLORS, outfitsFor } from './people.js';
import { CHAPTERS, SIDE, R, curCh, curStep, objective, sideStep, activeSides, availSide, hintFor } from './story.js';
import { IT, SHOPS, SELLERS } from './items.js';
import { ctlPrefs, saveCtl, editCtl } from './input.js';
import { rhythmGame, orderGame, timingGame, mashGame, changeGame } from './mini.js';
import { ARCADE, arcadeGame } from './arcade.js';
import { reply, TOPICS, typeText, chatFriends, pushMsg, unreadTotal, spontaneous, chatName } from './chat.js';

export const G = { pedNames: {}, pedLooks: {}, busy: false, followers: [], parked: null, job: null, course: null, race: null, lastSave: 0, onQuit: null };
const nameOf = id => id === 'me' ? pc().short : (npcById(id)?.name || NAMES[id] || G.pedNames[id] || id);
const busy = async f => { if (G.busy) return; G.busy = true; try { return await f(); } finally { G.busy = false; W.talkNpc = null; W.talking = null; } };

/* ---------- Dinero, objetos, corazones ---------- */
export function addMoney(n) { S.money = Math.max(0, Math.round((S.money + n) * 100) / 100); if (n > 0) sfx('coin'); hud(); }
export function giveItem(k, n = 1) { S.items[k] = (S.items[k] || 0) + n; if (n > 0) toast(`${IT[k]?.e || '🎁'} ${IT[k]?.n || k}${n > 1 ? ' ×' + n : ''}`); }
export function takeItem(k, n = 1) { S.items[k] = Math.max(0, (S.items[k] || 0) - n); if (!S.items[k]) delete S.items[k]; }
function addHearts(id, n) { const b = hearts(id); S.hearts[id] = clamp((S.hearts[id] || 0) + n, 0, 100); if (hearts(id) > b) { sfx('heart'); toast(`♥ ${nameOf(id)}: ${hearts(id)} corazones`); if (b < 2 && hearts(id) >= 2 && chatFriends().includes(id)) { toast(`📱 ¡Ahora eres amig${pc().fem ? 'a' : 'o'} de ${nameOf(id)}! Pueden chatear por el celular.`); pushMsg(id, 0, '¡Hola! Te agregué a mis contactos 😊'); } } }
function reward(r = {}) { if (r.money) addMoney(r.money); if (r.item) giveItem(r.item, r.n || 1); if (r.stars) { S.stars += r.stars; toast(`⭐ +${r.stars} estrella${r.stars > 1 ? 's' : ''}`); } if (r.flag) S.flags[r.flag] = 1; if (r.hearts) for (const k in r.hearts) addHearts(R(k), r.hearts[k]); }

/* ---------- Mapas y puertas ---------- */
export function enterMap(id, x, y, opts = {}) {
  const m = MAPS[id]; S.map = id; S.x = x; S.y = y; W.map = m;
  if (m.indoor && !['walk', 'skate'].includes(S.veh.mode)) { if (S.veh.mode === 'scooter') endRent(true); S.veh.mode = 'walk'; }
  setWorld(m); spawnPlayer(); spawnNPCs(); spawnTraffic(); spawnCans(); spawnFollowers(); spawnParked();
  playMusic(m.music); if (!opts.quiet) banner(m.name); hud();
  if (Date.now() - G.lastSave > 30000) { writeSave(); G.lastSave = Date.now(); }
}
/* ---------- Horarios, días de cierre y feriados ---------- */
// Día de la semana: 0 = lunes … 6 = domingo. Los feriados se repiten en un ciclo de 28 días.
const dow = () => (S.day - 1) % 7;
const WEEK_CLOSED = { school: [5, 6], correo: [6], bikeshop: [6], hair: [0], music: [6], pets: [6], surf: [0] };
export const FESTS = [
  { d: 5, n: 'Feriado nacional', close: ['school', 'correo', 'bikeshop', 'hair', 'music'] },
  { d: 11, n: 'Fumigación anual', close: ['cinema'] },
  { d: 15, n: 'Fiesta privada de cumpleaños', close: ['rink'], from: 18 },
  { d: 19, n: 'Inventario', close: ['market', 'shop'] },
  { d: 26, n: 'Día del Patinaje (entrada libre)', close: [] },
];
export const festToday = () => FESTS.find(f => f.d === (S.day - 1) % 28 + 1);
const HOMES = ['home', 'homeL', 'homeM'];
const myHomeDoor = to => to === pc().home || (to === 'homeL' && pc().tower);
const doorTarget = to => (to === 'homeL' && pc().tower) ? pc().home : to;
const CAT = () => !!pc().animal;
const catNo = () => { toast('🐾 Los gatos no usan vehículos... ¡pero corren rapidísimo!'); };
const fmtH = h => `${h % 24}:00`;
// ¿Lo necesita una misión en curso? Entonces se ignoran días de cierre y feriados (nunca bloquear la historia).
function questNeeds(to) {
  const steps = [curStep(), ...activeSides().map(q => sideStep(q))].filter(Boolean);
  return steps.some(st => st.at?.map === to || (st.talk && schedFor(npcById(R(st.talk)) || {})?.map === to));
}
export function closedReason(b) {
  if (HOMES.includes(b.to)) { if (!myHomeDoor(b.to) && !S.flags['visit_' + b.to] && (hour() < 9 || hour() >= 21)) return 'Es muy tarde para visitar. Vuelve entre 9:00 y 21:00.'; return null; }
  const h = hour(), [a, c] = b.open || [0, 24], inHours = a < c ? h >= a && h < c : h >= a || h < c;
  if (!inHours) return `${b.n} está cerrado. Horario: ${fmtH(a)} a ${fmtH(c)}.`;
  if (questNeeds(b.to)) return null;
  const f = festToday(); if (f && f.close.includes(b.to) && h >= (f.from || 0)) return `${b.n} está cerrado hoy por ${f.n.toLowerCase()}.`;
  if ((WEEK_CLOSED[b.to] || []).includes(dow())) return `${b.n} cierra los ${DAYN[dow()].toLowerCase()}. Vuelve otro día.`;
  return null;
}
// La puerta es sólida: se entra empujando hacia ella desde la vereda (nunca se puede quedar a medio entrar).
function doorAhead() {
  const p = W.player, m = W.map; if (!p || !m.outdoor) return null;
  for (const b of m.bld) { const dx = b.x + b.door + .5, dy = b.y + b.h; if (Math.abs(p.x - dx) < .62 && p.y > dy && p.y - dy < .5) return b; }
  return null;
}
let lastWarp = '';
function checkWarps() {
  const p = W.player, m = W.map; if (!p || G.busy) return;
  const b = doorAhead();
  if (b && p.vy < -.6 && p.mode !== 'car' && W.t > (G.doorCool || 0)) {
    const why = closedReason(b);
    if (why) { if (W.t - (G.closedT || 0) > 2.5) { G.closedT = W.t; sfx('bump'); toast('🔒 ' + why); } return; }
    const to = doorTarget(b.to), r = MAPS[to]; sfx('door'); G.doorCool = W.t + 1.2; busy(() => transition(() => enterMap(to, r.ex + .5, r.h - 1.6), to !== b.to ? r.name : b.n)); return;
  }
  const k = Math.floor(p.x) + ',' + Math.floor(p.y); if (k === lastWarp) return; lastWarp = k;
  const w = m.warps[k]; if (!w) return;
  if (w.exit && m.out) { sfx('door'); const o = m.out; G.doorCool = W.t + 1.2; busy(() => transition(() => { enterMap(o.map, o.x, o.y + .3, { quiet: 1 }); W.player.dir = 0; W.player.vx = W.player.vy = 0; G.doorCool = W.t + 1.2; })); }
}
function checkEdges() {
  const p = W.player, m = W.map; if (!m.outdoor || !m.exits || G.busy) return;
  const e = p.x > m.w - .7 ? m.exits.e : p.x < .7 ? m.exits.w : null; if (!e) return;
  if (p.mode !== 'car') { if (!G.edgeT || W.t - G.edgeT > 3) { G.edgeT = W.t; toast(`Para ir a ${e.label} toma el bus en la terminal${S.veh.car ? ' o ve en auto' : ''}.`); } p.x = clamp(p.x, .8, m.w - .8); return; }
  if (S.veh.car.fuel < e.fuel) { toast(`El viaje a ${e.label} gasta ${e.fuel} L de bencina. ¡Carga primero!`); p.x = clamp(p.x, .8, m.w - .8); return; }
  busy(async () => { await transition(() => { S.veh.car.fuel -= e.fuel; S.min += e.hours * 60; const t = MAPS[e.to]; const lane = t.lanes.find(l => l.type === 'car' && l.axis === 'x' && l.dir === (e === m.exits.e ? 1 : -1)) || t.lanes[0]; const nx = e === m.exits.e ? 1.2 : t.w - 1.2; S.veh.car.pos = { map: e.to, x: nx, y: lane.c }; enterMap(e.to, nx, lane.c); setMode('car', true); }, `Viajando a ${e.label}...`, 900); });
}

/* ---------- Seguidores (gatos, perro del paseo) ---------- */
function spawnFollowers() {
  for (const f of G.followers) { removeActor(f.o); W.npcs = W.npcs.filter(n => n !== f); } G.followers = [];
  const add = (def, kind, col) => { const o = makeAnimal(kind, col); addActor(o); const n = { def, id: def.id, o, x: S.x - .8, y: S.y + .3, dir: 0, speed: 0, follow: 1, phase: 1, wr: 0 }; W.npcs.push(n); G.followers.push(n); };
  if (S.flags.merlinaFollow) add({ id: 'merlina_f', name: 'Merlina', animal: 'cat', col: 'tux' }, 'cat', 'tux');
  if (S.flags.mishiFollow) add({ id: 'mishi_f', name: 'Mishi', animal: 'cat', col: '#f0a050' }, 'cat', '#f0a050');
  if (G.job?.type === 'dogs') add({ id: 'dog_f', name: 'Perrito', animal: 'dog', col: '#e8d0a0' }, 'dog', '#e8d0a0');
  // Merlina no está en casa mientras está perdida
  if (S.flags.merlinaLost && !S.flags.merlinaFollow) { W.npcs = W.npcs.filter(n => { if (n.id === 'merlina') { removeActor(n.o); return false; } return true; }); if (S.map === 'ba' && curStep()?.at?.x === 70.5) { const o = makeAnimal('cat', 'tux'); addActor(o); const n = { def: { id: 'merlina_lost', name: 'Merlina', animal: 'cat', col: 'tux' }, id: 'merlina_lost', o, x: 70.5, y: 58.2, dir: Math.PI, speed: 0, wr: 0, phase: 2 }; o.position.set(n.x, 0, n.y); W.npcs.push(n); } }
  if (S.flags.mishiFollow || S.flags.mishiSafe) W.npcs = W.npcs.filter(n => { if (n.id === 'mishi') { removeActor(n.o); return false; } return true; });
}
function spawnParked() {
  if (G.parked) { removeActor(G.parked); G.parked = null; }
  const c = S.veh.car; if (!c || S.veh.mode === 'car') return; if (!c.pos) { const s = MAPS.ba.spots.carHome; c.pos = { map: 'ba', x: s[0], y: s[1] }; }
  if (c.pos.map !== S.map) return; const o = makeCar(c.c || '#e2655f'); o.position.set(c.pos.x, 0, c.pos.y); o.rotation.y = c.pos.r || 0; addActor(o); G.parked = o;
}

/* ---------- Conversaciones ---------- */
async function line(id, text) { W.talking = id === 'me' ? 'player' : id; await say(id === 'me' ? pc().name : nameOf(id), fmt(text)); }
async function lines(id, arr) { for (const t of arr) { if (Array.isArray(t)) await line(R(t[0]), t[1]); else await line(id, t); } }
function stepTargets(id) {
  const res = []; const s = curStep(); if (s && s.talk && R(s.talk) === id) res.push({ s, main: 1 });
  if (s && s.team && ['nina', 'simon', 'ambar', R('@m')].includes(id) && !S.main.d['team_' + id]) res.push({ s, team: 1 });
  for (const q of activeSides()) { const st = sideStep(q); if (st && st.talk && R(st.talk) === id) res.push({ s: st, q }); if (st && st.insp && ['marta', 'elena', 'nico'].includes(id) && !S.flags['insp_' + id]) res.push({ s: st, insp: 1, q }); }
  return res;
}
function needOk(n) { if (!n) return true; if (n.money && S.money < n.money) return false; if (n.item && (S.items[n.item] || 0) < (n.n || 1)) return false; if (n.item2 && !has(n.item2)) return false; return true; }
function takeNeed(n) { if (!n || !n.take) return; if (n.money) addMoney(-n.money); if (n.item) takeItem(n.item, n.n || 1); if (n.item2) takeItem(n.item2, 1); }
async function runTalkStep(id, t) {
  const s = t.s;
  if (t.team) { await line(id, pick(['¿Un equipo para el Nacional? ¡Cuenta conmigo!', '¡Obvio que sí! ¿Cuándo empezamos?', 'Hmm... está bien, pero yo elijo la música. ¡Es broma! Acepto.'])); S.main.d['team_' + id] = 1; sfx('heart'); return true; }
  if (t.insp) { await line(id, pick(LINES_INSP[id] || ['La ciudad tiene muchas historias.'])); S.flags['insp_' + id] = 1; toast('💡 Inspiración para Simón'); return true; }
  if (!needOk(s.need)) { await lines(id, s.wait || [s.need.money ? `Necesitas $${s.need.money}.` : `Necesito ${IT[s.need.item]?.n || 'algo'}${(s.need.n || 1) > 1 ? ' ×' + s.need.n : ''}.`]); return true; }
  await lines(id, s.say || []);
  if (s.mini) { for (; ;) { const r = await s.mini(); if (r.ratio >= (s.min || 0)) { if (r.ratio > .85) { S.stars++; toast('⭐ ¡Actuación perfecta!'); } break; } await lines(id, s.retry || ['¿Lo intentamos de nuevo?']); const again = await ask(nameOf(id), '¿Otra vez?', ['¡Sí!', 'Más tarde']); if (again !== 0) return true; } }
  if (s.course) startCourse();
  takeNeed(s.need); if (s.give) reward(s.give);
  if (s.after) await lines(id, s.after);
  if (t.main) await advanceMain(true); else if (t.q) await advanceSide(t.q, true);
  return true;
}
export async function talkTo(n) {
  return busy(async () => {
    const id = n.id; W.talkNpc = n; const def = n.def;
    if (def.animal && !stepTargets(id).length) { sfx('heart'); await say(def.name, def.animal === 'dog' ? '¡Guau, guau! (mueve la cola feliz)' : pick(['Miau...', 'Prrrr... (ronronea)', 'Miau ♥'])); if (!S.talked[id]) { S.talked[id] = S.day; } return; }
    if (id === 'gaston' && curStep()?.race && S.main.d.raceTry === 2 && !G.race) { await line(id, '¿Revancha? Cuando quieras.'); S.main.d.raceTry = 1; startRace(); return; }
    const tg = stepTargets(id); if (tg.length) { await runTalkStep(id, tg[0]); return; }
    const sq = availSide(id); if (sq) { await lines(id, sq.intro); const i = await ask(def.name || nameOf(id), fmt('¿Me ayudas?'), ['¡Claro!', 'Ahora no']); if (i === 0) { S.side[sq.id] = { st: 'active', step: 0 }; if (sq.start) sq.start(); const st0 = sq.steps[0]; if (st0.start) st0.start(); sfx('quest'); toast(`📌 Nueva misión: ${sq.t}`); } return; }
    // primera vez
    if (!S.met[id]) { S.met[id] = S.day; if (INTRO[id]) await line(id, INTRO[id]); else await line(id, pick(GREET)); }
    else if (def.friend || LINES[id]) { const tier = Math.min(2, Math.floor(hearts(id) / 3)); await line(id, pick(LINES[id][tier])); if (hearts(id) >= 6 && !S.seen['ev_' + id] && EVENTS[id]) { S.seen['ev_' + id] = 1; await lines(id, EVENTS[id]); if (id === 'jim') giveItem('caracola', 3); if (id === 'nina') giveItem('libro'); if (id === 'victor') giveItem('ficha', 5); if (id === 'ambar') S.flags.discount = 1; if (id === 'vale') giveItem('pulsera'); } }
    else if (def.lines) await line(id, pick(def.lines));
    else await line(id, pick(NPC_TALK[id] || GREET));
    if (S.talked[id] !== S.day) { S.talked[id] = S.day; if (def.friend || LINES[id]) addHearts(id, 2); }
    // pista sutil
    const h = hintFor(id); if (h && Math.random() < .7) await line(id, h);
    await npcMenu(n);
  });
}
const GREET = ['¡Hola! Qué lindo día, ¿no?', '¡Buenas! ¿Necesitas algo?', 'Hola, hola. ¡Bienvenid{a}!'];
const NPC_TALK = {
  tito: ['¡Helados artesanales! El de dulce de leche es mi orgullo.'], rosa: ['¡Moda y patines! Todo lo que necesitas para brillar.'], pepe: ['Frutas frescas, pan del día... ¡pase, pase!'], ana: ['Estudiar también es una aventura.'], dani: ['¿Un cambio de look? ¡Siéntate!'],
  sofia: ['Los animales sienten todo lo que les damos.'], leo: ['¡Bienvenid{a} al arcade! Fichas a $1.'], mica: ['Este estudio vio nacer muchas canciones.'], bolet: ['Buses a Costa del Sol: $8.'], bolet2: ['Buses a Buenos Aires: $8.'], flor: ['¡Batidos tropicales para el calor!'], tomas: ['Las olas nunca mienten.'],
  coco: ['¡Café recién molido! La cafetería de la pista nunca duerme.'], raul: ['¡Correo Express, rápido como el rayo!'], chelo: ['¿Lleno o mitad? ¡La bencinera Sol nunca cierra!'], pili: ['Minimarket abierto las 24 horas.'], gonza: ['Bicis nuevas y usadas, ¡y reparaciones!'], carmelo: ['¡Pasen, pasen! El parque más alegre de la ciudad.'],
  ines: ['Libros para todas las edades.'], kevin: ['Lo último en tecnología.'], paula: ['Joyas que brillan como tú.'], rosaura: ['Telas del mundo entero.'], omar: ['¡El patio de comidas huele delicioso hoy!'], hector: ['Manejar es una responsabilidad.'], carla: ['El jurado está atento a cada detalle.'], gaston: ['Los Relámpagos no pierden.'],
  mama: ['Recuerda comer algo antes de salir.', '¿Ya regaste la huerta?', 'Bartolo se comió mi medialuna otra vez.'], papa: ['El auto está en el estacionamiento, por si lo necesitas algún día.', '¿Viste el partido? ¡Qué golazo!', 'Cuando era joven, también patinaba.'],
  monica: ['¡Mi patinadora favorita! ¿Comiste algo?', 'Desde el balcón se ve toda la ciudad.'], franco: ['¡Ese es mi campeón! Peina bien ese pelo, ¿eh?', 'Trabajo en el parque, cuidando los jardines.'], tamara: ['Disciplina, ritmo y alegría. ¡Esa es la receta!'], luna: ['¡Los patines son mi vida!', 'Hoy la pista está perfecta para practicar.'],
  bartolo: ['Miau.'], merlina: ['Miau.'],
};
async function freeTalk(n) {
  const id = n.id; W.talkNpc = n;
  for (; ;) {
    const opts = [...TOPICS, { label: '✏️ Escribir algo...' }, { label: 'Terminar' }];
    const i = await choose(opts, { cancel: opts.length - 1, title: `Hablar con ${n.def.name}` }); hideDlg();
    if (i === opts.length - 1) { await line(id, pick(['¡Nos vemos!', '¡Chao, cuídate!', '¡Hasta pronto!'])); return; }
    let text = opts[i].t;
    if (i === opts.length - 2) { text = await typeText(`Escríbele a ${n.def.name}...`); if (!text) continue; await line('me', text); }
    await line(id, reply(id, text));
    if (S.talked['chat_' + id] !== S.day && (n.def.friend || LINES[id])) { S.talked['chat_' + id] = S.day; addHearts(id, 1); }
  }
}
/* ---------- Transeúntes: cualquiera en la vereda se detiene a conversar ---------- */
const PED_F = ['Camila', 'Sofía', 'Martina', 'Josefa', 'Antonia', 'Florencia', 'Isidora', 'Catalina', 'Valeria', 'Renata'], PED_M = ['Benjamín', 'Tomás', 'Joaquín', 'Lucas', 'Agustín', 'Matías', 'Diego', 'Felipe', 'Nicolás', 'Andrés'];
const PED_LINES = ['¡Qué lindo día para salir a caminar!', 'Voy apurad@ al trabajo, pero dime.', 'Las ciclovías nuevas están geniales, ¿no?', 'Dicen que en Jam & Roller hay un café muy rico.', '¿Has subido a la noria? Desde arriba se ve toda la ciudad.', 'La bencinera Sol nunca cierra, por si acaso.', 'Cuidado al cruzar: usa siempre el paso de cebra.', 'En el mall abrieron una tienda nueva.'];
async function talkPed(a) {
  return busy(async () => {
    const fem = !!(a.look && a.look.fem), id = 'ped_' + a.id;
    if (!G.pedNames[id]) { G.pedNames[id] = (fem ? PED_F : PED_M)[(a.id * 7) % 10]; G.pedLooks[G.pedNames[id]] = a.look; }
    a.hold = true; const n = { id, def: { name: G.pedNames[id], fem } };
    try {
      await line(id, pick(PED_LINES).replace(/@/g, fem ? 'a' : 'o'));
      const h = hintFor(id); if (h && Math.random() < .5) await line(id, 'Oye, escuché algo: ' + h);
      const i = await choose([{ label: '💬 Conversar' }, { label: 'Adiós' }], { cancel: 1 }); hideDlg();
      if (i === 0) await freeTalk(n);
    } finally { a.hold = false; }
  });
}
const LINES_INSP = { marta: ['Cuando yo era joven, bailaba en esta misma plaza hasta que salía la luna.'], elena: ['Los patos me esperan cada mañana. Eso es amistad verdadera.'], nico: ['El mar te enseña que siempre vuelve otra ola.'] };
const JOBS = { tito: 'ice', coco: 'cafe', raul: 'delivery', chelo: 'fuel', sofia: 'dogs', carmelo: 'tickets', ines: 'clerk', kevin: 'clerk', paula: 'clerk', rosaura: 'clerk', mica: 'music', pepe: 'cans' };
async function npcMenu(n) {
  const id = n.id, opts = [];
  if (!n.def.animal) opts.push({ label: '💬 Conversar', f: () => freeTalk(n) });
  if (friends().includes(id) || ['vale', 'victor', 'luna'].includes(id) && n.def.friend) opts.push({ label: '🎁 Regalar', f: () => giftMenu(id) });
  if (SHOPS[id] && SHOPS[id].length) opts.push({ label: '🛍️ Comprar', f: () => shopMenu(id) });
  if (id === 'gonza') opts.push({ label: '🚲 Comprar bici ($60)', f: () => buyBike() });
  if (id === 'pili' || id === 'chelo') opts.push({ label: '⛽ Cargar bencina', f: () => refuelMenu() });
  if (id === 'bolet' || id === 'bolet2') opts.push({ label: '🚌 Comprar pasaje ($8)', f: () => busTrip(id) });
  if (id === 'dani') opts.push({ label: '💇 Cambiar peinado ($8)', f: () => hairMenu() });
  if (SELLERS[id]) opts.push({ label: '💰 Vender', f: () => sellMenu(id) });
  if (JOBS[id] && (id !== 'coco' || S.main.ch >= 1)) opts.push({ label: '💼 Trabajar', f: () => doJob(JOBS[id], id) });
  if (!opts.length) return;
  opts.push({ label: 'Adiós' });
  const i = await choose(opts, { cancel: opts.length - 1 }); hideDlg(); if (opts[i].f) await opts[i].f();
}
async function giftMenu(id) {
  const inv = Object.keys(S.items).filter(k => IT[k] && !['licencia', 'trofeo', 'uniforme', 'cupon', 'libreta', 'joyero', 'carta', 'cadena', 'celular', 'pelota', 'paquete', 'patines', 'patines_pro'].includes(k));
  if (!inv.length) { toast('No tienes nada para regalar.'); return; }
  if (S.gifted[id] === S.day) { await line(id, '¡Ya me diste un regalo hoy! Gracias igual.'); return; }
  const i = await choose([...inv.map(k => ({ label: `${IT[k].e} ${IT[k].n}`, sub: `×${S.items[k]}` })), { label: 'Cancelar' }], { cancel: inv.length, title: 'Regalar' }); if (i >= inv.length) return;
  const k = inv[i], g = GIFTS[id] || { love: [], like: [], hate: [] }; takeItem(k); S.gifted[id] = S.day;
  if (g.love.includes(k)) { await line(id, '¡¿Para mí?! ¡Es justo lo que quería! ¡Te adoro!'); addHearts(id, 12); }
  else if (g.like.includes(k)) { await line(id, '¡Qué rico! Muchas gracias.'); addHearts(id, 6); }
  else if (g.hate.includes(k)) { await line(id, 'Ehh... gracias, supongo.'); addHearts(id, -3); }
  else { await line(id, '¡Gracias! Qué detalle.'); addHearts(id, 3); }
}
const price = k => Math.ceil((IT[k].p || 0) * (S.flags.discount && ['vestido', 'gafas', 'patines'].includes(k) ? .5 : 1));
async function shopMenu(id) {
  for (; ;) {
    const list = SHOPS[id]; const i = await choose([...list.map(k => ({ label: `${IT[k].e} ${IT[k].n}`, sub: `$${price(k)}`, dis: S.money < price(k) })), { label: 'Listo' }], { cancel: list.length, title: `Tienes $${Math.floor(S.money)}` });
    if (i >= list.length) return; const k = list[i];
    if (S.money < price(k)) { toast('No te alcanza el dinero.'); sfx('miss'); continue; }
    if (k === 'patines' && has('patines')) { toast('¡Ya tienes patines!'); continue; }
    addMoney(-price(k)); giveItem(k); sfx('cash');
  }
}
async function sellMenu(id) { const list = SELLERS[id].filter(k => has(k)); if (!list.length) { toast('No tienes nada que me interese.'); return; } for (const k of list) { const n = S.items[k]; addMoney(n * IT[k].sell); if (k === 'lata') S.flags.cansSold = (S.flags.cansSold || 0) + n; takeItem(k, n); toast(`Vendiste ${n} × ${IT[k].n}`); } sfx('cash'); }
async function buyBike() {
  if (S.veh.bike) { toast('Ya tienes bici. ¡Pedalea con B!'); return; }
  if (S.money < 60) { await line('gonza', 'Las bicis cuestan $60. ¡Vuelve cuando tengas!'); return; }
  const cols = [['Rosada', '#ff5fa8'], ['Celeste', '#3fb6ff'], ['Amarilla', '#ffc93c'], ['Verde menta', '#38d39f'], ['Morada', '#7a4fd0']];
  const i = await choose([...cols.map(c => ({ label: `🚲 ${c[0]}` })), { label: 'Cancelar' }], { cancel: cols.length, title: 'Elige el color' }); if (i >= cols.length) return;
  addMoney(-60); S.veh.bike = { c: cols[i][1] }; sfx('get'); await line('gonza', '¡Es tuya! Afuera presiona B para subirte. En la ciclovía vas más rápido.');
}
async function refuelMenu() {
  if (!S.veh.car) { toast('Necesitas un auto para cargar bencina.'); return; }
  const c = S.veh.car, room = FUEL.tank - c.fuel, pr = FUEL.price * (S.flags.fuelCard ? .8 : 1);
  if (room < .5) { toast('El estanque está lleno.'); return; }
  const opts = [5, 10, Math.ceil(room)].filter((v, i, a) => v <= Math.ceil(room) && a.indexOf(v) === i);
  const i = await choose([...opts.map(l => ({ label: `⛽ ${l} litros`, sub: `$${(l * pr).toFixed(1)}`, dis: S.money < l * pr })), { label: 'Cancelar' }], { cancel: opts.length, title: `Bencina: ${c.fuel.toFixed(1)} / ${FUEL.tank} L` });
  if (i >= opts.length) return; const l = Math.min(opts[i], room); if (S.money < l * pr) { toast('No te alcanza.'); return; }
  addMoney(-l * pr); c.fuel = Math.min(FUEL.tank, c.fuel + l); sfx('pump'); toast(`⛽ Cargaste ${l.toFixed(0)} L`);
}
async function busTrip(id) {
  const to = id === 'bolet' ? 'cds' : 'ba'; if (!S.flags.busPass && S.money < 8) { toast('El pasaje cuesta $8.'); return; }
  if (S.flags.busPass) S.flags.busPass = 0; else addMoney(-8);
  await transition(async () => { S.min += 60; const r = MAPS[to === 'cds' ? 'bus2' : 'bus']; const o = r.out; enterMap(o.map, o.x, o.y + .4); }, `🚌 Viajando a ${to === 'cds' ? 'Costa del Sol' : 'Buenos Aires'}...`, 1200);
}
async function hairMenu() {
  if (S.money < 8) { toast('Un corte cuesta $8.'); return; }
  const st = [['Trenzas', 'braids'], ['Pelo largo', 'long'], ['Cola de caballo', 'pony'], ['Cola baja', 'lowpony'], ['Coletas', 'pigtails'], ['Melena con cortina', 'curtain'], ['Bob', 'bob'], ['Corto', 'short'], ['Rapado', 'buzz'], ['Puntas', 'spiky'], ['Rulos', 'curly'], ['Afro', 'afro'], ['Moño', 'bun'], ['Jopo', 'swoop'], ['Mohicano', 'mohawk']];
  const cols = [['Castaño', '#5a3420'], ['Negro', '#1e1a20'], ['Rubio', '#e8c060'], ['Rosado', '#ff7ab8'], ['Lila', '#a07ad8'], ['Pelirrojo', '#c0482b']];
  const i = await choose([...st.map(s => ({ label: s[0] })), { label: 'Cancelar' }], { cancel: st.length, title: 'Peinado' }); if (i >= st.length) return;
  const j = await choose(cols.map(c => ({ label: c[0] })), { cancel: 0, title: 'Color' });
  addMoney(-8); S.look[S.pc] = { ...(S.look[S.pc] || {}), style: st[i][1], hair: cols[j][1] }; rebuildPlayer(); sfx('get'); toast('✨ ¡Nuevo look!');
}

/* ---------- Trabajos ---------- */
const FLAVORS = [{ e: '🍓', n: 'Frutilla' }, { e: '🍫', n: 'Chocolate' }, { e: '🍦', n: 'Dulce de leche' }, { e: '🍋', n: 'Limón' }, { e: '🫐', n: 'Arándano' }, { e: '🥭', n: 'Mango' }];
const DRINKS = [{ e: '☕', n: 'Café' }, { e: '🥤', n: 'Batido' }, { e: '🧁', n: 'Cupcake' }, { e: '🥐', n: 'Medialuna' }, { e: '🍪', n: 'Galleta' }, { e: '🧃', n: 'Jugo' }];
const PRODUCTS = [{ e: '📘', n: 'Libro' }, { e: '🎧', n: 'Audífonos' }, { e: '💍', n: 'Anillo' }, { e: '🧵', n: 'Tela' }, { e: '📱', n: 'Celular' }, { e: '🖊️', n: 'Lápiz' }, { e: '⌚', n: 'Reloj' }, { e: '🧶', n: 'Lana' }];
async function doJob(type, id) {
  if (G.job) { toast('Termina primero el trabajo que tienes.'); return; }
  const day = S.flags['job_' + type + '_d'] === S.day ? S.flags['job_' + type + '_n'] || 0 : 0;
  if (day >= 3 && type !== 'delivery' && type !== 'cans') { await line(id, '¡Por hoy es suficiente! Vuelve mañana.'); return; }
  const count = () => { S.flags['job_' + type + '_d'] = S.day; S.flags['job_' + type + '_n'] = day + 1; S.jobs[type] = (S.jobs[type] || 0) + 1; };
  const pay = (base, ratio) => { const p = Math.round(base * (.5 + ratio)); addMoney(p); toast(`💼 Ganaste $${p}`); S.min += 60; };
  let r;
  switch (type) {
    case 'ice': r = await orderGame({ title: 'Heladería · Atender clientes', items: FLAVORS, rounds: 3, len: 2, color: '#ff8fbd' }); if (r.ratio > 0) { count(); pay(8, r.ratio); } break;
    case 'cafe': r = await orderGame({ title: 'Café Jam · Turno de barista', items: DRINKS, rounds: 3, len: 3, color: '#a0703a' }); if (r.ratio > 0) { count(); pay(10, r.ratio); } break;
    case 'clerk': r = await orderGame({ title: 'Centro Comercial · Reponer vitrinas', items: PRODUCTS, rounds: 3, len: 3, color: '#3fb6ff' }); if (r.ratio > 0) { count(); pay(9, r.ratio); } break;
    case 'fuel': { const k = await choose(['⛽ Atender surtidor', '🧽 Lavar autos', 'Cancelar'], { cancel: 2 }); hideDlg(); if (k === 2) return; r = k === 0 ? await timingGame({ title: 'Bencinera · Llenar estanques', rounds: 3, icon: '⛽' }) : await mashGame({ title: 'Bencinera · Lavado de autos', icon: '🚗', need: 32 }); if (r.ratio > 0) { count(); if (k === 1) S.jobs.wash++; pay(k === 0 ? 8 : 7, r.ratio); } break; }
    case 'tickets': r = await changeGame({ title: 'Boletería del parque', rounds: 4 }); if (r.ratio > 0) { count(); pay(8, r.ratio); } break;
    case 'music': r = await rhythmGame({ title: 'Sesión de grabación', track: 'home', bars: 4 }); if (r.ratio > .2) { count(); pay(9, r.ratio); } break;
    case 'cans': if (!S.flags.recycler) { await line(id, 'Si juntas latas de la calle, te las compro a $2 cada una.'); S.flags.recycler = 1; spawnCans(); } else await sellMenu(id); break;
    case 'delivery': startDelivery(); break;
    case 'dogs': await line(id, '¡Este perrito necesita pasear! Llévalo hasta el lago del parque y tráelo de vuelta.'); G.job = { type: 'dogs', stage: 0, t0: W.t }; await transition(() => enterMap('ba', MAPS.pets.out.x, MAPS.pets.out.y + .4)); setMarker(70.5, 57.6, '#38d39f'); break;
  }
}
function startDelivery() {
  const ba = MAPS.ba; const targets = ba.bld.filter(b => !['correo', 'home', 'homeL', 'homeM'].includes(b.id));
  const b = pick(targets); const tx = b.x + b.door + .5, ty = b.y + b.h + .4; const from = MAPS.correo.out; const d = dist(from.x, from.y, tx, ty);
  G.job = { type: 'delivery', tx, ty, t0: W.t, limit: Math.round(d / 2.6 + 25), name: b.n };
  giveItem('paquete'); toast(`📦 Entrega en: ${b.n} (${G.job.limit} s para el bono)`);
  transition(() => { enterMap('ba', from.x, from.y + .4); setMarker(tx, ty, '#ffc93c'); });
}
function jobTick() {
  const j = G.job, p = W.player; if (!j || G.busy) return;
  if (j.type === 'delivery' && S.map === 'ba' && dist(p.x, p.y, j.tx, j.ty) < 1.3) { const el = W.t - j.t0; const bonus = el < j.limit ? Math.round(8 * (1 - el / j.limit)) : 0; takeItem('paquete'); clearMarker(); G.job = null; S.jobs.delivery++; addMoney(6 + bonus); sfx('cash'); toast(`📦 ¡Entregado! $${6 + bonus}${bonus ? ' (bono por rapidez)' : ''}`); }
  if (j.type === 'dogs') { if (j.stage === 0 && S.map === 'ba' && dist(p.x, p.y, 70.5, 57.6) < 1.5) { j.stage = 1; clearMarker(); toast('🐶 ¡Al perrito le encantó el lago! Ahora de vuelta al centro de mascotas.'); setMarker(MAPS.pets.out.x, MAPS.pets.out.y - .2, '#38d39f'); } else if (j.stage === 1 && S.map === 'pets') { G.job = null; clearMarker(); S.jobs.dogs++; addMoney(10); toast('🐶 ¡Paseo completo! $10'); spawnFollowers(); } }
  if (G.course) courseTick(); if (G.race) raceTick();
}

/* ---------- Examen de conducir y carrera ---------- */
function startCourse() { if (CAT()) { catNo(); return; } const pts = MAPS.ba.spots.course; G.course = { pts, i: 0, prev: { mode: S.veh.mode } }; S.veh.carTest = 1; if (!S.veh.car) S.veh.car = { c: '#ffffff', fuel: 5, test: 1 }; setMode('car'); setMarker(pts[0][0] + .5, pts[0][1] + .5, '#ff5fa8'); toast('🚗 Pasa por los 4 conos rosados.'); }
function courseTick() { const c = G.course, p = W.player; const [x, y] = c.pts[c.i]; if (dist(p.x, p.y, x + .5, y + .5) < 1.4) { sfx('good'); c.i++; if (c.i >= c.pts.length) { clearMarker(); G.course = null; S.main.d.courseDone = 1; if (S.veh.car?.test) S.veh.car = null; S.veh.carTest = 0; setMode('walk'); toast('🏁 ¡Recorrido completo!'); } else setMarker(c.pts[c.i][0] + .5, c.pts[c.i][1] + .5, '#ff5fa8'); } }
function startRace() { const pts = [[40, 28], [52, 32], [50, 41], [36, 39]]; G.race = { pts, i: 0, t0: W.t, limit: 34 }; setMarker(pts[0][0] + .5, pts[0][1] + .5, '#5ff0ff'); toast('🏁 ¡Carrera! Pasa por los 4 puntos en 34 segundos.'); }
function raceTick() { const r = G.race, p = W.player; if (W.t - r.t0 > r.limit) { G.race = null; clearMarker(); toast('⏱️ ¡Se acabó el tiempo! Habla con Gastón para intentarlo otra vez.'); S.main.d.raceTry = 2; return; } const [x, y] = r.pts[r.i]; if (dist(p.x, p.y, x + .5, y + .5) < 1.5) { sfx('good'); r.i++; if (r.i >= r.pts.length) { G.race = null; clearMarker(); S.main.d.raceWon = 1; sfx('get'); } else setMarker(r.pts[r.i][0] + .5, r.pts[r.i][1] + .5, '#5ff0ff'); } }

/* ---------- Avance de misiones ---------- */
async function advanceMain(quiet) {
  const c = curCh(); const s = curStep(); if (s?.done) s.done();
  S.main.step++;
  if (S.main.step >= c.steps.length) {
    if (c.steps[c.steps.length - 1].ending) { await ending(); }
    S.main.ch++; S.main.step = 0; S.main.d = {}; sfx('quest');
    const n = curCh(); if (n) { await chapterCard(n); } writeSave();
  } else if (!quiet) sfx('quest');
  const ns = curStep(); if (ns?.start) ns.start(); if (ns?.race) S.main.d.raceTry = 0;
  hud();
}
async function advanceSide(q) {
  const st = S.side[q.id]; const s = q.steps[st.step]; if (s?.done) s.done(); st.step++;
  if (st.step >= q.steps.length) { st.st = 'done'; const giver = R(q.giver); if (q.end) await lines(giver, q.end); reward(q.rew); if (q.done) q.done(); sfx('quest'); toast(`✅ Misión completada: ${q.t}`); spawnFollowers(); }
  else { const ns = q.steps[st.step]; if (ns.start) ns.start(); if (ns.start === undefined && false) { } }
  hud();
}
export async function chapterCard(c) {
  const parts = ['Parte 1 · Sobre ruedas', 'Parte 2 · La ciudad en movimiento', 'Parte 3 · Gira Jam & Roller'];
  await transition(async () => { }, `${parts[c.part - 1]}\nCapítulo ${c.n + 1}: ${fmt(c.t)}`, 1600);
}
let checkT = 0;
function questTick(dt) {
  checkT += dt; if (checkT < .35 || G.busy) return; checkT = 0;
  const s = curStep(), p = W.player;
  const atOk = st => st.at && S.map === st.at.map && dist(p.x, p.y, st.at.x, st.at.y) < st.at.r;
  if (s) {
    if (s.race && !G.race && !S.main.d.raceWon && !S.main.d.raceTry) { S.main.d.raceTry = 1; startRace(); }
    if (atOk(s)) { busy(async () => { if (s.found) giveItem(s.found); if (s.say) await lines(R(s.talk) || 'me', s.say); await advanceMain(); }); return; }
    if (s.check && s.check()) { busy(async () => { if (s.give) reward(s.give); if (s.after) await lines('me', s.after); await advanceMain(); }); return; }
  }
  for (const q of activeSides()) { const st = sideStep(q); if (!st) continue; if (atOk(st)) { busy(async () => { if (st.found) giveItem(st.found); await advanceSide(q); }); return; } if (st.check && !st.talk && st.check()) { busy(() => advanceSide(q)); return; } }
  if (S.flags.urgT && !S.side.urgente?.st) S.flags.urgT = 0;
}
async function ending() {
  await transition(async () => { }, '🏆 ¡Campeones Nacionales! 🏆', 2200);
  await panel(`<h3>¡Felicitaciones, ${esc(pc().name)}!</h3><p>Ganaste el Campeonato Nacional de Patinaje con Jam & Roller.</p><p>La ciudad sigue llena de amigos, trabajos y misiones secundarias. ¡Sigue explorando!</p><h4>Créditos</h4><p>Hecho con cariño para Valentina, su familia, Bartolo y Merlina. ♥</p>`);
}

/* ---------- Interacción con A ---------- */
export async function interact() {
  if (G.busy || H.length) return; const p = W.player, f = front(.85);
  const n = npcNear(f.x, f.y, 1.1) || npcNear(p.x, p.y, .9); if (n) { if (p.mode === 'car') { toast('Bájate del auto para conversar (B).'); return; } talkTo(n); return; }
  const pd = p.mode !== 'car' && (pedNear(f.x, f.y, 1.1) || pedNear(p.x, p.y, .9)); if (pd) { talkPed(pd); return; }
  if (W.map.outdoor) {
    if (p.mode === 'car') { const pu = nearObj(p.x, p.y, ['pump'], 1.8); if (pu) { busy(refuelMenu); return; } }
    const o = nearObj(f.x, f.y, null, 1) || nearObj(p.x, p.y, null, .9);
    if (G.parked && S.veh.car && p.mode !== 'car' && dist(p.x, p.y, S.veh.car.pos.x, S.veh.car.pos.y) < 1.8) { if (CAT()) { catNo(); return; } if (!has('licencia')) { toast('Necesitas licencia de conducir.'); return; } removeActor(G.parked); G.parked = null; p.x = S.veh.car.pos.x; p.y = S.veh.car.pos.y; setMode('car'); toast(`🚗 Bencina: ${S.veh.car.fuel.toFixed(1)} L · B para bajarte`); return; }
    if (o) { await useOutdoor(o); return; }
    const big = nearFurn(p.x, p.y, 2.2); if (big && ['ferris', 'carousel', 'coaster'].includes(big.k)) { busy(() => ride(big.k)); return; }
  } else {
    const fu = nearFurn(f.x, f.y, .9) || nearFurn(p.x, p.y, .8); if (fu) { busy(() => useFurn(fu)); return; }
  }
}
async function useOutdoor(o) {
  const k = o.k, key = `${o.x},${o.y}`;
  if (k === 'rental') return busy(rentalMenu);
  if (k === 'sign') return busy(() => say(null, W.map.signs[key] || 'Un letrero.'));
  if (k === 'board') return busy(boardMenu);
  if (k === 'plot') return busy(() => plotUse(o));
  if (k === 'mail') return busy(() => say(null, pick(['No hay cartas nuevas.', 'Una postal de los abuelos: "¡Te extrañamos! Patina con cuidado."', 'Publicidad: "¡Bicis 2×1 en la bicicletería!" (no es cierto).'])));
  if (k === 'rock' && W.map.beach) return busy(async () => { const kk = 'rock_' + key; if (S.flags[kk] === S.day) { await say(null, 'Ya revisaste esta roca hoy.'); return; } S.flags[kk] = S.day; giveItem('caracola'); sfx('get'); });
  if (k === 'castle') return busy(() => say(null, 'Un castillo de arena con una banderita roja. ¡Precioso!'));
  if (k === 'pump') return busy(async () => { if (!S.veh.car) await say(null, 'Un surtidor de bencina. Necesitas un auto.'); else if (W.player.mode !== 'car') await say(null, 'Trae el auto hasta el surtidor para cargar.'); else await refuelMenu(); });
  if (['tickets', 'tickets2', 'kiosk', 'ringtoss'].includes(k)) return busy(async () => { if (k === 'ringtoss') { const r = await timingGame({ title: 'Lanzar aros', rounds: 3, icon: '⭕', label: 'Lanza cuando el aro esté en la zona' }); if (r.ratio > .6) { giveItem('flores'); await say(null, '¡Ganaste un peluche de flores!'); } } else await say(null, 'Entradas para los juegos: $5. Habla con Don Carmelo o ve directo a un juego.'); });
  if (k === 'bench') return busy(async () => { await say(null, 'Te sientas un rato a mirar la ciudad...'); S.min += 20; });
  if (k === 'statue') return busy(() => say(null, 'Estatua del fundador del barrio. Alguien le puso un patín en la mano.'));
}
async function useFurn(f) {
  const k = f.k, id = W.map.id, e = f.e || {};
  switch (k) {
    case 'bed': if (e.owner && e.owner !== S.pc && !(e.owner === 'papas' && (S.pc === 'mama' || S.pc === 'papa'))) { await say(null, `Es la cama de ${e.owner === 'papas' ? 'tus papás' : NAMES[e.owner] || 'alguien más'}.`); return; } if (hour() >= 18 || hour() < 6) await sleep(); else { const i = await ask(null, 'Todavía es de día. ¿Dormir una siesta? (2 horas)', ['Siesta', 'No']); if (i === 0) await transition(() => { S.min += 120; }, 'Zzz...', 600); } return;
    case 'closet': { // clóset: cambiarse de ropa
      if (e.owner && e.owner !== S.pc && !(e.owner === 'papas' && (S.pc === 'mama' || S.pc === 'papa'))) { await say(null, `Es el clóset de ${e.owner === 'papas' ? 'tus papás' : NAMES[e.owner] || 'alguien más'}. Mejor no desordenarlo.`); return; }
      const list = outfitsFor(S.pc), cur = S.outfit[S.pc] || 0;
      const i = await choose([...list.map((o, k) => ({ label: (k === cur ? '✔ ' : '👕 ') + o.n })), { label: 'Cancelar' }], { cancel: list.length, title: 'Clóset · ¿Qué te pones?', sel: cur });
      if (i >= list.length) return; S.outfit[S.pc] = i; S.flags.wear = null; await transition(() => rebuildPlayer(), '👗 Cambiándose...', 350); sfx('get'); toast(`✨ ${list[i].n}`); return; }
    case 'toilet': await say(null, pick(['Tiras la cadena. ¡Todo limpio!', 'Hay un librito de chistes al lado.'])); return;
    case 'bsink': S.needs.s = Math.min(100, (S.needs.s || 0) + 5); await say(null, pick(['Te lavas las manos con jabón de frutilla.', 'Te lavas los dientes. ¡Sonrisa brillante!', 'Te miras al espejo y te arreglas el pelo.'])); return;
    case 'bathtub': await transition(() => { S.min += 30; S.needs.e = Math.min(100, S.needs.e + 15); }, '🛁 Un baño de espuma...', 700); toast('Te sientes como nuev' + (pc().fem ? 'a' : 'o') + '.'); return;
    case 'nightstand': await say(null, pick(['Una lámpara y un libro a medio leer.', 'Hay una foto de la familia en la playa.'])); return;
    case 'mirror': { const opts = ['Ropa de siempre']; if (has('vestido')) opts.push('Vestuario de competencia'); if (has('uniforme')) opts.push('Uniforme del equipo'); opts.push('Cancelar'); const i = await choose(opts, { cancel: opts.length - 1, title: '¿Qué te pones?' }); if (i === opts.length - 1) return; S.flags.wear = i === 0 ? null : opts[i].startsWith('Vest') ? 'vestido' : 'uniforme'; rebuildPlayer(); sfx('get'); return; }
    case 'tv': await say(null, pick(['Noticias: "¡Inauguran nuevas ciclovías en toda la ciudad!"', 'Noticias: "El Campeonato Nacional de Patinaje será en Costa del Sol."', 'Dibujos animados. Bartolo mira atento.', 'Pronóstico: sol radiante, ideal para patinar.'])); return;
    case 'fridge': await say(null, 'Comes algo rico. ¡Energía recargada!'); return;
    case 'bookshelf': await say(null, pick(['"Guía de patinaje: mira un punto fijo para girar."', '"Atlas de la ciudad: la noria está al noreste, el lago al sureste."', '"Recetario de la abuela: dulce de leche casero."'])); return;
    case 'cabinet': { const g = e.n === 5 ? null : ARCADE[(e.n || 0) % ARCADE.length];
      const ok = await ask(null, g ? `🕹️ ${g.n}: ${g.d} (1 ficha)` : '🕹️ Lluvia de Estrellas: atrapa la estrella en la zona. (1 ficha)', ['Jugar', 'No']); if (ok !== 0) return;
      if (!has('ficha') && S.money < 1) { await say(null, 'Necesitas una ficha. En el mesón venden a $1.'); return; } if (has('ficha')) takeItem('ficha'); else addMoney(-1);
      const r = g ? await arcadeGame(g.id) : await timingGame({ title: 'Lluvia de Estrellas', rounds: 5, zone: .14, speed: 1.6, icon: '⭐', label: 'Atrapa la estrella en la zona', color: '#ff5fa8' });
      if (r.ratio >= .8) { S.flags.arcadeAce = 1; S.stars++; toast('⭐ ¡Puntaje excelente!'); } else toast(g ? `Puntaje: ${r.score}` : `Puntaje: ${Math.round(r.ratio * 1000)}`); } return;
    case 'seats': if (id === 'cinema') { if (S.side.celular?.st === 'active' && !has('celular') && !S.flags.foundCel) { S.flags.foundCel = 1; giveItem('celular'); await say(null, '¡Hay un celular entre las butacas!'); return; } const i = await ask(null, 'Ver una película: $6', ['Ver', 'No']); if (i === 0) { if (S.money < 6) { toast('No te alcanza.'); return; } addMoney(-6); await transition(() => { S.min += 120; S.stats.movies++; }, '🎬 "Patinadoras del espacio" ...', 1600); await say(null, '¡Qué película tan buena!'); } } return;
    case 'piano': case 'drums': case 'guitar': case 'mic': { const r = await rhythmGame({ title: 'Improvisación', track: 'home', bars: 4 }); if (r.ratio > .85) { S.stars++; toast('⭐'); } return; }
    case 'cafebar': case 'menuboard': await say(null, 'La cafetería de Jam & Roller: café, batidos, cupcakes y medialunas. Habla con Coco para pedir.'); return;
    case 'depboard': await say(null, 'Próximo bus: Costa del Sol / Buenos Aires · Pasaje $8'); return;
    case 'blackboard': await say(null, '"Señales de tránsito: respeta la ciclovía y cruza por el paso de cebra."'); return;
    case 'trophy': await say(null, 'Trofeos de patinaje y fútbol. ¡Impresionante!'); return;
    case 'rinkzone': if (has('patines')) await say(null, 'La pista brilla. ¡Ponte los patines con B y da unas vueltas!'); else await say(null, 'Una pista de patinaje perfecta. Necesitas patines.'); return;
    case 'cage': await say(null, 'Un animalito te mira con ojos tiernos. Pronto tendrá familia.'); return;
    default: return;
  }
}
async function ride(k) {
  if (!has('ticket') && S.money < 5) { await say(null, 'Cada juego cuesta $5 o una entrada.'); return; }
  const nm = { ferris: 'la noria', carousel: 'el carrusel', coaster: 'la montaña rusa' }[k]; const i = await ask(null, `¿Subir a ${nm}? (${has('ticket') ? '1 entrada' : '$5'})`, ['¡Sí!', 'No']); if (i !== 0) return;
  if (has('ticket')) takeItem('ticket'); else addMoney(-5);
  await transition(() => { S.min += 30; S.stats.rides = (S.stats.rides || 0) + 1; if (k === 'ferris') S.flags.rodeFerris = 1; }, k === 'coaster' ? '🎢 ¡AAAAAH!' : k === 'ferris' ? '🎡 Toda la ciudad se ve desde arriba...' : '🎠 ¡Vueltas y vueltas!', 1400);
  sfx('get');
}
async function plotUse(o) {
  const idx = Math.max(0, Math.min(4, o.x - 14)); const pl = S.plots[idx];
  if (pl.s < 0) { if (!has('semillas')) { await say(null, 'Tierra lista para plantar. Necesitas semillas (supermercado).'); return; } takeItem('semillas'); pl.s = 0; pl.w = S.day; await say(null, '¡Plantaste semillas y las regaste!'); return; }
  if (pl.s >= 2) { pl.s = -1; giveItem('verdura'); S.harvest = (S.harvest || 0) + 1; sfx('get'); return; }
  if (pl.w === S.day) await say(null, 'Ya regaste hoy. Vuelve mañana.'); else { pl.w = S.day; await say(null, 'Regaste la planta. ¡Está creciendo!'); }
}
async function boardMenu() { await panel(`<h3>📋 Tablón de la plaza</h3><p>💼 <b>Trabajos:</b> Heladería (Tito), Café Jam (Coco), Correo Express (Raúl), Bencinera (Chelo), Paseo de perros (Dra. Sofía), Boletería del parque (Don Carmelo), Tiendas del mall, Estudio musical (Mica), Reciclaje (Don Pepe).</p><p>🛴 Scooters de arriendo: $${RENT.unlock} + $${RENT.perMin}/min + $${RENT.perTile}/m. Devuélvelos en estaciones verdes.</p><p>⛽ Bencina: $${FUEL.price}/L en Bencinera Sol.</p><p>🚲 Bicicletería: bicis desde $60.</p>`); }

/* ---------- Vehículos ---------- */
const nearStation = () => { const p = W.player; return (W.map.rentals || []).some(([x, y]) => dist(p.x, p.y, x + .5, y + .5) < 2); };
async function rentalMenu() {
  const p = W.player;
  if (p.mode === 'scooter') { endRent(false); return; }
  if (p.mode === 'car') { toast('Bájate del auto primero.'); return; }
  const free = has('cupon'); const i = await ask(null, `Scooter eléctrico: ${free ? 'desbloqueo gratis con cupón' : `$${RENT.unlock} desbloqueo`} + $${RENT.perMin}/min + $${RENT.perTile}/m`, ['Arrendar', 'Cancelar']);
  if (i !== 0) return; if (!free && S.money < RENT.unlock + 1) { toast('No te alcanza.'); return; }
  if (free) takeItem('cupon'); else addMoney(-RENT.unlock);
  if (CAT()) { catNo(); return; }
  S.veh.rent = { t0: S.day * 1440 + S.min, dist: 0, free }; setMode('scooter'); sfx('bell2'); toast('🛴 ¡Scooter desbloqueado! B para terminar el viaje.');
}
export function endRent(forced) {
  const r = S.veh.rent; if (!r) { setMode('walk'); return; }
  const mins = Math.max(1, S.day * 1440 + S.min - r.t0), cost = Math.round((mins * RENT.perMin + r.dist * RENT.perTile + (nearStation() || forced ? 0 : RENT.fee)) * 10) / 10;
  addMoney(-Math.min(S.money, cost)); S.veh.rent = null; if (W.player) setMode('walk'); sfx('cash');
  toast(`🛴 Viaje: ${mins} min, ${Math.round(r.dist)} m → $${cost}${nearStation() || forced ? '' : ' (incluye multa por dejarlo fuera de estación)'}`);
}
export function pressB() {
  if (G.busy || H.length) return; const p = W.player; if (!p) return;
  if (p.mode === 'car') { if (G.course) { toast('Termina el examen primero.'); return; } const m = W.map; const sx = p.x + Math.cos(p.dir) * 1, sy = p.y - Math.sin(p.dir) * 1; S.veh.car.pos = { map: S.map, x: p.x, y: p.y, r: p.dir }; setMode('walk'); let ok = false; for (const [dx, dy] of [[Math.cos(p.dir), -Math.sin(p.dir)], [-Math.cos(p.dir), Math.sin(p.dir)], [0, 1], [0, -1], [1, 0], [-1, 0]]) { const nx = p.x + dx * .9, ny = p.y + dy * .9; if (!m.sol[gi(m, Math.floor(nx), Math.floor(ny))]) { p.x = nx; p.y = ny; ok = true; break; } } void sx; void sy; void ok; spawnParked(); return; }
  if (p.mode === 'scooter') { if (nearStation()) endRent(false); else busy(async () => { const i = await ask(null, `No hay estación cerca. ¿Dejar el scooter aquí? (multa $${RENT.fee})`, ['Dejarlo', 'Seguir']); if (i === 0) endRent(false); }); return; }
  if (CAT()) { catNo(); return; }
  const out = W.map.outdoor; const seq = ['walk']; if (has('patines') || has('patines_pro')) seq.push('skate'); if (S.veh.bike && out) seq.push('bike');
  if (seq.length === 1) { toast(W.map.outdoor ? 'Consigue patines o una bici para moverte más rápido.' : 'Aquí adentro solo puedes caminar o patinar.'); return; }
  const i = seq.indexOf(p.mode); setMode(seq[(i + 1) % seq.length]); toast({ walk: '🚶 Caminando', skate: '🛼 ¡Patines puestos!', bike: '🚲 ¡A pedalear!' }[p.mode]);
}

/* ---------- Tiempo y sueño ---------- */
export async function sleep() {
  await transition(async () => {
    S.day++; S.min = 7 * 60 + 30; S.talked = {}; S.gifted = {};
    for (const pl of S.plots) if (pl.s >= 0 && pl.w === S.day - 1) pl.s++;
    if (S.veh.rent) endRent(true);
    const home = pc().home, r = MAPS[home]; const sp = pc().spawn; enterMap(home, sp[0], sp[1], { quiet: 1 }); writeSave();
  }, `${DAYN[(S.day) % 7]} · Día ${S.day + 1}`, 1300);
  toast('💾 Partida guardada'); const f = festToday(); if (f) setTimeout(() => toast(`🎉 Hoy: ${f.n}${f.close.length ? ' (algunos locales cierran)' : ''}`), 1500);
}
let minAcc = 0;
export function timeTick(dt) {
  if (G.busy || H.length) return; minAcc += dt * 1.0; if (minAcc < 1) return; const add = Math.floor(minAcc); minAcc -= add; const ph = hour(); S.min += add;
  if (S.veh.rent && S.money < 1) { toast('🛴 Saldo insuficiente: el scooter se bloqueó.'); endRent(true); }
  if (S.min >= 26 * 60) { busy(async () => { await say(null, fmt('{N} se quedó dormid{a} de cansancio... ¡Mejor volver a casa más temprano!')); await sleep(); }); return; }
  if (S.min >= 24 * 60 && ph < 24 && hour() >= 24) { }
  if (hour() !== ph) { refreshNPCs(); spawnFollowers(); if (hour() >= 8 && hour() <= 22 && Math.random() < .22) { const m = spontaneous(); if (m) { sfx('bell2'); toast(`📱 ${chatName(m.id)}: ${m.t.slice(0, 60)}`); } } }
}

/* ---------- HUD ---------- */
const zoneName = () => { const z = W.map?.zones, p = W.player; if (!z || !p) return ''; const q = z.find(r => p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h); return q ? q.n : ''; };
export function hud() {
  if (!W.player) return; const h = $('hud'); h.hidden = false;
  const hh = S.min / 60 % 24, ico = hh >= 6 && hh < 19 ? '☀️' : '🌙';
  h.innerHTML = `<div class="row"><b>${ico} ${clock().replace(/^(\d+)/, m => String(+m % 24))}</b><span>${DAYN[(S.day - 1) % 7]} · Día ${S.day}</span></div><div class="row"><b>💰 $${Math.floor(S.money)}</b><span>⭐ ${S.stars}</span></div>`;
  const o = $('obj'); const t = objective(); o.hidden = !t; if (t) o.innerHTML = `${zoneName() ? `<small>📍 ${zoneName()}</small>` : ''}<small>${curCh() ? `Cap. ${S.main.ch + 1} · ${esc(fmt(curCh().t))}` : 'Juego libre'}</small>${esc(t)}`;
  const v = $('veh'), p = W.player; let vh = '';
  if (p.mode === 'car' && S.veh.car) { const f = S.veh.car.fuel / FUEL.tank; vh = `🚗 Bencina <div class="bar"><i style="width:${f * 100}%;background:${f < .2 ? '#ff5f5f' : '#38d39f'}"></i></div>${S.veh.car.fuel.toFixed(1)} L`; }
  else if (p.mode === 'scooter' && S.veh.rent) { const r = S.veh.rent, mins = Math.max(1, S.day * 1440 + S.min - r.t0); vh = `🛴 ${mins} min · ${Math.round(r.dist)} m<br><b>$${(mins * RENT.perMin + r.dist * RENT.perTile).toFixed(1)}</b>`; }
  else if (p.mode === 'bike') vh = '🚲 Bici'; else if (p.mode === 'skate') vh = '🛼 Patines';
  if (G.job?.type === 'delivery') vh += `<br>📦 ${esc(G.job.name)} · ${Math.max(0, Math.ceil(G.job.limit - (W.t - G.job.t0)))} s`;
  if (G.race) vh += `<br>🏁 ${Math.max(0, Math.ceil(G.race.limit - (W.t - G.race.t0)))} s · ${G.race.i}/4`;
  v.hidden = !vh; v.innerHTML = vh;
}
function hintTick() {
  const el = $('hint'); if (G.busy || H.length || !W.player) { el.hidden = true; return; }
  const p = W.player, f = front(.85); let t = '';
  const n = npcNear(f.x, f.y, 1.1) || npcNear(p.x, p.y, .9);
  const pdn = !n && p.mode !== 'car' && (pedNear(f.x, f.y, 1.1) || pedNear(p.x, p.y, .9));
  const db = doorAhead(); if (n && p.mode !== 'car') t = `A · Hablar con ${n.def.name}`;
  else if (pdn) t = 'A · Hablar con ' + (G.pedNames['ped_' + pdn.id] || 'la persona');
  else if (db && p.mode !== 'car') { const why = closedReason(db); t = why ? '🔒 ' + why : `↑ Entrar a ${db.n}`; }
  else if (W.map.outdoor) { const o = nearObj(f.x, f.y, null, 1) || nearObj(p.x, p.y, null, .9); if (G.parked && S.veh.car && p.mode !== 'car' && dist(p.x, p.y, S.veh.car.pos.x, S.veh.car.pos.y) < 1.8) t = 'A · Subir al auto'; else if (o && o.k === 'rental') t = p.mode === 'scooter' ? 'A · Devolver scooter' : 'A · Arrendar scooter'; else if (o && ['sign', 'board', 'plot', 'rock', 'pump', 'mail', 'tickets', 'ringtoss', 'bench'].includes(o.k)) t = 'A · Mirar'; else { const big = nearFurn(p.x, p.y, 2.2); if (big && ['ferris', 'carousel', 'coaster'].includes(big.k)) t = 'A · Subir al juego'; } if (p.mode === 'car' && nearObj(p.x, p.y, ['pump'], 1.8)) t = 'A · Cargar bencina'; }
  else { const fu = nearFurn(f.x, f.y, .9) || nearFurn(p.x, p.y, .8); if (fu && !['rug', 'window', 'poster', 'plant', 'chair', 'table', 'tableR', 'rack', 'shelf', 'counter', 'kcounter', 'bench', 'sofa', 'banner', 'clock', 'speaker', 'stage', 'neonsign', 'foam', 'skatewall', 'shopfront', 'foodcourt', 'escalator', 'fountainI', 'parcels', 'bikerack', 'toolwall', 'fridgewall', 'icecase', 'popcorn', 'register', 'desk', 'sdesk', 'tdesk', 'mixer', 'amp', 'disco', 'surfboard', 'boards', 'salon', 'sink', 'mannequin', 'racks2', 'fruit', 'foodshelf', 'claw', 'stove', 'coffee'].includes(fu.k)) t = 'A · Usar'; }
  el.hidden = !t; el.textContent = t;
}
// latas: se recogen al pasar
function cansTick() { const p = W.player; for (const c of W.cans) { if (!c.got && dist(p.x, p.y, c.x, c.y) < .6) { c.got = 1; S.flags[c.key] = 1; removeActor(c.o); giveItem('lata'); sfx('coin'); } } W.cans = W.cans.filter(c => !c.got); }

export function gameTick(dt) {
  W.t += dt; W.frame++;
  checkWarps(); checkEdges(); questTick(dt); jobTick(); cansTick(); timeTick(dt);
  if (W.frame % 15 === 0) { hud(); }
  if (W.frame % 6 === 0) hintTick();
}

/* ---------- Menú del teléfono ---------- */
export async function phoneMenu() {
  if (G.busy || H.length) return;
  return busy(async () => {
    sfx('sel');
    const opts = [{ label: '📌 Misiones', f: missionsPanel }, { label: '🗺️ Mapa', f: mapPanel }, { label: '🎒 Mochila', f: bagPanel }, { label: '💞 Amigos', f: friendsPanel }, { label: '🚦 Vehículos', f: vehPanel }];
    if (has('camara')) opts.push({ label: '📷 Tomar foto', f: photo });
    opts.splice(1, 0, { label: `💬 Mensajes${unreadTotal() ? ` (${unreadTotal()})` : ''}`, f: messagesMenu });
    opts.push({ label: '💾 Guardar', f: async () => { writeSave(); toast('💾 Partida guardada en este teléfono'); } }, { label: '⚙️ Opciones', f: optionsMenu }, { label: '🚪 Volver al inicio', f: quitMenu }, { label: 'Cerrar' });
    const i = await choose(opts, { pos: 'menu', cancel: opts.length - 1, title: `📱 ${pc().name}` });
    if (opts[i].f) await opts[i].f();
  });
}
async function messagesMenu() {
  const fs = chatFriends();
  if (!fs.length) { await panel('<h3>💬 Mensajes</h3><p>Todavía no tienes contactos. Cuando te hagas amig@ de alguien (2 corazones), podrán chatear aquí.</p>'.replace('@', pc().fem ? 'a' : 'o')); return; }
  const i = await choose([...fs.map(id => { const l = (S.chats || {})[id] || []; const u = (S.unread || {})[id]; return { label: `${u ? '🔴 ' : ''}${chatName(id)}`, sub: l.length ? l[l.length - 1].t.slice(0, 22) + (l[l.length - 1].t.length > 22 ? '…' : '') : 'Sin mensajes' }; }), { label: 'Volver' }], { cancel: fs.length, pos: 'menu', title: '💬 Mensajes' });
  if (i < fs.length) await chatPanel(fs[i]);
}
async function chatPanel(id) {
  if (S.unread) S.unread[id] = 0;
  await panel(`<h3>💬 ${esc(chatName(id))}</h3><div class="chatlog"></div><div class="quick"></div><div class="chatin"><input maxlength="140" placeholder="Escribe un mensaje..."><button class="btn pink">➤</button></div>`, (p) => {
    const logEl = p.querySelector('.chatlog'), inp = p.querySelector('input'), btn = p.querySelector('.chatin button'), qk = p.querySelector('.quick');
    const render = () => { const l = (S.chats || {})[id] || []; logEl.innerHTML = l.map(m => `<div class="msg ${m.me ? 'me' : ''}">${esc(m.t)}</div>`).join('') + (p.typing ? '<div class="msg typing">escribiendo…</div>' : ''); logEl.scrollTop = logEl.scrollHeight; };
    const send = t => { t = (t || '').trim(); if (!t || p.typing) return; pushMsg(id, 1, t); sfx('blip'); inp.value = ''; p.typing = 1; render(); setTimeout(() => { if (!p.isConnected) { pushMsg(id, 0, reply(id, t)); return; } p.typing = 0; pushMsg(id, 0, reply(id, t)); if (S.unread) S.unread[id] = 0; sfx('sel'); render(); }, 900 + Math.random() * 900); };
    for (const q of ['¡Hola! 👋', '¿Cómo estás?', '¿Sabes algo útil?', '¿Patinamos? 🛼', 'Cuéntame un chiste 😂']) { const b = document.createElement('button'); b.className = 'btn ghost'; b.textContent = q; b.onclick = () => send(q); qk.appendChild(b); }
    btn.onclick = () => send(inp.value); inp.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') send(inp.value); };
    render();
  });
}
async function missionsPanel() {
  const c = curCh(); const s = curStep();
  const side = activeSides().map(q => { const st = sideStep(q); return `<div class="q"><b>${esc(q.t)}</b><br>${esc(fmt(st.o))}${st.prog ? ` <i>(${st.prog()})</i>` : ''}</div>`; }).join('') || '<p>No tienes misiones secundarias activas. ¡Conversa con la gente de la ciudad!</p>';
  const done = SIDE.filter(q => S.side[q.id]?.st === 'done').length;
  await panel(`<h3>📌 Historia</h3>${c ? `<p><b>Capítulo ${S.main.ch + 1}/24 · ${esc(fmt(c.t))}</b></p><p>${esc(objective())}</p><p class="tip">💡 Conversa con la gente: siempre saben algo.</p>` : '<p>¡Completaste la historia! 🏆</p>'}
    <div class="bar"><i style="width:${S.main.ch / 24 * 100}%"></i></div><h3>Misiones secundarias (${done}/${SIDE.length} completadas)</h3>${side}`);
  void s;
}
async function bagPanel() { const ks = Object.keys(S.items).filter(k => IT[k]); await panel(`<h3>🎒 Mochila</h3>${ks.length ? ks.map(k => `<div class="row"><span>${IT[k].e} ${esc(IT[k].n)}</span><b>×${S.items[k]}</b></div>`).join('') : '<p>Vacía.</p>'}<p>💰 $${S.money.toFixed(0)} · ⭐ ${S.stars}</p>`); }
async function friendsPanel() { const fs = friends(); await panel(`<h3>💞 Amigos</h3>${fs.map(id => `<div class="row"><span>${esc(NAMES[id])}${S.met[id] ? '' : ' <i>(sin conocer)</i>'}</span><b style="color:#ff5fa8">${'♥'.repeat(hearts(id))}${'♡'.repeat(Math.max(0, 10 - hearts(id)))}</b></div>`).join('')}<p class="tip">Habla cada día con tus amigos y hazles regalos que les gusten.</p>`); }
async function vehPanel() {
  const c = S.veh.car; await panel(`<h3>🚦 Vehículos</h3>
  <div class="row"><span>🛼 Patines</span><b>${has('patines') || has('patines_pro') ? 'Sí (B)' : 'No'}</b></div>
  <div class="row"><span>🚲 Bicicleta</span><b>${S.veh.bike ? 'Sí (B)' : 'Bicicletería · $60'}</b></div>
  <div class="row"><span>🚗 Auto familiar</span><b>${c && !c.test ? `${c.fuel.toFixed(1)} / ${FUEL.tank} L` : has('licencia') ? '—' : 'Necesitas licencia'}</b></div>
  <div class="row"><span>🛴 Scooter de arriendo</span><b>$${RENT.unlock} + $${RENT.perMin}/min + $${RENT.perTile}/m</b></div>
  <div class="row"><span>🎟️ Cupones de scooter</span><b>${S.items.cupon || 0}</b></div>
  <p>Recorrido: 🚲 ${Math.round(S.stats.bike || 0)} m · 🛼 ${Math.round(S.stats.skate || 0)} m · 🛴 ${Math.round(S.stats.scooter || 0)} m · 🚗 ${Math.round(S.stats.car || 0)} m</p>`);
}
async function photo() {
  const p = W.player; const spots = { ferris: ['ba', 77, 5, 6], fountain: ['ba', 44.5, 33.5, 4], lake: ['ba', 70.5, 60.5, 6], castle: ['cds', 22.5, 20.5, 3] };
  const hit = Object.entries(spots).find(([, [m, x, y, r]]) => S.map === m && dist(p.x, p.y, x, y) < r);
  await transition(() => { }, '📸 ¡Clic!', 300);
  if (!hit) { toast('Linda foto, pero no es un lugar especial.'); return; }
  S.stats.photos = S.stats.photos || []; if (!S.stats.photos.includes(hit[0])) { S.stats.photos.push(hit[0]); toast(`🖼️ Foto: ${{ ferris: 'la noria', fountain: 'la fuente', lake: 'el lago', castle: 'el castillo de arena' }[hit[0]]}`); }
}
async function mapPanel() {
  await panel('<h3>🗺️ ' + esc(W.map.outdoor ? W.map.name : (W.map.out ? MAPS[W.map.out.map].name : W.map.name)) + '</h3><canvas id="mapc"></canvas><p class="tip">Las misiones no marcan el destino: pregunta a la gente de la ciudad.</p>', p => {
    const m = W.map.outdoor ? W.map : MAPS[W.map.out?.map || 'ba']; const c = p.querySelector('#mapc'); const s = Math.min(9, Math.floor(Math.min(innerWidth * .8, 760) / m.w)); c.width = m.w * s; c.height = m.h * s; c.style.width = '100%'; const x = c.getContext('2d');
    const col = { grass: '#8fd36a', flower: '#9ad870', path: '#ead7b5', side: '#d9d6d2', bike: '#3fae6a', road: '#5a5d66', cross: '#9a9da6', bikex: '#3fae6a', sand: '#f6dc9c', water: '#4fc3f7', plank: '#c89060', parking: '#80838c', gas: '#a0a3ac', stone: '#efc9a4', towel: '#f6dc9c' };
    for (let j = 0; j < m.h; j++) for (let i = 0; i < m.w; i++) { x.fillStyle = col[m.g[gi(m, i, j)]] || '#8fd36a'; x.fillRect(i * s, j * s, s, s); }
    x.font = `600 ${Math.max(9, s * 1.3)}px Fredoka`; x.textAlign = 'center';
    for (const b of m.bld) { x.fillStyle = b.roof || '#888'; x.fillRect(b.x * s, b.y * s, b.w * s, b.h * s); x.fillStyle = '#fff'; x.fillText(b.n, (b.x + b.w / 2) * s, (b.y + b.h / 2) * s); }
    for (const o of m.objs) if (['ferris', 'coaster', 'carousel', 'fountain'].includes(o.k)) { x.fillStyle = '#ff5fa8'; x.beginPath(); x.arc((o.x + o.w / 2) * s, (o.y + o.h / 2) * s, s * 1.2, 0, 7); x.fill(); }
    for (const [rx, ry] of m.rentals || []) { x.fillStyle = '#38d39f'; x.fillRect(rx * s, ry * s, s, s); }
    const px = W.map.outdoor ? W.player.x : W.map.out.x, py = W.map.outdoor ? W.player.y : W.map.out.y; x.fillStyle = '#ff2f7a'; x.strokeStyle = '#fff'; x.lineWidth = 3; x.beginPath(); x.arc(px * s, py * s, s * 1.1, 0, 7); x.fill(); x.stroke();
  });
}
async function optionsMenu() {
  const cp = ctlPrefs(), CM = { der: 'Movimiento a la izquierda', izq: 'Movimiento a la derecha', libre: 'Libre' };
  const opts = [`🔊 Sonido: ${S.sound !== false ? 'Sí' : 'No'}`, `✨ Calidad gráfica: ${['Baja', 'Media', 'Alta'][S.quality ?? 2]}`, '📤 Exportar partida (archivo)', `🎮 Controles: ${CM[cp.mode]}`, 'Volver'];
  const i = await choose(opts, { cancel: 4, pos: 'menu' });
  if (i === 3) return controlsMenu();
  if (i === 0) { S.sound = S.sound === false; setVolume(S.sound); }
  if (i === 1) { S.quality = ((S.quality ?? 2) + 1) % 3; applyQuality(); toast('Calidad: ' + ['Baja', 'Media', 'Alta'][S.quality]); }
  if (i === 2) exportSave();
}
async function controlsMenu() {
  for (; ;) {
    const cp = ctlPrefs(), SZ = [[.8, 'Pequeño'], [1, 'Normal'], [1.25, 'Grande']], sz = SZ.find(z => z[0] === cp.size) || SZ[1];
    const opts = [{ label: '🕹️ Movimiento a la izquierda', sub: 'acciones a la derecha' + (cp.mode === 'der' ? ' ✓' : '') }, { label: '🕹️ Movimiento a la derecha', sub: 'acciones a la izquierda' + (cp.mode === 'izq' ? ' ✓' : '') }, { label: '✋ Libre: ubicar cada control', sub: cp.mode === 'libre' ? 'activo ✓' : 'arrastrar' }, { label: `🔍 Tamaño: ${sz[1]}` }, { label: 'Volver' }];
    const i = await choose(opts, { cancel: 4, pos: 'menu', title: '🎮 Controles táctiles' });
    if (i === 0) saveCtl({ ...cp, mode: 'der' }); else if (i === 1) saveCtl({ ...cp, mode: 'izq' });
    else if (i === 2) { await editCtl(); toast('🎮 Controles guardados en este teléfono'); return; }
    else if (i === 3) saveCtl({ ...cp, size: SZ[(SZ.indexOf(sz) + 1) % 3][0] }); else return;
  }
}
export function applyQuality() { const q = S.quality ?? 2; E.forceNoFx = q === 0; E.maxScaleQ = [1.25, 1.75, 2.5][q]; E.tiltOn = q === 2; if (E.bloom) E.bloom.enabled = q > 0; if (E.r) { E.r.shadowMap.enabled = q > 0; E.scale = Math.min(E.scale, Math.max(E.minScale || 1, E.maxScaleQ)); } }
async function quitMenu() { const i = await ask(null, '¿Guardar y volver a la pantalla de inicio?', ['Sí', 'No']); if (i === 0) { writeSave(); G.onQuit && G.onQuit(); } }
void SIDE; void COLORS; void CAR_OK; void hash; void wait; void currentProfile; void logout; void nightLevel; void pushH; void popH; void CHAPTERS; void NPCS;
