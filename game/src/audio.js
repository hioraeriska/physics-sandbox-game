// Tiny synth sounds for Wreckworks: everything is generated with WebAudio,
// so the game ships no sound files at all.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this._lastThud = 0;
  }

  ensure() {
    if (!this.ctx) {
      try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { this.ctx = null; }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  _tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  _noise(dur, vol, lowpass) {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = lowpass;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter).connect(gain).connect(this.ctx.destination);
    src.start(t);
  }

  thud(strength) {
    const now = performance.now();
    if (now - this._lastThud < 70) return; // don't machine-gun the speaker
    this._lastThud = now;
    this._tone(90 + Math.min(60, strength * 4), 0.12, 'sine', Math.min(0.25, 0.06 + strength * 0.015), 45);
    this._noise(0.08, Math.min(0.2, strength * 0.012), 500);
  }

  crack() { this._noise(0.09, 0.22, 2400); this._tone(320, 0.07, 'square', 0.08, 140); }

  pop() { this._tone(520, 0.09, 'triangle', 0.16, 880); }

  boom() {
    this._noise(0.5, 0.5, 900);
    this._tone(70, 0.45, 'sine', 0.4, 28);
  }

  bell() {
    this._tone(1240, 0.7, 'sine', 0.22, 1230);
    this._tone(1860, 0.5, 'sine', 0.1, 1850);
  }

  win() {
    [523, 659, 784, 1046].forEach((f, i) => {
      setTimeout(() => this._tone(f, 0.22, 'triangle', 0.2), i * 110);
    });
  }

  click() { this._tone(700, 0.05, 'square', 0.07, 900); }
}
