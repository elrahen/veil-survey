// All sound is synthesised with WebAudio: no audio files, no network. Short
// oscillator pings mark a scan, a small chord lands a discovery, a low thud
// marks a rock strike, and a soft filtered noise loop hums while thrusting.

export function createAudio() {
  let context = null;
  let muted = false;
  let hum = null;

  function ensure() {
    if (context) return context;
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      context = new Ctor();
    } catch {
      context = null;
    }
    return context;
  }

  function tone(freq, seconds, type, gainValue, when = 0) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx) return;
    if (ctx.state === 'suspended') void ctx.resume();
    const start = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(gainValue, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + seconds + 0.05);
  }

  return {
    get muted() { return muted; },
    unlock() { ensure(); },
    toggleMute() {
      muted = !muted;
      if (muted) this.stopHum();
      return muted;
    },
    ping() { tone(1320, 0.35, 'sine', 0.05); tone(1980, 0.3, 'sine', 0.03, 0.12); },
    discovery() {
      tone(523, 0.5, 'triangle', 0.07);
      tone(659, 0.5, 'triangle', 0.07, 0.12);
      tone(784, 0.7, 'triangle', 0.08, 0.24);
      tone(1047, 0.8, 'sine', 0.05, 0.36);
    },
    thud() { tone(90, 0.25, 'sawtooth', 0.09); tone(60, 0.3, 'sine', 0.08, 0.02); },
    refuel() { tone(440, 0.18, 'sine', 0.03); },
    startHum() {
      if (muted || hum) return;
      const ctx = ensure();
      if (!ctx) return;
      if (ctx.state === 'suspended') void ctx.resume();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = 55;
      gain.gain.value = 0.018;
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      hum = { osc, gain };
    },
    stopHum() {
      if (!hum) return;
      try { hum.osc.stop(); } catch { /* already stopped */ }
      hum = null;
    },
  };
}
