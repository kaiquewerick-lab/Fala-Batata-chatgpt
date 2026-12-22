import type { GoalFxKind, Pal } from "@/game/catalog";
import { hr, rgba } from "./discArt";

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
export const FX_DURATION = 3.4;
const R = hr;
const cl = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));

function star(ctx: Ctx, x: number, y: number, ro: number, ri: number, n = 5, rot = -Math.PI / 2) {
  ctx.beginPath();
  for (let i = 0; i < n * 2; i++) { const r = i % 2 ? ri : ro, a = rot + (i * Math.PI) / n; i ? ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r) : ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
  ctx.closePath();
}
function heart(ctx: Ctx, x: number, y: number, s: number) {
  ctx.beginPath(); ctx.moveTo(x, y + s * 0.4);
  ctx.bezierCurveTo(x - s, y - s * 0.2, x - s * 0.5, y - s * 0.9, x, y - s * 0.4);
  ctx.bezierCurveTo(x + s * 0.5, y - s * 0.9, x + s, y - s * 0.2, x, y + s * 0.4); ctx.closePath();
}

/** Desenha o efeito de gol (sem estado). p = progresso 0..1 | (cx,cy) = boca do gol na tela | dir = lado do campo (+1/-1) | S = escala. */
export function drawGoalFx(ctx: Ctx, kind: GoalFxKind, pal: Pal, p: number, cx: number, cy: number, S: number, dir: number, sw: number, sh: number) {
  const T = p * FX_DURATION;
  const env = p > 0.82 ? (1 - p) / 0.18 : 1;
  ctx.save();
  ctx.globalAlpha = env;
  const add = () => { ctx.globalCompositeOperation = "lighter"; };
  switch (kind) {
    case "confetti":
      for (let i = 0; i < 170; i++) {
        const a = -Math.PI / 2 + (R(i, 1) - 0.5) * 2.5 + dir * 0.35, v = (260 + 620 * R(i, 2)) * S, t = T;
        const x = cx + Math.cos(a) * v * t * 0.6 + Math.sin(t * 3 + i) * 12 * S, y = cy + Math.sin(a) * v * t * 0.6 + 0.5 * 650 * S * t * t * 0.55;
        const rot = t * (3 + R(i, 3) * 8), w = (7 + R(i, 4) * 7) * S;
        ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(1, Math.cos(rot * 1.3)); ctx.fillStyle = pal[i % 3]; ctx.fillRect(-w / 2, -w / 4, w, w / 2); ctx.restore();
      }
      break;
    case "fireworks":
      for (let b = 0; b < 6; b++) {
        const tt = T - b * 0.42;
        if (tt < 0) continue;
        const bx = cx + dir * (120 + R(b, 1) * 420) * S, by = cy - (170 + R(b, 2) * 260) * S;
        if (tt < 0.45) { const q = tt / 0.45; ctx.strokeStyle = rgba(pal[b % 3], 0.9); ctx.lineWidth = 3 * S; ctx.beginPath(); ctx.moveTo(bx, cy + (by - cy) * Math.max(0, q - 0.2)); ctx.lineTo(bx, cy + (by - cy) * q); ctx.stroke(); continue; }
        const bt = tt - 0.45;
        if (bt > 1.5) continue;
        add();
        if (bt < 0.12) { const g = ctx.createRadialGradient(bx, by, 0, bx, by, 120 * S); g.addColorStop(0, rgba("#ffffff", 0.8 - bt * 6)); g.addColorStop(1, "rgba(255,255,255,0)"); ctx.fillStyle = g; ctx.fillRect(bx - 120 * S, by - 120 * S, 240 * S, 240 * S); }
        for (let i = 0; i < 46; i++) {
          const an = (i / 46) * TAU + R(b, 3), sp = (130 + 100 * R(i, b)) * S;
          const d = sp * bt * (1 - bt * 0.25), d0 = sp * Math.max(0, bt - 0.06) * (1 - bt * 0.25), g = 90 * S * bt * bt;
          ctx.strokeStyle = rgba(pal[(b + i) % 3], Math.max(0, 1 - bt / 1.5)); ctx.lineWidth = 2.6 * S;
          ctx.beginPath(); ctx.moveTo(bx + Math.cos(an) * d0, by + Math.sin(an) * d0 + g * 0.9); ctx.lineTo(bx + Math.cos(an) * d, by + Math.sin(an) * d + g); ctx.stroke();
        }
      }
      break;
    case "shockwave":
      add();
      for (let k = 0; k < 4; k++) {
        const tt = T - k * 0.22, q = tt / 1.8;
        if (tt < 0 || q > 1) continue;
        ctx.beginPath(); ctx.ellipse(cx, cy, q * 560 * S, q * 560 * S * 0.55, 0, 0, TAU);
        ctx.lineWidth = (1 - q) * 28 * S + 1; ctx.strokeStyle = rgba(pal[k % 2], 1 - q); ctx.stroke();
      }
      if (T < 0.5) { const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 220 * S); g.addColorStop(0, rgba(pal[1], 1 - T * 2)); g.addColorStop(1, "rgba(0,0,0,0)"); ctx.fillStyle = g; ctx.fillRect(cx - 220 * S, cy - 220 * S, 440 * S, 440 * S); }
      for (let i = 0; i < 40; i++) { const a = R(i, 1) * TAU, d = (80 + R(i, 2) * 420) * S * Math.min(1, T / 1.2); ctx.fillStyle = rgba(pal[i % 3], Math.max(0, 1 - T / 1.8)); ctx.fillRect(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.55, 5 * S, 5 * S); }
      break;
    case "lightning":
      for (let b = 0; b < 8; b++) {
        const tt = T - b * 0.3;
        if (tt < 0 || tt > 0.34) continue;
        const al = 1 - tt / 0.34, q = Math.floor(tt * 30);
        const x0 = cx + dir * (R(b, 1) - 0.2) * 300 * S + (R(b, 2) - 0.5) * 200 * S, x1 = cx + dir * (R(b, 5) * 120) * S;
        const y1 = cy + (R(b, 6) - 0.4) * 60 * S, y0 = cy - 760 * S;
        add();
        for (const [w, col, a2] of [[16 * S, pal[0], 0.3], [5 * S, pal[1], 0.95]] as const) {
          ctx.beginPath(); ctx.moveTo(x0, y0);
          for (let s = 1; s <= 14; s++) { const f = s / 14; ctx.lineTo(x0 + (x1 - x0) * f + (s < 14 ? (R(s + q, b) - 0.5) * 90 * S : 0), y0 + (y1 - y0) * f); }
          ctx.lineWidth = w; ctx.strokeStyle = rgba(col, al * a2); ctx.stroke();
        }
        ctx.beginPath(); ctx.ellipse(x1, y1, 80 * S * (1 - al * 0.3), 36 * S, 0, 0, TAU); ctx.fillStyle = rgba(pal[0], al * 0.5); ctx.fill();
        if (b === 0 || b === 3) { ctx.fillStyle = rgba("#ffffff", al * 0.22); ctx.fillRect(0, 0, sw, sh); }
      }
      break;
    case "fire": {
      add();
      const k = cl(T / 0.3) * cl((3.0 - T) / 0.6);
      for (let i = 0; i < 150; i++) {
        const ph = (T * 1.3 + R(i, 1)) % 1;
        const x = cx + (R(i, 2) - 0.5) * 190 * S * (1 - ph * 0.4) + dir * 40 * S, y = cy - ph * (380 + R(i, 3) * 170) * S;
        const rad = (1 - ph) * (34 + R(i, 4) * 22) * S + 3 * S;
        ctx.fillStyle = rgba(ph < 0.3 ? pal[1] : ph < 0.65 ? pal[0] : pal[2], (1 - ph) * 0.5 * k); ctx.beginPath(); ctx.arc(x, y, rad, 0, TAU); ctx.fill();
      }
      break;
    }
    case "beam": {
      add();
      const k = cl(T / 0.25) * cl((3.2 - T) / 0.6), wv = (60 + 34 * Math.sin(T * 20)) * S * k;
      const g = ctx.createLinearGradient(cx - wv, 0, cx + wv, 0);
      g.addColorStop(0, rgba(pal[0], 0)); g.addColorStop(0.5, rgba(pal[1], 0.95)); g.addColorStop(1, rgba(pal[0], 0));
      ctx.fillStyle = g; ctx.fillRect(cx - wv, cy - 900 * S, wv * 2, 900 * S + 20 * S);
      const hh = (24 + 10 * Math.sin(T * 25)) * S * k, g2 = ctx.createLinearGradient(0, cy - hh, 0, cy + hh);
      g2.addColorStop(0, rgba(pal[0], 0)); g2.addColorStop(0.5, rgba(pal[1], 0.9)); g2.addColorStop(1, rgba(pal[0], 0));
      ctx.fillStyle = g2; const len = 1500 * S * cl(T / 0.5); ctx.fillRect(dir > 0 ? cx : cx - len, cy - hh, len, hh * 2);
      for (let i = 0; i < 50; i++) { const ph = (T * 0.9 + R(i, 1)) % 1; ctx.fillStyle = rgba(pal[i % 2], (1 - ph) * k); ctx.beginPath(); ctx.arc(cx + (R(i, 2) - 0.5) * wv * 2.6, cy - ph * 700 * S, (2 + R(i, 3) * 4) * S, 0, TAU); ctx.fill(); }
      ctx.beginPath(); ctx.ellipse(cx, cy, 130 * S * k, 60 * S * k, 0, 0, TAU); ctx.strokeStyle = rgba(pal[1], 0.9 * k); ctx.lineWidth = 6 * S; ctx.stroke();
      break;
    }
    case "stars":
      add();
      for (let i = 0; i < 90; i++) {
        const t = T - R(i, 3) * 1.4;
        if (t < 0) continue;
        const x = cx + (R(i, 1) - 0.5) * 1150 * S + dir * 220 * S + Math.sin(t * 2 + i) * 20 * S, y = cy - 650 * S + t * 480 * S * (0.7 + R(i, 4) * 0.6);
        const sz = (8 + R(i, 5) * 15) * S;
        ctx.fillStyle = rgba(pal[i % 3], (0.5 + 0.5 * Math.sin(T * 9 + i)) * 0.95); star(ctx, x, y, sz, sz * 0.42, 5, T * 3 + i); ctx.fill();
      }
      break;
    case "hearts":
      for (let i = 0; i < 50; i++) {
        const t = T - R(i, 1) * 1.6;
        if (t < 0) continue;
        const x = cx + (R(i, 2) - 0.5) * 640 * S + dir * 170 * S + Math.sin(t * 3 + i) * 30 * S, y = cy - t * (120 + R(i, 3) * 160) * S;
        ctx.fillStyle = rgba(pal[i % 3], Math.max(0, 1 - t / 2.3)); heart(ctx, x, y, (14 + R(i, 4) * 22) * S * Math.min(1, t * 3)); ctx.fill();
      }
      break;
    case "snow":
      ctx.strokeStyle = rgba(pal[1], Math.max(0, 1 - T)); ctx.lineWidth = 3 * S;
      if (T < 1) for (let a = 0; a < 6; a++) { const an = (a * TAU) / 6, d = T * 320 * S; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(an) * d, cy + Math.sin(an) * d * 0.6); ctx.stroke(); }
      for (let i = 0; i < 160; i++) {
        const t = T - R(i, 1) * 1.2;
        if (t < 0) continue;
        ctx.fillStyle = rgba(pal[i % 3], 0.9); ctx.beginPath(); ctx.arc(cx + (R(i, 2) - 0.5) * 1400 * S + Math.sin(t * 1.5 + i) * 30 * S, cy - 640 * S + t * (160 + R(i, 3) * 180) * S, (2 + R(i, 4) * 4) * S, 0, TAU); ctx.fill();
      }
      break;
    case "petals":
      for (let i = 0; i < 100; i++) {
        const t = T - R(i, 1) * 1.2;
        if (t < 0) continue;
        const up = Math.sin(Math.min(t, 1.3) * 1.2) * 300 * R(i, 3), x = cx + (R(i, 2) - 0.5) * 820 * S + Math.sin(t * 2 + i) * 70 * S + dir * 120 * S, y = cy - 80 * S - up * S + Math.max(0, t - 1.3) * 140 * S;
        ctx.save(); ctx.translate(x, y); ctx.rotate(t * 3 + i); ctx.fillStyle = rgba(pal[i % 3], Math.max(0, 1 - t / 2.6)); ctx.beginPath(); ctx.ellipse(0, 0, 11 * S, 5.5 * S, 0, 0, TAU); ctx.fill(); ctx.restore();
      }
      break;
    case "pixels": {
      const s = 10 * S;
      for (let i = 0; i < 160; i++) {
        const t = T - R(i, 1) * 0.4;
        if (t < 0) continue;
        const a = R(i, 2) * TAU, v = (120 + R(i, 3) * 520) * S;
        ctx.fillStyle = rgba(pal[i % 3], Math.max(0, 1 - t / 2.4)); ctx.fillRect(Math.round((cx + Math.cos(a) * v * t * 0.7) / s) * s, Math.round((cy + Math.sin(a) * v * t * 0.7 + 260 * S * t * t) / s) * s, s, s);
      }
      add();
      for (let b = 0; b < 7; b++) if ((Math.floor(T * 14) + b) % 5 === 0) { ctx.fillStyle = rgba(pal[b % 3], 0.3); ctx.fillRect(0, R(Math.floor(T * 14), b) * sh, sw, (6 + R(b, 2) * 14) * S); }
      break;
    }
    case "blackhole": {
      const grow = cl(T / 0.8), r0 = 90 * S * grow, k = cl((3.2 - T) / 0.5);
      const hx = cx + dir * 150 * S, hy = cy - 90 * S;
      add();
      for (let i = 0; i < 130; i++) {
        const ph = 1 - ((T * 0.5 + R(i, 2)) % 1), ang = R(i, 1) * TAU + T * (2 + (1 - ph) * 5), rad = ph * r0 * 4.4 + r0;
        ctx.fillStyle = rgba(pal[i % 2], (1 - ph * 0.7) * 0.9 * k); ctx.beginPath(); ctx.arc(hx + Math.cos(ang) * rad, hy + Math.sin(ang) * rad * 0.42, (1.5 + R(i, 3) * 3) * S, 0, TAU); ctx.fill();
      }
      for (let kk = 0; kk < 8; kk++) { ctx.beginPath(); ctx.ellipse(hx, hy, r0 * (1.2 + kk * 0.14), r0 * (1.2 + kk * 0.14) * 0.42, 0, 0, TAU); ctx.strokeStyle = rgba(pal[kk % 2], (0.5 - kk * 0.05) * k); ctx.lineWidth = 3 * S; ctx.stroke(); }
      ctx.globalCompositeOperation = "source-over";
      ctx.beginPath(); ctx.arc(hx, hy, r0 * 0.78, 0, TAU); ctx.fillStyle = rgba(pal[2], 0.97 * k); ctx.shadowColor = pal[1]; ctx.shadowBlur = 30 * S; ctx.fill(); ctx.shadowBlur = 0;
      if (T > 2.7) { const q = (T - 2.7) / 0.7; ctx.beginPath(); ctx.ellipse(hx, hy, q * 700 * S, q * 700 * S * 0.5, 0, 0, TAU); ctx.strokeStyle = rgba(pal[0], 1 - q); ctx.lineWidth = 12 * S * (1 - q); ctx.stroke(); }
      break;
    }
    case "meteors":
      add();
      for (let i = 0; i < 18; i++) {
        const t = T - R(i, 1) * 1.8, dur = 0.85;
        if (t < 0 || t > dur + 0.6) continue;
        const sx = cx + dir * (R(i, 2) * 700 + 60) * S - 420 * S, sy = cy - 720 * S, ex = cx + dir * (R(i, 3) * 520) * S + 40 * S, ey = cy + (R(i, 4) - 0.3) * 150 * S;
        const q = Math.min(1, t / dur), x = sx + (ex - sx) * q, y = sy + (ey - sy) * q;
        if (t < dur) {
          const lx = (ex - sx) * 0.3, ly = (ey - sy) * 0.3, g = ctx.createLinearGradient(x, y, x - lx, y - ly);
          g.addColorStop(0, rgba(pal[1], 0.95)); g.addColorStop(1, rgba(pal[0], 0));
          ctx.strokeStyle = g; ctx.lineWidth = 12 * S; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - lx, y - ly); ctx.stroke();
          ctx.fillStyle = rgba(pal[1], 1); ctx.beginPath(); ctx.arc(x, y, 9 * S, 0, TAU); ctx.fill();
        } else {
          const u = (t - dur) / 0.6; ctx.beginPath(); ctx.ellipse(ex, ey, u * 130 * S, u * 55 * S, 0, 0, TAU); ctx.strokeStyle = rgba(pal[0], 1 - u); ctx.lineWidth = 6 * S; ctx.stroke();
          for (let s = 0; s < 8; s++) { const a = (s / 8) * TAU; ctx.fillStyle = rgba(pal[1], 1 - u); ctx.fillRect(ex + Math.cos(a) * u * 110 * S, ey + Math.sin(a) * u * 50 * S - u * 30 * S, 4 * S, 4 * S); }
        }
      }
      break;
    case "galaxy": {
      add();
      const grow = 1 - Math.pow(1 - cl(T / 1.2), 3), k = cl((3.2 - T) / 0.6), gx = cx + dir * 200 * S, gy = cy - 130 * S;
      const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, 150 * S * grow);
      g.addColorStop(0, rgba(pal[2], 0.8 * k)); g.addColorStop(1, rgba(pal[0], 0)); ctx.fillStyle = g; ctx.fillRect(gx - 160 * S, gy - 160 * S, 320 * S, 320 * S);
      for (let i = 0; i < 330; i++) {
        const arm = i % 3, rad = Math.pow(R(i, 1), 0.6) * 430 * S * grow, th = (arm * TAU) / 3 + (rad / S) * 0.013 + T * 0.6;
        ctx.fillStyle = rgba(pal[i % 3], (0.35 + R(i, 4) * 0.6) * k); ctx.beginPath(); ctx.arc(gx + Math.cos(th) * rad, gy + Math.sin(th) * rad * 0.42, (1 + R(i, 2) * 3) * S, 0, TAU); ctx.fill();
      }
      break;
    }
    case "bubbles":
      for (let i = 0; i < 70; i++) {
        const t = T - R(i, 1) * 1.6;
        if (t < 0) continue;
        const x = cx + (R(i, 2) - 0.5) * 420 * S + Math.sin(t * 3 + i) * 20 * S + dir * 110 * S, y = cy - t * (90 + R(i, 3) * 140) * S, rr = (10 + R(i, 4) * 30) * S, al = Math.max(0, 1 - t / 2.4);
        ctx.beginPath(); ctx.arc(x, y, rr, 0, TAU); ctx.fillStyle = rgba(pal[i % 2], 0.12 * al); ctx.fill(); ctx.strokeStyle = rgba(pal[i % 2], 0.85 * al); ctx.lineWidth = 2 * S; ctx.stroke();
        ctx.fillStyle = rgba("#ffffff", 0.8 * al); ctx.beginPath(); ctx.arc(x - rr * 0.35, y - rr * 0.35, rr * 0.18, 0, TAU); ctx.fill();
      }
      break;
    case "coins":
      for (let i = 0; i < 80; i++) {
        const t = T - R(i, 1) * 1.3;
        if (t < 0) continue;
        const x = cx + (R(i, 2) - 0.5) * 900 * S + dir * 150 * S, y = cy - 640 * S + t * (320 + R(i, 3) * 300) * S, rx = Math.abs(Math.cos(t * 6 + i)) * 15 * S + 1.5 * S;
        ctx.beginPath(); ctx.ellipse(x, y, rx, 15 * S, 0, 0, TAU); ctx.fillStyle = pal[0]; ctx.fill(); ctx.strokeStyle = pal[2]; ctx.lineWidth = 2 * S; ctx.stroke();
        ctx.beginPath(); ctx.ellipse(x, y, rx * 0.55, 9 * S, 0, 0, TAU); ctx.strokeStyle = pal[1]; ctx.stroke();
      }
      break;
    case "runes": {
      const grow = cl(T / 0.6), k = cl((3.2 - T) / 0.5), gx = cx + dir * 190 * S, gy = cy - 40 * S, glyphs = "ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟ";
      add();
      for (let ring = 0; ring < 3; ring++) {
        const rr = (110 + ring * 75) * S * grow, rot = T * (ring % 2 ? -0.9 : 0.9), n = 8 + ring * 4;
        ctx.beginPath(); ctx.ellipse(gx, gy, rr, rr * 0.5, 0, 0, TAU); ctx.strokeStyle = rgba(pal[ring % 2], 0.85 * k); ctx.lineWidth = 3 * S; ctx.stroke();
        ctx.font = `${24 * S}px serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = rgba(pal[(ring + 1) % 2], k);
        for (let i = 0; i < n; i++) { const a = rot + (i * TAU) / n; ctx.fillText(glyphs[(i * 3 + ring) % glyphs.length], gx + Math.cos(a) * rr, gy + Math.sin(a) * rr * 0.5); }
      }
      if (T > 0.5) for (let i = 0; i < 6; i++) { const a = (i * TAU) / 6 + T * 0.5, px = gx + Math.cos(a) * 150 * S, py = gy + Math.sin(a) * 75 * S, g = ctx.createLinearGradient(0, py - 260 * S, 0, py); g.addColorStop(0, rgba(pal[0], 0)); g.addColorStop(1, rgba(pal[1], 0.55 * k)); ctx.fillStyle = g; ctx.fillRect(px - 8 * S, py - 260 * S, 16 * S, 260 * S); }
      break;
    }
    case "sonic":
      add();
      for (let k = 0; k < 5; k++) {
        const tt = T - k * 0.14, q = tt / 1.2;
        if (tt < 0 || q > 1) continue;
        for (let c = 0; c < 3; c++) { ctx.beginPath(); ctx.ellipse(cx + (c - 1) * 5 * S, cy, q * 720 * S, q * 720 * S * 0.5, 0, 0, TAU); ctx.strokeStyle = rgba(pal[c], (1 - q) * 0.9); ctx.lineWidth = (1 - q) * 14 * S + 1; ctx.stroke(); }
      }
      for (let i = 0; i < 28; i++) { const a = (i / 28) * TAU, q = cl(T / 1.1); ctx.strokeStyle = rgba(pal[i % 3], (1 - q) * 0.7); ctx.lineWidth = 2 * S; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * q * 300 * S, cy + Math.sin(a) * q * 150 * S); ctx.lineTo(cx + Math.cos(a) * q * 620 * S, cy + Math.sin(a) * q * 310 * S); ctx.stroke(); }
      break;
    case "aurora": {
      add();
      const k = cl(T / 0.8) * cl((3.2 - T) / 0.6), step = 12 * S, x0 = cx - 760 * S;
      for (let b = 0; b < 4; b++) for (let x = 0; x < 1520 * S; x += step) {
        const xx = x0 + x, yy = cy - (330 + b * 40) * S + Math.sin(xx / S * 0.006 + T * 1.4 + b) * 60 * S, hh = (150 + 60 * Math.sin(xx / S * 0.01 + T + b)) * S;
        const g = ctx.createLinearGradient(0, yy - hh, 0, yy + hh * 0.2); g.addColorStop(0, rgba(pal[b % 3], 0)); g.addColorStop(1, rgba(pal[b % 3], 0.3 * k)); ctx.fillStyle = g; ctx.fillRect(xx, yy - hh, step + 1, hh * 1.2);
      }
      for (let i = 0; i < 40; i++) { ctx.fillStyle = rgba("#ffffff", (0.4 + 0.6 * Math.sin(T * 5 + i)) * k * 0.8); ctx.fillRect(x0 + R(i, 1) * 1500 * S, cy - 700 * S + R(i, 2) * 400 * S, 2.5 * S, 2.5 * S); }
      break;
    }
    case "vortex": {
      add();
      const k = cl(T / 0.4) * cl((3.2 - T) / 0.6), vx = cx + dir * 150 * S;
      for (let i = 0; i < 230; i++) {
        const h = (T * 0.5 + R(i, 1)) % 1, rad = (30 + h * 220) * S * (0.7 + R(i, 2) * 0.6), ang = T * 5 * (1 - h * 0.5) + R(i, 3) * TAU;
        ctx.fillStyle = rgba(pal[i % 3], Math.sin(h * Math.PI) * 0.9 * k); ctx.beginPath(); ctx.arc(vx + Math.cos(ang) * rad, cy - h * 540 * S + Math.sin(ang) * rad * 0.35, (3 + R(i, 4) * 5) * S * (1 - h * 0.5), 0, TAU); ctx.fill();
      }
      ctx.beginPath(); ctx.ellipse(vx, cy, 150 * S, 52 * S, 0, 0, TAU); ctx.strokeStyle = rgba(pal[0], 0.7 * k); ctx.lineWidth = 5 * S; ctx.stroke();
      break;
    }
  }
  ctx.restore();
}
