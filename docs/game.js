/* Misión AMI — juego RPG de instalación de medidores AMI en SED.
 * Todo el arte se dibuja por código (sin imágenes externas).
 */
'use strict';
(() => {

// ======================================================================
// CONFIGURACIÓN
// ======================================================================
const TILE = 32, MW = 72, MH = 52;
const T = { GRASS: 0, ROAD: 1, WALK: 2, BUILD: 3, TREE: 4, DIRT: 5, LOT: 6, FIELD: 7, WATER: 8 };
const SOLID = [0, 0, 0, 1, 1, 0, 0, 0, 1];
const SPEED = [0.5, 1, 0.75, 0, 0, 0.8, 0.9, 0.45, 0]; // multiplicador de velocidad de la camioneta
const HR = [4, 16, 28, 40], VC = [4, 20, 36, 52];       // calles horizontales / verticales (2 pistas)
const RX0 = 4, RX1 = 53, RY0 = 4, RY1 = 41;
const YEAR = 2026, DAYS = 31;                          // 1 al 31 de diciembre
const START_MIN = 8 * 60 + 30, END_MIN = 18 * 60;      // jornada 08:30 - 18:00
const TIME_SCALE = 3;                                  // minutos de juego por segundo real
const CAP_MET = 8, CAP_TC = 6;                         // capacidad de la camioneta
const N_SED = 30;
const M_PER_TILE = 8;
const PLAYER = 'Vale', PARTNER = 'Nico', BOSS = 'Jefa Carmen';
const SAVE_KEY = 'misionAMI_save_v1';

const ITEMS = {
  mono:  { name: 'Medidor AMI monofásico directo', short: 'AMI monofásico directo', kind: 'met' },
  triD:  { name: 'Medidor AMI trifásico directo', short: 'AMI trifásico directo', kind: 'met' },
  triI:  { name: 'Medidor AMI trifásico indirecto', short: 'AMI trifásico indirecto', kind: 'met' },
  tc150: { name: 'Juego 3 TTCC 150/5 A', short: 'TTCC 150/5 A (x3)', kind: 'tc' },
  tc300: { name: 'Juego 3 TTCC 300/5 A', short: 'TTCC 300/5 A (x3)', kind: 'tc' },
  tc600: { name: 'Juego 3 TTCC 600/5 A', short: 'TTCC 600/5 A (x3)', kind: 'tc' },
};
const ITEM_KEYS = Object.keys(ITEMS);
// Regla simplificada: hasta 100 A medida directa; sobre eso indirecta con TTCC
// de razón inmediatamente superior a la corriente nominal en BT.
const RULES = {
  15:  { met: 'mono', tc: null,    fase: 'monofásica', v: '220' },
  45:  { met: 'triD', tc: null,    fase: 'trifásica',  v: '380/220' },
  75:  { met: 'triI', tc: 'tc150', fase: 'trifásica',  v: '380/220' },
  150: { met: 'triI', tc: 'tc300', fase: 'trifásica',  v: '380/220' },
  300: { met: 'triI', tc: 'tc600', fase: 'trifásica',  v: '380/220' },
};
const amps = kva => kva === 15 ? Math.round(kva * 1000 / 220) : Math.round(kva * 1000 / (Math.sqrt(3) * 380));
const INSTALL_MIN = { mono: 40, triD: 60, triI: 100 };
const MAINT = {
  acceso: { days: 1, req: 'Coordinar acceso con la Base (1 día)', done: 'la Base coordinó el acceso con el cliente', wait: 'la coordinación de acceso' },
  poda:   { days: 2, req: 'Solicitar cuadrilla de poda (2 días)', done: 'la cuadrilla de poda despejó la línea', wait: 'la cuadrilla de poda' },
  poste:  { days: 4, req: 'Solicitar cambio de poste (4 días)', done: 'la cuadrilla de líneas cambió el poste', wait: 'el cambio de poste' },
};
const ISSUE_TXT = {
  acceso: ['El portón del recinto está cerrado con candado y la SED queda adentro.',
           'Hay un perro bravo suelto justo bajo el poste. Así no se puede.',
           'El dueño del terreno no nos deja entrar a instalar.'],
  poda:   ['Las ramas de un árbol están tocando la línea de media tensión.',
           'Un aromo creció encima de la SED. Imposible trabajar seguro.'],
  poste:  ['El poste de madera está podrido en la base.',
           'El poste está inclinado y con grietas. No aguanta la escalera.'],
};
const ISSUE_SHORT = { acceso: 'sin acceso', poda: 'requiere poda', poste: 'poste en mal estado' };
const KVA_BY_ZONE = {
  residencial: [15, 15, 45, 45, 45, 75],
  comercial: [75, 150, 150, 300],
  industrial: [150, 300, 300],
  rural: [15, 15, 15, 45],
};
const SAFETY = [
  { q: 'Antes de subir al poste, ¿qué hacemos primero?',
    ok: 'Señalizar la zona y revisar el EPP', bad: ['Subir al tiro, vamos atrasados', 'Pedirle al vecino que sujete la escalera'],
    why: '¡Seguridad primero! Siempre se señaliza la zona y se revisa el EPP antes de trabajar.' },
  { q: '¿Qué EPP es obligatorio para trabajar en la SED?',
    ok: 'Casco, guantes dieléctricos, careta y arnés', bad: ['Gorro y lentes de sol', 'Solo el chaleco reflectante'],
    why: 'Sin casco, guantes dieléctricos, careta facial y arnés no se trabaja. Punto.' },
  { q: '¿Cómo verificamos que el lado de baja tensión está seguro?',
    ok: 'Medir ausencia de tensión con el detector', bad: ['Tocar rapidito con el dedo', 'Si no suena, está apagado'],
    why: 'Siempre se verifica ausencia de tensión con el instrumento. Nunca a la suerte.' },
  { q: 'Al usar la escalera en el poste...',
    ok: 'Amarrarla al poste y que el compañero la afirme', bad: ['Apoyarla nomás', 'Subir con el medidor en la mano'],
    why: 'La escalera se amarra al poste y el compañero la afirma desde abajo.' },
  { q: 'Al instalar los TTCC, el circuito secundario...',
    ok: 'Nunca debe quedar abierto con carga', bad: ['Puede quedar abierto, no pasa nada', 'Se conecta directo a la media tensión'],
    why: 'Un secundario de TTCC abierto con carga genera sobretensiones peligrosas. Siempre cortocircuitado o conectado.' },
];
const DOW = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const HOLIDAYS = { 8: 'Feriado de la Inmaculada Concepción', 25: 'Navidad' };

// ======================================================================
// UTILIDADES
// ======================================================================
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
let rnd = mulberry32(20261231);
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const rpick = a => a[Math.floor(rnd() * a.length)];
const mpick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
const hyp = Math.hypot;
const pad2 = n => String(n).padStart(2, '0');
const clockStr = m => `${pad2(Math.floor(m / 60))}:${pad2(Math.floor(m % 60))}`;
const dateOf = i => new Date(YEAR, 11, 1 + i);
const dateStr = i => { const d = dateOf(i); return `${DOW[d.getDay()]} ${d.getDate()} dic`; };
const isWorkday = i => { const d = dateOf(i); return d.getDay() !== 0 && !HOLIDAYS[d.getDate()]; };
const holidayName = i => { const d = dateOf(i); return HOLIDAYS[d.getDate()] || 'Domingo'; };

// ======================================================================
// MAPA
// ======================================================================
const map = new Uint8Array(MW * MH);
const tAt = (x, y) => (x < 0 || y < 0 || x >= MW || y >= MH) ? T.TREE : map[y * MW + x];
const tSet = (x, y, t) => { if (x >= 0 && y >= 0 && x < MW && y < MH) map[y * MW + x] = t; };
const inHR = y => HR.some(r => y === r || y === r + 1);
const inVC = x => VC.some(c => x === c || x === c + 1);
const isRoad = (x, y) => tAt(x, y) === T.ROAD;
const tileAtPx = (x, y) => tAt(Math.floor(x / TILE), Math.floor(y / TILE));
const buildings = [], poles = [], SEDS = [], wires = [], pumps = [];
const ROOFS = ['#b5483b', '#8e5a3c', '#3f6fa8', '#5b7f3a', '#a34f6e', '#c27b2e', '#6d6d7a'];
const WALLS = ['#efe3c8', '#e8d2b0', '#d9e4ec', '#f1e9da', '#e6d7d7'];
const BSTYLE = {
  bodega:  { roof: '#8d969e', wall: '#c3c9cf', label: 'BODEGA AMI' },
  base:    { roof: '#1f4fa3', wall: '#e9eef5', label: 'BASE OPERATIVA' },
  mall:    { roof: '#7a5ea8', wall: '#ece6f5', label: 'MALL' },
  super:   { roof: '#c0392b', wall: '#f5e6e3', label: 'SUPER' },
  clinic:  { roof: '#dfe9f2', wall: '#ffffff', label: 'CLÍNICA' },
  bencina: { roof: '#d35400', wall: '#f7e2d2', label: 'BENCINA' },
  school:  { roof: '#c9a227', wall: '#f7efd6', label: 'ESCUELA' },
  factory: { roof: '#6b7076', wall: '#b9bdc2', label: 'FÁBRICA' },
  taller:  { roof: '#4f5a63', wall: '#c8ccd0', label: 'TALLER' },
  farm:    { roof: '#8b4a2b', wall: '#e8d2b0', label: '' },
};
const SPOTS = {}; // puntos de interacción

function areaIs(x, y, w, h, t) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (tAt(i, j) !== t) return false; return true; }
function fillIf(x0, y0, x1, y1, t, only = T.GRASS) { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (tAt(x, y) === only) tSet(x, y, t); }
function addB(x, y, w, h, kind) {
  const st = BSTYLE[kind];
  const b = { x, y, w, h, kind, roof: st ? st.roof : rpick(ROOFS), wall: st ? st.wall : rpick(WALLS), label: st ? st.label : '' };
  buildings.push(b);
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) tSet(i, j, T.BUILD);
  return b;
}
function houseRow(x0, x1, y, h) {
  for (let x = x0; x + 2 <= x1; x += 4) {
    if (!areaIs(x, y, 3, h, T.GRASS)) continue;
    if (rnd() < 0.15) { tSet(x + 1, y + 1, T.TREE); continue; }
    addB(x, y, 3, h, 'house');
  }
}
function residential(x0, x1, y0, y1) {
  houseRow(x0, x1, y0, 3); houseRow(x0, x1, y1 - 2, 3);
  for (let y = y0 + 3; y <= y1 - 3; y++) for (let x = x0; x <= x1; x++) if (tAt(x, y) === T.GRASS && rnd() < 0.22) tSet(x, y, T.TREE);
}
function addPole(x, y) { if (!poles.some(p => p.x === x && p.y === y)) poles.push({ x, y, sed: -1 }); }
function zoneOf(x, y) {
  if (x >= 55) return 'rural';
  const bx = x <= 19 ? 0 : x <= 35 ? 1 : 2, by = y <= 15 ? 0 : y <= 27 ? 1 : y <= 39 ? 2 : 3;
  if (bx === 1 && by === 1) return 'comercial';
  if (bx === 1 && by === 2) return 'industrial';
  return 'residencial';
}

function genMap() {
  map.fill(T.GRASS);
  for (let y = RY0; y <= RY1; y++) for (let x = RX0; x <= RX1; x++) if (inHR(y) || inVC(x)) tSet(x, y, T.ROAD);
  fillIf(54, 22, 69, 23, T.DIRT); fillIf(63, 6, 64, 47, T.DIRT);
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    if (tAt(x, y) !== T.GRASS) continue;
    let near = false;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (isRoad(x + i, y + j)) near = true;
    if (near) tSet(x, y, T.WALK);
  }
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) if (x < 2 || y < 2 || x >= MW - 2 || y >= MH - 2) tSet(x, y, T.TREE);

  // Manzana 0,0: Bodega + Base
  addB(7, 7, 5, 4, 'bodega'); addB(13, 7, 6, 4, 'base'); fillIf(7, 11, 18, 14, T.LOT);
  SPOTS.bodega = { x: 9.5 * TILE, y: 11 * TILE + 14 };
  SPOTS.base = { x: 15.5 * TILE, y: 11 * TILE + 14 };
  // Manzana 1,0 residencial
  residential(23, 34, 7, 14);
  // Manzana 2,0 plaza
  fillIf(44, 10, 45, 11, T.WATER);
  for (let y = 7; y <= 14; y++) for (let x = 39; x <= 50; x++) {
    if (tAt(x, y) !== T.GRASS) continue;
    const edge = x === 39 || x === 50 || y === 7 || y === 14;
    if ((edge && rnd() < 0.55) || (!edge && rnd() < 0.08 && Math.abs(x - 44.5) > 2 && Math.abs(y - 10.5) > 2)) tSet(x, y, T.TREE);
  }
  // Manzana 0,1
  residential(7, 18, 19, 26);
  // Manzana 1,1 comercial
  addB(23, 19, 6, 4, 'mall'); addB(30, 19, 5, 4, 'super'); addB(23, 24, 5, 3, 'clinic'); fillIf(23, 23, 34, 26, T.LOT);
  // Manzana 2,1 con bencinera
  houseRow(39, 45, 19, 3); houseRow(39, 45, 24, 3);
  addB(47, 19, 4, 2, 'bencina'); fillIf(46, 21, 50, 26, T.LOT);
  pumps.push({ x: 48.5 * TILE, y: 23.5 * TILE });
  SPOTS.pump = pumps[0];
  // Manzana 0,2
  addB(7, 31, 7, 5, 'school'); fillIf(7, 36, 13, 38, T.LOT); houseRow(15, 18, 31, 3); houseRow(15, 18, 36, 3);
  // Manzana 1,2 industrial
  addB(23, 31, 7, 4, 'factory'); addB(31, 31, 4, 3, 'taller'); fillIf(23, 35, 34, 38, T.LOT); fillIf(31, 34, 34, 34, T.LOT);
  // Manzana 2,2
  residential(39, 50, 31, 38);
  // Franja sur, norte y oeste
  houseRow(4, 52, 43, 3);
  for (let y = 46; y <= 49; y++) for (let x = 2; x <= 54; x++) if (tAt(x, y) === T.GRASS && rnd() < 0.3) tSet(x, y, T.TREE);
  for (let x = 2; x <= 54; x++) if (tAt(x, 2) === T.GRASS && rnd() < 0.4) tSet(x, 2, T.TREE);
  for (let y = 2; y < MH - 2; y++) if (tAt(2, y) === T.GRASS && rnd() < 0.4) tSet(2, y, T.TREE);
  // Sector rural
  fillIf(56, 8, 61, 12, T.FIELD); fillIf(66, 8, 69, 18, T.FIELD); fillIf(56, 26, 61, 33, T.FIELD);
  fillIf(66, 27, 69, 36, T.FIELD); fillIf(56, 41, 61, 47, T.FIELD);
  addB(57, 15, 3, 3, 'farm'); addB(66, 38, 3, 3, 'farm'); addB(66, 19, 3, 2, 'farm');
  for (let y = 2; y < MH - 2; y++) for (let x = 55; x < MW - 2; x++) {
    if (tAt(x, y) !== T.GRASS) continue;
    let nearDirt = false;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (tAt(x + i, y + j) === T.DIRT) nearDirt = true;
    if (!nearDirt && rnd() < 0.2) tSet(x, y, T.TREE);
  }

  // Postes de la red de media tensión
  for (const r of HR) for (let x = RX0 - 1; x <= RX1 + 1; x++) {
    if (x % 4 !== 2 || tAt(x, r - 1) !== T.WALK || VC.some(c => x >= c - 1 && x <= c + 2)) continue;
    addPole(x, r - 1);
  }
  for (let x = RX0; x <= RX1; x++) {
    if (x % 4 !== 0 || tAt(x, 42) !== T.WALK || VC.some(c => x >= c - 1 && x <= c + 2)) continue;
    addPole(x, 42);
  }
  for (const c of VC) for (let y = RY0 - 1; y <= RY1 + 1; y++) {
    if (y % 4 !== 2 || tAt(c - 1, y) !== T.WALK || HR.some(r => y >= r - 1 && y <= r + 2)) continue;
    addPole(c - 1, y);
  }
  for (let x = 56; x <= 69; x += 4) { if (tAt(x, 21) === T.DIRT) continue; tSet(x, 21, T.GRASS); addPole(x, 21); }
  for (let y = 7; y <= 46; y += 4) { if (y >= 20 && y <= 24) continue; tSet(62, y, T.GRASS); addPole(62, y); }

  for (const a of poles) for (const b of poles) {
    if (a === b) continue;
    if (a.y === b.y && b.x > a.x && b.x - a.x <= 6 && !poles.some(p => p.y === a.y && p.x > a.x && p.x < b.x)) wires.push([a, b]);
    if (a.x === b.x && b.y > a.y && b.y - a.y <= 6 && !poles.some(p => p.x === a.x && p.y > a.y && p.y < b.y)) wires.push([a, b]);
  }

  // Subestaciones (SED)
  const sh = poles.slice();
  for (let i = sh.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [sh[i], sh[j]] = [sh[j], sh[i]]; }
  const used = new Set();
  for (const p of sh) {
    if (SEDS.length >= N_SED) break;
    if (SEDS.some(s => Math.abs(s.x - p.x) + Math.abs(s.y - p.y) < 5)) continue;
    const zone = zoneOf(p.x, p.y);
    const kva = rpick(KVA_BY_ZONE[zone]);
    let issue = 'none'; const r = rnd();
    if (zone === 'rural') { if (r < 0.3) issue = 'poda'; else if (r < 0.4) issue = 'poste'; else if (r < 0.52) issue = 'acceso'; }
    else { if (r < 0.14) issue = 'poda'; else if (r < 0.23) issue = 'poste'; else if (r < 0.35) issue = 'acceso'; }
    let id; do { id = 'SED-' + ri(1000, 9999); } while (used.has(id)); used.add(id);
    p.sed = SEDS.length;
    SEDS.push({ id, x: p.x, y: p.y, px: p.x * TILE + 16, py: p.y * TILE + 28, kva, zone, issue, variant: issue === 'none' ? '' : rpick(ISSUE_TXT[issue]) });
  }
}

// ======================================================================
// CANVAS Y PRE-RENDER DEL MAPA
// ======================================================================
const cvs = document.getElementById('c');
const ctx = cvs.getContext('2d');
// sw/sh = área segura para la interfaz (sin notch); W0/H0 = pantalla completa
let sw = 0, sh = 0, W0 = 0, H0 = 0, dpr = 1;
const inset = { t: 0, r: 0, b: 0, l: 0 };
const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = window.navigator.standalone === true || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  W0 = window.innerWidth; H0 = window.innerHeight;
  const cs = getComputedStyle(document.documentElement);
  for (const k of ['t', 'r', 'b', 'l']) inset[k] = Math.min(80, parseFloat(cs.getPropertyValue('--sa' + k)) || 0);
  sw = W0 - inset.l - inset.r; sh = H0 - inset.t - inset.b;
  cvs.width = Math.round(W0 * dpr); cvs.height = Math.round(H0 * dpr);
  cvs.style.width = W0 + 'px'; cvs.style.height = H0 + 'px';
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 250));
if (window.visualViewport) window.visualViewport.addEventListener('resize', resize);
resize();
function uiT() { ctx.setTransform(dpr, 0, 0, dpr, inset.l * dpr, inset.t * dpr); }
const isPortraitPhone = () => touchMode && H0 > W0 && W0 < 700;

const bg = document.createElement('canvas');
bg.width = MW * TILE; bg.height = MH * TILE;
const mini = document.createElement('canvas');
mini.width = MW * 4; mini.height = MH * 4;

function drawTree(g, x, y, r) {
  g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.ellipse(x + 2, y + 12, r * 0.9, r * 0.45, 0, 0, 7); g.fill();
  g.fillStyle = '#6b4a2b'; g.fillRect(x - 3, y, 6, 12);
  g.fillStyle = '#2e7031'; g.beginPath(); g.arc(x, y - 4, r, 0, 7); g.fill();
  g.fillStyle = '#3d8c3a'; g.beginPath(); g.arc(x - r * 0.3, y - 4 - r * 0.3, r * 0.6, 0, 7); g.fill();
  g.fillStyle = '#5aa84d'; g.beginPath(); g.arc(x - r * 0.45, y - 4 - r * 0.45, r * 0.25, 0, 7); g.fill();
}

function drawBuilding(g, b) {
  const x = b.x * TILE, y = b.y * TILE, w = b.w * TILE, h = b.h * TILE, wallH = 18;
  g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x + 5, y + 6, w, h);
  g.fillStyle = b.roof; g.fillRect(x, y, w, h - wallH);
  if (b.kind === 'house' || b.kind === 'farm') {
    g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x, y + (h - wallH) / 2, w, (h - wallH) / 2);
    g.fillStyle = 'rgba(255,255,255,.15)'; g.fillRect(x, y + (h - wallH) / 2 - 2, w, 3);
    g.fillStyle = 'rgba(0,0,0,.12)';
    for (let i = 6; i < h - wallH; i += 6) g.fillRect(x, y + i, w, 1);
  } else {
    g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x + 4, y + 4, w - 8, h - wallH - 8);
    g.fillStyle = 'rgba(0,0,0,.15)';
    for (let i = 10; i < w - 6; i += 18) g.fillRect(x + i, y + 8, 8, 6);
  }
  g.fillStyle = b.wall; g.fillRect(x, y + h - wallH, w, wallH);
  g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(x, y + h - wallH, w, 2);
  // ventanas y puerta
  const doorX = x + w / 2 - 6;
  g.fillStyle = '#3b6a8f';
  for (let i = x + 6; i < x + w - 12; i += 18) if (Math.abs(i - doorX) > 14) g.fillRect(i, y + h - wallH + 5, 10, 8);
  g.fillStyle = b.kind === 'bodega' || b.kind === 'factory' ? '#5d6670' : '#6b4630';
  const dw = b.kind === 'bodega' || b.kind === 'factory' ? 22 : 12;
  g.fillRect(x + w / 2 - dw / 2, y + h - wallH + 3, dw, wallH - 3);
  if (b.label) {
    g.font = `bold ${b.w >= 5 ? 13 : 10}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    const ty = y + (h - wallH) / 2;
    const tw = g.measureText(b.label).width + 10;
    g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(x + w / 2 - tw / 2, ty - 9, tw, 18);
    g.fillStyle = '#14213d'; g.fillText(b.label, x + w / 2, ty + 1);
  }
  if (b.kind === 'base') { // logo genérico rayo
    g.fillStyle = '#ffd21f'; g.beginPath();
    g.moveTo(x + 14, y + 6); g.lineTo(x + 8, y + 18); g.lineTo(x + 13, y + 18); g.lineTo(x + 10, y + 28); g.lineTo(x + 19, y + 14); g.lineTo(x + 14, y + 14); g.closePath(); g.fill();
  }
}

const ground3d = document.createElement('canvas');
function renderBG() {
  const g = bg.getContext('2d');
  const r = mulberry32(99);
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    const t = tAt(x, y), px = x * TILE, py = y * TILE;
    const ground = (t === T.TREE || t === T.BUILD) ? T.GRASS : t;
    switch (ground) {
      case T.GRASS:
        g.fillStyle = '#68a94a'; g.fillRect(px, py, TILE, TILE);
        for (let i = 0; i < 4; i++) { g.fillStyle = r() < 0.5 ? '#5c9a40' : '#79b95a'; g.fillRect(px + r() * 28, py + r() * 28, 3, 3); }
        if (r() < 0.06) { g.fillStyle = r() < 0.5 ? '#f6e05e' : '#f8f8f8'; g.fillRect(px + r() * 26, py + r() * 26, 3, 3); }
        break;
      case T.WALK:
        g.fillStyle = '#cdc6b5'; g.fillRect(px, py, TILE, TILE);
        g.fillStyle = '#b9b19e'; g.fillRect(px, py, TILE, 1); g.fillRect(px, py, 1, TILE); g.fillRect(px + 16, py, 1, TILE);
        break;
      case T.ROAD: {
        g.fillStyle = '#4b4d52'; g.fillRect(px, py, TILE, TILE);
        g.fillStyle = 'rgba(255,255,255,.04)'; g.fillRect(px + r() * 28, py + r() * 28, 4, 2);
        const hr = inHR(y), vc = inVC(x);
        if (hr && !vc) {
          if (HR.includes(y)) { g.fillStyle = '#f2c94c'; g.fillRect(px + 3, py + TILE - 1, 10, 2); g.fillRect(px + 19, py + TILE - 1, 10, 2); }
          if (inVC(x - 1) || inVC(x + 1)) { g.fillStyle = '#e8e8e8'; for (let i = 0; i < 4; i++) g.fillRect(px + 6, py + 2 + i * 8, 20, 4); }
        }
        if (vc && !hr) {
          if (VC.includes(x)) { g.fillStyle = '#f2c94c'; g.fillRect(px + TILE - 1, py + 3, 2, 10); g.fillRect(px + TILE - 1, py + 19, 2, 10); }
          if (inHR(y - 1) || inHR(y + 1)) { g.fillStyle = '#e8e8e8'; for (let i = 0; i < 4; i++) g.fillRect(px + 2 + i * 8, py + 6, 4, 20); }
        }
        break; }
      case T.DIRT:
        g.fillStyle = '#b38b59'; g.fillRect(px, py, TILE, TILE);
        g.fillStyle = '#9e7748'; for (let i = 0; i < 3; i++) g.fillRect(px + r() * 28, py + r() * 28, 4, 3);
        break;
      case T.LOT:
        g.fillStyle = '#62656b'; g.fillRect(px, py, TILE, TILE);
        if (x % 2 === 0) { g.fillStyle = '#e8e8e8'; g.fillRect(px, py + 6, 2, 20); }
        break;
      case T.FIELD:
        g.fillStyle = '#8b6b3d'; g.fillRect(px, py, TILE, TILE);
        g.fillStyle = '#6aa046'; for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) g.fillRect(px + 3 + k * 8, py + 3 + i * 8, 4, 4);
        break;
      case T.WATER:
        g.fillStyle = '#3d8fd6'; g.fillRect(px, py, TILE, TILE);
        g.fillStyle = '#8cc8f2'; g.fillRect(px + r() * 20, py + r() * 24, 8, 2);
        break;
    }
  }
  // copia del suelo (sin edificios ni árboles) para el renderizador 3D
  ground3d.width = bg.width; ground3d.height = bg.height; ground3d.getContext('2d').drawImage(bg, 0, 0);
  // fuente de la plaza
  g.fillStyle = '#d8d8d8'; g.beginPath(); g.arc(45 * TILE, 11 * TILE, 10, 0, 7); g.fill();
  g.fillStyle = '#bfe3ff'; g.beginPath(); g.arc(45 * TILE, 11 * TILE, 5, 0, 7); g.fill();
  // bencinera: isla y surtidores
  for (const p of pumps) {
    g.fillStyle = '#d9d9d9'; g.fillRect(p.x - 26, p.y - 8, 52, 16);
    g.fillStyle = '#e74c3c'; g.fillRect(p.x - 20, p.y - 12, 12, 18); g.fillRect(p.x + 8, p.y - 12, 12, 18);
    g.fillStyle = '#fff'; g.fillRect(p.x - 18, p.y - 9, 8, 5); g.fillRect(p.x + 10, p.y - 9, 8, 5);
  }
  // árboles y edificios ordenados por profundidad
  const items = [];
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) if (tAt(x, y) === T.TREE) items.push({ y: (y + 1) * TILE, f: () => drawTree(g, x * TILE + 16, y * TILE + 14, 13 + ((x * 7 + y * 3) % 4)) });
  for (const b of buildings) items.push({ y: (b.y + b.h) * TILE, f: () => drawBuilding(g, b) });
  items.sort((a, b) => a.y - b.y).forEach(i => i.f());

  // minimapa
  const m = mini.getContext('2d');
  const COL = ['#6aa84f', '#4b4d52', '#cdc6b5', '#9b6b4e', '#2e7031', '#b38b59', '#7a7d83', '#8b6b3d', '#3d8fd6'];
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) { m.fillStyle = COL[tAt(x, y)]; m.fillRect(x * 4, y * 4, 4, 4); }
  for (const b of buildings) { m.fillStyle = b.roof; m.fillRect(b.x * 4, b.y * 4, b.w * 4, b.h * 4); }
}

// ======================================================================
// SONIDO
// ======================================================================
let actx = null;
function ensureAudio() {
  try {
    if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
    else if (actx.state === 'suspended') actx.resume();
  } catch (e) { actx = null; }
}
// iOS solo habilita el audio dentro de un toque: se desbloquea con un sonido mudo
function unlockAudio() {
  ensureAudio();
  if (!actx || actx._unlocked) return;
  try { const b = actx.createBuffer(1, 1, 22050), s = actx.createBufferSource(); s.buffer = b; s.connect(actx.destination); s.start(0); actx._unlocked = true; } catch (e) { /* */ }
}
['touchend', 'click', 'keydown'].forEach(ev => window.addEventListener(ev, unlockAudio, { passive: true }));
document.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
['gesturestart', 'gesturechange', 'dblclick'].forEach(ev => document.addEventListener(ev, e => e.preventDefault(), { passive: false }));
function beep(f = 660, d = 0.06, type = 'square', v = 0.035, delay = 0) {
  if (!actx) return;
  try {
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = type; o.frequency.value = f; o.connect(g); g.connect(actx.destination);
    const t = actx.currentTime + delay;
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.start(t); o.stop(t + d + 0.02);
  } catch (e) { /* sin audio */ }
}
const sfx = {
  blip: () => beep(880, 0.03, 'square', 0.015),
  ok: () => { beep(660, 0.08); beep(990, 0.1, 'square', 0.035, 0.08); },
  bad: () => { beep(220, 0.15, 'sawtooth', 0.04); beep(160, 0.2, 'sawtooth', 0.04, 0.12); },
  win: () => { [523, 659, 784, 1046].forEach((f, i) => beep(f, 0.14, 'square', 0.04, i * 0.12)); },
  crash: () => { beep(120, 0.25, 'sawtooth', 0.06); beep(80, 0.3, 'square', 0.05, 0.05); },
  horn: () => { beep(415, 0.18, 'square', 0.03); beep(440, 0.18, 'square', 0.03); },
  radio: () => { beep(1200, 0.05, 'sine', 0.03); beep(900, 0.05, 'sine', 0.03, 0.07); },
};

// ======================================================================
// ESTADO
// ======================================================================
let S = null;          // estado guardable
let gameOn = false;
const P = { x: 0, y: 0, dir: 0, moving: false, t: 0 };
const PT = { x: 0, y: 0, dir: 0, moving: false, t: 0 };
const TR = { x: 0, y: 0, a: 0, v: 0 };
let trail = [];
const cars = [];
const npcs = [];
const cam = { x: 0, y: 0, z: 1 };
let toasts = [];
let crashCD = 0, fuelWarned = false, globalT = 0;

function newState() {
  const need = {}; ITEM_KEYS.forEach(k => need[k] = 0);
  SEDS.forEach(s => { const r = RULES[s.kva]; need[r.met]++; if (r.tc) need[r.tc]++; });
  const bodega = {}; ITEM_KEYS.forEach(k => bodega[k] = need[k] + 2);
  const truck = {}; ITEM_KEYS.forEach(k => truck[k] = 0);
  return {
    v: 1, dayIdx: 0, min: START_MIN,
    seds: SEDS.map(() => ({ status: 'nueva', inspected: false, readyDay: -1, talkDay: -1, day: -1 })),
    truck, bodega, fuel: 100, inTruck: false, gps: -1, today: 0,
    stats: { errors: 0, crashes: 0, unsafe: 0, dist: 0 },
    tut: { bodega: false, gps: false },
    pos: null,
  };
}
const ST = i => S.seds[i];
const installedCount = () => S.seds.filter(s => s.status === 'instalada').length;
function workdaysLeft() { let n = 0; for (let i = S.dayIdx; i < DAYS; i++) if (isWorkday(i)) n++; return n; }
const metInTruck = () => S.truck.mono + S.truck.triD + S.truck.triI;
const tcInTruck = () => S.truck.tc150 + S.truck.tc300 + S.truck.tc600;

function save() {
  if (!S) return;
  S.pos = { px: P.x, py: P.y, tx: TR.x, ty: TR.y, ta: TR.a, kx: PT.x, ky: PT.y };
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) { /* sin almacenamiento */ }
}
function loadSave() {
  try {
    const d = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (d && d.v === 1 && Array.isArray(d.seds) && d.seds.length === SEDS.length) return d;
  } catch (e) { /* save corrupto */ }
  return null;
}
function hasSave() { return !!loadSave(); }

function placeAtBase() {
  TR.x = 12 * TILE + 16; TR.y = 13 * TILE + 8; TR.a = 0; TR.v = 0;
  P.x = 14 * TILE + 16; P.y = 12 * TILE + 20; P.dir = 3;
  PT.x = 16 * TILE + 4; PT.y = 12 * TILE + 22; PT.dir = 3;
  S.inTruck = false; trail = [];
}

// ======================================================================
// ENTRADA (teclado + táctil)
// ======================================================================
const input = { keys: {}, ax: 0, ay: 0, aP: false, bP: false, bHeld: false, mapP: false, menuP: false, joy: null, ptr: new Map(),
  navX: 0, navY: 0, tX: 0, tY: 0, lX: 0, lY: 0 };
let touchMode = (navigator.maxTouchPoints || 0) > 0;

function btns() {
  return {
    A: { x: sw - 62, y: sh - 78, r: 36 },
    B: { x: sw - 146, y: sh - 46, r: 28 },
    MENU: { x: sw - 72, y: 8, w: 64, h: 32 },
    MAP: { x: sw - 142, y: 8, w: 64, h: 32 },
  };
}
const inRect = (x, y, r) => x >= r.x && y >= r.y && x <= r.x + r.w && y <= r.y + r.h;

window.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'tab'].includes(k)) e.preventDefault();
  ensureAudio();
  if (!input.keys[k]) {
    if (k === ' ' || k === 'enter' || k === 'z' || k === 'e') input.aP = true;
    if (k === 'escape' || k === 'x' || k === 'backspace' || k === 'q') input.bP = true;
    if (k === 'm' || k === 'tab') input.mapP = true;
    if (k === 'h' && S && S.inTruck) sfx.horn();
    if (k === 'arrowup' || k === 'w') input.pendY = -1;
    if (k === 'arrowdown' || k === 's') input.pendY = 1;
    if (k === 'arrowleft' || k === 'a') input.pendX = -1;
    if (k === 'arrowright' || k === 'd') input.pendX = 1;
  }
  input.keys[k] = true;
});
window.addEventListener('keyup', e => { input.keys[e.key.toLowerCase()] = false; });
window.addEventListener('blur', () => { input.keys = {}; input.joy = null; input.ptr.clear(); });

cvs.addEventListener('pointerdown', e => {
  e.preventDefault(); ensureAudio();
  if (e.pointerType === 'touch') touchMode = true;
  const x = e.clientX - inset.l, y = e.clientY - inset.t, b = btns();
  const ctl = touchMode && !(modal && (modal.type === 'title' || modal.type === 'final'));
  if (ctl && hyp(x - b.A.x, y - b.A.y) < b.A.r + 12) { input.aP = true; input.ptr.set(e.pointerId, 'A'); return; }
  if (ctl && hyp(x - b.B.x, y - b.B.y) < b.B.r + 12) { input.bP = true; input.ptr.set(e.pointerId, 'B'); return; }
  if (modal) {
    const hits = modal.hits || [];
    for (let i = hits.length - 1; i >= 0; i--) { const h = hits[i]; if (inRect(x, y, h)) { sfx.blip(); h.fn(); return; } }
    if (modal.type === 'say' || modal.type === 'mini') input.aP = true;
    return;
  }
  if (gameOn && inRect(x, y, b.MENU)) { input.menuP = true; return; }
  if (gameOn && inRect(x, y, b.MAP)) { input.mapP = true; return; }
  if (x < sw * 0.62) { input.joy = { id: e.pointerId, ox: x, oy: y, x, y }; input.ptr.set(e.pointerId, 'J'); }
});
cvs.addEventListener('pointermove', e => {
  const j = input.joy;
  if (j && j.id === e.pointerId) {
    j.x = e.clientX - inset.l; j.y = e.clientY - inset.t;
    const d = hyp(j.x - j.ox, j.y - j.oy);
    if (d > 60) { j.ox = j.x - (j.x - j.ox) * 60 / d; j.oy = j.y - (j.y - j.oy) * 60 / d; }
  }
});
function ptrUp(e) {
  const k = input.ptr.get(e.pointerId); input.ptr.delete(e.pointerId);
  if (k === 'J' && input.joy && input.joy.id === e.pointerId) input.joy = null;
}
cvs.addEventListener('pointerup', ptrUp);
cvs.addEventListener('pointercancel', ptrUp);
cvs.addEventListener('contextmenu', e => e.preventDefault());

function computeInput(dt) {
  let ax = 0, ay = 0; const k = input.keys;
  if (k.arrowleft || k.a) ax -= 1; if (k.arrowright || k.d) ax += 1;
  if (k.arrowup || k.w) ay -= 1; if (k.arrowdown || k.s) ay += 1;
  if (input.joy) {
    const j = input.joy; let dx = (j.x - j.ox) / 50, dy = (j.y - j.oy) / 50;
    const l = hyp(dx, dy); if (l > 1) { dx /= l; dy /= l; }
    if (l > 0.15) { ax = dx; ay = dy; }
  } else { const l = hyp(ax, ay); if (l > 1) { ax /= l; ay /= l; } }
  input.ax = ax; input.ay = ay;
  input.bHeld = !!(k.x || k.shift) || [...input.ptr.values()].includes('B');
  const ny = ay > 0.55 ? 1 : ay < -0.55 ? -1 : 0, nx = ax > 0.55 ? 1 : ax < -0.55 ? -1 : 0;
  input.tY -= dt; input.tX -= dt;
  if (ny && (ny !== input.lY || input.tY <= 0)) { input.navY = ny; input.tY = ny !== input.lY ? 0.38 : 0.12; } else input.navY = 0;
  if (nx && (nx !== input.lX || input.tX <= 0)) { input.navX = nx; input.tX = nx !== input.lX ? 0.38 : 0.12; } else input.navX = 0;
  input.lY = ny; input.lX = nx;
  if (input.pendY) { if (!input.navY && ny !== input.pendY) input.navY = input.pendY; input.pendY = 0; }
  if (input.pendX) { if (!input.navX && nx !== input.pendX) input.navX = input.pendX; input.pendX = 0; }
}
function clearEdges() { input.aP = input.bP = input.mapP = input.menuP = false; input.navX = input.navY = 0; }

// ======================================================================
// SISTEMA DE DIÁLOGOS / MENÚS (estilo RPG)
// ======================================================================
let modal = null;
let busy = 0;
function run(fn) { busy++; Promise.resolve().then(fn).catch(err => console.error(err)).finally(() => { busy--; }); }
function closeModal(m, val) { if (modal === m) modal = null; m.res(val); }
function say(text, who) { return new Promise(res => { modal = { type: 'say', text, who, shown: 0, res, hits: [] }; }); }
function choose(prompt, options, opt = {}) {
  return new Promise(res => { modal = { type: 'choose', prompt, options, who: opt.who, cancel: opt.cancel !== false, idx: 0, scroll: 0, res, hits: [] }; });
}
function passTime(minutes, label) {
  return new Promise(res => { modal = { type: 'wait', label, minutes, dur: Math.min(1.8, 0.7 + minutes / 90), el: 0, start: S.min, res, hits: [] }; });
}
function minigame(title) {
  return new Promise(res => { modal = { type: 'mini', title, pos: 0, dir: 1, speed: 0.85, zone: 0.4, zw: 0.2, hitsOk: 0, misses: 0, need: 3, flash: 0, flashOk: false, res, hits: [] }; newZone(modal); });
}
function newZone(m) { m.zw = Math.max(0.12, 0.22 - m.hitsOk * 0.03); m.zone = 0.1 + Math.random() * (0.8 - m.zw); }
function toast(text, sec = 3) { toasts.push({ text, t: sec }); if (toasts.length > 3) toasts.shift(); }

function updateModal(dt) {
  const m = modal;
  if (m.type === 'say') {
    const before = Math.floor(m.shown);
    m.shown += dt * 75;
    if (Math.floor(m.shown) !== before && Math.floor(m.shown) % 3 === 0 && m.shown < m.text.length) sfx.blip();
    if (input.aP || input.bP) {
      if (m.shown < m.text.length) m.shown = m.text.length;
      else closeModal(m);
    }
  } else if (m.type === 'choose') {
    if (input.navY) { m.idx = (m.idx + input.navY + m.options.length) % m.options.length; sfx.blip(); }
    if (input.aP) closeModal(m, m.idx);
    else if (input.bP && m.cancel) closeModal(m, -1);
  } else if (m.type === 'wait') {
    m.el += dt;
    S.min = m.start + m.minutes * Math.min(1, m.el / m.dur);
    updateCars(dt);
    if (m.el >= m.dur) { S.min = m.start + m.minutes; closeModal(m); }
  } else if (m.type === 'mini') {
    m.pos += m.dir * m.speed * dt * (1 + m.hitsOk * 0.25);
    if (m.pos > 1) { m.pos = 1; m.dir = -1; } if (m.pos < 0) { m.pos = 0; m.dir = 1; }
    m.flash = Math.max(0, m.flash - dt);
    if (input.aP) {
      if (m.pos >= m.zone && m.pos <= m.zone + m.zw) { m.hitsOk++; m.flash = 0.35; m.flashOk = true; sfx.ok(); newZone(m); }
      else { m.misses++; m.flash = 0.35; m.flashOk = false; sfx.bad(); }
      if (m.hitsOk >= m.need) closeModal(m, { misses: m.misses });
    }
  } else if (m.type === 'bodega') {
    const rows = ITEM_KEYS.length + 1;
    if (input.navY) { m.idx = (m.idx + input.navY + rows) % rows; sfx.blip(); }
    if (m.idx < ITEM_KEYS.length && input.navX) bodegaMove(ITEM_KEYS[m.idx], input.navX);
    if ((input.aP && m.idx === ITEM_KEYS.length) || input.bP) closeModal(m, m.changed);
    else if (input.aP) bodegaMove(ITEM_KEYS[m.idx], 1);
  } else if (m.type === 'map') {
    if (input.aP || input.bP || input.mapP) closeModal(m);
  } else if (m.type === 'title') {
    const n = m.options.length;
    if (input.navY) { m.idx = (m.idx + input.navY + n) % n; sfx.blip(); }
    if (input.aP) m.options[m.idx].fn();
  } else if (m.type === 'final') {
    if (input.aP) m.restart();
  }
}

function bodegaMove(k, d) {
  const isMet = ITEMS[k].kind === 'met';
  if (d > 0) {
    if (S.bodega[k] <= 0) { toast('No queda stock en bodega'); sfx.bad(); return; }
    if (isMet && metInTruck() >= CAP_MET) { toast(`Camioneta llena: máx. ${CAP_MET} medidores`); sfx.bad(); return; }
    if (!isMet && tcInTruck() >= CAP_TC) { toast(`Camioneta llena: máx. ${CAP_TC} juegos de TTCC`); sfx.bad(); return; }
    S.bodega[k]--; S.truck[k]++; modal.changed = true; sfx.blip();
  } else {
    if (S.truck[k] <= 0) return;
    S.truck[k]--; S.bodega[k]++; modal.changed = true; sfx.blip();
  }
}

// ======================================================================
// MUNDO: actualización
// ======================================================================
function walkable(x, y) {
  for (const [dx, dy] of [[-6, -4], [6, -4], [-6, 3], [6, 3]]) {
    const px = x + dx, py = y + dy;
    if (px < 0 || py < 0 || px >= MW * TILE || py >= MH * TILE) return false;
    if (SOLID[tileAtPx(px, py)]) return false;
  }
  return true;
}
function moveWalker(o, dx, dy) {
  let moved = false;
  if (dx && walkable(o.x + dx, o.y)) { o.x += dx; moved = true; }
  if (dy && walkable(o.x, o.y + dy)) { o.y += dy; moved = true; }
  if (Math.abs(dx) > Math.abs(dy)) o.dir = dx < 0 ? 1 : 2; else if (dy) o.dir = dy < 0 ? 3 : 0;
  return moved;
}
function truckFree(x, y, a) {
  const c = Math.cos(a), s = Math.sin(a);
  for (const lx of [-21, 0, 21]) for (const ly of [-9, 9]) {
    const px = x + lx * c - ly * s, py = y + lx * s + ly * c;
    if (px < 0 || py < 0 || px >= MW * TILE || py >= MH * TILE) return false;
    if (SOLID[tileAtPx(px, py)]) return false;
  }
  return true;
}

function updateTruck(dt) {
  const mag = hyp(input.ax, input.ay);
  const tile = tileAtPx(TR.x, TR.y);
  let maxS = 230 * SPEED[tile];
  if (S.fuel <= 0) maxS = 35;
  let target = 0;
  if (mag > 0.2) {
    const ta = Math.atan2(input.ay, input.ax);
    const diff = angDiff(ta, TR.a);
    if (Math.abs(diff) > 2.4 && TR.v < 40) target = -90 * mag;
    else {
      const turn = 3.4 * dt * Math.min(1, Math.abs(TR.v) / 60 + 0.2);
      TR.a += clamp(diff, -turn, turn);
      target = maxS * mag * (1 - Math.min(1, Math.abs(diff) / Math.PI) * 0.75);
    }
  }
  const acc = Math.abs(target) > Math.abs(TR.v) && Math.sign(target || 1) === Math.sign(TR.v || target || 1) ? 240 : 420;
  TR.v += clamp(target - TR.v, -acc * dt, acc * dt);
  if (input.bHeld) TR.v *= Math.pow(0.01, dt);
  const nx = TR.x + Math.cos(TR.a) * TR.v * dt, ny = TR.y + Math.sin(TR.a) * TR.v * dt;
  if (truckFree(nx, ny, TR.a)) { TR.x = nx; TR.y = ny; }
  else if (truckFree(nx, TR.y, TR.a)) { TR.x = nx; TR.v *= 0.7; }
  else if (truckFree(TR.x, ny, TR.a)) { TR.y = ny; TR.v *= 0.7; }
  else { if (Math.abs(TR.v) > 120) sfx.crash(); TR.v *= -0.3; }
  const d = Math.abs(TR.v * dt);
  S.stats.dist += d;
  if (S.fuel > 0 && d > 0) {
    S.fuel = Math.max(0, S.fuel - d * 0.0011);
    if (S.fuel < 20 && !fuelWarned) { fuelWarned = true; toast('⛽ Queda poca bencina. Pasa a la BENCINERA.', 4); }
    if (S.fuel <= 0) toast('¡Sin bencina! La camioneta apenas avanza. Ve despacio a la BENCINERA.', 5);
  }
  // choques con autos
  for (const c of cars) {
    const dx = TR.x - c.x, dy = TR.y - c.y, dd = hyp(dx, dy);
    if (dd < 28 && dd > 0.01) {
      const impact = Math.abs(TR.v);
      TR.x += dx / dd * (28 - dd); TR.y += dy / dd * (28 - dd);
      TR.v *= -0.35; c.v = 0; c.ghost = 0;
      if (impact > 110 && crashCD <= 0) {
        crashCD = 3; S.stats.crashes++; S.min += 20; sfx.crash();
        toast('💥 ¡Choque! Pierdes 20 min haciendo el parte.', 3.5);
      }
    }
  }
}

function updatePartner(dt) {
  if (P.moving) {
    const l = trail[trail.length - 1];
    if (!l || hyp(l.x - P.x, l.y - P.y) > 3) trail.push({ x: P.x, y: P.y });
    if (trail.length > 60) trail.shift();
  }
  const target = trail.length > 9 ? trail[trail.length - 9] : null;
  PT.moving = false;
  if (target && hyp(PT.x - P.x, PT.y - P.y) > 20) {
    const dx = target.x - PT.x, dy = target.y - PT.y, d = hyp(dx, dy);
    if (d > 2) {
      const sp = Math.min(d, 125 * dt * (d > 40 ? 1.4 : 1));
      PT.x += dx / d * sp; PT.y += dy / d * sp; PT.moving = true;
      if (Math.abs(dx) > Math.abs(dy)) PT.dir = dx < 0 ? 1 : 2; else PT.dir = dy < 0 ? 3 : 0;
    }
  }
  if (PT.moving) PT.t += dt;
}

// ---------- tráfico ----------
const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];
const CAR_COLORS = ['#e74c3c', '#3498db', '#f1c40f', '#2ecc71', '#9b59b6', '#ecf0f1', '#34495e', '#e67e22', '#1abc9c'];
function laneOK(tx, ty, d) {
  if (!isRoad(tx, ty)) return false;
  if (d === 0) return HR.some(r => ty === r + 1);
  if (d === 2) return HR.some(r => ty === r);
  if (d === 1) return VC.some(c => tx === c);
  return VC.some(c => tx === c + 1);
}
function spawnCar() {
  for (let k = 0; k < 300; k++) {
    const tx = RX0 + Math.floor(Math.random() * (RX1 - RX0 + 1)), ty = RY0 + Math.floor(Math.random() * (RY1 - RY0 + 1));
    if (!isRoad(tx, ty)) continue;
    const ds = [0, 1, 2, 3].filter(d => laneOK(tx, ty, d) && isRoad(tx + DX[d], ty + DY[d]));
    if (!ds.length) continue;
    if (hyp(tx * TILE - P.x, ty * TILE - P.y) < 260 || hyp(tx * TILE - TR.x, ty * TILE - TR.y) < 200) continue;
    if (cars.some(c => hyp(c.x - tx * TILE - 16, c.y - ty * TILE - 16) < 64)) continue;
    const d = mpick(ds);
    cars.push({ x: tx * TILE + 16, y: ty * TILE + 16, tx: tx + DX[d], ty: ty + DY[d], d, v: 0, max: 70 + Math.random() * 50, color: mpick(CAR_COLORS), stuck: 0, ghost: 0 });
    return;
  }
}
function resetCars() { cars.length = 0; for (let i = 0; i < 16; i++) spawnCar(); }
function updateCars(dt) {
  for (const c of cars) {
    const lx = c.x + DX[c.d] * 30, ly = c.y + DY[c.d] * 30;
    let block = false;
    for (const o of cars) if (o !== c && Math.abs(o.x - lx) < 20 && Math.abs(o.y - ly) < 20) { block = true; break; }
    if (!block && hyp(TR.x - lx, TR.y - ly) < 32) block = true;
    if (!block && S && !S.inTruck && (hyp(P.x - lx, P.y - 6 - ly) < 26 || hyp(PT.x - lx, PT.y - 6 - ly) < 26)) block = true;
    if (c.ghost > 0) { c.ghost -= dt; block = false; }
    c.stuck = block ? c.stuck + dt : 0;
    if (c.stuck > 3) { c.ghost = 1.2; c.stuck = 0; if (hyp(c.x - P.x, c.y - P.y) < 300) sfx.horn(); }
    c.v += clamp((block ? 0 : c.max) - c.v, -400 * dt, 110 * dt);
    let step = c.v * dt, guard = 0;
    while (step > 0 && guard++ < 4) {
      const gx = c.tx * TILE + 16, gy = c.ty * TILE + 16, dx = gx - c.x, dy = gy - c.y, dist = Math.abs(dx) + Math.abs(dy);
      if (dist > step) { c.x += Math.sign(dx) * Math.min(Math.abs(dx), step); c.y += Math.sign(dy) * Math.min(Math.abs(dy), step); step = 0; }
      else {
        c.x = gx; c.y = gy; step -= dist;
        const opts = [0, 1, 2, 3].filter(d => d !== (c.d + 2) % 4 && laneOK(c.tx, c.ty, d) && isRoad(c.tx + DX[d], c.ty + DY[d]));
        let nd;
        if (opts.includes(c.d) && Math.random() < 0.7) nd = c.d;
        else if (opts.length) nd = mpick(opts);
        else { const any = [0, 1, 2, 3].filter(d => isRoad(c.tx + DX[d], c.ty + DY[d])); nd = any.includes(c.d) ? c.d : mpick(any); }
        c.d = nd; c.tx += DX[nd]; c.ty += DY[nd];
      }
    }
  }
}

// ---------- vecinos ----------
const NPC_DEFS = [
  { name: 'Don Héctor', x: 28, y: 15, shirt: '#7b4b94', lines: ['¿Y ese medidor nuevo me va a cobrar más caro, mijita?', 'Dicen que el medidor inteligente manda la lectura solito. ¡Qué avance!'] },
  { name: 'Sra. Marta', x: 10, y: 27, shirt: '#d35d6e', lines: ['Cuidado con el perro de la esquina, es bien mañoso.', '¿Me podan el árbol de mi casa también? Jajaja.'] },
  { name: 'Benja', x: 41, y: 15, shirt: '#27ae60', lines: ['¡Wena! ¿Ustedes son los de la luz? ¡Qué bacán la camioneta!', 'Cuando grande quiero ser eléctrico como ustedes.'] },
  { name: 'Don Luis', x: 58, y: 21, shirt: '#a0522d', lines: ['Allá en el campo los árboles están todos metidos en los cables.', 'Los postes de madera de por acá tienen más años que yo.'] },
  { name: 'Sra. Rosa', x: 44, y: 39, shirt: '#2980b9', lines: ['El otro día se cortó la luz como tres horas...', 'Con el AMI la empresa sabe al tiro cuando se corta la luz, ¿cierto?'] },
  { name: 'Kiosquero', x: 30, y: 27, shirt: '#e67e22', lines: ['¿Un completo pa la once? Ah, ¿están trabajando? Ya, después.', 'Vi pasar la cuadrilla de poda hace rato. Andan con todo.'] },
];
function initNpcs() {
  npcs.length = 0;
  for (const d of NPC_DEFS) npcs.push({ ...d, x: d.x * TILE + 16, y: d.y * TILE + 20, hx: d.x * TILE + 16, hy: d.y * TILE + 20, dir: 0, t: 0, moving: false, wait: Math.random() * 3, vx: 0, vy: 0 });
}
function updateNpcs(dt) {
  for (const n of npcs) {
    n.wait -= dt;
    if (n.wait <= 0) {
      n.wait = 1.5 + Math.random() * 3;
      if (Math.random() < 0.45) { n.vx = n.vy = 0; }
      else { const d = Math.floor(Math.random() * 4); n.vx = DX[d] * 28; n.vy = DY[d] * 28; }
    }
    n.moving = false;
    if (n.vx || n.vy) {
      const nx = n.x + n.vx * dt, ny = n.y + n.vy * dt;
      const t = tileAtPx(nx, ny);
      if (hyp(nx - n.hx, ny - n.hy) < 90 && walkable(nx, ny) && t !== T.ROAD) { moveWalker(n, n.vx * dt, n.vy * dt); n.moving = true; n.t += dt; }
      else { n.vx = -n.vx; n.vy = -n.vy; }
    }
  }
}

// ---------- interacción ----------
function nearPump(x, y, r = 60) { return pumps.some(p => hyp(p.x - x, p.y - y) < r); }
function findInteract() {
  if (S.inTruck) {
    if (nearPump(TR.x, TR.y) && Math.abs(TR.v) < 30) return { label: 'Cargar bencina', fn: () => run(refuel) };
    if (Math.abs(TR.v) < 60) return { label: 'Bajar', fn: exitTruck };
    return null;
  }
  const c = [];
  const fx = P.x, fy = P.y;
  const dTruck = hyp(TR.x - fx, TR.y - fy);
  if (dTruck < 38) c.push({ d: dTruck, label: 'Subir a la camioneta', fn: enterTruck });
  for (let i = 0; i < SEDS.length; i++) {
    const s = SEDS[i], d = hyp(s.px - fx, s.py - fy);
    if (d < 40) c.push({ d: d - 6, label: `${s.id} (${s.kva} kVA)`, fn: () => run(() => sedInteract(i)) });
  }
  const dB = hyp(SPOTS.bodega.x - fx, SPOTS.bodega.y - fy);
  if (dB < 36) c.push({ d: dB, label: 'Entrar a la Bodega', fn: () => run(bodegaInteract) });
  const dBase = hyp(SPOTS.base.x - fx, SPOTS.base.y - fy);
  if (dBase < 36) c.push({ d: dBase, label: `Hablar con ${BOSS}`, fn: () => run(baseInteract) });
  if (nearPump(fx, fy, 44)) c.push({ d: 30, label: 'Cargar bencina', fn: () => run(refuel) });
  for (const n of npcs) { const d = hyp(n.x - fx, n.y - fy); if (d < 32) c.push({ d, label: `Hablar con ${n.name}`, fn: () => run(() => npcTalk(n)) }); }
  const dP = hyp(PT.x - fx, PT.y - fy);
  if (dP < 30 && !P.moving && !c.length) c.push({ d: dP, label: `Hablar con ${PARTNER}`, fn: () => run(partnerTalk) });
  if (!c.length) return null;
  c.sort((a, b) => a.d - b.d);
  return c[0];
}
function enterTruck() { S.inTruck = true; trail = []; TR.v = 0; sfx.blip(); if (!S.tut.drive) { S.tut.drive = true; toast('Conduce con el joystick/flechas. B = freno.', 4); } }
function exitTruck() {
  const ca = Math.cos(TR.a), sa = Math.sin(TR.a);
  const offs = [[0, -24], [0, 24], [-34, 0], [34, 0], [0, -40], [0, 40]];
  let placed = false;
  for (const [lx, ly] of offs) {
    const x = TR.x + lx * ca - ly * sa, y = TR.y + lx * sa + ly * ca + 6;
    if (walkable(x, y)) { P.x = x; P.y = y; placed = true; break; }
  }
  if (!placed) { toast('No hay espacio para bajarse aquí.'); return; }
  let px = P.x + 14, py = P.y + 2;
  if (!walkable(px, py)) { px = P.x - 14; }
  if (!walkable(px, py)) { px = P.x; py = P.y; }
  PT.x = px; PT.y = py;
  S.inTruck = false; TR.v = 0; trail = []; sfx.blip();
}

// ---------- scripts de juego ----------
function issueHelp(s) {
  const r = RULES[s.kva];
  return `Recuerda: ${s.kva} kVA ${r.fase} → ${amps(s.kva)} A en BT. ${r.tc ? `Sobre 100 A va medida INDIRECTA: ${ITEMS.triI.short} + ${ITEMS[r.tc].short}.` : `Bajo 100 A va medida DIRECTA, sin TTCC: ${ITEMS[r.met].short}.`}`;
}
function placa(s) {
  const r = RULES[s.kva];
  return `Placa ${s.id}\nPotencia: ${s.kva} kVA ${r.fase}\nTensión: 13,2 kV / ${r.v} V\nCorriente nominal BT: ${amps(s.kva)} A`;
}
function statusName(i) {
  const st = ST(i), s = SEDS[i];
  switch (st.status) {
    case 'nueva': return 'Sin inspeccionar';
    case 'problema': return 'Problema: ' + ISSUE_SHORT[s.issue];
    case 'mantencion': return `Esperando ${MAINT[s.issue].wait} (${dateStr(st.readyDay)})`;
    case 'lista': return 'Lista para instalar';
    default: return 'Instalada ✓';
  }
}

async function sedInteract(i) {
  const s = SEDS[i], st = ST(i);
  const label = `${s.id} · ${s.kva} kVA`;
  if (st.status === 'instalada') { await say(`${label}\nMedidor AMI instalado y comunicando con el sistema. ✓`, PARTNER); return; }
  if (st.status === 'nueva') {
    const c = await choose(`${label}\nSubestación sin inspeccionar. ¿Qué hacemos?`, ['Inspeccionar (15 min)', 'Ver datos de placa', 'Salir']);
    if (c === 1) { await say(placa(s)); return; }
    if (c !== 0) return;
    await passTime(15, 'Inspeccionando la SED...');
    st.inspected = true;
    if (s.issue === 'none') {
      st.status = 'lista'; sfx.ok();
      await say('Todo en orden: hay acceso, el poste está bueno y no hay ramas cerca. ¡Se puede instalar!', PARTNER);
    } else {
      st.status = 'problema'; sfx.bad();
      await say(s.variant, PARTNER);
    }
    if (S.gps === -1) S.gps = i;
  }
  if (st.status === 'problema') { await problemMenu(i); return; }
  if (st.status === 'mantencion') {
    await say(`Estamos esperando ${MAINT[s.issue].wait}. Debería estar lista el ${dateStr(st.readyDay)}. Mientras, avancemos con otra SED.`, PARTNER);
    return;
  }
  if (st.status === 'lista') {
    const c = await choose(`${label} · Lista para instalar.`, ['Instalar medidor AMI', 'Ver datos de placa', 'Salir']);
    if (c === 1) { await say(placa(s)); return; }
    if (c === 0) await install(i);
  }
}

async function problemMenu(i) {
  const s = SEDS[i], st = ST(i);
  if (s.issue === 'acceso') {
    const c = await choose(`${s.id}: ${ISSUE_SHORT.acceso}. ¿Qué hacemos?`, ['Hablar con el cliente (20 min)', MAINT.acceso.req, 'Seguir con otra SED']);
    if (c === 0) {
      if (st.talkDay === S.dayIdx) { await say('Ya hablamos hoy y no hubo caso. Mejor coordinarlo con la Base.', PARTNER); return; }
      st.talkDay = S.dayIdx;
      await passTime(20, 'Conversando con el cliente...');
      if (Math.random() < 0.45) {
        st.status = 'lista'; sfx.ok();
        await say('—Ya, pasen nomás, pero no me pisen las plantas.\n¡Listo! Tenemos acceso.', PARTNER);
        if ((await choose('¿Instalamos ahora?', ['Sí, instalar', 'Después'])) === 0) await install(i);
      } else {
        sfx.bad();
        await say(mpick(['No había nadie en la casa.', 'El cliente dice que no tiene tiempo hoy.', 'El perro no nos dejó ni tocar el timbre.']), PARTNER);
      }
    } else if (c === 1) await requestMaint(i);
  } else if (s.issue === 'poda') {
    const c = await choose(`${s.id}: ${ISSUE_SHORT.poda}. ¿Qué hacemos?`, [MAINT.poda.req, 'Podar nosotros mismos', 'Seguir con otra SED']);
    if (c === 0) await requestMaint(i);
    else if (c === 1) { S.stats.unsafe++; sfx.bad(); await say('¡Ni se te ocurra! La poda cerca de media tensión la hace personal habilitado y con la línea coordinada. Pidamos la cuadrilla.', PARTNER); }
  } else if (s.issue === 'poste') {
    const c = await choose(`${s.id}: ${ISSUE_SHORT.poste}. ¿Qué hacemos?`, [MAINT.poste.req, 'Instalar igual nomás', 'Seguir con otra SED']);
    if (c === 0) await requestMaint(i);
    else if (c === 1) { S.stats.unsafe++; sfx.bad(); await say('¡Cómo se te ocurre! Ese poste se puede caer con nosotros arriba. Primero el cambio de poste.', PARTNER); }
  }
}

async function requestMaint(i) {
  const s = SEDS[i], st = ST(i), m = MAINT[s.issue];
  sfx.radio();
  await say(`📻 Base, Base, aquí cuadrilla AMI. En ${s.id} necesitamos ${m.wait}. Cambio.`, PLAYER);
  st.status = 'mantencion';
  st.readyDay = S.dayIdx + m.days;
  await say(`📻 Recibido. Queda programado. Estará lista el ${dateStr(st.readyDay)}. Sigan con otra SED. Cambio y fuera.`, BOSS);
  if (S.gps === i) S.gps = -1;
  if (st.readyDay >= DAYS) await say('Uf... esa fecha queda después del 31. Ojalá alcancemos.', PARTNER);
}

async function install(i) {
  const s = SEDS[i], st = ST(i), rule = RULES[s.kva];
  if (hyp(TR.x - s.px, TR.y - s.py) > 6 * TILE) {
    await say('La camioneta quedó muy lejos. Acércala: ahí van la escalera, las herramientas y los medidores.', PARTNER); return;
  }
  if (metInTruck() === 0) { await say('¡No traemos ningún medidor en la camioneta! Hay que pasar a la BODEGA.', PARTNER); return; }
  const left = END_MIN - S.min;
  if (left < 45) { await say(`Quedan ${Math.floor(left)} minutos de jornada. No alcanzamos a instalar hoy; mejor mañana temprano.`, PARTNER); return; }

  // 1) Pregunta de seguridad
  const q = mpick(SAFETY);
  const opts = [q.ok, ...q.bad].sort(() => Math.random() - 0.5);
  for (;;) {
    const a = await choose(`⛑ ${q.q}`, opts, { cancel: false, who: PARTNER });
    if (opts[a] === q.ok) { sfx.ok(); break; }
    S.stats.unsafe++; sfx.bad();
    await say(q.why, PARTNER);
    await passTime(5, 'Charla de seguridad...');
  }
  // 2) Medidor
  const mets = ['mono', 'triD', 'triI'];
  const mi = await choose(`¿Qué medidor instalamos en esta SED de ${s.kva} kVA?`, [...mets.map(k => `${ITEMS[k].short}  (en camioneta: ${S.truck[k]})`), 'Ver datos de placa', 'Cancelar']);
  if (mi === 3) { await say(placa(s)); return install(i); }
  if (mi < 0 || mi > 2) return;
  const mk = mets[mi];
  if (S.truck[mk] <= 0) { await say(`No traemos ${ITEMS[mk].short} en la camioneta. Hay que ir a la BODEGA.`, PARTNER); return; }
  if (mk !== rule.met) {
    S.stats.errors++; sfx.bad();
    await say(`Ese medidor no corresponde a esta SED. ${issueHelp(s)}`, PARTNER);
    await passTime(15, 'Desarmando y revisando...');
    return;
  }
  // 3) TTCC
  const tcs = [null, 'tc150', 'tc300', 'tc600'];
  const ti = await choose('¿Qué transformadores de corriente (TTCC) usamos?', ['Sin TTCC (medida directa)', ...tcs.slice(1).map(k => `${ITEMS[k].short}  (en camioneta: ${S.truck[k]})`), 'Cancelar']);
  if (ti < 0 || ti > 3) return;
  const tk = tcs[ti];
  if (tk && S.truck[tk] <= 0) { await say(`No traemos ${ITEMS[tk].short}. Hay que ir a la BODEGA.`, PARTNER); return; }
  if (tk !== rule.tc) {
    S.stats.errors++; sfx.bad();
    await say(`Mmm, eso no va. ${issueHelp(s)}`, PARTNER);
    await passTime(15, 'Corrigiendo la conexión...');
    return;
  }
  // 4) Minijuego de conexiones
  const r = await minigame('Aprieta las conexiones');
  const total = INSTALL_MIN[mk] + r.misses * 5;
  await passTime(total, 'Instalando medidor AMI...');
  S.truck[mk]--; if (tk) S.truck[tk]--;
  st.status = 'instalada'; st.day = S.dayIdx; S.today++;
  if (S.gps === i) S.gps = -1;
  sfx.win();
  const n = installedCount();
  await say(`¡Medidor AMI instalado en ${s.id}! Ya está comunicando con el sistema. (${n}/${SEDS.length})`, PARTNER);
  if (n === SEDS.length) {
    await say('¡¡LO LOGRAMOS!! ¡Todos los medidores AMI instalados antes del 31 de diciembre!', PARTNER);
    save();
    await finale(true);
    return;
  }
  if (S.gps === -1) autoGps();
  save();
}

function autoGps() {
  const from = S.inTruck ? TR : P;
  let best = -1, bd = 1e9;
  SEDS.forEach((s, i) => {
    const st = ST(i);
    if (st.status !== 'nueva' && st.status !== 'lista') return;
    const d = hyp(s.px - from.x, s.py - from.y) * (st.status === 'lista' ? 0.6 : 1);
    if (d < bd) { bd = d; best = i; }
  });
  S.gps = best;
}

async function bodegaInteract() {
  if (hyp(TR.x - SPOTS.bodega.x, TR.y - SPOTS.bodega.y) > 7 * TILE) {
    await say('Hola, soy el bodeguero. Para cargar los medidores trae la camioneta hasta el estacionamiento.', 'Bodeguero'); return;
  }
  const changed = await new Promise(res => { modal = { type: 'bodega', idx: 0, changed: false, res, hits: [] }; });
  if (changed) {
    await passTime(15, 'Cargando la camioneta...');
    if (!S.tut.bodega) {
      S.tut.bodega = true; autoGps();
      await say('¡Camioneta cargada! Fijé el GPS en la SED más cercana. Mira la flecha amarilla. En el MENÚ → Agenda puedes elegir otra.', PARTNER);
    }
  }
}

async function baseInteract() {
  const c = await choose(`${BOSS}: ¿Qué necesitan, chiquillos?`, ['Reporte de avance', 'Consejos', 'Terminar la jornada', 'Nada, gracias'], { who: BOSS });
  if (c === 0) await say(progressText(), BOSS);
  else if (c === 1) await say(mpick([
    'Las SED con problemas no las esperen: repórtenlas por radio y sigan con otra.',
    'Carguen la camioneta según los kVA de las SED que van a visitar. Revisen la placa antes de salir.',
    'En el sector rural hay mucho árbol metido en la línea. Pidan la poda temprano.',
    'Los domingos y feriados no se trabaja. Calculen bien los días.',
    'Cuidado al manejar: un choque son minutos perdidos y mucho papeleo.',
  ]), BOSS);
  else if (c === 2) await endDayEarly();
}
function progressText() {
  const c = { nueva: 0, problema: 0, mantencion: 0, lista: 0, instalada: 0 };
  S.seds.forEach(s => c[s.status]++);
  return `Avance: ${c.instalada}/${SEDS.length} instaladas.\nListas: ${c.lista} · Sin inspeccionar: ${c.nueva}\nCon problema: ${c.problema} · En mantención: ${c.mantencion}\nDías hábiles restantes: ${workdaysLeft()}`;
}
async function refuel() {
  if (hyp(TR.x - SPOTS.pump.x, TR.y - SPOTS.pump.y) > 90) { await say('Hay que traer la camioneta al surtidor.', PARTNER); return; }
  if (S.fuel > 95) { await say('El estanque está lleno.', 'Bombero'); return; }
  await passTime(10, 'Cargando combustible...');
  S.fuel = 100; fuelWarned = false; sfx.ok();
  toast('⛽ Estanque lleno', 2);
}
async function npcTalk(n) { await say(mpick(n.lines), n.name); }
async function partnerTalk() {
  const tips = [
    `Llevamos ${installedCount()} de ${SEDS.length}. ¡Vamos que se puede!`,
    'Recuerda: sobre 100 A es medida indirecta con TTCC.',
    'Si una SED tiene problema, la reportamos y seguimos con otra. No perdamos el día.',
    `En la camioneta traemos ${metInTruck()} medidores y ${tcInTruck()} juegos de TTCC.`,
    'Tengo hambre... ¿pasamos por un completo después?',
  ];
  await say(mpick(tips), PARTNER);
}

async function openMenu() {
  const c = await choose('MENÚ', ['Agenda de SED (GPS)', 'Mapa', 'Inventario de la camioneta', 'Manual técnico', 'Avance', 'Guardar partida', 'Terminar la jornada', 'Volver al juego', 'Gráficos']);
  if (c === 0) await agenda();
  else if (c === 1) await showMap();
  else if (c === 2) await say(inventoryText());
  else if (c === 3) await manual();
  else if (c === 4) await say(progressText());
  else if (c === 5) { save(); toast('Partida guardada ✓'); }
  else if (c === 6) await endDayEarly();
  else if (c === 8) await graphicsMenu();
}
function inventoryText() {
  return `Camioneta · medidores ${metInTruck()}/${CAP_MET} · TTCC ${tcInTruck()}/${CAP_TC}\n` +
    ITEM_KEYS.filter(k => S.truck[k] > 0).map(k => `• ${ITEMS[k].short}: ${S.truck[k]}`).join('\n') +
    (metInTruck() + tcInTruck() === 0 ? '(vacía)' : '') + `\nBencina: ${Math.round(S.fuel)}%`;
}
async function agenda() {
  const from = S.inTruck ? TR : P;
  const list = SEDS.map((s, i) => ({ s, i, d: hyp(s.px - from.x, s.py - from.y) })).filter(o => ST(o.i).status !== 'instalada').sort((a, b) => a.d - b.d);
  if (!list.length) { await say('¡No quedan SED pendientes!'); return; }
  const opts = list.map(o => `${o.s.id} · ${o.s.kva} kVA · ${statusName(o.i)} · ${Math.round(o.d / TILE * M_PER_TILE)} m`);
  opts.push('Apagar GPS');
  const c = await choose('Elige una SED para fijar el GPS:', opts);
  if (c < 0) return;
  if (c === list.length) { S.gps = -1; toast('GPS apagado'); return; }
  S.gps = list[c].i; S.tut.gps = true;
  toast(`GPS → ${list[c].s.id}`);
}
async function manual() {
  await say('MANUAL TÉCNICO AMI (1/4)\nCorriente en BT: trifásica I = kVA × 1000 / (√3 × 380 V); monofásica I = kVA × 1000 / 220 V.');
  await say('MANUAL TÉCNICO AMI (2/4)\nHasta 100 A: medida DIRECTA, sin TTCC. Sobre 100 A: medidor INDIRECTO + 3 TTCC con la razón inmediatamente superior a la corriente.');
  await say('MANUAL TÉCNICO AMI (3/4)\n15 kVA 1F (68 A): AMI monofásico directo\n45 kVA 3F (68 A): AMI trifásico directo\n75 kVA (114 A): indirecto + TTCC 150/5\n150 kVA (228 A): indirecto + TTCC 300/5\n300 kVA (456 A): indirecto + TTCC 600/5');
  await say('MANUAL TÉCNICO AMI (4/4)\nSIN ACCESO → habla con el cliente o coordina con la Base (1 día).\nPODA → cuadrilla de poda (2 días).\nPOSTE MALO → cambio de poste (4 días).\n¡Mientras tanto avanza con otra SED!');
}
function showMap() { return new Promise(res => { modal = { type: 'map', res, hits: [] }; modal.hits.push({ x: 0, y: 0, w: sw, h: sh, fn: () => closeModal(modal) }); }); }

async function endDayEarly() {
  const c = await choose('¿Terminar la jornada de hoy y volver a la base?', ['Sí, terminar el día', 'No, seguir trabajando']);
  if (c === 0) await endDay();
}
async function endDay() {
  await say(`Fin de la jornada del ${dateStr(S.dayIdx)}. Hoy instalamos ${S.today} medidor${S.today === 1 ? '' : 'es'}. ¡A descansar!`, PARTNER);
  S.dayIdx++;
  await startDay(false);
}
async function startDay(first) {
  const news = [];
  const process = day => SEDS.forEach((s, i) => {
    const st = ST(i);
    if (st.status === 'mantencion' && st.readyDay <= day) { st.status = 'lista'; news.push(`Novedad: ${MAINT[s.issue].done} en ${s.id}. ¡Ya se puede instalar!`); }
  });
  while (S.dayIdx < DAYS && !isWorkday(S.dayIdx)) { news.unshift(`${dateStr(S.dayIdx)}: ${holidayName(S.dayIdx)}, no se trabaja.`); process(S.dayIdx); S.dayIdx++; }
  if (S.dayIdx >= DAYS) { await finale(false); return; }
  process(S.dayIdx);
  S.min = START_MIN; S.today = 0; placeAtBase(); resetCars(); fuelWarned = false;
  save();
  if (first) { await intro(); return; }
  await say(`☀ ${dateStr(S.dayIdx)} · ${clockStr(START_MIN)}\nInstaladas: ${installedCount()}/${SEDS.length} · Quedan ${workdaysLeft()} días hábiles.`, BOSS);
  for (const n of news) await say(n, BOSS);
}
async function intro() {
  await say(`¡Buenos días, ${PLAYER} y ${PARTNER}! Bienvenidos a la Base Operativa.`, BOSS);
  await say(`Este mes tenemos una misión: instalar medidores AMI en las ${SEDS.length} subestaciones de distribución (SED) de la comuna.`, BOSS);
  await say('El plazo es el 31 de diciembre. Ni un día más. Domingos y feriados no se trabaja.', BOSS);
  await say('Los medidores y los TTCC están en la BODEGA, aquí al lado. Lleven la camioneta y cárguenla antes de salir.', BOSS);
  await say('Ojo: el tipo de medidor y los TTCC dependen de los kVA de cada SED. Está todo en el Manual técnico del MENÚ.', BOSS);
  await say('Y en terreno se van a encontrar de todo: sitios sin acceso, árboles que hay que podar, postes malos... Repórtenlo por radio y sigan con otra SED.', BOSS);
  await say(`Ya po, ${PLAYER}. ¡Súbete a la camioneta y vamos a la bodega!`, PARTNER);
  toast(touchMode ? 'Joystick: mover · A: acción · B: menú / freno' : 'Flechas/WASD: mover · Espacio: acción · Esc: menú · X: freno · M: mapa', 6);
}

async function finale(win) {
  const n = installedCount(), pct = Math.round(n / SEDS.length * 100);
  const stars = pct === 100 ? 3 : pct >= 80 ? 2 : pct >= 50 ? 1 : 0;
  const title = pct === 100 ? (win ? '¡MISIÓN CUMPLIDA!' : '¡MISIÓN CUMPLIDA!') : 'SE ACABÓ EL PLAZO';
  const msg = pct === 100 ? `Instalaron los ${SEDS.length} medidores AMI${win ? ` el ${dateStr(S.dayIdx)}` : ''}. ¡La mejor cuadrilla de la empresa!`
    : pct >= 80 ? 'Casi, casi. La jefa está contenta, pero en enero hay que terminar lo pendiente.'
    : pct >= 50 ? 'Se avanzó harto, pero faltó organización. ¡A planificar mejor la próxima!'
    : 'Ufff... el año que viene será. ¡Revisen el manual y organicen las rutas!';
  try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* */ }
  sfx.win();
  return new Promise(() => {
    modal = { type: 'final', title, msg, n, pct, stars, stats: S.stats, hits: [], restart: () => { location.reload(); } };
  });
}

// ---------- ciclo del mundo ----------
let interactNow = null;
function updateWorld(dt) {
  S.min += dt * TIME_SCALE;
  crashCD -= dt;
  if (S.min >= END_MIN) { run(endDay); return; }
  if (S.inTruck) {
    updateTruck(dt);
    P.x = TR.x; P.y = TR.y; PT.x = TR.x; PT.y = TR.y;
  } else {
    const sp = 115 * dt;
    P.moving = false;
    if (hyp(input.ax, input.ay) > 0.15) { P.moving = moveWalker(P, input.ax * sp, input.ay * sp) || true; P.t += dt; }
    updatePartner(dt);
    TR.v = 0;
  }
  updateCars(dt);
  updateNpcs(dt);
  interactNow = findInteract();
  if (input.aP && interactNow) interactNow.fn();
  else if (input.bP && !S.inTruck) run(openMenu);
  if (input.menuP) run(openMenu);
  else if (input.mapP) run(showMap);
}

// ======================================================================
// RENDER
// ======================================================================
const font = (s, w = 'bold') => `${w} ${s}px "Trebuchet MS", "Segoe UI", system-ui, sans-serif`;
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function panel(x, y, w, h, light = true) {
  rr(x, y, w, h, 10); ctx.fillStyle = light ? '#fdfcf6' : 'rgba(20,33,61,.88)'; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#24324f'; ctx.stroke();
  if (light) { rr(x + 5, y + 5, w - 10, h - 10, 7); ctx.lineWidth = 1.5; ctx.strokeStyle = '#9fb3d1'; ctx.stroke(); }
}
function wrap(text, maxW) {
  const out = [];
  for (const para of String(text).split('\n')) {
    let line = '';
    for (const w of para.split(' ')) {
      const t = line ? line + ' ' + w : w;
      if (ctx.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t;
    }
    out.push(line);
  }
  return out;
}
function ellipsis(text, maxW) {
  if (ctx.measureText(text).width <= maxW) return text;
  while (text.length > 1 && ctx.measureText(text + '…').width > maxW) text = text.slice(0, -1);
  return text + '…';
}

function drawShadow(x, y, rx, ry) { ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7); ctx.fill(); }
function drawWorker(o, alt) {
  const x = Math.round(o.x), y = Math.round(o.y), dir = o.dir;
  const step = o.moving ? Math.sin(o.t * 14) * 2.5 : 0;
  drawShadow(x, y, 8, 3);
  ctx.fillStyle = '#1f2a44';
  ctx.fillRect(x - 5, y - 9 + Math.max(0, step), 4, 9 - Math.max(0, step));
  ctx.fillRect(x + 1, y - 9 + Math.max(0, -step), 4, 9 - Math.max(0, -step));
  ctx.fillStyle = '#222'; ctx.fillRect(x - 5, y - 2, 4, 2); ctx.fillRect(x + 1, y - 2, 4, 2);
  // brazos
  ctx.fillStyle = '#2f5fb3';
  ctx.fillRect(x - 9, y - 19 - step * 0.5, 3, 9); ctx.fillRect(x + 6, y - 19 + step * 0.5, 3, 9);
  ctx.fillStyle = '#f4f4f4'; ctx.fillRect(x - 9, y - 11 - step * 0.5, 3, 3); ctx.fillRect(x + 6, y - 11 + step * 0.5, 3, 3);
  // cuerpo y chaleco
  ctx.fillStyle = '#2f5fb3'; ctx.fillRect(x - 7, y - 20, 14, 12);
  ctx.fillStyle = alt ? '#ff9f1c' : '#c6e83a'; ctx.fillRect(x - 6, y - 20, 12, 11);
  ctx.fillStyle = '#9aa3ad'; ctx.fillRect(x - 6, y - 14, 12, 2);
  if (dir === 0 || dir === 3) { ctx.fillRect(x - 4, y - 20, 2, 11); ctx.fillRect(x + 2, y - 20, 2, 11); }
  if (dir === 3) { ctx.fillStyle = '#1f2a44'; ctx.fillRect(x - 4, y - 18, 8, 2); }
  // cabeza
  ctx.fillStyle = '#e0ac7e'; ctx.fillRect(x - 5, y - 28, 10, 8);
  // cubre nuca
  ctx.fillStyle = '#f26b1d';
  if (dir === 3) ctx.fillRect(x - 6, y - 27, 12, 8);
  else if (dir === 0) { ctx.fillRect(x - 6, y - 25, 2, 6); ctx.fillRect(x + 4, y - 25, 2, 6); ctx.fillRect(x - 6, y - 21, 12, 2); }
  else if (dir === 1) ctx.fillRect(x + 1, y - 26, 5, 7);
  else ctx.fillRect(x - 6, y - 26, 5, 7);
  // ojos
  ctx.fillStyle = '#222';
  if (dir === 0) { ctx.fillRect(x - 3, y - 25, 2, 2); ctx.fillRect(x + 1, y - 25, 2, 2); }
  else if (dir === 1) ctx.fillRect(x - 4, y - 25, 2, 2);
  else if (dir === 2) ctx.fillRect(x + 2, y - 25, 2, 2);
  // casco
  ctx.fillStyle = alt ? '#ffffff' : '#ffd21f';
  ctx.fillRect(x - 6, y - 32, 12, 6); ctx.fillRect(x - 7, y - 27, 14, 2);
  ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.fillRect(x - 4, y - 31, 4, 2);
}
function drawNpc(n) {
  const x = Math.round(n.x), y = Math.round(n.y);
  const step = n.moving ? Math.sin(n.t * 12) * 2 : 0;
  drawShadow(x, y, 7, 3);
  ctx.fillStyle = '#3a3a4a'; ctx.fillRect(x - 4, y - 8 + Math.max(0, step), 3, 8); ctx.fillRect(x + 1, y - 8 + Math.max(0, -step), 3, 8);
  ctx.fillStyle = n.shirt; ctx.fillRect(x - 6, y - 18, 12, 11);
  ctx.fillStyle = '#d9a477'; ctx.fillRect(x - 4, y - 25, 8, 7);
  ctx.fillStyle = '#4a3020'; ctx.fillRect(x - 4, y - 26, 8, 3);
  if (n.dir === 0) { ctx.fillStyle = '#222'; ctx.fillRect(x - 2, y - 22, 1, 2); ctx.fillRect(x + 1, y - 22, 1, 2); }
}
function drawTruck() {
  ctx.save(); ctx.translate(Math.round(TR.x), Math.round(TR.y)); ctx.rotate(TR.a);
  ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.fillRect(-22, -8, 50, 22);
  ctx.fillStyle = '#1b1b1b';
  for (const [wx, wy] of [[-17, -12], [10, -12], [-17, 9], [10, 9]]) ctx.fillRect(wx, wy, 9, 3);
  ctx.fillStyle = '#f4f6f8'; rr(-25, -10, 50, 20, 4); ctx.fill();
  ctx.fillStyle = '#dfe3e8'; ctx.fillRect(-23, -8, 21, 16);
  ctx.fillStyle = '#c0c6cd'; ctx.fillRect(-23, -8, 21, 2); ctx.fillRect(-23, 6, 21, 2);
  // escalera sobre el rack
  ctx.fillStyle = '#f2c200'; ctx.fillRect(-24, -5, 34, 2); ctx.fillRect(-24, 3, 34, 2);
  for (let i = -22; i < 10; i += 5) ctx.fillRect(i, -4, 1.5, 8);
  // cabina
  ctx.fillStyle = '#2b3a4a'; ctx.fillRect(12, -8, 5, 16); ctx.fillRect(-2, -8, 2, 16);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, -9, 12, 18);
  ctx.fillStyle = '#1f4fa3'; ctx.fillRect(-18, -10, 34, 2); ctx.fillRect(-18, 8, 34, 2);
  // baliza
  const blink = !S.inTruck && Math.floor(globalT * 3) % 2 === 0;
  ctx.fillStyle = blink ? '#ffb347' : '#ff8c1a'; ctx.fillRect(3, -7, 4, 14);
  if (blink) { ctx.fillStyle = 'rgba(255,160,40,.35)'; ctx.beginPath(); ctx.arc(5, 0, 14, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#fff6b0'; ctx.fillRect(24, -8, 1.5, 4); ctx.fillRect(24, 4, 1.5, 4);
  ctx.fillStyle = '#c0392b'; ctx.fillRect(-25, -8, 1.5, 3); ctx.fillRect(-25, 5, 1.5, 3);
  ctx.restore();
}
function drawCar(c) {
  const a = [0, Math.PI / 2, Math.PI, -Math.PI / 2][c.d];
  ctx.save(); ctx.translate(Math.round(c.x), Math.round(c.y)); ctx.rotate(a);
  ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.fillRect(-16, -6, 36, 18);
  ctx.fillStyle = '#1b1b1b'; for (const [wx, wy] of [[-12, -10], [6, -10], [-12, 8], [6, 8]]) ctx.fillRect(wx, wy, 7, 2);
  ctx.fillStyle = c.color; rr(-18, -8, 36, 16, 5); ctx.fill();
  ctx.fillStyle = '#2b3a4a'; ctx.fillRect(4, -6, 5, 12); ctx.fillRect(-11, -6, 4, 12);
  ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(-7, -6, 11, 12);
  ctx.restore();
}
function sedVisual(i) {
  const s = SEDS[i], st = ST(i);
  const pending = st.status === 'nueva' || st.status === 'problema' || st.status === 'mantencion';
  return { badPole: pending && s.issue === 'poste', tree: pending && s.issue === 'poda', gate: pending && s.issue === 'acceso' && st.inspected };
}
function drawPole(p) {
  const x = p.x * TILE + 16, y = p.y * TILE + 28;
  const si = p.sed, vis = si >= 0 ? sedVisual(si) : {};
  drawShadow(x + 6, y, 10, 3);
  ctx.save(); ctx.translate(x, y); if (vis.badPole) ctx.rotate(0.17);
  ctx.fillStyle = vis.badPole ? '#6b4a2f' : '#9a9a9a'; ctx.fillRect(-2.5, -52, 5, 52);
  if (vis.badPole) { ctx.fillStyle = '#3d2a1a'; ctx.fillRect(-2, -14, 3, 1); ctx.fillRect(0, -22, 2, 1); }
  ctx.fillStyle = '#7a7a7a'; ctx.fillRect(-13, -50, 26, 3);
  ctx.fillStyle = '#eaeaea'; ctx.fillRect(-12, -54, 3, 4); ctx.fillRect(-1.5, -56, 3, 4); ctx.fillRect(9, -54, 3, 4);
  if (si >= 0) {
    const st = ST(si);
    ctx.fillStyle = '#7d8790'; rr(-9, -42, 18, 17, 3); ctx.fill();
    ctx.fillStyle = '#626b73'; for (let k = -7; k <= 5; k += 4) ctx.fillRect(k, -40, 2, 13);
    ctx.fillStyle = '#9aa3ab'; ctx.fillRect(-9, -43, 18, 2);
    if (st.status === 'instalada') {
      ctx.fillStyle = '#f2f2f2'; ctx.fillRect(4, -23, 10, 12);
      ctx.fillStyle = '#333'; ctx.fillRect(6, -21, 6, 3);
      ctx.fillStyle = Math.floor(globalT * 2 + si) % 2 ? '#2ecc71' : '#0d5e2f'; ctx.fillRect(7, -15, 3, 3);
    }
  }
  ctx.restore();
  if (vis.tree) drawTreeCtx(x + 10, y - 40, 17);
  if (vis.gate) {
    ctx.fillStyle = '#7a5230'; ctx.fillRect(x - 22, y - 12, 44, 3); ctx.fillRect(x - 22, y - 5, 44, 3);
    for (let k = -22; k <= 20; k += 7) ctx.fillRect(x + k, y - 15, 3, 15);
    ctx.fillStyle = '#d4ac0d'; ctx.fillRect(x - 3, y - 10, 6, 6);
  }
}
function drawTreeCtx(x, y, r) {
  ctx.fillStyle = '#2e7031'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.fillStyle = '#3d8c3a'; ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.6, 0, 7); ctx.fill();
}
const STATUS_STYLE = {
  nueva: ['#3fa9f5', '?'], problema: ['#ffb300', '!'], mantencion: ['#ff7043', '…'], lista: ['#1e88e5', '⚡'], instalada: ['#2ecc71', '✓'],
};
function drawSedMarker(i) {
  const s = SEDS[i], st = ST(i);
  const [col, g] = STATUS_STYLE[st.status];
  const bob = Math.sin(globalT * 3 + i) * 2;
  const x = s.px, y = s.py - 66 + bob;
  if (S.gps === i) {
    ctx.strokeStyle = `rgba(255,210,31,${0.5 + 0.5 * Math.sin(globalT * 5)})`; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(s.px, s.py, 22 + Math.sin(globalT * 5) * 3, 9, 0, 0, 7); ctx.stroke();
  }
  ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, 9, 0, 7); ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.font = font(11); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(g, x, y + 1);
  const near = hyp(s.px - P.x, s.py - P.y) < 120;
  if (near) {
    const t = `${s.id} · ${s.kva} kVA`;
    ctx.font = font(10); const w = ctx.measureText(t).width + 8;
    ctx.fillStyle = 'rgba(20,33,61,.85)'; ctx.fillRect(x - w / 2, y - 26, w, 14);
    ctx.fillStyle = '#fff'; ctx.fillText(t, x, y - 18);
  }
}

function camUpdate(dt) {
  const base = clamp(Math.min(sw, sh) / (10.5 * TILE), 0.75, 3);
  const zt = S.inTruck ? base * 0.72 : base;
  cam.z += (zt - cam.z) * Math.min(1, dt * 3);
  const tx = S.inTruck ? TR.x + Math.cos(TR.a) * TR.v * 0.35 : P.x;
  const ty = (S.inTruck ? TR.y + Math.sin(TR.a) * TR.v * 0.35 : P.y) - 10;
  cam.x += (tx - cam.x) * Math.min(1, dt * 6); cam.y += (ty - cam.y) * Math.min(1, dt * 6);
  const vw = W0 / cam.z, vh = H0 / cam.z;
  cam.x = vw >= MW * TILE ? MW * TILE / 2 : clamp(cam.x, vw / 2, MW * TILE - vw / 2);
  cam.y = vh >= MH * TILE ? MH * TILE / 2 : clamp(cam.y, vh / 2, MH * TILE - vh / 2);
}

function renderWorld() {
  const z = cam.z;
  const ox = Math.round((W0 / 2 - cam.x * z) * dpr) / dpr, oy = Math.round((H0 / 2 - cam.y * z) * dpr) / dpr;
  ctx.setTransform(dpr * z, 0, 0, dpr * z, ox * dpr, oy * dpr);
  ctx.imageSmoothingEnabled = false;
  const vx0 = Math.max(0, Math.floor(cam.x - W0 / 2 / z) - 2), vy0 = Math.max(0, Math.floor(cam.y - H0 / 2 / z) - 2);
  const vx1 = Math.min(MW * TILE, Math.ceil(cam.x + W0 / 2 / z) + 2), vy1 = Math.min(MH * TILE, Math.ceil(cam.y + H0 / 2 / z) + 2);
  ctx.drawImage(bg, vx0, vy0, vx1 - vx0, vy1 - vy0, vx0, vy0, vx1 - vx0, vy1 - vy0);
  const vis = (x, y, m = 80) => x > vx0 - m && x < vx1 + m && y > vy0 - m && y < vy1 + m;

  // Jefa en la puerta de la base
  const objs = [];
  for (const p of poles) { const x = p.x * TILE + 16, y = p.y * TILE + 28; if (vis(x, y)) objs.push({ y, f: () => drawPole(p) }); }
  for (const c of cars) if (vis(c.x, c.y)) objs.push({ y: c.y + 8, f: () => drawCar(c) });
  for (const n of npcs) if (vis(n.x, n.y)) objs.push({ y: n.y, f: () => drawNpc(n) });
  objs.push({ y: SPOTS.base.y - 2, f: () => drawNpc({ x: SPOTS.base.x + 18, y: SPOTS.base.y - 2, shirt: '#1f4fa3', dir: 0, moving: false, t: 0 }) });
  objs.push({ y: TR.y + 8, f: drawTruck });
  if (!S.inTruck) {
    objs.push({ y: PT.y, f: () => drawWorker(PT, true) });
    objs.push({ y: P.y + 0.1, f: () => drawWorker(P, false) });
  }
  objs.sort((a, b) => a.y - b.y).forEach(o => o.f());

  // cables de media tensión
  ctx.strokeStyle = 'rgba(30,30,30,.55)'; ctx.lineWidth = 1;
  ctx.beginPath();
  for (const [a, b] of wires) {
    const ax = a.x * TILE + 16, ay = a.y * TILE + 28 - 54, bx = b.x * TILE + 16, by = b.y * TILE + 28 - 54;
    if (!vis(ax, ay, 300)) continue;
    for (const o of [-11, 0, 11]) { ctx.moveTo(ax + o, ay + (o ? 2 : 0)); ctx.quadraticCurveTo((ax + bx) / 2 + o, (ay + by) / 2 + 8, bx + o, by + (o ? 2 : 0)); }
  }
  ctx.stroke();
  // marcadores SED
  for (let i = 0; i < SEDS.length; i++) if (vis(SEDS[i].px, SEDS[i].py)) drawSedMarker(i);
  // marcadores de edificios
  const marker = (x, y, t, col) => {
    const b = Math.sin(globalT * 3) * 2;
    ctx.font = font(10); const w = ctx.measureText(t).width + 10;
    ctx.fillStyle = col; rr(x - w / 2, y - 8 + b, w, 15, 6); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(t, x, y + b);
  };
  marker(SPOTS.bodega.x, SPOTS.bodega.y - 34, '📦 BODEGA', '#5d6670');
  marker(SPOTS.base.x, SPOTS.base.y - 34, '🏢 BASE', '#1f4fa3');
  marker(SPOTS.pump.x, SPOTS.pump.y - 30, '⛽', '#d35400');

  // tinte de la tarde
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const late = clamp((S.min - (16 * 60 + 30)) / 90, 0, 1);
  if (late > 0) { ctx.fillStyle = `rgba(255,110,40,${late * 0.18})`; ctx.fillRect(0, 0, W0, H0); }
}

function worldToScreen(x, y, h = 0) {
  if (use3D()) { const p = r3d.project(x, y, h); return { x: p.x - inset.l, y: p.y - inset.t, vis: p.vis }; }
  return { x: (x - cam.x) * cam.z + W0 / 2 - inset.l, y: (y - cam.y) * cam.z + H0 / 2 - inset.t, vis: true };
}

function renderHUD() {
  uiT();
  ctx.textBaseline = 'middle';
  // fecha y hora
  panel(8, 8, 172, 50, false);
  ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.font = font(15);
  ctx.fillText(`${dateStr(S.dayIdx)} · ${clockStr(S.min)}`, 18, 25);
  ctx.font = font(11, 'normal'); ctx.fillStyle = '#c9d6ea';
  const wl = workdaysLeft();
  ctx.fillText(`${wl} día${wl === 1 ? '' : 's'} hábil${wl === 1 ? '' : 'es'} al 31/12`, 18, 44);
  // barra de la jornada
  const dayP = clamp((S.min - START_MIN) / (END_MIN - START_MIN), 0, 1);
  ctx.fillStyle = 'rgba(255,255,255,.15)'; ctx.fillRect(18, 52, 152, 3);
  ctx.fillStyle = dayP > 0.85 ? '#ff7043' : '#ffd21f'; ctx.fillRect(18, 52, 152 * dayP, 3);
  // avance
  const n = installedCount();
  const pw = 200, px = sw / 2 - pw / 2;
  if (px > 186 && px + pw < sw - 150) {
    panel(px, 8, pw, 36, false);
    ctx.fillStyle = '#fff'; ctx.font = font(12); ctx.textAlign = 'left';
    ctx.fillText(`AMI ${n}/${SEDS.length}`, px + 10, 26);
    const bx = px + 78, bw = pw - 90;
    ctx.fillStyle = 'rgba(255,255,255,.15)'; rr(bx, 20, bw, 12, 6); ctx.fill();
    ctx.fillStyle = '#2ecc71'; rr(bx, 20, Math.max(12, bw * n / SEDS.length), 12, 6); ctx.fill();
  }
  // botones mapa / menú
  const b = btns();
  for (const [r, t] of [[b.MAP, 'MAPA'], [b.MENU, 'MENÚ']]) {
    panel(r.x, r.y, r.w, r.h, false); ctx.fillStyle = '#fff'; ctx.font = font(12); ctx.textAlign = 'center'; ctx.fillText(t, r.x + r.w / 2, r.y + r.h / 2 + 1);
  }
  // bencina
  const fx = b.MAP.x, fy = 46, fw = b.MENU.x + b.MENU.w - fx;
  ctx.fillStyle = 'rgba(20,33,61,.8)'; rr(fx, fy, fw, 14, 7); ctx.fill();
  ctx.fillStyle = S.fuel < 20 ? '#e74c3c' : '#f39c12'; rr(fx + 2, fy + 2, Math.max(6, (fw - 4) * S.fuel / 100), 10, 5); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = font(9); ctx.textAlign = 'center'; ctx.fillText(`⛽ ${Math.round(S.fuel)}%`, fx + fw / 2, fy + 7.5);
  // GPS
  if (S.gps >= 0) {
    const s = SEDS[S.gps], from = S.inTruck ? TR : P;
    const d = Math.round(hyp(s.px - from.x, s.py - from.y) / TILE * M_PER_TILE);
    panel(8, 64, 172, 26, false);
    ctx.fillStyle = '#ffd21f'; ctx.font = font(11); ctx.textAlign = 'left';
    ctx.fillText(ellipsis(`GPS → ${s.id} · ${d} m`, 156), 16, 77.5);
    const sp = use3D() ? worldToScreen(s.px, s.py, 2.5) : worldToScreen(s.px, s.py - 40);
    const m = 46;
    if (sp.x < m || sp.y < m + 60 || sp.x > sw - m || sp.y > sh - m) {
      const c = use3D() ? worldToScreen(from.x, from.y, 0.6) : worldToScreen(from.x, from.y - 20);
      const dx = sp.x - c.x, dy = sp.y - c.y, a = Math.atan2(dy, dx);
      let t = 1;
      if (dx > 0) t = Math.min(t, (sw - m - c.x) / dx); if (dx < 0) t = Math.min(t, (m - c.x) / dx);
      if (dy > 0) t = Math.min(t, (sh - m - c.y) / dy); if (dy < 0) t = Math.min(t, (m + 60 - c.y) / dy);
      t = Math.max(0, t);
      ctx.save(); ctx.translate(c.x + dx * t, c.y + dy * t); ctx.rotate(a);
      ctx.fillStyle = '#ffd21f'; ctx.strokeStyle = '#14213d'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(-10, -13); ctx.lineTo(-4, 0); ctx.lineTo(-10, 13); ctx.closePath(); ctx.stroke(); ctx.fill();
      ctx.restore();
    }
  }
  // velocímetro
  if (S.inTruck) {
    const kmh = Math.round(Math.abs(TR.v) / TILE * M_PER_TILE * 3.6 * 0.5);
    ctx.fillStyle = 'rgba(20,33,61,.8)'; rr(8, sh - 40, 92, 30, 8); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = font(14); ctx.textAlign = 'center'; ctx.fillText(`${kmh} km/h`, 54, sh - 24);
  }
  // pista de interacción
  if (interactNow && !modal && !busy) {
    ctx.font = font(13);
    const label = (touchMode ? 'A: ' : '[Espacio] ') + interactNow.label;
    const w = ctx.measureText(label).width + 22;
    const x = touchMode ? Math.max(8, sw - 108 - w) : sw / 2 - w / 2, y = touchMode ? sh - 150 : sh - 50;
    ctx.fillStyle = 'rgba(20,33,61,.9)'; rr(x, y, w, 30, 15); ctx.fill();
    ctx.strokeStyle = '#ffd21f'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.fillText(label, x + w / 2, y + 16);
  }
  // toasts
  let ty = 100;
  for (const t of toasts) {
    ctx.font = font(13); const w = Math.min(sw - 20, ctx.measureText(t.text).width + 24);
    ctx.globalAlpha = clamp(t.t, 0, 1);
    ctx.fillStyle = 'rgba(20,33,61,.92)'; rr(sw / 2 - w / 2, ty, w, 28, 14); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.fillText(ellipsis(t.text, w - 16), sw / 2, ty + 15);
    ctx.globalAlpha = 1; ty += 34;
  }
}

function renderControls() {
  if (!touchMode || (modal && (modal.type === 'title' || modal.type === 'final'))) return;
  uiT();
  const b = btns();
  const held = new Set(input.ptr.values());
  const circ = (c, label, col, on) => {
    ctx.globalAlpha = on ? 0.95 : 0.7;
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, 7); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = font(c.r * 0.75); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, c.x, c.y + 1);
    ctx.globalAlpha = 1;
  };
  circ(b.A, 'A', '#e74c3c', held.has('A'));
  circ(b.B, 'B', '#2c3e8f', held.has('B'));
  if (gameOn && !modal) {
    ctx.font = font(9); ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.textAlign = 'center';
    ctx.fillText(S && S.inTruck ? 'FRENO' : 'MENÚ', b.B.x, b.B.y + b.B.r + 9);
  }
  if (input.joy) {
    const j = input.joy;
    ctx.globalAlpha = 0.45; ctx.fillStyle = '#14213d'; ctx.beginPath(); ctx.arc(j.ox, j.oy, 56, 0, 7); ctx.fill();
    ctx.globalAlpha = 0.85; ctx.fillStyle = '#fdfcf6'; ctx.beginPath(); ctx.arc(j.x, j.y, 24, 0, 7); ctx.fill();
    ctx.globalAlpha = 1;
  } else if (gameOn && !modal) {
    ctx.globalAlpha = 0.25; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(90, sh - 90, 50, 0, 7); ctx.stroke(); ctx.globalAlpha = 1;
  }
}

// ---------- render de modales ----------
function dlgGeom() {
  const narrow = touchMode && sw < 640;
  const w = touchMode ? (narrow ? sw - 20 : Math.min(780, sw - 190)) : Math.min(820, sw - 20);
  const x = touchMode ? 10 : (sw - w) / 2;
  const bottom = narrow ? 140 : 10;
  return { x, w, bottom };
}
function dialogBox(lines, who) {
  const g = dlgGeom(), lh = 22;
  const h = Math.max(78, lines.length * lh + 30);
  const y = sh - h - g.bottom;
  panel(g.x, y, g.w, h);
  if (who) {
    ctx.font = font(13); const tw = ctx.measureText(who).width + 22;
    panel(g.x + 14, y - 24, tw, 28, false);
    ctx.fillStyle = '#ffd21f'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(who, g.x + 25, y - 9);
  }
  return { x: g.x, y, w: g.w, h };
}
function renderModal(m) {
  uiT();
  m.hits = [];
  ctx.textBaseline = 'alphabetic';
  if (m.type === 'say') {
    ctx.font = font(16, 'normal');
    const g = dlgGeom();
    const lines = wrap(m.text, g.w - 40);
    const box = dialogBox(lines, m.who);
    ctx.font = font(16, 'normal'); ctx.fillStyle = '#1d2333'; ctx.textAlign = 'left';
    let left = Math.floor(m.shown);
    lines.forEach((ln, k) => {
      if (left <= 0) return;
      ctx.fillText(ln.slice(0, left), box.x + 20, box.y + 30 + k * 22);
      left -= ln.length + 1;
    });
    if (m.shown >= m.text.length && Math.floor(globalT * 2.5) % 2 === 0) {
      ctx.fillStyle = '#e74c3c'; const ax = box.x + box.w - 24, ay = box.y + box.h - 16;
      ctx.beginPath(); ctx.moveTo(ax - 7, ay - 5); ctx.lineTo(ax + 7, ay - 5); ctx.lineTo(ax, ay + 3); ctx.fill();
    }
  } else if (m.type === 'choose') {
    ctx.font = font(16, 'normal');
    const g = dlgGeom();
    const lines = wrap(m.prompt, g.w - 40);
    const box = dialogBox(lines, m.who);
    ctx.font = font(16, 'normal'); ctx.fillStyle = '#1d2333'; ctx.textAlign = 'left';
    lines.forEach((ln, k) => ctx.fillText(ln, box.x + 20, box.y + 30 + k * 22));
    const rowH = 38;
    const avail = box.y - 70;
    const rows = Math.max(2, Math.min(m.options.length, Math.floor((avail - 16) / rowH)));
    if (m.idx < m.scroll) m.scroll = m.idx;
    if (m.idx >= m.scroll + rows) m.scroll = m.idx - rows + 1;
    ctx.font = font(15);
    let pw = 0; for (const o of m.options) pw = Math.max(pw, ctx.measureText(o).width);
    pw = Math.min(Math.max(220, pw + 64), sw - 20, 620);
    const px = Math.max(10, box.x + box.w - pw), ph = rows * rowH + 16, py = box.y - 8 - ph;
    panel(px, py, pw, ph);
    for (let k = 0; k < rows; k++) {
      const i = m.scroll + k; if (i >= m.options.length) break;
      const y = py + 8 + k * rowH;
      if (i === m.idx) { ctx.fillStyle = '#e3ecfa'; rr(px + 8, y + 2, pw - 16, rowH - 4, 6); ctx.fill(); ctx.fillStyle = '#e74c3c'; ctx.beginPath(); ctx.moveTo(px + 16, y + rowH / 2 - 6); ctx.lineTo(px + 25, y + rowH / 2); ctx.lineTo(px + 16, y + rowH / 2 + 6); ctx.fill(); }
      ctx.fillStyle = '#1d2333'; ctx.textAlign = 'left'; ctx.font = font(15, i === m.idx ? 'bold' : 'normal');
      ctx.fillText(ellipsis(m.options[i], pw - 50), px + 32, y + rowH / 2 + 5);
      m.hits.push({ x: px, y, w: pw, h: rowH, fn: () => closeModal(m, i) });
    }
    if (m.scroll > 0) { scrollBtn(px + pw - 30, py - 14, true); m.hits.push({ x: px + pw - 50, y: py - 30, w: 50, h: 34, fn: () => { m.scroll--; m.idx = Math.min(m.idx, m.scroll + rows - 1); } }); }
    if (m.scroll + rows < m.options.length) { scrollBtn(px + pw - 30, py + ph + 2, false); m.hits.push({ x: px + pw - 50, y: py + ph - 14, w: 50, h: 30, fn: () => { m.scroll++; m.idx = Math.max(m.idx, m.scroll); } }); }
  } else if (m.type === 'wait') {
    ctx.fillStyle = 'rgba(10,16,32,.55)'; ctx.fillRect(-inset.l, -inset.t, W0, H0);
    const w = Math.min(360, sw - 40), x = sw / 2 - w / 2, y = sh / 2 - 60;
    panel(x, y, w, 110);
    ctx.fillStyle = '#1d2333'; ctx.textAlign = 'center'; ctx.font = font(17);
    ctx.fillText(m.label, sw / 2, y + 34);
    ctx.font = font(26); ctx.fillStyle = '#1f4fa3'; ctx.fillText('🕒 ' + clockStr(S.min), sw / 2, y + 72);
    const p = Math.min(1, m.el / m.dur);
    ctx.fillStyle = '#d6dfee'; rr(x + 20, y + 86, w - 40, 10, 5); ctx.fill();
    ctx.fillStyle = '#2ecc71'; rr(x + 20, y + 86, Math.max(10, (w - 40) * p), 10, 5); ctx.fill();
  } else if (m.type === 'mini') {
    ctx.fillStyle = 'rgba(10,16,32,.55)'; ctx.fillRect(-inset.l, -inset.t, W0, H0);
    const w = Math.min(520, sw - 30), h = 190, x = sw / 2 - w / 2, y = sh / 2 - h / 2 - 20;
    panel(x, y, w, h);
    ctx.fillStyle = m.flash > 0 ? (m.flashOk ? '#1e8449' : '#c0392b') : '#1d2333';
    ctx.textAlign = 'center'; ctx.font = font(18);
    ctx.fillText(m.flash > 0 ? (m.flashOk ? '¡Bien apretado!' : '¡Fuera de la zona! (+5 min)') : `🔧 ${m.title} (${m.hitsOk}/${m.need})`, sw / 2, y + 38);
    ctx.font = font(13, 'normal'); ctx.fillStyle = '#4a5570';
    ctx.fillText(touchMode ? 'Toca cuando la aguja esté en la zona verde' : 'Presiona ESPACIO cuando la aguja esté en la zona verde', sw / 2, y + 62);
    const bx = x + 30, bw = w - 60, by = y + 90, bh = 34;
    ctx.fillStyle = '#d6dfee'; rr(bx, by, bw, bh, 8); ctx.fill();
    ctx.fillStyle = '#2ecc71'; ctx.fillRect(bx + bw * m.zone, by, bw * m.zw, bh);
    ctx.fillStyle = '#1d2333'; ctx.fillRect(bx + bw * m.pos - 3, by - 8, 6, bh + 16);
    for (let k = 0; k < m.need; k++) { ctx.fillStyle = k < m.hitsOk ? '#2ecc71' : '#c8d0dc'; ctx.beginPath(); ctx.arc(sw / 2 + (k - 1) * 28, y + 156, 9, 0, 7); ctx.fill(); }
  } else if (m.type === 'bodega') renderBodega(m);
  else if (m.type === 'map') renderMap(m);
  else if (m.type === 'title') renderTitle(m);
  else if (m.type === 'final') renderFinal(m);
}
function scrollBtn(x, y, up) {
  ctx.fillStyle = '#24324f'; ctx.beginPath();
  if (up) { ctx.moveTo(x - 9, y + 6); ctx.lineTo(x + 9, y + 6); ctx.lineTo(x, y - 6); }
  else { ctx.moveTo(x - 9, y - 6); ctx.lineTo(x + 9, y - 6); ctx.lineTo(x, y + 6); }
  ctx.fill();
}
function renderBodega(m) {
  ctx.fillStyle = 'rgba(10,16,32,.6)'; ctx.fillRect(-inset.l, -inset.t, W0, H0);
  const w = Math.min(640, sw - 20), rowH = Math.min(40, (sh - 130) / (ITEM_KEYS.length + 1));
  const h = 74 + rowH * (ITEM_KEYS.length + 1) + 6, x = sw / 2 - w / 2, y = Math.max(6, sh / 2 - h / 2);
  panel(x, y, w, h);
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#1d2333'; ctx.textAlign = 'left'; ctx.font = font(17);
  ctx.fillText('📦 BODEGA AMI', x + 18, y + 24);
  ctx.font = font(12, 'normal'); ctx.textAlign = 'right';
  ctx.fillText(`Camioneta: medidores ${metInTruck()}/${CAP_MET} · TTCC ${tcInTruck()}/${CAP_TC}`, x + w - 18, y + 24);
  ctx.font = font(11); ctx.fillStyle = '#5a6680';
  const cB = x + w - 196, cT = x + w - 120;
  ctx.textAlign = 'center'; ctx.fillText('BODEGA', cB, y + 52); ctx.fillText('CAMIONETA', cT + 26, y + 52);
  ITEM_KEYS.forEach((k, i) => {
    const ry = y + 62 + i * rowH;
    if (m.idx === i) { ctx.fillStyle = '#e3ecfa'; rr(x + 8, ry + 2, w - 16, rowH - 4, 6); ctx.fill(); }
    ctx.fillStyle = '#1d2333'; ctx.textAlign = 'left'; ctx.font = font(14, m.idx === i ? 'bold' : 'normal');
    ctx.fillText(ellipsis(ITEMS[k].short, cB - x - 50), x + 20, ry + rowH / 2);
    ctx.textAlign = 'center'; ctx.font = font(15); ctx.fillText(String(S.bodega[k]), cB, ry + rowH / 2);
    const bm = { x: cT - 16, y: ry + 4, w: 30, h: rowH - 8 }, bp = { x: cT + 52, y: ry + 4, w: 30, h: rowH - 8 };
    for (const [r, t] of [[bm, '−'], [bp, '+']]) { ctx.fillStyle = '#24324f'; rr(r.x, r.y, r.w, r.h, 6); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillText(t, r.x + r.w / 2, r.y + r.h / 2 + 1); }
    ctx.fillStyle = '#1d2333'; ctx.fillText(String(S.truck[k]), cT + 33, ry + rowH / 2);
    m.hits.push({ ...bm, fn: () => { m.idx = i; bodegaMove(k, -1); } });
    m.hits.push({ ...bp, fn: () => { m.idx = i; bodegaMove(k, 1); } });
  });
  const ly = y + 62 + ITEM_KEYS.length * rowH + 2, lw = 140;
  const lb = { x: sw / 2 - lw / 2, y: ly, w: lw, h: rowH - 4 };
  ctx.fillStyle = m.idx === ITEM_KEYS.length ? '#e74c3c' : '#2ecc71'; rr(lb.x, lb.y, lb.w, lb.h, 8); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = font(15); ctx.textAlign = 'center'; ctx.fillText('LISTO', sw / 2, lb.y + lb.h / 2 + 1);
  m.hits.push({ ...lb, fn: () => closeModal(m, m.changed) });
  if (!touchMode) { ctx.font = font(11, 'normal'); ctx.fillStyle = '#5a6680'; ctx.textAlign = 'left'; ctx.fillText('↑↓ elegir · ←→ quitar/cargar · Esc salir', x + 18, y + h - 10); }
}
function renderMap() {
  ctx.fillStyle = 'rgba(10,16,32,.85)'; ctx.fillRect(-inset.l, -inset.t, W0, H0);
  const sc = Math.min((sw - 30) / (MW * TILE), (sh - 80) / (MH * TILE));
  const w = MW * TILE * sc, h = MH * TILE * sc, x = sw / 2 - w / 2, y = 44;
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(bg, x, y, w, h);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
  SEDS.forEach((s, i) => {
    const [col, g] = STATUS_STYLE[ST(i).status];
    const mx = x + s.px * sc, my = y + s.py * sc;
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(mx, my, S.gps === i ? 8 : 6, 0, 7); ctx.fill();
    ctx.strokeStyle = S.gps === i ? '#ffd21f' : '#fff'; ctx.lineWidth = S.gps === i ? 3 : 1.5; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = font(8); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(g, mx, my + 0.5);
  });
  const pin = (px, py, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x + px * sc, y + py * sc, 7, 0, 7); ctx.fill(); ctx.strokeStyle = '#000'; ctx.lineWidth = 2; ctx.stroke(); };
  pin(TR.x, TR.y, '#ffffff');
  if (!S.inTruck) pin(P.x, P.y, '#ffd21f');
  ctx.fillStyle = '#fff'; ctx.font = font(15); ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('MAPA DE LA COMUNA', x, 24);
  ctx.font = font(11, 'normal');
  const leg = [['#3fa9f5', 'Sin inspeccionar'], ['#ffb300', 'Problema'], ['#ff7043', 'Mantención'], ['#1e88e5', 'Lista'], ['#2ecc71', 'Instalada'], ['#ffffff', 'Camioneta'], ['#ffd21f', 'Tú']];
  let lx = x;
  const ly = y + h + 16;
  for (const [c, t] of leg) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(lx + 6, ly, 5, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillText(t, lx + 14, ly + 1); lx += ctx.measureText(t).width + 30; }
}
function renderTitle(m) {
  // fondo: el mapa desplazándose lento
  const z = Math.max(W0 / (MW * TILE), H0 / (MH * TILE)) * 1.6;
  const t = globalT * 12;
  const ox = -((t % (MW * TILE * z - W0)) || 0) - inset.l;
  uiT();
  ctx.imageSmoothingEnabled = true;
  if (!use3D()) ctx.drawImage(bg, ox, -MH * TILE * z * 0.25 - inset.t, MW * TILE * z, MH * TILE * z);
  ctx.fillStyle = use3D() ? 'rgba(14,24,48,.45)' : 'rgba(14,24,48,.72)'; ctx.fillRect(-inset.l, -inset.t, W0, H0);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const big = clamp(sw / 14, 28, 60);
  ctx.font = font(big); ctx.fillStyle = '#14213d'; ctx.fillText('MISIÓN AMI', sw / 2 + 3, sh * 0.2 + 3);
  ctx.fillStyle = '#ffd21f'; ctx.fillText('MISIÓN AMI', sw / 2, sh * 0.2);
  ctx.font = font(clamp(sw / 40, 13, 20), 'normal'); ctx.fillStyle = '#ffffff';
  ctx.fillText('Instala todos los medidores antes del 31 de diciembre', sw / 2, sh * 0.2 + big * 0.85);
  // personajes
  const cy = sh * 0.2 + big * 0.85 + 70;
  ctx.save(); ctx.translate(sw / 2, cy); ctx.scale(2.4, 2.4);
  const fakeP = { x: -22, y: 10, dir: 0, moving: true, t: globalT }, fakeN = { x: 22, y: 10, dir: 0, moving: true, t: globalT + 0.3 };
  const keep = { x: TR.x, y: TR.y, a: TR.a }; TR.x = 0; TR.y = 14; TR.a = 0;
  const sv = S; S = S || { inTruck: true };
  drawTruck(); drawWorker(fakeP, false); drawWorker(fakeN, true);
  S = sv; TR.x = keep.x; TR.y = keep.y; TR.a = keep.a;
  ctx.restore();
  // botones: en columna si caben; si no (teléfono horizontal), en fila
  const n = m.options.length, bh = 46, top = cy + 70, avail = sh - 30 - top;
  const cols = n * (bh + 12) <= avail ? 1 : Math.min(n, 3);
  const bw = cols === 1 ? Math.min(300, sw - 40) : Math.min(240, (sw - 40 - (cols - 1) * 12) / cols);
  m.options.forEach((o, i) => {
    const col = i % cols, row = Math.floor(i / cols);
    const bx = sw / 2 - (cols * bw + (cols - 1) * 12) / 2 + col * (bw + 12), by = top + row * (bh + 12);
    panel(bx, by, bw, bh, i !== m.idx);
    ctx.fillStyle = i === m.idx ? '#ffd21f' : '#1d2333'; ctx.font = font(17); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(o.label, bx + bw / 2, by + bh / 2 + 1);
    m.hits.push({ x: bx, y: by, w: bw, h: bh, fn: o.fn });
  });
  ctx.font = font(11, 'normal'); ctx.fillStyle = 'rgba(255,255,255,.7)';
  ctx.fillText(`${PLAYER} y ${PARTNER} · Cuadrilla AMI · v1.2 · Gráficos: ${GFX_NAMES[gfx]}`, sw / 2, sh - 16);
  if (isIOS && !isStandalone) {
    ctx.fillStyle = '#ffd21f'; ctx.font = font(12);
    ctx.fillText('iPhone: toca Compartir ⬆︎ → "Agregar a inicio" para jugar a pantalla completa', sw / 2, 14);
  }
}
function renderFinal(m) {
  ctx.fillStyle = 'rgba(14,24,48,.92)'; ctx.fillRect(-inset.l, -inset.t, W0, H0);
  const w = Math.min(560, sw - 30), h = Math.min(380, sh - 30), x = sw / 2 - w / 2, y = sh / 2 - h / 2;
  panel(x, y, w, h);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = m.pct === 100 ? '#1e8449' : '#c0392b'; ctx.font = font(26); ctx.fillText(m.title, sw / 2, y + 36);
  ctx.font = font(34); ctx.fillStyle = '#f1c40f';
  ctx.fillText('★'.repeat(m.stars) + '☆'.repeat(3 - m.stars), sw / 2, y + 80);
  ctx.fillStyle = '#1d2333'; ctx.font = font(18); ctx.fillText(`Medidores AMI instalados: ${m.n}/${SEDS.length} (${m.pct}%)`, sw / 2, y + 120);
  ctx.font = font(14, 'normal');
  const lines = wrap(m.msg, w - 50);
  lines.forEach((l, k) => ctx.fillText(l, sw / 2, y + 152 + k * 20));
  const sy = y + 160 + lines.length * 20;
  ctx.fillStyle = '#4a5570';
  ctx.fillText(`Errores de medidor/TTCC: ${m.stats.errors} · Faltas de seguridad: ${m.stats.unsafe} · Choques: ${m.stats.crashes}`, sw / 2, sy + 4);
  ctx.fillText(`Kilómetros recorridos: ${(m.stats.dist / TILE * M_PER_TILE / 1000).toFixed(1)} km`, sw / 2, sy + 26);
  const bw = 220, bh = 44, bx = sw / 2 - bw / 2, by = y + h - bh - 18;
  ctx.fillStyle = '#e74c3c'; rr(bx, by, bw, bh, 10); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = font(16); ctx.fillText('JUGAR DE NUEVO', sw / 2, by + bh / 2 + 1);
  m.hits.push({ x: bx, y: by, w: bw, h: bh, fn: m.restart });
}

function renderRotate() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const cx = W0 / 2, cy = H0 / 2 - 40, a = Math.min(1, (Math.sin(globalT * 2) + 1) / 2) * Math.PI / 2;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(-a);
  ctx.strokeStyle = '#ffd21f'; ctx.lineWidth = 4; rr(-28, -48, 56, 96, 10); ctx.stroke();
  ctx.fillStyle = '#ffd21f'; ctx.fillRect(-8, 38, 16, 3);
  ctx.restore();
  ctx.fillStyle = '#fff'; ctx.font = font(20); ctx.fillText('Gira el teléfono', cx, cy + 90);
  ctx.font = font(14, 'normal'); ctx.fillStyle = '#c9d6ea'; ctx.fillText('Misión AMI se juega en horizontal', cx, cy + 118);
}

function render() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (use3D()) ctx.clearRect(0, 0, W0, H0);
  else { ctx.fillStyle = '#14213d'; ctx.fillRect(0, 0, W0, H0); }
  if (isPortraitPhone()) { ctx.fillStyle = '#14213d'; ctx.fillRect(0, 0, W0, H0); renderRotate(); return; }
  if (use3D()) {
    if (gameOn && S) { r3d.render(frameState()); renderMarkers3D(); renderHUD(); }
    else r3d.renderTitle(globalT);
  } else if (gameOn && S) { renderWorld(); renderHUD(); }
  if (modal) renderModal(modal);
  renderControls();
}

// ======================================================================
// GRÁFICOS 3D (Three.js en render3d.js)
// ======================================================================
const GFX_KEY = 'misionAMI_gfx';
const GFX_NAMES = { alto: 'Alto (todo activado)', medio: 'Medio (recomendado en teléfono)', bajo: 'Bajo (sin sombras ni bloom)', '2d': '2D clásico' };
let gfx = '2d', r3d = null;
function loadGfx() {
  let v = null;
  try { v = localStorage.getItem(GFX_KEY); } catch (e) { /* */ }
  if (!GFX_NAMES[v]) v = touchMode ? 'medio' : 'alto';
  return v;
}
function init3D() {
  gfx = loadGfx();
  const g = document.getElementById('g');
  if (gfx === '2d' || !g || !window.R3D || !window.R3D.supported()) { gfx = '2d'; if (g) g.style.display = 'none'; return; }
  try {
    r3d = window.R3D.create({ canvas: g, quality: gfx, TILE, MW, MH, T, tAt, buildings, poles, SEDS, wires, pumps, ground: ground3d });
    r3d.resize(W0, H0);
    window.addEventListener('resize', () => r3d && r3d.resize(W0, H0));
    if (window.visualViewport) window.visualViewport.addEventListener('resize', () => r3d && r3d.resize(W0, H0));
    g.addEventListener('webglcontextlost', e => { e.preventDefault(); toast('Se perdió el contexto 3D. Recarga si la pantalla queda negra.', 5); });
  } catch (err) {
    console.error(err); r3d = null; gfx = '2d'; g.style.display = 'none';
  }
}
const use3D = () => !!r3d;
function frameState() {
  return {
    t: globalT, min: S.min, inTruck: S.inTruck, P, PT, TR, cars, npcs, cam, gps: S.gps,
    boss: { x: SPOTS.base.x + 18, y: SPOTS.base.y - 2 },
    sedVis: i => { const v = sedVisual(i); v.installed = ST(i).status === 'instalada'; return v; },
  };
}
async function graphicsMenu() {
  const keys = Object.keys(GFX_NAMES);
  const c = await choose(`Gráficos (ahora: ${GFX_NAMES[gfx]}). El juego se recarga y mantiene tu avance.`, keys.map(k => (k === gfx ? '● ' : '') + GFX_NAMES[k]));
  if (c < 0 || keys[c] === gfx) return;
  try { localStorage.setItem(GFX_KEY, keys[c]); } catch (e) { /* */ }
  if (gameOn && S) save();
  location.reload();
}
// Marcadores dibujados sobre la escena 3D (proyectados a pantalla)
function renderMarkers3D() {
  uiT();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (let i = 0; i < SEDS.length; i++) {
    const s = SEDS[i], st = ST(i);
    const p = worldToScreen(s.px, s.py, 3.15 + Math.sin(globalT * 3 + i) * 0.06);
    if (!p.vis || p.x < -40 || p.y < -40 || p.x > sw + 40 || p.y > sh + 40) continue;
    const [col, g] = STATUS_STYLE[st.status];
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(p.x, p.y, 11, 0, 7); ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#fff'; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = font(13); ctx.fillText(g, p.x, p.y + 1);
    if (hyp(s.px - P.x, s.py - P.y) < 120 && !S.inTruck) {
      const t = `${s.id} · ${s.kva} kVA`;
      ctx.font = font(11); const w = ctx.measureText(t).width + 10;
      ctx.fillStyle = 'rgba(20,33,61,.88)'; rr(p.x - w / 2, p.y - 32, w, 17, 6); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillText(t, p.x, p.y - 23);
    }
  }
  const marker = (x, y, h, t, col) => {
    const p = worldToScreen(x, y, h); if (!p.vis) return;
    ctx.font = font(11); const w = ctx.measureText(t).width + 12;
    ctx.fillStyle = col; rr(p.x - w / 2, p.y - 9, w, 18, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillText(t, p.x, p.y + 1);
  };
  marker(SPOTS.bodega.x, SPOTS.bodega.y - 8, 2.4, '📦 BODEGA', '#5d6670');
  marker(SPOTS.base.x, SPOTS.base.y - 8, 2.2, '🏢 BASE', '#1f4fa3');
  marker(SPOTS.pump.x, SPOTS.pump.y, 2.1, '⛽ BENCINA', '#d35400');
}

// ======================================================================
// INICIO
// ======================================================================
function startGame(loaded) {
  modal = null;
  if (loaded) {
    S = loaded;
    if (!S.tut) S.tut = { bodega: true, gps: true };
    const p = S.pos;
    if (p) { P.x = p.px; P.y = p.py; TR.x = p.tx; TR.y = p.ty; TR.a = p.ta; PT.x = p.kx; PT.y = p.ky; }
    else placeAtBase();
    if (S.inTruck) { P.x = TR.x; P.y = TR.y; }
    resetCars();
    gameOn = true;
    cam.x = P.x; cam.y = P.y;
    run(async () => { await say(`Partida cargada: ${dateStr(S.dayIdx)} · ${clockStr(S.min)}. ¡A seguir instalando!`, PARTNER); });
  } else {
    try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* */ }
    S = newState();
    placeAtBase();
    gameOn = true;
    cam.x = P.x; cam.y = P.y;
    run(() => startDay(true));
  }
}
function showTitle() {
  const opts = [];
  const sv = loadSave();
  if (sv) opts.push({ label: `CONTINUAR (${dateStr(sv.dayIdx)})`, fn: () => startGame(sv) });
  opts.push({ label: 'NUEVA PARTIDA', fn: () => startGame(null) });
  opts.push({ label: 'GRÁFICOS', fn: () => run(async () => { await graphicsMenu(); showTitle(); }) });
  modal = { type: 'title', options: opts, idx: 0, hits: [], res: () => {} };
}

// Botón "atrás" de Android
window.androidBack = () => {
  if (modal && modal.type === 'title') return 'exit';
  if (modal) input.bP = true;
  else if (gameOn && !busy) run(openMenu);
  return 'ok';
};
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (gameOn && !busy && !modal) save(); input.keys = {}; input.joy = null; input.ptr.clear(); }
  else if (actx && actx.state !== 'running') { try { actx.resume(); } catch (e) { /* */ } }
});
window.addEventListener('pagehide', () => { if (gameOn && !busy && !modal) save(); });
window.saveGame = () => { if (gameOn && !busy && !modal) save(); };

genMap();
renderBG();
init3D();
if (location.search.indexOf('debug') >= 0) window.__dbg = { get S() { return S; }, P, PT, TR, SEDS, get modal() { return modal; }, get busy() { return busy; } };
initNpcs();
showTitle();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  globalT += dt;
  computeInput(dt);
  if (isPortraitPhone()) { clearEdges(); render(); requestAnimationFrame(frame); return; }
  if (modal) updateModal(dt);
  else if (gameOn && S && busy === 0) updateWorld(dt);
  toasts.forEach(t => t.t -= dt); toasts = toasts.filter(t => t.t > 0);
  if (gameOn && S) camUpdate(dt);
  render();
  clearEdges();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

})();
