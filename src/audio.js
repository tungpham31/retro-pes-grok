export class GameAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.crowdGain = null;
    this.crowdStarted = false;
  }

  ensure() {
    if (this.muted) return null;
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      this.ctx = new Ctx();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.crowdGain) this.crowdGain.gain.value = muted ? 0 : 0.035;
    if (!muted) this.ensure();
  }

  toggle() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  envGain(duration, peak = 0.2) {
    const ctx = this.ensure();
    if (!ctx) return null;
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    gain.connect(ctx.destination);
    return { ctx, gain, now };
  }

  tone(freq, duration, type = 'square', peak = 0.08) {
    const pack = this.envGain(duration, peak);
    if (!pack) return;
    const osc = pack.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, pack.now);
    osc.connect(pack.gain);
    osc.start(pack.now);
    osc.stop(pack.now + duration + 0.02);
  }

  noise(duration, peak = 0.12, hp = 800) {
    const ctx = this.ensure();
    if (!ctx) return;
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * duration), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = hp;
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(peak, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
  }

  menu() {
    this.tone(660, 0.07, 'square', 0.05);
  }

  confirm() {
    this.tone(520, 0.08, 'square', 0.05);
    setTimeout(() => this.tone(780, 0.1, 'square', 0.05), 70);
  }

  whistle(long = false) {
    const ctx = this.ensure();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    const dur = long ? 0.55 : 0.22;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(2100, now);
    osc.frequency.linearRampToValueAtTime(long ? 1800 : 2400, now + dur);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.09, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  kick(power = 0.5) {
    this.noise(0.08 + power * 0.05, 0.08 + power * 0.08, 400);
    this.tone(140 + power * 40, 0.07, 'triangle', 0.05);
  }

  bounce() {
    this.tone(180, 0.05, 'triangle', 0.03);
  }

  crowdBurst() {
    this.noise(0.7, 0.12, 300);
    this.tone(220, 0.4, 'sawtooth', 0.02);
  }

  goal() {
    this.crowdBurst();
    this.tone(392, 0.18, 'square', 0.05);
    setTimeout(() => this.tone(523, 0.18, 'square', 0.05), 120);
    setTimeout(() => this.tone(659, 0.28, 'square', 0.06), 240);
  }

  startCrowd() {
    const ctx = this.ensure();
    if (!ctx || this.crowdStarted) return;
    this.crowdStarted = true;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * 0.6;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 700;
    filter.Q.value = 0.6;
    this.crowdGain = ctx.createGain();
    this.crowdGain.gain.value = this.muted ? 0 : 0.035;
    src.connect(filter);
    filter.connect(this.crowdGain);
    this.crowdGain.connect(ctx.destination);
    src.start();
  }

  setCrowdExcitement(level) {
    if (!this.crowdGain || this.muted) return;
    this.crowdGain.gain.value = 0.03 + Math.min(0.08, level * 0.08);
  }
}
