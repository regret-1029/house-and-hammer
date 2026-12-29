// Synthesized ice sounds: stone rumble tied to speed, granite clacks,
// brush swishes and small score chimes. No audio files, no network.

let ctx = null;
let rumbleGain = null;
let rumbleFilter = null;
let muted = false;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch { ctx = null; return; }
  // Looping filtered noise = a stone running on pebbled ice.
  const len = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    last = last * 0.72 + white * 0.28; // brown-ish
    data[i] = last * 2.4;
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer; src.loop = true;
  rumbleFilter = ctx.createBiquadFilter();
  rumbleFilter.type = 'lowpass'; rumbleFilter.frequency.value = 320;
  rumbleGain = ctx.createGain(); rumbleGain.gain.value = 0;
  src.connect(rumbleFilter).connect(rumbleGain).connect(ctx.destination);
  src.start();
}

export function setRumble(speed, sweeping) {
  if (!ctx || !rumbleGain) return;
  const target = muted ? 0 : Math.min(0.16, speed / 2600) + (sweeping ? 0.012 : 0);
  rumbleGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
  rumbleFilter.frequency.setTargetAtTime(240 + speed * 0.9 + (sweeping ? 500 : 0), ctx.currentTime, 0.1);
}

export function clack(impact) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const gain = ctx.createGain();
  const vol = Math.min(0.5, 0.06 + impact / 420);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
  // Granite ring: two inharmonic partials plus a noise tick.
  for (const freq of [1180, 1870]) {
    const osc = ctx.createOscillator();
    osc.type = 'sine'; osc.frequency.value = freq * (0.96 + Math.random() * 0.08);
    osc.connect(gain); osc.start(t); osc.stop(t + 0.16);
  }
  gain.connect(ctx.destination);
}

export function swish(vigor) {
  if (!ctx || muted || vigor < 0.2) return;
  const t = ctx.currentTime;
  const len = ctx.sampleRate * 0.12;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass'; filter.frequency.value = 2600; filter.Q.value = 0.8;
  const gain = ctx.createGain(); gain.gain.value = 0.05 * vigor;
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(t);
}

function tone(freq, at, dur, vol, type = 'sine') {
  if (!ctx || muted) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type; osc.frequency.value = freq;
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(vol, at + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, at + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(at); osc.stop(at + dur + 0.05);
}

export function releaseWhoosh() {
  if (!ctx || muted) return;
  tone(196, ctx.currentTime, 0.35, 0.05, 'triangle');
}

export function scoreChime(points, good) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const notes = good ? [523.25, 659.25, 783.99] : [392, 329.63, 261.63];
  notes.slice(0, Math.min(3, Math.max(1, points))).forEach((f, i) => tone(f, t + i * 0.13, 0.5, 0.09));
}

export function toggleMute() { muted = !muted; if (muted) setRumble(0, false); return muted; }
export function isMuted() { return muted; }
