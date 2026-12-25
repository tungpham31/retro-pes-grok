const MUSIC_KEY = 'ubunbun-music';
const SFX_KEY = 'ubunbun-sfx';

function readFlag(key, fallback = true) {
  try {
    const raw = localStorage.getItem(key);
    if (raw == null) return fallback;
    return raw !== '0' && raw !== 'off' && raw !== 'false';
  } catch {
    return fallback;
  }
}

function writeFlag(key, on) {
  try {
    localStorage.setItem(key, on ? '1' : '0');
  } catch {
    // Ignore private-mode storage failures.
  }
}

export class GameAudio {
  constructor() {
    this.ctx = null;
    this.sfxOn = readFlag(SFX_KEY, true);
    this.musicOn = readFlag(MUSIC_KEY, true);
    this.muted = !this.sfxOn;
    this.unlocked = false;
    this.master = null;
    this.sfxGain = null;
    this.musicGain = null;
    this.crowdGain = null;
    this.crowdFilter = null;
    this.crowdStarted = false;
    this.roarUntil = 0;
    this.swell = 0;
    this.noiseBuf = null;
    this.menuWanted = false;
    this.menuPlaying = false;
    this.menuTimer = 0;
    this.menuStep = 0;
    this.menuNext = 0;
  }

  ensure() {
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 1;
      this.master.connect(this.ctx.destination);
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxOn ? 1 : 0;
      this.sfxGain.connect(this.master);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.0001;
      this.musicGain.connect(this.master);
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
    if (this.menuWanted) this.startMenuMusic();
  }

  dest() {
    return this.sfxGain || this.master || this.ctx?.destination;
  }

  setSfx(on) {
    this.sfxOn = !!on;
    this.muted = !this.sfxOn;
    writeFlag(SFX_KEY, this.sfxOn);
    if (this.sfxGain) this.sfxGain.gain.value = this.sfxOn ? 1 : 0;
    if (this.crowdGain && this.ctx) {
      this.crowdGain.gain.setTargetAtTime(this.sfxOn ? 0.038 : 0, this.ctx.currentTime, 0.05);
    }
    if (this.sfxOn) this.ensure();
  }

  setMusic(on) {
    this.musicOn = !!on;
    writeFlag(MUSIC_KEY, this.musicOn);
    if (!this.musicOn) this.stopMenuMusic(true);
    else if (this.menuWanted) this.startMenuMusic();
  }

  toggleSfx() {
    this.setSfx(!this.sfxOn);
    return this.sfxOn;
  }

  toggleMusic() {
    this.setMusic(!this.musicOn);
    return this.musicOn;
  }

  setMuted(muted) {
    this.setSfx(!muted);
  }

  toggle() {
    this.toggleSfx();
    return this.muted;
  }

  setMenuWanted(on) {
    this.menuWanted = !!on;
    if (this.menuWanted) this.startMenuMusic();
    else this.fadeMenuMusic();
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

  fanfare() {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    const now = ctx.currentTime;
    const notes = [392.0, 523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = i === notes.length - 1 ? 'triangle' : 'square';
      osc.frequency.setValueAtTime(freq, now + i * 0.11);
      gain.gain.setValueAtTime(0.0001, now + i * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.07, now + i * 0.11 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.11 + 0.42);
      osc.connect(gain);
      gain.connect(this.dest());
      osc.start(now + i * 0.11);
      osc.stop(now + i * 0.11 + 0.46);
    });
    this.swellCrowd(0.95);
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
    const shot = kind === 'shot' || kind === 'volley' || kind === 'finesse' || kind === 'knuckle';
    const loft = kind === 'loft' || kind === 'through' || kind === 'chip';
    const peak = kind === 'volley'
      ? 0.18 + power * 0.1
      : kind === 'chip' ? 0.09 + power * 0.05
      : kind === 'finesse' ? 0.13 + power * 0.08
      : kind === 'knuckle' ? 0.2 + power * 0.12
      : shot ? 0.16 + power * 0.12 : loft ? 0.11 + power * 0.06 : 0.08 + power * 0.05;
    const thud = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thud.type = 'sine';
    const base = kind === 'volley' ? 92 : kind === 'chip' ? 124 : kind === 'finesse' ? 86 : kind === 'knuckle' ? 64 : shot ? 78 : loft ? 96 : 118;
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
    if (kind === 'chip') this.noiseBurst(0.07, 0.045, 'highpass', 2100, 1.4);
    if (kind === 'knuckle') {
      this.noiseBurst(0.16, 0.14, 'lowpass', 420, 0.7);
      this.noiseBurst(0.08, 0.09, 'highpass', 1800, 1.6);
      const crack = ctx.createOscillator();
      const crackGain = ctx.createGain();
      crack.type = 'sawtooth';
      crack.frequency.setValueAtTime(92, now);
      crack.frequency.exponentialRampToValueAtTime(28, now + 0.22);
      crackGain.gain.setValueAtTime(0.0001, now);
      crackGain.gain.exponentialRampToValueAtTime(0.12, now + 0.008);
      crackGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
      crack.connect(crackGain);
      crackGain.connect(this.dest());
      crack.start(now);
      crack.stop(now + 0.26);
    }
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

  bootDrag() {
    this.noiseBurst(0.07, 0.11, 'bandpass', 620, 1.35);
    this.tone(148, 0.07, 'triangle', 0.03);
  }

  fingertip() {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    const now = ctx.currentTime;
    const slap = ctx.createOscillator();
    const gain = ctx.createGain();
    slap.type = 'square';
    slap.frequency.setValueAtTime(1860, now);
    slap.frequency.exponentialRampToValueAtTime(420, now + 0.055);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.09, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
    slap.connect(gain);
    gain.connect(this.dest());
    slap.start(now);
    slap.stop(now + 0.08);
    this.noiseBurst(0.045, 0.07, 'highpass', 2400, 1.8);
    this.tone(980, 0.035, 'triangle', 0.035);
    this.swellCrowd(0.78);
  }

  bounce() {
    this.tone(168, 0.045, 'triangle', 0.028);
  }

  post() {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    const now = ctx.currentTime;
    const freqs = [2140, 2860, 3410, 1280, 760];
    freqs.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = i === 0 || i === 3 ? 'square' : i === 4 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.61, now + 0.32);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(i === 0 ? 0.11 : i === 4 ? 0.06 : 0.045, now + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);
      osc.connect(gain);
      gain.connect(this.dest());
      osc.start(now);
      osc.stop(now + 0.4);
    });
    this.noiseBurst(0.08, 0.11, 'highpass', 2400, 1.4);
    this.noiseBurst(0.16, 0.06, 'bandpass', 980, 2.2);
    this.ooh();
    this.swellCrowd(0.88);
  }

  gasp() {
    this.ooh(0.42);
  }

  heelTap() {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    const now = ctx.currentTime;
    const tap = ctx.createOscillator();
    const gain = ctx.createGain();
    tap.type = 'triangle';
    tap.frequency.setValueAtTime(420, now);
    tap.frequency.exponentialRampToValueAtTime(168, now + 0.055);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.07, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
    tap.connect(gain);
    gain.connect(this.dest());
    tap.start(now);
    tap.stop(now + 0.08);
    this.noiseBurst(0.035, 0.045, 'bandpass', 980, 1.4);
  }

  ooh(seconds = 0.58) {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    this.noiseBurst(seconds, 0.08, 'bandpass', 640, 0.62);
    this.noiseBurst(seconds * 0.7, 0.05, 'highpass', 1280, 0.75);
    this.tone(196, seconds * 0.55, 'sine', 0.018);
    if (this.crowdGain) {
      const now = ctx.currentTime;
      this.crowdGain.gain.setTargetAtTime(this.sfxOn ? 0.125 : 0, now, 0.06);
      this.crowdGain.gain.setTargetAtTime(this.sfxOn ? 0.042 : 0, now + seconds * 0.72, 0.28);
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
    this.noiseBurst(0.16, 0.14, 'bandpass', 2800, 0.72);
    this.noiseBurst(0.28, 0.09, 'highpass', 1800, 0.55);
    this.tone(510, 0.06, 'triangle', 0.028);
    this.tone(740, 0.04, 'sine', 0.016);
  }

  scuff() {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    this.noiseBurst(0.07, 0.09, 'highpass', 2400, 1.6);
    this.noiseBurst(0.11, 0.05, 'bandpass', 980, 0.9);
    this.tone(186, 0.05, 'triangle', 0.018);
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

  goal(home = true) {
    this.net();
    this.roar(3.2);
    if (home) this.goalHorn();
    else {
      this.tone(392, 0.16, 'square', 0.045);
      setTimeout(() => this.tone(523, 0.16, 'square', 0.045), 110);
      setTimeout(() => this.tone(659, 0.26, 'square', 0.05), 230);
    }
  }

  goalHorn() {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    const now = ctx.currentTime;
    const notes = [196.0, 246.94, 293.66, 392.0, 493.88];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc2.type = 'square';
      osc.frequency.setValueAtTime(freq, now + i * 0.07);
      osc2.frequency.setValueAtTime(freq * 2.01, now + i * 0.07);
      gain.gain.setValueAtTime(0.0001, now + i * 0.07);
      gain.gain.exponentialRampToValueAtTime(i === notes.length - 1 ? 0.07 : 0.045, now + i * 0.07 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.07 + (i === notes.length - 1 ? 0.72 : 0.28));
      osc.connect(gain);
      osc2.connect(gain);
      gain.connect(this.dest());
      osc.start(now + i * 0.07);
      osc2.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.78);
      osc2.stop(now + i * 0.07 + 0.78);
    });
    this.noiseBurst(0.42, 0.05, 'bandpass', 520, 0.7);
  }

  terraceChant(intensity = 0.4) {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    const heat = Math.max(0.15, Math.min(1, intensity));
    this.noiseBurst(0.08, 0.035 + heat * 0.03, 'bandpass', 1450, 1.1);
    this.noiseBurst(0.07, 0.028 + heat * 0.025, 'highpass', 2400, 0.9);
    this.tone(174 + heat * 18, 0.11, 'triangle', 0.012 + heat * 0.01);
    setTimeout(() => {
      if (!this.muted) this.tone(196 + heat * 12, 0.1, 'triangle', 0.01 + heat * 0.01);
    }, 140);
    this.swellCrowd(0.08 + heat * 0.12);
  }

  boxRoar(level = 0.6) {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    this.tension(Math.max(0.55, level));
    if (this.crowdGain) {
      const now = ctx.currentTime;
      this.crowdGain.gain.setTargetAtTime(this.sfxOn ? 0.09 + level * 0.05 : 0, now, 0.12);
    }
    if (this.crowdFilter) {
      this.crowdFilter.frequency.setTargetAtTime(980 + level * 420, ctx.currentTime, 0.14);
    }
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
    this.crowdGain.gain.value = this.sfxOn ? 0.038 : 0;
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
    this.swell = Math.max(0, this.swell - 0.008);
    const roaring = now < this.roarUntil;
    const heat = Math.max(0, Math.min(1, level));
    const target = roaring
      ? 0.12 + Math.min(0.05, heat * 0.04)
      : 0.03 + Math.min(0.085, heat * 0.07) + this.swell * 0.055;
    this.crowdGain.gain.setTargetAtTime(this.sfxOn ? target : 0, now, 0.28);
    if (this.crowdFilter) {
      const freq = roaring ? 1250 : 620 + heat * 480 + this.swell * 300;
      this.crowdFilter.frequency.setTargetAtTime(freq, now, 0.32);
    }
  }

  musicDest() {
    return this.musicGain || this.master || this.ctx?.destination;
  }

  pianoChord(freqs, when, dur = 1.55) {
    const ctx = this.ctx;
    if (!ctx || !this.musicGain) return;
    freqs.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      osc.type = 'sine';
      osc2.type = 'triangle';
      osc.frequency.setValueAtTime(freq, when);
      osc2.frequency.setValueAtTime(freq * 1.003, when);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1800, when);
      filter.frequency.exponentialRampToValueAtTime(720, when + dur);
      gain.gain.setValueAtTime(0.0001, when);
      gain.gain.exponentialRampToValueAtTime(0.045 - i * 0.004, when + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, when + dur);
      osc.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicDest());
      osc.start(when);
      osc2.start(when);
      osc.stop(when + dur + 0.04);
      osc2.stop(when + dur + 0.04);
    });
  }

  bassNote(freq, when, dur = 0.42) {
    const ctx = this.ctx;
    if (!ctx || !this.musicGain) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, when);
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(0.09, when + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    osc.connect(gain);
    gain.connect(this.musicDest());
    osc.start(when);
    osc.stop(when + dur + 0.03);
  }

  hatTick(when, open = false) {
    const ctx = this.ctx;
    if (!ctx || !this.musicGain) return;
    const src = ctx.createBufferSource();
    src.buffer = this.makeNoise(0.12);
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = open ? 5200 : 7400;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(open ? 0.028 : 0.018, when);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + (open ? 0.09 : 0.04));
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicDest());
    src.start(when);
    src.stop(when + 0.1);
  }

  kickPulse(when) {
    const ctx = this.ctx;
    if (!ctx || !this.musicGain) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(118, when);
    osc.frequency.exponentialRampToValueAtTime(46, when + 0.12);
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(0.11, when + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.16);
    osc.connect(gain);
    gain.connect(this.musicDest());
    osc.start(when);
    osc.stop(when + 0.18);
  }

  scheduleMenuBar(when) {
    const chords = [
      [261.63, 329.63, 392.0, 493.88],
      [220.0, 261.63, 329.63, 392.0],
      [174.61, 220.0, 261.63, 329.63],
      [196.0, 246.94, 293.66, 349.23],
    ];
    const bass = [65.41, 55.0, 43.65, 49.0];
    const bar = this.menuStep % 4;
    this.pianoChord(chords[bar], when, 1.72);
    this.bassNote(bass[bar], when, 0.46);
    this.bassNote(bass[bar] * 1.5, when + 0.92, 0.32);
    for (let i = 0; i < 8; i += 1) {
      const t = when + i * 0.23;
      this.hatTick(t, i % 4 === 2);
      if (i % 2 === 0) this.kickPulse(t);
    }
    this.menuStep += 1;
  }

  pumpMenuMusic() {
    if (!this.menuPlaying || !this.ctx || !this.musicOn) return;
    const look = this.ctx.currentTime + 0.28;
    while (this.menuNext < look) {
      this.scheduleMenuBar(this.menuNext);
      this.menuNext += 1.84;
    }
    this.menuTimer = window.setTimeout(() => this.pumpMenuMusic(), 90);
  }

  startMenuMusic() {
    if (!this.musicOn || !this.menuWanted) return;
    const ctx = this.ensure();
    if (!ctx || !this.unlocked) return;
    if (this.musicGain) {
      const now = ctx.currentTime;
      this.musicGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.setTargetAtTime(0.85, now, 0.18);
    }
    if (this.menuPlaying) return;
    this.menuPlaying = true;
    this.menuNext = ctx.currentTime + 0.04;
    this.pumpMenuMusic();
  }

  fadeMenuMusic() {
    if (this.musicGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.musicGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.setTargetAtTime(0.0001, now, 0.28);
    }
    window.setTimeout(() => {
      if (!this.menuWanted) this.stopMenuMusic(false);
    }, 700);
  }

  stopMenuMusic(immediate = false) {
    this.menuPlaying = false;
    if (this.menuTimer) {
      window.clearTimeout(this.menuTimer);
      this.menuTimer = 0;
    }
    if (this.musicGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.musicGain.gain.cancelScheduledValues(now);
      if (immediate) this.musicGain.gain.setValueAtTime(0.0001, now);
      else this.musicGain.gain.setTargetAtTime(0.0001, now, 0.12);
    }
  }
}
