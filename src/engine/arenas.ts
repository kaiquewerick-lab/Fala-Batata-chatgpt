import { hashStr, mulberry32 } from "@/game/util";
import { GOAL_D, H, W, Y1, Y2, POST_R } from "./physics";
import { rgba, shade } from "./discArt";

export interface Arena {
  id: string; name: string; desc: string; turfA: string; turfB: string; line: string; sky: [string, string]; stand: [string, string];
  crowd: string[]; board: string; boardText: string; glow: string; pattern: "stripes" | "checker" | "diag" | "rings";
  decor: "flags" | "banners" | "snow" | "lava" | "grid" | "petals" | "stars"; neon?: boolean; minLevel?: number;
}
export const ARENAS: Arena[] = [
  { id: "neon", name: "Estádio Neon", desc: "A arena clássica sob luzes de LED.", turfA: "#1f8f3a", turfB: "#27a345", line: "#f1f5f9", sky: ["#050816", "#0b1230"], stand: ["#10173a", "#1e2a5e"], crowd: ["#f43f5e", "#38bdf8", "#facc15", "#a78bfa", "#fb923c", "#f8fafc"], board: "#0ea5e9", boardText: "#ffffff", glow: "#38bdf8", pattern: "stripes", decor: "banners" },
  { id: "solar", name: "Arena Solar", desc: "Pôr do sol dourado e bandeirinhas.", turfA: "#2a9d4f", turfB: "#35b45d", line: "#fff7ed", sky: ["#3b0a2a", "#9a3412"], stand: ["#431407", "#9a3412"], crowd: ["#fde047", "#fb923c", "#f87171", "#fef3c7", "#34d399"], board: "#f97316", boardText: "#fff7ed", glow: "#fb923c", pattern: "diag", decor: "flags" },
  { id: "ice", name: "Gelo Polar", desc: "Campo congelado com neve caindo.", turfA: "#a7d8f0", turfB: "#bfe6f8", line: "#1e3a8a", sky: ["#0c1b3a", "#1d4e89"], stand: ["#1e3a5f", "#7aa7d1"], crowd: ["#e0f2fe", "#93c5fd", "#f8fafc", "#fda4af", "#a5b4fc"], board: "#2563eb", boardText: "#e0f2fe", glow: "#7dd3fc", pattern: "checker", decor: "snow", minLevel: 3 },
  { id: "lava", name: "Vulcão", desc: "Rachaduras de lava e brasas no ar.", turfA: "#3a1d1a", turfB: "#4a2823", line: "#fb923c", sky: ["#1a0505", "#4c0f0a"], stand: ["#1c0a0a", "#5b1a12"], crowd: ["#ef4444", "#f97316", "#fbbf24", "#7f1d1d", "#fca5a5"], board: "#dc2626", boardText: "#fef3c7", glow: "#f97316", pattern: "rings", decor: "lava", neon: true, minLevel: 6 },
  { id: "cyber", name: "Cyber Grid", desc: "Arena digital com grade neon.", turfA: "#0a1128", turfB: "#101a3a", line: "#22d3ee", sky: ["#04030f", "#1a0b3b"], stand: ["#0b0720", "#31147a"], crowd: ["#22d3ee", "#e879f9", "#a3e635", "#818cf8", "#f472b6"], board: "#7c3aed", boardText: "#a5f3fc", glow: "#e879f9", pattern: "checker", decor: "grid", neon: true, minLevel: 9 },
  { id: "sakura", name: "Jardim Sakura", desc: "Pétalas ao vento num jardim japonês.", turfA: "#3aa86a", turfB: "#46b878", line: "#fdf2f8", sky: ["#3b0d2e", "#be5a86"], stand: ["#5b1a3f", "#d36a99"], crowd: ["#fbcfe8", "#f9a8d4", "#fef9c3", "#a7f3d0", "#ffffff"], board: "#db2777", boardText: "#fdf2f8", glow: "#f9a8d4", pattern: "stripes", decor: "petals", minLevel: 12 },
  { id: "galaxy", name: "Galáxia", desc: "Um estádio flutuando entre as estrelas.", turfA: "#1b1146", turfB: "#251665", line: "#c4b5fd", sky: ["#02010a", "#160a3f"], stand: ["#0c0629", "#3b1d8f"], crowd: ["#c4b5fd", "#67e8f9", "#f0abfc", "#fde047", "#ffffff"], board: "#4f46e5", boardText: "#e0e7ff", glow: "#a78bfa", pattern: "rings", decor: "stars", neon: true, minLevel: 15 },
];
export const ARENA_BY_ID = Object.fromEntries(ARENAS.map((a) => [a.id, a]));
export const BG_M = 300;

export function buildArenaBg(a: Arena, scale: number): HTMLCanvasElement {
  const M = BG_M;
  const c = document.createElement("canvas");
  c.width = Math.round((W + 2 * M) * scale); c.height = Math.round((H + 2 * M) * scale);
  const g = c.getContext("2d")!;
  g.scale(scale, scale); g.translate(M, M);
  const rnd = mulberry32(hashStr(a.id));
  const sky = g.createLinearGradient(0, -M, 0, H + M); sky.addColorStop(0, a.sky[0]); sky.addColorStop(1, a.sky[1]);
  g.fillStyle = sky; g.fillRect(-M, -M, W + 2 * M, H + 2 * M);

  // arquibancadas
  const stands = [
    { x: -M, y: -M, w: W + 2 * M, h: M - 70, ax: "y", flip: false },
    { x: -M, y: H + 70, w: W + 2 * M, h: M - 70, ax: "y", flip: true },
    { x: -M, y: -70, w: M - GOAL_D - 60, h: H + 140, ax: "x", flip: false },
    { x: W + GOAL_D + 60, y: -70, w: M - GOAL_D - 60, h: H + 140, ax: "x", flip: true },
  ];
  for (const s of stands) {
    const gr = s.ax === "y" ? g.createLinearGradient(0, s.y, 0, s.y + s.h) : g.createLinearGradient(s.x, 0, s.x + s.w, 0);
    const [far, near] = s.flip ? [a.stand[1], a.stand[0]] : [a.stand[0], a.stand[1]];
    // far = lado de trás; near = lado do campo
    gr.addColorStop(0, s.flip ? near : far); gr.addColorStop(1, s.flip ? far : near);
    g.fillStyle = gr; g.fillRect(s.x, s.y, s.w, s.h);
    const depth = s.ax === "y" ? s.h : s.w, length = s.ax === "y" ? s.w : s.h;
    for (let row = 0; row < depth / 15; row++) {
      const d = 8 + row * 15, shadeK = (row / (depth / 15)) * 0.35;
      for (let i = 0; i < length / 13; i++) {
        if (rnd() < 0.1) continue;
        const along = 6 + i * 13 + (row % 2) * 6, col = a.crowd[Math.floor(rnd() * a.crowd.length)];
        const x = s.ax === "y" ? s.x + along : s.x + d, y = s.ax === "y" ? s.y + d : s.y + along;
        g.fillStyle = shade(col, -0.45 - (s.flip ? 0.1 : 0) + shadeK * 0.2); g.beginPath(); g.ellipse(x, y + 5, 6.5, 4.5, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = col; g.beginPath(); g.arc(x, y, 4.3, 0, Math.PI * 2); g.fill();
      }
      g.fillStyle = "rgba(0,0,0,0.18)";
      if (s.ax === "y") g.fillRect(s.x, s.y + d + 9, s.w, 1.5); else g.fillRect(s.x + d + 9, s.y, 1.5, s.h);
    }
  }
  // decoração das arquibancadas
  g.save();
  if (a.decor === "banners" || a.decor === "flags") {
    for (let i = 0; i < 18; i++) { const x = -M + 80 + i * ((W + 2 * M - 160) / 17), col = a.crowd[i % a.crowd.length]; g.fillStyle = col; g.beginPath(); g.moveTo(x - 14, -M + 10); g.lineTo(x + 14, -M + 10); g.lineTo(x, -M + 70); g.closePath(); g.fill(); g.beginPath(); g.moveTo(x - 14, H + M - 10); g.lineTo(x + 14, H + M - 10); g.lineTo(x, H + M - 70); g.closePath(); g.fill(); }
  }
  if (a.decor === "snow") { g.fillStyle = "rgba(255,255,255,0.55)"; for (let i = 0; i < 90; i++) { g.beginPath(); g.ellipse(-M + rnd() * (W + 2 * M), rnd() < 0.5 ? -M + rnd() * 60 : H + M - rnd() * 60, 24 + rnd() * 30, 6 + rnd() * 6, 0, 0, Math.PI * 2); g.fill(); } }
  if (a.decor === "lava") { g.strokeStyle = "#f97316"; g.shadowColor = "#f97316"; g.shadowBlur = 14; g.lineWidth = 3; for (let i = 0; i < 26; i++) { let x = -M + rnd() * (W + 2 * M), y = -M + rnd() * 90; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (rnd() - 0.5) * 50; y += 12 + rnd() * 14; g.lineTo(x, y); } g.stroke(); } g.shadowBlur = 0; }
  if (a.decor === "petals") { for (let i = 0; i < 260; i++) { g.fillStyle = rgba(rnd() < 0.5 ? "#f9a8d4" : "#fce7f3", 0.7); g.beginPath(); g.ellipse(-M + rnd() * (W + 2 * M), -M + rnd() * (H + 2 * M), 4, 2, rnd() * 3, 0, Math.PI * 2); g.fill(); } }
  if (a.decor === "stars") { for (let i = 0; i < 300; i++) { g.fillStyle = rgba("#ffffff", 0.2 + rnd() * 0.7); const sz = rnd() < 0.1 ? 3 : 1.5; g.fillRect(-M + rnd() * (W + 2 * M), -M + rnd() * (H + 2 * M), sz, sz); } }
  g.restore();

  // placas de publicidade
  const boards = [{ x: -GOAL_D - 56, y: -68, w: W + 2 * GOAL_D + 112, h: 22 }, { x: -GOAL_D - 56, y: H + 46, w: W + 2 * GOAL_D + 112, h: 22 }];
  for (const b of boards) {
    g.fillStyle = a.board; g.fillRect(b.x, b.y, b.w, b.h);
    g.fillStyle = "rgba(0,0,0,0.25)"; g.fillRect(b.x, b.y + b.h - 5, b.w, 5);
    g.fillStyle = a.boardText; g.font = "bold 15px system-ui, sans-serif"; g.textBaseline = "middle";
    for (let x = b.x + 20; x < b.x + b.w - 120; x += 230) g.fillText("BEATBALL ULTIMATE", x, b.y + b.h / 2 - 1);
  }
  for (const x of [-GOAL_D - 56, W + GOAL_D + 34]) { g.fillStyle = a.board; g.fillRect(x, -68, 22, H + 136); g.fillStyle = "rgba(0,0,0,0.25)"; g.fillRect(x + (x < 0 ? 17 : 0), -68, 5, H + 136); }

  // gramado
  const tx = -GOAL_D - 34, ty = -46, tw = W + 2 * GOAL_D + 68, th = H + 92;
  g.save(); g.beginPath(); g.rect(tx, ty, tw, th); g.clip();
  g.fillStyle = a.turfA; g.fillRect(tx, ty, tw, th);
  g.fillStyle = a.turfB;
  if (a.pattern === "stripes") {
    for (let x = tx; x < tx + tw; x += 200) g.fillRect(x + 100, ty, 100, th);
  } else if (a.pattern === "checker") {
    for (let x = 0; x * 100 < tw; x++) for (let y = 0; y * 100 < th; y++) { if ((x + y) % 2) g.fillRect(tx + x * 100, ty + y * 100, 100, 100); }
  } else if (a.pattern === "diag") {
    g.save(); g.translate(W / 2, H / 2); g.rotate(Math.PI / 4); for (let x = -1400; x < 1400; x += 180) g.fillRect(x, -1400, 90, 2800); g.restore();
  } else {
    for (let r = 1200, i = 0; r > 0; r -= 90, i++) { if (i % 2) { g.beginPath(); g.arc(W / 2, H / 2, r, 0, Math.PI * 2); g.fillStyle = a.turfB; g.fill(); } else { g.beginPath(); g.arc(W / 2, H / 2, r, 0, Math.PI * 2); g.fillStyle = a.turfA; g.fill(); } }
  }
  for (let i = 0; i < 1400; i++) { g.fillStyle = rnd() < 0.5 ? "rgba(255,255,255,0.035)" : "rgba(0,0,0,0.045)"; g.fillRect(tx + rnd() * tw, ty + rnd() * th, 2 + rnd() * 4, 1 + rnd() * 2); }
  if (a.decor === "grid") { g.strokeStyle = "rgba(34,211,238,0.14)"; g.lineWidth = 1.5; for (let x = tx; x < tx + tw; x += 50) { g.beginPath(); g.moveTo(x, ty); g.lineTo(x, ty + th); g.stroke(); } for (let y = ty; y < ty + th; y += 50) { g.beginPath(); g.moveTo(tx, y); g.lineTo(tx + tw, y); g.stroke(); } }
  if (a.decor === "lava") { g.strokeStyle = "rgba(249,115,22,0.5)"; g.shadowColor = "#f97316"; g.shadowBlur = 10; g.lineWidth = 2; for (let i = 0; i < 14; i++) { let x = tx + rnd() * tw, y = ty + rnd() * th; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (rnd() - 0.5) * 80; y += (rnd() - 0.5) * 80; g.lineTo(x, y); } g.stroke(); } g.shadowBlur = 0; }
  // sombras das placas sobre o gramado
  const sh = g.createLinearGradient(0, ty, 0, ty + 28); sh.addColorStop(0, "rgba(0,0,0,0.35)"); sh.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = sh; g.fillRect(tx, ty, tw, 28);
  const sh2 = g.createLinearGradient(0, ty + th - 28, 0, ty + th); sh2.addColorStop(0, "rgba(0,0,0,0)"); sh2.addColorStop(1, "rgba(0,0,0,0.35)"); g.fillStyle = sh2; g.fillRect(tx, ty + th - 28, tw, 28);
  g.restore();

  // linhas
  g.strokeStyle = a.line; g.lineWidth = 5; g.lineCap = "round";
  if (a.neon) { g.shadowColor = a.line; g.shadowBlur = 14; }
  g.strokeRect(0, 0, W, H);
  g.beginPath(); g.moveTo(W / 2, 0); g.lineTo(W / 2, H); g.stroke();
  g.beginPath(); g.arc(W / 2, H / 2, 120, 0, Math.PI * 2); g.stroke();
  g.fillStyle = a.line; g.beginPath(); g.arc(W / 2, H / 2, 7, 0, Math.PI * 2); g.fill();
  for (const s of [0, 1]) {
    const x0 = s ? W : 0, dir = s ? -1 : 1;
    g.strokeRect(s ? W - 260 : 0, H / 2 - 260, 260, 520);
    g.strokeRect(s ? W - 100 : 0, H / 2 - 145, 100, 290);
    g.beginPath(); g.arc(x0 + dir * 190, H / 2, 6, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(x0 + dir * 190, H / 2, 110, s ? Math.PI - 0.95 : -0.95, s ? Math.PI + 0.95 : 0.95); g.stroke();
  }
  for (const [cx, cy, a0] of [[0, 0, 0], [W, 0, Math.PI / 2], [W, H, Math.PI], [0, H, -Math.PI / 2]] as const) { g.beginPath(); g.arc(cx, cy, 30, a0, a0 + Math.PI / 2); g.stroke(); }
  g.shadowBlur = 0;

  // gols
  for (const s of [0, 1]) {
    const x0 = s ? W : -GOAL_D, gx = s ? W : 0;
    const gg = g.createLinearGradient(s ? W : -GOAL_D, 0, s ? W + GOAL_D : 0, 0);
    gg.addColorStop(s ? 0 : 1, "rgba(0,0,0,0.15)"); gg.addColorStop(s ? 1 : 0, "rgba(0,0,0,0.6)");
    g.fillStyle = gg; g.fillRect(x0, Y1, GOAL_D, Y2 - Y1);
    g.strokeStyle = "rgba(255,255,255,0.4)"; g.lineWidth = 1.3;
    for (let x = x0; x <= x0 + GOAL_D; x += 12) { g.beginPath(); g.moveTo(x, Y1); g.lineTo(x, Y2); g.stroke(); }
    for (let y = Y1; y <= Y2; y += 12) { g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + GOAL_D, y); g.stroke(); }
    g.strokeStyle = "#f8fafc"; g.lineWidth = 6; g.strokeRect(x0, Y1, GOAL_D, Y2 - Y1);
    for (const py of [Y1, Y2]) { g.beginPath(); g.arc(gx, py, POST_R, 0, Math.PI * 2); g.fillStyle = "#f8fafc"; g.shadowColor = "rgba(0,0,0,0.5)"; g.shadowBlur = 8; g.fill(); g.shadowBlur = 0; g.beginPath(); g.arc(gx, py, POST_R * 0.5, 0, Math.PI * 2); g.fillStyle = a.glow; g.fill(); }
  }
  // bandeirinhas de escanteio
  for (const [cx, cy] of [[0, 0], [W, 0], [W, H], [0, H]]) { g.strokeStyle = "#f1f5f9"; g.lineWidth = 3; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx, cy - 26); g.stroke(); g.fillStyle = "#ef4444"; g.beginPath(); g.moveTo(cx, cy - 26); g.lineTo(cx + 14, cy - 20); g.lineTo(cx, cy - 14); g.fill(); }
  return c;
}
