// Tutti i suoni sono generati al momento: nessun file audio.
let ctx, sfx, crowdBus, crowdLoop, musicBus, noise, timer;
let vol = { sfx: 0.8, crowd: 0.5, music: 0.25, mute: false };
let onCaption = () => {};

export const setCaption = (f) => { onCaption = f; };

export function setVolumes(o) {
  vol = { sfx: o.sfx / 100, crowd: o.crowd / 100, music: o.music / 100, mute: o.mute };
  if (!ctx) return;
  const t = ctx.currentTime, k = vol.mute ? 0 : 1;
  sfx.gain.setTargetAtTime(vol.sfx * k, t, 0.02);
  crowdBus.gain.setTargetAtTime(vol.crowd * k, t, 0.05);
  musicBus.gain.setTargetAtTime(vol.music * 0.5 * k, t, 0.05);
}

// Da chiamare dentro un gesto dell'utente: i browser lo pretendono.
export function wake() {
  if (!ctx) {
    const AC = window.AudioContext ?? window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    const out = ctx.createDynamicsCompressor(); out.connect(ctx.destination);
    [sfx, crowdBus, musicBus] = [0, 0, 0].map(() => { const g = ctx.createGain(); g.gain.value = 0; g.connect(out); return g; });
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource(); src.buffer = noise; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 520; f.Q.value = 0.6;
    crowdLoop = ctx.createGain(); crowdLoop.gain.value = 0;
    src.connect(f).connect(crowdLoop).connect(crowdBus); src.start();
    setVolumes({ sfx: vol.sfx * 100, crowd: vol.crowd * 100, music: vol.music * 100, mute: vol.mute });
    startMusic();
  }
  if (ctx.state !== 'running') ctx.resume();
}
export const sleep = () => ctx?.state === 'running' && ctx.suspend();
export const murmur = (on) => ctx && crowdLoop.gain.setTargetAtTime(on ? 0.16 : 0, ctx.currentTime, 0.4);

function tone(freq, dur, { type = 'sine', gain = 0.5, to = freq, at = 0, bus = sfx, attack = 0.004 } = {}) {
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(bus); o.start(t); o.stop(t + dur + 0.05);
}
function hiss(dur, { freq = 1000, q = 1, gain = 0.5, to = freq, at = 0, bus = sfx, attack = 0.005, type = 'bandpass' } = {}) {
  const t = ctx.currentTime + at, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(bus); s.start(t, Math.random()); s.stop(t + dur + 0.05);
}

const SOUNDS = {
  calcio: () => { tone(170, 0.16, { to: 48, gain: 0.9 }); hiss(0.07, { freq: 1800, gain: 0.35 }); },
  palo: () => { for (const [f, g] of [[620, 0.4], [933, 0.25], [1580, 0.14]]) tone(f, 0.75, { gain: g, type: 'triangle' }); },
  rete: () => hiss(0.4, { freq: 3800, to: 1300, gain: 0.3, q: 0.5 }),
  parata: () => { tone(130, 0.14, { to: 60, gain: 0.7 }); hiss(0.1, { freq: 700, gain: 0.5 }); },
  barriera: () => { tone(110, 0.2, { to: 50, gain: 0.8 }); hiss(0.12, { freq: 420, gain: 0.5 }); },
  ostacolo: () => { tone(260, 0.22, { to: 80, gain: 0.6, type: 'triangle' }); hiss(0.18, { freq: 300, gain: 0.5 }); },
  terra: () => tone(120, 0.08, { to: 60, gain: 0.18 }),
  bersaglio: () => [784, 988, 1319].forEach((f, i) => tone(f, 0.22, { at: i * 0.07, type: 'triangle', gain: 0.35 })),
  fischio: () => { for (const at of [0, 0.16]) { tone(2350, at ? 0.32 : 0.12, { at, gain: 0.16, type: 'square', to: 2300 }); hiss(at ? 0.32 : 0.12, { at, freq: 2400, q: 8, gain: 0.3 }); } },
  boato: () => { hiss(2.1, { freq: 480, to: 760, gain: 1.6, q: 0.5, bus: crowdBus, attack: 0.18 }); hiss(1.6, { freq: 1250, to: 950, gain: 0.5, q: 0.7, bus: crowdBus, attack: 0.25 }); },
  delusione: () => hiss(1.1, { freq: 560, to: 230, gain: 0.9, q: 1, bus: crowdBus, attack: 0.12 }),
  tocco: () => tone(520, 0.06, { gain: 0.16, type: 'triangle', to: 640 }),
  attacca: () => { hiss(0.09, { freq: 900, gain: 0.7 }); tone(210, 0.12, { to: 90, gain: 0.6, at: 0.02 }); [659, 784, 1047].forEach((f, i) => tone(f, 0.25, { at: 0.2 + i * 0.09, gain: 0.25, type: 'triangle' })); },
  perso: () => [392, 349, 294].forEach((f, i) => tone(f, 0.3, { at: i * 0.16, gain: 0.25, type: 'triangle', to: f * 0.97 })),
  tic: () => tone(1100, 0.04, { gain: 0.2, type: 'square' }),
};
const CAPTIONS = { fischio: '[Fischio]', palo: '[Palo]', parata: '[Parata]', boato: '[Boato del pubblico]', delusione: '[Pubblico deluso]', barriera: '[Tonfo sulla barriera]' };

export function play(name) {
  if (CAPTIONS[name]) onCaption(CAPTIONS[name]);
  if (ctx?.state === 'running') SOUNDS[name]();
}

// Marcetta da banda di paese: basso e accordi in due, melodia sopra.
const LEAD = [67, 0, 69, 71, 72, 0, 76, 0, 74, 72, 71, 69, 67, 0, 0, 0, 65, 0, 67, 69, 71, 0, 74, 0, 72, 71, 69, 71, 72, 0, 0, 0];
const BASS = [48, 55, 48, 55, 50, 55, 48, 55, 53, 57, 55, 59, 55, 50, 48, 48];
let step = 0, due = 0, musicOn = true;
export const music = (on) => { musicOn = on; };
function startMusic() {
  const beat = 60 / 118 / 2, hz = (n) => 440 * 2 ** ((n - 69) / 12);
  due = ctx.currentTime + 0.2;
  timer ??= setInterval(() => {
    if (ctx.state !== 'running') return;
    if (due < ctx.currentTime) due = ctx.currentTime + 0.05;
    while (due < ctx.currentTime + 0.3) {
      const i = step % 32, at = due - ctx.currentTime;
      if (musicOn && vol.music && !vol.mute) {
        if (i % 2 === 0) tone(hz(BASS[i / 2]), 0.2, { at, bus: musicBus, type: 'triangle', gain: 0.7 });
        else for (const n of [60, 64, 67]) tone(hz(n), 0.07, { at, bus: musicBus, type: 'triangle', gain: 0.12 });
        if (LEAD[i]) tone(hz(LEAD[i]), 0.22, { at, bus: musicBus, type: 'square', gain: 0.13, attack: 0.02 });
        if (i % 4 === 2) hiss(0.05, { at, bus: musicBus, freq: 5000, gain: 0.2 });
      }
      step++; due += beat;
    }
  }, 90);
}
