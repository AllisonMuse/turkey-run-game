// Gobble Run 3D — synthesized sound, no audio files.
// Every sound is built from oscillators and noise in the Web Audio API:
// a gobble, a pickup chime, a stumble thud, the dinner bell, footsteps
// and a low night pad. Muted with M. The context is created lazily on
// the first key or click, so headless runs never touch audio.

const GobbleAudio = (function () {
  let context = null;
  let muted = false;
  let padNodes = null;

  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch (error) {
      context = null;
    }
    return context;
  }

  function tone(freq, duration, type, volume, slideTo) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    gain.gain.setValueAtTime(volume || 0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function noiseBurst(duration, volume, lowpass) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const length = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass || 800;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume || 0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start(now);
  }

  function gobble() {
    // Three quick descending clucks, the turkey's own war cry.
    tone(520, 0.09, 'square', 0.10, 380);
    setTimeout(function () { tone(460, 0.09, 'square', 0.10, 330); }, 90);
    setTimeout(function () { tone(620, 0.14, 'square', 0.12, 300); }, 180);
  }

  function pickup() { tone(880, 0.10, 'sine', 0.10, 1320); }
  function feather() {
    tone(660, 0.12, 'sine', 0.10, 990);
    setTimeout(function () { tone(990, 0.18, 'sine', 0.10, 1480); }, 110);
  }
  function stumble() { noiseBurst(0.18, 0.20, 500); tone(140, 0.2, 'sawtooth', 0.12, 70); }
  function caught() {
    tone(320, 0.3, 'sawtooth', 0.14, 110);
    setTimeout(function () { tone(210, 0.5, 'sawtooth', 0.14, 70); }, 280);
  }
  function bell() {
    tone(1180, 0.9, 'sine', 0.10, 1170);
    tone(790, 1.1, 'sine', 0.07, 785);
  }
  function jump() { tone(300, 0.12, 'sine', 0.07, 520); }
  function buy() { tone(740, 0.08, 'triangle', 0.10, 740); setTimeout(function () { tone(1108, 0.12, 'triangle', 0.10, 1108); }, 80); }
  function stageClear() {
    [523, 659, 784, 1046].forEach(function (freq, i) {
      setTimeout(function () { tone(freq, 0.22, 'triangle', 0.11, freq); }, i * 130);
    });
  }

  function startPad() {
    if (padNodes || muted) return;
    const ctx = ensure();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = 110;
    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.value = 165;
    const gain = ctx.createGain();
    gain.gain.value = 0.025;
    osc.connect(gain);
    osc2.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc2.start();
    padNodes = { osc: osc, osc2: osc2, gain: gain };
  }

  function stopPad() {
    if (!padNodes) return;
    try { padNodes.osc.stop(); padNodes.osc2.stop(); } catch (error) { /* already stopped */ }
    padNodes = null;
  }

  function toggleMute() {
    muted = !muted;
    if (muted) stopPad();
    return muted;
  }

  return {
    ensure: ensure,
    gobble: gobble,
    pickup: pickup,
    feather: feather,
    stumble: stumble,
    caught: caught,
    bell: bell,
    jump: jump,
    buy: buy,
    stageClear: stageClear,
    startPad: startPad,
    stopPad: stopPad,
    toggleMute: toggleMute,
    isMuted: function () { return muted; },
  };
})();

window.GobbleAudio = GobbleAudio;
