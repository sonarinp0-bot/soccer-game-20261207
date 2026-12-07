// Synthesised sounds, no audio files: a kick thump, the referee's whistle and a goal
// cheer made of filtered noise. Everything is guarded, so a browser without audio, or
// one that blocks it before the first gesture, simply plays silent.

export function createSound() {
  let context = null;
  let noiseBuffer = null;

  function ensure() {
    if (context) {
      if (context.state === 'suspended') context.resume().catch(() => {});
      return context;
    }
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
      noiseBuffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
      return context;
    } catch {
      return null;
    }
  }

  function tone(freq, dur, type, gainValue, when = 0) {
    const ctx = ensure();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(gainValue, ctx.currentTime + when);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + when + dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + when);
      osc.stop(ctx.currentTime + when + dur);
    } catch {
      // Sound is garnish; a failure never stops the game.
    }
  }

  function noise(dur, gainValue, freq) {
    const ctx = ensure();
    if (!ctx || !noiseBuffer) return;
    try {
      const source = ctx.createBufferSource();
      source.buffer = noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = freq;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(gainValue, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      source.connect(filter).connect(gain).connect(ctx.destination);
      source.start();
      source.stop(ctx.currentTime + dur);
    } catch {
      // As above: silent is fine.
    }
  }

  return {
    /** Unlock audio on the first gesture; safe to call any time. */
    unlock() {
      ensure();
    },
    kick() {
      tone(140, 0.09, 'sine', 0.25);
      noise(0.06, 0.12, 900);
    },
    whistle(long = false) {
      tone(2350, long ? 0.5 : 0.18, 'square', 0.06);
      tone(2350, long ? 0.5 : 0.18, 'square', 0.06, long ? 0.6 : 0.24);
      if (long) tone(2350, 0.5, 'square', 0.06, 1.2);
    },
    goal() {
      noise(1.6, 0.22, 1100);
      tone(523, 0.35, 'triangle', 0.12, 0.05);
      tone(659, 0.35, 'triangle', 0.12, 0.2);
      tone(784, 0.5, 'triangle', 0.14, 0.35);
    },
    click() {
      tone(660, 0.05, 'sine', 0.08);
    },
  };
}
