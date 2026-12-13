// Every sound in Lantern Bay is synthesised live with WebAudio:
// water, reel clicks, the bite plip and a small harbour-bell chime for
// a landed fish. No audio files, no network. Audio starts on the first
// user gesture, as browsers require.

export class BayAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.reelTimer = 0;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume();
      return true;
    }
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return false;
    this.ctx = new Ctor();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.startWaterBed();
    return true;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  /** A slow filtered-noise wash so the bay never sounds dead. */
  startWaterBed() {
    const ctx = this.ctx;
    const length = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 420;
    const gain = ctx.createGain();
    gain.gain.value = 0.16;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.09;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.07;
    lfo.connect(lfoGain).connect(gain.gain);
    source.connect(filter).connect(gain).connect(this.master);
    source.start();
    lfo.start();
  }

  tone(freq, { type = "sine", dur = 0.18, vol = 0.2, slideTo = null, delay = 0 } = {}) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + dur);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(vol, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(gain).connect(this.master);
    osc.start(start);
    osc.stop(start + dur + 0.05);
  }

  noiseBurst({ dur = 0.25, vol = 0.25, freq = 900, q = 0.8, delay = 0 } = {}) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const start = ctx.currentTime + delay;
    const length = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = freq;
    filter.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    source.connect(filter).connect(gain).connect(this.master);
    source.start(start);
  }

  castWhoosh() {
    this.noiseBurst({ dur: 0.4, vol: 0.14, freq: 1400, q: 1.6 });
  }

  plop(big = false) {
    this.tone(big ? 210 : 320, { dur: 0.16, vol: 0.22, slideTo: 90 });
    this.noiseBurst({ dur: 0.18, vol: big ? 0.3 : 0.16, freq: 700 });
  }

  nibble() {
    this.tone(660, { type: "triangle", dur: 0.07, vol: 0.08 });
  }

  bite() {
    this.tone(880, { type: "triangle", dur: 0.12, vol: 0.24 });
    this.tone(1318, { type: "triangle", dur: 0.2, vol: 0.22, delay: 0.09 });
    this.plop(true);
  }

  hookSet() {
    this.noiseBurst({ dur: 0.12, vol: 0.2, freq: 2200, q: 2 });
    this.tone(440, { dur: 0.1, vol: 0.12, slideTo: 660 });
  }

  /** Ratchet clicks while reeling; call every frame with the tension. */
  reelTick(dt, tension, reeling) {
    if (!this.ctx || this.muted || !reeling) return;
    this.reelTimer -= dt;
    if (this.reelTimer <= 0) {
      this.reelTimer = 0.09 - Math.min(0.05, tension * 0.0005);
      this.tone(1500 + tension * 6, { type: "square", dur: 0.03, vol: 0.045 });
    }
  }

  lineSnap() {
    this.noiseBurst({ dur: 0.1, vol: 0.34, freq: 3200, q: 3 });
    this.tone(1200, { dur: 0.3, vol: 0.14, slideTo: 180 });
  }

  escaped() {
    this.tone(520, { type: "triangle", dur: 0.35, vol: 0.14, slideTo: 260 });
  }

  landed(rare = false) {
    const notes = rare ? [659, 880, 1108, 1318] : [587, 880, 1174];
    notes.forEach((freq, i) =>
      this.tone(freq, { type: "triangle", dur: 0.5, vol: 0.18, delay: i * 0.11 }));
    this.plop(true);
  }

  coins() {
    for (let i = 0; i < 5; i++) {
      this.tone(1900 + Math.random() * 900, { type: "square", dur: 0.06, vol: 0.05, delay: i * 0.05 });
    }
  }

  buy() {
    this.coins();
    this.tone(784, { type: "triangle", dur: 0.3, vol: 0.16, delay: 0.12 });
  }

  denied() {
    this.tone(196, { type: "triangle", dur: 0.22, vol: 0.14 });
  }

  gull() {
    this.tone(1150, { type: "sawtooth", dur: 0.28, vol: 0.03, slideTo: 820 });
  }

  /** A big fish breaking the surface beside the pier. */
  surfaceBreak() {
    this.noiseBurst({ dur: 0.35, vol: 0.3, freq: 560, q: 0.7 });
    this.tone(180, { dur: 0.22, vol: 0.16, slideTo: 80 });
  }
}
