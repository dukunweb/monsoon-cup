// Every sound is synthesised with Web Audio, so nothing is loaded: the crowd's steady murmur and
// rain, its swell with the tension, the roar and chant after a goal, "ooh" at a near miss, the
// referee's whistle, the thump of a kick and the swish of the net.

export function createAudio() {
  const a = { ctx: null, master: null, crowdGain: null, muted: false, noise: null };
  return a;
}

function noiseBuffer(ctx, seconds) {
  const buf = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i += 1) {
    last = last * 0.6 + (Math.random() * 2 - 1) * 0.4;
    data[i] = last;
  }
  return buf;
}

/** Starts the audio graph; browsers only allow it after a click or key press. */
export function unlockAudio(a) {
  if (a.ctx) {
    if (a.ctx.state === 'suspended') a.ctx.resume();
    return;
  }
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) return;
  const ctx = new Ctor();
  a.ctx = ctx;
  a.master = ctx.createGain();
  a.master.gain.value = a.muted ? 0 : 0.7;
  a.master.connect(ctx.destination);
  a.noise = noiseBuffer(ctx, 3);
  // Crowd bed: band-passed noise, loud as the tension.
  const src = ctx.createBufferSource();
  src.buffer = a.noise;
  src.loop = true;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 700;
  bp.Q.value = 0.6;
  a.crowdGain = ctx.createGain();
  a.crowdGain.gain.value = 0.05;
  src.connect(bp).connect(a.crowdGain).connect(a.master);
  src.start();
  // Rain: high hiss.
  const rain = ctx.createBufferSource();
  rain.buffer = a.noise;
  rain.loop = true;
  rain.playbackRate.value = 1.7;
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 3500;
  const rg = ctx.createGain();
  rg.gain.value = 0.035;
  rain.connect(hp).connect(rg).connect(a.master);
  rain.start();
}

export function setMuted(a, muted) {
  a.muted = muted;
  if (a.master) a.master.gain.value = muted ? 0 : 0.7;
}

/** Follows the match's tension with the crowd's level. */
export function setTension(a, excite) {
  if (!a.ctx) return;
  a.crowdGain.gain.setTargetAtTime(0.04 + excite * 0.12, a.ctx.currentTime, 0.4);
}

function burst(a, { freq = 800, q = 0.7, gain = 0.3, attack = 0.02, hold = 0.2, release = 0.6, type = 'bandpass', rate = 1 }) {
  const ctx = a.ctx;
  const t = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = a.noise;
  src.playbackRate.value = rate;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + attack);
  g.gain.setValueAtTime(gain, t + attack + hold);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + hold + release);
  src.connect(f).connect(g).connect(a.master);
  src.start(t, Math.random() * 2);
  src.stop(t + attack + hold + release + 0.05);
}

function tone(a, { freq, type = 'sine', gain = 0.2, time = 0.2, slide = 0, delay = 0, vibrato = 0 }) {
  const ctx = a.ctx;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, t + time);
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + time);
  if (vibrato) {
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 28;
    const lg = ctx.createGain();
    lg.gain.value = vibrato;
    lfo.connect(lg).connect(o.frequency);
    lfo.start(t);
    lfo.stop(t + time);
  }
  o.connect(g).connect(a.master);
  o.start(t);
  o.stop(t + time + 0.02);
}

/** Plays the sound for one match event. */
export function playEvent(a, e) {
  if (!a.ctx || a.muted) return;
  switch (e.type) {
    case 'kick':
    case 'shot': {
      const hard = e.type === 'shot' ? 1 : Math.min(1, (e.power || 10) / 25);
      tone(a, { freq: 140 + hard * 60, slide: 0.4, gain: 0.25 + hard * 0.25, time: 0.12 });
      burst(a, { freq: 1800, q: 1.2, gain: 0.12 + hard * 0.1, attack: 0.002, hold: 0.01, release: 0.06, type: 'bandpass' });
      if (e.type === 'shot') burst(a, { freq: 900, gain: 0.1, attack: 0.3, hold: 0.2, release: 0.8 });
      break;
    }
    case 'bounce':
      tone(a, { freq: 110, slide: 0.6, gain: 0.08, time: 0.07 });
      break;
    case 'post':
    case 'bar':
      tone(a, { freq: 1240, type: 'triangle', gain: 0.25, time: 0.6, slide: 0.98 });
      tone(a, { freq: 1870, type: 'sine', gain: 0.12, time: 0.4 });
      burst(a, { freq: 600, gain: 0.35, attack: 0.1, hold: 0.3, release: 1.2 });
      break;
    case 'whistle':
      tone(a, { freq: 2650, type: 'sine', gain: 0.16, time: e.short ? 0.18 : e.long ? 0.9 : 0.4, vibrato: 90 });
      if (e.long) tone(a, { freq: 2650, gain: 0.16, time: 0.9, vibrato: 90, delay: 1.1 });
      break;
    case 'goal':
      burst(a, { freq: 900, q: 0.4, gain: 0.7, attack: 0.08, hold: 1.8, release: 2.5 });
      burst(a, { freq: 320, q: 0.5, gain: 0.5, attack: 0.1, hold: 1.5, release: 2 });
      burst(a, { freq: 4000, q: 0.3, gain: 0.15, attack: 0.01, hold: 0.05, release: 0.4, type: 'highpass' }); // net swish
      // A three-note chant from the stands.
      [0, 0.45, 0.9, 1.6, 2.05, 2.5].forEach((d, i) => tone(a, { freq: [392, 440, 523][i % 3], type: 'sawtooth', gain: 0.04, time: 0.4, delay: 1 + d }));
      break;
    case 'save':
      burst(a, { freq: 650, gain: 0.35, attack: 0.1, hold: 0.25, release: 0.9 });
      tone(a, { freq: 180, slide: 0.5, gain: 0.3, time: 0.1 });
      break;
    case 'ooh':
      burst(a, { freq: 420, q: 2, gain: 0.35, attack: 0.15, hold: 0.3, release: 0.9 });
      break;
    case 'card':
      burst(a, { freq: 500, q: 1.5, gain: 0.3, attack: 0.1, hold: 0.3, release: 0.8 });
      break;
    case 'tackle':
      burst(a, { freq: 300, q: 0.8, gain: 0.2, attack: 0.005, hold: 0.05, release: 0.25 });
      break;
    default:
      break;
  }
}
