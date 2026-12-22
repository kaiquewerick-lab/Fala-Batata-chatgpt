import { DIFFICULTIES, type Difficulty } from "@/game/progression";
import { BALL_R, GOAL_W, H, W, Y1, Y2, type AIState, type Player, type World } from "./physics";

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 0.8;

function newAI(w: World, p: Player): AIState {
  return { tNext: 0, seen: { x: w.ball.x, y: w.ball.y, vx: 0, vy: 0 }, kickT: 0, kicking: false, aimX: 1, aimY: 0, tx: p.x, ty: p.y, dashT: 0, emoT: 0 };
}

function moveTo(p: Player, tx: number, ty: number, speed = 1) {
  const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy);
  if (d < 6) { p.in.mx = 0; p.in.my = 0; return; }
  const mag = clamp(d / 70, 0.12, 1) * speed;
  p.in.mx = (dx / d) * mag; p.in.my = (dy / d) * mag;
}

function laneFree(w: World, p: Player, tx: number, ty: number) {
  const sx = tx - p.x, sy = ty - p.y, sl = Math.hypot(sx, sy) || 1;
  for (const o of w.players) {
    if (o.team === p.team) continue;
    const t = clamp(((o.x - p.x) * sx + (o.y - p.y) * sy) / (sl * sl), 0, 1);
    if (Math.hypot(p.x + sx * t - o.x, p.y + sy * t - o.y) < 62) return false;
  }
  return true;
}

export function botThink(w: World, p: Player, dt: number) {
  if (!p.ai) p.ai = newAI(w, p);
  const ai = p.ai;
  const D = DIFFICULTIES[(p.diff as Difficulty) in DIFFICULTIES ? (p.diff as Difficulty) : "normal"];
  const inp = p.in;
  inp.hasAim = false;
  if (w.phase === "countdown" || w.phase === "end") { inp.mx = inp.my = 0; inp.kick = false; return; }
  // percepção com atraso
  ai.tNext -= dt;
  if (ai.tNext <= 0) { ai.tNext = D.react * rnd(0.7, 1.3); ai.seen = { x: w.ball.x, y: w.ball.y, vx: w.ball.vx, vy: w.ball.vy }; }
  const b = ai.seen, ball = w.ball;
  const dirX = p.team === 0 ? 1 : -1;
  const ownX = p.team === 0 ? 0 : W, oppX = W - ownX;
  const speed = D.speed;

  // chute em andamento
  if (ai.kicking) {
    ai.kickT -= dt;
    inp.hasAim = true; inp.ax = ai.aimX; inp.ay = ai.aimY; inp.kick = true;
    if (ai.kickT <= 0) { ai.kicking = false; inp.kick = false; }
    moveTo(p, ball.x, ball.y, 0.4 * speed);
    return;
  }
  inp.kick = false;

  const mates = w.players.filter((q) => q.team === p.team && q !== p);
  const opps = w.players.filter((q) => q.team !== p.team);
  const dBall = (q: Player) => Math.hypot(q.x - b.x, q.y - b.y) + (q.role === "goalie" ? 400 : 0);
  const teamField = [p, ...mates].filter((q) => q.role === "field");
  const chaser = teamField.reduce((best, q) => (dBall(q) < dBall(best) ? q : best), teamField[0] ?? p);
  const iChase = chaser === p;
  const myDist = Math.hypot(ball.x - p.x, ball.y - p.y);
  const inReach = myDist < p.r + BALL_R + 24;
  const oppClosest = Math.min(...opps.map((o) => Math.hypot(o.x - ball.x, o.y - ball.y)), 9999);
  const ballInOwnHalf = (ball.x - W / 2) * dirX < 0;
  const solo = w.sizes[p.team] === 1;

  const shoot = () => {
    const gy = H / 2 + (Math.random() < 0.5 ? -1 : 1) * (GOAL_W / 2 - 55);
    let ax = oppX - ball.x, ay = gy - ball.y;
    const l = Math.hypot(ax, ay) || 1; ax /= l; ay /= l;
    const err = gauss() * D.error;
    const c = Math.cos(err), s = Math.sin(err);
    ai.aimX = ax * c - ay * s; ai.aimY = ax * s + ay * c;
    ai.kicking = true; ai.kickT = rnd(0.22, 0.55);
  };

  if (p.role === "goalie") {
    const gx = ownX + dirX * clamp(Math.hypot(ball.x - ownX, ball.y - H / 2) * 0.14, 64, 150);
    let ty = H / 2 + clamp((b.y - H / 2) * 0.5, -GOAL_W / 2 + 25, GOAL_W / 2 - 25);
    const toward = b.vx * -dirX > 160;
    if (toward) {
      const t = (gx - b.x) / (b.vx || 1);
      if (t > 0 && t < 1.6) ty = clamp(b.y + b.vy * t, Y1 - 10, Y2 + 10);
      if (t > 0 && t < 0.45 && p.dashCd <= 0 && Math.abs(ty - p.y) > 40 && Math.random() < D.dash) inp.dash++;
    }
    const inBox = Math.abs(ball.x - ownX) < 330 && Math.abs(ball.y - H / 2) < 230;
    if (inBox && Math.hypot(ball.vx, ball.vy) < 260 && opps.every((o) => Math.hypot(o.x - ball.x, o.y - ball.y) > 120)) {
      moveTo(p, ball.x - dirX * 18, ball.y, speed);
      if (inReach) {
        ai.aimX = dirX * 0.8; ai.aimY = (ball.y > H / 2 ? -1 : 1) * 0.6; ai.kicking = true; ai.kickT = 0.3;
      }
    } else moveTo(p, gx, ty, speed * 1.1);
    inp.hasAim = false;
    return;
  }

  if (iChase) {
    const toGx = oppX - ball.x, toGy = H / 2 - ball.y, tl = Math.hypot(toGx, toGy) || 1;
    const underPressure = opps.some((o) => Math.hypot(o.x - p.x, o.y - p.y) < 130);
    const oppHasBall = oppClosest < myDist - 25;
    if (solo && oppHasBall && ballInOwnHalf && myDist > 260) {
      // 1v1: recompõe a defesa entre bola e gol
      const dx = ball.x - ownX, dy = ball.y - H / 2, dl = Math.hypot(dx, dy) || 1;
      moveTo(p, ownX + (dx / dl) * clamp(dl * 0.5, 180, 420), H / 2 + (dy / dl) * clamp(dl * 0.35, 0, 180), speed);
    } else if (inReach) {
      const goalDist = Math.hypot(oppX - ball.x, H / 2 - ball.y);
      const mate = mates.filter((q) => q.role === "field").map((q) => ({ q, adv: (q.x - p.x) * dirX, d: Math.hypot(q.x - p.x, q.y - p.y) }))
        .filter((m) => m.adv > 140 && m.d > 160 && m.d < 750 && laneFree(w, p, m.q.x, m.q.y)).sort((a, c) => c.adv - a.adv)[0];
      if (goalDist < 640 && (tl > 1) && Math.random() < 0.06 + (underPressure ? 0.08 : 0) + (640 - goalDist) / 4000) shoot();
      else if (mate && underPressure && Math.random() < 0.05) { inp.pass++; p.in.hasAim = true; inp.ax = mate.q.x - p.x; inp.ay = mate.q.y - p.y; }
      else if (!ballInOwnHalf || !underPressure) moveTo(p, ball.x + (toGx / tl) * 140, ball.y + (toGy / tl) * 140, speed);
      else { // limpa a bola
        ai.aimX = dirX; ai.aimY = (ball.y > H / 2 ? -0.5 : 0.5); ai.kicking = true; ai.kickT = 0.2;
      }
      if (underPressure && p.dashCd <= 0 && Math.random() < 0.01 * D.dash && !ballInOwnHalf) inp.dash++;
    } else {
      // contorna a bola para ficar atrás dela em relação ao gol
      const lx = b.x + b.vx * 0.22, ly = b.y + b.vy * 0.22;
      const bx = lx - (toGx / tl) * (p.r + BALL_R + 10), by = ly - (toGy / tl) * (p.r + BALL_R + 10);
      const behind = (p.x - lx) * dirX < -10;
      if (behind || myDist < 150) moveTo(p, lx, ly, speed);
      else moveTo(p, bx, by - Math.sign(ly - p.y) * 60, speed);
      if (myDist > 160 && myDist < 340 && p.dashCd <= 0 && Math.random() < 0.012 * D.dash && ((ball.x - p.x) * dirX > -50 || ballInOwnHalf)) inp.dash++;
    }
    return;
  }

  // jogadores de apoio
  const dx = ball.x - ownX, dy = ball.y - H / 2, dl = Math.hypot(dx, dy) || 1;
  const sorted = [...teamField].sort((a, c) => (a.x - c.x) * dirX); // mais recuado primeiro
  const isDefender = teamField.length >= 3 ? sorted[0] === p : teamField.length === 2 && sorted[0] === p && ballInOwnHalf;
  if (isDefender) moveTo(p, ownX + (dx / dl) * clamp(dl * 0.5, 190, 430), H / 2 + (dy / dl) * clamp(dl * 0.4, -200, 200), speed);
  else {
    const mateHas = Math.hypot(chaser.x - ball.x, chaser.y - ball.y) < 90;
    const side = chaser.y > H / 2 ? -1 : 1;
    const tx = mateHas ? oppX - dirX * clamp(Math.abs(oppX - ball.x) * 0.45 + 160, 220, 520) : ball.x + dirX * 190;
    moveTo(p, clamp(tx, 120, W - 120), clamp(H / 2 + side * 190 + (ball.y - H / 2) * 0.3, 90, H - 90), speed * 0.95);
    if (inReach) { ai.aimX = dirX; ai.aimY = (H / 2 - ball.y) / 400; ai.kicking = true; ai.kickT = 0.22; }
  }
}

export function celebrateBots(w: World, scoringTeam: number) {
  // Bots comemoram ocasionalmente com emotes.
  for (const p of w.players) {
    if (!p.botCtl || p.team !== scoringTeam || Math.random() > 0.3) continue;
    const slots = p.look.emotes.map((e, i) => (e ? i : -1)).filter((i) => i >= 0);
    if (slots.length) p.in.emo = (Math.floor(p.in.emo / 10) + 1) * 10 + slots[Math.floor(Math.random() * slots.length)];
  }
}
