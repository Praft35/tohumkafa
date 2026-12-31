// Bütün sesler kodla üretilir, dış dosya yok.
let ac, master, sfx, mus, verb, noiseBuf;
const PENTA = [0, 3, 5, 7, 10];
const hz = (semi) => 220 * 2 ** (semi / 12); // La minör
export const mix = { volume: 0.7, bloom: 0, heat: 0, playing: false };

export function initAudio() {
  if (ac) { ac.resume(); return; }
  try { ac = new AudioContext(); } catch { return; }
  master = ac.createGain(); master.gain.value = mix.volume;
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5;
  master.connect(comp).connect(ac.destination);
  sfx = ac.createGain(); sfx.connect(master);
  mus = ac.createGain(); mus.gain.value = 0.5; mus.connect(master);
  noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const ir = ac.createBuffer(2, ac.sampleRate * 1.8, ac.sampleRate);
  for (let c = 0; c < 2; c++) { const x = ir.getChannelData(c); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / x.length) ** 3; }
  verb = ac.createConvolver(); verb.buffer = ir;
  const vg = ac.createGain(); vg.gain.value = 0.35; verb.connect(vg).connect(master);
  nextT = ac.currentTime + 0.1;
  setInterval(schedule, 60);
}
// Telefon arka plana düşünce ses durur, dokununca döner
export const sleep = (on) => { if (!ac) return; if (on) ac.suspend(); else if (ac.state !== 'running') ac.resume(); };
export const setVolume = (v) => { mix.volume = v; if (master) master.gain.value = v; };

function tone(f0, f1, dur, { type = 'sine', g = 0.3, at = 0, wet = 0, out = sfx, atk = 0.002, lp } = {}) {
  if (!ac) return;
  const t = ac.currentTime + at, o = ac.createOscillator(), a = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  a.gain.setValueAtTime(0.0001, t); a.gain.linearRampToValueAtTime(g, t + atk); a.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let n = o;
  if (lp) { const f = ac.createBiquadFilter(); f.frequency.value = lp; o.connect(f); n = f; }
  n.connect(a).connect(out);
  if (wet) { const w = ac.createGain(); w.gain.value = wet; a.connect(w).connect(verb); }
  o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, { f = 1000, f1, q = 0.8, g = 0.3, type = 'lowpass', at = 0, wet = 0, out = sfx } = {}) {
  if (!ac) return;
  const t = ac.currentTime + at, s = ac.createBufferSource(), b = ac.createBiquadFilter(), a = ac.createGain();
  s.buffer = noiseBuf; b.type = type; b.Q.value = q;
  b.frequency.setValueAtTime(f, t); if (f1) b.frequency.exponentialRampToValueAtTime(f1, t + dur);
  a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(b).connect(a).connect(out);
  if (wet) { const w = ac.createGain(); w.gain.value = wet; a.connect(w).connect(verb); }
  s.start(t, Math.random() * 0.5, dur + 0.02);
}

const TUNE = [0, 3, 5, 7, 10, 7, 12, 10, 7, 5, 7, 3, 5, 0, -2, 3, 7, 5, 10, 12, 15, 12, 10, 7];
const seen = {}; const gate = (k, s) => { if (!ac || ac.currentTime - (seen[k] ?? -9) < s) return false; seen[k] = ac.currentTime; return true; };
export const S = {
  shot() { const p = 0.94 + Math.random() * 0.12; tone(190 * p, 42, 0.16, { g: 0.75 }); tone(900 * p, 140, 0.05, { type: 'square', g: 0.16 }); noise(0.13, { f: 5200, f1: 500, g: 0.55, wet: 0.3 }); noise(0.018, { f: 6500, type: 'highpass', g: 0.4 }); },
  shotgun() { tone(130, 30, 0.32, { g: 1 }); noise(0.3, { f: 3600, f1: 180, g: 0.95, wet: 0.6 }); noise(0.03, { f: 5000, type: 'highpass', g: 0.5 }); noise(0.05, { f: 1900, type: 'bandpass', q: 4, g: 0.35, at: 0.42 }); noise(0.05, { f: 2600, type: 'bandpass', q: 4, g: 0.35, at: 0.53 }); },
  body() { if (!gate('body', 0.035)) return; tone(170, 70, 0.09, { type: 'triangle', g: 0.4 }); noise(0.05, { f: 1500, g: 0.25 }); },
  // Seri büyüdükçe tizleşmez, aynı rahat aralıkta gezen bir melodi çalar
  head(combo) {
    if (!gate('pop', 0.04)) return;
    noise(0.07, { f: 2200, f1: 400, g: 0.55 }); tone(380, 80, 0.1, { type: 'square', g: 0.16, lp: 1500 }); tone(150, 55, 0.12, { g: 0.45 });
    if (!gate('head', 0.09)) return; const n = TUNE[combo % TUNE.length];
    tone(hz(n), hz(n), 0.42, { type: 'triangle', g: 0.32, wet: 0.5, lp: 1800 }); tone(hz(n + 12), hz(n + 12), 0.2, { g: 0.07, wet: 0.4 });
  },
  ting() { if (!gate('ting', 0.06)) return; [620, 930, 1390].forEach((f, i) => tone(f, f * 0.99, 0.26 - i * 0.06, { type: 'triangle', g: 0.17, wet: 0.3 })); noise(0.03, { f: 3000, type: 'bandpass', g: 0.3 }); },
  bloom() { if (!gate('bloom', 0.08)) return; tone(90, 45, 0.25, { g: 0.45 }); [0, 7, 12].forEach((s, i) => tone(hz(s), hz(s), 0.4, { g: 0.09, at: 0.03 * i, wet: 0.8, type: 'triangle' })); noise(0.35, { f: 600, f1: 5000, type: 'bandpass', g: 0.14 }); },
  air() { [0, 7, 12, 15, 19].forEach((s, i) => tone(hz(s), hz(s), 0.3, { g: 0.18, at: i * 0.045, wet: 0.7, type: 'triangle' })); },
  stomp() { tone(120, 520, 0.16, { type: 'square', g: 0.16, lp: 1800 }); tone(150, 50, 0.14, { g: 0.6 }); },
  jump() { tone(210, 470, 0.13, { type: 'triangle', g: 0.17 }); },
  splash() { if (!gate('splash', 0.24)) return; noise(0.16, { f: 1500, f1: 500, type: 'bandpass', q: 0.9, g: 0.16, wet: 0.2 }); },
  land() { tone(100, 45, 0.1, { g: 0.32 }); noise(0.07, { f: 700, g: 0.13 }); },
  dash() { noise(0.24, { f: 500, f1: 3800, type: 'bandpass', q: 1.5, g: 0.4 }); },
  hurt() { tone(240, 60, 0.35, { type: 'sawtooth', g: 0.38, lp: 900 }); noise(0.2, { f: 800, g: 0.45 }); },
  heal() { tone(hz(12), hz(19), 0.25, { g: 0.2, wet: 0.5 }); },
  gem(i = 0) { if (!gate('gem', 0.05)) return; const n = PENTA[i % 5] + 12; tone(hz(n), hz(n), 0.08, { g: 0.045 }); },
  reload() { noise(0.04, { f: 2200, type: 'bandpass', q: 5, g: 0.35 }); noise(0.05, { f: 1300, type: 'bandpass', q: 5, g: 0.45, at: 0.3 }); },
  loaded() { noise(0.04, { f: 3000, type: 'bandpass', q: 4, g: 0.5 }); tone(600, 900, 0.05, { type: 'square', g: 0.06 }); },
  empty() { noise(0.02, { f: 3500, type: 'highpass', g: 0.2 }); },
  spit() { tone(500, 180, 0.2, { type: 'sawtooth', g: 0.08, lp: 1500, wet: 0.3 }); },
  zap() { if (!gate('zap', 0.07)) return; noise(0.12, { f: 4500, type: 'bandpass', q: 2, g: 0.22 }); tone(1400, 300, 0.1, { type: 'sawtooth', g: 0.08 }); },
  level() { [0, 3, 7, 12, 15, 19].forEach((s, i) => tone(hz(s + 12), hz(s + 12), 0.45, { type: 'triangle', g: 0.2, at: i * 0.055, wet: 0.7 })); },
  card() { tone(hz(24), hz(24), 0.05, { type: 'triangle', g: 0.12 }); },
  ready() { [0, 7, 12].forEach((s, i) => tone(hz(s + 12), hz(s + 12), 0.6, { type: 'triangle', g: 0.18, at: i * 0.12, wet: 0.8 })); },
  nova() { tone(160, 22, 1.8, { g: 1 }); noise(1.8, { f: 200, f1: 6000, g: 0.6, wet: 0.9 }); [0, 3, 7, 10, 12, 15, 19, 24, 27, 31].forEach((s, i) => tone(hz(s), hz(s), 1.6, { type: 'triangle', g: 0.13, at: 0.1 + i * 0.07, wet: 1 })); },
  king() { tone(70, 38, 1.4, { type: 'sawtooth', g: 0.5, lp: 500, wet: 0.8 }); },
  plant(n) { tone(110, 55, 0.3, { g: 0.6 }); [0, 7, 12, 15].slice(0, n + 1).forEach((s, i) => tone(hz(s), hz(s), 0.7, { type: 'triangle', g: 0.24, at: i * 0.07, wet: 0.7 })); },
  bell() { [1, 2, 2.76, 5.4].forEach((k, i) => tone(196 * k, 195 * k, 2.2 / (i + 1), { g: 0.3 / (i + 1), wet: 0.6 })); },
  fail() { tone(hz(3), hz(3), 0.2, { type: 'triangle', g: 0.25 }); tone(hz(-3), hz(-4), 0.5, { type: 'triangle', g: 0.25, at: 0.16, wet: 0.4 }); },
  boom() { if (!gate('boom', 0.05)) return; tone(120, 25, 0.5, { g: 0.95 }); noise(0.4, { f: 1800, f1: 90, g: 0.8, wet: 0.5 }); },
  smg() { const p = 0.92 + Math.random() * 0.16; tone(230 * p, 70, 0.07, { g: 0.45 }); noise(0.06, { f: 3600, f1: 700, g: 0.32 }); },
  rail() { tone(420, 38, 0.4, { type: 'sawtooth', g: 0.5, lp: 1600 }); tone(110, 28, 0.35, { g: 0.9 }); noise(0.25, { f: 4200, f1: 250, g: 0.6, wet: 0.7 }); },
  vac() { if (!gate('vac', 0.11)) return; noise(0.16, { f: 500, f1: 1500, type: 'bandpass', q: 2.5, g: 0.3 }); tone(95, 130, 0.14, { type: 'sawtooth', g: 0.1, lp: 500 }); },
  swing() { noise(0.2, { f: 700, f1: 3400, type: 'bandpass', q: 1.8, g: 0.55 }); tone(210, 90, 0.12, { g: 0.2 }); },
  bow() { tone(190, 70, 0.16, { type: 'triangle', g: 0.7 }); noise(0.07, { f: 3200, f1: 900, g: 0.45 }); tone(620, 560, 0.18, { type: 'triangle', g: 0.12, wet: 0.3 }); },
  thunk() { if (!gate('thunk', 0.06)) return; tone(170, 60, 0.12, { type: 'square', g: 0.3, lp: 900 }); noise(0.06, { f: 1400, g: 0.4 }); },
  hose() { if (!gate('hose', 0.09)) return; noise(0.17, { f: 2300 + Math.random() * 500, f1: 1500, type: 'bandpass', q: 0.7, g: 0.2 }); },
  flame() { if (!gate('flame', 0.085)) return; noise(0.24, { f: 620 + Math.random() * 260, f1: 260, g: 0.36 }); noise(0.16, { f: 1500 + Math.random() * 400, f1: 700, type: 'bandpass', q: 0.6, g: 0.1 }); tone(58, 44, 0.18, { g: 0.14 }); },
  ignite() { if (!gate('ignite', 0.14)) return; noise(0.3, { f: 380, f1: 1300, type: 'bandpass', q: 0.8, g: 0.24 }); },
  gulp() { tone(320, 90, 0.12, { type: 'square', g: 0.2, lp: 900 }); tone(110, 60, 0.12, { g: 0.5 }); },
  rare() { [0, 4, 7, 11, 14].forEach((s, i) => tone(hz(s + 12), hz(s + 12), 0.5, { type: 'triangle', g: 0.15, at: i * 0.07, wet: 0.7 })); },
  lob() { tone(140, 320, 0.13, { type: 'triangle', g: 0.5 }); noise(0.1, { f: 900, g: 0.4 }); },
  thump() { tone(85, 26, 0.5, { g: 0.95 }); noise(0.3, { f: 420, g: 0.5, wet: 0.4 }); },
  over() { [12, 10, 7, 3, 0].forEach((s, i) => tone(hz(s), hz(s), 0.6, { type: 'triangle', g: 0.25, at: i * 0.2, wet: 0.8 })); },
};

// Müzik: çiçek açtıkça melodi, savaş kızıştıkça davul katmanı girer
let nextT = 0, step = 0;
const CH = [[0, 3, 7], [-4, 0, 3], [3, 7, 10], [-2, 2, 5]];
function schedule() {
  if (!ac || ac.state !== 'running') return;
  if (nextT < ac.currentTime - 0.5) nextT = ac.currentTime + 0.05;
  while (nextT < ac.currentTime + 0.15) {
    if (mix.playing) beat(step, nextT - ac.currentTime);
    nextT += 60 / 116 / 4; step++;
  }
}
function beat(i, at) {
  at = Math.max(0, at);
  const c = CH[((i / 32) | 0) % 4], q = i % 16, o = { out: mus, at }, h = mix.heat, b = mix.bloom;
  if (q % 4 === 0) tone(130, 42, 0.18, { ...o, g: 0.5 });
  if (h > 0.2 && q % 8 === 4) noise(0.13, { ...o, f: 1900, type: 'bandpass', g: 0.32, wet: 0.25 });
  if (q % 2 === 0) noise(0.03, { ...o, f: 8000, type: 'highpass', g: q % 4 === 2 ? 0.13 : 0.05 });
  if ([0, 3, 6, 8, 11, 14].includes(q)) tone(hz(c[0] - 24), hz(c[0] - 24), 0.22, { ...o, type: 'sawtooth', g: 0.3, lp: 260 + h * 700 });
  const ar = [0, 1, 2, 1, 2, 0, 1, 2][i % 8];
  if (i % 2 === 0 || b > 0.4) tone(hz(c[ar] + 12), hz(c[ar] + 12), 0.2, { ...o, type: b > 0.25 ? 'triangle' : 'square', lp: 900 + b * 3500, g: 0.06 + b * 0.09, wet: 0.5 });
  if (i % 32 === 0) c.forEach((s) => tone(hz(s), hz(s), 3.8, { ...o, type: 'sawtooth', lp: 380 + b * 900, g: 0.055, atk: 0.8, wet: 0.6 }));
}
