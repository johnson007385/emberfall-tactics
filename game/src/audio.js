// Emberfall Tactics — every sound is synthesised with WebAudio: sword
// swishes, bowstrings, fireballs, healing chimes and a slow ember-pad
// ambience. No audio files, no network. M toggles mute.

let ctx = null;
let master = null;
let muted = false;
let ambienceTimer = null;
let ambienceStep = 0;

function ensureContext() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  return ctx;
}

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

function tone(freq, dur, type = 'sine', gain = 0.18, slideTo = null, delay = 0) {
  if (muted || !ensureContext()) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  env.gain.setValueAtTime(0, t0);
  env.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(env).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise(dur, filterFreq, gain = 0.16, delay = 0, slideTo = null) {
  if (muted || !ensureContext()) return;
  const t0 = ctx.currentTime + delay;
  const length = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(filterFreq, t0);
  if (slideTo) filter.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  filter.Q.value = 0.9;
  const env = ctx.createGain();
  env.gain.setValueAtTime(gain, t0);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(env).connect(master);
  src.start(t0);
}

export const sfx = {
  select() { tone(660, 0.07, 'triangle', 0.1); },
  move() { noise(0.09, 420, 0.05); noise(0.09, 380, 0.045, 0.11); },
  confirm() { tone(523, 0.09, 'triangle', 0.12); tone(784, 0.12, 'triangle', 0.12, null, 0.07); },
  cancel() { tone(392, 0.09, 'triangle', 0.09, 311); },
  sword() { noise(0.16, 2600, 0.14, 0, 700); },
  bow() { noise(0.12, 1800, 0.1, 0, 500); tone(220, 0.1, 'sawtooth', 0.03, 110); },
  fire() { noise(0.4, 900, 0.18, 0, 240); tone(140, 0.35, 'sawtooth', 0.06, 60); },
  hit() { noise(0.12, 700, 0.2); tone(160, 0.14, 'square', 0.08, 80); },
  crit() { noise(0.2, 3200, 0.2, 0, 900); tone(880, 0.22, 'square', 0.07, 440); },
  miss() { noise(0.18, 1500, 0.08, 0, 2400); },
  heal() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.28, 'sine', 0.1, null, i * 0.08)); },
  hex() { tone(466, 0.4, 'sawtooth', 0.05, 233); tone(440, 0.4, 'sawtooth', 0.05, 220, 0.05); },
  poison() { tone(740, 0.16, 'sine', 0.07, 370); noise(0.14, 2400, 0.05); },
  stun() { tone(196, 0.3, 'square', 0.1, 98); noise(0.2, 500, 0.14); },
  death() { tone(330, 0.5, 'triangle', 0.12, 82); noise(0.4, 300, 0.1); },
  turn() { tone(440, 0.14, 'triangle', 0.11); tone(587, 0.2, 'triangle', 0.11, null, 0.1); },
  enemyTurn() { tone(311, 0.16, 'triangle', 0.11); tone(233, 0.24, 'triangle', 0.11, null, 0.1); },
  victory() {
    [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.42, 'triangle', 0.13, null, i * 0.14));
  },
  defeat() {
    [392, 370, 349, 262].forEach((f, i) => tone(f, 0.55, 'triangle', 0.12, null, i * 0.22));
  },
};

// Slow minor pad arpeggio under the battle. Started on first user
// gesture (browser autoplay rules), stopped never — mute silences it.
export function startAmbience() {
  if (ambienceTimer || !ensureContext()) return;
  const roots = [110, 87.31, 98, 130.81]; // A2 F2 G2 C3
  const playBar = () => {
    if (muted) return;
    const root = roots[ambienceStep % roots.length];
    ambienceStep += 1;
    tone(root, 3.6, 'sine', 0.055);
    tone(root * 1.5, 3.6, 'sine', 0.032, null, 0.4);
    tone(root * 2, 2.8, 'triangle', 0.026, null, 1.1);
    tone(root * 3, 1.9, 'sine', 0.014, null, 1.9);
  };
  playBar();
  ambienceTimer = setInterval(playBar, 3600);
}
