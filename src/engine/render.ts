import { FX_DURATION, drawGoalFx } from "./fx";
import { drawAcc, drawDiscFace, drawDiscFx, drawTrail, rgba, shade, type TPt } from "./discArt";
import { ARENA_BY_ID, ARENAS, BG_M, buildArenaBg, type Arena } from "./arenas";
import { H, W, type Ev, type Player, type World } from "./physics";
import type { AccKind } from "@/game/catalog";

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
export const TEAM_COL = ["#38bdf8", "#fb923c"];

export interface RenderOpts {
  quality: "low" | "medium" | "high"; camMode: "follow" | "full"; zoom: number; tilt: number; shake: boolean; names: boolean;
  contrast: boolean; colorblind: boolean; reduceMotion: boolean; arena: string;
  focus?: { x: number; y: number; z: number };
}
export const DEFAULT_RENDER_OPTS: RenderOpts = { quality: "high", camMode: "follow", zoom: 1, tilt: 0.78, shake: true, names: true, contrast: false, colorblind: false, reduceMotion: false, arena: "neon" };

interface Particle { x: number; y: number; vx: number; vy: number; life: number; max: number; color: string; size: number; grow: number }
const BG_CACHE = new Map<string, HTMLCanvasElement>();
const FLOATING: AccKind[] = ["halo", "antenna", "sprout", "tophat", "partyhat"];
const ease = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
const back = (t: number) => { const c1 = 1.70158, c3 = c1 + 1, x = Math.min(1, Math.max(0, t)); return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };

export class Renderer {
  canvas: HTMLCanvasElement; ctx: Ctx; cw = 0; ch = 0; dpr = 1;
  opts: RenderOpts = { ...DEFAULT_RENDER_OPTS };
  cam = { x: W / 2, y: H / 2, z: 1 };
  localId = -1; time = 0;
  private bg: HTMLCanvasElement | null = null; private bgKey = "";
  private parts: Particle[] = []; private trails = new Map<number, TPt[]>();
  private ballHist: TPt[] = [];
  private shakeAmt = 0; private lastEv = 0; private goalFx: { fx: NonNullable<Player["look"]["fx"]>; t0: number; team: number; name: string } | null = null;
  private goT0 = -10; private flash = 0; private crowd = 0;
  private lastKickFlash = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: false })!;
  }
  setOpts(o: Partial<RenderOpts>) { this.opts = { ...this.opts, ...o }; }
  get K() { return this.opts.tilt; }
  get arena(): Arena { return ARENA_BY_ID[this.opts.arena] ?? ARENAS[0]; }

  resize() {
    const r = this.canvas.getBoundingClientRect();
    const maxDpr = this.opts.quality === "high" ? 2 : this.opts.quality === "medium" ? 1.5 : 1;
    this.dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    this.cw = Math.max(1, Math.round(r.width)); this.ch = Math.max(1, Math.round(r.height));
    this.canvas.width = Math.round(this.cw * this.dpr); this.canvas.height = Math.round(this.ch * this.dpr);
  }
  private ensureBg() {
    const scale = this.opts.quality === "high" ? 1 : this.opts.quality === "medium" ? 0.8 : 0.6;
    const key = `${this.opts.arena}:${scale}`;
    if (key !== this.bgKey) {
      let c = BG_CACHE.get(key);
      if (!c) { c = buildArenaBg(this.arena, scale); BG_CACHE.set(key, c); if (BG_CACHE.size > 2) BG_CACHE.delete(BG_CACHE.keys().next().value as string); }
      this.bg = c; this.bgKey = key;
    }
  }

  // ---------------------------------------------------------------- projeção
  private Z() { return this.cam.z; }
  P(x: number, y: number) { return { x: (x - this.cam.x) * this.cam.z + this.cw / 2, y: (y - this.cam.y) * this.cam.z * this.K + this.ch / 2 }; }
  screenToWorld(sx: number, sy: number) { return { x: (sx - this.cw / 2) / this.cam.z + this.cam.x, y: (sy - this.ch / 2) / (this.cam.z * this.K) + this.cam.y }; }

  burst(x: number, y: number, color: string, n: number, speed = 160, size = 3, life = 0.5) {
    if (this.opts.reduceMotion) n = Math.min(n, 3);
    const max = this.opts.quality === "low" ? 120 : 360;
    for (let i = 0; i < n && this.parts.length < max; i++) {
      const a = Math.random() * TAU, s = speed * (0.3 + Math.random() * 0.7);
      this.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: life * (0.6 + Math.random() * 0.6), max: life, color, size: size * (0.6 + Math.random() * 0.8), grow: 0 });
    }
  }
  puff(x: number, y: number, color: string, vx = 0, vy = 0) {
    if (this.parts.length > 300) return;
    this.parts.push({ x, y, vx: vx * 0.2 + (Math.random() - 0.5) * 30, vy: vy * 0.2 + (Math.random() - 0.5) * 30, life: 0.45, max: 0.45, color, size: 9, grow: 26 });
  }
  shake(a: number) { if (this.opts.shake && !this.opts.reduceMotion) this.shakeAmt = Math.max(this.shakeAmt, a); }

  onEvent(ev: Ev, w: World) {
    const b = w.ball, pl = (i: number) => w.players[i];
    switch (ev.type) {
      case "kick": this.burst(b.x, b.y, "#fff7d6", 6 + Math.min(10, ev.a / 120), 220, 3); if (ev.a > 850) this.shake(3); break;
      case "pass": this.burst(b.x, b.y, "#bae6fd", 4, 140, 2.5); break;
      case "wall": if (ev.a > 200) this.burst(b.x, b.y, "#ffffff", 3, 90, 2, 0.35); break;
      case "post": this.burst(b.x, b.y, "#fde047", 10, 260, 3); this.shake(4); break;
      case "hit": { const a = pl(ev.b), c = pl(ev.c); if (a && c) { this.burst((a.x + c.x) / 2, (a.y + c.y) / 2, "#ffffff", 8, 200, 3); this.shake(Math.min(7, ev.a / 140)); } break; }
      case "dash": { const p = pl(ev.a); if (p) { for (let i = 0; i < 4; i++) this.puff(p.x, p.y, rgba(p.look.design.b, 0.6), -p.dvx, -p.dvy); } break; }
      case "save": { const p = pl(ev.a); if (p) this.burst(p.x, p.y, "#a5f3fc", 10, 200, 3); break; }
      case "goal": {
        const sc = pl(ev.b), fx = (sc?.look.fx ?? pl(0)?.look.fx);
        const team = ev.a;
        if (fx) this.goalFx = { fx, t0: this.time, team, name: sc?.name ?? "" };
        this.goT0 = this.time; this.shake(16); this.flash = 1; this.crowd = 1;
        break;
      }
      case "whistle": this.lastKickFlash = this.time; break;
    }
  }
  /** Dispara um efeito de gol manualmente (pré-visualização). */
  playGoal(fx: NonNullable<Player["look"]["fx"]>, team: number, name = "") { this.goalFx = { fx, t0: this.time, team, name }; this.goT0 = this.time; this.shake(10); this.crowd = 1; }
  get goalActive() { return !!this.goalFx && this.time - this.goalFx.t0 < FX_DURATION; }

  // ---------------------------------------------------------------- câmera
  private updateCamera(w: World, dt: number) {
    const { opts } = this;
    const fit = Math.min(this.cw / (W + 300), this.ch / ((H + 220) * this.K));
    let tz = fit * opts.zoom, tx = W / 2, ty = H / 2;
    if (opts.focus) { tx = opts.focus.x; ty = opts.focus.y; tz = fit * opts.focus.z; }
    else if (opts.camMode === "follow") {
      tz = fit * 1.5 * opts.zoom;
      const me = w.players[this.localId], b = w.ball;
      if (me) { const far = Math.hypot(b.x - me.x, b.y - me.y) > 650; const k = far ? 0.65 : 0.4; tx = me.x * (1 - k) + b.x * k + me.vx * 0.25; ty = me.y * (1 - k) + b.y * k + me.vy * 0.25; }
      else { tx = b.x; ty = b.y; }
    }
    const kz = 1 - Math.exp(-3 * dt), kp = 1 - Math.exp(-(opts.focus ? 6 : 4.5) * dt);
    this.cam.z += (tz - this.cam.z) * (this.cam.z === 1 ? 1 : kz);
    const hw = this.cw / (2 * this.cam.z), hh = this.ch / (2 * this.cam.z * this.K);
    const lim = (half: number, size: number) => Math.max(0, size / 2 - half);
    tx = Math.min(W / 2 + lim(hw, W + 340), Math.max(W / 2 - lim(hw, W + 340), tx));
    ty = Math.min(H / 2 + lim(hh, H + 260), Math.max(H / 2 - lim(hh, H + 260), ty));
    this.cam.x += (tx - this.cam.x) * kp; this.cam.y += (ty - this.cam.y) * kp;
  }

  // ---------------------------------------------------------------- quadro
  render(w: World, dt: number) {
    if (!this.cw) this.resize();
    if (!this.cw) return;
    dt = Math.min(dt, 0.1);
    this.time += dt;
    this.ensureBg();
    const { ctx, opts } = this;
    for (const ev of w.events) if (ev.n > this.lastEv) { this.lastEv = ev.n; this.onEvent(ev, w); }
    this.updateCamera(w, dt);
    this.shakeAmt *= Math.exp(-6 * dt); this.flash *= Math.exp(-4 * dt); this.crowd *= Math.exp(-0.8 * dt);
    const Z = this.cam.z, K = this.K, cw = this.cw, ch = this.ch;
    const sx = this.shakeAmt > 0.2 ? (Math.random() - 0.5) * this.shakeAmt : 0, sy = this.shakeAmt > 0.2 ? (Math.random() - 0.5) * this.shakeAmt : 0;
    const arena = this.arena;
    // fundo
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = arena.sky[0]; ctx.fillRect(0, 0, cw, ch);
    ctx.setTransform(this.dpr * Z, 0, 0, this.dpr * Z * K, this.dpr * (cw / 2 - this.cam.x * Z + sx), this.dpr * (ch / 2 - this.cam.y * Z * K + sy));
    ctx.drawImage(this.bg!, -BG_M, -BG_M, W + 2 * BG_M, H + 2 * BG_M);
    // luzes do estádio
    if (opts.quality !== "low") {
      ctx.globalCompositeOperation = "lighter";
      for (const [cx, cy] of [[-60, -60], [W + 60, -60], [W + 60, H + 60], [-60, H + 60]]) {
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 700); g.addColorStop(0, rgba(arena.glow, 0.2 + this.crowd * 0.15)); g.addColorStop(1, rgba(arena.glow, 0));
        ctx.fillStyle = g; ctx.fillRect(cx - 700, cy - 700, 1400, 1400);
      }
      if (this.crowd > 0.05) { ctx.fillStyle = rgba(arena.glow, this.crowd * 0.18 * (0.6 + 0.4 * Math.sin(this.time * 18))); ctx.fillRect(-BG_M, -BG_M, W + 2 * BG_M, BG_M - 60); ctx.fillRect(-BG_M, H + 60, W + 2 * BG_M, BG_M - 60); }
      ctx.globalCompositeOperation = "source-over";
    }
    ctx.setTransform(this.dpr, 0, 0, this.dpr, sx * this.dpr, sy * this.dpr);
    // flashes de câmera na torcida
    if (opts.quality === "high" && !opts.reduceMotion) {
      ctx.fillStyle = "#fff";
      for (let i = 0; i < 9; i++) {
        const q = Math.floor(this.time * 5 + i * 1.7), r1 = Math.sin(q * 12.9898 + i) * 43758.5453, r2 = Math.sin(q * 78.233 + i * 3) * 12345.678;
        const fx = (r1 - Math.floor(r1)), fy = (r2 - Math.floor(r2)), top = fy < 0.5;
        const p = this.P(-250 + fx * (W + 500), top ? -BG_M + 40 + fy * 2 * 180 : H + 90 + (fy - 0.5) * 2 * 180);
        ctx.globalAlpha = Math.max(0, Math.sin((this.time * 5 + i * 1.7 - q) * Math.PI)) * 0.9; ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
      }
      ctx.globalAlpha = 1;
    }
    this.drawEntities(w, dt);
    this.drawAmbient(arena);
    this.drawGoal(w);
    this.drawOverlay(w);
  }

  private drawAmbient(a: Arena) {
    if (this.opts.quality === "low" || this.opts.reduceMotion) return;
    const { ctx, cw, ch, time } = this;
    const hash = (i: number, s: number) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };
    const n = this.opts.quality === "high" ? 46 : 22;
    ctx.save();
    if (a.decor === "snow" || a.decor === "petals") {
      for (let i = 0; i < n; i++) { const x = ((hash(i, 1) * cw + Math.sin(time * 0.8 + i) * 24 + time * 12) % cw + cw) % cw, y = ((time * (28 + hash(i, 2) * 40) + hash(i, 3) * ch) % ch); ctx.fillStyle = a.decor === "snow" ? "rgba(255,255,255,0.85)" : "rgba(249,168,212,0.9)"; ctx.beginPath(); ctx.ellipse(x, y, a.decor === "snow" ? 2.4 : 4, a.decor === "snow" ? 2.4 : 2, time + i, 0, TAU); ctx.fill(); }
    } else if (a.decor === "lava") {
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < n; i++) { const x = hash(i, 1) * cw + Math.sin(time + i) * 14, y = ch - ((time * (40 + hash(i, 2) * 60) + hash(i, 3) * ch) % ch); ctx.fillStyle = `rgba(251,146,60,${0.2 + 0.6 * hash(i, 4)})`; ctx.beginPath(); ctx.arc(x, y, 1.5 + hash(i, 5) * 2, 0, TAU); ctx.fill(); }
    } else if (a.decor === "stars") {
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < n; i++) { ctx.fillStyle = `rgba(196,181,253,${0.15 + 0.5 * Math.abs(Math.sin(time * 1.5 + i))})`; ctx.fillRect(hash(i, 1) * cw, hash(i, 2) * ch, 2, 2); }
    } else if (a.decor === "grid") {
      ctx.globalCompositeOperation = "lighter"; const y = ((time * 90) % (ch + 120)) - 60; const g = ctx.createLinearGradient(0, y - 40, 0, y + 40); g.addColorStop(0, "rgba(34,211,238,0)"); g.addColorStop(0.5, "rgba(34,211,238,0.10)"); g.addColorStop(1, "rgba(34,211,238,0)"); ctx.fillStyle = g; ctx.fillRect(0, y - 40, cw, 80);
    }
    ctx.restore();
  }

  private celeTransform(p: Player) {
    const out = { lift: 0, sc: 1, scY: 1, dx: 0, spin: 0 };
    if (p.celeT <= 0) return out;
    const q = 3.2 - p.celeT, Z = this.cam.z, kind = p.look.cele;
    const fade = Math.min(1, p.celeT / 0.5);
    switch (kind) {
      case "spin": out.spin = q * 26 * fade; out.lift = Math.abs(Math.sin(q * 5)) * 8 * Z; break;
      case "jump": out.lift = Math.abs(Math.sin(q * 6)) * 46 * Z * fade; break;
      case "shake": out.dx = Math.sin(q * 60) * 6 * fade; break;
      case "pulse": out.sc = 1 + 0.18 * Math.sin(q * 11) * fade; break;
      case "dance": out.dx = Math.sin(q * 6) * 16 * Z * fade; out.lift = Math.abs(Math.sin(q * 6)) * 14 * Z * fade; out.spin = Math.sin(q * 6) * 1.2; break;
      case "flip": out.scY = Math.cos(q * 9) * fade + (1 - fade); out.lift = Math.abs(Math.sin(q * 4.5)) * 36 * Z * fade; break;
      case "rocket": out.lift = (q < 1.3 ? q * q * 52 : Math.max(0, 88 - (q - 1.3) * (q - 1.3) * 120)) * Z; out.sc = 1 - Math.min(0.25, out.lift / (300 * Z)); break;
      case "glitch": { const s = Math.floor(q * 14); out.dx = (Math.sin(s * 12.9) * 10) * fade; out.lift = Math.abs(Math.sin(s * 7.3)) * 14 * Z; out.scY = s % 3 === 0 ? 0.6 : 1; break; }
      case "float": out.lift = (26 + Math.sin(q * 3) * 8) * Z * Math.min(1, q * 2) * fade; break;
      case "yoyo": out.lift = Math.abs(Math.sin(q * 4)) * 28 * Z * fade; out.scY = 1 + 0.3 * Math.sin(q * 8) * fade; break;
      default: out.lift = Math.abs(Math.sin(q * 6)) * 16 * Z * fade;
    }
    return out;
  }

  private drawEntities(w: World, dt: number) {
    const { ctx, opts } = this, Z = this.cam.z, K = this.K, t = this.time;
    const q = opts.quality;
    // trilhas (coordenadas de mundo)
    for (const p of w.players) {
      let tr = this.trails.get(p.id);
      if (!tr) { tr = []; this.trails.set(p.id, tr); }
      const sp = Math.hypot(p.vx, p.vy);
      if (p.look.trail && sp > 40) tr.push({ x: p.x, y: p.y }); else if (tr.length) tr.shift();
      while (tr.length > (q === "low" ? 14 : 28)) tr.shift();
      if (p.look.trail && tr.length > 1) drawTrail(ctx, p.look.trail.kind, p.look.trail.pal, tr.map((pt) => this.P(pt.x, pt.y)), p.r * Z, t);
    }
    const b = w.ball;
    if (Math.hypot(b.vx, b.vy) > 500 && q !== "low") { this.ballHist.push({ x: b.x, y: b.y }); } else if (this.ballHist.length) this.ballHist.shift();
    while (this.ballHist.length > 10) this.ballHist.shift();
    if (this.ballHist.length > 1) {
      ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.lineCap = "round";
      for (let i = 1; i < this.ballHist.length; i++) { const a = this.P(this.ballHist[i - 1].x, this.ballHist[i - 1].y), c = this.P(this.ballHist[i].x, this.ballHist[i].y), k = i / this.ballHist.length; ctx.strokeStyle = `rgba(255,255,255,${k * 0.5})`; ctx.lineWidth = b.r * Z * 1.4 * k; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(c.x, c.y); ctx.stroke(); }
      ctx.restore();
    }
    // ordenar por profundidade
    const items: { y: number; draw: () => void }[] = [];
    for (const p of w.players) items.push({ y: p.y, draw: () => this.drawPlayer(p, w) });
    items.push({ y: b.y, draw: () => this.drawBall(w) });
    items.sort((a, c) => a.y - c.y);
    // sombras
    for (const p of w.players) { const s = this.P(p.x, p.y), rx = p.r * Z; ctx.fillStyle = "rgba(0,0,0,0.32)"; ctx.beginPath(); ctx.ellipse(s.x + rx * 0.08, s.y + rx * 0.3, rx * 1.05, rx * 1.05 * K, 0, 0, TAU); ctx.fill(); }
    { const s = this.P(b.x, b.y), r = b.r * Z; ctx.fillStyle = "rgba(0,0,0,0.35)"; ctx.beginPath(); ctx.ellipse(s.x + r * 0.2, s.y + r * 0.35, r * 0.95, r * 0.95 * K, 0, 0, TAU); ctx.fill(); }
    for (const it of items) it.draw();
    // partículas
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.life -= dt; if (p.life <= 0) { this.parts.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.94; p.vy *= 0.94; p.size += p.grow * dt;
      const s = this.P(p.x, p.y);
      ctx.globalAlpha = Math.max(0, p.life / p.max); ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(s.x, s.y - 6, p.size * Z * 0.8, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // rótulos
    for (const p of w.players) this.drawLabel(p, w);
  }

  private drawPlayer(p: Player, w: World) {
    const { ctx, opts } = this, Z = this.cam.z, K = this.K, t = this.time;
    const s = this.P(p.x, p.y), rx = p.r * Z, ry = rx * K, th = Math.max(4, rx * 0.26);
    const d = p.look.design, ct = this.celeTransform(p);
    const lift = ct.lift + (p.hitT > 0 ? 0 : 0);
    const px = s.x + ct.dx, py = s.y - lift;
    const sp = Math.hypot(p.vx, p.vy);
    // marcador do time no chão
    ctx.save();
    ctx.strokeStyle = TEAM_COL[p.team]; ctx.lineWidth = opts.contrast ? 5 : 3.2; ctx.globalAlpha = 0.9;
    if (opts.colorblind && p.team === 1) ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.ellipse(s.x, s.y + th * 0.9, rx * 1.1, ry * 1.1, 0, 0, TAU); ctx.stroke();
    ctx.restore();
    // pós-imagem do impulso
    if (p.dashT > 0 && !opts.reduceMotion) {
      const vl = Math.hypot(p.dvx, p.dvy) || 1;
      for (let i = 3; i >= 1; i--) { ctx.globalAlpha = 0.14 * (4 - i); ctx.fillStyle = d.b; ctx.beginPath(); ctx.ellipse(px - (p.dvx / vl) * i * rx * 0.55, py - (p.dvy / vl) * i * ry * 0.55 + th * 0.4, rx, ry, 0, 0, TAU); ctx.fill(); }
      ctx.globalAlpha = 1;
    }
    // corpo (lateral do cilindro)
    const sg = ctx.createLinearGradient(px - rx, 0, px + rx, 0);
    sg.addColorStop(0, shade(d.a, -0.65)); sg.addColorStop(0.35, shade(d.a, -0.35)); sg.addColorStop(1, shade(d.a, -0.7));
    ctx.fillStyle = sg; ctx.fillRect(px - rx, py, rx * 2, th);
    ctx.beginPath(); ctx.ellipse(px, py + th, rx, ry, 0, 0, Math.PI); ctx.fill();
    ctx.beginPath(); ctx.ellipse(px, py + th, rx, ry, 0, Math.PI, TAU); ctx.fillStyle = shade(d.b, -0.6); ctx.fill();
    // aura
    if (opts.quality !== "low" && d.fx !== "none") { ctx.save(); ctx.translate(px, py); ctx.scale(1, K); drawDiscFx(ctx, d.fx, d, rx, t + p.id * 3.1, sp); ctx.restore(); }
    // topo
    const pulse = d.pulse ? 1 + Math.sin(t * 5) * 0.05 : 1;
    ctx.save(); ctx.translate(px, py); ctx.scale(ct.sc * pulse, K * ct.sc * pulse * ct.scY);
    drawDiscFace(ctx, d, rx, t, p.spin + ct.spin);
    if (opts.contrast) { ctx.beginPath(); ctx.arc(0, 0, rx, 0, TAU); ctx.lineWidth = 3; ctx.strokeStyle = "#fff"; ctx.stroke(); }
    ctx.restore();
    // marcador de frente
    ctx.save(); ctx.translate(px, py); ctx.scale(1, K); ctx.rotate(p.ang);
    ctx.fillStyle = "rgba(255,255,255,0.92)"; ctx.beginPath(); ctx.moveTo(rx * 1.08, 0); ctx.lineTo(rx * 0.82, -rx * 0.13); ctx.lineTo(rx * 0.82, rx * 0.13); ctx.closePath(); ctx.fill();
    ctx.restore();
    // acessório
    if (p.look.acc) {
      ctx.save(); ctx.translate(px, py); ctx.scale(1, K);
      if (!FLOATING.includes(p.look.acc.kind)) ctx.rotate(p.ang);
      drawAcc(ctx, p.look.acc.kind, p.look.acc.color, rx, K, t);
      ctx.restore();
    }
    // carga do chute
    if (p.holding) {
      const ch = Math.min(1, p.holdT / 0.7);
      ctx.save(); ctx.lineWidth = 4.5; ctx.lineCap = "round"; ctx.strokeStyle = ch > 0.85 ? "#ef4444" : ch > 0.5 ? "#facc15" : "#a3e635";
      ctx.beginPath(); ctx.ellipse(s.x, s.y + th * 0.9, rx * 1.28, ry * 1.28, 0, -Math.PI / 2, -Math.PI / 2 + TAU * ch); ctx.stroke();
      ctx.setLineDash([5, 7]); ctx.strokeStyle = "rgba(255,255,255,0.7)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x + Math.cos(p.ang) * (110 + 130 * ch) * Z, s.y + Math.sin(p.ang) * (110 + 130 * ch) * Z * K); ctx.stroke();
      ctx.restore();
    }
  }

  private drawLabel(p: Player, w: World) {
    const { ctx, opts } = this, Z = this.cam.z, K = this.K, t = this.time;
    const local = p.id === this.localId;
    const s = this.P(p.x, p.y), rx = p.r * Z;
    const ct = this.celeTransform(p);
    const top = s.y - ct.lift - rx * K - (p.look.acc && ["tophat", "partyhat", "antenna", "halo"].includes(p.look.acc.kind) ? rx * 0.9 : 0);
    if (opts.names || local) {
      ctx.font = `700 ${Math.max(10, Math.min(14, rx * 0.42))}px system-ui, sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
      ctx.lineWidth = 3.5; ctx.strokeStyle = "rgba(0,0,0,0.75)"; ctx.strokeText(p.name, s.x, top - 8);
      ctx.fillStyle = local ? "#fde047" : TEAM_COL[p.team]; ctx.fillText(p.name, s.x, top - 8);
      if (opts.colorblind) { ctx.fillStyle = "#fff"; ctx.fillText(p.team === 0 ? "●" : "■", s.x - ctx.measureText(p.name).width / 2 - 9, top - 8); }
    }
    if (local) {
      const bob = Math.sin(t * 6) * 3;
      ctx.fillStyle = "#fde047"; ctx.beginPath(); ctx.moveTo(s.x, top - 22 + bob + 8); ctx.lineTo(s.x - 6, top - 22 + bob); ctx.lineTo(s.x + 6, top - 22 + bob); ctx.closePath(); ctx.fill();
    }
    // emote
    if (p.emoteT > 0) {
      const em = p.look.emotes[p.emoteSlot];
      if (em) {
        const age = 2 - p.emoteT, a = Math.min(1, p.emoteT / 0.4);
        let sc = back(age / 0.35), rot = 0, ox = 0, oy = 0, sx = 1;
        if (em.anim === "shake") rot = Math.sin(age * 40) * 0.18; else if (em.anim === "bounce") oy = -Math.abs(Math.sin(age * 8)) * 12; else if (em.anim === "spin") sx = Math.cos(age * 8);
        const bx = s.x + ox, by = top - 56 + oy, sz = Math.max(24, rx * 0.95);
        ctx.save(); ctx.globalAlpha = a; ctx.translate(bx, by); ctx.rotate(rot); ctx.scale(sc * (sx || 0.05), sc);
        ctx.fillStyle = "rgba(255,255,255,0.96)"; ctx.strokeStyle = "rgba(15,23,42,0.9)"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.roundRect(-sz * 0.8, -sz * 0.7, sz * 1.6, sz * 1.4, sz * 0.4); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-6, sz * 0.68); ctx.lineTo(0, sz * 0.98); ctx.lineTo(6, sz * 0.68); ctx.fill();
        ctx.fillStyle = "#0f172a"; ctx.font = `800 ${sz * (em.glyph.length > 2 ? 0.8 : 0.95)}px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(em.glyph, 0, 2); ctx.restore();
      }
    }
    void w;
  }

  private drawBall(w: World) {
    const { ctx } = this, Z = this.cam.z, b = w.ball;
    const s = this.P(b.x, b.y), r = b.r * Z, cy = s.y - r * 0.85;
    const g = ctx.createRadialGradient(s.x - r * 0.35, cy - r * 0.4, r * 0.1, s.x, cy, r);
    g.addColorStop(0, "#ffffff"); g.addColorStop(0.7, "#e5e7eb"); g.addColorStop(1, "#94a3b8");
    ctx.beginPath(); ctx.arc(s.x, cy, r, 0, TAU); ctx.fillStyle = g; ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.arc(s.x, cy, r, 0, TAU); ctx.clip();
    ctx.fillStyle = "#1e293b";
    for (let k = 0; k < 6; k++) {
      const lon = b.rot + (k * TAU) / 6, lat = k % 2 ? 0.55 : -0.35, c = Math.cos(lon);
      if (c < 0.05) continue;
      const x = s.x + Math.sin(lon) * Math.cos(lat) * r * 0.95, y = cy + Math.sin(lat) * r * 0.95, sz = r * 0.36 * c;
      ctx.beginPath(); for (let i = 0; i < 5; i++) { const a = (i * TAU) / 5 - Math.PI / 2 + b.rot * 0.5; i ? ctx.lineTo(x + Math.cos(a) * sz, y + Math.sin(a) * sz * 0.9) : ctx.moveTo(x + Math.cos(a) * sz, y + Math.sin(a) * sz * 0.9); } ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    ctx.beginPath(); ctx.arc(s.x, cy, r, 0, TAU); ctx.lineWidth = 1.5; ctx.strokeStyle = "rgba(15,23,42,0.6)"; ctx.stroke();
  }

  private drawGoal(w: World) {
    const gf = this.goalFx;
    if (!gf) return;
    const age = this.time - gf.t0;
    if (age > FX_DURATION + 0.4) { this.goalFx = null; return; }
    const { ctx, cw, ch } = this;
    const S = Math.max(0.55, Math.min(cw / 1000, ch / 640));
    const gp = this.P(gf.team === 0 ? W : 0, H / 2);
    if (age < FX_DURATION) drawGoalFx(ctx, gf.fx.kind, gf.fx.pal, age / FX_DURATION, gp.x, gp.y, S, gf.team === 0 ? -1 : 1, cw, ch);
    // texto GOL!
    const a = age, sc = back(a / 0.45) * (a > 2.6 ? 1 + (a - 2.6) * 0.3 : 1), al = a > 2.6 ? Math.max(0, 1 - (a - 2.6) / 0.8) : 1;
    ctx.save(); ctx.globalAlpha = al; ctx.translate(cw / 2, ch * 0.3); ctx.scale(sc, sc);
    const fs = Math.max(48, Math.min(cw, ch * 1.7) * 0.13);
    ctx.font = `900 ${fs}px "Arial Black", system-ui, sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.lineJoin = "round"; ctx.lineWidth = fs * 0.16; ctx.strokeStyle = "rgba(2,6,23,0.9)"; ctx.strokeText("GOL!", 0, 0);
    const gr = ctx.createLinearGradient(0, -fs / 2, 0, fs / 2); gr.addColorStop(0, "#ffffff"); gr.addColorStop(1, TEAM_COL[gf.team]);
    ctx.fillStyle = gr; ctx.shadowColor = TEAM_COL[gf.team]; ctx.shadowBlur = 30; ctx.fillText("GOL!", 0, 0); ctx.shadowBlur = 0;
    ctx.font = `800 ${fs * 0.26}px system-ui, sans-serif`; ctx.fillStyle = "#fff"; ctx.lineWidth = 4; ctx.strokeStyle = "rgba(2,6,23,.8)";
    if (gf.name) { ctx.strokeText(gf.name, 0, fs * 0.62); ctx.fillText(gf.name, 0, fs * 0.62); }
    ctx.font = `700 ${fs * 0.17}px system-ui, sans-serif`; ctx.fillStyle = "#fde68a"; ctx.fillText(gf.fx.name, 0, fs * 0.9);
    ctx.restore();
    void w;
  }

  private drawOverlay(w: World) {
    const { ctx, cw, ch } = this;
    if (this.opts.quality !== "low") {
      const g = ctx.createRadialGradient(cw / 2, ch / 2, Math.min(cw, ch) * 0.45, cw / 2, ch / 2, Math.max(cw, ch) * 0.75);
      g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,0.5)"); ctx.fillStyle = g; ctx.fillRect(0, 0, cw, ch);
    }
    if (this.flash > 0.02) { ctx.fillStyle = `rgba(255,255,255,${this.flash * 0.35})`; ctx.fillRect(0, 0, cw, ch); }
    const fs = Math.min(cw, ch * 1.6) * 0.22;
    if (w.phase === "countdown" && w.phaseT <= 3 && w.score[0] + w.score[1] >= 0) {
      const n = Math.ceil(w.phaseT), frac = 1 - (w.phaseT - Math.floor(w.phaseT));
      if (n >= 1 && n <= 3) {
        ctx.save(); ctx.translate(cw / 2, ch * 0.42); const sc = 1.4 - frac * 0.5; ctx.scale(sc, sc); ctx.globalAlpha = 1 - frac * 0.6;
        ctx.font = `900 ${fs}px "Arial Black", system-ui, sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineWidth = fs * 0.1; ctx.strokeStyle = "rgba(2,6,23,.85)"; ctx.strokeText(String(n), 0, 0); ctx.fillStyle = "#fff"; ctx.fillText(String(n), 0, 0); ctx.restore();
      }
    }
    const goAge = this.time - this.lastKickFlash;
    if (w.phase === "play" && goAge < 0.9) {
      ctx.save(); ctx.translate(cw / 2, ch * 0.42); ctx.globalAlpha = 1 - goAge / 0.9; const sc = 1 + goAge * 0.5; ctx.scale(sc, sc);
      ctx.font = `900 ${fs * 0.7}px "Arial Black", system-ui, sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineWidth = fs * 0.08; ctx.strokeStyle = "rgba(2,6,23,.85)"; ctx.strokeText(w.overtime ? "GOL DE OURO!" : "JÁ!", 0, 0); ctx.fillStyle = "#a3e635"; ctx.fillText(w.overtime ? "GOL DE OURO!" : "JÁ!", 0, 0); ctx.restore();
    }
  }
}
