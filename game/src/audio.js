// Small WebAudio bleeps, synthesised in code — no sound files, nothing to load. The context is
// created lazily on the first user gesture (browsers refuse it sooner), every call is safe before
// that, and N mutes the whole set. Each sound is one or two short oscillator notes: a scan ping,
// a discovery chime, the dockmaster's clunk, a warning buzz.

export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      return true;
    } catch {
      return false;
    }
  }

  function note(freq, at, dur, type = 'sine', gain = 0.08) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime + at;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    scan() {
      note(880, 0, 0.12, 'sine', 0.06);
      note(1320, 0.09, 0.16, 'sine', 0.05);
    },
    survey() {
      note(523, 0, 0.14, 'triangle', 0.08);
      note(659, 0.1, 0.14, 'triangle', 0.08);
      note(784, 0.2, 0.24, 'triangle', 0.09);
    },
    mine() {
      note(196, 0, 0.07, 'square', 0.04);
    },
    dock() {
      note(147, 0, 0.16, 'triangle', 0.1);
      note(220, 0.12, 0.2, 'triangle', 0.08);
    },
    gate() {
      note(392, 0, 0.3, 'sawtooth', 0.04);
      note(587, 0.15, 0.35, 'sawtooth', 0.04);
      note(784, 0.3, 0.45, 'sine', 0.07);
    },
    hurt() {
      note(110, 0, 0.22, 'sawtooth', 0.09);
      note(82, 0.05, 0.26, 'sawtooth', 0.08);
    },
    win() {
      note(523, 0, 0.16, 'triangle', 0.09);
      note(659, 0.14, 0.16, 'triangle', 0.09);
      note(784, 0.28, 0.16, 'triangle', 0.09);
      note(1046, 0.42, 0.4, 'triangle', 0.1);
    },
    stranded() {
      note(330, 0, 0.3, 'sine', 0.08);
      note(262, 0.28, 0.34, 'sine', 0.08);
      note(196, 0.58, 0.6, 'sine', 0.08);
    },
  };
}
