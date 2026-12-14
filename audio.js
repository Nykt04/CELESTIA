// Procedural Web Audio API "Cosmos / Science Documentary" Ambient Music Engine.
// Zero external audio assets or dependencies; pure Web Audio synthesis.

export function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// Contemplative D-Lydian space-documentary chord cycle (8s per chord, 32s loop)
export const COSMOS_CHORDS = [
  { name: 'Dmaj9', bass: 38, pad: [50, 57, 61, 66], arp: [66, 69, 73, 76, 78, 81] },
  { name: 'Bm9', bass: 35, pad: [47, 54, 57, 61], arp: [62, 66, 69, 73, 74, 78] },
  { name: 'Gmaj7#11', bass: 43, pad: [50, 55, 59, 66], arp: [66, 67, 71, 74, 78, 79] },
  { name: 'A6/9', bass: 45, pad: [49, 57, 59, 64], arp: [64, 69, 71, 73, 76, 81] }
];

export function createAudioEngine() {
  let ctx = null;
  let masterGain = null;
  let delayNode = null;
  let padOscs = [];
  let bassOsc = null;

  let enabled = false;
  let volume = 0.35;
  let simPaused = false;
  let chordIdx = 0;
  let lastArpIdx = -1;
  let chordTimer = null;
  let arpTimer = null;

  function initGraph() {
    if (ctx) return true;
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return false;

    try {
      ctx = new AC();
      const now = ctx.currentTime;

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-18, now);
      compressor.ratio.setValueAtTime(4, now);
      compressor.connect(ctx.destination);

      masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(0.0001, now);
      masterGain.connect(compressor);

      // Warm evolving cosmic pad with slow LFO lowpass sweep
      const padFilter = ctx.createBiquadFilter();
      padFilter.type = 'lowpass';
      padFilter.frequency.setValueAtTime(460, now);
      padFilter.Q.setValueAtTime(0.9, now);

      const padGain = ctx.createGain();
      padGain.gain.setValueAtTime(0.22, now);
      padFilter.connect(padGain);
      padGain.connect(masterGain);

      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(0.07, now);
      lfoGain.gain.setValueAtTime(240, now);
      lfo.connect(lfoGain);
      lfoGain.connect(padFilter.frequency);
      lfo.start(now);

      const firstChord = COSMOS_CHORDS[0];
      const types = ['triangle', 'sine', 'triangle', 'sine'];
      const detunes = [-4, 3, -2, 5];

      padOscs = firstChord.pad.map((midi, i) => {
        const osc = ctx.createOscillator();
        osc.type = types[i % types.length];
        osc.frequency.setValueAtTime(midiToFreq(midi), now);
        osc.detune.setValueAtTime(detunes[i % detunes.length], now);
        osc.connect(padFilter);
        osc.start(now);
        return osc;
      });

      // Pure sine sub-bass root foundation
      const subGain = ctx.createGain();
      subGain.gain.setValueAtTime(0.18, now);
      subGain.connect(masterGain);

      bassOsc = ctx.createOscillator();
      bassOsc.type = 'sine';
      bassOsc.frequency.setValueAtTime(midiToFreq(firstChord.bass), now);
      bassOsc.connect(subGain);
      bassOsc.start(now);

      // Spacious feedback delay bus for crystalline arpeggio plucks
      delayNode = ctx.createDelay(1.0);
      delayNode.delayTime.setValueAtTime(0.42, now);

      const delayFilter = ctx.createBiquadFilter();
      delayFilter.type = 'lowpass';
      delayFilter.frequency.setValueAtTime(1600, now);

      const feedbackGain = ctx.createGain();
      feedbackGain.gain.setValueAtTime(0.36, now);

      const delayWet = ctx.createGain();
      delayWet.gain.setValueAtTime(0.45, now);

      delayNode.connect(delayFilter);
      delayFilter.connect(feedbackGain);
      feedbackGain.connect(delayNode);
      delayFilter.connect(delayWet);
      delayWet.connect(masterGain);

      return true;
    } catch {
      ctx = null;
      return false;
    }
  }

  function glideToChord(chord) {
    if (!ctx || !bassOsc) return;
    try {
      const now = ctx.currentTime;
      const targetTime = now + 1.6;
      bassOsc.frequency.cancelScheduledValues(now);
      bassOsc.frequency.setValueAtTime(Math.max(20, bassOsc.frequency.value), now);
      bassOsc.frequency.exponentialRampToValueAtTime(midiToFreq(chord.bass), targetTime);

      padOscs.forEach((osc, i) => {
        const freq = midiToFreq(chord.pad[i % chord.pad.length]);
        osc.frequency.cancelScheduledValues(now);
        osc.frequency.setValueAtTime(Math.max(20, osc.frequency.value), now);
        osc.frequency.exponentialRampToValueAtTime(freq, targetTime);
      });
    } catch {}
  }

  function triggerArpNote() {
    if (!enabled || simPaused || !ctx || ctx.state !== 'running') return;
    // Leave occasional rests so the cosmic soundscape breathes while studying
    if (Math.random() < 0.25) return;

    try {
      const palette = COSMOS_CHORDS[chordIdx].arp;
      let pick = Math.floor(Math.random() * palette.length);
      if (pick === lastArpIdx && palette.length > 1) {
        pick = (pick + 1) % palette.length;
      }
      lastArpIdx = pick;

      const freq = midiToFreq(palette[pick]);
      const now = ctx.currentTime;

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.085, now + 0.08);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 2.45);
      env.connect(masterGain);
      if (delayNode) env.connect(delayNode);

      const fund = ctx.createOscillator();
      fund.type = 'sine';
      fund.frequency.setValueAtTime(freq, now);
      fund.connect(env);
      fund.start(now);
      fund.stop(now + 2.55);

      // Gentle crystalline octave harmonic shimmer
      const overtone = ctx.createOscillator();
      const overGain = ctx.createGain();
      overtone.type = 'sine';
      overtone.frequency.setValueAtTime(freq * 2, now);
      overGain.gain.setValueAtTime(0.24, now);
      overtone.connect(overGain);
      overGain.connect(env);
      overtone.start(now);
      overtone.stop(now + 1.4);
    } catch {}
  }

  function clearSchedulers() {
    if (chordTimer) { clearInterval(chordTimer); chordTimer = null; }
    if (arpTimer) { clearInterval(arpTimer); arpTimer = null; }
  }

  function start() {
    if (!initGraph()) return false;
    try {
      if (ctx.state === 'suspended') ctx.resume();
      enabled = true;
      const target = Math.max(0.0001, volume * 0.65);
      masterGain.gain.setTargetAtTime(target, ctx.currentTime, 0.7);
      clearSchedulers();
      chordTimer = setInterval(() => {
        chordIdx = (chordIdx + 1) % COSMOS_CHORDS.length;
        glideToChord(COSMOS_CHORDS[chordIdx]);
      }, 8000);
      arpTimer = setInterval(triggerArpNote, 1150);
      return true;
    } catch {
      return false;
    }
  }

  function stop() {
    enabled = false;
    clearSchedulers();
    if (ctx && masterGain) {
      try {
        masterGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.12);
      } catch {}
    }
  }

  function toggle() {
    if (enabled) stop();
    else start();
    return enabled;
  }

  function setVolume(v) {
    const num = Number(v);
    if (!Number.isFinite(num)) return;
    volume = Math.max(0, Math.min(1, num));
    if (enabled && ctx && masterGain) {
      try {
        masterGain.gain.setTargetAtTime(Math.max(0.0001, volume * 0.65), ctx.currentTime, 0.08);
      } catch {}
    }
  }

  function playUiClick(freq = 1200, duration = 0.04) {
    if (!enabled || !ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq * 0.45), now + duration);
      gain.gain.setValueAtTime(0.08 * Math.max(0.25, volume), now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.01);
    } catch {}
  }

  return {
    start,
    stop,
    toggle,
    setVolume,
    getVolume: () => volume,
    isEnabled: () => enabled,
    setSimPaused: (paused) => { simPaused = Boolean(paused); },
    playUiClick
  };
}
