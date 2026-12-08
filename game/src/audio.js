// Synthesised sound effects for Comet Cup Soccer, built with the Web Audio API.
// No audio files are loaded: every sound is an oscillator or filtered noise
// shaped in code, so the game stays a set of plain static files.

export class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  /** Create (or resume) the audio context. Call from a user gesture. */
  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  _tone(freqFrom, freqTo, seconds, type, gain) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqTo), t + seconds);
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    osc.connect(amp).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + seconds + 0.02);
  }

  _noise(seconds, gain, filterFreq) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * seconds));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.8;
    const amp = this.ctx.createGain();
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    src.connect(filter).connect(amp).connect(this.ctx.destination);
    src.start(t);
  }

  /** Short thump when a foot meets the ball. */
  kick(power = 1) {
    this._tone(150, 55, 0.12, 'sine', 0.35 * power);
    this._noise(0.06, 0.12 * power, 900);
  }

  /** Soft tap for a pass. */
  pass() {
    this._tone(220, 110, 0.08, 'triangle', 0.18);
  }

  /** Referee whistle: one blast, or two for full time. */
  whistle(blasts = 1) {
    for (let i = 0; i < blasts; i++) {
      const delay = i * 0.45;
      setTimeout(() => this._tone(2350, 2250, 0.32, 'square', 0.07), delay * 1000);
    }
  }

  /** Crowd roar after a goal: rising filtered noise with a little cheer. */
  cheer() {
    this._noise(1.6, 0.5, 700);
    this._tone(523, 784, 0.5, 'triangle', 0.08);
    this._tone(659, 988, 0.5, 'triangle', 0.06);
  }

  /** Click on the title screen. */
  click() {
    this._tone(660, 660, 0.05, 'square', 0.08);
  }
}
