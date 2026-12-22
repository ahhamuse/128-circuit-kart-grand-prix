// Tiny WebAudio synth: engine hum, pickups, boosts, countdown and fanfare.
// No audio files, everything is oscillators + filtered noise.

let ctx = null, master = null, engineOsc = null, engineGain = null, muted = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    engineOsc = ctx.createOscillator();
    engineOsc.type = "sawtooth";
    const filt = ctx.createBiquadFilter();
    filt.type = "lowpass"; filt.frequency.value = 700;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engineOsc.connect(filt); filt.connect(engineGain); engineGain.connect(master);
    engineOsc.start();
  } catch (e) { /* audio is optional */ }
}

export function setMuted(m) {
  muted = m;
  if (master) master.gain.value = m ? 0 : 0.5;
}
export function isMuted() { return muted; }

export function engineSound(speedRatio, racing) {
  if (!ctx || !engineOsc) return;
  const t = ctx.currentTime;
  engineOsc.frequency.setTargetAtTime(55 + speedRatio * 165, t, 0.06);
  engineGain.gain.setTargetAtTime(racing ? 0.035 + speedRatio * 0.05 : 0, t, 0.1);
}

function tone(freq, dur, type = "sine", vol = 0.18, slideTo = null, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  o.connect(g); g.connect(master);
  o.start(t0); o.stop(t0 + dur + 0.02);
}

export const sfx = {
  count(final) { tone(final ? 880 : 440, final ? 0.5 : 0.18, "square", 0.12); },
  pickup() { tone(660, 0.1, "sine", 0.16); tone(990, 0.14, "sine", 0.16, null, 0.07); },
  roulette() { tone(520 + Math.random() * 300, 0.05, "square", 0.05); },
  boost() { tone(300, 0.45, "sawtooth", 0.14, 900); },
  shield() { tone(520, 0.3, "triangle", 0.16, 780); },
  comet() { tone(1200, 0.35, "sawtooth", 0.1, 300); },
  spin() { tone(700, 0.5, "square", 0.12, 140); },
  bump() { tone(120, 0.12, "triangle", 0.2, 70); },
  lap() { tone(784, 0.12, "sine", 0.16); tone(1046, 0.2, "sine", 0.16, null, 0.1); },
  fanfare() {
    [523, 659, 784, 1046, 784, 1046].forEach((f, i) =>
      tone(f, 0.28, "triangle", 0.18, null, i * 0.14));
  },
  click() { tone(700, 0.05, "sine", 0.1); },
};
