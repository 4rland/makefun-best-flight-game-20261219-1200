// WebAudio: engine putter tied to throttle, wind, ring chime, parcel thump.
// No audio files — everything is synthesised, so the game stays offline.
export function createAudio() {
  let ctx = null, engine = null, engineGain = null, windGain = null, muted = false;
  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    engine = ctx.createOscillator(); engine.type = 'sawtooth'; engine.frequency.value = 62;
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engine.connect(filter).connect(engineGain).connect(ctx.destination);
    engine.start();
    const noise = ctx.createBufferSource();
    const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noise.buffer = buf; noise.loop = true;
    const windFilter = ctx.createBiquadFilter(); windFilter.type = 'bandpass'; windFilter.frequency.value = 700;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    noise.connect(windFilter).connect(windGain).connect(ctx.destination);
    noise.start();
  }
  function tone(freq, dur, type = 'sine', vol = 0.16, when = 0) {
    if (!ctx || muted) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    const t = ctx.currentTime + when;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur);
  }
  return {
    ensure,
    toggleMute() { muted = !muted; if (engineGain) engineGain.gain.value = 0; if (windGain) windGain.gain.value = 0; return muted; },
    update(state, flying) {
      if (!ctx || muted) return;
      const target = flying ? 0.028 + state.throttle * 0.05 : 0;
      engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.1);
      engine.frequency.setTargetAtTime(52 + state.throttle * 58, ctx.currentTime, 0.1);
      windGain.gain.setTargetAtTime(flying ? Math.min(0.05, state.speed / 3200) : 0, ctx.currentTime, 0.2);
    },
    ring() { tone(880, 0.22); tone(1318, 0.3, 'sine', 0.14, 0.09); },
    dropHit() { tone(659, 0.18); tone(988, 0.26, 'sine', 0.14, 0.1); },
    dropMiss() { tone(220, 0.3, 'triangle', 0.12); },
    mission() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.26, 'triangle', 0.15, i * 0.11)); },
    crash() { tone(90, 0.7, 'sawtooth', 0.2); tone(55, 0.9, 'square', 0.12, 0.05); },
    warn() { tone(1174, 0.09, 'square', 0.05); },
    touchdown() { tone(392, 0.2, 'triangle', 0.14); tone(587, 0.3, 'triangle', 0.12, 0.12); },
  };
}
