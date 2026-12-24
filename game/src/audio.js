// SPDX-License-Identifier: MIT
// audio.js — original WebAudio soundscape: festival bells, crank creaks,
// tram bell, task chimes, footsteps and a soft dusk pad. No audio files.

export class AudioEngine {
  constructor() { this.ctx = null; this.master = null; }
  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.pad();
  }
  tone(freq, dur, type = 'sine', gain = 0.2, when = 0, glideTo = null) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator(), g = this.ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t);
    if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(this.master);
    osc.start(t); osc.stop(t + dur + 0.05);
  }
  noise(dur, gain = 0.12, freq = 800, when = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + when;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = freq; filter.Q.value = 0.8;
    const g = this.ctx.createGain(); g.gain.value = gain;
    src.connect(filter); filter.connect(g); g.connect(this.master);
    src.start(t);
  }
  pad() {
    // Slow festival-evening chord, two detuned triangles through a lowpass.
    const notes = [196, 246.9, 293.7, 392];
    for (const f of notes) {
      const osc = this.ctx.createOscillator(), g = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();
      osc.type = 'triangle'; osc.frequency.value = f;
      filter.type = 'lowpass'; filter.frequency.value = 720;
      g.gain.value = 0.016;
      const lfo = this.ctx.createOscillator(), lfoG = this.ctx.createGain();
      lfo.frequency.value = 0.07 + f / 4000; lfoG.gain.value = 0.007;
      lfo.connect(lfoG); lfoG.connect(g.gain);
      osc.connect(filter); filter.connect(g); g.connect(this.master);
      osc.start(); lfo.start();
    }
  }
  bell(big = false) {
    const base = big ? 392 : 587.3;
    for (const [mult, gain, dur] of [[1, 0.32, 2.6], [2.02, 0.16, 1.8], [2.74, 0.09, 1.2], [3.76, 0.05, 0.8]])
      this.tone(base * mult, dur, 'sine', gain);
  }
  chime() { [880, 1108.7, 1318.5].forEach((f, i) => this.tone(f, 0.9, 'sine', 0.14, i * 0.09)); }
  crankCreak() {
    this.noise(0.5, 0.1, 320);
    this.tone(98, 0.55, 'sawtooth', 0.045, 0, 73);
    this.tone(146.8, 0.4, 'triangle', 0.06, 0.12, 110);
  }
  tramBell() { this.tone(1568, 0.5, 'sine', 0.13); this.tone(1568, 0.5, 'sine', 0.13, 0.22); }
  coin() { this.tone(1318.5, 0.16, 'square', 0.05); this.tone(1760, 0.3, 'square', 0.045, 0.07); }
  step() { this.noise(0.07, 0.035, 500 + Math.random() * 250); }
  splash() { this.noise(0.35, 0.07, 900); }
  fanfare() {
    [523.3, 659.3, 784, 1046.5].forEach((f, i) => this.tone(f, 1.1, 'triangle', 0.16, i * 0.13));
    this.bell(true);
  }
}
