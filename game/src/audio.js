// Synthesised sound: no audio files, just oscillators shaped into splashes,
// plips, a reel's ratchet and a small harbour-bell arpeggio for a catch.

let ctx = null;
let muted = false;

export function setMuted(m) { muted = m; }
export function isMuted() { return muted; }

function ac() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  const c = ac(); if (!c) return;
  const t = c.currentTime + delay;
  const o = c.createOscillator(); const g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t); o.stop(t + dur + 0.02);
}

function noise(dur, gain = 0.1, freq = 900, delay = 0) {
  if (muted) return;
  const c = ac(); if (!c) return;
  const t = c.currentTime + delay;
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource(); src.buffer = buf;
  const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
  const g = c.createGain(); g.gain.value = gain;
  src.connect(f).connect(g).connect(c.destination);
  src.start(t);
}

export const sfx = {
  cast: () => { noise(0.35, 0.05, 2400); tone(620, 0.3, 'sine', 0.03, 240); },
  splash: () => { noise(0.28, 0.14, 1100); tone(300, 0.18, 'sine', 0.05, 120); },
  nibble: () => tone(880, 0.07, 'sine', 0.05, 660),
  bite: () => { tone(1180, 0.12, 'triangle', 0.14, 880); tone(1560, 0.16, 'triangle', 0.1, 1180, 0.07); noise(0.2, 0.1, 1400); },
  hook: () => { tone(220, 0.2, 'square', 0.05, 440); noise(0.15, 0.08, 1800); },
  reel: () => tone(1400 + Math.random() * 500, 0.03, 'square', 0.015),
  creak: () => tone(140 + Math.random() * 60, 0.16, 'sawtooth', 0.02, 90),
  snap: () => { noise(0.12, 0.16, 3200); tone(900, 0.25, 'sawtooth', 0.05, 200); },
  escape: () => { tone(520, 0.3, 'sine', 0.07, 260); noise(0.3, 0.06, 900); },
  catchFish: (rarity = 1) => {
    noise(0.4, 0.13, 1300);
    const base = [523, 587, 659, 784, 880, 1047];
    const n = 3 + Math.min(3, rarity);
    for (let i = 0; i < n; i++) tone(base[i], 0.34, 'triangle', 0.1, null, i * 0.09);
  },
  coin: () => { tone(1568, 0.09, 'square', 0.05); tone(2093, 0.18, 'square', 0.05, null, 0.07); },
  buy: () => { tone(784, 0.12, 'triangle', 0.1); tone(1047, 0.2, 'triangle', 0.1, null, 0.09); },
  denied: () => tone(196, 0.22, 'square', 0.05, 147),
  bell: () => { tone(659, 0.9, 'sine', 0.07); tone(988, 0.7, 'sine', 0.03, null, 0.02); },
  gull: () => tone(1350, 0.28, 'sawtooth', 0.018, 950),
};
