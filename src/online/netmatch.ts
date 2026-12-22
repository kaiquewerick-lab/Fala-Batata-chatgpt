import { onValue, ref, remove, set, update, type Unsubscribe } from "firebase/database";
import { botThink, celebrateBots } from "@/engine/bots";
import { botLook } from "@/engine/look";
import { H, W, createWorld, emptyInput, stepWorld, type Cfg, type Ev, type InputState, type Look, type RosterEntry, type World } from "@/engine/physics";
import type { Session } from "@/engine/session";
import { fbRtdb } from "./firebase";
import type { RoomPlayer } from "./rooms";

// Roster serializado pelo host. As aparências (loadouts) dos humanos NÃO vêm do host: cada cliente consulta o servidor.
export interface WireRoster { uid: string; name: string; team: 0 | 1; role: "field" | "goalie"; human: boolean; diff: string }
const PH = { countdown: 0, play: 1, goal: 2, end: 3 } as const;
const PH_BY = ["countdown", "play", "goal", "end"] as const;
const r1 = (v: number) => Math.round(v * 10) / 10;
const r2 = (v: number) => Math.round(v * 100) / 100;

interface Snap {
  t: number; s: [number, number]; c: number; ph: number; pt: number; ot: number; fin: number; w: number;
  b: number[]; p: number[][]; ev: [number, Ev["type"], number, number, number][];
}

export function rosterToEntries(wire: WireRoster[], looks: Record<string, Look>): RosterEntry[] {
  return wire.map((r, i) => ({ uid: r.uid, name: r.name, team: r.team, role: r.role, human: r.human, diff: r.diff, look: r.human ? looks[r.uid] ?? botLook(r.team, i) : botLook(r.team, i + 1) }));
}

/** Host: simula a partida (física + bots), lê inputs dos clientes e publica snapshots no Realtime Database. */
export class HostSession implements Session {
  isHost = true; world: World; localId: number; private acc = 0; private sendAcc = 0; private lastEv = 0;
  private inputs: Record<string, Record<string, number>> = {}; private online: Record<string, RoomPlayer> = {}; private unsubs: Unsubscribe[] = []; private sentFinal = false;
  constructor(private roomId: string, private localUid: string, entries: RosterEntry[], cfg: Cfg, private onEnded: () => void) {
    this.world = createWorld(cfg, entries);
    this.localId = Math.max(0, entries.findIndex((e) => e.uid === localUid));
    const db = fbRtdb();
    this.unsubs.push(onValue(ref(db, `rooms/${roomId}/inputs`), (s) => { this.inputs = (s.val() as typeof this.inputs) || {}; }));
    this.unsubs.push(onValue(ref(db, `rooms/${roomId}/players`), (s) => { this.online = (s.val() as typeof this.online) || {}; }));
  }
  update(dt: number, input: InputState) {
    const w = this.world;
    this.acc += Math.min(dt, 0.1);
    const step = 1 / 60;
    while (this.acc >= step) {
      this.acc -= step;
      for (const p of w.players) {
        if (p.uid === this.localUid) { p.in = input; p.botCtl = false; continue; }
        if (p.human) {
          const pl = this.online[p.uid], inp = this.inputs[p.uid];
          p.botCtl = !pl || pl.online === false; // desconectado: o bot assume até a reconexão
          if (!p.botCtl && inp) p.in = { mx: inp.mx || 0, my: inp.my || 0, ax: inp.ax || 0, ay: inp.ay || 0, hasAim: !!inp.ha, kick: !!inp.k, pass: inp.p || 0, dash: inp.d || 0, emo: inp.e || 0 };
        }
        if (p.botCtl) botThink(w, p, step);
      }
      stepWorld(w, step);
      for (const e of w.events) if (e.n > this.lastEv) { this.lastEv = e.n; if (e.type === "goal") celebrateBots(w, e.a); }
    }
    this.sendAcc += dt;
    if (this.sendAcc >= 0.066) { this.sendAcc = 0; this.publish(false); }
    if (w.ended && !this.sentFinal) { this.sentFinal = true; this.publish(true); void update(ref(fbRtdb(), `rooms/${this.roomId}/meta`), { status: "ended" }); this.onEnded(); }
  }
  private publish(final: boolean) {
    const w = this.world, b = w.ball;
    const snap: Snap = {
      t: performance.now(), s: [w.score[0], w.score[1]], c: r1(w.clock), ph: PH[w.phase], pt: r2(w.phaseT), ot: w.overtime ? 1 : 0, fin: final ? 1 : 0, w: w.winner,
      b: [r1(b.x), r1(b.y), r1(b.vx), r1(b.vy), r2(b.rot)],
      p: w.players.map((p) => [r1(p.x), r1(p.y), r1(p.vx), r1(p.vy), r2(p.ang), r2(p.dashT), r2(p.holding ? p.holdT : 0), (p.holding ? 1 : 0) | (p.botCtl ? 2 : 0), r2(p.emoteT), p.emoteSlot, r2(p.celeT), p.dashT > 0 ? Math.round(p.dvx) : 0, p.dashT > 0 ? Math.round(p.dvy) : 0, p.stats.shots, p.stats.passes, p.stats.dashes, p.stats.saves, p.stats.goals]),
      ev: w.events.filter((e) => e.n > this.lastPub).slice(-14).map((e) => [e.n, e.type, e.a, e.b, e.c]),
    };
    this.lastPub = w.evSeq;
    set(ref(fbRtdb(), `rooms/${this.roomId}/state`), snap).catch(() => undefined);
  }
  private lastPub = 0;
  destroy() { this.unsubs.forEach((u) => u()); }
}

/** Cliente: envia inputs, interpola snapshots do host e prediz o movimento do próprio disco. */
export class ClientSession implements Session {
  isHost = false; world: World; localId: number; lost = false;
  private buf: { snap: Snap; arrival: number }[] = []; private offset: number | null = null; private applied = -1; private lastEv = 0;
  private sendT = 0; private lastSent = ""; private unsub: Unsubscribe; private lastArrival = performance.now();
  private pred = { x: 0, y: 0, vx: 0, vy: 0, dashT: 0, dashCd: 0, lastDash: 0, init: false, holdT: 0 };
  constructor(private roomId: string, private uid: string, entries: RosterEntry[], cfg: Cfg) {
    this.world = createWorld(cfg, entries);
    this.localId = Math.max(0, entries.findIndex((e) => e.uid === uid));
    for (const p of this.world.players) { p.botCtl = false; }
    this.unsub = onValue(ref(fbRtdb(), `rooms/${roomId}/state`), (s) => {
      const v = s.val() as Snap | null; if (!v) return;
      const now = performance.now(); this.lastArrival = now;
      const sample = v.t - now;
      this.offset = this.offset === null ? sample : this.offset * 0.92 + sample * 0.08;
      if (!this.buf.length || v.t > this.buf[this.buf.length - 1].snap.t) this.buf.push({ snap: v, arrival: now });
      if (this.buf.length > 40) { this.buf.shift(); this.applied = Math.max(-1, this.applied - 1); }
    });
  }
  update(dt: number, input: InputState) {
    const w = this.world, now = performance.now();
    // envio de inputs (30 Hz ou ao mudar)
    this.sendT += dt;
    const msg = { mx: r2(input.mx), my: r2(input.my), ax: r2(input.ax), ay: r2(input.ay), ha: input.hasAim ? 1 : 0, k: input.kick ? 1 : 0, p: input.pass, d: input.dash, e: input.emo };
    const key = JSON.stringify(msg);
    if ((key !== this.lastSent && this.sendT > 0.033) || this.sendT > 0.5) { this.sendT = 0; this.lastSent = key; set(ref(fbRtdb(), `rooms/${this.roomId}/inputs/${this.uid}`), msg).catch(() => undefined); }
    this.lost = now - this.lastArrival > 9000 && this.buf.length > 0;
    if (this.offset === null || !this.buf.length) return;
    const rt = now + this.offset - 120; // tempo do host sendo exibido
    // aplica estado discreto dos snapshots já alcançados
    for (let i = this.applied + 1; i < this.buf.length; i++) {
      const s = this.buf[i].snap; if (s.t > rt) break;
      this.applied = i;
      w.score = [s.s[0], s.s[1]]; w.clock = s.c; w.phase = PH_BY[s.ph]; w.phaseT = s.pt; w.overtime = !!s.ot; w.winner = s.w as -1 | 0 | 1;
      s.p.forEach((a, j) => { const p = w.players[j]; if (!p) return; p.holding = !!(a[7] & 1); p.holdT = a[6]; p.botCtl = !!(a[7] & 2); p.emoteT = a[8]; p.emoteSlot = a[9]; p.celeT = a[10]; p.dashT = a[5]; p.dvx = a[11]; p.dvy = a[12]; p.stats = { shots: a[13], passes: a[14], dashes: a[15], saves: a[16], goals: a[17] }; });
      for (const [n, type, a, b, c] of s.ev || []) if (n > this.lastEv) { this.lastEv = n; w.events.push({ n, type, a, b, c }); w.evSeq = n; if (w.events.length > 60) w.events.shift(); }
      if (s.fin) { w.phase = "end"; w.ended = true; }
    }
    // interpolação
    let a = this.buf[0].snap, b = a, k = 0;
    for (let i = 0; i < this.buf.length - 1; i++) {
      if (this.buf[i].snap.t <= rt && rt <= this.buf[i + 1].snap.t) { a = this.buf[i].snap; b = this.buf[i + 1].snap; k = (rt - a.t) / Math.max(1, b.t - a.t); break; }
      if (rt > this.buf[i + 1].snap.t) { a = b = this.buf[i + 1].snap; k = 0; }
    }
    const lerp = (x: number, y: number) => x + (y - x) * k;
    w.ball.x = lerp(a.b[0], b.b[0]); w.ball.y = lerp(a.b[1], b.b[1]); w.ball.vx = a.b[2]; w.ball.vy = a.b[3]; w.ball.rot = lerp(a.b[4], b.b[4]);
    w.players.forEach((p, j) => {
      const pa = a.p[j], pb = b.p[j]; if (!pa || !pb) return;
      p.x = lerp(pa[0], pb[0]); p.y = lerp(pa[1], pb[1]); p.vx = pa[2]; p.vy = pa[3];
      let da = pb[4] - pa[4]; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2; p.ang = pa[4] + da * k;
      p.spin += (Math.hypot(p.vx, p.vy) * 0.012 + 1.6) * dt;
      p.emoteT = Math.max(0, p.emoteT - dt * 0); // valor vem do host
    });
    this.predict(dt, input, a);
  }
  private predict(dt: number, input: InputState, a: Snap) {
    const w = this.world, me = w.players[this.localId], pr = this.pred;
    if (!me) return;
    const frozen = w.phase === "countdown" || w.phase === "end";
    const auth = a.p[this.localId];
    if (!pr.init && auth) { pr.x = auth[0]; pr.y = auth[1]; pr.vx = auth[2]; pr.vy = auth[3]; pr.init = true; }
    if (frozen || !auth) { pr.x = me.x; pr.y = me.y; pr.vx = 0; pr.vy = 0; return; }
    let mx = input.mx, my = input.my; const mag = Math.hypot(mx, my);
    if (mag > 1) { mx /= mag; my /= mag; }
    pr.dashCd = Math.max(0, pr.dashCd - dt);
    if (input.dash !== pr.lastDash) { pr.lastDash = input.dash; if (pr.dashCd <= 0) { const d = Math.hypot(mx, my) > 0.2 ? { x: mx / Math.hypot(mx, my), y: my / Math.hypot(mx, my) } : { x: Math.cos(me.ang), y: Math.sin(me.ang) }; const g = me.role === "goalie"; pr.dashT = g ? 0.2 : 0.16; pr.vx = d.x * (g ? 720 : 840); pr.vy = d.y * (g ? 720 : 840); pr.dashCd = g ? 1.1 : 1.4; } }
    if (pr.dashT > 0) pr.dashT -= dt;
    else { const maxv = (me.role === "goalie" ? 400 : 430) * (input.kick ? 0.8 : 1), kk = 1 - Math.exp(-(mag > 0.05 ? 9 : 5.5) * dt); pr.vx += (mx * maxv - pr.vx) * kk; pr.vy += (my * maxv - pr.vy) * kk; }
    pr.x += pr.vx * dt; pr.y += pr.vy * dt;
    const r = me.r; pr.x = Math.max(r, Math.min(W - r, pr.x)); pr.y = Math.max(r, Math.min(H - r, pr.y));
    // correção suave em direção ao estado autoritativo (extrapolado pela latência)
    const lat = Math.max(0, Math.min(0.3, ((performance.now() + (this.offset ?? 0)) - a.t) / 1000));
    const tx = auth[0] + auth[2] * lat, ty = auth[1] + auth[3] * lat, err = Math.hypot(tx - pr.x, ty - pr.y);
    if (err > 140) { pr.x = tx; pr.y = ty; pr.vx = auth[2]; pr.vy = auth[3]; }
    else { const c = Math.min(1, dt * (err > 40 ? 9 : 4)); pr.x += (tx - pr.x) * c; pr.y += (ty - pr.y) * c; pr.vx += (auth[2] - pr.vx) * Math.min(1, dt * 3); pr.vy += (auth[3] - pr.vy) * Math.min(1, dt * 3); }
    me.x = pr.x; me.y = pr.y; me.vx = pr.vx; me.vy = pr.vy;
    if (input.kick) { pr.holdT += dt; me.holding = true; me.holdT = pr.holdT; } else { pr.holdT = 0; }
    if (input.hasAim) me.ang = Math.atan2(input.ay, input.ax);
  }
  destroy() { this.unsub(); void remove(ref(fbRtdb(), `rooms/${this.roomId}/inputs/${this.uid}`)).catch(() => undefined); }
}
export { emptyInput };
