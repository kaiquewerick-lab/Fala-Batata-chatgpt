import type { AccKind, CeleKind, DiscDesign, GoalFxKind, Pal, TrailKind } from "@/game/catalog";

export const W = 1600;
export const H = 900;
export const GOAL_W = 250;
export const GOAL_D = 90;
export const Y1 = (H - GOAL_W) / 2;
export const Y2 = Y1 + GOAL_W;
export const POST_R = 9;
export const BALL_R = 15;
const MAXV = 430, ACC = 9, DEC = 5.5;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export interface InputState { mx: number; my: number; ax: number; ay: number; hasAim: boolean; kick: boolean; pass: number; dash: number; emo: number }
export const emptyInput = (): InputState => ({ mx: 0, my: 0, ax: 0, ay: 0, hasAim: false, kick: false, pass: 0, dash: 0, emo: 0 });

export interface Look {
  design: DiscDesign;
  trail?: { kind: TrailKind; pal: [string, string] };
  acc?: { kind: AccKind; color: string };
  cele?: CeleKind;
  fx?: { kind: GoalFxKind; pal: Pal; name: string; id: string };
  emotes: ({ glyph: string; anim: string } | null)[];
  frame?: Pal;
}
export interface AIState { tNext: number; seen: { x: number; y: number; vx: number; vy: number }; kickT: number; kicking: boolean; aimX: number; aimY: number; tx: number; ty: number; dashT: number; emoT: number }
export interface PStats { shots: number; passes: number; dashes: number; saves: number; goals: number }
export interface Player {
  id: number; uid: string; name: string; team: 0 | 1; role: "field" | "goalie"; human: boolean; botCtl: boolean; diff: string;
  x: number; y: number; vx: number; vy: number; r: number; m: number; ang: number; in: InputState;
  lastPass: number; lastDash: number; lastEmo: number; dashT: number; dvx: number; dvy: number; dashCd: number; kickCd: number;
  holding: boolean; holdT: number; spin: number; look: Look; stats: PStats; emoteT: number; emoteSlot: number; celeT: number; ai: AIState | null; assist: number; hitT: number;
}
export interface Ball { x: number; y: number; vx: number; vy: number; r: number; rot: number }
export type EvType = "kick" | "wall" | "hit" | "dash" | "goal" | "whistle" | "count" | "emote" | "end" | "save" | "post" | "pass";
export interface Ev { n: number; type: EvType; a: number; b: number; c: number }
export interface Cfg { duration: number; goalLimit: number; knockout: boolean; startScore: [number, number]; assist: number }
export type Phase = "countdown" | "play" | "goal" | "end";
export interface World {
  cfg: Cfg; t: number; players: Player[]; ball: Ball; score: [number, number]; clock: number; phase: Phase; phaseT: number;
  evSeq: number; events: Ev[]; lastScorer: number; lastGoalTeam: number; overtime: boolean; lastTouch: number; lastTouchTeam: [number, number];
  winner: -1 | 0 | 1; endAfterGoal: boolean; sizes: [number, number]; ended: boolean; kickoffTeam: 0 | 1; countAnnounced: number;
}
export interface RosterEntry { uid: string; name: string; team: 0 | 1; role: "field" | "goalie"; human: boolean; look: Look; diff?: string }

export function emit(w: World, type: EvType, a = 0, b = 0, c = 0) {
  w.events.push({ n: ++w.evSeq, type, a, b, c });
  if (w.events.length > 60) w.events.shift();
}

function slotPos(team: 0 | 1, idx: number, size: number, role: "field" | "goalie", fieldIdx: number): [number, number] {
  let x: number, y: number;
  if (role === "goalie") { x = 110; y = H / 2; }
  else if (size === 1) { x = W * 0.3; y = H / 2; }
  else if (size === 2) { x = W * 0.32; y = H / 2; }
  else { x = fieldIdx === 0 ? W * 0.25 : W * 0.37; y = fieldIdx === 0 ? H * 0.33 : H * 0.67; }
  return [team === 0 ? x : W - x, y];
}

export function resetPositions(w: World, kickoffTeam: 0 | 1 = 0) {
  const counters = [0, 0];
  for (const p of w.players) {
    const size = w.sizes[p.team];
    const fi = counters[p.team]; if (p.role === "field") counters[p.team]++;
    const [x, y] = slotPos(p.team, p.id, size, p.role, fi);
    p.x = x; p.y = y; p.vx = p.vy = 0; p.dashT = 0; p.holding = false;
    p.ang = p.team === 0 ? 0 : Math.PI;
    p.celeT = 0;
  }
  w.ball.x = W / 2; w.ball.y = H / 2; w.ball.vx = w.ball.vy = 0;
  w.kickoffTeam = kickoffTeam;
}

export function createWorld(cfg: Cfg, roster: RosterEntry[]): World {
  const sizes: [number, number] = [0, 0];
  const players: Player[] = roster.map((r, i) => {
    sizes[r.team]++;
    const goalie = r.role === "goalie";
    return {
      id: i, uid: r.uid, name: r.name, team: r.team, role: r.role, human: r.human, botCtl: !r.human, diff: r.diff || "normal",
      x: 0, y: 0, vx: 0, vy: 0, r: goalie ? 40 : 34, m: goalie ? 9 : 6, ang: 0, in: emptyInput(),
      lastPass: 0, lastDash: 0, lastEmo: 0, dashT: 0, dvx: 0, dvy: 0, dashCd: 0, kickCd: 0, holding: false, holdT: 0, spin: 0,
      look: r.look, stats: { shots: 0, passes: 0, dashes: 0, saves: 0, goals: 0 }, emoteT: 0, emoteSlot: 0, celeT: 0, ai: null, assist: cfg.assist, hitT: 0,
    } as Player;
  });
  const w: World = {
    cfg, t: 0, players, ball: { x: W / 2, y: H / 2, vx: 0, vy: 0, r: BALL_R, rot: 0 }, score: [...cfg.startScore], clock: cfg.duration,
    phase: "countdown", phaseT: 3.2, evSeq: 0, events: [], lastScorer: -1, lastGoalTeam: -1, overtime: false, lastTouch: -1, lastTouchTeam: [-1, -1],
    winner: -1, endAfterGoal: false, sizes, ended: false, kickoffTeam: 0, countAnnounced: 4,
  };
  resetPositions(w, 0);
  return w;
}

const goalCenter = (team: 0 | 1) => ({ x: team === 0 ? W : 0, y: H / 2 }); // gol que o time ataca

function touch(w: World, p: Player) { w.lastTouch = p.id; w.lastTouchTeam[p.team] = p.id; }

function tryKick(w: World, p: Player, power: number, dx: number, dy: number, kind: "kick" | "pass") {
  const b = w.ball;
  const reach = p.r + b.r + 26;
  if (Math.hypot(b.x - p.x, b.y - p.y) > reach) return false;
  const l = Math.hypot(dx, dy) || 1;
  dx /= l; dy /= l;
  b.vx = dx * power + p.vx * 0.25; b.vy = dy * power + p.vy * 0.25;
  p.vx -= dx * 35; p.vy -= dy * 35;
  touch(w, p);
  emit(w, kind === "pass" ? "pass" : "kick", Math.round(power), p.id);
  return true;
}

function aimDir(w: World, p: Player) {
  let dx = Math.cos(p.ang), dy = Math.sin(p.ang);
  if (p.in.hasAim) { const l = Math.hypot(p.in.ax, p.in.ay) || 1; dx = p.in.ax / l; dy = p.in.ay / l; }
  if (p.assist > 0) {
    const g = goalCenter(p.team);
    const gx = g.x - p.x, gy = g.y - p.y, gl = Math.hypot(gx, gy) || 1;
    const dot = (dx * gx + dy * gy) / gl;
    if (dot > 0.88) {
      const k = p.assist * 0.55;
      dx = dx * (1 - k) + (gx / gl) * k; dy = dy * (1 - k) + (gy / gl) * k;
    }
  }
  return { dx, dy };
}

function doPass(w: World, p: Player) {
  const b = w.ball;
  if (Math.hypot(b.x - p.x, b.y - p.y) > p.r + b.r + 26) return;
  const { dx, dy } = aimDir(w, p);
  let best: Player | null = null, bs = -1;
  for (const q of w.players) {
    if (q.team !== p.team || q === p) continue;
    const qx = q.x - p.x, qy = q.y - p.y, d = Math.hypot(qx, qy);
    if (d < 90) continue;
    const dot = (qx * dx + qy * dy) / d;
    if (dot < 0.5) continue;
    const s = dot * 2 - d / 1400;
    if (s > bs) { bs = s; best = q; }
  }
  if (best) {
    const tx = best.x + best.vx * 0.35 - p.x, ty = best.y + best.vy * 0.35 - p.y, d = Math.hypot(tx, ty);
    tryKick(w, p, clamp(d * 1.5 + 260, 420, 1050), tx, ty, "pass");
  } else tryKick(w, p, 640, dx, dy, "pass");
  p.stats.passes++;
}

function stepPlayer(w: World, p: Player, dt: number, frozen: boolean) {
  const inp = p.in;
  let mx = frozen ? 0 : inp.mx, my = frozen ? 0 : inp.my;
  const mag = Math.hypot(mx, my);
  if (mag > 1) { mx /= mag; my /= mag; }
  const m1 = Math.min(1, mag);
  if (inp.dash !== p.lastDash) {
    p.lastDash = inp.dash;
    if (p.dashCd <= 0 && !frozen) {
      const dx = mag > 0.2 ? mx / mag : Math.cos(p.ang), dy = mag > 0.2 ? my / mag : Math.sin(p.ang);
      const sp = p.role === "goalie" ? 720 : 840;
      p.dashT = p.role === "goalie" ? 0.2 : 0.16; p.dvx = dx * sp; p.dvy = dy * sp; p.dashCd = p.role === "goalie" ? 1.1 : 1.4;
      p.stats.dashes++; emit(w, "dash", p.id);
    }
  }
  p.dashCd = Math.max(0, p.dashCd - dt);
  p.kickCd = Math.max(0, p.kickCd - dt);
  p.hitT = Math.max(0, p.hitT - dt);
  if (p.dashT > 0) { p.dashT -= dt; p.vx = p.dvx; p.vy = p.dvy; }
  else {
    const maxv = (p.role === "goalie" ? 400 : MAXV) * (p.holding ? 0.8 : 1);
    const rate = m1 > 0.05 ? ACC : DEC;
    const k = 1 - Math.exp(-rate * dt);
    p.vx += (mx * maxv - p.vx) * k; p.vy += (my * maxv - p.vy) * k;
  }
  let target = p.ang;
  if (inp.hasAim && !frozen) target = Math.atan2(inp.ay, inp.ax);
  else if (m1 > 0.15) target = Math.atan2(my, mx);
  let da = target - p.ang;
  while (da > Math.PI) da -= Math.PI * 2;
  while (da < -Math.PI) da += Math.PI * 2;
  p.ang += da * (1 - Math.exp(-14 * dt));

  // chute com carga
  if (!frozen) {
    if (inp.kick && !p.holding && p.kickCd <= 0) { p.holding = true; p.holdT = 0; }
    if (p.holding) {
      p.holdT += dt;
      if (!inp.kick || p.holdT > 1.4) {
        p.holding = false; p.kickCd = 0.3;
        const ch = p.holdT < 0.12 ? 0.18 : clamp(p.holdT / 0.7, 0.2, 1);
        const { dx, dy } = aimDir(w, p);
        const mult = p.role === "goalie" ? 1.15 : 1;
        if (tryKick(w, p, (520 + 760 * ch) * mult, dx, dy, "kick")) {
          const g = goalCenter(p.team);
          if (ch > 0.3 && (g.x - p.x) * dx > 0) p.stats.shots++;
        }
      }
    }
    if (inp.pass !== p.lastPass) { p.lastPass = inp.pass; if (p.kickCd <= 0) { doPass(w, p); p.kickCd = 0.22; } }
    if (Math.floor(inp.emo / 10) !== p.lastEmo) {
      p.lastEmo = Math.floor(inp.emo / 10);
      if (inp.emo > 0) { p.emoteSlot = inp.emo % 10; p.emoteT = 2; emit(w, "emote", p.id, p.emoteSlot); }
    }
  }
  p.emoteT = Math.max(0, p.emoteT - dt);
  p.celeT = Math.max(0, p.celeT - dt);
  p.x += p.vx * dt; p.y += p.vy * dt;
  p.spin += (Math.hypot(p.vx, p.vy) * 0.012 + 1.6) * dt;
  // limites
  let minX = p.r, maxX = W - p.r, minY = p.r, maxY = H - p.r;
  if (p.role === "goalie") {
    if (p.team === 0) { minX = p.r + 12; maxX = 420; } else { minX = W - 420; maxX = W - p.r - 12; }
    minY = Y1 - 70; maxY = Y2 + 70;
  }
  if (p.x < minX) { p.x = minX; p.vx = Math.max(0, p.vx); }
  if (p.x > maxX) { p.x = maxX; p.vx = Math.min(0, p.vx); }
  if (p.y < minY) { p.y = minY; p.vy = Math.max(0, p.vy); }
  if (p.y > maxY) { p.y = maxY; p.vy = Math.min(0, p.vy); }
}

type Circ = { x: number; y: number; vx: number; vy: number };
function collide(a: Circ, ra: number, ma: number, b: Circ, rb: number, mb: number, e: number): number {
  const dx = b.x - a.x, dy = b.y - a.y, rr = ra + rb, d2 = dx * dx + dy * dy;
  if (d2 >= rr * rr || d2 === 0) return 0;
  const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, ov = rr - d, tm = ma + mb;
  a.x -= nx * ov * (mb / tm); a.y -= ny * ov * (mb / tm); b.x += nx * ov * (ma / tm); b.y += ny * ov * (ma / tm);
  const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (rel >= 0) return 0;
  const j = (-(1 + e) * rel) / (1 / ma + 1 / mb);
  a.vx -= (j / ma) * nx; a.vy -= (j / ma) * ny; b.vx += (j / mb) * nx; b.vy += (j / mb) * ny;
  return -rel;
}
function staticPost(c: Circ, r: number, px: number, py: number, e: number) {
  const dx = c.x - px, dy = c.y - py, rr = r + POST_R, d2 = dx * dx + dy * dy;
  if (d2 >= rr * rr || d2 === 0) return 0;
  const d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
  c.x = px + nx * rr; c.y = py + ny * rr;
  const vn = c.vx * nx + c.vy * ny;
  if (vn < 0) { c.vx -= (1 + e) * vn * nx; c.vy -= (1 + e) * vn * ny; return -vn; }
  return 0;
}
const POSTS: [number, number][] = [[0, Y1], [0, Y2], [W, Y1], [W, Y2]];

function stepBall(w: World, dt: number) {
  const b = w.ball;
  b.x += b.vx * dt; b.y += b.vy * dt;
  const f = Math.exp(-0.55 * dt);
  b.vx *= f; b.vy *= f;
  const sp = Math.hypot(b.vx, b.vy);
  if (sp > 1500) { b.vx *= 1500 / sp; b.vy *= 1500 / sp; }
  if (sp < 4) { b.vx = b.vy = 0; }
  b.rot += (b.vx * 0.02 + b.vy * 0.01) * dt * 6;
  const e = 0.78, r = b.r;
  for (const [px, py] of POSTS) { const s = staticPost(b, r, px, py, 0.6); if (s > 120) emit(w, "post", Math.round(s)); }
  const inY = b.y > Y1 && b.y < Y2;
  // paredes superior/inferior (campo e gol)
  if (b.x >= 0 && b.x <= W) {
    if (b.y - r < 0) { b.y = r; if (b.vy < 0) { emit(w, "wall", Math.round(-b.vy)); b.vy = -b.vy * e; } }
    if (b.y + r > H) { b.y = H - r; if (b.vy > 0) { emit(w, "wall", Math.round(b.vy)); b.vy = -b.vy * e; } }
  }
  // paredes de fundo (fora da boca do gol)
  for (const side of [0, 1]) {
    const gx = side === 0 ? 0 : W, inward = side === 0 ? 1 : -1;
    const depth = (b.x - gx) * inward; // > 0 dentro do campo
    if (depth - r < 0 && !inY && depth > -r * 2) { b.x = gx + inward * r; const vn = b.vx * inward; if (vn < 0) { emit(w, "wall", Math.round(-vn)); b.vx = -b.vx * e; } }
    if (depth < 0) { // dentro do gol
      if (b.y - r < Y1) { b.y = Y1 + r; if (b.vy < 0) b.vy = -b.vy * 0.4; }
      if (b.y + r > Y2) { b.y = Y2 - r; if (b.vy > 0) b.vy = -b.vy * 0.4; }
      if (depth + GOAL_D - r < 0) { b.x = gx - inward * (GOAL_D - r); b.vx = -b.vx * 0.25; b.vy *= 0.6; }
    }
  }
  if (w.phase === "play") { if (b.x < -r) scoreGoal(w, 1); else if (b.x > W + r) scoreGoal(w, 0); }
}

function scoreGoal(w: World, team: 0 | 1) {
  w.score[team]++;
  w.lastGoalTeam = team;
  const scorer = w.lastTouch >= 0 && w.players[w.lastTouch].team === team ? w.lastTouch : w.lastTouchTeam[team];
  w.lastScorer = scorer;
  if (scorer >= 0) { w.players[scorer].stats.goals++; w.players[scorer].celeT = 3.2; }
  emit(w, "goal", team, scorer);
  w.phase = "goal"; w.phaseT = 3.6;
  const lim = w.cfg.goalLimit;
  w.endAfterGoal = (lim > 0 && w.score[team] >= lim) || w.overtime;
}

export function finishMatch(w: World) {
  w.phase = "end"; w.phaseT = 2.5;
  w.winner = w.score[0] > w.score[1] ? 0 : w.score[1] > w.score[0] ? 1 : -1;
  emit(w, "end", w.winner + 1);
}

export function stepWorld(w: World, dt: number) {
  w.t += dt;
  const frozen = w.phase === "countdown" || w.phase === "end";
  const sub = 2, h = dt / sub;
  for (let s = 0; s < sub; s++) {
    for (const p of w.players) stepPlayer(w, p, h, frozen);
    // disco x disco
    for (let i = 0; i < w.players.length; i++) for (let j = i + 1; j < w.players.length; j++) {
      const a = w.players[i], b = w.players[j];
      const ma = a.m * (a.dashT > 0 ? 2.2 : 1), mb = b.m * (b.dashT > 0 ? 2.2 : 1);
      const imp = collide(a, a.r, ma, b, b.r, mb, 0.7);
      if (imp > 80) { emit(w, "hit", Math.round(imp), a.id, b.id); a.hitT = b.hitT = 0.25; }
    }
    for (const p of w.players) for (const [px, py] of POSTS) staticPost(p, p.r, px, py, 0.4);
    // disco x bola
    if (w.phase !== "countdown") for (const p of w.players) {
      const b = w.ball;
      const toGoalX = p.team === 0 ? 0 : W; // gol defendido
      const speedBefore = Math.hypot(b.vx, b.vy);
      const dashing = p.dashT > 0;
      const imp = collide(p, p.r, p.m * (dashing ? 2.2 : 1), b, b.r, 1, dashing || p.role === "goalie" ? 0.85 : 0.28);
      if (imp > 5) {
        touch(w, p);
        if (imp > 150) emit(w, "kick", Math.round(imp * 0.6), p.id);
        if (p.role === "goalie" && speedBefore > 380 && Math.abs(b.x - toGoalX) < 520) { p.stats.saves++; emit(w, "save", p.id); }
      }
    }
    stepBall(w, h);
  }
  // fases
  w.phaseT -= dt;
  if (w.phase === "countdown") {
    const n = Math.ceil(w.phaseT);
    if (n < w.countAnnounced && n >= 1 && n <= 3) { w.countAnnounced = n; emit(w, "count", n); }
    if (w.phaseT <= 0) { w.phase = "play"; emit(w, "whistle", 1); w.countAnnounced = 4; }
  } else if (w.phase === "play") {
    w.clock -= dt;
    if (w.clock <= 0) {
      w.clock = 0;
      if (w.score[0] === w.score[1] && w.cfg.knockout) { w.overtime = true; emit(w, "whistle", 2); }
      else finishMatch(w);
    }
  } else if (w.phase === "goal") {
    if (w.phaseT <= 0) {
      if (w.endAfterGoal || (w.clock <= 0 && !w.overtime)) finishMatch(w);
      else { resetPositions(w, (1 - w.lastGoalTeam) as 0 | 1); w.phase = "countdown"; w.phaseT = 2.2; w.countAnnounced = 4; w.lastTouch = -1; w.lastTouchTeam = [-1, -1]; }
    }
  } else if (w.phase === "end") {
    if (w.phaseT <= 0) w.ended = true;
  }
}
