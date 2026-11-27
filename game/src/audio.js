// Sound, synthesized live with the Web Audio API — no audio files, nothing
// to fetch, so the game still plays with the network off. Every call is
// guarded: a browser with no audio, or a headless one, just stays silent.
export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      return ctx;
    } catch {
      return null;
    }
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    try {
      if (ac.state === 'suspended') void ac.resume();
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      const now = ac.currentTime;
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    } catch {
      // Sound is garnish; a failure here must never break the game.
    }
  }

  function arpeggio(notes, dur, type, vol) {
    notes.forEach((freq, i) => {
      window.setTimeout(() => tone(freq, dur, type, vol), i * 70);
    });
  }

  return {
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    unlock() {
      ensure();
    },
    click() {
      tone(660, 0.06, 'square', 0.05);
    },
    jump() {
      tone(320, 0.16, 'sine', 0.12, 640);
    },
    land() {
      tone(180, 0.08, 'triangle', 0.08, 90);
    },
    pickup() {
      tone(880, 0.09, 'sine', 0.1, 1320);
    },
    feather() {
      arpeggio([660, 880, 1320], 0.12, 'sine', 0.1);
    },
    power() {
      arpeggio([523, 659, 784, 1046], 0.12, 'triangle', 0.1);
    },
    hit() {
      tone(220, 0.25, 'sawtooth', 0.14, 70);
    },
    bark() {
      tone(300, 0.09, 'square', 0.09, 140);
      window.setTimeout(() => tone(280, 0.09, 'square', 0.09, 120), 110);
    },
    dodge() {
      tone(520, 0.08, 'sine', 0.06, 760);
    },
    zoneClear() {
      arpeggio([523, 659, 784, 1046, 1318], 0.16, 'triangle', 0.12);
    },
    caught() {
      arpeggio([392, 370, 349, 311], 0.3, 'sawtooth', 0.09);
    },
    escaped() {
      arpeggio([523, 659, 784, 1046, 784, 1046, 1318], 0.18, 'triangle', 0.12);
    },
    achievement() {
      arpeggio([1046, 1318], 0.14, 'sine', 0.1);
    },
  };
}
