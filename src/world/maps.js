// Mapas por casillas. El mundo 3D se construye a partir de estos datos.
// Suelos: grass flower path side bike road cross bikex sand water plank parking gas stone floor mat
export const MAPS = {};
export const gi = (m, x, y) => y * m.w + x;
export const inB = (m, x, y) => x >= 0 && y >= 0 && x < m.w && y < m.h;
function newMap(id, name, w, h, ground, o = {}) {
  const m = { id, name, w, h, g: Array(w * h).fill(ground), o: Array(w * h).fill(null), bld: [], warps: {}, objs: [], furn: [], lanes: [], spots: {}, signs: {}, music: 'town', ...o };
  MAPS[id] = m; return m;
}
const fillG = (m, x, y, w, h, t) => { for (let j = y; j < y + h; j++)for (let i = x; i < x + w; i++)if (inB(m, i, j)) m.g[gi(m, i, j)] = t; };
const put = (m, x, y, t) => { if (inB(m, x, y)) m.o[gi(m, x, y)] = t; };
const putFree = (m, x, y, t) => { if (inB(m, x, y) && !m.o[gi(m, x, y)] && ['grass', 'flower', 'sand', 'stone', 'path'].includes(m.g[gi(m, x, y)])) m.o[gi(m, x, y)] = t; };
function addB(m, b) {
  m.bld.push(b); for (let j = b.y; j < b.y + b.h; j++)for (let i = b.x; i < b.x + b.w; i++)m.o[gi(m, i, j)] = 'B';
  const dx = b.x + b.door, dy = b.y + b.h - 1; m.o[gi(m, dx, dy)] = null; m.warps[dx + ',' + dy] = { door: 1, b }; b.map = m.id; b.open = b.open || [0, 24];
}
function multi(m, x, y, w, h, t, e) { for (let j = y; j < y + h; j++)for (let i = x; i < x + w; i++)put(m, i, j, 'X'); put(m, x, y, t); m.objs.push({ k: t, x, y, w, h, e }); }

/* Calle completa: vereda | ciclovía | carril | carril | ciclovía | vereda (6 casillas) */
function hStreet(m, y0) {
  fillG(m, 0, y0, m.w, 1, 'side'); fillG(m, 0, y0 + 1, m.w, 1, 'bike'); fillG(m, 0, y0 + 2, m.w, 2, 'road'); fillG(m, 0, y0 + 4, m.w, 1, 'bike'); fillG(m, 0, y0 + 5, m.w, 1, 'side');
  m.lanes.push({ axis: 'x', c: y0 + 2.5, dir: -1, type: 'car' }, { axis: 'x', c: y0 + 3.5, dir: 1, type: 'car' }, { axis: 'x', c: y0 + 1.5, dir: -1, type: 'bike' }, { axis: 'x', c: y0 + 4.5, dir: 1, type: 'bike' });
}
function vStreet(m, x0) {
  fillG(m, x0, 0, 1, m.h, 'side'); fillG(m, x0 + 1, 0, 1, m.h, 'bike'); fillG(m, x0 + 2, 0, 2, m.h, 'road'); fillG(m, x0 + 4, 0, 1, m.h, 'bike'); fillG(m, x0 + 5, 0, 1, m.h, 'side');
  m.lanes.push({ axis: 'y', c: x0 + 2.5, dir: 1, type: 'car' }, { axis: 'y', c: x0 + 3.5, dir: -1, type: 'car' }, { axis: 'y', c: x0 + 1.5, dir: 1, type: 'bike' }, { axis: 'y', c: x0 + 4.5, dir: -1, type: 'bike' });
}
// las intersecciones del cruce central quedan como calzada (no paso de cebra en el medio)
function fixIntersections(m, hs, vs) {
  for (const y0 of hs) for (const x0 of vs) {
    for (let y = y0 + 1; y <= y0 + 4; y++)for (let x = x0 + 1; x <= x0 + 4; x++)m.g[gi(m, x, y)] = 'road';
    for (let x = x0 + 1; x <= x0 + 4; x++) { m.g[gi(m, x, y0)] = 'cross'; m.g[gi(m, x, y0 + 5)] = 'cross'; }
    for (let y = y0 + 1; y <= y0 + 4; y++) { m.g[gi(m, x0, y)] = 'cross'; m.g[gi(m, x0 + 5, y)] = 'cross'; }
    for (const [x, y] of [[x0, y0], [x0 + 5, y0], [x0, y0 + 5], [x0 + 5, y0 + 5]]) m.g[gi(m, x, y)] = 'side';
  }
}

/* ======================= BUENOS AIRES (ciudad ampliada) ======================= */
function buildBA() {
  const m = newMap('ba', 'Buenos Aires', 84, 66, 'grass', { outdoor: 1, music: 'town' });
  const HS = [18, 44], VS = [26, 56];
  HS.forEach(y => hStreet(m, y)); VS.forEach(x => vStreet(m, x)); fixIntersections(m, HS, VS);
  // bordes con árboles (dejando salir las calles)
  for (let x = 0; x < m.w; x++) { putFree(m, x, 0, 'tree'); putFree(m, x, m.h - 1, 'tree'); }
  for (let y = 0; y < m.h; y++) { putFree(m, 0, y, 'tree'); putFree(m, m.w - 1, y, 'tree'); }

  /* --- Noroeste: Jam & Roller + Heladería --- */
  fillG(m, 1, 15, 24, 2, 'path');
  addB(m, { id: 'rink', to: 'rink', n: 'Jam & Roller', x: 2, y: 3, w: 12, h: 12, door: 6, wall: '#f3dcf7', roof: '#8a5bd6', label: 'JAM & ROLLER', kind: 'arena', floors: 3, open: [9, 23], neon: '#ff5fa8' });
  addB(m, { id: 'ice', to: 'ice', n: 'Heladería', x: 16, y: 6, w: 7, h: 7, door: 3, wall: '#fff1f6', roof: '#ff7ea8', label: 'HELADOS', kind: 'shop', floors: 2, open: [9, 22], awning: '#ff8fbd' });
  for (const [x, y] of [[16, 14], [19, 14], [22, 14]]) put(m, x, y, 'umb');
  for (const x of [2, 5, 8, 11, 14, 17, 20, 23]) putFree(m, x, 1, 'tree');
  put(m, 15, 2, 'bush'); put(m, 24, 4, 'bush');
  /* --- Norte: Cine, Moda & Patines, Peluquería --- */
  fillG(m, 32, 15, 24, 2, 'path');
  addB(m, { id: 'cinema', to: 'cinema', n: 'Cine', x: 33, y: 4, w: 9, h: 11, door: 4, wall: '#e6dcf5', roof: '#4c4c8c', label: 'CINE', kind: 'cinema', floors: 3, open: [11, 24], neon: '#ffd34d' });
  addB(m, { id: 'shop', to: 'shop', n: 'Moda & Patines', x: 43, y: 7, w: 6, h: 8, door: 3, wall: '#fff2e2', roof: '#f2a24e', label: 'MODA', kind: 'shop', floors: 2, open: [9, 21], awning: '#ffb0cf' });
  addB(m, { id: 'hair', to: 'hair', n: 'Peluquería', x: 50, y: 8, w: 5, h: 7, door: 2, wall: '#fff0f8', roof: '#e276b5', label: 'PELO', kind: 'shop', floors: 2, open: [9, 20], awning: '#c98cf2' });
  for (const x of [33, 36, 39, 42, 45, 48, 51, 54]) putFree(m, x, 1, 'tree');
  /* --- Noreste: Parque de diversiones --- */
  fillG(m, 62, 1, 21, 16, 'path'); fillG(m, 62, 1, 21, 1, 'grass');
  for (let x = 62; x <= 82; x++) { if (x !== 71 && x !== 72) put(m, x, 17, 'fence'); put(m, x, 1, 'fence'); }
  for (let y = 1; y <= 17; y++) { put(m, 62, y, 'fence'); put(m, 82, y, 'fence'); }
  m.g[gi(m, 71, 17)] = 'path'; m.g[gi(m, 72, 17)] = 'path';
  multi(m, 74, 3, 6, 4, 'ferris'); multi(m, 64, 3, 6, 4, 'coaster'); multi(m, 65, 10, 4, 4, 'carousel');
  put(m, 76, 12, 'ringtoss'); put(m, 79, 12, 'kiosk'); put(m, 70, 15, 'tickets'); put(m, 73, 15, 'tickets2');
  for (const [x, y] of [[71, 9], [77, 9], [80, 15], [64, 15]]) put(m, x, y, 'bench');
  for (const [x, y] of [[71, 4], [72, 12], [81, 9], [63, 9]]) put(m, x, y, 'lamp');
  for (const [x, y] of [[73, 12], [69, 8], [80, 5]]) put(m, x, y, 'bush');
  m.spots.park = [71.5, 14.5];
  /* --- Oeste: barrio residencial --- */
  fillG(m, 1, 24, 24, 1, 'path'); fillG(m, 1, 43, 24, 1, 'path');
  addB(m, { id: 'home', to: 'home', n: 'Casa de Vale', x: 3, y: 26, w: 7, h: 7, door: 3, wall: '#ffe9cc', roof: '#e2655f', kind: 'house', floors: 2 });
  fillG(m, 10, 29, 2, 1, 'parking'); fillG(m, 10, 30, 2, 3, 'parking'); fillG(m, 10, 33, 2, 1, 'path'); fillG(m, 6, 33, 1, 1, 'path');
  m.spots.carHome = [11, 31.5];
  for (let x = 13; x <= 19; x++) { put(m, x, 26, 'fence'); if (x !== 16) put(m, x, 31, 'fence'); }
  for (let y = 27; y < 31; y++) { put(m, 13, y, 'fence'); put(m, 19, y, 'fence'); }
  for (let i = 0; i < 5; i++) put(m, 14 + i, 27, 'plot');
  put(m, 8, 33, 'mail'); put(m, 21, 25, 'sign'); m.signs['21,25'] = '¡Bienvenidos al barrio! Casa de Vale, edificio Luna y casa de Matteo.';
  addB(m, { id: 'homeM', to: 'homeM', n: 'Casa de Matteo', x: 3, y: 36, w: 6, h: 6, door: 2, wall: '#dceffa', roof: '#4b8bd0', kind: 'house', floors: 2 });
  addB(m, { id: 'homeL', to: 'homeL', n: 'Edificio Luna', x: 13, y: 34, w: 8, h: 8, door: 4, wall: '#f1e6da', roof: '#9c7a6a', kind: 'tower', floors: 7, label: 'EDIFICIO LUNA' });
  for (const [x, y] of [[1, 25], [23, 27], [11, 37], [23, 36], [22, 41], [10, 41], [1, 33]]) putFree(m, x, y, 'tree');
  for (const [x, y] of [[12, 28], [12, 35], [22, 33]]) putFree(m, x, y, 'bush');
  /* --- Centro: plaza + Correo Express --- */
  fillG(m, 32, 24, 24, 20, 'stone');
  multi(m, 43, 32, 3, 3, 'fountain');
  addB(m, { id: 'correo', to: 'correo', n: 'Correo Express', x: 33, y: 25, w: 6, h: 6, door: 3, wall: '#fff6d6', roof: '#f0b429', label: 'CORREO', kind: 'shop', floors: 2, open: [8, 20], awning: '#ffd34d' });
  for (const [x, y] of [[40, 29], [48, 29], [40, 37], [48, 37]]) put(m, x, y, 'bench');
  for (const [x, y] of [[33, 33], [53, 26], [53, 41], [33, 41], [38, 39]]) put(m, x, y, 'fbed');
  put(m, 41, 26, 'board'); put(m, 50, 33, 'statue');
  for (const [x, y] of [[39, 33], [49, 33], [44, 27], [44, 39]]) put(m, x, y, 'lamp');
  for (const [x, y] of [[36, 36], [52, 30], [36, 42], [52, 37], [47, 25]]) put(m, x, y, 'tree');
  fillG(m, 41, 26, 1, 1, 'stone'); m.spots.plaza = [44.5, 30.5];
  /* --- Este: Centro Comercial + estacionamiento --- */
  addB(m, { id: 'mall', to: 'mall', n: 'Centro Comercial', x: 63, y: 25, w: 19, h: 11, door: 9, wall: '#e8f3ff', roof: '#8fb7d9', label: 'CENTRO COMERCIAL ARCOÍRIS', kind: 'mall', floors: 5, open: [10, 22] });
  fillG(m, 62, 36, 21, 7, 'parking'); fillG(m, 71, 36, 3, 1, 'path');
  for (const [x, y] of [[62, 24], [82, 30], [82, 24]]) putFree(m, x, y, 'tree');
  m.spots.course = [[65, 38], [80, 38], [80, 41], [65, 41]];
  /* --- Suroeste: Colegio, Estudio, Súper --- */
  fillG(m, 1, 50, 24, 1, 'path');
  addB(m, { id: 'school', to: 'school', n: 'Colegio', x: 2, y: 51, w: 8, h: 10, door: 4, wall: '#fbf1d8', roof: '#d0814d', label: 'COLEGIO', kind: 'school', floors: 3, open: [8, 19] });
  addB(m, { id: 'music', to: 'music', n: 'Estudio musical', x: 12, y: 52, w: 6, h: 7, door: 3, wall: '#e3e2fb', roof: '#6b5ab5', label: 'ESTUDIO', kind: 'shop', floors: 2, open: [8, 23] });
  addB(m, { id: 'market', to: 'market', n: 'Supermercado', x: 19, y: 52, w: 6, h: 7, door: 3, wall: '#eff8e7', roof: '#5aaa5a', label: 'SUPER', kind: 'shop', floors: 2, open: [8, 22], awning: '#7fd17f' });
  for (const x of [3, 7, 11, 15, 19, 23]) putFree(m, x, 63, 'tree'); putFree(m, 11, 61, 'bush');
  /* --- Sur: Terminal, Mascotas, Arcade --- */
  fillG(m, 32, 50, 24, 1, 'path');
  addB(m, { id: 'bus', to: 'bus', n: 'Terminal', x: 33, y: 51, w: 9, h: 6, door: 4, wall: '#e9f1f9', roof: '#4a7cb5', label: 'TERMINAL', kind: 'terminal', floors: 2, open: [6, 23] });
  fillG(m, 33, 57, 9, 4, 'parking'); multi(m, 35, 58, 3, 2, 'busv');
  addB(m, { id: 'pets', to: 'pets', n: 'Mascotas', x: 44, y: 51, w: 5, h: 6, door: 2, wall: '#effaf0', roof: '#68b088', label: 'VETE', kind: 'shop', floors: 2, open: [9, 20], awning: '#9fe0b8' });
  addB(m, { id: 'arcade', to: 'arcade', n: 'Arcade', x: 50, y: 51, w: 6, h: 6, door: 3, wall: '#d9d2f2', roof: '#3a316b', label: 'ARCADE', kind: 'shop', floors: 2, open: [10, 24], neon: '#5ff0ff' });
  put(m, 37, 49, 'stop');
  for (const x of [33, 37, 44, 48, 52]) putFree(m, x, 63, 'tree');
  /* --- Sureste: Bencinera, Bicicletería, parque con lago --- */
  fillG(m, 62, 50, 10, 7, 'gas');
  for (const [x, y] of [[64, 52], [67, 52], [64, 55], [67, 55]]) put(m, x, y, 'pump');
  m.objs.push({ k: 'canopy', x: 62.5, y: 51, w: 8, h: 6 });
  addB(m, { id: 'gasshop', to: 'gasshop', n: 'Bencinera Sol', x: 72, y: 50, w: 5, h: 5, door: 2, wall: '#fff4e6', roof: '#ff7a3d', label: 'BENCINA', kind: 'shop', floors: 1, open: [0, 24], awning: '#ff9a5c' });
  addB(m, { id: 'bikeshop', to: 'bikeshop', n: 'Bicicletería', x: 78, y: 50, w: 5, h: 5, door: 2, wall: '#e9fff5', roof: '#2fb37c', label: 'BICIS', kind: 'shop', floors: 1, open: [9, 20], awning: '#5fe0a8' });
  fillG(m, 62, 57, 21, 8, 'grass'); fillG(m, 66, 59, 10, 4, 'water'); fillG(m, 62, 57, 21, 1, 'path'); fillG(m, 64, 58, 1, 6, 'path'); fillG(m, 77, 58, 1, 6, 'path'); fillG(m, 64, 63, 14, 1, 'path');
  fillG(m, 70, 58, 1, 1, 'plank'); put(m, 76, 59, 'bench'); put(m, 65, 60, 'bench');
  for (const [x, y] of [[63, 59], [79, 60], [81, 58], [63, 62], [80, 63], [69, 64], [74, 64]]) putFree(m, x, y, 'tree');
  for (const [x, y] of [[66, 58], [75, 58], [79, 62]]) putFree(m, x, y, 'flowerbed');
  fillG(m, 78, 58, 4, 2, 'flower'); fillG(m, 62, 58, 1, 3, 'flower');
  m.spots.lake = [70.5, 58.5];
  /* --- Mobiliario de calle --- */
  // faroles y árboles en el borde de las manzanas (no en la vereda, para no tapar el paso)
  for (let x = 2; x < 84; x += 7) { for (const y of [17, 24, 43, 50]) { if (!m.o[gi(m, x, y)] && ['grass', 'path', 'stone'].includes(m.g[gi(m, x, y)])) put(m, x, y, (x / 7 | 0) % 2 ? 'lamp' : 'tree'); } }
  for (let y = 2; y < 66; y += 7) { for (const x of [25, 32, 55, 62]) { if (!m.o[gi(m, x, y)] && ['grass', 'path', 'stone'].includes(m.g[gi(m, x, y)])) put(m, x, y, (y / 7 | 0) % 2 ? 'lamp' : 'tree'); } }
  // estaciones de scooters de arriendo (sobre la vereda, en un ensanche)
  m.rentals = [[12, 24], [40, 43], [65, 24], [20, 50], [53, 17], [62, 49]];
  for (const [x, y] of m.rentals) { put(m, x, y, 'rental'); if (m.g[gi(m, x, y)] === 'grass') m.g[gi(m, x, y)] = 'path'; }
  put(m, 23, 50, 'hydr'); put(m, 30, 25, 'hydr'); put(m, 55, 16, 'trash'); put(m, 32, 24, 'trash');
  m.exits = { e: { to: 'cds', label: 'Costa del Sol', fuel: 8, hours: 1 } };
  return m;
}

/* ======================= COSTA DEL SOL ======================= */
function buildCDS() {
  const m = newMap('cds', 'Costa del Sol', 44, 30, 'grass', { outdoor: 1, music: 'beach', beach: 1 });
  hStreet(m, 5);
  fillG(m, 0, 13, 44, 10, 'sand'); fillG(m, 0, 23, 44, 7, 'water');
  fillG(m, 20, 11, 2, 2, 'plank'); fillG(m, 34, 19, 1, 9, 'plank'); fillG(m, 33, 27, 3, 1, 'plank');
  fillG(m, 5, 11, 3, 2, 'flower'); fillG(m, 26, 11, 3, 1, 'flower');
  for (const [x, y] of [[6, 16], [14, 18], [28, 15]]) fillG(m, x, y, 1, 1, 'towel');
  for (let x = 0; x < m.w; x++) putFree(m, x, 0, 'palm');
  addB(m, { id: 'bus2', to: 'bus2', n: 'Terminal Costa', x: 1, y: 1, w: 8, h: 4, door: 4, wall: '#e9f1f9', roof: '#4a7cb5', label: 'TERMINAL', kind: 'terminal', floors: 1, open: [6, 23] });
  addB(m, { id: 'cafe', to: 'cafe', n: 'Café Playa', x: 10, y: 1, w: 6, h: 4, door: 2, wall: '#f0fbff', roof: '#38a8d8', label: 'CAFÉ', kind: 'shop', floors: 1, open: [8, 22], awning: '#7fd3f5' });
  addB(m, { id: 'surf', to: 'surf', n: 'Surf Shop', x: 17, y: 1, w: 6, h: 4, door: 3, wall: '#fff8e0', roof: '#f09838', label: 'SURF', kind: 'shop', floors: 1, open: [9, 19], awning: '#ffc14d' });
  addB(m, { id: 'arena', to: 'arena', n: 'Arena del Sol', x: 25, y: 0, w: 14, h: 5, door: 7, wall: '#fff3fb', roof: '#ff6fae', label: 'ARENA DEL SOL', kind: 'arena', floors: 3, open: [9, 23], neon: '#ff5fa8' });
  for (const [x, y] of [[3, 12], [10, 12], [24, 12], [31, 12], [2, 17], [40, 16], [12, 11], [38, 12]]) putFree(m, x, y, 'palm');
  for (const [x, y] of [[5, 16], [13, 18], [27, 15]]) put(m, x, y, 'umb');
  put(m, 22, 20, 'castle'); put(m, 41, 21, 'rock'); put(m, 1, 20, 'rock'); put(m, 9, 21, 'rock');
  put(m, 21, 12, 'sign'); m.signs['21,12'] = 'Costa del Sol · ¡Sol, mar y amigos!';
  m.rentals = [[16, 12]]; put(m, 16, 12, 'rental');
  // playa: kiosco de helados, casetas para cambiarse, rocas para mariscar, lanchas en el muelle
  put(m, 8, 13, 'kioskb'); put(m, 30, 13, 'kioskb'); put(m, 11, 13, 'cabana'); put(m, 25, 13, 'cabana');
  for (const [x, y] of [[37, 22], [38, 21], [39, 22], [40, 21], [42, 22], [43, 21], [2, 22], [3, 21], [4, 22]]) put(m, x, y, 'rockp');
  put(m, 35, 23, 'boat'); put(m, 33, 24, 'boat'); put(m, 35, 25, 'boat');
  for (const [x, y] of [[18, 16], [32, 17], [8, 18]]) put(m, x, y, 'umb');
  for (const x of [4, 13, 29, 41]) putFree(m, x, 11, 'lamp');
  m.exits = { w: { to: 'ba', label: 'Buenos Aires', fuel: 8, hours: 1 } };
  return m;
}

/* ======================= INTERIORES ======================= */
function room(id, name, w, h, o) {
  const m = newMap(id, name, w, h, 'floor', { indoor: 1, music: o.music || 'home', floor: o.floor, wall: o.wall, ex: o.ex, deco: o.deco || '', neon: o.neon, light: o.light || 'warm' });
  m.g[gi(m, o.ex, h - 1)] = 'mat'; m.warps[o.ex + ',' + (h - 1)] = { exit: 1 };
  // pasillo de entrada (3 casillas de ancho, 3 de alto sobre el felpudo): ningún mueble sólido puede bloquearlo
  const hitsHall = (x, y, ww, hh) => x <= o.ex + 1 && x + ww - 1 >= o.ex - 1 && y + hh - 1 >= h - 3;
  for (const it of o.items) { let [k, x, y, ww = 1, hh = 1, e] = it;
    if (!PASS.has(k) && hitsHall(x, y, ww, hh)) { const L = o.ex - 2 - (x + ww - 1), Rr = o.ex + 2 - x; const nx = x + (Math.abs(L) <= Math.abs(Rr) && o.ex - 2 - ww + 1 >= 0 ? L : Rr); x = Math.max(0, Math.min(w - ww, nx)); if (hitsHall(x, y, ww, hh)) continue; } m.furn.push({ k, x, y, w: ww, h: hh, e }); if (!PASS.has(k)) for (let j = y; j < y + hh; j++)for (let i = x; i < x + ww; i++)if (j >= 1 && inB(m, i, j)) m.o[gi(m, i, j)] = 'F'; if (k !== 'pwall' && k !== 'floorzone') m.objs.push({ x, y, w: ww, h: hh, k, e, pass: COUNTER.has(k) }); }
  if (o.zones) m.zones = o.zones; if (o.lamps) m.lampsAt = o.lamps;
  return m;
}
const PASS = new Set(['floorzone', 'rug', 'rinkzone', 'window', 'poster', 'banner', 'clock', 'disco', 'mirror', 'blackboard', 'screen', 'foam', 'depboard', 'skatewall', 'neonsign', 'fridgewall', 'menuboard', 'stage', 'track']);
const COUNTER = new Set(['bsink', 'counter', 'icecase', 'tdesk', 'mixer', 'cafebar', 'register']);
function buildRooms() {
  // Casa de la familia: pieza de los papás, pieza de Vale, pieza de Víctor, dos baños, cocina, comedor y living
  room('home', 'Casa de Vale', 22, 15, { music: 'home', ex: 11, floor: { t: 'wood', a: '#d9a26a' }, wall: '#ffe3d6',
    zones: [{ n: 'Pieza de los papás', x: 0, y: 1, w: 7, h: 5 }, { n: 'Baño', x: 8, y: 1, w: 3, h: 5 }, { n: 'Pieza de Vale', x: 12, y: 1, w: 4, h: 5 }, { n: 'Pieza de Víctor', x: 17, y: 1, w: 5, h: 5 },
      { n: 'Cocina', x: 0, y: 7, w: 6, h: 7 }, { n: 'Comedor', x: 7, y: 7, w: 4, h: 7 }, { n: 'Baño de visitas', x: 19, y: 11, w: 3, h: 3 }, { n: 'Living', x: 11, y: 7, w: 11, h: 7 }],
    lamps: [[3.5, 3.5], [9.5, 3.5], [14, 3.5], [19.5, 3.5], [3, 10.5], [9, 9.5], [15, 10], [20.5, 12.5]],
    items: [
      // pisos de cada ambiente
      ['floorzone', 8, 1, 3, 5, { t: 'tile', a: '#e6f2f6', b: '#cfe4ec' }], ['floorzone', 0, 7, 6, 7, { t: 'tile', a: '#f4ece0', b: '#e2d4c0' }], ['floorzone', 19, 11, 3, 3, { t: 'tile', a: '#e6f2f6', b: '#cfe4ec' }],
      ['floorzone', 12, 1, 4, 5, { t: 'wood', a: '#e8b8a0' }], ['floorzone', 17, 1, 5, 5, { t: 'wood', a: '#b8c4d8' }],
      // tabiques (con puertas)
      ['pwall', 7, 1, 1, 5], ['pwall', 11, 1, 1, 5], ['pwall', 16, 1, 1, 5],
      ['pwall', 0, 6, 3, 1], ['pwall', 4, 6, 5, 1], ['pwall', 10, 6, 4, 1], ['pwall', 15, 6, 4, 1], ['pwall', 20, 6, 2, 1],
      ['pwall', 6, 7, 1, 3], ['pwall', 18, 10, 1, 2], ['pwall', 18, 13, 1, 1], ['pwall', 19, 10, 3, 1],
      // pieza de los papás
      ['bed', 2, 1, 2, 2, { c: '#c8a0e0', owner: 'papas' }], ['nightstand', 1, 1], ['nightstand', 4, 1], ['closet', 6, 1, 1, 1, { owner: 'papas', c: '#d8c0a8' }], ['window', 0, 0, 1, 1], ['rug', 1, 3, 4, 2, { c: '#a088c8' }], ['plant', 0, 5], ['mirror', 5, 0, 1, 1],
      // baño
      ['bathtub', 8, 1, 2, 1], ['toilet', 10, 3], ['bsink', 8, 4],
      // pieza de Vale
      ['bed', 12, 1, 1, 2, { c: '#ff8fc0', owner: 'vale' }], ['closet', 15, 1, 1, 1, { owner: 'vale', c: '#ffd8ec' }], ['mirror', 13, 0, 1, 1], ['skatewall', 14, 0, 1, 1], ['desk', 14, 4, 2, 1], ['rug', 12, 3, 2, 2, { c: '#ff9ac8' }],
      // pieza de Víctor
      ['bed', 17, 1, 1, 2, { c: '#5890d8', owner: 'victor' }], ['closet', 21, 1, 1, 1, { owner: 'victor', c: '#c8d8f0' }], ['tv', 19, 1, 2, 1], ['poster', 18, 0, 1, 1], ['desk', 19, 4, 2, 1], ['rug', 17, 3, 3, 2, { c: '#5a7ac0' }],
      // cocina
      ['fridge', 0, 7], ['stove', 1, 7], ['kcounter', 2, 7, 3, 1], ['sink', 5, 7], ['kcounter', 1, 10, 3, 1], ['plant', 0, 13], ['clock', 3, 0, 1, 1],
      // comedor
      ['table', 8, 8, 2, 2], ['chair', 7, 8], ['chair', 7, 9], ['chair', 10, 8], ['chair', 10, 9], ['plant', 7, 13],
      // living
      ['tv', 14, 7, 3, 1], ['sofa', 13, 10, 4, 1, { c: '#8878c8' }], ['sofa', 18, 8, 1, 1, { c: '#e0a060' }], ['rug', 13, 8, 4, 2, { c: '#e078a0' }], ['bookshelf', 21, 7], ['plant', 17, 13],
      // baño de visitas
      ['toilet', 21, 13], ['bsink', 19, 13],
    ] });
  room('homeL', 'Departamento de Luna', 14, 10, { music: 'home', ex: 7, floor: { t: 'wood', a: '#c7a07a' }, wall: '#e6f0ff', items: [['bed', 1, 1, 1, 2, { c: '#58b0e0', owner: 'luna' }], ['window', 3, 0, 3, 1], ['skatewall', 7, 0, 2, 1], ['sofa', 6, 3, 3, 1, { c: '#ffb0cf' }], ['tv', 6, 1, 2, 1], ['fridge', 11, 1], ['stove', 12, 1], ['table', 10, 5, 2, 1], ['chair', 9, 5], ['chair', 12, 5], ['rug', 5, 5, 4, 2, { c: '#7fd3f5' }], ['plant', 13, 8], ['bookshelf', 0, 6], ['desk', 1, 4, 2, 1]] });
  room('homeM', 'Casa de Matteo', 14, 10, { music: 'home', ex: 7, floor: { t: 'tile', a: '#e8e2d6' }, wall: '#e5f6ee', items: [['bed', 1, 1, 1, 2, { c: '#48a090', owner: 'matteo' }], ['window', 4, 0, 2, 1], ['mirror', 2, 0, 1, 1], ['trophy', 7, 1, 2, 1], ['sofa', 6, 4, 3, 1, { c: '#4b8bd0' }], ['tv', 6, 2, 2, 1], ['fridge', 11, 1], ['stove', 12, 1], ['table', 10, 5, 2, 1], ['chair', 9, 5], ['chair', 12, 5], ['plant', 13, 8], ['plant', 0, 8], ['desk', 1, 4, 2, 1]] });
  // departamentos de Nina y Simón (en el Edificio Luna)
  room('homeN', 'Departamento de Nina', 12, 9, { music: 'home', ex: 6, floor: { t: 'wood', a: '#e0c090' }, wall: '#f4ecff', zones: [{ n: 'Pieza de Nina', x: 0, y: 1, w: 4, h: 7 }, { n: 'Living', x: 5, y: 1, w: 7, h: 7 }], items: [['pwall', 4, 1, 1, 3], ['pwall', 4, 5, 1, 2], ['bed', 1, 1, 1, 2, { c: '#6890d8', owner: 'nina' }], ['closet', 3, 1, 1, 1, { owner: 'nina', c: '#d8e4ff' }], ['bookshelf', 0, 4], ['bookshelf', 0, 5], ['desk', 1, 6, 2, 1], ['window', 1, 0, 2, 1], ['sofa', 7, 4, 3, 1, { c: '#7fb0e0' }], ['tv', 7, 1, 3, 1], ['table', 10, 6, 1, 1], ['chair', 11, 6], ['plant', 11, 1], ['kcounter', 9, 2, 2, 1], ['rug', 6, 2, 4, 2, { c: '#a0c0f0' }]] });
  room('homeS', 'Departamento de Simón', 12, 9, { music: 'home', ex: 6, floor: { t: 'wood', a: '#b88a5a' }, wall: '#fff0dc', zones: [{ n: 'Pieza de Simón', x: 0, y: 1, w: 4, h: 7 }, { n: 'Living', x: 5, y: 1, w: 7, h: 7 }], items: [['pwall', 4, 1, 1, 3], ['pwall', 4, 5, 1, 2], ['bed', 1, 1, 1, 2, { c: '#e8a048', owner: 'simon' }], ['closet', 3, 1, 1, 1, { owner: 'simon', c: '#f0dcc0' }], ['guitar', 0, 4], ['amp', 0, 5], ['desk', 1, 6, 2, 1], ['poster', 1, 0, 2, 1, { c: '#ff9a5c' }], ['sofa', 7, 4, 3, 1, { c: '#d86a4a' }], ['tv', 7, 1, 3, 1], ['table', 10, 6, 1, 1], ['chair', 11, 6], ['plant', 11, 1], ['kcounter', 9, 2, 2, 1], ['rug', 6, 2, 4, 2, { c: '#e8b070' }]] });
  room('rink', 'Jam & Roller', 22, 13, { music: 'rink', ex: 10, floor: { t: 'rink', a: '#e8b878', b: '#d0a060' }, wall: '#7a58b0', neon: 1, light: 'neon', items: [['rinkzone', 1, 3, 13, 7], ['stage', 4, 1, 5, 1], ['speaker', 2, 1], ['speaker', 10, 1], ['disco', 6, 0, 2, 1], ['banner', 1, 0, 4, 1], ['neonsign', 9, 0, 3, 1], ['bench', 1, 11, 3, 1], ['bench', 10, 11, 3, 1], ['plant', 0, 1], ['cafebar', 15, 3, 6, 1], ['menuboard', 16, 0, 4, 1], ['tableR', 16, 6], ['tableR', 19, 6], ['tableR', 16, 9], ['tableR', 19, 9], ['chair', 15, 6], ['chair', 18, 6], ['chair', 15, 9], ['chair', 18, 9], ['plant', 21, 11], ['coffee', 20, 1]] });
  room('ice', 'Heladería', 12, 9, { ex: 6, music: 'town', floor: { t: 'check', a: '#f8f0f4', b: '#f4b8cc' }, wall: '#bfe8d8', items: [['icecase', 1, 3, 7, 1], ['poster', 2, 0, 4, 1, { c: '#f888b0' }], ['window', 9, 0, 2, 1], ['tableR', 2, 6], ['tableR', 5, 6], ['tableR', 9, 5], ['chair', 1, 6], ['chair', 4, 6], ['chair', 8, 5], ['plant', 11, 1], ['plant', 0, 7]] });
  room('cinema', 'Cine', 14, 10, { ex: 7, music: 'mall', floor: { t: 'carpet', a: '#a83850', b: '#c04868' }, wall: '#403050', light: 'dim', items: [['screen', 3, 0, 8, 1], ['seats', 1, 4, 5, 1], ['seats', 8, 4, 5, 1], ['seats', 1, 6, 5, 1], ['seats', 8, 6, 5, 1], ['counter', 10, 8, 3, 1], ['popcorn', 13, 8], ['plant', 0, 8]] });
  room('shop', 'Moda & Patines', 12, 9, { ex: 6, music: 'mall', floor: { t: 'tile', a: '#f8ecd8', b: '#e8d4b8' }, wall: '#f8d0e0', items: [['counter', 8, 3, 3, 1], ['rack', 1, 3, 3, 1], ['rack', 1, 5, 3, 1], ['mannequin', 5, 3], ['mannequin', 5, 5], ['skatewall', 1, 0, 4, 1], ['mirror', 6, 0, 1, 1], ['window', 9, 0, 2, 1], ['plant', 11, 6]] });
  room('hair', 'Peluquería', 10, 8, { ex: 5, music: 'mall', floor: { t: 'check', a: '#f8f8f8', b: '#383848' }, wall: '#f8c8dc', items: [['mirror', 2, 0, 1, 1], ['mirror', 5, 0, 1, 1], ['salon', 2, 1], ['salon', 5, 1], ['sink', 8, 1], ['counter', 7, 4, 2, 1], ['plant', 0, 6]] });
  room('music', 'Estudio musical', 12, 9, { ex: 6, music: 'home', floor: { t: 'wood', a: '#8a6448', b: '#6e4c34' }, wall: '#5c4c90', light: 'dim', items: [['foam', 0, 0, 5, 1], ['piano', 1, 2, 2, 1], ['drums', 4, 2, 2, 1], ['amp', 7, 2], ['guitar', 8, 2], ['mic', 6, 4], ['mixer', 8, 5, 3, 1], ['sofa', 1, 6, 3, 1, { c: '#c85868' }], ['poster', 10, 0, 2, 1, { c: '#f8d040' }], ['plant', 11, 7]] });
  room('school', 'Colegio', 14, 10, { ex: 7, music: 'home', floor: { t: 'wood', a: '#e0b880' }, wall: '#f0e8c0', items: [['blackboard', 4, 0, 6, 1], ['tdesk', 6, 2, 2, 1], ['sdesk', 2, 5], ['sdesk', 4, 5], ['sdesk', 9, 5], ['sdesk', 11, 5], ['sdesk', 2, 7], ['sdesk', 4, 7], ['sdesk', 9, 7], ['sdesk', 11, 7], ['bookshelf', 0, 2], ['bookshelf', 13, 2], ['clock', 11, 0], ['window', 1, 0, 2, 1]] });
  room('market', 'Supermercado', 12, 9, { ex: 6, music: 'mall', floor: { t: 'tile', a: '#f0f8f0', b: '#c8e0c8' }, wall: '#e8f0d0', items: [['shelf', 1, 3, 3, 1], ['shelf', 1, 5, 3, 1], ['fridgewall', 4, 0, 3, 1], ['fruit', 5, 5, 2, 1], ['counter', 8, 3, 3, 1], ['window', 9, 0, 2, 1], ['plant', 11, 6]] });
  room('pets', 'Centro de mascotas', 12, 9, { ex: 6, music: 'home', floor: { t: 'tile', a: '#e0f4f0', b: '#b8dcd4' }, wall: '#d8f0c8', items: [['cage', 1, 1], ['cage', 2, 1], ['cage', 3, 1], ['cage', 4, 1], ['counter', 7, 3, 3, 1], ['foodshelf', 11, 1], ['poster', 5, 0, 2, 1, { c: '#68b088' }], ['plant', 11, 7]] });
  room('arcade', 'Arcade', 12, 9, { ex: 6, music: 'rink', floor: { t: 'carpet', a: '#2c2458', b: '#ff60c0' }, wall: '#201838', neon: 1, light: 'neon', items: [['cabinet', 0, 1, 1, 1, { n: 0 }], ['cabinet', 1, 1, 1, 1, { n: 1 }], ['cabinet', 2, 1, 1, 1, { n: 2 }], ['cabinet', 3, 1, 1, 1, { n: 3 }], ['cabinet', 5, 1, 1, 1, { n: 4 }], ['cabinet', 6, 1, 1, 1, { n: 5 }], ['cabinet', 0, 3, 1, 1, { n: 1 }], ['cabinet', 0, 5, 1, 1, { n: 0 }], ['claw', 10, 1], ['counter', 8, 5, 3, 1], ['poster', 8, 0, 2, 1, { c: '#60f0ff' }]] });
  room('bus', 'Terminal', 14, 9, { ex: 7, music: 'town', floor: { t: 'tile', a: '#e0e4ec', b: '#c0c8d4' }, wall: '#c8e0ec', items: [['counter', 1, 3, 4, 1], ['depboard', 6, 0, 4, 1], ['bench', 7, 5, 4, 1], ['bench', 7, 7, 4, 1], ['window', 11, 0, 2, 1], ['plant', 13, 1], ['plant', 0, 7]] });
  room('bus2', 'Terminal Costa', 14, 9, { ex: 7, music: 'beach', floor: { t: 'tile', a: '#f0ecd8', b: '#d8d0b0' }, wall: '#bfe4f0', items: [['counter', 1, 3, 4, 1], ['depboard', 6, 0, 4, 1], ['bench', 7, 5, 4, 1], ['bench', 7, 7, 4, 1], ['window', 11, 0, 2, 1], ['plant', 13, 1], ['plant', 0, 7]] });
  room('cafe', 'Café Playa', 12, 9, { ex: 6, music: 'beach', floor: { t: 'wood', a: '#e8c898' }, wall: '#a8e0f0', items: [['counter', 2, 3, 5, 1], ['tableR', 2, 6], ['tableR', 6, 6], ['tableR', 9, 5], ['surfboard', 8, 0, 1, 1, { c: '#f070a8' }], ['surfboard', 9, 0, 1, 1, { c: '#60d080' }], ['window', 4, 0, 2, 1], ['plant', 11, 1]] });
  room('surf', 'Surf Shop', 10, 8, { ex: 5, music: 'beach', floor: { t: 'wood', a: '#d8b080' }, wall: '#fff0c0', items: [['counter', 6, 3, 3, 1], ['boards', 1, 3, 3, 1], ['surfboard', 1, 0, 1, 1, { c: '#60c0f0' }], ['surfboard', 3, 0, 1, 1, { c: '#f8d040' }], ['window', 6, 0, 2, 1], ['plant', 0, 6]] });
  room('arena', 'Arena del Sol', 22, 13, { ex: 11, music: 'rink', floor: { t: 'rink', a: '#9fd7f5', b: '#7fc3ea' }, wall: '#ff8fc0', neon: 1, light: 'neon', items: [['rinkzone', 3, 3, 16, 7], ['stage', 8, 1, 6, 1], ['speaker', 6, 1], ['speaker', 15, 1], ['banner', 1, 0, 5, 1], ['neonsign', 16, 0, 4, 1], ['seats', 1, 11, 7, 1], ['seats', 14, 11, 7, 1], ['tdesk', 1, 4, 2, 1]] });
  room('mall', 'Centro Comercial', 30, 14, { ex: 15, music: 'mall', floor: { t: 'tile', a: '#f4f6fb', b: '#dfe6f2' }, wall: '#d9ecff', light: 'bright', items: [
    ['shopfront', 1, 0, 6, 2, { n: 'LIBRERÍA', c: '#58b0e0' }], ['shopfront', 8, 0, 6, 2, { n: 'TECNO', c: '#7a4fd0' }], ['shopfront', 16, 0, 6, 2, { n: 'JOYAS', c: '#ffc93c' }], ['shopfront', 23, 0, 6, 2, { n: 'TELAS', c: '#ff5fa8' }],
    ['counter', 2, 3, 3, 1], ['counter', 9, 3, 3, 1], ['counter', 17, 3, 3, 1], ['counter', 24, 3, 3, 1],
    ['fountainI', 13, 6, 4, 2], ['plant', 0, 6], ['plant', 29, 6], ['bench', 9, 7, 3, 1], ['bench', 18, 7, 3, 1],
    ['foodcourt', 2, 10, 5, 1], ['foodcourt', 23, 10, 5, 1], ['tableR', 3, 12], ['tableR', 6, 12], ['tableR', 23, 12], ['tableR', 26, 12], ['escalator', 20, 5, 2, 2], ['racks2', 25, 6, 3, 1]] });
  room('correo', 'Correo Express', 12, 9, { ex: 6, music: 'town', floor: { t: 'tile', a: '#fff8e6', b: '#f0dfb5' }, wall: '#ffe9a8', items: [['counter', 2, 3, 6, 1], ['parcels', 9, 1, 2, 2], ['parcels', 1, 1, 2, 1], ['poster', 4, 0, 3, 1, { c: '#f0b429' }], ['plant', 11, 7], ['bench', 8, 7, 3, 1]] });
  room('gasshop', 'Minimarket Bencinera Sol', 10, 8, { ex: 5, music: 'mall', floor: { t: 'tile', a: '#f6f2ea', b: '#e2d8c4' }, wall: '#ffe2cf', items: [['counter', 1, 3, 3, 1], ['shelf', 6, 2, 3, 1], ['shelf', 6, 4, 3, 1], ['fridgewall', 1, 0, 3, 1], ['window', 6, 0, 2, 1], ['plant', 9, 6]] });
  room('bikeshop', 'Bicicletería', 10, 8, { ex: 5, music: 'park', floor: { t: 'wood', a: '#cfe9da' }, wall: '#dfffee', items: [['counter', 6, 3, 3, 1], ['bikerack', 1, 2, 4, 1], ['bikerack', 1, 4, 4, 1], ['toolwall', 6, 0, 3, 1], ['plant', 0, 6]] });
}
function linkDoors() { for (const m of Object.values(MAPS)) for (const b of m.bld) { const r = MAPS[b.to]; if (r) r.out = { map: m.id, x: b.x + b.door + .5, y: b.y + b.h + .5, b }; }
  for (const id of ['homeN', 'homeS']) if (MAPS[id] && MAPS.homeL) MAPS[id].out = MAPS.homeL.out; }
export const SOLID_OBJ = new Set(['kioskb', 'cabana', 'rockp', 'tree', 'palm', 'bush', 'fence', 'lamp', 'bench', 'sign', 'board', 'fbed', 'flowerbed', 'rock', 'umb', 'castle', 'mail', 'hydr', 'stop', 'B', 'X', 'F', 'fountain', 'busv', 'plot', 'pump', 'rental', 'statue', 'ringtoss', 'kiosk', 'tickets', 'tickets2', 'trash', 'ferris', 'coaster', 'carousel']);
function computeSolid(m) { m.sol = new Uint8Array(m.w * m.h); for (let y = 0; y < m.h; y++)for (let x = 0; x < m.w; x++) { const i = gi(m, x, y); let s = SOLID_OBJ.has(m.o[i]) ? 1 : 0; if (m.g[i] === 'water') s = s || 2; /* agua: nadar con traje de baño o andar en lancha */ if (m.indoor && y < 1) s = 1; m.sol[i] = s; } for (const k in m.warps) if (m.warps[k].door) { const [x, y] = k.split(',').map(Number); m.sol[gi(m, x, y)] = 1; } }
export function buildAll() { buildBA(); buildCDS(); buildRooms(); linkDoors(); for (const m of Object.values(MAPS)) computeSolid(m); }
// Casillas por las que puede andar un auto
export const CAR_OK = new Set(['road', 'cross', 'bikex', 'parking', 'gas']);
