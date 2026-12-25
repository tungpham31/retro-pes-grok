export class GameAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.unlocked = false;
    this.master = null;
    this.crowdGain = null;
    this.crowdFilter = null;
    this.crowdStarted = false;
    this.roarUntil = 0;
    this.swell = 0;
    this.noiseBuf = null;
  }

  ensure() {
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 1;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    this.unlocked = this.ctx.state === 'running' || this.unlocked;
    return this.ctx;
  }

  unlock() {
    const ctx = this.ensure();
    if (!ctx) return;
    this.unlocked = true;
    if (!this.crowdStarted) this.startCrowd();
  }

  dest() {
    return this.master || this.ctx?.destination;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 1;
    if (!muted) this.ensure();
  }

  toggle() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  makeNoise(seconds = 1.4) {
    const ctx = this.ctx;
    if (this.noiseBuf && this.noiseBuf.duration >= seconds - 0.01) return this.noiseBuf;
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      last = last * 0.86 + white * 0.14;
      data[i] = last * 0.72 + white * 0.28;
    }
    this.noiseBuf = buffer;
    return buffer;
  }

  envGain(duration, peak = 0.2) {
    const ctx = this.ensure();
    if (!ctx || this.muted) return null;
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    gain.connect(this.dest());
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

  noiseBurst(duration, peak = 0.12, type = 'highpass', freq = 800, q = 0.7) {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    const src = ctx.createBufferSource();
    src.buffer = this.makeNoise(Math.max(0.2, duration + 0.05));
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = q;
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(peak, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.dest());
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  menu() {
    this.tone(660, 0.07, 'square', 0.05);
  }

  confirm() {
    this.tone(520, 0.08, 'square', 0.05);
    setTimeout(() => this.tone(780, 0.1, 'square', 0.05), 70);
  }

  whistle(kind = false) {
    if (kind === 'double' || kind === 2) {
      this.whistleOnce(false);
      setTimeout(() => this.whistleOnce(false), 210);
      return;
    }
    if (kind === 'triple' || kind === 3) {
      this.whistleOnce(false);
      setTimeout(() => this.whistleOnce(false), 200);
      setTimeout(() => this.whistleOnce(true), 420);
      return;
    }
    this.whistleOnce(kind === true || kind === 'long');
  }

  whistleOnce(long = false) {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    const now = ctx.currentTime;
    const dur = long ? 0.62 : 0.24;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.exponentialRampToValueAtTime(0.11, now + 0.018);
    master.gain.setValueAtTime(0.11, now + dur * 0.62);
    master.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    master.connect(this.dest());

    const makePipe = (freq, delay, peak) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.linearRampToValueAtTime(freq * (long ? 0.92 : 1.08), now + dur);
      lfo.type = 'sine';
      lfo.frequency.value = 18 + delay * 40;
      lfoGain.gain.value = 28;
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      gain.gain.value = peak;
      osc.connect(gain);
      gain.connect(master);
      osc.start(now + delay);
      lfo.start(now + delay);
      osc.stop(now + dur + 0.03);
      lfo.stop(now + dur + 0.03);
    };
    makePipe(2140, 0, 0.72);
    makePipe(2860, 0.012, 0.48);
    this.noiseBurst(0.05, 0.03, 'bandpass', 3200, 2.4);
  }

  kick(power = 0.5, kind = 'pass') {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    const now = ctx.currentTime;
    const shot = kind === 'shot' || kind === 'volley';
    const loft = kind === 'loft' || kind === 'through';
    const peak = kind === 'volley'
      ? 0.18 + power * 0.1
      : shot ? 0.16 + power * 0.12 : loft ? 0.11 + power * 0.06 : 0.08 + power * 0.05;
    const thud = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thud.type = 'sine';
    const base = kind === 'volley' ? 92 : shot ? 78 : loft ? 96 : 118;
    thud.frequency.setValueAtTime(base + power * 28, now);
    thud.frequency.exponentialRampToValueAtTime(kind === 'volley' ? 38 : shot ? 42 : 58, now + (shot ? 0.16 : 0.09));
    thudGain.gain.setValueAtTime(0.0001, now);
    thudGain.gain.exponentialRampToValueAtTime(peak, now + 0.006);
    thudGain.gain.exponentialRampToValueAtTime(0.0001, now + (shot ? 0.18 : 0.1));
    thud.connect(thudGain);
    thudGain.connect(this.dest());
    thud.start(now);
    thud.stop(now + 0.2);

    const click = ctx.createOscillator();
    const clickGain = ctx.createGain();
    click.type = 'triangle';
    click.frequency.setValueAtTime(shot ? 210 : 260, now);
    clickGain.gain.setValueAtTime(shot ? 0.05 : 0.03, now);
    clickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
    click.connect(clickGain);
    clickGain.connect(this.dest());
    click.start(now);
    click.stop(now + 0.06);

    this.noiseBurst(shot ? 0.09 : 0.055, shot ? 0.1 : 0.055, 'lowpass', shot ? 900 : 1400, 0.8);
    if (kind === 'volley') this.noiseBurst(0.05, 0.08, 'highpass', 1600, 1.2);
    if (shot) this.swellCrowd(0.55 + power * 0.35);
  }

  header(power = 0.45) {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    const now = ctx.currentTime;
    const thud = ctx.createOscillator();
    const gain = ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(148 + power * 30, now);
    thud.frequency.exponentialRampToValueAtTime(72, now + 0.09);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.11 + power * 0.06, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    thud.connect(gain);
    gain.connect(this.dest());
    thud.start(now);
    thud.stop(now + 0.13);
    this.noiseBurst(0.05, 0.05, 'bandpass', 780, 1.1);
  }

  parry() {
    this.noiseBurst(0.07, 0.09, 'highpass', 1400, 1.4);
    this.tone(210, 0.06, 'triangle', 0.04);
    this.swellCrowd(0.62);
  }

  bounce() {
    this.tone(168, 0.045, 'triangle', 0.028);
  }

  post() {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    const now = ctx.currentTime;
    const freqs = [1860, 2470, 3120, 980];
    freqs.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = i === 0 || i === 3 ? 'square' : 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.68, now + 0.28);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(i === 0 ? 0.09 : i === 3 ? 0.05 : 0.04, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
      osc.connect(gain);
      gain.connect(this.dest());
      osc.start(now);
      osc.stop(now + 0.36);
    });
    this.noiseBurst(0.1, 0.08, 'highpass', 1800, 1.1);
    this.gasp();
    this.swellCrowd(0.82);
  }

  gasp() {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    this.noiseBurst(0.42, 0.07, 'bandpass', 720, 0.7);
    this.noiseBurst(0.28, 0.045, 'highpass', 1400, 0.8);
    if (this.crowdGain) {
      const now = ctx.currentTime;
      this.crowdGain.gain.setTargetAtTime(this.muted ? 0 : 0.11, now, 0.05);
      this.crowdGain.gain.setTargetAtTime(this.muted ? 0 : 0.04, now + 0.38, 0.22);
    }
  }

  tension(level = 0.4) {
    this.swellCrowd(0.08 + level * 0.18);
    if (this.crowdFilter && this.ctx) {
      this.crowdFilter.frequency.setTargetAtTime(720 + level * 520, this.ctx.currentTime, 0.16);
    }
  }

  net() {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    this.noiseBurst(0.22, 0.11, 'bandpass', 2400, 0.55);
    this.noiseBurst(0.34, 0.07, 'highpass', 1400, 0.4);
    this.tone(420, 0.08, 'triangle', 0.02);
  }

  crowdBurst() {
    this.roar(1.1);
  }

  roar(seconds = 2.4) {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    this.roarUntil = ctx.currentTime + seconds;
    this.swell = 1;
    if (this.crowdGain) {
      const now = ctx.currentTime;
      this.crowdGain.gain.cancelScheduledValues(now);
      this.crowdGain.gain.setTargetAtTime(0.16, now, 0.08);
      this.crowdGain.gain.setTargetAtTime(0.07, now + seconds * 0.55, 0.45);
    }
    if (this.crowdFilter) {
      this.crowdFilter.frequency.setTargetAtTime(1400, ctx.currentTime, 0.1);
    }
    this.noiseBurst(Math.min(1.4, seconds), 0.08, 'bandpass', 900, 0.5);
  }

  goal() {
    this.net();
    this.roar(3.2);
    this.tone(392, 0.16, 'square', 0.045);
    setTimeout(() => this.tone(523, 0.16, 'square', 0.045), 110);
    setTimeout(() => this.tone(659, 0.26, 'square', 0.05), 230);
  }

  startCrowd() {
    const ctx = this.ensure();
    if (!ctx || this.crowdStarted) return;
    this.crowdStarted = true;
    const src = ctx.createBufferSource();
    src.buffer = this.makeNoise(2.4);
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 680;
    filter.Q.value = 0.55;
    const low = ctx.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = 1800;
    this.crowdFilter = filter;
    this.crowdGain = ctx.createGain();
    this.crowdGain.gain.value = this.muted ? 0 : 0.038;
    src.connect(filter);
    filter.connect(low);
    low.connect(this.crowdGain);
    this.crowdGain.connect(this.dest());
    src.start();
  }

  swellCrowd(amount = 0.4) {
    this.swell = Math.min(1, this.swell + amount);
  }

  setCrowdExcitement(level) {
    if (!this.crowdGain || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.swell = Math.max(0, this.swell - 0.012);
    const roaring = now < this.roarUntil;
    const target = roaring
      ? 0.12 + Math.min(0.05, level * 0.04)
      : 0.032 + Math.min(0.07, level * 0.055) + this.swell * 0.05;
    this.crowdGain.gain.setTargetAtTime(this.muted ? 0 : target, now, 0.18);
    if (this.crowdFilter) {
      const freq = roaring ? 1250 : 640 + level * 420 + this.swell * 280;
      this.crowdFilter.frequency.setTargetAtTime(freq, now, 0.22);
    }
  }
}
