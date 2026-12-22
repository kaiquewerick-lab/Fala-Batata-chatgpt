import type { AccKind, DiscDesign, DiscFxKind, Pattern, TrailKind } from "@/game/catalog";

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

export function parse(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h.padEnd(6, "0").slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function rgba(hex: string, a: number) { const [r, g, b] = parse(hex); return `rgba(${r},${g},${b},${a})`; }
export function shade(hex: string, amt: number) {
  const [r, g, b] = parse(hex);
  const t = amt < 0 ? 0 : 255, k = Math.abs(amt);
  return `rgb(${Math.round(r + (t - r) * k)},${Math.round(g + (t - g) * k)},${Math.round(b + (t - b) * k)})`;
}
export function mix(a: string, b: string, k: number) {
  const x = parse(a), y = parse(b);
  return `rgb(${Math.round(x[0] + (y[0] - x[0]) * k)},${Math.round(x[1] + (y[1] - x[1]) * k)},${Math.round(x[2] + (y[2] - x[2]) * k)})`;
}
export const hr = (i: number, salt = 0) => { const s = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453; return s - Math.floor(s); };

function poly(ctx: Ctx, pts: [number, number][]) { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); }
function starPath(ctx: Ctx, n: number, ro: number, ri: number, rot = -Math.PI / 2) {
  ctx.beginPath();
  for (let i = 0; i < n * 2; i++) { const r = i % 2 ? ri : ro, a = rot + (i * Math.PI) / n; i ? ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  ctx.closePath();
}

function pattern(ctx: Ctx, p: Pattern, r: number, a: string, b: string, c: string, t: number) {
  ctx.lineJoin = "round"; ctx.lineCap = "round";
  switch (p) {
    case "plain": break;
    case "ring": [0.74, 0.54, 0.34].forEach((k, i) => { ctx.beginPath(); ctx.arc(0, 0, r * k, 0, TAU); ctx.strokeStyle = i % 2 ? c : b; ctx.lineWidth = r * 0.07; ctx.stroke(); }); break;
    case "stripes": ctx.fillStyle = b; for (let i = 0; i < 8; i += 2) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r, (i * TAU) / 8, ((i + 1) * TAU) / 8); ctx.fill(); } break;
    case "star": starPath(ctx, 5, r * 0.78, r * 0.34); ctx.fillStyle = b; ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = r * 0.04; ctx.stroke(); break;
    case "hex": {
      ctx.strokeStyle = b; ctx.lineWidth = r * 0.05;
      const hex = (x: number, y: number, s: number) => { ctx.beginPath(); for (let i = 0; i < 6; i++) { const an = (i * TAU) / 6; i ? ctx.lineTo(x + Math.cos(an) * s, y + Math.sin(an) * s) : ctx.moveTo(x + Math.cos(an) * s, y + Math.sin(an) * s); } ctx.closePath(); ctx.stroke(); };
      hex(0, 0, r * 0.3); for (let i = 0; i < 6; i++) { const an = (i * TAU) / 6 + TAU / 12; hex(Math.cos(an) * r * 0.52, Math.sin(an) * r * 0.52, r * 0.3); }
      ctx.fillStyle = rgba(c, 0.5); ctx.beginPath(); ctx.arc(0, 0, r * 0.22, 0, TAU); ctx.fill(); break;
    }
    case "spiral": for (let k = 0; k < 2; k++) { ctx.beginPath(); for (let i = 0; i <= 60; i++) { const th = (i / 60) * TAU * 2.6 + k * Math.PI, rr = (i / 60) * r * 0.85; i ? ctx.lineTo(Math.cos(th) * rr, Math.sin(th) * rr) : ctx.moveTo(0, 0); } ctx.strokeStyle = k ? rgba(c, 0.9) : b; ctx.lineWidth = r * 0.08; ctx.stroke(); } break;
    case "flame": for (let i = 0; i < 8; i++) { ctx.save(); ctx.rotate((i * TAU) / 8); ctx.beginPath(); ctx.moveTo(r * 0.85, -r * 0.14); ctx.bezierCurveTo(r * 0.55, -r * 0.18, r * 0.45, r * 0.02, r * 0.2, 0); ctx.bezierCurveTo(r * 0.45, r * 0.12, r * 0.6, r * 0.2, r * 0.85, r * 0.14); ctx.closePath(); ctx.fillStyle = i % 2 ? b : c; ctx.fill(); ctx.restore(); } break;
    case "bolt": poly(ctx, [[r * 0.15, -r * 0.8], [-r * 0.4, r * 0.08], [-r * 0.02, r * 0.08], [-r * 0.2, r * 0.8], [r * 0.42, -r * 0.14], [r * 0.04, -r * 0.14]]); ctx.fillStyle = b; ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = r * 0.05; ctx.stroke(); break;
    case "checker": for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) { if ((i + j) % 2) continue; ctx.beginPath(); ctx.arc(0, 0, r * (0.9 - j * 0.28), (i * TAU) / 8, ((i + 1) * TAU) / 8); ctx.arc(0, 0, r * (0.62 - j * 0.28), ((i + 1) * TAU) / 8, (i * TAU) / 8, true); ctx.closePath(); ctx.fillStyle = j === 1 ? c : b; ctx.fill(); } break;
    case "gear": ctx.fillStyle = b; for (let i = 0; i < 12; i++) { ctx.save(); ctx.rotate((i * TAU) / 12); ctx.fillRect(r * 0.62, -r * 0.07, r * 0.26, r * 0.14); ctx.restore(); } ctx.beginPath(); ctx.arc(0, 0, r * 0.6, 0, TAU); ctx.strokeStyle = b; ctx.lineWidth = r * 0.08; ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, r * 0.4, 0, TAU); ctx.strokeStyle = c; ctx.lineWidth = r * 0.04; ctx.stroke(); break;
    case "petal": for (let i = 0; i < 6; i++) { ctx.save(); ctx.rotate((i * TAU) / 6); ctx.beginPath(); ctx.ellipse(r * 0.45, 0, r * 0.32, r * 0.16, 0, 0, TAU); ctx.fillStyle = b; ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = r * 0.03; ctx.stroke(); ctx.restore(); } break;
    case "eye": ctx.beginPath(); ctx.moveTo(-r * 0.8, 0); ctx.quadraticCurveTo(0, -r * 0.7, r * 0.8, 0); ctx.quadraticCurveTo(0, r * 0.7, -r * 0.8, 0); ctx.fillStyle = c; ctx.fill(); ctx.beginPath(); ctx.arc(0, 0, r * 0.32, 0, TAU); ctx.fillStyle = b; ctx.fill(); ctx.beginPath(); ctx.arc(0, 0, r * 0.14 + Math.sin(t * 2) * r * 0.02, 0, TAU); ctx.fillStyle = "#000"; ctx.fill(); break;
    case "skull": ctx.fillStyle = b; ctx.beginPath(); ctx.arc(0, -r * 0.08, r * 0.5, 0, TAU); ctx.fill(); ctx.fillRect(-r * 0.28, r * 0.2, r * 0.56, r * 0.38); ctx.fillStyle = a; [-1, 1].forEach((s) => { ctx.beginPath(); ctx.arc(s * r * 0.2, -r * 0.08, r * 0.14, 0, TAU); ctx.fill(); }); poly(ctx, [[0, r * 0.06], [-r * 0.06, r * 0.18], [r * 0.06, r * 0.18]]); ctx.fill(); ctx.strokeStyle = a; ctx.lineWidth = r * 0.03; for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(i * r * 0.14, r * 0.3); ctx.lineTo(i * r * 0.14, r * 0.56); ctx.stroke(); } break;
    case "yin": ctx.fillStyle = b; ctx.beginPath(); ctx.arc(0, 0, r * 0.78, -Math.PI / 2, Math.PI / 2); ctx.arc(0, r * 0.39, r * 0.39, Math.PI / 2, -Math.PI / 2, true); ctx.arc(0, -r * 0.39, r * 0.39, Math.PI / 2, -Math.PI / 2); ctx.fill(); ctx.fillStyle = a; ctx.beginPath(); ctx.arc(0, -r * 0.39, r * 0.11, 0, TAU); ctx.fill(); ctx.fillStyle = b; ctx.beginPath(); ctx.arc(0, r * 0.39, r * 0.11, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(0, 0, r * 0.78, 0, TAU); ctx.strokeStyle = c; ctx.lineWidth = r * 0.04; ctx.stroke(); break;
    case "wave": for (let k = 0; k < 4; k++) { ctx.beginPath(); for (let i = 0; i <= 24; i++) { const x = (i / 24 - 0.5) * r * 1.7, y = (k - 1.5) * r * 0.36 + Math.sin(i * 0.8 + k) * r * 0.1; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.strokeStyle = k % 2 ? c : b; ctx.lineWidth = r * 0.09; ctx.stroke(); } break;
    case "target": [0.78, 0.6, 0.42, 0.24].forEach((k, i) => { ctx.beginPath(); ctx.arc(0, 0, r * k, 0, TAU); ctx.fillStyle = [b, a, c, b][i]; ctx.fill(); }); break;
    case "crown": poly(ctx, [[-r * 0.5, r * 0.3], [-r * 0.55, -r * 0.35], [-r * 0.25, -r * 0.05], [0, -r * 0.5], [r * 0.25, -r * 0.05], [r * 0.55, -r * 0.35], [r * 0.5, r * 0.3]]); ctx.fillStyle = b; ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = r * 0.04; ctx.stroke(); ctx.fillStyle = c; [-0.3, 0, 0.3].forEach((x) => { ctx.beginPath(); ctx.arc(x * r, r * 0.14, r * 0.065, 0, TAU); ctx.fill(); }); break;
    case "cross": ctx.fillStyle = b; ctx.fillRect(-r * 0.13, -r * 0.75, r * 0.26, r * 1.5); ctx.fillRect(-r * 0.75, -r * 0.13, r * 1.5, r * 0.26); ctx.strokeStyle = c; ctx.lineWidth = r * 0.03; ctx.strokeRect(-r * 0.13, -r * 0.75, r * 0.26, r * 1.5); break;
    case "dots": ctx.fillStyle = b; for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { const x = (i + (j % 2) * 0.5) * r * 0.24, y = j * r * 0.21; if (Math.hypot(x, y) < r * 0.76) { ctx.beginPath(); ctx.arc(x, y, r * 0.065, 0, TAU); ctx.fill(); } } break;
    case "diamond": [[0.78, b], [0.52, c], [0.28, b]].forEach(([k, col]) => { const s = r * (k as number); poly(ctx, [[0, -s], [s, 0], [0, s], [-s, 0]]); ctx.fillStyle = col as string; ctx.fill(); }); break;
    case "heart": ctx.beginPath(); ctx.moveTo(0, r * 0.55); ctx.bezierCurveTo(-r * 0.9, -r * 0.05, -r * 0.5, -r * 0.7, 0, -r * 0.25); ctx.bezierCurveTo(r * 0.5, -r * 0.7, r * 0.9, -r * 0.05, 0, r * 0.55); ctx.fillStyle = b; ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = r * 0.04; ctx.stroke(); break;
    case "moon": ctx.beginPath(); ctx.arc(0, 0, r * 0.62, 0, TAU); ctx.fillStyle = b; ctx.fill(); ctx.beginPath(); ctx.arc(r * 0.24, -r * 0.08, r * 0.54, 0, TAU); ctx.fillStyle = a; ctx.fill(); ctx.fillStyle = c; [[-0.5, -0.5, 0.05], [0.55, 0.45, 0.04], [0.45, -0.55, 0.035]].forEach(([x, y, s]) => { ctx.beginPath(); ctx.arc(x * r, y * r, s * r, 0, TAU); ctx.fill(); }); break;
    case "snow": ctx.strokeStyle = b; ctx.lineWidth = r * 0.07; for (let i = 0; i < 6; i++) { ctx.save(); ctx.rotate((i * TAU) / 6); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(r * 0.78, 0); ctx.moveTo(r * 0.45, 0); ctx.lineTo(r * 0.6, -r * 0.16); ctx.moveTo(r * 0.45, 0); ctx.lineTo(r * 0.6, r * 0.16); ctx.stroke(); ctx.restore(); } ctx.beginPath(); ctx.arc(0, 0, r * 0.12, 0, TAU); ctx.fillStyle = c; ctx.fill(); break;
  }
}

/** Face superior do disco, desenhada em coordenadas planas centradas em (0,0). */
export function drawDiscFace(ctx: Ctx, d: DiscDesign, r: number, t: number, spin: number) {
  const { a, b, c, mat } = d;
  const g = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r);
  if (mat === "metal") { g.addColorStop(0, shade(a, 0.6)); g.addColorStop(0.35, a); g.addColorStop(0.7, shade(a, -0.35)); g.addColorStop(1, shade(a, -0.6)); }
  else if (mat === "neon") { g.addColorStop(0, shade(a, -0.55)); g.addColorStop(1, shade(a, -0.85)); }
  else if (mat === "glass") { g.addColorStop(0, rgba(shade(a, 0.5).startsWith("rgb") ? "#ffffff" : a, 0.9)); g.addColorStop(0.6, a); g.addColorStop(1, shade(a, -0.4)); }
  else { g.addColorStop(0, shade(a, 0.25)); g.addColorStop(0.6, a); g.addColorStop(1, shade(a, -0.4)); }
  if (mat === "neon") { ctx.shadowColor = b; ctx.shadowBlur = r * 0.4; }
  ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fillStyle = g; ctx.fill();
  ctx.shadowBlur = 0;
  if (mat === "holo") {
    const cg = (ctx as Ctx & { createConicGradient?: (a: number, x: number, y: number) => CanvasGradient }).createConicGradient;
    if (cg) {
      const grad = cg.call(ctx, t * 0.8, 0, 0);
      [a, b, c, shade(b, 0.4), a].forEach((col, i, arr) => grad.addColorStop(i / (arr.length - 1), col));
      ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fillStyle = grad; ctx.fill(); ctx.globalAlpha = 1;
    }
  }
  ctx.save();
  ctx.beginPath(); ctx.arc(0, 0, r * 0.88, 0, TAU); ctx.clip();
  ctx.rotate(spin);
  if (mat === "holo") { ctx.globalAlpha = 0.92; }
  pattern(ctx, d.p, r, a, mat === "neon" ? b : b, c, t);
  ctx.restore();
  // aro
  ctx.beginPath(); ctx.arc(0, 0, r * 0.93, 0, TAU);
  ctx.lineWidth = r * 0.12; ctx.strokeStyle = mat === "metal" ? shade(b, 0.2) : b;
  if (mat === "neon") { ctx.shadowColor = b; ctx.shadowBlur = r * 0.5; }
  ctx.stroke(); ctx.shadowBlur = 0;
  ctx.beginPath(); ctx.arc(0, 0, r - 0.5, 0, TAU); ctx.lineWidth = Math.max(1, r * 0.04); ctx.strokeStyle = "rgba(0,0,0,0.45)"; ctx.stroke();
  // tampa central
  const cap = ctx.createRadialGradient(-r * 0.06, -r * 0.06, 0, 0, 0, r * 0.2);
  cap.addColorStop(0, "#fff"); cap.addColorStop(0.3, c); cap.addColorStop(1, shade(c, -0.5));
  ctx.beginPath(); ctx.arc(0, 0, r * 0.18, 0, TAU); ctx.fillStyle = cap; ctx.fill();
  // brilho
  ctx.beginPath(); ctx.ellipse(-r * 0.25, -r * 0.42, r * 0.5, r * 0.22, -0.5, 0, TAU);
  ctx.fillStyle = `rgba(255,255,255,${mat === "matte" ? 0.12 : mat === "neon" ? 0.1 : 0.3})`; ctx.fill();
}

// -------------------------------------------------------------- partículas ambientes do disco (sem estado)
export function drawDiscFx(ctx: Ctx, fx: DiscFxKind, d: DiscDesign, r: number, t: number, speed = 0) {
  if (fx === "none") return;
  const n = 12, { a, b, c } = d;
  ctx.save();
  for (let i = 0; i < n; i++) {
    const ph = (t * (fx === "orbit" ? 0.5 : 0.9) + i / n + hr(i, 3)) % 1, ang = hr(i, 1) * TAU;
    switch (fx) {
      case "sparks": { const dist = r * (1 + ph * 0.8); ctx.globalCompositeOperation = "lighter"; ctx.strokeStyle = rgba(i % 2 ? b : c, 1 - ph); ctx.lineWidth = Math.max(1, r * 0.05); ctx.beginPath(); ctx.moveTo(Math.cos(ang) * dist, Math.sin(ang) * dist); ctx.lineTo(Math.cos(ang) * (dist + r * 0.18), Math.sin(ang) * (dist + r * 0.18)); ctx.stroke(); break; }
      case "flames": { ctx.globalCompositeOperation = "lighter"; const x = Math.cos(ang) * r * 0.9, y = Math.sin(ang) * r * 0.9 - ph * r * 0.9; ctx.fillStyle = rgba(mix(b, c, ph) .startsWith("rgb") ? "#ff9a3c" : b, (1 - ph) * 0.55); ctx.fillStyle = mixA(b, c, ph, (1 - ph) * 0.55); ctx.beginPath(); ctx.arc(x, y, (1 - ph) * r * 0.26 + 1, 0, TAU); ctx.fill(); break; }
      case "bubbles": { const x = Math.cos(ang) * r * 0.95 + Math.sin(ph * 9 + i) * r * 0.08, y = Math.sin(ang) * r * 0.95 - ph * r * 1.1; ctx.strokeStyle = rgba("#ffffff", (1 - ph) * 0.7); ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, r * (0.06 + hr(i, 5) * 0.08), 0, TAU); ctx.stroke(); break; }
      case "stars": { const dist = r * (1.1 + hr(i, 7) * 0.5), tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 3 + i)); ctx.save(); ctx.translate(Math.cos(ang + t * 0.3) * dist, Math.sin(ang + t * 0.3) * dist); ctx.globalCompositeOperation = "lighter"; ctx.fillStyle = rgba(i % 2 ? c : b, tw); starPath(ctx, 4, r * 0.13 * tw + 1, r * 0.03); ctx.fill(); ctx.restore(); break; }
      case "electric": { if (i > 5) break; const q = Math.floor(t * 12); const an = hr(i + q, 2) * TAU; ctx.globalCompositeOperation = "lighter"; ctx.strokeStyle = rgba(i % 2 ? "#ffffff" : b, 0.9); ctx.lineWidth = Math.max(1, r * 0.05); ctx.beginPath(); let x = Math.cos(an) * r, y = Math.sin(an) * r; ctx.moveTo(x, y); for (let s = 1; s <= 4; s++) { x = Math.cos(an) * (r + s * r * 0.14) + (hr(i * 9 + s + q) - 0.5) * r * 0.2; y = Math.sin(an) * (r + s * r * 0.14) + (hr(i * 7 + s + q) - 0.5) * r * 0.2; ctx.lineTo(x, y); } ctx.stroke(); break; }
      case "snow": { const x = Math.cos(ang) * r * 1.1 + Math.sin(ph * 6 + i) * r * 0.1, y = Math.sin(ang) * r * 0.9 - r * 0.4 + ph * r * 1.1; ctx.fillStyle = rgba("#ffffff", (1 - ph) * 0.9); ctx.beginPath(); ctx.arc(x, y, r * 0.05 + 0.5, 0, TAU); ctx.fill(); break; }
      case "petals": { const x = Math.cos(ang) * r * 1.0 + Math.sin(ph * 5 + i) * r * 0.3, y = Math.sin(ang) * r * 0.8 - r * 0.6 + ph * r * 1.3; ctx.save(); ctx.translate(x, y); ctx.rotate(ph * 8 + i); ctx.fillStyle = rgba(i % 2 ? b : c, (1 - ph) * 0.9); ctx.beginPath(); ctx.ellipse(0, 0, r * 0.1, r * 0.05, 0, 0, TAU); ctx.fill(); ctx.restore(); break; }
      case "pixels": { const s = Math.max(2, r * 0.1), x = Math.round((Math.cos(ang) * r * 1.05) / s) * s, y = Math.round((Math.sin(ang) * r * 1.05 - ph * r * 0.8) / s) * s; ctx.fillStyle = rgba(i % 2 ? b : c, 1 - ph); ctx.fillRect(x, y, s, s); break; }
      case "orbit": { if (i > 2) break; const an = t * 2.2 + (i * TAU) / 3; ctx.globalCompositeOperation = "lighter"; for (let k = 0; k < 5; k++) { const aa = an - k * 0.13; ctx.fillStyle = rgba(i % 2 ? b : c, (1 - k / 5) * 0.9); ctx.beginPath(); ctx.arc(Math.cos(aa) * r * 1.22, Math.sin(aa) * r * 1.22, r * 0.09 * (1 - k / 7), 0, TAU); ctx.fill(); } break; }
    }
  }
  void a; void speed;
  ctx.restore();
}
function mixA(c1: string, c2: string, k: number, al: number) {
  const x = parse(c1), y = parse(c2);
  return `rgba(${Math.round(x[0] + (y[0] - x[0]) * k)},${Math.round(x[1] + (y[1] - x[1]) * k)},${Math.round(x[2] + (y[2] - x[2]) * k)},${al})`;
}

// -------------------------------------------------------------- trilhas
export interface TPt { x: number; y: number }
export function drawTrail(ctx: Ctx, kind: TrailKind, pal: [string, string], pts: TPt[], r: number, t: number) {
  const n = pts.length;
  if (n < 2) return;
  ctx.save();
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  const seg = (i: number) => i / (n - 1); // 0 (antigo) -> 1 (novo)
  switch (kind) {
    case "line": case "rainbow": case "electric": {
      for (let i = 1; i < n; i++) {
        const k = seg(i);
        ctx.strokeStyle = kind === "rainbow" ? `hsla(${(i * 14 + t * 90) % 360},95%,60%,${k})` : rgba(mixHex(pal[1], pal[0], k), k * 0.9);
        ctx.lineWidth = Math.max(1, r * 0.6 * k);
        ctx.beginPath();
        let x0 = pts[i - 1].x, y0 = pts[i - 1].y, x1 = pts[i].x, y1 = pts[i].y;
        if (kind === "electric") { const q = Math.floor(t * 18); x0 += (hr(i + q) - 0.5) * r * 0.7; y0 += (hr(i * 3 + q) - 0.5) * r * 0.7; x1 += (hr(i + 1 + q) - 0.5) * r * 0.7; y1 += (hr(i * 3 + 3 + q) - 0.5) * r * 0.7; ctx.globalCompositeOperation = "lighter"; ctx.lineWidth = Math.max(1, r * 0.2 * k); }
        ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      }
      break;
    }
    case "dots": for (let i = 0; i < n; i += 2) { const k = seg(i); ctx.fillStyle = rgba(i % 4 ? pal[0] : pal[1], k); ctx.beginPath(); ctx.arc(pts[i].x, pts[i].y, r * 0.3 * k + 1, 0, TAU); ctx.fill(); } break;
    case "sparks": ctx.globalCompositeOperation = "lighter"; for (let i = 0; i < n; i++) { const k = seg(i), a = hr(i, 4) * TAU, l = r * 0.5 * k; ctx.strokeStyle = rgba(i % 2 ? pal[0] : pal[1], k); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(pts[i].x, pts[i].y); ctx.lineTo(pts[i].x + Math.cos(a) * l * (2 - k), pts[i].y + Math.sin(a) * l * (2 - k)); ctx.stroke(); } break;
    case "flame": ctx.globalCompositeOperation = "lighter"; for (let i = 0; i < n; i++) { const k = seg(i); ctx.fillStyle = mixA(pal[1], pal[0], k, k * 0.55); ctx.beginPath(); ctx.arc(pts[i].x + (hr(i, 2) - 0.5) * r * 0.4, pts[i].y - (1 - k) * r * 0.5, r * 0.55 * k + 1, 0, TAU); ctx.fill(); } break;
    case "smoke": for (let i = 0; i < n; i += 2) { const k = seg(i); ctx.fillStyle = rgba(mixHex(pal[1], pal[0], k), k * 0.3); ctx.beginPath(); ctx.arc(pts[i].x, pts[i].y - (1 - k) * r * 0.6, r * (0.9 - k * 0.45), 0, TAU); ctx.fill(); } break;
    case "stars": ctx.globalCompositeOperation = "lighter"; for (let i = 0; i < n; i += 2) { const k = seg(i); ctx.save(); ctx.translate(pts[i].x + (hr(i) - 0.5) * r, pts[i].y + (hr(i, 9) - 0.5) * r); ctx.rotate(t * 2 + i); ctx.fillStyle = rgba(i % 4 ? pal[0] : pal[1], k * (0.5 + 0.5 * Math.sin(t * 8 + i))); starPath(ctx, 4, r * 0.4 * k + 1, r * 0.08); ctx.fill(); ctx.restore(); } break;
    case "bubbles": for (let i = 0; i < n; i += 2) { const k = seg(i); ctx.strokeStyle = rgba(i % 4 ? pal[0] : pal[1], k * 0.9); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(pts[i].x + Math.sin(i + t * 4) * r * 0.3, pts[i].y - (1 - k) * r * 1.2, r * (0.1 + hr(i, 3) * 0.28) * (0.4 + k), 0, TAU); ctx.stroke(); } break;
    case "petals": for (let i = 0; i < n; i += 2) { const k = seg(i); ctx.save(); ctx.translate(pts[i].x + Math.sin(i * 0.9) * r * 0.5, pts[i].y + (1 - k) * r * 0.4); ctx.rotate(i + t * 3); ctx.fillStyle = rgba(i % 4 ? pal[0] : pal[1], k); ctx.beginPath(); ctx.ellipse(0, 0, r * 0.3, r * 0.15, 0, 0, TAU); ctx.fill(); ctx.restore(); } break;
    case "pixel": { const s = Math.max(3, r * 0.3); for (let i = 0; i < n; i++) { const k = seg(i); ctx.fillStyle = rgba(i % 3 ? pal[0] : pal[1], k); ctx.fillRect(Math.round(pts[i].x / s) * s, Math.round(pts[i].y / s) * s, s * k + 1, s * k + 1); } break; }
    case "ghost": for (let i = 0; i < n; i += 4) { const k = seg(i); ctx.strokeStyle = rgba(pal[0], k * 0.7); ctx.fillStyle = rgba(pal[1], k * 0.18); ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(pts[i].x, pts[i].y, r, r * 0.7, 0, 0, TAU); ctx.fill(); ctx.stroke(); } break;
  }
  ctx.restore();
}
function mixHex(a: string, b: string, k: number) { const x = parse(a), y = parse(b); return `#${[0, 1, 2].map((i) => Math.round(x[i] + (y[i] - x[i]) * k).toString(16).padStart(2, "0")).join("")}`; }

// -------------------------------------------------------------- acessórios (frame com +x = frente do disco, já escalado em y pelo tilt)
export function drawAcc(ctx: Ctx, kind: AccKind, col: string, r: number, k: number, t: number) {
  ctx.save();
  ctx.lineJoin = "round"; ctx.lineCap = "round";
  const dark = shade(col, -0.45), light = shade(col, 0.45);
  switch (kind) {
    case "halo": { ctx.setTransform(ctx.getTransform()); ctx.rotate(0); ctx.translate(0, -r * 0.9 / k + Math.sin(t * 3) * r * 0.05); ctx.beginPath(); ctx.ellipse(0, 0, r * 0.7, r * 0.7, 0, 0, TAU); ctx.strokeStyle = col; ctx.lineWidth = r * 0.14; ctx.shadowColor = col; ctx.shadowBlur = r * 0.6; ctx.stroke(); break; }
    case "crown": for (let i = 0; i < 7; i++) { const an = (i * TAU) / 7; ctx.save(); ctx.rotate(an); poly(ctx, [[r * 0.4, -r * 0.12], [r * 0.82, 0], [r * 0.4, r * 0.12]]); ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = dark; ctx.lineWidth = 1; ctx.stroke(); ctx.beginPath(); ctx.arc(r * 0.78, 0, r * 0.05, 0, TAU); ctx.fillStyle = "#fff"; ctx.fill(); ctx.restore(); } ctx.beginPath(); ctx.arc(0, 0, r * 0.42, 0, TAU); ctx.strokeStyle = col; ctx.lineWidth = r * 0.1; ctx.stroke(); break;
    case "horns": [-1, 1].forEach((s) => { ctx.beginPath(); ctx.moveTo(r * 0.45, s * r * 0.62); ctx.quadraticCurveTo(r * 0.9, s * r * 0.85, r * 1.25, s * r * 0.4); ctx.quadraticCurveTo(r * 0.85, s * r * 0.55, r * 0.6, s * r * 0.45); ctx.closePath(); ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = dark; ctx.lineWidth = 1.5; ctx.stroke(); }); break;
    case "antenna": ctx.rotate(0); ctx.beginPath(); ctx.moveTo(-r * 0.1, 0); ctx.lineTo(-r * 0.1, -r * 0.9 / k); ctx.strokeStyle = "#cbd5e1"; ctx.lineWidth = r * 0.07; ctx.stroke(); ctx.beginPath(); ctx.arc(-r * 0.1, -r * 0.95 / k, r * 0.17 * (1 + Math.sin(t * 6) * 0.15), 0, TAU); ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = r * 0.5; ctx.fill(); break;
    case "headphones": ctx.beginPath(); ctx.arc(0, 0, r * 0.88, Math.PI / 2, (Math.PI * 3) / 2); ctx.strokeStyle = dark; ctx.lineWidth = r * 0.12; ctx.stroke(); [-1, 1].forEach((s) => { ctx.beginPath(); ctx.roundRect(-r * 0.2, s * r * 0.88 - r * 0.2, r * 0.4, r * 0.4, r * 0.1); ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = dark; ctx.lineWidth = 2; ctx.stroke(); }); break;
    case "shades": ctx.beginPath(); ctx.roundRect(r * 0.38, -r * 0.5, r * 0.42, r * 1.0, r * 0.12); ctx.fillStyle = col; ctx.fill(); ctx.fillStyle = "rgba(255,255,255,.35)"; ctx.fillRect(r * 0.46, -r * 0.4, r * 0.06, r * 0.4); ctx.strokeStyle = shade(col, 0.3); ctx.lineWidth = 2; ctx.stroke(); break;
    case "wings": [-1, 1].forEach((s) => { ctx.beginPath(); ctx.moveTo(-r * 0.1, s * r * 0.8); for (let i = 0; i < 4; i++) ctx.quadraticCurveTo(-r * (0.2 + i * 0.3), s * r * (1.5 + i * 0.1 + Math.sin(t * 5) * 0.06), -r * (0.5 + i * 0.35), s * r * (1.0 + i * 0.1)); ctx.lineTo(-r * 0.2, s * r * 0.8); ctx.closePath(); ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = dark; ctx.lineWidth = 1.5; ctx.stroke(); }); break;
    case "bow": ctx.translate(r * 0.2, -r * 0.62); [-1, 1].forEach((s) => { poly(ctx, [[0, 0], [s * r * 0.4, -r * 0.22], [s * r * 0.4, r * 0.22]]); ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = dark; ctx.lineWidth = 1.5; ctx.stroke(); }); ctx.beginPath(); ctx.arc(0, 0, r * 0.1, 0, TAU); ctx.fillStyle = light; ctx.fill(); break;
    case "sprout": ctx.rotate(0); [-1, 1].forEach((s) => { ctx.save(); ctx.translate(-r * 0.05, -r * 0.2 / k); ctx.rotate(s * 0.7); ctx.beginPath(); ctx.ellipse(0, -r * 0.4, r * 0.18, r * 0.42, 0, 0, TAU); ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = dark; ctx.lineWidth = 1.5; ctx.stroke(); ctx.restore(); }); break;
    case "mohawk": for (let i = -4; i <= 4; i++) { poly(ctx, [[i * r * 0.15 - r * 0.07, -r * 0.1], [i * r * 0.15, -r * 0.1 - r * 0.45], [i * r * 0.15 + r * 0.07, -r * 0.1]]); } ctx.save(); ctx.rotate(Math.PI / 2); for (let i = -4; i <= 4; i++) { poly(ctx, [[i * r * 0.15 - r * 0.07, 0], [i * r * 0.15, -r * 0.3], [i * r * 0.15 + r * 0.07, 0]]); ctx.fillStyle = col; ctx.fill(); } ctx.restore(); ctx.beginPath(); ctx.moveTo(-r * 0.7, 0); ctx.lineTo(r * 0.7, 0); ctx.strokeStyle = col; ctx.lineWidth = r * 0.18; ctx.stroke(); break;
    case "ears": [-1, 1].forEach((s) => { poly(ctx, [[r * 0.35, s * r * 0.45], [r * 0.7, s * r * 1.0], [r * 0.82, s * r * 0.45]]); ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = dark; ctx.lineWidth = 1.5; ctx.stroke(); poly(ctx, [[r * 0.5, s * r * 0.55], [r * 0.7, s * r * 0.85], [r * 0.74, s * r * 0.55]]); ctx.fillStyle = light; ctx.fill(); }); break;
    case "tophat": ctx.rotate(0); ctx.translate(0, -r * 0.5 / k); ctx.fillStyle = col; ctx.fillRect(-r * 0.32, -r * 0.55 / k, r * 0.64, r * 0.55 / k); ctx.beginPath(); ctx.ellipse(0, 0, r * 0.62, r * 0.2, 0, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.ellipse(0, -r * 0.55 / k, r * 0.32, r * 0.1, 0, 0, TAU); ctx.fillStyle = shade(col, 0.2); ctx.fill(); ctx.fillStyle = "#dc2626"; ctx.fillRect(-r * 0.32, -r * 0.14 / k, r * 0.64, r * 0.1 / k); break;
    case "partyhat": ctx.translate(0, -r * 0.25 / k); poly(ctx, [[-r * 0.4, 0], [0, -r * 1.0 / k], [r * 0.4, 0]]); ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = dark; ctx.lineWidth = 1.5; ctx.stroke(); ctx.fillStyle = "#fff"; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc((i - 1) * r * 0.14, -r * (0.2 + i * 0.12) / k, r * 0.05, 0, TAU); ctx.fill(); } ctx.beginPath(); ctx.arc(0, -r * 1.0 / k, r * 0.1, 0, TAU); ctx.fillStyle = "#f43f5e"; ctx.fill(); break;
    case "visor": { const g = ctx.createLinearGradient(r * 0.3, 0, r * 0.95, 0); g.addColorStop(0, rgba(col, 0.2)); g.addColorStop(1, rgba(col, 0.9)); ctx.beginPath(); ctx.arc(0, 0, r * 0.95, -1.0, 1.0); ctx.arc(0, 0, r * 0.55, 1.0, -1.0, true); ctx.closePath(); ctx.fillStyle = g; ctx.shadowColor = col; ctx.shadowBlur = r * 0.4; ctx.fill(); break; }
    case "spikes": for (let i = 0; i < 12; i++) { ctx.save(); ctx.rotate((i * TAU) / 12); poly(ctx, [[r * 0.92, -r * 0.1], [r * 1.3, 0], [r * 0.92, r * 0.1]]); ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = dark; ctx.lineWidth = 1; ctx.stroke(); ctx.restore(); } break;
    case "orbit": ctx.globalCompositeOperation = "lighter"; for (let i = 0; i < 3; i++) { const an = t * 2.4 + (i * TAU) / 3; ctx.beginPath(); ctx.arc(Math.cos(an) * r * 1.4, Math.sin(an) * r * 1.4, r * 0.14, 0, TAU); ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = r * 0.5; ctx.fill(); } break;
    case "laurel": [-1, 1].forEach((s) => { for (let i = 0; i < 6; i++) { const an = Math.PI * 0.55 + (i * 0.28); ctx.save(); ctx.rotate(s * an + (s > 0 ? 0 : 0)); ctx.translate(r * 0.98, 0); ctx.rotate(s * 0.8); ctx.beginPath(); ctx.ellipse(0, 0, r * 0.2, r * 0.08, 0, 0, TAU); ctx.fillStyle = i % 2 ? col : light; ctx.fill(); ctx.restore(); } }); break;
    case "cape": ctx.beginPath(); ctx.moveTo(-r * 0.2, -r * 0.8); ctx.quadraticCurveTo(-r * 1.2, -r * 0.7 + Math.sin(t * 6) * r * 0.1, -r * 1.5, -r * 0.2); ctx.quadraticCurveTo(-r * 1.65, 0, -r * 1.5, r * 0.2); ctx.quadraticCurveTo(-r * 1.2, r * 0.7 - Math.sin(t * 6) * r * 0.1, -r * 0.2, r * 0.8); ctx.closePath(); ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = dark; ctx.lineWidth = 2; ctx.stroke(); break;
  }
  ctx.restore();
}
