// Synthesised sound only: every effect is built with WebAudio oscillators.
// No audio files are loaded, so the game makes no network request.
export function createAudio() {
  const audio = { ctx: null, muted: false, thrustGain: null, thrustOsc: null };
  audio.ensure = () => {
    if (!audio.ctx) {
      try {
        const Ctor = window.AudioContext || window.webkitAudioContext;
        audio.ctx = new Ctor();
        const osc = audio.ctx.createOscillator();
        const gain = audio.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.value = 52;
        gain.gain.value = 0;
        osc.connect(gain).connect(audio.ctx.destination);
        osc.start();
        audio.thrustOsc = osc;
        audio.thrustGain = gain;
      } catch (err) { audio.ctx = null; }
    }
    if (audio.ctx && audio.ctx.state === 'suspended') audio.ctx.resume();
    return audio.ctx;
  };
  audio.tone = (freq, dur, type, vol, when = 0, slideTo = null) => {
    if (audio.muted || !audio.ensure()) return;
    const t = audio.ctx.currentTime + when;
    const osc = audio.ctx.createOscillator();
    const gain = audio.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(audio.ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  };
  audio.scanPing = () => audio.tone(880, 0.35, 'sine', 0.12, 0, 1320);
  audio.discoveryChord = () => {
    audio.tone(523, 0.5, 'triangle', 0.14);
    audio.tone(659, 0.5, 'triangle', 0.12, 0.09);
    audio.tone(784, 0.7, 'triangle', 0.13, 0.18);
  };
  audio.hitThud = () => audio.tone(90, 0.22, 'square', 0.14, 0, 45);
  audio.refuelBlip = () => audio.tone(660, 0.12, 'sine', 0.07);
  audio.setThrust = (on) => {
    if (!audio.ctx || !audio.thrustGain) return;
    const target = audio.muted || !on ? 0 : 0.035;
    audio.thrustGain.gain.setTargetAtTime(target, audio.ctx.currentTime, 0.08);
  };
  audio.toggleMute = () => {
    audio.muted = !audio.muted;
    audio.setThrust(false);
    return audio.muted;
  };
  return audio;
}
