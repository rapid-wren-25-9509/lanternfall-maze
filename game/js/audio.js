// LANTERNFALL audio: every sound is synthesized with WebAudio — footsteps,
// key jingles, gate rumbles, hunter stings and a low ambient drone per zone.
// No audio files, no network. Starts on the first user gesture.

let ctx = null;
let master = null;
let ambience = null;
let muted = false;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
}

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.5;
}
export function isMuted() { return muted; }

function tone(freq, dur, { type = 'sine', gain = 0.2, slideTo = null, delay = 0 } = {}) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise(dur, { gain = 0.2, lowpass = 1200, delay = 0, sweepTo = null } = {}) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(lowpass, t0);
  if (sweepTo) filter.frequency.exponentialRampToValueAtTime(sweepTo, t0 + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(g).connect(master);
  src.start(t0);
}

// The sound-effect palette, one named cue per game event.
export const sfx = {
  step() { noise(0.05, { gain: 0.05, lowpass: 500 }); },
  bump() { tone(90, 0.08, { type: 'triangle', gain: 0.10 }); },
  gem() { tone(1180, 0.12, { gain: 0.12 }); tone(1760, 0.16, { gain: 0.10, delay: 0.05 }); },
  key() {
    [880, 1174, 1568].forEach((f, i) => tone(f, 0.22, { type: 'triangle', gain: 0.16, delay: i * 0.07 }));
    noise(0.3, { gain: 0.04, lowpass: 6000, delay: 0.02 });
  },
  gateOpen() {
    tone(65, 0.9, { type: 'sawtooth', gain: 0.16, slideTo: 48 });
    noise(0.9, { gain: 0.14, lowpass: 300, sweepTo: 90 });
    [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.5, { gain: 0.12, delay: 0.25 + i * 0.11 }));
  },
  hurt() { tone(220, 0.25, { type: 'square', gain: 0.16, slideTo: 110 }); noise(0.18, { gain: 0.12, lowpass: 900 }); },
  spikes() { noise(0.12, { gain: 0.20, lowpass: 4000 }); tone(1400, 0.1, { type: 'square', gain: 0.06, slideTo: 700 }); },
  goo() { tone(180, 0.3, { type: 'sine', gain: 0.14, slideTo: 70 }); },
  bell() {
    tone(2093, 0.7, { gain: 0.14 }); tone(2637, 0.55, { gain: 0.08 });
    tone(2093, 0.7, { gain: 0.12, delay: 0.28 }); tone(2637, 0.55, { gain: 0.07, delay: 0.28 });
  },
  alert() { tone(392, 0.16, { type: 'sawtooth', gain: 0.10 }); tone(392, 0.2, { type: 'sawtooth', gain: 0.10, delay: 0.18 }); },
  flash() { noise(0.45, { gain: 0.22, lowpass: 9000, sweepTo: 600 }); tone(2400, 0.4, { gain: 0.08, slideTo: 900 }); },
  breaker() { noise(0.35, { gain: 0.30, lowpass: 700, sweepTo: 120 }); tone(70, 0.35, { type: 'triangle', gain: 0.22, slideTo: 40 }); },
  compass() { tone(1568, 0.3, { gain: 0.10 }); tone(1568, 0.3, { gain: 0.07, delay: 0.35 }); },
  crumb() { noise(0.06, { gain: 0.08, lowpass: 2000 }); },
  oil() { tone(520, 0.25, { type: 'triangle', gain: 0.12, slideTo: 780 }); },
  heart() { tone(659, 0.2, { gain: 0.13 }); tone(988, 0.3, { gain: 0.13, delay: 0.12 }); },
  hourglass() { [1046, 1318, 1568].forEach((f, i) => tone(f, 0.25, { gain: 0.10, delay: i * 0.08 })); },
  denied() { tone(196, 0.15, { type: 'square', gain: 0.08 }); },
  levelClear() {
    [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.55, { type: 'triangle', gain: 0.16, delay: i * 0.12 }));
    noise(0.8, { gain: 0.05, lowpass: 8000, delay: 0.2 });
  },
  gameOver() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.6, { type: 'triangle', gain: 0.16, delay: i * 0.28 })); },
  victory() {
    [523, 659, 784, 1046, 784, 1046, 1318, 1568].forEach((f, i) =>
      tone(f, 0.6, { type: 'triangle', gain: 0.16, delay: i * 0.16 }));
  },
  click() { tone(740, 0.07, { type: 'triangle', gain: 0.10 }); },
  medal() { [1046, 1318, 1568].forEach((f, i) => tone(f, 0.3, { type: 'triangle', gain: 0.13, delay: i * 0.07 })); },
  charm() { [784, 988, 1174, 1568].forEach((f, i) => tone(f, 0.4, { gain: 0.12, delay: i * 0.09 })); },
  shrine() { tone(196, 1.1, { type: 'sine', gain: 0.18 }); tone(294, 1.1, { gain: 0.10, delay: 0.08 }); noise(0.7, { gain: 0.03, lowpass: 2400 }); },
  leap() { noise(0.28, { gain: 0.10, lowpass: 1600, sweepTo: 4200 }); tone(520, 0.22, { gain: 0.06, slideTo: 880 }); },
  smoke() { noise(0.6, { gain: 0.14, lowpass: 900, sweepTo: 240 }); },
  echo() { tone(1568, 0.9, { gain: 0.13 }); tone(2093, 0.8, { gain: 0.07, delay: 0.05 }); tone(1568, 0.7, { gain: 0.06, delay: 0.4 }); },
  slick() { tone(300, 0.3, { gain: 0.10, slideTo: 120 }); noise(0.2, { gain: 0.06, lowpass: 700 }); },
  boss() { tone(55, 1.0, { type: 'sawtooth', gain: 0.20, slideTo: 41 }); tone(82.5, 0.9, { type: 'square', gain: 0.08, delay: 0.1 }); noise(0.8, { gain: 0.08, lowpass: 260 }); },
  nearMiss() { tone(1318, 0.14, { gain: 0.11 }); tone(1760, 0.2, { gain: 0.11, delay: 0.07 }); },
  rival() { [659, 587, 659].forEach((f, i) => tone(f, 0.22, { type: 'triangle', gain: 0.10, delay: i * 0.11 })); },
  gateShift() {
    noise(0.5, { gain: 0.16, lowpass: 500, sweepTo: 140 });
    tone(98, 0.5, { type: 'triangle', gain: 0.16, slideTo: 65 });
    tone(1244, 0.18, { type: 'square', gain: 0.05, delay: 0.32 });
  },
  portal() {
    tone(523, 0.45, { type: 'sine', gain: 0.14, slideTo: 1568 });
    tone(1568, 0.4, { type: 'sine', gain: 0.10, slideTo: 523, delay: 0.16 });
    noise(0.5, { gain: 0.08, lowpass: 7000, sweepTo: 900 });
  },
};

// A low two-oscillator drone whose pitch darkens as the keeper descends.
export function startAmbience(zoneIndex) {
  if (!ctx) return;
  stopAmbience();
  const base = [55, 49, 46.25, 43.65, 41.2, 36.71][zoneIndex] || 49;
  const g = ctx.createGain();
  g.gain.value = 0;
  g.gain.linearRampToValueAtTime(0.055, ctx.currentTime + 2.5);
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 320;
  const oscA = ctx.createOscillator();
  oscA.type = 'sawtooth'; oscA.frequency.value = base;
  const oscB = ctx.createOscillator();
  oscB.type = 'sawtooth'; oscB.frequency.value = base * 1.5 + 0.7;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.07;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 120;
  lfo.connect(lfoGain).connect(filter.frequency);
  oscA.connect(filter); oscB.connect(filter);
  filter.connect(g).connect(master);
  oscA.start(); oscB.start(); lfo.start();
  ambience = { g, nodes: [oscA, oscB, lfo] };
}

export function stopAmbience() {
  if (!ambience || !ctx) return;
  const old = ambience;
  ambience = null;
  old.g.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.6);
  setTimeout(() => old.nodes.forEach((n) => { try { n.stop(); } catch { /* already stopped */ } }), 800);
}
