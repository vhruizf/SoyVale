// Música y efectos generados en el momento (sin archivos de audio). Timbres suaves y brillantes.
import { S, nightLevel } from './state.js';
let AC = null, MG = null, NB = null, REV = null;
export function audioInit() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    MG = AC.createGain(); MG.gain.value = S.sound === false ? 0 : .3;
    // reverberación corta para que suene menos "8 bits"
    REV = AC.createConvolver(); const len = AC.sampleRate * 1.2, b = AC.createBuffer(2, len, AC.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
    REV.buffer = b; const rg = AC.createGain(); rg.gain.value = .22; MG.connect(AC.destination); MG.connect(REV); REV.connect(rg); rg.connect(AC.destination);
    mus.next = AC.currentTime + .1;
  } catch (e) { AC = null; }
}
export function setVolume(on) { if (MG) MG.gain.value = on ? .3 : 0; }
export function suspendAudio() { if (AC && AC.state === 'running') AC.suspend(); }
function tone(f, d, type = 'triangle', v = .08, t, slide) {
  if (!AC) return; t = t ?? AC.currentTime; const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f * slide), t + d);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .012); g.gain.exponentialRampToValueAtTime(.0008, t + d);
  o.connect(g); g.connect(MG); o.start(t); o.stop(t + d + .03);
}
function bell(f, d, v, t) { tone(f, d, 'sine', v, t); tone(f * 2.01, d * .6, 'sine', v * .35, t); tone(f * 3, d * .3, 'sine', v * .12, t); }
function noise(d, v, t, hp = 6000) {
  if (!AC) return; if (!NB) { NB = AC.createBuffer(1, AC.sampleRate * .5, AC.sampleRate); const a = NB.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; }
  const s = AC.createBufferSource(); s.buffer = NB; const f = AC.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp; const g = AC.createGain();
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + d); s.connect(f); f.connect(g); g.connect(MG); s.start(t); s.stop(t + d + .03);
}
const now = () => AC.currentTime;
const SFX = {
  blip: () => tone(900, .04, 'sine', .03), sel: () => bell(1320, .12, .05), bump: () => tone(140, .1, 'sine', .08, undefined, .6),
  door: () => { bell(523, .2, .06); bell(784, .25, .06, now() + .09); }, coin: () => { bell(988, .1, .07); bell(1319, .3, .07, now() + .07); },
  get: () => [523, 659, 784, 1047].forEach((f, i) => bell(f, .25, .06, now() + i * .08)), heart: () => { bell(784, .2, .1); bell(1047, .4, .1, now() + .1); },
  perfect: () => bell(1568, .15, .06), good: () => bell(1175, .12, .05), miss: () => tone(160, .15, 'sawtooth', .03, undefined, .7),
  quest: () => [659, 784, 988, 1319].forEach((f, i) => bell(f, .4, .06, now() + i * .12)), skate: () => tone(520, .1, 'triangle', .07, undefined, 1.8),
  pad: f => bell(f, .5, .12), honk: () => { tone(415, .22, 'square', .03); tone(523, .22, 'square', .025); }, bell2: () => { bell(1760, .3, .05); bell(1760, .3, .05, now() + .18); },
  engine: () => tone(70, .3, 'sawtooth', .02, undefined, 1.4), pump: () => tone(300, .08, 'square', .015), splash: () => noise(.3, .06, now(), 900),
  cash: () => { bell(1500, .12, .05); bell(2000, .25, .05, now() + .06); noise(.05, .03, now(), 4000); }, whoosh: () => noise(.25, .05, now(), 2500),
};
export function sfx(n, a) { if (!AC || S.sound === false) return; try { SFX[n] && SFX[n](a); } catch (e) { } }
const NOTE = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
function nf(n) { const m = n.match(/^([A-G]#?)(\d)$/); return 440 * Math.pow(2, (NOTE[m[1]] + 12 * (+m[2] + 1) - 69) / 12); }
function seq(s) { const t = s.replace(/\|/g, ' ').trim().split(/\s+/), out = []; for (let i = 0; i < t.length; i++) { if (t[i] === '-' || t[i] === '.') { out.push(null); continue; } let d = 1; while (t[i + d] === '-') d++; out.push({ f: nf(t[i]), d }); } return out; }
function track(bpm, lead, bass, drum, lw = 'bell', lv = .05, bv = .07) { const L = seq(lead), B = seq(bass); return { bpm, lead: L, bass: B, drum, lw, lv, bv, len: Math.max(L.length, B.length) }; }
export const TRACKS = {
  town: track(112, 'E5 - G5 - A5 G5 E5 - | D5 - E5 - C5 - - - | E5 - G5 - A5 - C6 - | B5 A5 G5 - - - . . | A5 - G5 - E5 - D5 - | C5 - D5 - E5 - G5 - | A5 G5 E5 C5 D5 - E5 - | C5 - - - . . . .', 'C3 . G3 . C3 . G3 . | G2 . D3 . G2 . D3 . | A2 . E3 . A2 . E3 . | E2 . B2 . E2 . B2 . | F2 . C3 . F2 . C3 . | C3 . G3 . C3 . G3 . | F2 . C3 . G2 . D3 . | C3 . G2 . C3 . . .', 'k.h.s.h.'),
  home: track(84, 'G4 - C5 - E5 - D5 C5 | D5 - - - G4 - - - | A4 - C5 - F5 - E5 D5 | E5 - - - . . . . | F5 - E5 - D5 - C5 - | D5 - E5 - G4 - - - | A4 - B4 - C5 - D5 - | C5 - - - . . . .', 'C3 - - - G2 - - - | G2 - - - B2 - - - | F2 - - - A2 - - - | C3 - - - G2 - - - | F2 - - - C3 - - - | G2 - - - E2 - - - | F2 - - - G2 - - - | C3 - - - . . . .', '........', 'bell', .07, .06),
  beach: track(100, 'A4 - C5 - F5 - E5 D5 | C5 - A4 - G4 - - - | A4 - C5 - F5 - G5 A5 | G5 - E5 - F5 - - - | D5 - F5 - A5 - G5 F5 | E5 - C5 - D5 - E5 - | F5 - E5 D5 C5 - A4 - | F4 - - - . . . .', 'F2 . C3 . F2 . C3 . | C3 . G2 . C3 . G2 . | F2 . C3 . F2 . A2 . | C3 . G2 . F2 . C3 . | A#2 . F3 . A#2 . F3 . | C3 . G2 . C3 . G2 . | F2 . C3 . C3 . E3 . | F2 . C3 . F2 . . .', 'k...s.h.', 'bell', .07, .07),
  rink: track(128, 'C5 C5 . G4 . C5 . E5 | D5 - C5 - A4 - G4 - | C5 C5 . G4 . C5 . E5 | G5 - E5 - D5 - - - | F5 F5 . E5 . D5 . C5 | D5 - E5 - G5 - E5 - | A5 - G5 - E5 - D5 - | C5 - - - G4 - - -', 'C3 C3 . C3 G2 . C3 . | F2 F2 . F2 C3 . F2 . | C3 C3 . C3 G2 . C3 . | G2 G2 . G2 D3 . G2 . | F2 F2 . F2 C3 . F2 . | G2 G2 . G2 D3 . G2 . | A2 A2 . A2 E3 . A2 . | C3 . G2 . C3 . . .', 'k.h.s.h.k.k.s.hh', 'triangle'),
  park: track(120, 'G5 - E5 - C5 - E5 - | F5 - D5 - B4 - D5 - | E5 - C5 - A4 - C5 - | D5 - G4 - - - . . | G5 - A5 - G5 - E5 - | F5 - G5 - F5 - D5 - | E5 - F5 - E5 - D5 - | C5 - - - . . . .', 'C3 . E3 . G3 . E3 . | G2 . B2 . D3 . B2 . | A2 . C3 . E3 . C3 . | G2 . B2 . D3 . . . | C3 . E3 . G3 . E3 . | D3 . F3 . A3 . F3 . | G2 . B2 . D3 . B2 . | C3 . G2 . C3 . . .', 'k.hhs.h.'),
  mall: track(96, 'E5 - - D5 C5 - D5 - | E5 - G5 - - - . . | A5 - - G5 E5 - D5 - | E5 - - - . . . . | C5 - - D5 E5 - G5 - | A5 - G5 - E5 - D5 - | C5 - D5 - E5 - D5 - | C5 - - - . . . .', 'A2 . . . E3 . . . | C3 . . . G2 . . . | F2 . . . C3 . . . | E2 . . . B2 . . . | A2 . . . E3 . . . | F2 . . . C3 . . . | G2 . . . D3 . . . | C3 . . . . . . .', 'k..hs..h', 'bell', .05, .06),
};
const mus = { name: null, tr: null, step: 0, next: 0 };
export let musicDim = () => 1;
export const setMusicDim = f => { musicDim = f; };
setInterval(() => {
  if (!AC || !mus.tr || AC.state !== 'running') return; const tr = mus.tr, sd = 60 / tr.bpm / 2;
  if (mus.next < AC.currentTime - .05) mus.next = AC.currentTime + .05;
  while (mus.next < AC.currentTime + 1.5) { // 1,5 s de anticipación: la música no se corta aunque un cuadro tarde
    const i = mus.step % tr.len, L = tr.lead[i], B = tr.bass[i]; const nv = musicDim();
    if (L) { if (tr.lw === 'bell') bell(L.f, L.d * sd * 1.4, tr.lv * nv, mus.next); else tone(L.f, L.d * sd * .92, tr.lw, tr.lv * nv, mus.next); }
    if (B) tone(B.f, B.d * sd * .9, 'triangle', tr.bv * nv, mus.next);
    const dch = tr.drum[i % tr.drum.length];
    if (dch === 'k') tone(110, .14, 'sine', .14 * nv, mus.next, .35); else if (dch === 's') noise(.12, .045 * nv, mus.next, 1500); else if (dch === 'h') noise(.03, .018 * nv, mus.next, 8000);
    mus.next += sd; mus.step++;
  }
}, 50);
export function playMusic(n, at) { if (mus.name === n && at === undefined) return; mus.name = n; mus.tr = n ? TRACKS[n] : null; mus.step = 0; if (AC) mus.next = at ?? AC.currentTime + .1; }
export const audioTime = () => AC ? AC.currentTime : 0;
export const hasAudio = () => !!AC;
