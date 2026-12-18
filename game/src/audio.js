// EMBER & TIDE — synthesized sound.
//
// No audio files: every sound is a few oscillators and a noise burst
// shaped by envelopes, in keeping with the lantern-and-tide theme. Bells
// for the lanterns, soft thuds for combat, a wash of filtered noise for
// the tide. The context is created lazily on the first user gesture, as
// browsers require, and everything is a no-op until then — screenshot
// modes never make a sound.

let ctx = null;
let master = null;
let muted = false;

export function initAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return;
  }
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return;
  ctx = new AudioCtor();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  // A gentle feedback delay gives the bells a hall to ring in.
  const delay = ctx.createDelay(1);
  delay.delayTime.value = 0.16;
  const feedback = ctx.createGain();
  feedback.gain.value = 0.22;
  const wet = ctx.createGain();
  wet.gain.value = 0.18;
  master.connect(ctx.destination);
  master.connect(delay);
  delay.connect(feedback);
  feedback.connect(delay);
  delay.connect(wet);
  wet.connect(ctx.destination);
}

export function setMuted(value) {
  muted = value;
  if (master && ctx) {
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.linearRampToValueAtTime(muted ? 0 : 0.5, ctx.currentTime + 0.08);
  }
  return muted;
}

export function isMuted() {
  return muted;
}

function tone({ freq, end, type = 'sine', gain = 0.2, attack = 0.005, decay = 0.3, when = 0 }) {
  if (!ctx || !master) return;
  const start = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (end) osc.frequency.exponentialRampToValueAtTime(Math.max(20, end), start + decay);
  env.gain.setValueAtTime(0, start);
  env.gain.linearRampToValueAtTime(gain, start + attack);
  env.gain.exponentialRampToValueAtTime(0.0001, start + decay);
  osc.connect(env);
  env.connect(master);
  osc.start(start);
  osc.stop(start + decay + 0.05);
}

function noise({ gain = 0.15, decay = 0.25, filterFreq = 1200, type = 'lowpass', when = 0 }) {
  if (!ctx || !master) return;
  const start = ctx.currentTime + when;
  const length = Math.max(1, Math.floor(ctx.sampleRate * decay));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = filterFreq;
  const env = ctx.createGain();
  env.gain.setValueAtTime(gain, start);
  env.gain.exponentialRampToValueAtTime(0.0001, start + decay);
  source.connect(filter);
  filter.connect(env);
  env.connect(master);
  source.start(start);
}

// A struck lantern bell: fundamental plus two inharmonic partials.
function bell(freq, when = 0, gain = 0.16) {
  tone({ freq, type: 'sine', gain, decay: 0.9, when });
  tone({ freq: freq * 2.76, type: 'sine', gain: gain * 0.35, decay: 0.45, when });
  tone({ freq: freq * 5.4, type: 'sine', gain: gain * 0.12, decay: 0.2, when });
}

export const sfx = {
  click() {
    tone({ freq: 660, end: 520, type: 'triangle', gain: 0.08, decay: 0.09 });
  },
  select() {
    tone({ freq: 880, end: 990, type: 'triangle', gain: 0.07, decay: 0.12 });
  },
  error() {
    tone({ freq: 180, end: 130, type: 'square', gain: 0.05, decay: 0.16 });
  },
  draw() {
    noise({ gain: 0.05, decay: 0.14, filterFreq: 3200, type: 'highpass' });
    tone({ freq: 520, end: 760, type: 'triangle', gain: 0.04, decay: 0.12 });
  },
  play() {
    noise({ gain: 0.09, decay: 0.18, filterFreq: 1800 });
    bell(523.25, 0.02, 0.1);
  },
  spell() {
    tone({ freq: 392, end: 784, type: 'sine', gain: 0.1, decay: 0.35 });
    tone({ freq: 587, end: 1175, type: 'sine', gain: 0.06, decay: 0.35, when: 0.06 });
    noise({ gain: 0.04, decay: 0.3, filterFreq: 4200, type: 'highpass' });
  },
  attack() {
    noise({ gain: 0.16, decay: 0.16, filterFreq: 700 });
    tone({ freq: 150, end: 60, type: 'sine', gain: 0.22, decay: 0.22 });
  },
  hurt() {
    tone({ freq: 300, end: 170, type: 'sawtooth', gain: 0.05, decay: 0.18 });
    noise({ gain: 0.08, decay: 0.12, filterFreq: 1100 });
  },
  death() {
    tone({ freq: 440, end: 110, type: 'triangle', gain: 0.12, decay: 0.5 });
    noise({ gain: 0.07, decay: 0.4, filterFreq: 500 });
  },
  lanternHit() {
    bell(196, 0, 0.2);
    tone({ freq: 98, end: 55, type: 'sine', gain: 0.24, decay: 0.5 });
    noise({ gain: 0.1, decay: 0.25, filterFreq: 900 });
  },
  heal() {
    bell(659.25, 0, 0.1);
    bell(987.77, 0.12, 0.09);
  },
  turn() {
    bell(440, 0, 0.08);
  },
  keeperTurn() {
    bell(329.63, 0, 0.08);
  },
  win() {
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => bell(freq, i * 0.16, 0.15));
    noise({ gain: 0.03, decay: 1.1, filterFreq: 5000, type: 'highpass', when: 0.1 });
  },
  lose() {
    [392, 329.63, 261.63, 196].forEach((freq, i) => bell(freq, i * 0.2, 0.13));
    tone({ freq: 130, end: 65, type: 'sine', gain: 0.14, decay: 1.2, when: 0.2 });
  },
};
