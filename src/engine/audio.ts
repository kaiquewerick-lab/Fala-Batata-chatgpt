// Áudio 100% sintetizado (WebAudio): efeitos, música ambiente adaptativa e torcida — sem arquivos externos.
export type Sfx = "click" | "hover" | "back" | "buy" | "error" | "reward" | "kick" | "pass" | "wall" | "hit" | "dash" | "goal" | "whistle" | "count" | "go" | "win" | "lose" | "emote" | "notify" | "post" | "save";
const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

class AudioEngine {
  ctx: AudioContext | null = null;
  private master!: GainNode; private musicGain!: GainNode; private sfxGain!: GainNode; private crowdGain!: GainNode; private crowdBase = 0.15;
  vol = { music: 0.5, sfx: 0.8, crowd: 0.6 };
  private mode: "none" | "menu" | "game" = "none";
  private timer: ReturnType<typeof setInterval> | null = null;
  private step = 0; private nextT = 0; private noiseBuf: AudioBuffer | null = null;

  init() {
    if (typeof window === "undefined") return;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain(); this.master.gain.value = 0.9; this.master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain(); this.sfxGain = this.ctx.createGain(); this.crowdGain = this.ctx.createGain();
      this.musicGain.connect(this.master); this.sfxGain.connect(this.master); this.crowdGain.connect(this.master);
      const len = this.ctx.sampleRate * 2, buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
      this.applyVol();
      this.startCrowd();
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
  }
  setVolumes(music: number, sfx: number, crowd: number) { this.vol = { music, sfx, crowd }; this.applyVol(); }
  private applyVol() { if (!this.ctx) return; this.musicGain.gain.value = this.vol.music * 0.5; this.sfxGain.gain.value = this.vol.sfx; this.crowdGain.gain.value = this.vol.crowd * (this.mode === "game" ? 1 : 0); }

  private startCrowd() {
    const c = this.ctx!;
    const src = c.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
    const bp = c.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 700; bp.Q.value = 0.4;
    const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 2200;
    const g = c.createGain(); g.gain.value = this.crowdBase;
    const lfo = c.createOscillator(); lfo.frequency.value = 0.13; const lg = c.createGain(); lg.gain.value = 0.06; lfo.connect(lg); lg.connect(g.gain); lfo.start();
    src.connect(bp); bp.connect(lp); lp.connect(g); g.connect(this.crowdGain); src.start();
    (this as unknown as { crowdNode: GainNode }).crowdNode = g;
  }
  cheer(amount = 1) {
    if (!this.ctx) return;
    const g = (this as unknown as { crowdNode: GainNode }).crowdNode, t = this.ctx.currentTime;
    g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0.55 * amount, t + 0.3); g.gain.linearRampToValueAtTime(this.crowdBase, t + 3.8);
  }

  private tone(f: number, dur: number, type: OscillatorType = "sine", vol = 0.3, slideTo?: number, delay = 0, dest?: AudioNode) {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest ?? this.sfxGain); o.start(t); o.stop(t + dur + 0.05);
  }
  private noise(dur: number, vol = 0.3, freq = 1000, type: BiquadFilterType = "lowpass", delay = 0, sweepTo?: number) {
    const c = this.ctx; if (!c || !this.noiseBuf) return;
    const t = c.currentTime + delay, s = c.createBufferSource(); s.buffer = this.noiseBuf;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.sfxGain); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  sfx(n: Sfx, v = 1) {
    if (!this.ctx || this.vol.sfx <= 0) return;
    switch (n) {
      case "click": this.tone(660, 0.07, "triangle", 0.25 * v, 880); break;
      case "hover": this.tone(900, 0.03, "sine", 0.06 * v); break;
      case "back": this.tone(500, 0.1, "triangle", 0.2 * v, 320); break;
      case "buy": [988, 1319, 1568, 1976].forEach((f, i) => this.tone(f, 0.18, "triangle", 0.22, undefined, i * 0.07)); this.noise(0.4, 0.05, 6000, "highpass", 0.1); break;
      case "error": this.tone(200, 0.2, "square", 0.15, 110); break;
      case "reward": [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.28, "triangle", 0.2, undefined, i * 0.08)); break;
      case "kick": this.tone(160 * (0.8 + 0.4 * v), 0.14, "sine", 0.5 * Math.min(1, v), 45); this.noise(0.06, 0.25 * v, 1800); break;
      case "pass": this.tone(240, 0.12, "sine", 0.3, 100); this.noise(0.04, 0.1, 1200); break;
      case "wall": this.tone(320, 0.08, "triangle", 0.15 * v, 180); this.noise(0.05, 0.1 * v, 2500); break;
      case "hit": this.tone(110, 0.16, "sine", 0.4 * v, 45); this.noise(0.08, 0.3 * v, 900); break;
      case "dash": this.noise(0.28, 0.28, 400, "bandpass", 0, 3200); break;
      case "post": this.tone(1250, 0.5, "triangle", 0.25, 1100); this.tone(1880, 0.35, "sine", 0.12); this.noise(0.06, 0.2, 5000, "highpass"); break;
      case "save": this.tone(500, 0.12, "triangle", 0.3, 800); break;
      case "goal": this.tone(233, 0.9, "sawtooth", 0.22, 233); this.tone(349, 0.9, "sawtooth", 0.18); this.tone(466, 0.9, "sawtooth", 0.14); [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.4, "triangle", 0.22, undefined, 0.5 + i * 0.1)); this.cheer(1); break;
      case "whistle": { const c = this.ctx; const t = c.currentTime; const o = c.createOscillator(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain(); o.type = "sine"; o.frequency.value = 2900; l.frequency.value = 38; lg.gain.value = 120; l.connect(lg); lg.connect(o.frequency); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.02); g.gain.setValueAtTime(0.25, t + 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.62); o.connect(g); g.connect(this.sfxGain); o.start(t); l.start(t); o.stop(t + 0.7); l.stop(t + 0.7); break; }
      case "count": this.tone(880, 0.14, "square", 0.12); break;
      case "go": this.tone(1320, 0.35, "square", 0.14); break;
      case "win": [523, 659, 784, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.3, "triangle", 0.25, undefined, i * 0.14)); this.cheer(1); break;
      case "lose": [392, 349, 311, 262].forEach((f, i) => this.tone(f, 0.4, "triangle", 0.2, undefined, i * 0.2)); break;
      case "emote": this.tone(700, 0.12, "sine", 0.2, 1100); break;
      case "notify": this.tone(880, 0.1, "triangle", 0.2); this.tone(1175, 0.18, "triangle", 0.2, undefined, 0.1); break;
    }
  }

  // ------------------------------------------------------------------ música
  startMusic(mode: "menu" | "game") {
    if (!this.ctx) return;
    if (this.mode === mode && this.timer) return;
    this.stopMusic();
    this.mode = mode; this.step = 0; this.nextT = this.ctx.currentTime + 0.1;
    this.crowdGain.gain.value = this.vol.crowd * (mode === "game" ? 1 : 0);
    this.timer = setInterval(() => this.schedule(), 40);
  }
  stopMusic() { if (this.timer) clearInterval(this.timer); this.timer = null; this.mode = "none"; }
  private schedule() {
    const c = this.ctx; if (!c) return;
    const bpm = this.mode === "game" ? 126 : 92, dur = 60 / bpm / 4;
    while (this.nextT < c.currentTime + 0.2) { this.play(this.step, this.nextT, dur); this.step++; this.nextT += dur; }
  }
  private mt(f: number, t: number, d: number, type: OscillatorType, vol: number, lp = 3000) {
    const c = this.ctx!; const o = c.createOscillator(), g = c.createGain(), fl = c.createBiquadFilter();
    o.type = type; o.frequency.value = f; fl.type = "lowpass"; fl.frequency.value = lp;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(fl); fl.connect(g); g.connect(this.musicGain); o.start(t); o.stop(t + d + 0.05);
  }
  private play(step: number, t: number, dur: number) {
    const bar = Math.floor(step / 16) % 4, s = step % 16;
    const roots = [57, 53, 48, 55], third = [3, 4, 4, 4], root = roots[bar];
    const chord = [root, root + third[bar], root + 7];
    if (this.mode === "menu") {
      if (s === 0) chord.forEach((n, i) => { this.mt(midi(n + 12), t, dur * 15, "triangle", 0.1, 1200); this.mt(midi(n + 12) * 1.004, t, dur * 15, "sine", 0.08, 1200); void i; });
      if (s % 2 === 0) { const arp = [0, 2, 1, 2, 0, 1, 2, 1][(s / 2) % 8]; this.mt(midi(chord[arp] + 24), t, dur * 3, "triangle", 0.1, 2500); }
      if (s === 0 || s === 8) this.mt(midi(root - 12), t, dur * 6, "sine", 0.25, 400);
    } else {
      if (s % 4 === 0) { this.mt(110, t, 0.18, "sine", 0.5, 300); const o = this.ctx!.createOscillator(); void o; }
      if (s % 4 === 2) { const c = this.ctx!, sr = c.createBufferSource(); sr.buffer = this.noiseBuf; const f = c.createBiquadFilter(); f.type = "highpass"; f.frequency.value = 7000; const g = c.createGain(); g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05); sr.connect(f); f.connect(g); g.connect(this.musicGain); sr.start(t); sr.stop(t + 0.06); }
      if (s % 2 === 0 || s % 4 === 3) this.mt(midi(root - 12 + ([0, 0, 12, 0, 7, 0, 12, 0][(s / 2) % 8] ?? 0)), t, dur * 1.6, "sawtooth", 0.16, 500);
      if (s % 2 === 1) this.mt(midi(chord[(s >> 1) % 3] + 24), t, dur * 1.4, "square", 0.05, 2800);
      if (s === 0) chord.forEach((n) => this.mt(midi(n + 12), t, dur * 14, "triangle", 0.06, 1500));
    }
  }
}
export const audio = new AudioEngine();
