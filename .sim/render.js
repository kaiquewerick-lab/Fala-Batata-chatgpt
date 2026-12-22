"use strict";

// src/engine/discArt.ts
var TAU = Math.PI * 2;
function parse(hex) {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h.padEnd(6, "0").slice(0, 6), 16);
  return [n >> 16 & 255, n >> 8 & 255, n & 255];
}
function rgba(hex, a) {
  const [r2, g2, b] = parse(hex);
  return `rgba(${r2},${g2},${b},${a})`;
}
function shade(hex, amt) {
  const [r2, g2, b] = parse(hex);
  const t = amt < 0 ? 0 : 255, k = Math.abs(amt);
  return `rgb(${Math.round(r2 + (t - r2) * k)},${Math.round(g2 + (t - g2) * k)},${Math.round(b + (t - b) * k)})`;
}
function mix(a, b, k) {
  const x = parse(a), y = parse(b);
  return `rgb(${Math.round(x[0] + (y[0] - x[0]) * k)},${Math.round(x[1] + (y[1] - x[1]) * k)},${Math.round(x[2] + (y[2] - x[2]) * k)})`;
}
var hr = (i, salt = 0) => {
  const s = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
function poly(ctx, pts) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath();
}
function starPath(ctx, n, ro, ri, rot = -Math.PI / 2) {
  ctx.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const r2 = i % 2 ? ri : ro, a = rot + i * Math.PI / n;
    i ? ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2) : ctx.moveTo(Math.cos(a) * r2, Math.sin(a) * r2);
  }
  ctx.closePath();
}
function pattern(ctx, p, r2, a, b, c, t) {
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  switch (p) {
    case "plain":
      break;
    case "ring":
      [0.74, 0.54, 0.34].forEach((k, i) => {
        ctx.beginPath();
        ctx.arc(0, 0, r2 * k, 0, TAU);
        ctx.strokeStyle = i % 2 ? c : b;
        ctx.lineWidth = r2 * 0.07;
        ctx.stroke();
      });
      break;
    case "stripes":
      ctx.fillStyle = b;
      for (let i = 0; i < 8; i += 2) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, r2, i * TAU / 8, (i + 1) * TAU / 8);
        ctx.fill();
      }
      break;
    case "star":
      starPath(ctx, 5, r2 * 0.78, r2 * 0.34);
      ctx.fillStyle = b;
      ctx.fill();
      ctx.strokeStyle = c;
      ctx.lineWidth = r2 * 0.04;
      ctx.stroke();
      break;
    case "hex": {
      ctx.strokeStyle = b;
      ctx.lineWidth = r2 * 0.05;
      const hex = (x, y, s) => {
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const an = i * TAU / 6;
          i ? ctx.lineTo(x + Math.cos(an) * s, y + Math.sin(an) * s) : ctx.moveTo(x + Math.cos(an) * s, y + Math.sin(an) * s);
        }
        ctx.closePath();
        ctx.stroke();
      };
      hex(0, 0, r2 * 0.3);
      for (let i = 0; i < 6; i++) {
        const an = i * TAU / 6 + TAU / 12;
        hex(Math.cos(an) * r2 * 0.52, Math.sin(an) * r2 * 0.52, r2 * 0.3);
      }
      ctx.fillStyle = rgba(c, 0.5);
      ctx.beginPath();
      ctx.arc(0, 0, r2 * 0.22, 0, TAU);
      ctx.fill();
      break;
    }
    case "spiral":
      for (let k = 0; k < 2; k++) {
        ctx.beginPath();
        for (let i = 0; i <= 60; i++) {
          const th = i / 60 * TAU * 2.6 + k * Math.PI, rr = i / 60 * r2 * 0.85;
          i ? ctx.lineTo(Math.cos(th) * rr, Math.sin(th) * rr) : ctx.moveTo(0, 0);
        }
        ctx.strokeStyle = k ? rgba(c, 0.9) : b;
        ctx.lineWidth = r2 * 0.08;
        ctx.stroke();
      }
      break;
    case "flame":
      for (let i = 0; i < 8; i++) {
        ctx.save();
        ctx.rotate(i * TAU / 8);
        ctx.beginPath();
        ctx.moveTo(r2 * 0.85, -r2 * 0.14);
        ctx.bezierCurveTo(r2 * 0.55, -r2 * 0.18, r2 * 0.45, r2 * 0.02, r2 * 0.2, 0);
        ctx.bezierCurveTo(r2 * 0.45, r2 * 0.12, r2 * 0.6, r2 * 0.2, r2 * 0.85, r2 * 0.14);
        ctx.closePath();
        ctx.fillStyle = i % 2 ? b : c;
        ctx.fill();
        ctx.restore();
      }
      break;
    case "bolt":
      poly(ctx, [[r2 * 0.15, -r2 * 0.8], [-r2 * 0.4, r2 * 0.08], [-r2 * 0.02, r2 * 0.08], [-r2 * 0.2, r2 * 0.8], [r2 * 0.42, -r2 * 0.14], [r2 * 0.04, -r2 * 0.14]]);
      ctx.fillStyle = b;
      ctx.fill();
      ctx.strokeStyle = c;
      ctx.lineWidth = r2 * 0.05;
      ctx.stroke();
      break;
    case "checker":
      for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) {
        if ((i + j) % 2) continue;
        ctx.beginPath();
        ctx.arc(0, 0, r2 * (0.9 - j * 0.28), i * TAU / 8, (i + 1) * TAU / 8);
        ctx.arc(0, 0, r2 * (0.62 - j * 0.28), (i + 1) * TAU / 8, i * TAU / 8, true);
        ctx.closePath();
        ctx.fillStyle = j === 1 ? c : b;
        ctx.fill();
      }
      break;
    case "gear":
      ctx.fillStyle = b;
      for (let i = 0; i < 12; i++) {
        ctx.save();
        ctx.rotate(i * TAU / 12);
        ctx.fillRect(r2 * 0.62, -r2 * 0.07, r2 * 0.26, r2 * 0.14);
        ctx.restore();
      }
      ctx.beginPath();
      ctx.arc(0, 0, r2 * 0.6, 0, TAU);
      ctx.strokeStyle = b;
      ctx.lineWidth = r2 * 0.08;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, r2 * 0.4, 0, TAU);
      ctx.strokeStyle = c;
      ctx.lineWidth = r2 * 0.04;
      ctx.stroke();
      break;
    case "petal":
      for (let i = 0; i < 6; i++) {
        ctx.save();
        ctx.rotate(i * TAU / 6);
        ctx.beginPath();
        ctx.ellipse(r2 * 0.45, 0, r2 * 0.32, r2 * 0.16, 0, 0, TAU);
        ctx.fillStyle = b;
        ctx.fill();
        ctx.strokeStyle = c;
        ctx.lineWidth = r2 * 0.03;
        ctx.stroke();
        ctx.restore();
      }
      break;
    case "eye":
      ctx.beginPath();
      ctx.moveTo(-r2 * 0.8, 0);
      ctx.quadraticCurveTo(0, -r2 * 0.7, r2 * 0.8, 0);
      ctx.quadraticCurveTo(0, r2 * 0.7, -r2 * 0.8, 0);
      ctx.fillStyle = c;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 0, r2 * 0.32, 0, TAU);
      ctx.fillStyle = b;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 0, r2 * 0.14 + Math.sin(t * 2) * r2 * 0.02, 0, TAU);
      ctx.fillStyle = "#000";
      ctx.fill();
      break;
    case "skull":
      ctx.fillStyle = b;
      ctx.beginPath();
      ctx.arc(0, -r2 * 0.08, r2 * 0.5, 0, TAU);
      ctx.fill();
      ctx.fillRect(-r2 * 0.28, r2 * 0.2, r2 * 0.56, r2 * 0.38);
      ctx.fillStyle = a;
      [-1, 1].forEach((s) => {
        ctx.beginPath();
        ctx.arc(s * r2 * 0.2, -r2 * 0.08, r2 * 0.14, 0, TAU);
        ctx.fill();
      });
      poly(ctx, [[0, r2 * 0.06], [-r2 * 0.06, r2 * 0.18], [r2 * 0.06, r2 * 0.18]]);
      ctx.fill();
      ctx.strokeStyle = a;
      ctx.lineWidth = r2 * 0.03;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(i * r2 * 0.14, r2 * 0.3);
        ctx.lineTo(i * r2 * 0.14, r2 * 0.56);
        ctx.stroke();
      }
      break;
    case "yin":
      ctx.fillStyle = b;
      ctx.beginPath();
      ctx.arc(0, 0, r2 * 0.78, -Math.PI / 2, Math.PI / 2);
      ctx.arc(0, r2 * 0.39, r2 * 0.39, Math.PI / 2, -Math.PI / 2, true);
      ctx.arc(0, -r2 * 0.39, r2 * 0.39, Math.PI / 2, -Math.PI / 2);
      ctx.fill();
      ctx.fillStyle = a;
      ctx.beginPath();
      ctx.arc(0, -r2 * 0.39, r2 * 0.11, 0, TAU);
      ctx.fill();
      ctx.fillStyle = b;
      ctx.beginPath();
      ctx.arc(0, r2 * 0.39, r2 * 0.11, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 0, r2 * 0.78, 0, TAU);
      ctx.strokeStyle = c;
      ctx.lineWidth = r2 * 0.04;
      ctx.stroke();
      break;
    case "wave":
      for (let k = 0; k < 4; k++) {
        ctx.beginPath();
        for (let i = 0; i <= 24; i++) {
          const x = (i / 24 - 0.5) * r2 * 1.7, y = (k - 1.5) * r2 * 0.36 + Math.sin(i * 0.8 + k) * r2 * 0.1;
          i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.strokeStyle = k % 2 ? c : b;
        ctx.lineWidth = r2 * 0.09;
        ctx.stroke();
      }
      break;
    case "target":
      [0.78, 0.6, 0.42, 0.24].forEach((k, i) => {
        ctx.beginPath();
        ctx.arc(0, 0, r2 * k, 0, TAU);
        ctx.fillStyle = [b, a, c, b][i];
        ctx.fill();
      });
      break;
    case "crown":
      poly(ctx, [[-r2 * 0.5, r2 * 0.3], [-r2 * 0.55, -r2 * 0.35], [-r2 * 0.25, -r2 * 0.05], [0, -r2 * 0.5], [r2 * 0.25, -r2 * 0.05], [r2 * 0.55, -r2 * 0.35], [r2 * 0.5, r2 * 0.3]]);
      ctx.fillStyle = b;
      ctx.fill();
      ctx.strokeStyle = c;
      ctx.lineWidth = r2 * 0.04;
      ctx.stroke();
      ctx.fillStyle = c;
      [-0.3, 0, 0.3].forEach((x) => {
        ctx.beginPath();
        ctx.arc(x * r2, r2 * 0.14, r2 * 0.065, 0, TAU);
        ctx.fill();
      });
      break;
    case "cross":
      ctx.fillStyle = b;
      ctx.fillRect(-r2 * 0.13, -r2 * 0.75, r2 * 0.26, r2 * 1.5);
      ctx.fillRect(-r2 * 0.75, -r2 * 0.13, r2 * 1.5, r2 * 0.26);
      ctx.strokeStyle = c;
      ctx.lineWidth = r2 * 0.03;
      ctx.strokeRect(-r2 * 0.13, -r2 * 0.75, r2 * 0.26, r2 * 1.5);
      break;
    case "dots":
      ctx.fillStyle = b;
      for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
        const x = (i + j % 2 * 0.5) * r2 * 0.24, y = j * r2 * 0.21;
        if (Math.hypot(x, y) < r2 * 0.76) {
          ctx.beginPath();
          ctx.arc(x, y, r2 * 0.065, 0, TAU);
          ctx.fill();
        }
      }
      break;
    case "diamond":
      [[0.78, b], [0.52, c], [0.28, b]].forEach(([k, col]) => {
        const s = r2 * k;
        poly(ctx, [[0, -s], [s, 0], [0, s], [-s, 0]]);
        ctx.fillStyle = col;
        ctx.fill();
      });
      break;
    case "heart":
      ctx.beginPath();
      ctx.moveTo(0, r2 * 0.55);
      ctx.bezierCurveTo(-r2 * 0.9, -r2 * 0.05, -r2 * 0.5, -r2 * 0.7, 0, -r2 * 0.25);
      ctx.bezierCurveTo(r2 * 0.5, -r2 * 0.7, r2 * 0.9, -r2 * 0.05, 0, r2 * 0.55);
      ctx.fillStyle = b;
      ctx.fill();
      ctx.strokeStyle = c;
      ctx.lineWidth = r2 * 0.04;
      ctx.stroke();
      break;
    case "moon":
      ctx.beginPath();
      ctx.arc(0, 0, r2 * 0.62, 0, TAU);
      ctx.fillStyle = b;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(r2 * 0.24, -r2 * 0.08, r2 * 0.54, 0, TAU);
      ctx.fillStyle = a;
      ctx.fill();
      ctx.fillStyle = c;
      [[-0.5, -0.5, 0.05], [0.55, 0.45, 0.04], [0.45, -0.55, 0.035]].forEach(([x, y, s]) => {
        ctx.beginPath();
        ctx.arc(x * r2, y * r2, s * r2, 0, TAU);
        ctx.fill();
      });
      break;
    case "snow":
      ctx.strokeStyle = b;
      ctx.lineWidth = r2 * 0.07;
      for (let i = 0; i < 6; i++) {
        ctx.save();
        ctx.rotate(i * TAU / 6);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(r2 * 0.78, 0);
        ctx.moveTo(r2 * 0.45, 0);
        ctx.lineTo(r2 * 0.6, -r2 * 0.16);
        ctx.moveTo(r2 * 0.45, 0);
        ctx.lineTo(r2 * 0.6, r2 * 0.16);
        ctx.stroke();
        ctx.restore();
      }
      ctx.beginPath();
      ctx.arc(0, 0, r2 * 0.12, 0, TAU);
      ctx.fillStyle = c;
      ctx.fill();
      break;
  }
}
function drawDiscFace(ctx, d, r2, t, spin) {
  const { a, b, c, mat } = d;
  const g2 = ctx.createRadialGradient(-r2 * 0.3, -r2 * 0.35, r2 * 0.1, 0, 0, r2);
  if (mat === "metal") {
    g2.addColorStop(0, shade(a, 0.6));
    g2.addColorStop(0.35, a);
    g2.addColorStop(0.7, shade(a, -0.35));
    g2.addColorStop(1, shade(a, -0.6));
  } else if (mat === "neon") {
    g2.addColorStop(0, shade(a, -0.55));
    g2.addColorStop(1, shade(a, -0.85));
  } else if (mat === "glass") {
    g2.addColorStop(0, rgba(shade(a, 0.5).startsWith("rgb") ? "#ffffff" : a, 0.9));
    g2.addColorStop(0.6, a);
    g2.addColorStop(1, shade(a, -0.4));
  } else {
    g2.addColorStop(0, shade(a, 0.25));
    g2.addColorStop(0.6, a);
    g2.addColorStop(1, shade(a, -0.4));
  }
  if (mat === "neon") {
    ctx.shadowColor = b;
    ctx.shadowBlur = r2 * 0.4;
  }
  ctx.beginPath();
  ctx.arc(0, 0, r2, 0, TAU);
  ctx.fillStyle = g2;
  ctx.fill();
  ctx.shadowBlur = 0;
  if (mat === "holo") {
    const cg = ctx.createConicGradient;
    if (cg) {
      const grad = cg.call(ctx, t * 0.8, 0, 0);
      [a, b, c, shade(b, 0.4), a].forEach((col, i, arr) => grad.addColorStop(i / (arr.length - 1), col));
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(0, 0, r2, 0, TAU);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r2 * 0.88, 0, TAU);
  ctx.clip();
  ctx.rotate(spin);
  if (mat === "holo") {
    ctx.globalAlpha = 0.92;
  }
  pattern(ctx, d.p, r2, a, mat === "neon" ? b : b, c, t);
  ctx.restore();
  ctx.beginPath();
  ctx.arc(0, 0, r2 * 0.93, 0, TAU);
  ctx.lineWidth = r2 * 0.12;
  ctx.strokeStyle = mat === "metal" ? shade(b, 0.2) : b;
  if (mat === "neon") {
    ctx.shadowColor = b;
    ctx.shadowBlur = r2 * 0.5;
  }
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.beginPath();
  ctx.arc(0, 0, r2 - 0.5, 0, TAU);
  ctx.lineWidth = Math.max(1, r2 * 0.04);
  ctx.strokeStyle = "rgba(0,0,0,0.45)";
  ctx.stroke();
  const cap = ctx.createRadialGradient(-r2 * 0.06, -r2 * 0.06, 0, 0, 0, r2 * 0.2);
  cap.addColorStop(0, "#fff");
  cap.addColorStop(0.3, c);
  cap.addColorStop(1, shade(c, -0.5));
  ctx.beginPath();
  ctx.arc(0, 0, r2 * 0.18, 0, TAU);
  ctx.fillStyle = cap;
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-r2 * 0.25, -r2 * 0.42, r2 * 0.5, r2 * 0.22, -0.5, 0, TAU);
  ctx.fillStyle = `rgba(255,255,255,${mat === "matte" ? 0.12 : mat === "neon" ? 0.1 : 0.3})`;
  ctx.fill();
}
function drawDiscFx(ctx, fx, d, r2, t, speed = 0) {
  if (fx === "none") return;
  const n = 12, { a, b, c } = d;
  ctx.save();
  for (let i = 0; i < n; i++) {
    const ph = (t * (fx === "orbit" ? 0.5 : 0.9) + i / n + hr(i, 3)) % 1, ang = hr(i, 1) * TAU;
    switch (fx) {
      case "sparks": {
        const dist = r2 * (1 + ph * 0.8);
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = rgba(i % 2 ? b : c, 1 - ph);
        ctx.lineWidth = Math.max(1, r2 * 0.05);
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang) * dist, Math.sin(ang) * dist);
        ctx.lineTo(Math.cos(ang) * (dist + r2 * 0.18), Math.sin(ang) * (dist + r2 * 0.18));
        ctx.stroke();
        break;
      }
      case "flames": {
        ctx.globalCompositeOperation = "lighter";
        const x = Math.cos(ang) * r2 * 0.9, y = Math.sin(ang) * r2 * 0.9 - ph * r2 * 0.9;
        ctx.fillStyle = rgba(mix(b, c, ph).startsWith("rgb") ? "#ff9a3c" : b, (1 - ph) * 0.55);
        ctx.fillStyle = mixA(b, c, ph, (1 - ph) * 0.55);
        ctx.beginPath();
        ctx.arc(x, y, (1 - ph) * r2 * 0.26 + 1, 0, TAU);
        ctx.fill();
        break;
      }
      case "bubbles": {
        const x = Math.cos(ang) * r2 * 0.95 + Math.sin(ph * 9 + i) * r2 * 0.08, y = Math.sin(ang) * r2 * 0.95 - ph * r2 * 1.1;
        ctx.strokeStyle = rgba("#ffffff", (1 - ph) * 0.7);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(x, y, r2 * (0.06 + hr(i, 5) * 0.08), 0, TAU);
        ctx.stroke();
        break;
      }
      case "stars": {
        const dist = r2 * (1.1 + hr(i, 7) * 0.5), tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 3 + i));
        ctx.save();
        ctx.translate(Math.cos(ang + t * 0.3) * dist, Math.sin(ang + t * 0.3) * dist);
        ctx.globalCompositeOperation = "lighter";
        ctx.fillStyle = rgba(i % 2 ? c : b, tw);
        starPath(ctx, 4, r2 * 0.13 * tw + 1, r2 * 0.03);
        ctx.fill();
        ctx.restore();
        break;
      }
      case "electric": {
        if (i > 5) break;
        const q = Math.floor(t * 12);
        const an = hr(i + q, 2) * TAU;
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = rgba(i % 2 ? "#ffffff" : b, 0.9);
        ctx.lineWidth = Math.max(1, r2 * 0.05);
        ctx.beginPath();
        let x = Math.cos(an) * r2, y = Math.sin(an) * r2;
        ctx.moveTo(x, y);
        for (let s = 1; s <= 4; s++) {
          x = Math.cos(an) * (r2 + s * r2 * 0.14) + (hr(i * 9 + s + q) - 0.5) * r2 * 0.2;
          y = Math.sin(an) * (r2 + s * r2 * 0.14) + (hr(i * 7 + s + q) - 0.5) * r2 * 0.2;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
        break;
      }
      case "snow": {
        const x = Math.cos(ang) * r2 * 1.1 + Math.sin(ph * 6 + i) * r2 * 0.1, y = Math.sin(ang) * r2 * 0.9 - r2 * 0.4 + ph * r2 * 1.1;
        ctx.fillStyle = rgba("#ffffff", (1 - ph) * 0.9);
        ctx.beginPath();
        ctx.arc(x, y, r2 * 0.05 + 0.5, 0, TAU);
        ctx.fill();
        break;
      }
      case "petals": {
        const x = Math.cos(ang) * r2 * 1 + Math.sin(ph * 5 + i) * r2 * 0.3, y = Math.sin(ang) * r2 * 0.8 - r2 * 0.6 + ph * r2 * 1.3;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(ph * 8 + i);
        ctx.fillStyle = rgba(i % 2 ? b : c, (1 - ph) * 0.9);
        ctx.beginPath();
        ctx.ellipse(0, 0, r2 * 0.1, r2 * 0.05, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
        break;
      }
      case "pixels": {
        const s = Math.max(2, r2 * 0.1), x = Math.round(Math.cos(ang) * r2 * 1.05 / s) * s, y = Math.round((Math.sin(ang) * r2 * 1.05 - ph * r2 * 0.8) / s) * s;
        ctx.fillStyle = rgba(i % 2 ? b : c, 1 - ph);
        ctx.fillRect(x, y, s, s);
        break;
      }
      case "orbit": {
        if (i > 2) break;
        const an = t * 2.2 + i * TAU / 3;
        ctx.globalCompositeOperation = "lighter";
        for (let k = 0; k < 5; k++) {
          const aa = an - k * 0.13;
          ctx.fillStyle = rgba(i % 2 ? b : c, (1 - k / 5) * 0.9);
          ctx.beginPath();
          ctx.arc(Math.cos(aa) * r2 * 1.22, Math.sin(aa) * r2 * 1.22, r2 * 0.09 * (1 - k / 7), 0, TAU);
          ctx.fill();
        }
        break;
      }
    }
  }
  void a;
  void speed;
  ctx.restore();
}
function mixA(c1, c2, k, al) {
  const x = parse(c1), y = parse(c2);
  return `rgba(${Math.round(x[0] + (y[0] - x[0]) * k)},${Math.round(x[1] + (y[1] - x[1]) * k)},${Math.round(x[2] + (y[2] - x[2]) * k)},${al})`;
}
function drawTrail(ctx, kind, pal, pts, r2, t) {
  const n = pts.length;
  if (n < 2) return;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const seg = (i) => i / (n - 1);
  switch (kind) {
    case "line":
    case "rainbow":
    case "electric": {
      for (let i = 1; i < n; i++) {
        const k = seg(i);
        ctx.strokeStyle = kind === "rainbow" ? `hsla(${(i * 14 + t * 90) % 360},95%,60%,${k})` : rgba(mixHex(pal[1], pal[0], k), k * 0.9);
        ctx.lineWidth = Math.max(1, r2 * 0.6 * k);
        ctx.beginPath();
        let x0 = pts[i - 1].x, y0 = pts[i - 1].y, x1 = pts[i].x, y1 = pts[i].y;
        if (kind === "electric") {
          const q = Math.floor(t * 18);
          x0 += (hr(i + q) - 0.5) * r2 * 0.7;
          y0 += (hr(i * 3 + q) - 0.5) * r2 * 0.7;
          x1 += (hr(i + 1 + q) - 0.5) * r2 * 0.7;
          y1 += (hr(i * 3 + 3 + q) - 0.5) * r2 * 0.7;
          ctx.globalCompositeOperation = "lighter";
          ctx.lineWidth = Math.max(1, r2 * 0.2 * k);
        }
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
      }
      break;
    }
    case "dots":
      for (let i = 0; i < n; i += 2) {
        const k = seg(i);
        ctx.fillStyle = rgba(i % 4 ? pal[0] : pal[1], k);
        ctx.beginPath();
        ctx.arc(pts[i].x, pts[i].y, r2 * 0.3 * k + 1, 0, TAU);
        ctx.fill();
      }
      break;
    case "sparks":
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < n; i++) {
        const k = seg(i), a = hr(i, 4) * TAU, l = r2 * 0.5 * k;
        ctx.strokeStyle = rgba(i % 2 ? pal[0] : pal[1], k);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(pts[i].x, pts[i].y);
        ctx.lineTo(pts[i].x + Math.cos(a) * l * (2 - k), pts[i].y + Math.sin(a) * l * (2 - k));
        ctx.stroke();
      }
      break;
    case "flame":
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < n; i++) {
        const k = seg(i);
        ctx.fillStyle = mixA(pal[1], pal[0], k, k * 0.55);
        ctx.beginPath();
        ctx.arc(pts[i].x + (hr(i, 2) - 0.5) * r2 * 0.4, pts[i].y - (1 - k) * r2 * 0.5, r2 * 0.55 * k + 1, 0, TAU);
        ctx.fill();
      }
      break;
    case "smoke":
      for (let i = 0; i < n; i += 2) {
        const k = seg(i);
        ctx.fillStyle = rgba(mixHex(pal[1], pal[0], k), k * 0.3);
        ctx.beginPath();
        ctx.arc(pts[i].x, pts[i].y - (1 - k) * r2 * 0.6, r2 * (0.9 - k * 0.45), 0, TAU);
        ctx.fill();
      }
      break;
    case "stars":
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < n; i += 2) {
        const k = seg(i);
        ctx.save();
        ctx.translate(pts[i].x + (hr(i) - 0.5) * r2, pts[i].y + (hr(i, 9) - 0.5) * r2);
        ctx.rotate(t * 2 + i);
        ctx.fillStyle = rgba(i % 4 ? pal[0] : pal[1], k * (0.5 + 0.5 * Math.sin(t * 8 + i)));
        starPath(ctx, 4, r2 * 0.4 * k + 1, r2 * 0.08);
        ctx.fill();
        ctx.restore();
      }
      break;
    case "bubbles":
      for (let i = 0; i < n; i += 2) {
        const k = seg(i);
        ctx.strokeStyle = rgba(i % 4 ? pal[0] : pal[1], k * 0.9);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(pts[i].x + Math.sin(i + t * 4) * r2 * 0.3, pts[i].y - (1 - k) * r2 * 1.2, r2 * (0.1 + hr(i, 3) * 0.28) * (0.4 + k), 0, TAU);
        ctx.stroke();
      }
      break;
    case "petals":
      for (let i = 0; i < n; i += 2) {
        const k = seg(i);
        ctx.save();
        ctx.translate(pts[i].x + Math.sin(i * 0.9) * r2 * 0.5, pts[i].y + (1 - k) * r2 * 0.4);
        ctx.rotate(i + t * 3);
        ctx.fillStyle = rgba(i % 4 ? pal[0] : pal[1], k);
        ctx.beginPath();
        ctx.ellipse(0, 0, r2 * 0.3, r2 * 0.15, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
      break;
    case "pixel": {
      const s = Math.max(3, r2 * 0.3);
      for (let i = 0; i < n; i++) {
        const k = seg(i);
        ctx.fillStyle = rgba(i % 3 ? pal[0] : pal[1], k);
        ctx.fillRect(Math.round(pts[i].x / s) * s, Math.round(pts[i].y / s) * s, s * k + 1, s * k + 1);
      }
      break;
    }
    case "ghost":
      for (let i = 0; i < n; i += 4) {
        const k = seg(i);
        ctx.strokeStyle = rgba(pal[0], k * 0.7);
        ctx.fillStyle = rgba(pal[1], k * 0.18);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(pts[i].x, pts[i].y, r2, r2 * 0.7, 0, 0, TAU);
        ctx.fill();
        ctx.stroke();
      }
      break;
  }
  ctx.restore();
}
function mixHex(a, b, k) {
  const x = parse(a), y = parse(b);
  return `#${[0, 1, 2].map((i) => Math.round(x[i] + (y[i] - x[i]) * k).toString(16).padStart(2, "0")).join("")}`;
}
function drawAcc(ctx, kind, col, r2, k, t) {
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  const dark = shade(col, -0.45), light = shade(col, 0.45);
  switch (kind) {
    case "halo": {
      ctx.setTransform(ctx.getTransform());
      ctx.rotate(0);
      ctx.translate(0, -r2 * 0.9 / k + Math.sin(t * 3) * r2 * 0.05);
      ctx.beginPath();
      ctx.ellipse(0, 0, r2 * 0.7, r2 * 0.7, 0, 0, TAU);
      ctx.strokeStyle = col;
      ctx.lineWidth = r2 * 0.14;
      ctx.shadowColor = col;
      ctx.shadowBlur = r2 * 0.6;
      ctx.stroke();
      break;
    }
    case "crown":
      for (let i = 0; i < 7; i++) {
        const an = i * TAU / 7;
        ctx.save();
        ctx.rotate(an);
        poly(ctx, [[r2 * 0.4, -r2 * 0.12], [r2 * 0.82, 0], [r2 * 0.4, r2 * 0.12]]);
        ctx.fillStyle = col;
        ctx.fill();
        ctx.strokeStyle = dark;
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(r2 * 0.78, 0, r2 * 0.05, 0, TAU);
        ctx.fillStyle = "#fff";
        ctx.fill();
        ctx.restore();
      }
      ctx.beginPath();
      ctx.arc(0, 0, r2 * 0.42, 0, TAU);
      ctx.strokeStyle = col;
      ctx.lineWidth = r2 * 0.1;
      ctx.stroke();
      break;
    case "horns":
      [-1, 1].forEach((s) => {
        ctx.beginPath();
        ctx.moveTo(r2 * 0.45, s * r2 * 0.62);
        ctx.quadraticCurveTo(r2 * 0.9, s * r2 * 0.85, r2 * 1.25, s * r2 * 0.4);
        ctx.quadraticCurveTo(r2 * 0.85, s * r2 * 0.55, r2 * 0.6, s * r2 * 0.45);
        ctx.closePath();
        ctx.fillStyle = col;
        ctx.fill();
        ctx.strokeStyle = dark;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      });
      break;
    case "antenna":
      ctx.rotate(0);
      ctx.beginPath();
      ctx.moveTo(-r2 * 0.1, 0);
      ctx.lineTo(-r2 * 0.1, -r2 * 0.9 / k);
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = r2 * 0.07;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-r2 * 0.1, -r2 * 0.95 / k, r2 * 0.17 * (1 + Math.sin(t * 6) * 0.15), 0, TAU);
      ctx.fillStyle = col;
      ctx.shadowColor = col;
      ctx.shadowBlur = r2 * 0.5;
      ctx.fill();
      break;
    case "headphones":
      ctx.beginPath();
      ctx.arc(0, 0, r2 * 0.88, Math.PI / 2, Math.PI * 3 / 2);
      ctx.strokeStyle = dark;
      ctx.lineWidth = r2 * 0.12;
      ctx.stroke();
      [-1, 1].forEach((s) => {
        ctx.beginPath();
        ctx.roundRect(-r2 * 0.2, s * r2 * 0.88 - r2 * 0.2, r2 * 0.4, r2 * 0.4, r2 * 0.1);
        ctx.fillStyle = col;
        ctx.fill();
        ctx.strokeStyle = dark;
        ctx.lineWidth = 2;
        ctx.stroke();
      });
      break;
    case "shades":
      ctx.beginPath();
      ctx.roundRect(r2 * 0.38, -r2 * 0.5, r2 * 0.42, r2 * 1, r2 * 0.12);
      ctx.fillStyle = col;
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,.35)";
      ctx.fillRect(r2 * 0.46, -r2 * 0.4, r2 * 0.06, r2 * 0.4);
      ctx.strokeStyle = shade(col, 0.3);
      ctx.lineWidth = 2;
      ctx.stroke();
      break;
    case "wings":
      [-1, 1].forEach((s) => {
        ctx.beginPath();
        ctx.moveTo(-r2 * 0.1, s * r2 * 0.8);
        for (let i = 0; i < 4; i++) ctx.quadraticCurveTo(-r2 * (0.2 + i * 0.3), s * r2 * (1.5 + i * 0.1 + Math.sin(t * 5) * 0.06), -r2 * (0.5 + i * 0.35), s * r2 * (1 + i * 0.1));
        ctx.lineTo(-r2 * 0.2, s * r2 * 0.8);
        ctx.closePath();
        ctx.fillStyle = col;
        ctx.fill();
        ctx.strokeStyle = dark;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      });
      break;
    case "bow":
      ctx.translate(r2 * 0.2, -r2 * 0.62);
      [-1, 1].forEach((s) => {
        poly(ctx, [[0, 0], [s * r2 * 0.4, -r2 * 0.22], [s * r2 * 0.4, r2 * 0.22]]);
        ctx.fillStyle = col;
        ctx.fill();
        ctx.strokeStyle = dark;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      });
      ctx.beginPath();
      ctx.arc(0, 0, r2 * 0.1, 0, TAU);
      ctx.fillStyle = light;
      ctx.fill();
      break;
    case "sprout":
      ctx.rotate(0);
      [-1, 1].forEach((s) => {
        ctx.save();
        ctx.translate(-r2 * 0.05, -r2 * 0.2 / k);
        ctx.rotate(s * 0.7);
        ctx.beginPath();
        ctx.ellipse(0, -r2 * 0.4, r2 * 0.18, r2 * 0.42, 0, 0, TAU);
        ctx.fillStyle = col;
        ctx.fill();
        ctx.strokeStyle = dark;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
      });
      break;
    case "mohawk":
      for (let i = -4; i <= 4; i++) {
        poly(ctx, [[i * r2 * 0.15 - r2 * 0.07, -r2 * 0.1], [i * r2 * 0.15, -r2 * 0.1 - r2 * 0.45], [i * r2 * 0.15 + r2 * 0.07, -r2 * 0.1]]);
      }
      ctx.save();
      ctx.rotate(Math.PI / 2);
      for (let i = -4; i <= 4; i++) {
        poly(ctx, [[i * r2 * 0.15 - r2 * 0.07, 0], [i * r2 * 0.15, -r2 * 0.3], [i * r2 * 0.15 + r2 * 0.07, 0]]);
        ctx.fillStyle = col;
        ctx.fill();
      }
      ctx.restore();
      ctx.beginPath();
      ctx.moveTo(-r2 * 0.7, 0);
      ctx.lineTo(r2 * 0.7, 0);
      ctx.strokeStyle = col;
      ctx.lineWidth = r2 * 0.18;
      ctx.stroke();
      break;
    case "ears":
      [-1, 1].forEach((s) => {
        poly(ctx, [[r2 * 0.35, s * r2 * 0.45], [r2 * 0.7, s * r2 * 1], [r2 * 0.82, s * r2 * 0.45]]);
        ctx.fillStyle = col;
        ctx.fill();
        ctx.strokeStyle = dark;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        poly(ctx, [[r2 * 0.5, s * r2 * 0.55], [r2 * 0.7, s * r2 * 0.85], [r2 * 0.74, s * r2 * 0.55]]);
        ctx.fillStyle = light;
        ctx.fill();
      });
      break;
    case "tophat":
      ctx.rotate(0);
      ctx.translate(0, -r2 * 0.5 / k);
      ctx.fillStyle = col;
      ctx.fillRect(-r2 * 0.32, -r2 * 0.55 / k, r2 * 0.64, r2 * 0.55 / k);
      ctx.beginPath();
      ctx.ellipse(0, 0, r2 * 0.62, r2 * 0.2, 0, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(0, -r2 * 0.55 / k, r2 * 0.32, r2 * 0.1, 0, 0, TAU);
      ctx.fillStyle = shade(col, 0.2);
      ctx.fill();
      ctx.fillStyle = "#dc2626";
      ctx.fillRect(-r2 * 0.32, -r2 * 0.14 / k, r2 * 0.64, r2 * 0.1 / k);
      break;
    case "partyhat":
      ctx.translate(0, -r2 * 0.25 / k);
      poly(ctx, [[-r2 * 0.4, 0], [0, -r2 * 1 / k], [r2 * 0.4, 0]]);
      ctx.fillStyle = col;
      ctx.fill();
      ctx.strokeStyle = dark;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = "#fff";
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc((i - 1) * r2 * 0.14, -r2 * (0.2 + i * 0.12) / k, r2 * 0.05, 0, TAU);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(0, -r2 * 1 / k, r2 * 0.1, 0, TAU);
      ctx.fillStyle = "#f43f5e";
      ctx.fill();
      break;
    case "visor": {
      const g2 = ctx.createLinearGradient(r2 * 0.3, 0, r2 * 0.95, 0);
      g2.addColorStop(0, rgba(col, 0.2));
      g2.addColorStop(1, rgba(col, 0.9));
      ctx.beginPath();
      ctx.arc(0, 0, r2 * 0.95, -1, 1);
      ctx.arc(0, 0, r2 * 0.55, 1, -1, true);
      ctx.closePath();
      ctx.fillStyle = g2;
      ctx.shadowColor = col;
      ctx.shadowBlur = r2 * 0.4;
      ctx.fill();
      break;
    }
    case "spikes":
      for (let i = 0; i < 12; i++) {
        ctx.save();
        ctx.rotate(i * TAU / 12);
        poly(ctx, [[r2 * 0.92, -r2 * 0.1], [r2 * 1.3, 0], [r2 * 0.92, r2 * 0.1]]);
        ctx.fillStyle = col;
        ctx.fill();
        ctx.strokeStyle = dark;
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
      }
      break;
    case "orbit":
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < 3; i++) {
        const an = t * 2.4 + i * TAU / 3;
        ctx.beginPath();
        ctx.arc(Math.cos(an) * r2 * 1.4, Math.sin(an) * r2 * 1.4, r2 * 0.14, 0, TAU);
        ctx.fillStyle = col;
        ctx.shadowColor = col;
        ctx.shadowBlur = r2 * 0.5;
        ctx.fill();
      }
      break;
    case "laurel":
      [-1, 1].forEach((s) => {
        for (let i = 0; i < 6; i++) {
          const an = Math.PI * 0.55 + i * 0.28;
          ctx.save();
          ctx.rotate(s * an + (s > 0 ? 0 : 0));
          ctx.translate(r2 * 0.98, 0);
          ctx.rotate(s * 0.8);
          ctx.beginPath();
          ctx.ellipse(0, 0, r2 * 0.2, r2 * 0.08, 0, 0, TAU);
          ctx.fillStyle = i % 2 ? col : light;
          ctx.fill();
          ctx.restore();
        }
      });
      break;
    case "cape":
      ctx.beginPath();
      ctx.moveTo(-r2 * 0.2, -r2 * 0.8);
      ctx.quadraticCurveTo(-r2 * 1.2, -r2 * 0.7 + Math.sin(t * 6) * r2 * 0.1, -r2 * 1.5, -r2 * 0.2);
      ctx.quadraticCurveTo(-r2 * 1.65, 0, -r2 * 1.5, r2 * 0.2);
      ctx.quadraticCurveTo(-r2 * 1.2, r2 * 0.7 - Math.sin(t * 6) * r2 * 0.1, -r2 * 0.2, r2 * 0.8);
      ctx.closePath();
      ctx.fillStyle = col;
      ctx.fill();
      ctx.strokeStyle = dark;
      ctx.lineWidth = 2;
      ctx.stroke();
      break;
  }
  ctx.restore();
}

// src/engine/fx.ts
var TAU2 = Math.PI * 2;
var FX_DURATION = 3.4;
var R = hr;
var cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
function star(ctx, x, y, ro, ri, n = 5, rot = -Math.PI / 2) {
  ctx.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const r2 = i % 2 ? ri : ro, a = rot + i * Math.PI / n;
    i ? ctx.lineTo(x + Math.cos(a) * r2, y + Math.sin(a) * r2) : ctx.moveTo(x + Math.cos(a) * r2, y + Math.sin(a) * r2);
  }
  ctx.closePath();
}
function heart(ctx, x, y, s) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.4);
  ctx.bezierCurveTo(x - s, y - s * 0.2, x - s * 0.5, y - s * 0.9, x, y - s * 0.4);
  ctx.bezierCurveTo(x + s * 0.5, y - s * 0.9, x + s, y - s * 0.2, x, y + s * 0.4);
  ctx.closePath();
}
function drawGoalFx(ctx, kind, pal, p, cx, cy, S, dir, sw, sh) {
  const T = p * FX_DURATION;
  const env = p > 0.82 ? (1 - p) / 0.18 : 1;
  ctx.save();
  ctx.globalAlpha = env;
  const add2 = () => {
    ctx.globalCompositeOperation = "lighter";
  };
  switch (kind) {
    case "confetti":
      for (let i = 0; i < 170; i++) {
        const a = -Math.PI / 2 + (R(i, 1) - 0.5) * 2.5 + dir * 0.35, v = (260 + 620 * R(i, 2)) * S, t = T;
        const x = cx + Math.cos(a) * v * t * 0.6 + Math.sin(t * 3 + i) * 12 * S, y = cy + Math.sin(a) * v * t * 0.6 + 0.5 * 650 * S * t * t * 0.55;
        const rot = t * (3 + R(i, 3) * 8), w2 = (7 + R(i, 4) * 7) * S;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rot);
        ctx.scale(1, Math.cos(rot * 1.3));
        ctx.fillStyle = pal[i % 3];
        ctx.fillRect(-w2 / 2, -w2 / 4, w2, w2 / 2);
        ctx.restore();
      }
      break;
    case "fireworks":
      for (let b = 0; b < 6; b++) {
        const tt = T - b * 0.42;
        if (tt < 0) continue;
        const bx = cx + dir * (120 + R(b, 1) * 420) * S, by = cy - (170 + R(b, 2) * 260) * S;
        if (tt < 0.45) {
          const q = tt / 0.45;
          ctx.strokeStyle = rgba(pal[b % 3], 0.9);
          ctx.lineWidth = 3 * S;
          ctx.beginPath();
          ctx.moveTo(bx, cy + (by - cy) * Math.max(0, q - 0.2));
          ctx.lineTo(bx, cy + (by - cy) * q);
          ctx.stroke();
          continue;
        }
        const bt = tt - 0.45;
        if (bt > 1.5) continue;
        add2();
        if (bt < 0.12) {
          const g2 = ctx.createRadialGradient(bx, by, 0, bx, by, 120 * S);
          g2.addColorStop(0, rgba("#ffffff", 0.8 - bt * 6));
          g2.addColorStop(1, "rgba(255,255,255,0)");
          ctx.fillStyle = g2;
          ctx.fillRect(bx - 120 * S, by - 120 * S, 240 * S, 240 * S);
        }
        for (let i = 0; i < 46; i++) {
          const an = i / 46 * TAU2 + R(b, 3), sp = (130 + 100 * R(i, b)) * S;
          const d = sp * bt * (1 - bt * 0.25), d0 = sp * Math.max(0, bt - 0.06) * (1 - bt * 0.25), g2 = 90 * S * bt * bt;
          ctx.strokeStyle = rgba(pal[(b + i) % 3], Math.max(0, 1 - bt / 1.5));
          ctx.lineWidth = 2.6 * S;
          ctx.beginPath();
          ctx.moveTo(bx + Math.cos(an) * d0, by + Math.sin(an) * d0 + g2 * 0.9);
          ctx.lineTo(bx + Math.cos(an) * d, by + Math.sin(an) * d + g2);
          ctx.stroke();
        }
      }
      break;
    case "shockwave":
      add2();
      for (let k = 0; k < 4; k++) {
        const tt = T - k * 0.22, q = tt / 1.8;
        if (tt < 0 || q > 1) continue;
        ctx.beginPath();
        ctx.ellipse(cx, cy, q * 560 * S, q * 560 * S * 0.55, 0, 0, TAU2);
        ctx.lineWidth = (1 - q) * 28 * S + 1;
        ctx.strokeStyle = rgba(pal[k % 2], 1 - q);
        ctx.stroke();
      }
      if (T < 0.5) {
        const g2 = ctx.createRadialGradient(cx, cy, 0, cx, cy, 220 * S);
        g2.addColorStop(0, rgba(pal[1], 1 - T * 2));
        g2.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = g2;
        ctx.fillRect(cx - 220 * S, cy - 220 * S, 440 * S, 440 * S);
      }
      for (let i = 0; i < 40; i++) {
        const a = R(i, 1) * TAU2, d = (80 + R(i, 2) * 420) * S * Math.min(1, T / 1.2);
        ctx.fillStyle = rgba(pal[i % 3], Math.max(0, 1 - T / 1.8));
        ctx.fillRect(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.55, 5 * S, 5 * S);
      }
      break;
    case "lightning":
      for (let b = 0; b < 8; b++) {
        const tt = T - b * 0.3;
        if (tt < 0 || tt > 0.34) continue;
        const al = 1 - tt / 0.34, q = Math.floor(tt * 30);
        const x0 = cx + dir * (R(b, 1) - 0.2) * 300 * S + (R(b, 2) - 0.5) * 200 * S, x1 = cx + dir * (R(b, 5) * 120) * S;
        const y1 = cy + (R(b, 6) - 0.4) * 60 * S, y0 = cy - 760 * S;
        add2();
        for (const [w2, col, a2] of [[16 * S, pal[0], 0.3], [5 * S, pal[1], 0.95]]) {
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          for (let s = 1; s <= 14; s++) {
            const f = s / 14;
            ctx.lineTo(x0 + (x1 - x0) * f + (s < 14 ? (R(s + q, b) - 0.5) * 90 * S : 0), y0 + (y1 - y0) * f);
          }
          ctx.lineWidth = w2;
          ctx.strokeStyle = rgba(col, al * a2);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.ellipse(x1, y1, 80 * S * (1 - al * 0.3), 36 * S, 0, 0, TAU2);
        ctx.fillStyle = rgba(pal[0], al * 0.5);
        ctx.fill();
        if (b === 0 || b === 3) {
          ctx.fillStyle = rgba("#ffffff", al * 0.22);
          ctx.fillRect(0, 0, sw, sh);
        }
      }
      break;
    case "fire": {
      add2();
      const k = cl(T / 0.3) * cl((3 - T) / 0.6);
      for (let i = 0; i < 150; i++) {
        const ph = (T * 1.3 + R(i, 1)) % 1;
        const x = cx + (R(i, 2) - 0.5) * 190 * S * (1 - ph * 0.4) + dir * 40 * S, y = cy - ph * (380 + R(i, 3) * 170) * S;
        const rad = (1 - ph) * (34 + R(i, 4) * 22) * S + 3 * S;
        ctx.fillStyle = rgba(ph < 0.3 ? pal[1] : ph < 0.65 ? pal[0] : pal[2], (1 - ph) * 0.5 * k);
        ctx.beginPath();
        ctx.arc(x, y, rad, 0, TAU2);
        ctx.fill();
      }
      break;
    }
    case "beam": {
      add2();
      const k = cl(T / 0.25) * cl((3.2 - T) / 0.6), wv = (60 + 34 * Math.sin(T * 20)) * S * k;
      const g2 = ctx.createLinearGradient(cx - wv, 0, cx + wv, 0);
      g2.addColorStop(0, rgba(pal[0], 0));
      g2.addColorStop(0.5, rgba(pal[1], 0.95));
      g2.addColorStop(1, rgba(pal[0], 0));
      ctx.fillStyle = g2;
      ctx.fillRect(cx - wv, cy - 900 * S, wv * 2, 900 * S + 20 * S);
      const hh = (24 + 10 * Math.sin(T * 25)) * S * k, g22 = ctx.createLinearGradient(0, cy - hh, 0, cy + hh);
      g22.addColorStop(0, rgba(pal[0], 0));
      g22.addColorStop(0.5, rgba(pal[1], 0.9));
      g22.addColorStop(1, rgba(pal[0], 0));
      ctx.fillStyle = g22;
      const len = 1500 * S * cl(T / 0.5);
      ctx.fillRect(dir > 0 ? cx : cx - len, cy - hh, len, hh * 2);
      for (let i = 0; i < 50; i++) {
        const ph = (T * 0.9 + R(i, 1)) % 1;
        ctx.fillStyle = rgba(pal[i % 2], (1 - ph) * k);
        ctx.beginPath();
        ctx.arc(cx + (R(i, 2) - 0.5) * wv * 2.6, cy - ph * 700 * S, (2 + R(i, 3) * 4) * S, 0, TAU2);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.ellipse(cx, cy, 130 * S * k, 60 * S * k, 0, 0, TAU2);
      ctx.strokeStyle = rgba(pal[1], 0.9 * k);
      ctx.lineWidth = 6 * S;
      ctx.stroke();
      break;
    }
    case "stars":
      add2();
      for (let i = 0; i < 90; i++) {
        const t = T - R(i, 3) * 1.4;
        if (t < 0) continue;
        const x = cx + (R(i, 1) - 0.5) * 1150 * S + dir * 220 * S + Math.sin(t * 2 + i) * 20 * S, y = cy - 650 * S + t * 480 * S * (0.7 + R(i, 4) * 0.6);
        const sz = (8 + R(i, 5) * 15) * S;
        ctx.fillStyle = rgba(pal[i % 3], (0.5 + 0.5 * Math.sin(T * 9 + i)) * 0.95);
        star(ctx, x, y, sz, sz * 0.42, 5, T * 3 + i);
        ctx.fill();
      }
      break;
    case "hearts":
      for (let i = 0; i < 50; i++) {
        const t = T - R(i, 1) * 1.6;
        if (t < 0) continue;
        const x = cx + (R(i, 2) - 0.5) * 640 * S + dir * 170 * S + Math.sin(t * 3 + i) * 30 * S, y = cy - t * (120 + R(i, 3) * 160) * S;
        ctx.fillStyle = rgba(pal[i % 3], Math.max(0, 1 - t / 2.3));
        heart(ctx, x, y, (14 + R(i, 4) * 22) * S * Math.min(1, t * 3));
        ctx.fill();
      }
      break;
    case "snow":
      ctx.strokeStyle = rgba(pal[1], Math.max(0, 1 - T));
      ctx.lineWidth = 3 * S;
      if (T < 1) for (let a = 0; a < 6; a++) {
        const an = a * TAU2 / 6, d = T * 320 * S;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(an) * d, cy + Math.sin(an) * d * 0.6);
        ctx.stroke();
      }
      for (let i = 0; i < 160; i++) {
        const t = T - R(i, 1) * 1.2;
        if (t < 0) continue;
        ctx.fillStyle = rgba(pal[i % 3], 0.9);
        ctx.beginPath();
        ctx.arc(cx + (R(i, 2) - 0.5) * 1400 * S + Math.sin(t * 1.5 + i) * 30 * S, cy - 640 * S + t * (160 + R(i, 3) * 180) * S, (2 + R(i, 4) * 4) * S, 0, TAU2);
        ctx.fill();
      }
      break;
    case "petals":
      for (let i = 0; i < 100; i++) {
        const t = T - R(i, 1) * 1.2;
        if (t < 0) continue;
        const up = Math.sin(Math.min(t, 1.3) * 1.2) * 300 * R(i, 3), x = cx + (R(i, 2) - 0.5) * 820 * S + Math.sin(t * 2 + i) * 70 * S + dir * 120 * S, y = cy - 80 * S - up * S + Math.max(0, t - 1.3) * 140 * S;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(t * 3 + i);
        ctx.fillStyle = rgba(pal[i % 3], Math.max(0, 1 - t / 2.6));
        ctx.beginPath();
        ctx.ellipse(0, 0, 11 * S, 5.5 * S, 0, 0, TAU2);
        ctx.fill();
        ctx.restore();
      }
      break;
    case "pixels": {
      const s = 10 * S;
      for (let i = 0; i < 160; i++) {
        const t = T - R(i, 1) * 0.4;
        if (t < 0) continue;
        const a = R(i, 2) * TAU2, v = (120 + R(i, 3) * 520) * S;
        ctx.fillStyle = rgba(pal[i % 3], Math.max(0, 1 - t / 2.4));
        ctx.fillRect(Math.round((cx + Math.cos(a) * v * t * 0.7) / s) * s, Math.round((cy + Math.sin(a) * v * t * 0.7 + 260 * S * t * t) / s) * s, s, s);
      }
      add2();
      for (let b = 0; b < 7; b++) if ((Math.floor(T * 14) + b) % 5 === 0) {
        ctx.fillStyle = rgba(pal[b % 3], 0.3);
        ctx.fillRect(0, R(Math.floor(T * 14), b) * sh, sw, (6 + R(b, 2) * 14) * S);
      }
      break;
    }
    case "blackhole": {
      const grow = cl(T / 0.8), r0 = 90 * S * grow, k = cl((3.2 - T) / 0.5);
      const hx = cx + dir * 150 * S, hy = cy - 90 * S;
      add2();
      for (let i = 0; i < 130; i++) {
        const ph = 1 - (T * 0.5 + R(i, 2)) % 1, ang = R(i, 1) * TAU2 + T * (2 + (1 - ph) * 5), rad = ph * r0 * 4.4 + r0;
        ctx.fillStyle = rgba(pal[i % 2], (1 - ph * 0.7) * 0.9 * k);
        ctx.beginPath();
        ctx.arc(hx + Math.cos(ang) * rad, hy + Math.sin(ang) * rad * 0.42, (1.5 + R(i, 3) * 3) * S, 0, TAU2);
        ctx.fill();
      }
      for (let kk = 0; kk < 8; kk++) {
        ctx.beginPath();
        ctx.ellipse(hx, hy, r0 * (1.2 + kk * 0.14), r0 * (1.2 + kk * 0.14) * 0.42, 0, 0, TAU2);
        ctx.strokeStyle = rgba(pal[kk % 2], (0.5 - kk * 0.05) * k);
        ctx.lineWidth = 3 * S;
        ctx.stroke();
      }
      ctx.globalCompositeOperation = "source-over";
      ctx.beginPath();
      ctx.arc(hx, hy, r0 * 0.78, 0, TAU2);
      ctx.fillStyle = rgba(pal[2], 0.97 * k);
      ctx.shadowColor = pal[1];
      ctx.shadowBlur = 30 * S;
      ctx.fill();
      ctx.shadowBlur = 0;
      if (T > 2.7) {
        const q = (T - 2.7) / 0.7;
        ctx.beginPath();
        ctx.ellipse(hx, hy, q * 700 * S, q * 700 * S * 0.5, 0, 0, TAU2);
        ctx.strokeStyle = rgba(pal[0], 1 - q);
        ctx.lineWidth = 12 * S * (1 - q);
        ctx.stroke();
      }
      break;
    }
    case "meteors":
      add2();
      for (let i = 0; i < 18; i++) {
        const t = T - R(i, 1) * 1.8, dur = 0.85;
        if (t < 0 || t > dur + 0.6) continue;
        const sx = cx + dir * (R(i, 2) * 700 + 60) * S - 420 * S, sy = cy - 720 * S, ex = cx + dir * (R(i, 3) * 520) * S + 40 * S, ey = cy + (R(i, 4) - 0.3) * 150 * S;
        const q = Math.min(1, t / dur), x = sx + (ex - sx) * q, y = sy + (ey - sy) * q;
        if (t < dur) {
          const lx = (ex - sx) * 0.3, ly = (ey - sy) * 0.3, g2 = ctx.createLinearGradient(x, y, x - lx, y - ly);
          g2.addColorStop(0, rgba(pal[1], 0.95));
          g2.addColorStop(1, rgba(pal[0], 0));
          ctx.strokeStyle = g2;
          ctx.lineWidth = 12 * S;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x - lx, y - ly);
          ctx.stroke();
          ctx.fillStyle = rgba(pal[1], 1);
          ctx.beginPath();
          ctx.arc(x, y, 9 * S, 0, TAU2);
          ctx.fill();
        } else {
          const u = (t - dur) / 0.6;
          ctx.beginPath();
          ctx.ellipse(ex, ey, u * 130 * S, u * 55 * S, 0, 0, TAU2);
          ctx.strokeStyle = rgba(pal[0], 1 - u);
          ctx.lineWidth = 6 * S;
          ctx.stroke();
          for (let s = 0; s < 8; s++) {
            const a = s / 8 * TAU2;
            ctx.fillStyle = rgba(pal[1], 1 - u);
            ctx.fillRect(ex + Math.cos(a) * u * 110 * S, ey + Math.sin(a) * u * 50 * S - u * 30 * S, 4 * S, 4 * S);
          }
        }
      }
      break;
    case "galaxy": {
      add2();
      const grow = 1 - Math.pow(1 - cl(T / 1.2), 3), k = cl((3.2 - T) / 0.6), gx = cx + dir * 200 * S, gy = cy - 130 * S;
      const g2 = ctx.createRadialGradient(gx, gy, 0, gx, gy, 150 * S * grow);
      g2.addColorStop(0, rgba(pal[2], 0.8 * k));
      g2.addColorStop(1, rgba(pal[0], 0));
      ctx.fillStyle = g2;
      ctx.fillRect(gx - 160 * S, gy - 160 * S, 320 * S, 320 * S);
      for (let i = 0; i < 330; i++) {
        const arm = i % 3, rad = Math.pow(R(i, 1), 0.6) * 430 * S * grow, th = arm * TAU2 / 3 + rad / S * 0.013 + T * 0.6;
        ctx.fillStyle = rgba(pal[i % 3], (0.35 + R(i, 4) * 0.6) * k);
        ctx.beginPath();
        ctx.arc(gx + Math.cos(th) * rad, gy + Math.sin(th) * rad * 0.42, (1 + R(i, 2) * 3) * S, 0, TAU2);
        ctx.fill();
      }
      break;
    }
    case "bubbles":
      for (let i = 0; i < 70; i++) {
        const t = T - R(i, 1) * 1.6;
        if (t < 0) continue;
        const x = cx + (R(i, 2) - 0.5) * 420 * S + Math.sin(t * 3 + i) * 20 * S + dir * 110 * S, y = cy - t * (90 + R(i, 3) * 140) * S, rr = (10 + R(i, 4) * 30) * S, al = Math.max(0, 1 - t / 2.4);
        ctx.beginPath();
        ctx.arc(x, y, rr, 0, TAU2);
        ctx.fillStyle = rgba(pal[i % 2], 0.12 * al);
        ctx.fill();
        ctx.strokeStyle = rgba(pal[i % 2], 0.85 * al);
        ctx.lineWidth = 2 * S;
        ctx.stroke();
        ctx.fillStyle = rgba("#ffffff", 0.8 * al);
        ctx.beginPath();
        ctx.arc(x - rr * 0.35, y - rr * 0.35, rr * 0.18, 0, TAU2);
        ctx.fill();
      }
      break;
    case "coins":
      for (let i = 0; i < 80; i++) {
        const t = T - R(i, 1) * 1.3;
        if (t < 0) continue;
        const x = cx + (R(i, 2) - 0.5) * 900 * S + dir * 150 * S, y = cy - 640 * S + t * (320 + R(i, 3) * 300) * S, rx = Math.abs(Math.cos(t * 6 + i)) * 15 * S + 1.5 * S;
        ctx.beginPath();
        ctx.ellipse(x, y, rx, 15 * S, 0, 0, TAU2);
        ctx.fillStyle = pal[0];
        ctx.fill();
        ctx.strokeStyle = pal[2];
        ctx.lineWidth = 2 * S;
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(x, y, rx * 0.55, 9 * S, 0, 0, TAU2);
        ctx.strokeStyle = pal[1];
        ctx.stroke();
      }
      break;
    case "runes": {
      const grow = cl(T / 0.6), k = cl((3.2 - T) / 0.5), gx = cx + dir * 190 * S, gy = cy - 40 * S, glyphs = "\u16A0\u16A2\u16A6\u16A8\u16B1\u16B2\u16B7\u16B9\u16BA\u16BE\u16C1\u16C3\u16C7\u16C8\u16C9\u16CA\u16CF\u16D2\u16D6\u16D7\u16DA\u16DC\u16DE\u16DF";
      add2();
      for (let ring = 0; ring < 3; ring++) {
        const rr = (110 + ring * 75) * S * grow, rot = T * (ring % 2 ? -0.9 : 0.9), n = 8 + ring * 4;
        ctx.beginPath();
        ctx.ellipse(gx, gy, rr, rr * 0.5, 0, 0, TAU2);
        ctx.strokeStyle = rgba(pal[ring % 2], 0.85 * k);
        ctx.lineWidth = 3 * S;
        ctx.stroke();
        ctx.font = `${24 * S}px serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = rgba(pal[(ring + 1) % 2], k);
        for (let i = 0; i < n; i++) {
          const a = rot + i * TAU2 / n;
          ctx.fillText(glyphs[(i * 3 + ring) % glyphs.length], gx + Math.cos(a) * rr, gy + Math.sin(a) * rr * 0.5);
        }
      }
      if (T > 0.5) for (let i = 0; i < 6; i++) {
        const a = i * TAU2 / 6 + T * 0.5, px = gx + Math.cos(a) * 150 * S, py = gy + Math.sin(a) * 75 * S, g2 = ctx.createLinearGradient(0, py - 260 * S, 0, py);
        g2.addColorStop(0, rgba(pal[0], 0));
        g2.addColorStop(1, rgba(pal[1], 0.55 * k));
        ctx.fillStyle = g2;
        ctx.fillRect(px - 8 * S, py - 260 * S, 16 * S, 260 * S);
      }
      break;
    }
    case "sonic":
      add2();
      for (let k = 0; k < 5; k++) {
        const tt = T - k * 0.14, q = tt / 1.2;
        if (tt < 0 || q > 1) continue;
        for (let c = 0; c < 3; c++) {
          ctx.beginPath();
          ctx.ellipse(cx + (c - 1) * 5 * S, cy, q * 720 * S, q * 720 * S * 0.5, 0, 0, TAU2);
          ctx.strokeStyle = rgba(pal[c], (1 - q) * 0.9);
          ctx.lineWidth = (1 - q) * 14 * S + 1;
          ctx.stroke();
        }
      }
      for (let i = 0; i < 28; i++) {
        const a = i / 28 * TAU2, q = cl(T / 1.1);
        ctx.strokeStyle = rgba(pal[i % 3], (1 - q) * 0.7);
        ctx.lineWidth = 2 * S;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * q * 300 * S, cy + Math.sin(a) * q * 150 * S);
        ctx.lineTo(cx + Math.cos(a) * q * 620 * S, cy + Math.sin(a) * q * 310 * S);
        ctx.stroke();
      }
      break;
    case "aurora": {
      add2();
      const k = cl(T / 0.8) * cl((3.2 - T) / 0.6), step = 12 * S, x0 = cx - 760 * S;
      for (let b = 0; b < 4; b++) for (let x = 0; x < 1520 * S; x += step) {
        const xx = x0 + x, yy = cy - (330 + b * 40) * S + Math.sin(xx / S * 6e-3 + T * 1.4 + b) * 60 * S, hh = (150 + 60 * Math.sin(xx / S * 0.01 + T + b)) * S;
        const g2 = ctx.createLinearGradient(0, yy - hh, 0, yy + hh * 0.2);
        g2.addColorStop(0, rgba(pal[b % 3], 0));
        g2.addColorStop(1, rgba(pal[b % 3], 0.3 * k));
        ctx.fillStyle = g2;
        ctx.fillRect(xx, yy - hh, step + 1, hh * 1.2);
      }
      for (let i = 0; i < 40; i++) {
        ctx.fillStyle = rgba("#ffffff", (0.4 + 0.6 * Math.sin(T * 5 + i)) * k * 0.8);
        ctx.fillRect(x0 + R(i, 1) * 1500 * S, cy - 700 * S + R(i, 2) * 400 * S, 2.5 * S, 2.5 * S);
      }
      break;
    }
    case "vortex": {
      add2();
      const k = cl(T / 0.4) * cl((3.2 - T) / 0.6), vx = cx + dir * 150 * S;
      for (let i = 0; i < 230; i++) {
        const h = (T * 0.5 + R(i, 1)) % 1, rad = (30 + h * 220) * S * (0.7 + R(i, 2) * 0.6), ang = T * 5 * (1 - h * 0.5) + R(i, 3) * TAU2;
        ctx.fillStyle = rgba(pal[i % 3], Math.sin(h * Math.PI) * 0.9 * k);
        ctx.beginPath();
        ctx.arc(vx + Math.cos(ang) * rad, cy - h * 540 * S + Math.sin(ang) * rad * 0.35, (3 + R(i, 4) * 5) * S * (1 - h * 0.5), 0, TAU2);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.ellipse(vx, cy, 150 * S, 52 * S, 0, 0, TAU2);
      ctx.strokeStyle = rgba(pal[0], 0.7 * k);
      ctx.lineWidth = 5 * S;
      ctx.stroke();
      break;
    }
  }
  ctx.restore();
}

// src/game/util.ts
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = a + 1831565813 >>> 0;
    let t = a;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function slug(s) {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

// src/engine/physics.ts
var W = 1600;
var H = 900;
var GOAL_W = 250;
var GOAL_D = 90;
var Y1 = (H - GOAL_W) / 2;
var Y2 = Y1 + GOAL_W;
var POST_R = 9;
var BALL_R = 15;
var MAXV = 430;
var ACC = 9;
var DEC = 5.5;
var clamp = (v, a, b) => Math.max(a, Math.min(b, v));
var emptyInput = () => ({ mx: 0, my: 0, ax: 0, ay: 0, hasAim: false, kick: false, pass: 0, dash: 0, emo: 0 });
function emit(w2, type, a = 0, b = 0, c = 0) {
  w2.events.push({ n: ++w2.evSeq, type, a, b, c });
  if (w2.events.length > 60) w2.events.shift();
}
function slotPos(team, idx, size, role, fieldIdx) {
  let x, y;
  if (role === "goalie") {
    x = 110;
    y = H / 2;
  } else if (size === 1) {
    x = W * 0.3;
    y = H / 2;
  } else if (size === 2) {
    x = W * 0.32;
    y = H / 2;
  } else {
    x = fieldIdx === 0 ? W * 0.25 : W * 0.37;
    y = fieldIdx === 0 ? H * 0.33 : H * 0.67;
  }
  return [team === 0 ? x : W - x, y];
}
function resetPositions(w2, kickoffTeam = 0) {
  const counters = [0, 0];
  for (const p of w2.players) {
    const size = w2.sizes[p.team];
    const fi = counters[p.team];
    if (p.role === "field") counters[p.team]++;
    const [x, y] = slotPos(p.team, p.id, size, p.role, fi);
    p.x = x;
    p.y = y;
    p.vx = p.vy = 0;
    p.dashT = 0;
    p.holding = false;
    p.ang = p.team === 0 ? 0 : Math.PI;
    p.celeT = 0;
  }
  w2.ball.x = W / 2;
  w2.ball.y = H / 2;
  w2.ball.vx = w2.ball.vy = 0;
  w2.kickoffTeam = kickoffTeam;
}
function createWorld(cfg, roster) {
  const sizes = [0, 0];
  const players = roster.map((r2, i) => {
    sizes[r2.team]++;
    const goalie = r2.role === "goalie";
    return {
      id: i,
      uid: r2.uid,
      name: r2.name,
      team: r2.team,
      role: r2.role,
      human: r2.human,
      botCtl: !r2.human,
      diff: r2.diff || "normal",
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      r: goalie ? 40 : 34,
      m: goalie ? 9 : 6,
      ang: 0,
      in: emptyInput(),
      lastPass: 0,
      lastDash: 0,
      lastEmo: 0,
      dashT: 0,
      dvx: 0,
      dvy: 0,
      dashCd: 0,
      kickCd: 0,
      holding: false,
      holdT: 0,
      spin: 0,
      look: r2.look,
      stats: { shots: 0, passes: 0, dashes: 0, saves: 0, goals: 0 },
      emoteT: 0,
      emoteSlot: 0,
      celeT: 0,
      ai: null,
      assist: cfg.assist,
      hitT: 0
    };
  });
  const w2 = {
    cfg,
    t: 0,
    players,
    ball: { x: W / 2, y: H / 2, vx: 0, vy: 0, r: BALL_R, rot: 0 },
    score: [...cfg.startScore],
    clock: cfg.duration,
    phase: "countdown",
    phaseT: 3.2,
    evSeq: 0,
    events: [],
    lastScorer: -1,
    lastGoalTeam: -1,
    overtime: false,
    lastTouch: -1,
    lastTouchTeam: [-1, -1],
    winner: -1,
    endAfterGoal: false,
    sizes,
    ended: false,
    kickoffTeam: 0,
    countAnnounced: 4
  };
  resetPositions(w2, 0);
  return w2;
}
var goalCenter = (team) => ({ x: team === 0 ? W : 0, y: H / 2 });
function touch(w2, p) {
  w2.lastTouch = p.id;
  w2.lastTouchTeam[p.team] = p.id;
}
function tryKick(w2, p, power, dx, dy, kind) {
  const b = w2.ball;
  const reach = p.r + b.r + 26;
  if (Math.hypot(b.x - p.x, b.y - p.y) > reach) return false;
  const l = Math.hypot(dx, dy) || 1;
  dx /= l;
  dy /= l;
  b.vx = dx * power + p.vx * 0.25;
  b.vy = dy * power + p.vy * 0.25;
  p.vx -= dx * 35;
  p.vy -= dy * 35;
  touch(w2, p);
  emit(w2, kind === "pass" ? "pass" : "kick", Math.round(power), p.id);
  return true;
}
function aimDir(w2, p) {
  let dx = Math.cos(p.ang), dy = Math.sin(p.ang);
  if (p.in.hasAim) {
    const l = Math.hypot(p.in.ax, p.in.ay) || 1;
    dx = p.in.ax / l;
    dy = p.in.ay / l;
  }
  if (p.assist > 0) {
    const g2 = goalCenter(p.team);
    const gx = g2.x - p.x, gy = g2.y - p.y, gl = Math.hypot(gx, gy) || 1;
    const dot = (dx * gx + dy * gy) / gl;
    if (dot > 0.88) {
      const k = p.assist * 0.55;
      dx = dx * (1 - k) + gx / gl * k;
      dy = dy * (1 - k) + gy / gl * k;
    }
  }
  return { dx, dy };
}
function doPass(w2, p) {
  const b = w2.ball;
  if (Math.hypot(b.x - p.x, b.y - p.y) > p.r + b.r + 26) return;
  const { dx, dy } = aimDir(w2, p);
  let best = null, bs = -1;
  for (const q of w2.players) {
    if (q.team !== p.team || q === p) continue;
    const qx = q.x - p.x, qy = q.y - p.y, d = Math.hypot(qx, qy);
    if (d < 90) continue;
    const dot = (qx * dx + qy * dy) / d;
    if (dot < 0.5) continue;
    const s = dot * 2 - d / 1400;
    if (s > bs) {
      bs = s;
      best = q;
    }
  }
  if (best) {
    const tx = best.x + best.vx * 0.35 - p.x, ty = best.y + best.vy * 0.35 - p.y, d = Math.hypot(tx, ty);
    tryKick(w2, p, clamp(d * 1.5 + 260, 420, 1050), tx, ty, "pass");
  } else tryKick(w2, p, 640, dx, dy, "pass");
  p.stats.passes++;
}
function stepPlayer(w2, p, dt, frozen) {
  const inp = p.in;
  let mx = frozen ? 0 : inp.mx, my = frozen ? 0 : inp.my;
  const mag = Math.hypot(mx, my);
  if (mag > 1) {
    mx /= mag;
    my /= mag;
  }
  const m1 = Math.min(1, mag);
  if (inp.dash !== p.lastDash) {
    p.lastDash = inp.dash;
    if (p.dashCd <= 0 && !frozen) {
      const dx = mag > 0.2 ? mx / mag : Math.cos(p.ang), dy = mag > 0.2 ? my / mag : Math.sin(p.ang);
      const sp = p.role === "goalie" ? 720 : 840;
      p.dashT = p.role === "goalie" ? 0.2 : 0.16;
      p.dvx = dx * sp;
      p.dvy = dy * sp;
      p.dashCd = p.role === "goalie" ? 1.1 : 1.4;
      p.stats.dashes++;
      emit(w2, "dash", p.id);
    }
  }
  p.dashCd = Math.max(0, p.dashCd - dt);
  p.kickCd = Math.max(0, p.kickCd - dt);
  p.hitT = Math.max(0, p.hitT - dt);
  if (p.dashT > 0) {
    p.dashT -= dt;
    p.vx = p.dvx;
    p.vy = p.dvy;
  } else {
    const maxv = (p.role === "goalie" ? 400 : MAXV) * (p.holding ? 0.8 : 1);
    const rate = m1 > 0.05 ? ACC : DEC;
    const k = 1 - Math.exp(-rate * dt);
    p.vx += (mx * maxv - p.vx) * k;
    p.vy += (my * maxv - p.vy) * k;
  }
  let target = p.ang;
  if (inp.hasAim && !frozen) target = Math.atan2(inp.ay, inp.ax);
  else if (m1 > 0.15) target = Math.atan2(my, mx);
  let da = target - p.ang;
  while (da > Math.PI) da -= Math.PI * 2;
  while (da < -Math.PI) da += Math.PI * 2;
  p.ang += da * (1 - Math.exp(-14 * dt));
  if (!frozen) {
    if (inp.kick && !p.holding && p.kickCd <= 0) {
      p.holding = true;
      p.holdT = 0;
    }
    if (p.holding) {
      p.holdT += dt;
      if (!inp.kick || p.holdT > 1.4) {
        p.holding = false;
        p.kickCd = 0.3;
        const ch = p.holdT < 0.12 ? 0.18 : clamp(p.holdT / 0.7, 0.2, 1);
        const { dx, dy } = aimDir(w2, p);
        const mult = p.role === "goalie" ? 1.15 : 1;
        if (tryKick(w2, p, (520 + 760 * ch) * mult, dx, dy, "kick")) {
          const g2 = goalCenter(p.team);
          if (ch > 0.3 && (g2.x - p.x) * dx > 0) p.stats.shots++;
        }
      }
    }
    if (inp.pass !== p.lastPass) {
      p.lastPass = inp.pass;
      if (p.kickCd <= 0) {
        doPass(w2, p);
        p.kickCd = 0.22;
      }
    }
    if (Math.floor(inp.emo / 10) !== p.lastEmo) {
      p.lastEmo = Math.floor(inp.emo / 10);
      if (inp.emo > 0) {
        p.emoteSlot = inp.emo % 10;
        p.emoteT = 2;
        emit(w2, "emote", p.id, p.emoteSlot);
      }
    }
  }
  p.emoteT = Math.max(0, p.emoteT - dt);
  p.celeT = Math.max(0, p.celeT - dt);
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.spin += (Math.hypot(p.vx, p.vy) * 0.012 + 1.6) * dt;
  let minX = p.r, maxX = W - p.r, minY = p.r, maxY = H - p.r;
  if (p.role === "goalie") {
    if (p.team === 0) {
      minX = p.r + 12;
      maxX = 420;
    } else {
      minX = W - 420;
      maxX = W - p.r - 12;
    }
    minY = Y1 - 70;
    maxY = Y2 + 70;
  }
  if (p.x < minX) {
    p.x = minX;
    p.vx = Math.max(0, p.vx);
  }
  if (p.x > maxX) {
    p.x = maxX;
    p.vx = Math.min(0, p.vx);
  }
  if (p.y < minY) {
    p.y = minY;
    p.vy = Math.max(0, p.vy);
  }
  if (p.y > maxY) {
    p.y = maxY;
    p.vy = Math.min(0, p.vy);
  }
}
function collide(a, ra, ma, b, rb, mb, e) {
  const dx = b.x - a.x, dy = b.y - a.y, rr = ra + rb, d2 = dx * dx + dy * dy;
  if (d2 >= rr * rr || d2 === 0) return 0;
  const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, ov = rr - d, tm = ma + mb;
  a.x -= nx * ov * (mb / tm);
  a.y -= ny * ov * (mb / tm);
  b.x += nx * ov * (ma / tm);
  b.y += ny * ov * (ma / tm);
  const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (rel >= 0) return 0;
  const j = -(1 + e) * rel / (1 / ma + 1 / mb);
  a.vx -= j / ma * nx;
  a.vy -= j / ma * ny;
  b.vx += j / mb * nx;
  b.vy += j / mb * ny;
  return -rel;
}
function staticPost(c, r2, px, py, e) {
  const dx = c.x - px, dy = c.y - py, rr = r2 + POST_R, d2 = dx * dx + dy * dy;
  if (d2 >= rr * rr || d2 === 0) return 0;
  const d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
  c.x = px + nx * rr;
  c.y = py + ny * rr;
  const vn = c.vx * nx + c.vy * ny;
  if (vn < 0) {
    c.vx -= (1 + e) * vn * nx;
    c.vy -= (1 + e) * vn * ny;
    return -vn;
  }
  return 0;
}
var POSTS = [[0, Y1], [0, Y2], [W, Y1], [W, Y2]];
function stepBall(w2, dt) {
  const b = w2.ball;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  const f = Math.exp(-0.55 * dt);
  b.vx *= f;
  b.vy *= f;
  const sp = Math.hypot(b.vx, b.vy);
  if (sp > 1500) {
    b.vx *= 1500 / sp;
    b.vy *= 1500 / sp;
  }
  if (sp < 4) {
    b.vx = b.vy = 0;
  }
  b.rot += (b.vx * 0.02 + b.vy * 0.01) * dt * 6;
  const e = 0.78, r2 = b.r;
  for (const [px, py] of POSTS) {
    const s = staticPost(b, r2, px, py, 0.6);
    if (s > 120) emit(w2, "post", Math.round(s));
  }
  const inY = b.y > Y1 && b.y < Y2;
  if (b.x >= 0 && b.x <= W) {
    if (b.y - r2 < 0) {
      b.y = r2;
      if (b.vy < 0) {
        emit(w2, "wall", Math.round(-b.vy));
        b.vy = -b.vy * e;
      }
    }
    if (b.y + r2 > H) {
      b.y = H - r2;
      if (b.vy > 0) {
        emit(w2, "wall", Math.round(b.vy));
        b.vy = -b.vy * e;
      }
    }
  }
  for (const side of [0, 1]) {
    const gx = side === 0 ? 0 : W, inward = side === 0 ? 1 : -1;
    const depth = (b.x - gx) * inward;
    if (depth - r2 < 0 && !inY && depth > -r2 * 2) {
      b.x = gx + inward * r2;
      const vn = b.vx * inward;
      if (vn < 0) {
        emit(w2, "wall", Math.round(-vn));
        b.vx = -b.vx * e;
      }
    }
    if (depth < 0) {
      if (b.y - r2 < Y1) {
        b.y = Y1 + r2;
        if (b.vy < 0) b.vy = -b.vy * 0.4;
      }
      if (b.y + r2 > Y2) {
        b.y = Y2 - r2;
        if (b.vy > 0) b.vy = -b.vy * 0.4;
      }
      if (depth + GOAL_D - r2 < 0) {
        b.x = gx - inward * (GOAL_D - r2);
        b.vx = -b.vx * 0.25;
        b.vy *= 0.6;
      }
    }
  }
  if (w2.phase === "play") {
    if (b.x < -r2) scoreGoal(w2, 1);
    else if (b.x > W + r2) scoreGoal(w2, 0);
  }
}
function scoreGoal(w2, team) {
  w2.score[team]++;
  w2.lastGoalTeam = team;
  const scorer = w2.lastTouch >= 0 && w2.players[w2.lastTouch].team === team ? w2.lastTouch : w2.lastTouchTeam[team];
  w2.lastScorer = scorer;
  if (scorer >= 0) {
    w2.players[scorer].stats.goals++;
    w2.players[scorer].celeT = 3.2;
  }
  emit(w2, "goal", team, scorer);
  w2.phase = "goal";
  w2.phaseT = 3.6;
  const lim = w2.cfg.goalLimit;
  w2.endAfterGoal = lim > 0 && w2.score[team] >= lim || w2.overtime;
}
function finishMatch(w2) {
  w2.phase = "end";
  w2.phaseT = 2.5;
  w2.winner = w2.score[0] > w2.score[1] ? 0 : w2.score[1] > w2.score[0] ? 1 : -1;
  emit(w2, "end", w2.winner + 1);
}
function stepWorld(w2, dt) {
  w2.t += dt;
  const frozen = w2.phase === "countdown" || w2.phase === "end";
  const sub = 2, h = dt / sub;
  for (let s = 0; s < sub; s++) {
    for (const p of w2.players) stepPlayer(w2, p, h, frozen);
    for (let i = 0; i < w2.players.length; i++) for (let j = i + 1; j < w2.players.length; j++) {
      const a = w2.players[i], b = w2.players[j];
      const ma = a.m * (a.dashT > 0 ? 2.2 : 1), mb = b.m * (b.dashT > 0 ? 2.2 : 1);
      const imp = collide(a, a.r, ma, b, b.r, mb, 0.7);
      if (imp > 80) {
        emit(w2, "hit", Math.round(imp), a.id, b.id);
        a.hitT = b.hitT = 0.25;
      }
    }
    for (const p of w2.players) for (const [px, py] of POSTS) staticPost(p, p.r, px, py, 0.4);
    if (w2.phase !== "countdown") for (const p of w2.players) {
      const b = w2.ball;
      const toGoalX = p.team === 0 ? 0 : W;
      const speedBefore = Math.hypot(b.vx, b.vy);
      const dashing = p.dashT > 0;
      const imp = collide(p, p.r, p.m * (dashing ? 2.2 : 1), b, b.r, 1, dashing || p.role === "goalie" ? 0.85 : 0.28);
      if (imp > 5) {
        touch(w2, p);
        if (imp > 150) emit(w2, "kick", Math.round(imp * 0.6), p.id);
        if (p.role === "goalie" && speedBefore > 380 && Math.abs(b.x - toGoalX) < 520) {
          p.stats.saves++;
          emit(w2, "save", p.id);
        }
      }
    }
    stepBall(w2, h);
  }
  w2.phaseT -= dt;
  if (w2.phase === "countdown") {
    const n = Math.ceil(w2.phaseT);
    if (n < w2.countAnnounced && n >= 1 && n <= 3) {
      w2.countAnnounced = n;
      emit(w2, "count", n);
    }
    if (w2.phaseT <= 0) {
      w2.phase = "play";
      emit(w2, "whistle", 1);
      w2.countAnnounced = 4;
    }
  } else if (w2.phase === "play") {
    w2.clock -= dt;
    if (w2.clock <= 0) {
      w2.clock = 0;
      if (w2.score[0] === w2.score[1] && w2.cfg.knockout) {
        w2.overtime = true;
        emit(w2, "whistle", 2);
      } else finishMatch(w2);
    }
  } else if (w2.phase === "goal") {
    if (w2.phaseT <= 0) {
      if (w2.endAfterGoal || w2.clock <= 0 && !w2.overtime) finishMatch(w2);
      else {
        resetPositions(w2, 1 - w2.lastGoalTeam);
        w2.phase = "countdown";
        w2.phaseT = 2.2;
        w2.countAnnounced = 4;
        w2.lastTouch = -1;
        w2.lastTouchTeam = [-1, -1];
      }
    }
  } else if (w2.phase === "end") {
    if (w2.phaseT <= 0) w2.ended = true;
  }
}

// src/engine/arenas.ts
var ARENAS = [
  { id: "neon", name: "Est\xE1dio Neon", desc: "A arena cl\xE1ssica sob luzes de LED.", turfA: "#1f8f3a", turfB: "#27a345", line: "#f1f5f9", sky: ["#050816", "#0b1230"], stand: ["#10173a", "#1e2a5e"], crowd: ["#f43f5e", "#38bdf8", "#facc15", "#a78bfa", "#fb923c", "#f8fafc"], board: "#0ea5e9", boardText: "#ffffff", glow: "#38bdf8", pattern: "stripes", decor: "banners" },
  { id: "solar", name: "Arena Solar", desc: "P\xF4r do sol dourado e bandeirinhas.", turfA: "#2a9d4f", turfB: "#35b45d", line: "#fff7ed", sky: ["#3b0a2a", "#9a3412"], stand: ["#431407", "#9a3412"], crowd: ["#fde047", "#fb923c", "#f87171", "#fef3c7", "#34d399"], board: "#f97316", boardText: "#fff7ed", glow: "#fb923c", pattern: "diag", decor: "flags" },
  { id: "ice", name: "Gelo Polar", desc: "Campo congelado com neve caindo.", turfA: "#a7d8f0", turfB: "#bfe6f8", line: "#1e3a8a", sky: ["#0c1b3a", "#1d4e89"], stand: ["#1e3a5f", "#7aa7d1"], crowd: ["#e0f2fe", "#93c5fd", "#f8fafc", "#fda4af", "#a5b4fc"], board: "#2563eb", boardText: "#e0f2fe", glow: "#7dd3fc", pattern: "checker", decor: "snow", minLevel: 3 },
  { id: "lava", name: "Vulc\xE3o", desc: "Rachaduras de lava e brasas no ar.", turfA: "#3a1d1a", turfB: "#4a2823", line: "#fb923c", sky: ["#1a0505", "#4c0f0a"], stand: ["#1c0a0a", "#5b1a12"], crowd: ["#ef4444", "#f97316", "#fbbf24", "#7f1d1d", "#fca5a5"], board: "#dc2626", boardText: "#fef3c7", glow: "#f97316", pattern: "rings", decor: "lava", neon: true, minLevel: 6 },
  { id: "cyber", name: "Cyber Grid", desc: "Arena digital com grade neon.", turfA: "#0a1128", turfB: "#101a3a", line: "#22d3ee", sky: ["#04030f", "#1a0b3b"], stand: ["#0b0720", "#31147a"], crowd: ["#22d3ee", "#e879f9", "#a3e635", "#818cf8", "#f472b6"], board: "#7c3aed", boardText: "#a5f3fc", glow: "#e879f9", pattern: "checker", decor: "grid", neon: true, minLevel: 9 },
  { id: "sakura", name: "Jardim Sakura", desc: "P\xE9talas ao vento num jardim japon\xEAs.", turfA: "#3aa86a", turfB: "#46b878", line: "#fdf2f8", sky: ["#3b0d2e", "#be5a86"], stand: ["#5b1a3f", "#d36a99"], crowd: ["#fbcfe8", "#f9a8d4", "#fef9c3", "#a7f3d0", "#ffffff"], board: "#db2777", boardText: "#fdf2f8", glow: "#f9a8d4", pattern: "stripes", decor: "petals", minLevel: 12 },
  { id: "galaxy", name: "Gal\xE1xia", desc: "Um est\xE1dio flutuando entre as estrelas.", turfA: "#1b1146", turfB: "#251665", line: "#c4b5fd", sky: ["#02010a", "#160a3f"], stand: ["#0c0629", "#3b1d8f"], crowd: ["#c4b5fd", "#67e8f9", "#f0abfc", "#fde047", "#ffffff"], board: "#4f46e5", boardText: "#e0e7ff", glow: "#a78bfa", pattern: "rings", decor: "stars", neon: true, minLevel: 15 }
];
var ARENA_BY_ID = Object.fromEntries(ARENAS.map((a) => [a.id, a]));
var BG_M = 300;
function buildArenaBg(a, scale) {
  const M = BG_M;
  const c = document.createElement("canvas");
  c.width = Math.round((W + 2 * M) * scale);
  c.height = Math.round((H + 2 * M) * scale);
  const g2 = c.getContext("2d");
  g2.scale(scale, scale);
  g2.translate(M, M);
  const rnd2 = mulberry32(hashStr(a.id));
  const sky = g2.createLinearGradient(0, -M, 0, H + M);
  sky.addColorStop(0, a.sky[0]);
  sky.addColorStop(1, a.sky[1]);
  g2.fillStyle = sky;
  g2.fillRect(-M, -M, W + 2 * M, H + 2 * M);
  const stands = [
    { x: -M, y: -M, w: W + 2 * M, h: M - 70, ax: "y", flip: false },
    { x: -M, y: H + 70, w: W + 2 * M, h: M - 70, ax: "y", flip: true },
    { x: -M, y: -70, w: M - GOAL_D - 60, h: H + 140, ax: "x", flip: false },
    { x: W + GOAL_D + 60, y: -70, w: M - GOAL_D - 60, h: H + 140, ax: "x", flip: true }
  ];
  for (const s of stands) {
    const gr = s.ax === "y" ? g2.createLinearGradient(0, s.y, 0, s.y + s.h) : g2.createLinearGradient(s.x, 0, s.x + s.w, 0);
    const [far, near] = s.flip ? [a.stand[1], a.stand[0]] : [a.stand[0], a.stand[1]];
    gr.addColorStop(0, s.flip ? near : far);
    gr.addColorStop(1, s.flip ? far : near);
    g2.fillStyle = gr;
    g2.fillRect(s.x, s.y, s.w, s.h);
    const depth = s.ax === "y" ? s.h : s.w, length = s.ax === "y" ? s.w : s.h;
    for (let row = 0; row < depth / 15; row++) {
      const d = 8 + row * 15, shadeK = row / (depth / 15) * 0.35;
      for (let i = 0; i < length / 13; i++) {
        if (rnd2() < 0.1) continue;
        const along = 6 + i * 13 + row % 2 * 6, col = a.crowd[Math.floor(rnd2() * a.crowd.length)];
        const x = s.ax === "y" ? s.x + along : s.x + d, y = s.ax === "y" ? s.y + d : s.y + along;
        g2.fillStyle = shade(col, -0.45 - (s.flip ? 0.1 : 0) + shadeK * 0.2);
        g2.beginPath();
        g2.ellipse(x, y + 5, 6.5, 4.5, 0, 0, Math.PI * 2);
        g2.fill();
        g2.fillStyle = col;
        g2.beginPath();
        g2.arc(x, y, 4.3, 0, Math.PI * 2);
        g2.fill();
      }
      g2.fillStyle = "rgba(0,0,0,0.18)";
      if (s.ax === "y") g2.fillRect(s.x, s.y + d + 9, s.w, 1.5);
      else g2.fillRect(s.x + d + 9, s.y, 1.5, s.h);
    }
  }
  g2.save();
  if (a.decor === "banners" || a.decor === "flags") {
    for (let i = 0; i < 18; i++) {
      const x = -M + 80 + i * ((W + 2 * M - 160) / 17), col = a.crowd[i % a.crowd.length];
      g2.fillStyle = col;
      g2.beginPath();
      g2.moveTo(x - 14, -M + 10);
      g2.lineTo(x + 14, -M + 10);
      g2.lineTo(x, -M + 70);
      g2.closePath();
      g2.fill();
      g2.beginPath();
      g2.moveTo(x - 14, H + M - 10);
      g2.lineTo(x + 14, H + M - 10);
      g2.lineTo(x, H + M - 70);
      g2.closePath();
      g2.fill();
    }
  }
  if (a.decor === "snow") {
    g2.fillStyle = "rgba(255,255,255,0.55)";
    for (let i = 0; i < 90; i++) {
      g2.beginPath();
      g2.ellipse(-M + rnd2() * (W + 2 * M), rnd2() < 0.5 ? -M + rnd2() * 60 : H + M - rnd2() * 60, 24 + rnd2() * 30, 6 + rnd2() * 6, 0, 0, Math.PI * 2);
      g2.fill();
    }
  }
  if (a.decor === "lava") {
    g2.strokeStyle = "#f97316";
    g2.shadowColor = "#f97316";
    g2.shadowBlur = 14;
    g2.lineWidth = 3;
    for (let i = 0; i < 26; i++) {
      let x = -M + rnd2() * (W + 2 * M), y = -M + rnd2() * 90;
      g2.beginPath();
      g2.moveTo(x, y);
      for (let k = 0; k < 6; k++) {
        x += (rnd2() - 0.5) * 50;
        y += 12 + rnd2() * 14;
        g2.lineTo(x, y);
      }
      g2.stroke();
    }
    g2.shadowBlur = 0;
  }
  if (a.decor === "petals") {
    for (let i = 0; i < 260; i++) {
      g2.fillStyle = rgba(rnd2() < 0.5 ? "#f9a8d4" : "#fce7f3", 0.7);
      g2.beginPath();
      g2.ellipse(-M + rnd2() * (W + 2 * M), -M + rnd2() * (H + 2 * M), 4, 2, rnd2() * 3, 0, Math.PI * 2);
      g2.fill();
    }
  }
  if (a.decor === "stars") {
    for (let i = 0; i < 300; i++) {
      g2.fillStyle = rgba("#ffffff", 0.2 + rnd2() * 0.7);
      const sz = rnd2() < 0.1 ? 3 : 1.5;
      g2.fillRect(-M + rnd2() * (W + 2 * M), -M + rnd2() * (H + 2 * M), sz, sz);
    }
  }
  g2.restore();
  const boards = [{ x: -GOAL_D - 56, y: -68, w: W + 2 * GOAL_D + 112, h: 22 }, { x: -GOAL_D - 56, y: H + 46, w: W + 2 * GOAL_D + 112, h: 22 }];
  for (const b of boards) {
    g2.fillStyle = a.board;
    g2.fillRect(b.x, b.y, b.w, b.h);
    g2.fillStyle = "rgba(0,0,0,0.25)";
    g2.fillRect(b.x, b.y + b.h - 5, b.w, 5);
    g2.fillStyle = a.boardText;
    g2.font = "bold 15px system-ui, sans-serif";
    g2.textBaseline = "middle";
    for (let x = b.x + 20; x < b.x + b.w - 120; x += 230) g2.fillText("BEATBALL ULTIMATE", x, b.y + b.h / 2 - 1);
  }
  for (const x of [-GOAL_D - 56, W + GOAL_D + 34]) {
    g2.fillStyle = a.board;
    g2.fillRect(x, -68, 22, H + 136);
    g2.fillStyle = "rgba(0,0,0,0.25)";
    g2.fillRect(x + (x < 0 ? 17 : 0), -68, 5, H + 136);
  }
  const tx = -GOAL_D - 34, ty = -46, tw = W + 2 * GOAL_D + 68, th = H + 92;
  g2.save();
  g2.beginPath();
  g2.rect(tx, ty, tw, th);
  g2.clip();
  g2.fillStyle = a.turfA;
  g2.fillRect(tx, ty, tw, th);
  g2.fillStyle = a.turfB;
  if (a.pattern === "stripes") {
    for (let x = tx; x < tx + tw; x += 200) g2.fillRect(x + 100, ty, 100, th);
  } else if (a.pattern === "checker") {
    for (let x = 0; x * 100 < tw; x++) for (let y = 0; y * 100 < th; y++) {
      if ((x + y) % 2) g2.fillRect(tx + x * 100, ty + y * 100, 100, 100);
    }
  } else if (a.pattern === "diag") {
    g2.save();
    g2.translate(W / 2, H / 2);
    g2.rotate(Math.PI / 4);
    for (let x = -1400; x < 1400; x += 180) g2.fillRect(x, -1400, 90, 2800);
    g2.restore();
  } else {
    for (let r2 = 1200, i = 0; r2 > 0; r2 -= 90, i++) {
      if (i % 2) {
        g2.beginPath();
        g2.arc(W / 2, H / 2, r2, 0, Math.PI * 2);
        g2.fillStyle = a.turfB;
        g2.fill();
      } else {
        g2.beginPath();
        g2.arc(W / 2, H / 2, r2, 0, Math.PI * 2);
        g2.fillStyle = a.turfA;
        g2.fill();
      }
    }
  }
  for (let i = 0; i < 1400; i++) {
    g2.fillStyle = rnd2() < 0.5 ? "rgba(255,255,255,0.035)" : "rgba(0,0,0,0.045)";
    g2.fillRect(tx + rnd2() * tw, ty + rnd2() * th, 2 + rnd2() * 4, 1 + rnd2() * 2);
  }
  if (a.decor === "grid") {
    g2.strokeStyle = "rgba(34,211,238,0.14)";
    g2.lineWidth = 1.5;
    for (let x = tx; x < tx + tw; x += 50) {
      g2.beginPath();
      g2.moveTo(x, ty);
      g2.lineTo(x, ty + th);
      g2.stroke();
    }
    for (let y = ty; y < ty + th; y += 50) {
      g2.beginPath();
      g2.moveTo(tx, y);
      g2.lineTo(tx + tw, y);
      g2.stroke();
    }
  }
  if (a.decor === "lava") {
    g2.strokeStyle = "rgba(249,115,22,0.5)";
    g2.shadowColor = "#f97316";
    g2.shadowBlur = 10;
    g2.lineWidth = 2;
    for (let i = 0; i < 14; i++) {
      let x = tx + rnd2() * tw, y = ty + rnd2() * th;
      g2.beginPath();
      g2.moveTo(x, y);
      for (let k = 0; k < 5; k++) {
        x += (rnd2() - 0.5) * 80;
        y += (rnd2() - 0.5) * 80;
        g2.lineTo(x, y);
      }
      g2.stroke();
    }
    g2.shadowBlur = 0;
  }
  const sh = g2.createLinearGradient(0, ty, 0, ty + 28);
  sh.addColorStop(0, "rgba(0,0,0,0.35)");
  sh.addColorStop(1, "rgba(0,0,0,0)");
  g2.fillStyle = sh;
  g2.fillRect(tx, ty, tw, 28);
  const sh2 = g2.createLinearGradient(0, ty + th - 28, 0, ty + th);
  sh2.addColorStop(0, "rgba(0,0,0,0)");
  sh2.addColorStop(1, "rgba(0,0,0,0.35)");
  g2.fillStyle = sh2;
  g2.fillRect(tx, ty + th - 28, tw, 28);
  g2.restore();
  g2.strokeStyle = a.line;
  g2.lineWidth = 5;
  g2.lineCap = "round";
  if (a.neon) {
    g2.shadowColor = a.line;
    g2.shadowBlur = 14;
  }
  g2.strokeRect(0, 0, W, H);
  g2.beginPath();
  g2.moveTo(W / 2, 0);
  g2.lineTo(W / 2, H);
  g2.stroke();
  g2.beginPath();
  g2.arc(W / 2, H / 2, 120, 0, Math.PI * 2);
  g2.stroke();
  g2.fillStyle = a.line;
  g2.beginPath();
  g2.arc(W / 2, H / 2, 7, 0, Math.PI * 2);
  g2.fill();
  for (const s of [0, 1]) {
    const x0 = s ? W : 0, dir = s ? -1 : 1;
    g2.strokeRect(s ? W - 260 : 0, H / 2 - 260, 260, 520);
    g2.strokeRect(s ? W - 100 : 0, H / 2 - 145, 100, 290);
    g2.beginPath();
    g2.arc(x0 + dir * 190, H / 2, 6, 0, Math.PI * 2);
    g2.fill();
    g2.beginPath();
    g2.arc(x0 + dir * 190, H / 2, 110, s ? Math.PI - 0.95 : -0.95, s ? Math.PI + 0.95 : 0.95);
    g2.stroke();
  }
  for (const [cx, cy, a0] of [[0, 0, 0], [W, 0, Math.PI / 2], [W, H, Math.PI], [0, H, -Math.PI / 2]]) {
    g2.beginPath();
    g2.arc(cx, cy, 30, a0, a0 + Math.PI / 2);
    g2.stroke();
  }
  g2.shadowBlur = 0;
  for (const s of [0, 1]) {
    const x0 = s ? W : -GOAL_D, gx = s ? W : 0;
    const gg = g2.createLinearGradient(s ? W : -GOAL_D, 0, s ? W + GOAL_D : 0, 0);
    gg.addColorStop(s ? 0 : 1, "rgba(0,0,0,0.15)");
    gg.addColorStop(s ? 1 : 0, "rgba(0,0,0,0.6)");
    g2.fillStyle = gg;
    g2.fillRect(x0, Y1, GOAL_D, Y2 - Y1);
    g2.strokeStyle = "rgba(255,255,255,0.4)";
    g2.lineWidth = 1.3;
    for (let x = x0; x <= x0 + GOAL_D; x += 12) {
      g2.beginPath();
      g2.moveTo(x, Y1);
      g2.lineTo(x, Y2);
      g2.stroke();
    }
    for (let y = Y1; y <= Y2; y += 12) {
      g2.beginPath();
      g2.moveTo(x0, y);
      g2.lineTo(x0 + GOAL_D, y);
      g2.stroke();
    }
    g2.strokeStyle = "#f8fafc";
    g2.lineWidth = 6;
    g2.strokeRect(x0, Y1, GOAL_D, Y2 - Y1);
    for (const py of [Y1, Y2]) {
      g2.beginPath();
      g2.arc(gx, py, POST_R, 0, Math.PI * 2);
      g2.fillStyle = "#f8fafc";
      g2.shadowColor = "rgba(0,0,0,0.5)";
      g2.shadowBlur = 8;
      g2.fill();
      g2.shadowBlur = 0;
      g2.beginPath();
      g2.arc(gx, py, POST_R * 0.5, 0, Math.PI * 2);
      g2.fillStyle = a.glow;
      g2.fill();
    }
  }
  for (const [cx, cy] of [[0, 0], [W, 0], [W, H], [0, H]]) {
    g2.strokeStyle = "#f1f5f9";
    g2.lineWidth = 3;
    g2.beginPath();
    g2.moveTo(cx, cy);
    g2.lineTo(cx, cy - 26);
    g2.stroke();
    g2.fillStyle = "#ef4444";
    g2.beginPath();
    g2.moveTo(cx, cy - 26);
    g2.lineTo(cx + 14, cy - 20);
    g2.lineTo(cx, cy - 14);
    g2.fill();
  }
  return c;
}

// src/engine/render.ts
var TAU3 = Math.PI * 2;
var TEAM_COL = ["#38bdf8", "#fb923c"];
var DEFAULT_RENDER_OPTS = { quality: "high", camMode: "follow", zoom: 1, tilt: 0.78, shake: true, names: true, contrast: false, colorblind: false, reduceMotion: false, arena: "neon" };
var BG_CACHE = /* @__PURE__ */ new Map();
var FLOATING = ["halo", "antenna", "sprout", "tophat", "partyhat"];
var back = (t) => {
  const c1 = 1.70158, c3 = c1 + 1, x = Math.min(1, Math.max(0, t));
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};
var Renderer = class {
  constructor(canvas) {
    this.cw = 0;
    this.ch = 0;
    this.dpr = 1;
    this.opts = { ...DEFAULT_RENDER_OPTS };
    this.cam = { x: W / 2, y: H / 2, z: 1 };
    this.localId = -1;
    this.time = 0;
    this.bg = null;
    this.bgKey = "";
    this.parts = [];
    this.trails = /* @__PURE__ */ new Map();
    this.ballHist = [];
    this.shakeAmt = 0;
    this.lastEv = 0;
    this.goalFx = null;
    this.goT0 = -10;
    this.flash = 0;
    this.crowd = 0;
    this.lastKickFlash = 0;
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: false });
  }
  setOpts(o) {
    this.opts = { ...this.opts, ...o };
  }
  get K() {
    return this.opts.tilt;
  }
  get arena() {
    return ARENA_BY_ID[this.opts.arena] ?? ARENAS[0];
  }
  resize() {
    const r2 = this.canvas.getBoundingClientRect();
    const maxDpr = this.opts.quality === "high" ? 2 : this.opts.quality === "medium" ? 1.5 : 1;
    this.dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    this.cw = Math.max(1, Math.round(r2.width));
    this.ch = Math.max(1, Math.round(r2.height));
    this.canvas.width = Math.round(this.cw * this.dpr);
    this.canvas.height = Math.round(this.ch * this.dpr);
  }
  ensureBg() {
    const scale = this.opts.quality === "high" ? 1 : this.opts.quality === "medium" ? 0.8 : 0.6;
    const key = `${this.opts.arena}:${scale}`;
    if (key !== this.bgKey) {
      let c = BG_CACHE.get(key);
      if (!c) {
        c = buildArenaBg(this.arena, scale);
        BG_CACHE.set(key, c);
        if (BG_CACHE.size > 2) BG_CACHE.delete(BG_CACHE.keys().next().value);
      }
      this.bg = c;
      this.bgKey = key;
    }
  }
  // ---------------------------------------------------------------- projeção
  Z() {
    return this.cam.z;
  }
  P(x, y) {
    return { x: (x - this.cam.x) * this.cam.z + this.cw / 2, y: (y - this.cam.y) * this.cam.z * this.K + this.ch / 2 };
  }
  screenToWorld(sx, sy) {
    return { x: (sx - this.cw / 2) / this.cam.z + this.cam.x, y: (sy - this.ch / 2) / (this.cam.z * this.K) + this.cam.y };
  }
  burst(x, y, color, n, speed = 160, size = 3, life = 0.5) {
    if (this.opts.reduceMotion) n = Math.min(n, 3);
    const max = this.opts.quality === "low" ? 120 : 360;
    for (let i = 0; i < n && this.parts.length < max; i++) {
      const a = Math.random() * TAU3, s = speed * (0.3 + Math.random() * 0.7);
      this.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: life * (0.6 + Math.random() * 0.6), max: life, color, size: size * (0.6 + Math.random() * 0.8), grow: 0 });
    }
  }
  puff(x, y, color, vx = 0, vy = 0) {
    if (this.parts.length > 300) return;
    this.parts.push({ x, y, vx: vx * 0.2 + (Math.random() - 0.5) * 30, vy: vy * 0.2 + (Math.random() - 0.5) * 30, life: 0.45, max: 0.45, color, size: 9, grow: 26 });
  }
  shake(a) {
    if (this.opts.shake && !this.opts.reduceMotion) this.shakeAmt = Math.max(this.shakeAmt, a);
  }
  onEvent(ev, w2) {
    const b = w2.ball, pl = (i) => w2.players[i];
    switch (ev.type) {
      case "kick":
        this.burst(b.x, b.y, "#fff7d6", 6 + Math.min(10, ev.a / 120), 220, 3);
        if (ev.a > 850) this.shake(3);
        break;
      case "pass":
        this.burst(b.x, b.y, "#bae6fd", 4, 140, 2.5);
        break;
      case "wall":
        if (ev.a > 200) this.burst(b.x, b.y, "#ffffff", 3, 90, 2, 0.35);
        break;
      case "post":
        this.burst(b.x, b.y, "#fde047", 10, 260, 3);
        this.shake(4);
        break;
      case "hit": {
        const a = pl(ev.b), c = pl(ev.c);
        if (a && c) {
          this.burst((a.x + c.x) / 2, (a.y + c.y) / 2, "#ffffff", 8, 200, 3);
          this.shake(Math.min(7, ev.a / 140));
        }
        break;
      }
      case "dash": {
        const p = pl(ev.a);
        if (p) {
          for (let i = 0; i < 4; i++) this.puff(p.x, p.y, rgba(p.look.design.b, 0.6), -p.dvx, -p.dvy);
        }
        break;
      }
      case "save": {
        const p = pl(ev.a);
        if (p) this.burst(p.x, p.y, "#a5f3fc", 10, 200, 3);
        break;
      }
      case "goal": {
        const sc = pl(ev.b), fx = sc?.look.fx ?? pl(0)?.look.fx;
        const team = ev.a;
        if (fx) this.goalFx = { fx, t0: this.time, team, name: sc?.name ?? "" };
        this.goT0 = this.time;
        this.shake(16);
        this.flash = 1;
        this.crowd = 1;
        break;
      }
      case "whistle":
        this.lastKickFlash = this.time;
        break;
    }
  }
  /** Dispara um efeito de gol manualmente (pré-visualização). */
  playGoal(fx, team, name = "") {
    this.goalFx = { fx, t0: this.time, team, name };
    this.goT0 = this.time;
    this.shake(10);
    this.crowd = 1;
  }
  get goalActive() {
    return !!this.goalFx && this.time - this.goalFx.t0 < FX_DURATION;
  }
  // ---------------------------------------------------------------- câmera
  updateCamera(w2, dt) {
    const { opts } = this;
    const fit = Math.min(this.cw / (W + 300), this.ch / ((H + 220) * this.K));
    let tz = fit * opts.zoom, tx = W / 2, ty = H / 2;
    if (opts.focus) {
      tx = opts.focus.x;
      ty = opts.focus.y;
      tz = fit * opts.focus.z;
    } else if (opts.camMode === "follow") {
      tz = fit * 1.5 * opts.zoom;
      const me = w2.players[this.localId], b = w2.ball;
      if (me) {
        const far = Math.hypot(b.x - me.x, b.y - me.y) > 650;
        const k = far ? 0.65 : 0.4;
        tx = me.x * (1 - k) + b.x * k + me.vx * 0.25;
        ty = me.y * (1 - k) + b.y * k + me.vy * 0.25;
      } else {
        tx = b.x;
        ty = b.y;
      }
    }
    const kz = 1 - Math.exp(-3 * dt), kp = 1 - Math.exp(-(opts.focus ? 6 : 4.5) * dt);
    this.cam.z += (tz - this.cam.z) * (this.cam.z === 1 ? 1 : kz);
    const hw = this.cw / (2 * this.cam.z), hh = this.ch / (2 * this.cam.z * this.K);
    const lim = (half, size) => Math.max(0, size / 2 - half);
    tx = Math.min(W / 2 + lim(hw, W + 340), Math.max(W / 2 - lim(hw, W + 340), tx));
    ty = Math.min(H / 2 + lim(hh, H + 260), Math.max(H / 2 - lim(hh, H + 260), ty));
    this.cam.x += (tx - this.cam.x) * kp;
    this.cam.y += (ty - this.cam.y) * kp;
  }
  // ---------------------------------------------------------------- quadro
  render(w2, dt) {
    if (!this.cw) this.resize();
    if (!this.cw) return;
    dt = Math.min(dt, 0.1);
    this.time += dt;
    this.ensureBg();
    const { ctx, opts } = this;
    for (const ev of w2.events) if (ev.n > this.lastEv) {
      this.lastEv = ev.n;
      this.onEvent(ev, w2);
    }
    this.updateCamera(w2, dt);
    this.shakeAmt *= Math.exp(-6 * dt);
    this.flash *= Math.exp(-4 * dt);
    this.crowd *= Math.exp(-0.8 * dt);
    const Z = this.cam.z, K = this.K, cw = this.cw, ch = this.ch;
    const sx = this.shakeAmt > 0.2 ? (Math.random() - 0.5) * this.shakeAmt : 0, sy = this.shakeAmt > 0.2 ? (Math.random() - 0.5) * this.shakeAmt : 0;
    const arena = this.arena;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = arena.sky[0];
    ctx.fillRect(0, 0, cw, ch);
    ctx.setTransform(this.dpr * Z, 0, 0, this.dpr * Z * K, this.dpr * (cw / 2 - this.cam.x * Z + sx), this.dpr * (ch / 2 - this.cam.y * Z * K + sy));
    ctx.drawImage(this.bg, -BG_M, -BG_M, W + 2 * BG_M, H + 2 * BG_M);
    if (opts.quality !== "low") {
      ctx.globalCompositeOperation = "lighter";
      for (const [cx, cy] of [[-60, -60], [W + 60, -60], [W + 60, H + 60], [-60, H + 60]]) {
        const g2 = ctx.createRadialGradient(cx, cy, 0, cx, cy, 700);
        g2.addColorStop(0, rgba(arena.glow, 0.2 + this.crowd * 0.15));
        g2.addColorStop(1, rgba(arena.glow, 0));
        ctx.fillStyle = g2;
        ctx.fillRect(cx - 700, cy - 700, 1400, 1400);
      }
      if (this.crowd > 0.05) {
        ctx.fillStyle = rgba(arena.glow, this.crowd * 0.18 * (0.6 + 0.4 * Math.sin(this.time * 18)));
        ctx.fillRect(-BG_M, -BG_M, W + 2 * BG_M, BG_M - 60);
        ctx.fillRect(-BG_M, H + 60, W + 2 * BG_M, BG_M - 60);
      }
      ctx.globalCompositeOperation = "source-over";
    }
    ctx.setTransform(this.dpr, 0, 0, this.dpr, sx * this.dpr, sy * this.dpr);
    if (opts.quality === "high" && !opts.reduceMotion) {
      ctx.fillStyle = "#fff";
      for (let i = 0; i < 9; i++) {
        const q = Math.floor(this.time * 5 + i * 1.7), r1 = Math.sin(q * 12.9898 + i) * 43758.5453, r2 = Math.sin(q * 78.233 + i * 3) * 12345.678;
        const fx = r1 - Math.floor(r1), fy = r2 - Math.floor(r2), top = fy < 0.5;
        const p = this.P(-250 + fx * (W + 500), top ? -BG_M + 40 + fy * 2 * 180 : H + 90 + (fy - 0.5) * 2 * 180);
        ctx.globalAlpha = Math.max(0, Math.sin((this.time * 5 + i * 1.7 - q) * Math.PI)) * 0.9;
        ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
      }
      ctx.globalAlpha = 1;
    }
    this.drawEntities(w2, dt);
    this.drawAmbient(arena);
    this.drawGoal(w2);
    this.drawOverlay(w2);
  }
  drawAmbient(a) {
    if (this.opts.quality === "low" || this.opts.reduceMotion) return;
    const { ctx, cw, ch, time } = this;
    const hash = (i, s) => {
      const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453;
      return x - Math.floor(x);
    };
    const n = this.opts.quality === "high" ? 46 : 22;
    ctx.save();
    if (a.decor === "snow" || a.decor === "petals") {
      for (let i = 0; i < n; i++) {
        const x = ((hash(i, 1) * cw + Math.sin(time * 0.8 + i) * 24 + time * 12) % cw + cw) % cw, y = (time * (28 + hash(i, 2) * 40) + hash(i, 3) * ch) % ch;
        ctx.fillStyle = a.decor === "snow" ? "rgba(255,255,255,0.85)" : "rgba(249,168,212,0.9)";
        ctx.beginPath();
        ctx.ellipse(x, y, a.decor === "snow" ? 2.4 : 4, a.decor === "snow" ? 2.4 : 2, time + i, 0, TAU3);
        ctx.fill();
      }
    } else if (a.decor === "lava") {
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < n; i++) {
        const x = hash(i, 1) * cw + Math.sin(time + i) * 14, y = ch - (time * (40 + hash(i, 2) * 60) + hash(i, 3) * ch) % ch;
        ctx.fillStyle = `rgba(251,146,60,${0.2 + 0.6 * hash(i, 4)})`;
        ctx.beginPath();
        ctx.arc(x, y, 1.5 + hash(i, 5) * 2, 0, TAU3);
        ctx.fill();
      }
    } else if (a.decor === "stars") {
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < n; i++) {
        ctx.fillStyle = `rgba(196,181,253,${0.15 + 0.5 * Math.abs(Math.sin(time * 1.5 + i))})`;
        ctx.fillRect(hash(i, 1) * cw, hash(i, 2) * ch, 2, 2);
      }
    } else if (a.decor === "grid") {
      ctx.globalCompositeOperation = "lighter";
      const y = time * 90 % (ch + 120) - 60;
      const g2 = ctx.createLinearGradient(0, y - 40, 0, y + 40);
      g2.addColorStop(0, "rgba(34,211,238,0)");
      g2.addColorStop(0.5, "rgba(34,211,238,0.10)");
      g2.addColorStop(1, "rgba(34,211,238,0)");
      ctx.fillStyle = g2;
      ctx.fillRect(0, y - 40, cw, 80);
    }
    ctx.restore();
  }
  celeTransform(p) {
    const out = { lift: 0, sc: 1, scY: 1, dx: 0, spin: 0 };
    if (p.celeT <= 0) return out;
    const q = 3.2 - p.celeT, Z = this.cam.z, kind = p.look.cele;
    const fade = Math.min(1, p.celeT / 0.5);
    switch (kind) {
      case "spin":
        out.spin = q * 26 * fade;
        out.lift = Math.abs(Math.sin(q * 5)) * 8 * Z;
        break;
      case "jump":
        out.lift = Math.abs(Math.sin(q * 6)) * 46 * Z * fade;
        break;
      case "shake":
        out.dx = Math.sin(q * 60) * 6 * fade;
        break;
      case "pulse":
        out.sc = 1 + 0.18 * Math.sin(q * 11) * fade;
        break;
      case "dance":
        out.dx = Math.sin(q * 6) * 16 * Z * fade;
        out.lift = Math.abs(Math.sin(q * 6)) * 14 * Z * fade;
        out.spin = Math.sin(q * 6) * 1.2;
        break;
      case "flip":
        out.scY = Math.cos(q * 9) * fade + (1 - fade);
        out.lift = Math.abs(Math.sin(q * 4.5)) * 36 * Z * fade;
        break;
      case "rocket":
        out.lift = (q < 1.3 ? q * q * 52 : Math.max(0, 88 - (q - 1.3) * (q - 1.3) * 120)) * Z;
        out.sc = 1 - Math.min(0.25, out.lift / (300 * Z));
        break;
      case "glitch": {
        const s = Math.floor(q * 14);
        out.dx = Math.sin(s * 12.9) * 10 * fade;
        out.lift = Math.abs(Math.sin(s * 7.3)) * 14 * Z;
        out.scY = s % 3 === 0 ? 0.6 : 1;
        break;
      }
      case "float":
        out.lift = (26 + Math.sin(q * 3) * 8) * Z * Math.min(1, q * 2) * fade;
        break;
      case "yoyo":
        out.lift = Math.abs(Math.sin(q * 4)) * 28 * Z * fade;
        out.scY = 1 + 0.3 * Math.sin(q * 8) * fade;
        break;
      default:
        out.lift = Math.abs(Math.sin(q * 6)) * 16 * Z * fade;
    }
    return out;
  }
  drawEntities(w2, dt) {
    const { ctx, opts } = this, Z = this.cam.z, K = this.K, t = this.time;
    const q = opts.quality;
    for (const p of w2.players) {
      let tr = this.trails.get(p.id);
      if (!tr) {
        tr = [];
        this.trails.set(p.id, tr);
      }
      const sp = Math.hypot(p.vx, p.vy);
      if (p.look.trail && sp > 40) tr.push({ x: p.x, y: p.y });
      else if (tr.length) tr.shift();
      while (tr.length > (q === "low" ? 14 : 28)) tr.shift();
      if (p.look.trail && tr.length > 1) drawTrail(ctx, p.look.trail.kind, p.look.trail.pal, tr.map((pt) => this.P(pt.x, pt.y)), p.r * Z, t);
    }
    const b = w2.ball;
    if (Math.hypot(b.vx, b.vy) > 500 && q !== "low") {
      this.ballHist.push({ x: b.x, y: b.y });
    } else if (this.ballHist.length) this.ballHist.shift();
    while (this.ballHist.length > 10) this.ballHist.shift();
    if (this.ballHist.length > 1) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      for (let i = 1; i < this.ballHist.length; i++) {
        const a = this.P(this.ballHist[i - 1].x, this.ballHist[i - 1].y), c = this.P(this.ballHist[i].x, this.ballHist[i].y), k = i / this.ballHist.length;
        ctx.strokeStyle = `rgba(255,255,255,${k * 0.5})`;
        ctx.lineWidth = b.r * Z * 1.4 * k;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(c.x, c.y);
        ctx.stroke();
      }
      ctx.restore();
    }
    const items = [];
    for (const p of w2.players) items.push({ y: p.y, draw: () => this.drawPlayer(p, w2) });
    items.push({ y: b.y, draw: () => this.drawBall(w2) });
    items.sort((a, c) => a.y - c.y);
    for (const p of w2.players) {
      const s = this.P(p.x, p.y), rx = p.r * Z;
      ctx.fillStyle = "rgba(0,0,0,0.32)";
      ctx.beginPath();
      ctx.ellipse(s.x + rx * 0.08, s.y + rx * 0.3, rx * 1.05, rx * 1.05 * K, 0, 0, TAU3);
      ctx.fill();
    }
    {
      const s = this.P(b.x, b.y), r2 = b.r * Z;
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.beginPath();
      ctx.ellipse(s.x + r2 * 0.2, s.y + r2 * 0.35, r2 * 0.95, r2 * 0.95 * K, 0, 0, TAU3);
      ctx.fill();
    }
    for (const it of items) it.draw();
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.parts.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.size += p.grow * dt;
      const s = this.P(p.x, p.y);
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y - 6, p.size * Z * 0.8, 0, TAU3);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const p of w2.players) this.drawLabel(p, w2);
  }
  drawPlayer(p, w2) {
    const { ctx, opts } = this, Z = this.cam.z, K = this.K, t = this.time;
    const s = this.P(p.x, p.y), rx = p.r * Z, ry = rx * K, th = Math.max(4, rx * 0.26);
    const d = p.look.design, ct = this.celeTransform(p);
    const lift = ct.lift + (p.hitT > 0 ? 0 : 0);
    const px = s.x + ct.dx, py = s.y - lift;
    const sp = Math.hypot(p.vx, p.vy);
    ctx.save();
    ctx.strokeStyle = TEAM_COL[p.team];
    ctx.lineWidth = opts.contrast ? 5 : 3.2;
    ctx.globalAlpha = 0.9;
    if (opts.colorblind && p.team === 1) ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + th * 0.9, rx * 1.1, ry * 1.1, 0, 0, TAU3);
    ctx.stroke();
    ctx.restore();
    if (p.dashT > 0 && !opts.reduceMotion) {
      const vl = Math.hypot(p.dvx, p.dvy) || 1;
      for (let i = 3; i >= 1; i--) {
        ctx.globalAlpha = 0.14 * (4 - i);
        ctx.fillStyle = d.b;
        ctx.beginPath();
        ctx.ellipse(px - p.dvx / vl * i * rx * 0.55, py - p.dvy / vl * i * ry * 0.55 + th * 0.4, rx, ry, 0, 0, TAU3);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    const sg = ctx.createLinearGradient(px - rx, 0, px + rx, 0);
    sg.addColorStop(0, shade(d.a, -0.65));
    sg.addColorStop(0.35, shade(d.a, -0.35));
    sg.addColorStop(1, shade(d.a, -0.7));
    ctx.fillStyle = sg;
    ctx.fillRect(px - rx, py, rx * 2, th);
    ctx.beginPath();
    ctx.ellipse(px, py + th, rx, ry, 0, 0, Math.PI);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(px, py + th, rx, ry, 0, Math.PI, TAU3);
    ctx.fillStyle = shade(d.b, -0.6);
    ctx.fill();
    if (opts.quality !== "low" && d.fx !== "none") {
      ctx.save();
      ctx.translate(px, py);
      ctx.scale(1, K);
      drawDiscFx(ctx, d.fx, d, rx, t + p.id * 3.1, sp);
      ctx.restore();
    }
    const pulse = d.pulse ? 1 + Math.sin(t * 5) * 0.05 : 1;
    ctx.save();
    ctx.translate(px, py);
    ctx.scale(ct.sc * pulse, K * ct.sc * pulse * ct.scY);
    drawDiscFace(ctx, d, rx, t, p.spin + ct.spin);
    if (opts.contrast) {
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, TAU3);
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#fff";
      ctx.stroke();
    }
    ctx.restore();
    ctx.save();
    ctx.translate(px, py);
    ctx.scale(1, K);
    ctx.rotate(p.ang);
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.beginPath();
    ctx.moveTo(rx * 1.08, 0);
    ctx.lineTo(rx * 0.82, -rx * 0.13);
    ctx.lineTo(rx * 0.82, rx * 0.13);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    if (p.look.acc) {
      ctx.save();
      ctx.translate(px, py);
      ctx.scale(1, K);
      if (!FLOATING.includes(p.look.acc.kind)) ctx.rotate(p.ang);
      drawAcc(ctx, p.look.acc.kind, p.look.acc.color, rx, K, t);
      ctx.restore();
    }
    if (p.holding) {
      const ch = Math.min(1, p.holdT / 0.7);
      ctx.save();
      ctx.lineWidth = 4.5;
      ctx.lineCap = "round";
      ctx.strokeStyle = ch > 0.85 ? "#ef4444" : ch > 0.5 ? "#facc15" : "#a3e635";
      ctx.beginPath();
      ctx.ellipse(s.x, s.y + th * 0.9, rx * 1.28, ry * 1.28, 0, -Math.PI / 2, -Math.PI / 2 + TAU3 * ch);
      ctx.stroke();
      ctx.setLineDash([5, 7]);
      ctx.strokeStyle = "rgba(255,255,255,0.7)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x + Math.cos(p.ang) * (110 + 130 * ch) * Z, s.y + Math.sin(p.ang) * (110 + 130 * ch) * Z * K);
      ctx.stroke();
      ctx.restore();
    }
  }
  drawLabel(p, w2) {
    const { ctx, opts } = this, Z = this.cam.z, K = this.K, t = this.time;
    const local = p.id === this.localId;
    const s = this.P(p.x, p.y), rx = p.r * Z;
    const ct = this.celeTransform(p);
    const top = s.y - ct.lift - rx * K - (p.look.acc && ["tophat", "partyhat", "antenna", "halo"].includes(p.look.acc.kind) ? rx * 0.9 : 0);
    if (opts.names || local) {
      ctx.font = `700 ${Math.max(10, Math.min(14, rx * 0.42))}px system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = "rgba(0,0,0,0.75)";
      ctx.strokeText(p.name, s.x, top - 8);
      ctx.fillStyle = local ? "#fde047" : TEAM_COL[p.team];
      ctx.fillText(p.name, s.x, top - 8);
      if (opts.colorblind) {
        ctx.fillStyle = "#fff";
        ctx.fillText(p.team === 0 ? "\u25CF" : "\u25A0", s.x - ctx.measureText(p.name).width / 2 - 9, top - 8);
      }
    }
    if (local) {
      const bob = Math.sin(t * 6) * 3;
      ctx.fillStyle = "#fde047";
      ctx.beginPath();
      ctx.moveTo(s.x, top - 22 + bob + 8);
      ctx.lineTo(s.x - 6, top - 22 + bob);
      ctx.lineTo(s.x + 6, top - 22 + bob);
      ctx.closePath();
      ctx.fill();
    }
    if (p.emoteT > 0) {
      const em = p.look.emotes[p.emoteSlot];
      if (em) {
        const age = 2 - p.emoteT, a = Math.min(1, p.emoteT / 0.4);
        let sc = back(age / 0.35), rot = 0, ox = 0, oy = 0, sx = 1;
        if (em.anim === "shake") rot = Math.sin(age * 40) * 0.18;
        else if (em.anim === "bounce") oy = -Math.abs(Math.sin(age * 8)) * 12;
        else if (em.anim === "spin") sx = Math.cos(age * 8);
        const bx = s.x + ox, by = top - 56 + oy, sz = Math.max(24, rx * 0.95);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.translate(bx, by);
        ctx.rotate(rot);
        ctx.scale(sc * (sx || 0.05), sc);
        ctx.fillStyle = "rgba(255,255,255,0.96)";
        ctx.strokeStyle = "rgba(15,23,42,0.9)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(-sz * 0.8, -sz * 0.7, sz * 1.6, sz * 1.4, sz * 0.4);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-6, sz * 0.68);
        ctx.lineTo(0, sz * 0.98);
        ctx.lineTo(6, sz * 0.68);
        ctx.fill();
        ctx.fillStyle = "#0f172a";
        ctx.font = `800 ${sz * (em.glyph.length > 2 ? 0.8 : 0.95)}px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(em.glyph, 0, 2);
        ctx.restore();
      }
    }
    void w2;
  }
  drawBall(w2) {
    const { ctx } = this, Z = this.cam.z, b = w2.ball;
    const s = this.P(b.x, b.y), r2 = b.r * Z, cy = s.y - r2 * 0.85;
    const g2 = ctx.createRadialGradient(s.x - r2 * 0.35, cy - r2 * 0.4, r2 * 0.1, s.x, cy, r2);
    g2.addColorStop(0, "#ffffff");
    g2.addColorStop(0.7, "#e5e7eb");
    g2.addColorStop(1, "#94a3b8");
    ctx.beginPath();
    ctx.arc(s.x, cy, r2, 0, TAU3);
    ctx.fillStyle = g2;
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.arc(s.x, cy, r2, 0, TAU3);
    ctx.clip();
    ctx.fillStyle = "#1e293b";
    for (let k = 0; k < 6; k++) {
      const lon = b.rot + k * TAU3 / 6, lat = k % 2 ? 0.55 : -0.35, c = Math.cos(lon);
      if (c < 0.05) continue;
      const x = s.x + Math.sin(lon) * Math.cos(lat) * r2 * 0.95, y = cy + Math.sin(lat) * r2 * 0.95, sz = r2 * 0.36 * c;
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = i * TAU3 / 5 - Math.PI / 2 + b.rot * 0.5;
        i ? ctx.lineTo(x + Math.cos(a) * sz, y + Math.sin(a) * sz * 0.9) : ctx.moveTo(x + Math.cos(a) * sz, y + Math.sin(a) * sz * 0.9);
      }
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    ctx.beginPath();
    ctx.arc(s.x, cy, r2, 0, TAU3);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "rgba(15,23,42,0.6)";
    ctx.stroke();
  }
  drawGoal(w2) {
    const gf = this.goalFx;
    if (!gf) return;
    const age = this.time - gf.t0;
    if (age > FX_DURATION + 0.4) {
      this.goalFx = null;
      return;
    }
    const { ctx, cw, ch } = this;
    const S = Math.max(0.55, Math.min(cw / 1e3, ch / 640));
    const gp = this.P(gf.team === 0 ? W : 0, H / 2);
    if (age < FX_DURATION) drawGoalFx(ctx, gf.fx.kind, gf.fx.pal, age / FX_DURATION, gp.x, gp.y, S, gf.team === 0 ? -1 : 1, cw, ch);
    const a = age, sc = back(a / 0.45) * (a > 2.6 ? 1 + (a - 2.6) * 0.3 : 1), al = a > 2.6 ? Math.max(0, 1 - (a - 2.6) / 0.8) : 1;
    ctx.save();
    ctx.globalAlpha = al;
    ctx.translate(cw / 2, ch * 0.3);
    ctx.scale(sc, sc);
    const fs2 = Math.max(48, Math.min(cw, ch * 1.7) * 0.13);
    ctx.font = `900 ${fs2}px "Arial Black", system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.lineWidth = fs2 * 0.16;
    ctx.strokeStyle = "rgba(2,6,23,0.9)";
    ctx.strokeText("GOL!", 0, 0);
    const gr = ctx.createLinearGradient(0, -fs2 / 2, 0, fs2 / 2);
    gr.addColorStop(0, "#ffffff");
    gr.addColorStop(1, TEAM_COL[gf.team]);
    ctx.fillStyle = gr;
    ctx.shadowColor = TEAM_COL[gf.team];
    ctx.shadowBlur = 30;
    ctx.fillText("GOL!", 0, 0);
    ctx.shadowBlur = 0;
    ctx.font = `800 ${fs2 * 0.26}px system-ui, sans-serif`;
    ctx.fillStyle = "#fff";
    ctx.lineWidth = 4;
    ctx.strokeStyle = "rgba(2,6,23,.8)";
    if (gf.name) {
      ctx.strokeText(gf.name, 0, fs2 * 0.62);
      ctx.fillText(gf.name, 0, fs2 * 0.62);
    }
    ctx.font = `700 ${fs2 * 0.17}px system-ui, sans-serif`;
    ctx.fillStyle = "#fde68a";
    ctx.fillText(gf.fx.name, 0, fs2 * 0.9);
    ctx.restore();
    void w2;
  }
  drawOverlay(w2) {
    const { ctx, cw, ch } = this;
    if (this.opts.quality !== "low") {
      const g2 = ctx.createRadialGradient(cw / 2, ch / 2, Math.min(cw, ch) * 0.45, cw / 2, ch / 2, Math.max(cw, ch) * 0.75);
      g2.addColorStop(0, "rgba(0,0,0,0)");
      g2.addColorStop(1, "rgba(0,0,0,0.5)");
      ctx.fillStyle = g2;
      ctx.fillRect(0, 0, cw, ch);
    }
    if (this.flash > 0.02) {
      ctx.fillStyle = `rgba(255,255,255,${this.flash * 0.35})`;
      ctx.fillRect(0, 0, cw, ch);
    }
    const fs2 = Math.min(cw, ch * 1.6) * 0.22;
    if (w2.phase === "countdown" && w2.phaseT <= 3 && w2.score[0] + w2.score[1] >= 0) {
      const n = Math.ceil(w2.phaseT), frac = 1 - (w2.phaseT - Math.floor(w2.phaseT));
      if (n >= 1 && n <= 3) {
        ctx.save();
        ctx.translate(cw / 2, ch * 0.42);
        const sc = 1.4 - frac * 0.5;
        ctx.scale(sc, sc);
        ctx.globalAlpha = 1 - frac * 0.6;
        ctx.font = `900 ${fs2}px "Arial Black", system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.lineWidth = fs2 * 0.1;
        ctx.strokeStyle = "rgba(2,6,23,.85)";
        ctx.strokeText(String(n), 0, 0);
        ctx.fillStyle = "#fff";
        ctx.fillText(String(n), 0, 0);
        ctx.restore();
      }
    }
    const goAge = this.time - this.lastKickFlash;
    if (w2.phase === "play" && goAge < 0.9) {
      ctx.save();
      ctx.translate(cw / 2, ch * 0.42);
      ctx.globalAlpha = 1 - goAge / 0.9;
      const sc = 1 + goAge * 0.5;
      ctx.scale(sc, sc);
      ctx.font = `900 ${fs2 * 0.7}px "Arial Black", system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineWidth = fs2 * 0.08;
      ctx.strokeStyle = "rgba(2,6,23,.85)";
      ctx.strokeText(w2.overtime ? "GOL DE OURO!" : "J\xC1!", 0, 0);
      ctx.fillStyle = "#a3e635";
      ctx.fillText(w2.overtime ? "GOL DE OURO!" : "J\xC1!", 0, 0);
      ctx.restore();
    }
  }
};

// src/game/catalog.ts
var iid = (cat, name) => `${cat}:${slug(name)}`;
var BASE = {
  disc: { common: ["coins", 400], rare: ["coins", 1400], epic: ["coins", 4200], legendary: ["gems", 160], mythic: ["gems", 480] },
  goalfx: { common: ["coins", 300], rare: ["coins", 1e3], epic: ["coins", 3200], legendary: ["gems", 130], mythic: ["gems", 400] },
  trail: { common: ["coins", 250], rare: ["coins", 800], epic: ["coins", 2600], legendary: ["gems", 110], mythic: ["gems", 320] },
  emote: { common: ["coins", 150], rare: ["coins", 500], epic: ["coins", 1600], legendary: ["gems", 80], mythic: ["gems", 200] },
  accessory: { common: ["coins", 300], rare: ["coins", 900], epic: ["coins", 2800], legendary: ["gems", 120], mythic: ["gems", 360] },
  celebration: { common: ["coins", 500], rare: ["coins", 700], epic: ["coins", 2200], legendary: ["gems", 100], mythic: ["gems", 300] },
  special: { common: ["coins", 400], rare: ["coins", 1200], epic: ["gems", 60], legendary: ["gems", 140], mythic: ["gems", 320] }
};
function priceFor(cat, rarity, name) {
  const b = BASE[cat][rarity];
  if (!b) return { cur: "coins", price: 0 };
  const j = 0.9 + hashStr(name) % 5 * 0.05;
  const step = b[0] === "gems" ? 5 : 10;
  return { cur: b[0], price: Math.max(step, Math.round(b[1] * j / step) * step) };
}
var ITEMS_ARR = [];
var LIMITED_NAMES = /* @__PURE__ */ new Set([
  "Sakura Noturna",
  "Coroa de Ouro",
  "Cristal \xC1rtico",
  "Caveira Neon",
  "Rainha das Neves",
  "Samurai Carmesim",
  "Era Glacial",
  "Jardim Encantado",
  "Cerejeira",
  "Cofre do Drag\xE3o",
  "F\xEAnix Renascida",
  "Portal C\xF3smico"
]);
function add(cat, name, rarity, desc, extra, src = "shop") {
  const starter = src === "starter";
  const pr = starter || rarity === "exclusive" ? { cur: "coins", price: 0 } : priceFor(cat, rarity, name);
  ITEMS_ARR.push({
    id: iid(cat, name),
    cat,
    name,
    desc,
    rarity,
    ...pr,
    src,
    limited: LIMITED_NAMES.has(name) || void 0,
    ...extra
  });
}
var PAT_LABEL = {
  plain: "liso",
  ring: "an\xE9is conc\xEAntricos",
  stripes: "listras radiais",
  star: "estrela de cinco pontas",
  hex: "favo hexagonal",
  spiral: "espiral hipn\xF3tica",
  flame: "labaredas",
  bolt: "raios",
  checker: "xadrez polar",
  gear: "engrenagens",
  petal: "p\xE9talas",
  eye: "olho vigilante",
  skull: "caveira",
  yin: "redemoinho yin-yang",
  wave: "ondas",
  target: "alvo",
  crown: "coroa",
  cross: "cruz",
  dots: "pontos",
  diamond: "diamantes",
  heart: "cora\xE7\xE3o",
  moon: "lua crescente",
  snow: "cristal de gelo"
};
var MAT_LABEL = { matte: "acabamento fosco", metal: "metal polido", glass: "vidro transl\xFAcido", neon: "brilho neon", holo: "hologr\xE1fico" };
var DISCS = [
  ["Cl\xE1ssico Azul", "common", "ring", "#2563eb", "#93c5fd", "#ffffff", "none", "matte", "starter"],
  ["Cl\xE1ssico Vermelho", "common", "ring", "#dc2626", "#fca5a5", "#ffffff", "none", "matte", "starter"],
  ["Verde Gramado", "common", "stripes", "#16a34a", "#bbf7d0", "#ffffff"],
  ["Laranja C\xEDtrico", "common", "dots", "#f97316", "#fed7aa", "#ffffff"],
  ["Violeta Suave", "common", "target", "#7c3aed", "#ddd6fe", "#ffffff"],
  ["Amarelo Sol", "common", "cross", "#eab308", "#fef08a", "#422006"],
  ["Rosa Chiclete", "common", "dots", "#ec4899", "#fbcfe8", "#ffffff"],
  ["Grafite", "common", "checker", "#374151", "#9ca3af", "#f3f4f6"],
  ["Turquesa", "common", "wave", "#0d9488", "#99f6e4", "#ffffff"],
  ["Vinho", "common", "diamond", "#7f1d1d", "#fca5a5", "#fde68a"],
  ["Marinho", "common", "star", "#1e3a8a", "#60a5fa", "#ffffff"],
  ["Menta", "common", "hex", "#10b981", "#a7f3d0", "#064e3b"],
  ["Areia", "common", "spiral", "#d6a75b", "#fde7b0", "#78350f"],
  ["Prata Fosco", "common", "gear", "#9ca3af", "#e5e7eb", "#374151", "none", "metal"],
  ["Neon Ciano", "rare", "ring", "#06b6d4", "#67e8f9", "#ffffff", "sparks", "neon"],
  ["Neon Magenta", "rare", "star", "#d946ef", "#f5d0fe", "#ffffff", "sparks", "neon"],
  ["Chama Azul", "rare", "flame", "#1d4ed8", "#38bdf8", "#e0f2fe", "flames"],
  ["Trov\xE3o", "rare", "bolt", "#facc15", "#1e293b", "#ffffff", "electric"],
  ["Engrenagem Cobre", "rare", "gear", "#b45309", "#fbbf24", "#451a03", "none", "metal"],
  ["P\xE9tala Rosa", "rare", "petal", "#f472b6", "#fce7f3", "#be185d", "petals"],
  ["Olho de Gato", "rare", "eye", "#84cc16", "#1a2e05", "#ecfccb"],
  ["Onda Marinha", "rare", "wave", "#0284c7", "#7dd3fc", "#ffffff", "bubbles"],
  ["Xadrez \xD4nix", "rare", "checker", "#0f172a", "#e2e8f0", "#64748b", "none", "metal"],
  ["Colmeia", "rare", "hex", "#f59e0b", "#451a03", "#fef3c7"],
  ["V\xF3rtice Roxo", "rare", "spiral", "#6d28d9", "#c4b5fd", "#ffffff", "orbit"],
  ["Cora\xE7\xE3o Pulsante", "rare", "heart", "#e11d48", "#fecdd3", "#ffffff", "none", "matte"],
  ["Lua Crescente", "rare", "moon", "#1e1b4b", "#fde047", "#c7d2fe", "stars"],
  ["Gelo Fino", "rare", "snow", "#67e8f9", "#ecfeff", "#0e7490", "snow", "glass"],
  ["Alvo Preciso", "rare", "target", "#b91c1c", "#ffffff", "#1f2937"],
  ["Cruz Templ\xE1ria", "rare", "cross", "#e5e7eb", "#b91c1c", "#7f1d1d", "none", "metal"],
  ["Drag\xE3o Esmeralda", "epic", "flame", "#059669", "#6ee7b7", "#022c22", "flames", "metal"],
  ["Plasma El\xE9trico", "epic", "bolt", "#3b82f6", "#a5f3fc", "#ffffff", "electric", "neon"],
  ["Yin-Yang C\xF3smico", "epic", "yin", "#0f172a", "#f8fafc", "#a78bfa", "orbit"],
  ["Rubi Real", "epic", "diamond", "#be123c", "#fda4af", "#fff1f2", "stars", "glass"],
  ["Sakura Noturna", "epic", "petal", "#831843", "#f9a8d4", "#fdf2f8", "petals"],
  ["Caveira Neon", "epic", "skull", "#a3e635", "#1a2e05", "#ecfccb", "sparks", "neon"],
  ["Coroa de Ouro", "epic", "crown", "#ca8a04", "#fde047", "#713f12", "stars", "metal"],
  ["Tempestade Solar", "epic", "spiral", "#f97316", "#fde047", "#7c2d12", "flames", "neon"],
  ["Cristal \xC1rtico", "epic", "snow", "#38bdf8", "#e0f2fe", "#0c4a6e", "snow", "glass"],
  ["Matrix Pixel", "epic", "checker", "#22c55e", "#052e16", "#bbf7d0", "pixels", "neon"],
  ["Olho do Vazio", "epic", "eye", "#7c3aed", "#000000", "#e9d5ff", "orbit", "neon"],
  ["Engrenagem Steampunk", "epic", "gear", "#92400e", "#fcd34d", "#1c1917", "sparks", "metal"],
  ["Onda Profunda", "epic", "wave", "#1d4ed8", "#67e8f9", "#eff6ff", "bubbles", "glass"],
  ["Alvo Carmesim", "epic", "target", "#ef4444", "#fecaca", "#450a0a", "sparks", "neon"],
  ["F\xEAnix Dourada", "legendary", "flame", "#f59e0b", "#dc2626", "#fef08a", "flames", "holo"],
  ["Gal\xE1xia Viva", "legendary", "spiral", "#312e81", "#a78bfa", "#f0abfc", "stars", "holo"],
  ["Imperador Sombrio", "legendary", "crown", "#111827", "#a855f7", "#fde047", "orbit", "metal"],
  ["Trov\xE3o de Zeus", "legendary", "bolt", "#fde047", "#1d4ed8", "#ffffff", "electric", "holo"],
  ["Drag\xE3o de Jade", "legendary", "flame", "#047857", "#34d399", "#fef9c3", "flames", "metal"],
  ["Rainha das Neves", "legendary", "snow", "#bae6fd", "#818cf8", "#ffffff", "snow", "holo"],
  ["Samurai Carmesim", "legendary", "eye", "#7f1d1d", "#fca5a5", "#fbbf24", "petals", "metal"],
  ["Cyber Reaper", "legendary", "skull", "#06b6d4", "#0f172a", "#f0abfc", "pixels", "neon"],
  ["Sol Eterno", "legendary", "star", "#fbbf24", "#ea580c", "#ffffff", "sparks", "holo"],
  ["L\xF3tus Celestial", "legendary", "petal", "#a78bfa", "#f0abfc", "#fef9c3", "orbit", "holo"],
  ["Singularidade", "mythic", "spiral", "#050510", "#a78bfa", "#38bdf8", "orbit", "holo"],
  ["Aurora Divina", "mythic", "wave", "#34d399", "#818cf8", "#f472b6", "stars", "holo"],
  ["Tit\xE3 Prism\xE1tico", "mythic", "diamond", "#f0abfc", "#67e8f9", "#fde047", "sparks", "holo"],
  ["Ragnarok", "mythic", "bolt", "#ef4444", "#fde047", "#1e293b", "flames", "holo"],
  ["Cora\xE7\xE3o do Cosmos", "mythic", "heart", "#ec4899", "#6366f1", "#ffffff", "stars", "holo"],
  ["Imortal", "mythic", "skull", "#e5e7eb", "#7c3aed", "#22d3ee", "orbit", "holo"],
  ["Disco Fundador", "exclusive", "crown", "#facc15", "#ffffff", "#92400e", "stars", "holo", "ach"],
  ["Campe\xE3o da Temporada", "exclusive", "star", "#22d3ee", "#a78bfa", "#ffffff", "orbit", "holo", "pass"],
  ["Eclipse Real", "exclusive", "moon", "#0b0b1f", "#facc15", "#fb7185", "flames", "holo", "event"],
  ["Trof\xE9u Lend\xE1rio", "exclusive", "cross", "#fde047", "#f59e0b", "#7c2d12", "sparks", "holo", "ach"]
];
var RDESC = {
  common: "Um visual limpo para entrar em campo.",
  rare: "Design marcante com detalhes especiais.",
  epic: "Efeitos visuais impressionantes que chamam aten\xE7\xE3o.",
  legendary: "Acabamento premiado e aura inconfund\xEDvel.",
  mythic: "Um artefato raro que poucos jogadores possuem.",
  exclusive: "Item exclusivo \u2014 n\xE3o pode ser comprado."
};
for (const [name, r2, p, a, b, c, fx = "none", mat = "matte", src] of DISCS) {
  add("disc", name, r2, `${RDESC[r2]} Padr\xE3o de ${PAT_LABEL[p]} com ${MAT_LABEL[mat]}.`, {
    disc: { p, a, b, c, fx, mat, pulse: p === "heart" }
  }, src ?? "shop");
}
var FX_DESC = {
  confetti: "Uma explos\xE3o de confetes coloridos cobre o est\xE1dio.",
  fireworks: "Fogos de artif\xEDcio estouram sobre a arena.",
  shockwave: "Ondas de choque expansivas varrem o gramado.",
  lightning: "Raios caem do c\xE9u direto na meta.",
  fire: "Colunas de fogo irrompem do gol.",
  beam: "Um feixe de energia atravessa o campo.",
  stars: "Estrelas despencam em chuva brilhante.",
  hearts: "Cora\xE7\xF5es flutuam por toda a arquibancada.",
  snow: "Uma nevasca congelante cai sobre o est\xE1dio.",
  petals: "P\xE9talas dan\xE7am ao vento da comemora\xE7\xE3o.",
  pixels: "Pixels retr\xF4 se desmancham em glitch.",
  blackhole: "Um buraco negro engole a luz do gol.",
  meteors: "Meteoros incandescentes cruzam o c\xE9u.",
  galaxy: "Uma gal\xE1xia inteira se forma sobre a rede.",
  bubbles: "Bolhas brilhantes sobem da rede.",
  coins: "Uma chuva de moedas de ouro cai no campo.",
  runes: "Runas m\xEDsticas giram em um selo arcano.",
  sonic: "An\xE9is s\xF4nicos distorcem o ar.",
  aurora: "Cortinas de aurora iluminam a arena.",
  vortex: "Um v\xF3rtice de energia suga o est\xE1dio."
};
var FXS = [
  ["Festa de Confete", "common", "confetti", ["#f43f5e", "#38bdf8", "#facc15"], "starter"],
  ["Chuva Dourada", "rare", "confetti", ["#fbbf24", "#f59e0b", "#fef3c7"]],
  ["Carnaval Neon", "epic", "confetti", ["#22d3ee", "#e879f9", "#a3e635"]],
  ["Fogos de Artif\xEDcio", "common", "fireworks", ["#f43f5e", "#facc15", "#38bdf8"]],
  ["Grande Finale", "rare", "fireworks", ["#34d399", "#60a5fa", "#fbbf24"]],
  ["R\xE9veillon Estelar", "epic", "fireworks", ["#f0abfc", "#fde047", "#67e8f9"]],
  ["Supernova Fest", "legendary", "fireworks", ["#ffffff", "#fb923c", "#a78bfa"]],
  ["Onda de Choque", "common", "shockwave", ["#38bdf8", "#e0f2fe", "#0369a1"]],
  ["Pulso S\xEDsmico", "rare", "shockwave", ["#f59e0b", "#fde68a", "#78350f"]],
  ["Big Bang", "epic", "shockwave", ["#f472b6", "#ffffff", "#7c3aed"]],
  ["Raio Azul", "rare", "lightning", ["#60a5fa", "#ffffff", "#1d4ed8"]],
  ["Tempestade Roxa", "epic", "lightning", ["#c084fc", "#f5d0fe", "#6b21a8"]],
  ["F\xFAria de Zeus", "legendary", "lightning", ["#fde047", "#ffffff", "#f59e0b"]],
  ["Chamas do Gol", "common", "fire", ["#f97316", "#fde047", "#b91c1c"]],
  ["Explos\xE3o Vulc\xE2nica", "rare", "fire", ["#ef4444", "#fb923c", "#450a0a"]],
  ["Inferno Carmesim", "epic", "fire", ["#be123c", "#fb7185", "#1f0000"]],
  ["F\xEAnix Renascida", "legendary", "fire", ["#fbbf24", "#ef4444", "#fff7ed"]],
  ["Feixe de Energia", "rare", "beam", ["#22d3ee", "#ecfeff", "#0e7490"]],
  ["Canh\xE3o Orbital", "epic", "beam", ["#a3e635", "#f7fee7", "#365314"]],
  ["Laser Arco-\xCDris", "legendary", "beam", ["#f43f5e", "#facc15", "#38bdf8"]],
  ["Chuva de Estrelas", "common", "stars", ["#fde047", "#fef9c3", "#f59e0b"]],
  ["Constela\xE7\xE3o", "rare", "stars", ["#93c5fd", "#ffffff", "#6366f1"]],
  ["Estrela Cadente", "epic", "stars", ["#f0abfc", "#fde047", "#22d3ee"]],
  ["Cora\xE7\xF5es", "common", "hearts", ["#fb7185", "#fecdd3", "#e11d48"]],
  ["Amor Eterno", "rare", "hearts", ["#f472b6", "#fbcfe8", "#a21caf"]],
  ["Nevasca", "rare", "snow", ["#e0f2fe", "#7dd3fc", "#ffffff"]],
  ["Cristais de Gelo", "epic", "snow", ["#67e8f9", "#ecfeff", "#0e7490"]],
  ["Era Glacial", "legendary", "snow", ["#bfdbfe", "#ffffff", "#6366f1"]],
  ["P\xE9talas de Sakura", "rare", "petals", ["#f9a8d4", "#fce7f3", "#ec4899"]],
  ["Jardim Encantado", "epic", "petals", ["#a7f3d0", "#fef08a", "#f0abfc"]],
  ["Pixel Party", "common", "pixels", ["#22c55e", "#facc15", "#38bdf8"]],
  ["Glitch Arcade", "rare", "pixels", ["#f43f5e", "#22d3ee", "#ffffff"]],
  ["Matrix", "epic", "pixels", ["#22c55e", "#bbf7d0", "#052e16"]],
  ["Buraco Negro", "legendary", "blackhole", ["#a78bfa", "#ffffff", "#0b0b1a"]],
  ["Singularidade Zero", "mythic", "blackhole", ["#f43f5e", "#fbbf24", "#000000"]],
  ["Chuva de Meteoros", "epic", "meteors", ["#fb923c", "#fde68a", "#7c2d12"]],
  ["Impacto Final", "legendary", "meteors", ["#ef4444", "#fde047", "#1c1917"]],
  ["Apocalipse", "mythic", "meteors", ["#dc2626", "#fb923c", "#fef3c7"]],
  ["Gal\xE1xia Espiral", "epic", "galaxy", ["#818cf8", "#f0abfc", "#38bdf8"]],
  ["Nebulosa Real", "legendary", "galaxy", ["#c084fc", "#fb7185", "#fde047"]],
  ["Universo em Expans\xE3o", "mythic", "galaxy", ["#22d3ee", "#f472b6", "#fef08a"]],
  ["Bolhas de Sab\xE3o", "common", "bubbles", ["#7dd3fc", "#f0abfc", "#ffffff"]],
  ["Oceano Profundo", "rare", "bubbles", ["#0ea5e9", "#67e8f9", "#1e3a8a"]],
  ["Chuva de Moedas", "rare", "coins", ["#fbbf24", "#fde68a", "#b45309"]],
  ["Cofre do Drag\xE3o", "epic", "coins", ["#f59e0b", "#ef4444", "#fef08a"]],
  ["Runas Antigas", "epic", "runes", ["#34d399", "#a7f3d0", "#064e3b"]],
  ["Selo Arcano", "legendary", "runes", ["#a78bfa", "#fde047", "#312e81"]],
  ["Estrondo S\xF4nico", "rare", "sonic", ["#e5e7eb", "#38bdf8", "#1e293b"]],
  ["An\xE9is de Plasma", "epic", "sonic", ["#f472b6", "#22d3ee", "#a3e635"]],
  ["Distor\xE7\xE3o Temporal", "legendary", "sonic", ["#818cf8", "#fde047", "#0f172a"]],
  ["Aurora Boreal", "epic", "aurora", ["#34d399", "#60a5fa", "#c084fc"]],
  ["V\xE9u Celestial", "legendary", "aurora", ["#f0abfc", "#67e8f9", "#fef08a"]],
  ["Tornado de Neon", "rare", "vortex", ["#22d3ee", "#e879f9", "#ffffff"]],
  ["V\xF3rtice Dimensional", "epic", "vortex", ["#a78bfa", "#38bdf8", "#f43f5e"]],
  ["Portal C\xF3smico", "mythic", "vortex", ["#f59e0b", "#7c3aed", "#ffffff"]],
  ["Coroa\xE7\xE3o", "exclusive", "fireworks", ["#facc15", "#ffffff", "#22d3ee"], "pass"],
  ["Gl\xF3ria Eterna", "exclusive", "galaxy", ["#fde047", "#fb7185", "#ffffff"], "ach"]
];
for (const [name, r2, kind, pal, src] of FXS) add("goalfx", name, r2, `${FX_DESC[kind]}`, { fx: { kind, pal } }, src ?? "shop");
var TRAIL_DESC = {
  line: "Uma fita de luz acompanha cada movimento.",
  dots: "Pontos luminosos marcam o seu caminho.",
  sparks: "Fa\xEDscas voam enquanto voc\xEA acelera.",
  flame: "Seu rastro pega fogo!",
  rainbow: "Cores do arco-\xEDris no seu caminho.",
  smoke: "Fuma\xE7a densa fica para tr\xE1s.",
  stars: "Poeira de estrelas desenha sua trajet\xF3ria.",
  bubbles: "Bolhas sobem do seu rastro.",
  electric: "Descargas el\xE9tricas estalam atr\xE1s de voc\xEA.",
  petals: "P\xE9talas flutuam na sua passagem.",
  pixel: "Blocos de pixel retr\xF4 formam o rastro.",
  ghost: "Ecos fantasmag\xF3ricos seguem o disco."
};
var TRAILS = [
  ["Fita Azul", "common", "line", ["#38bdf8", "#1d4ed8"]],
  ["Fita Vermelha", "common", "line", ["#f87171", "#991b1b"]],
  ["Fita Neon", "rare", "line", ["#22d3ee", "#e879f9"]],
  ["Pontilhado", "common", "dots", ["#fde047", "#f59e0b"]],
  ["Contas de Luz", "rare", "dots", ["#a78bfa", "#22d3ee"]],
  ["Fa\xEDscas", "rare", "sparks", ["#fde047", "#f97316"]],
  ["Chuva de Fagulhas", "epic", "sparks", ["#fb923c", "#ef4444"]],
  ["Rastro de Fogo", "rare", "flame", ["#f97316", "#fde047"]],
  ["Cometa Flamejante", "epic", "flame", ["#ef4444", "#fbbf24"]],
  ["Drag\xE3o de Fogo", "legendary", "flame", ["#7c3aed", "#f43f5e"]],
  ["Arco-\xCDris", "epic", "rainbow", ["#f43f5e", "#38bdf8"]],
  ["Prisma", "legendary", "rainbow", ["#fde047", "#a78bfa"]],
  ["Fuma\xE7a Cinza", "common", "smoke", ["#9ca3af", "#374151"]],
  ["N\xE9voa Sombria", "rare", "smoke", ["#7c3aed", "#0f172a"]],
  ["Poeira Estelar", "rare", "stars", ["#fde047", "#ffffff"]],
  ["Via L\xE1ctea", "legendary", "stars", ["#c084fc", "#38bdf8"]],
  ["Bolhas", "common", "bubbles", ["#7dd3fc", "#ffffff"]],
  ["Mar\xE9 Alta", "rare", "bubbles", ["#0ea5e9", "#a5f3fc"]],
  ["Corrente El\xE9trica", "rare", "electric", ["#60a5fa", "#ffffff"]],
  ["Arco Voltaico", "epic", "electric", ["#c084fc", "#fef08a"]],
  ["P\xE9talas ao Vento", "rare", "petals", ["#f9a8d4", "#fce7f3"]],
  ["Cerejeira", "epic", "petals", ["#ec4899", "#fdf2f8"]],
  ["Pixels 8-bit", "common", "pixel", ["#22c55e", "#facc15"]],
  ["Glitch", "epic", "pixel", ["#f43f5e", "#22d3ee"]],
  ["Eco Fantasma", "epic", "ghost", ["#a5b4fc", "#6366f1"]],
  ["Sombra Eterna", "legendary", "ghost", ["#a855f7", "#000000"]],
  ["Vazio M\xEDtico", "mythic", "ghost", ["#22d3ee", "#f43f5e"]],
  ["Rastro Imperial", "exclusive", "rainbow", ["#facc15", "#ffffff"], "pass"]
];
for (const [name, r2, kind, pal, src] of TRAILS) add("trail", name, r2, TRAIL_DESC[kind], { trail: { kind, pal } }, src ?? "shop");
var EMOTES = [
  ["Bom Jogo", "GG", "common", "pop", "starter"],
  ["Joinha", "\u{1F44D}", "common", "bounce", "starter"],
  ["Descolado", "\u{1F60E}", "common", "pop"],
  ["Pegando Fogo", "\u{1F525}", "rare", "shake"],
  ["Risada", "\u{1F602}", "common", "shake"],
  ["Bravo", "\u{1F621}", "common", "shake"],
  ["Chor\xE3o", "\u{1F62D}", "common", "bounce"],
  ["Palmas", "\u{1F44F}", "rare", "bounce"],
  ["For\xE7a", "\u{1F4AA}", "rare", "pop"],
  ["Aperto de M\xE3o", "\u{1F91D}", "rare", "pop"],
  ["Congelado", "\u{1F976}", "rare", "shake"],
  ["Travesso", "\u{1F608}", "epic", "bounce"],
  ["Realeza", "\u{1F451}", "epic", "spin"],
  ["Foguete", "\u{1F680}", "epic", "bounce"],
  ["Caveira", "\u{1F480}", "epic", "shake"],
  ["Rel\xE2mpago", "\u26A1", "epic", "pop"],
  ["Festa", "\u{1F389}", "rare", "spin"],
  ["Mente Explodida", "\u{1F92F}", "epic", "pop"],
  ["Por Favor", "\u{1F64F}", "common", "bounce"],
  ["Sorte", "\u{1F340}", "rare", "spin"],
  ["Diamante", "\u{1F48E}", "legendary", "spin"],
  ["Trof\xE9u", "\u{1F3C6}", "legendary", "bounce"],
  ["Le\xE3o", "\u{1F981}", "legendary", "pop"],
  ["Drag\xE3o", "\u{1F409}", "legendary", "shake"],
  ["Estrela Fundadora", "\u{1F31F}", "exclusive", "spin", "pass"]
];
for (const [name, glyph, r2, anim, src] of EMOTES) add("emote", name, r2, `Mostre ${glyph} sobre o seu disco durante a partida.`, { emote: { glyph, anim } }, src ?? "shop");
var ACC_DESC = {
  halo: "Um halo flutuante sobre o disco.",
  crown: "Coroa digna de campe\xE3o.",
  horns: "Chifres amea\xE7adores.",
  antenna: "Antena com esfera luminosa.",
  headphones: "Fones de ouvido estilosos.",
  shades: "\xD3culos escuros para o estilo cool.",
  wings: "Asas que se abrem nas laterais.",
  bow: "Um la\xE7o charmoso.",
  sprout: "Um brotinho de folhas.",
  mohawk: "Moicano radical.",
  ears: "Orelhinhas pontudas.",
  tophat: "Cartola elegante.",
  partyhat: "Chap\xE9u de festa.",
  visor: "Viseira futurista.",
  spikes: "Espinhos met\xE1licos ao redor.",
  orbit: "Sat\xE9lites orbitando o seu disco.",
  laurel: "Coroa de louros da vit\xF3ria.",
  cape: "Capa de her\xF3i."
};
var ACCS = [
  ["Halo Dourado", "rare", "halo", "#fde047"],
  ["Halo Neon", "epic", "halo", "#22d3ee"],
  ["Coroa Real", "epic", "crown", "#fbbf24"],
  ["Coroa de Rubi", "legendary", "crown", "#f43f5e"],
  ["Chifres Demon\xEDacos", "rare", "horns", "#ef4444"],
  ["Chifres de Gelo", "epic", "horns", "#7dd3fc"],
  ["Antena Alien\xEDgena", "common", "antenna", "#a3e635"],
  ["Fones Neon", "rare", "headphones", "#e879f9"],
  ["Fones Cl\xE1ssicos", "common", "headphones", "#374151"],
  ["\xD3culos Escuros", "common", "shades", "#111827"],
  ["\xD3culos Ciber", "rare", "shades", "#22d3ee"],
  ["Asas de Anjo", "legendary", "wings", "#ffffff"],
  ["Asas Sombrias", "legendary", "wings", "#7c3aed"],
  ["La\xE7o Rosa", "common", "bow", "#f472b6"],
  ["Brotinho", "common", "sprout", "#4ade80"],
  ["Moicano Punk", "rare", "mohawk", "#f43f5e"],
  ["Orelhas de Gato", "rare", "ears", "#f9a8d4"],
  ["Cartola M\xE1gica", "epic", "tophat", "#1f2937"],
  ["Chap\xE9u de Festa", "common", "partyhat", "#facc15"],
  ["Viseira Qu\xE2ntica", "epic", "visor", "#38bdf8"],
  ["Espinhos de A\xE7o", "rare", "spikes", "#d1d5db"],
  ["Sat\xE9lites", "legendary", "orbit", "#67e8f9"],
  ["Louros da Vit\xF3ria", "epic", "laurel", "#22c55e"],
  ["Capa de Her\xF3i", "rare", "cape", "#dc2626"],
  ["Coroa Platinada", "exclusive", "crown", "#e5e7eb", "pass"],
  ["Orbitais C\xF3smicos", "mythic", "orbit", "#f0abfc"]
];
for (const [name, r2, kind, color, src] of ACCS) add("accessory", name, r2, ACC_DESC[kind], { acc: { kind, color } }, src ?? "shop");
var CELES = [
  ["Giro Vitorioso", "rare", "spin", "O disco gira sem parar ap\xF3s o gol."],
  ["Salto Triunfal", "rare", "jump", "Saltos altos de comemora\xE7\xE3o."],
  ["Tremor", "common", "shake", "O disco treme de emo\xE7\xE3o."],
  ["Pulsar", "rare", "pulse", "O disco pulsa como um cora\xE7\xE3o."],
  ["Dan\xE7a do Disco", "epic", "dance", "Balan\xE7a de um lado para o outro no ritmo."],
  ["Mortal Duplo", "epic", "flip", "Cambalhotas r\xE1pidas em 3D."],
  ["Foguete", "epic", "rocket", "Decola para o alto e volta ao ch\xE3o."],
  ["Glitch Celebration", "epic", "glitch", "Distorce e teleporta de forma inst\xE1vel."],
  ["Levita\xE7\xE3o", "legendary", "float", "Flutua suavemente sobre o gramado."],
  ["Furac\xE3o", "legendary", "spin", "Gira em velocidade extrema."],
  ["Ioi\xF4", "rare", "yoyo", "Sobe e desce, esticando o corpo."],
  ["Rei do Palco", "legendary", "dance", "Dan\xE7a com direito a pulos."]
];
for (const [name, r2, kind, d] of CELES) add("celebration", name, r2, d, { cele: { kind } });
var SPECIALS = [
  ["Moldura Dourada", "rare", { kind: "frame", pal: ["#fde047", "#f59e0b", "#92400e"] }, "Moldura dourada para sua foto de perfil."],
  ["Moldura Neon", "rare", { kind: "frame", pal: ["#22d3ee", "#e879f9", "#4c1d95"] }, "Moldura neon pulsante."],
  ["Moldura Chamas", "epic", { kind: "frame", pal: ["#f97316", "#ef4444", "#7f1d1d"] }, "Moldura em chamas."],
  ["Moldura Gelo", "epic", { kind: "frame", pal: ["#e0f2fe", "#38bdf8", "#1e3a8a"] }, "Moldura de gelo cristalino."],
  ["Moldura C\xF3smica", "legendary", { kind: "frame", pal: ["#a78bfa", "#38bdf8", "#f0abfc"] }, "Moldura gal\xE1ctica."],
  ["Moldura Arco-\xCDris", "legendary", { kind: "frame", pal: ["#f43f5e", "#facc15", "#22d3ee"] }, "Moldura com todas as cores."],
  ["Moldura de Louros", "rare", { kind: "frame", pal: ["#86efac", "#16a34a", "#052e16"] }, "Moldura de louros."],
  ["Moldura Real", "mythic", { kind: "frame", pal: ["#fef08a", "#c084fc", "#fb7185"] }, "Moldura de realeza."],
  ["T\xEDtulo: Artilheiro", "rare", { kind: "title", value: "Artilheiro" }, "Exiba o t\xEDtulo Artilheiro no perfil."],
  ["T\xEDtulo: Muralha", "rare", { kind: "title", value: "Muralha" }, "Exiba o t\xEDtulo Muralha no perfil."],
  ["T\xEDtulo: Maestro", "epic", { kind: "title", value: "Maestro" }, "Exiba o t\xEDtulo Maestro no perfil."],
  ["T\xEDtulo: Rel\xE2mpago", "epic", { kind: "title", value: "Rel\xE2mpago" }, "Exiba o t\xEDtulo Rel\xE2mpago no perfil."],
  ["T\xEDtulo: Rei do Drible", "epic", { kind: "title", value: "Rei do Drible" }, "Exiba o t\xEDtulo Rei do Drible."],
  ["T\xEDtulo: Campe\xE3o", "legendary", { kind: "title", value: "Campe\xE3o" }, "Exiba o t\xEDtulo Campe\xE3o."],
  ["T\xEDtulo: Lenda das Arenas", "legendary", { kind: "title", value: "Lenda das Arenas" }, "Exiba o t\xEDtulo Lenda das Arenas."],
  ["T\xEDtulo: Mestre dos Discos", "mythic", { kind: "title", value: "Mestre dos Discos" }, "Exiba o t\xEDtulo Mestre dos Discos."],
  ["Boost de Moedas", "rare", { kind: "boost", boost: "coins", charges: 10 }, "+50% de moedas nas pr\xF3ximas 10 partidas com recompensa."],
  ["Boost de XP", "rare", { kind: "boost", boost: "xp", charges: 10 }, "+50% de XP nas pr\xF3ximas 10 partidas com recompensa."],
  ["Super Boost", "epic", { kind: "boost", boost: "coins", charges: 30 }, "+50% de moedas nas pr\xF3ximas 30 partidas com recompensa."]
];
for (const [name, r2, special, d] of SPECIALS) {
  add("special", name, r2, d, { special });
  if (special.kind === "boost") {
    const it = ITEMS_ARR[ITEMS_ARR.length - 1];
    if (name === "Super Boost") {
      it.cur = "gems";
      it.price = 45;
    } else {
      it.cur = "coins";
      it.price = 700;
    }
  }
}
var ITEMS = ITEMS_ARR;
var ITEM_BY_ID = Object.fromEntries(ITEMS.map((i) => [i.id, i]));
var STARTER_IDS = ITEMS.filter((i) => i.src === "starter").map((i) => i.id);
var DEFAULT_LOADOUT = {
  disc: iid("disc", "Cl\xE1ssico Azul"),
  goalfx: iid("goalfx", "Festa de Confete"),
  trail: "",
  accessory: "",
  celebration: "",
  emotes: [iid("emote", "Bom Jogo"), iid("emote", "Joinha"), "", ""],
  frame: "",
  title: ""
};
function sanitizeLoadoutShape(l) {
  const x = { ...DEFAULT_LOADOUT, ...l || {} };
  const em = Array.isArray(x.emotes) ? x.emotes.slice(0, 4) : [];
  while (em.length < 4) em.push("");
  return { ...x, emotes: em.map((e) => String(e || "")) };
}
var B = (id, name, desc, color, items) => ({
  id,
  name,
  desc,
  color,
  items: items.map(([c, n]) => iid(c, n))
});
var BUNDLES = [
  B("neon", "Pacote Neon City", "Tudo para brilhar na noite da cidade.", ["#22d3ee", "#e879f9"], [["disc", "Neon Ciano"], ["goalfx", "Raio Azul"], ["trail", "Fita Neon"], ["accessory", "Fones Neon"], ["emote", "Rel\xE2mpago"]]),
  B("inferno", "Pacote Inferno", "Fogo, f\xFAria e muita chama.", ["#f97316", "#dc2626"], [["disc", "Drag\xE3o Esmeralda"], ["goalfx", "Explos\xE3o Vulc\xE2nica"], ["trail", "Rastro de Fogo"], ["accessory", "Chifres Demon\xEDacos"], ["celebration", "Foguete"]]),
  B("ice", "Pacote \xC1rtico", "O frio que congela as defesas.", ["#7dd3fc", "#6366f1"], [["disc", "Gelo Fino"], ["goalfx", "Nevasca"], ["trail", "Bolhas"], ["accessory", "Chifres de Gelo"], ["emote", "Congelado"]]),
  B("sakura", "Pacote Sakura", "Delicadeza e precis\xE3o.", ["#f9a8d4", "#a78bfa"], [["disc", "P\xE9tala Rosa"], ["goalfx", "P\xE9talas de Sakura"], ["trail", "P\xE9talas ao Vento"], ["accessory", "Orelhas de Gato"], ["celebration", "Dan\xE7a do Disco"]]),
  B("galaxy", "Pacote Gal\xE1xia", "Viaje entre estrelas.", ["#818cf8", "#f0abfc"], [["disc", "Gal\xE1xia Viva"], ["goalfx", "Gal\xE1xia Espiral"], ["trail", "Poeira Estelar"], ["accessory", "Sat\xE9lites"], ["emote", "Mente Explodida"]]),
  B("cyber", "Pacote Cyber", "Glitch, pixels e tecnologia.", ["#22c55e", "#06b6d4"], [["disc", "Matrix Pixel"], ["goalfx", "Glitch Arcade"], ["trail", "Pixels 8-bit"], ["accessory", "Viseira Qu\xE2ntica"], ["celebration", "Glitch Celebration"]]),
  B("royal", "Pacote Realeza", "Para quem nasceu para vencer.", ["#fbbf24", "#a855f7"], [["disc", "Coroa de Ouro"], ["goalfx", "Chuva Dourada"], ["accessory", "Coroa Real"], ["emote", "Realeza"], ["special", "Moldura Dourada"]]),
  B("ocean", "Pacote Oceano", "Mergulhe na mar\xE9 da vit\xF3ria.", ["#0ea5e9", "#14b8a6"], [["disc", "Onda Marinha"], ["goalfx", "Oceano Profundo"], ["trail", "Mar\xE9 Alta"], ["accessory", "Brotinho"], ["celebration", "Ioi\xF4"]])
];

// src/game/progression.ts
var ACHIEVEMENTS = [
  { id: "a_win1", title: "Primeira Vit\xF3ria", desc: "Ven\xE7a sua primeira partida.", stat: "wins", target: 1, coins: 300, gems: 2 },
  { id: "a_win10", title: "Em Ascens\xE3o", desc: "Ven\xE7a 10 partidas.", stat: "wins", target: 10, coins: 800, gems: 5 },
  { id: "a_win50", title: "Dominador", desc: "Ven\xE7a 50 partidas.", stat: "wins", target: 50, coins: 2500, gems: 15 },
  { id: "a_win200", title: "Impar\xE1vel", desc: "Ven\xE7a 200 partidas.", stat: "wins", target: 200, coins: 8e3, gems: 40, item: iid("special", "T\xEDtulo: Campe\xE3o") },
  { id: "a_goal10", title: "Faro de Gol", desc: "Marque 10 gols.", stat: "goals", target: 10, coins: 400, gems: 2 },
  { id: "a_goal100", title: "Artilheiro", desc: "Marque 100 gols.", stat: "goals", target: 100, coins: 2e3, gems: 12 },
  { id: "a_goal500", title: "M\xE1quina de Gols", desc: "Marque 500 gols.", stat: "goals", target: 500, coins: 6e3, gems: 30 },
  { id: "a_goal2000", title: "Lenda dos Gols", desc: "Marque 2000 gols.", stat: "goals", target: 2e3, coins: 15e3, gems: 80, item: iid("goalfx", "Gl\xF3ria Eterna") },
  { id: "a_clean5", title: "Muralha", desc: "Termine 5 partidas sem sofrer gols.", stat: "cleansheets", target: 5, coins: 900, gems: 5 },
  { id: "a_clean25", title: "Parede de A\xE7o", desc: "Termine 25 partidas sem sofrer gols.", stat: "cleansheets", target: 25, coins: 3500, gems: 20 },
  { id: "a_play100", title: "Viciado em Discos", desc: "Jogue 100 partidas.", stat: "matches", target: 100, coins: 3e3, gems: 15 },
  { id: "a_online10", title: "Estreia Online", desc: "Jogue 10 partidas online.", stat: "online", target: 10, coins: 1200, gems: 8 },
  { id: "a_onwin25", title: "Campe\xE3o Online", desc: "Ven\xE7a 25 partidas online.", stat: "onlinewins", target: 25, coins: 5e3, gems: 30 },
  { id: "a_cup1", title: "Campe\xE3o da Copa", desc: "Conclua um campeonato offline.", stat: "cups", target: 1, coins: 1500, gems: 10, item: iid("disc", "Trof\xE9u Lend\xE1rio") },
  { id: "a_chal10", title: "Desafiante", desc: "Complete 10 desafios offline.", stat: "challenges", target: 10, coins: 2e3, gems: 12 },
  { id: "a_lv10", title: "N\xEDvel 10", desc: "Alcance o n\xEDvel 10.", stat: "level", target: 10, coins: 1e3, gems: 5 },
  { id: "a_lv30", title: "Veterano", desc: "Alcance o n\xEDvel 30.", stat: "level", target: 30, coins: 5e3, gems: 30, item: iid("disc", "Disco Fundador") },
  { id: "a_items10", title: "Colecionador", desc: "Tenha 10 itens no invent\xE1rio.", stat: "items", target: 10, coins: 800, gems: 5 },
  { id: "a_items50", title: "Colecionador Mestre", desc: "Tenha 50 itens no invent\xE1rio.", stat: "items", target: 50, coins: 6e3, gems: 40 },
  { id: "a_gold", title: "Ouro Competitivo", desc: "Alcance a liga Ouro.", stat: "league", target: 2, coins: 3e3, gems: 20 },
  { id: "a_diamond", title: "Brilho de Diamante", desc: "Alcance a liga Diamante.", stat: "league", target: 4, coins: 9e3, gems: 60 }
];
var DIFFICULTIES = {
  easy: { label: "F\xE1cil", mult: 0.6, speed: 0.78, react: 0.32, error: 0.34, dash: 0.2 },
  normal: { label: "Normal", mult: 1, speed: 0.9, react: 0.18, error: 0.18, dash: 0.5 },
  hard: { label: "Dif\xEDcil", mult: 1.3, speed: 1, react: 0.1, error: 0.08, dash: 0.8 },
  legend: { label: "Lend\xE1rio", mult: 1.6, speed: 1.08, react: 0.05, error: 0.03, dash: 1 }
};

// src/engine/bots.ts
var clamp2 = (v, a, b) => Math.max(a, Math.min(b, v));
var rnd = (a, b) => a + Math.random() * (b - a);
var gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 0.8;
function newAI(w2, p) {
  return { tNext: 0, seen: { x: w2.ball.x, y: w2.ball.y, vx: 0, vy: 0 }, kickT: 0, kicking: false, aimX: 1, aimY: 0, tx: p.x, ty: p.y, dashT: 0, emoT: 0 };
}
function moveTo(p, tx, ty, speed = 1) {
  const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy);
  if (d < 6) {
    p.in.mx = 0;
    p.in.my = 0;
    return;
  }
  const mag = clamp2(d / 70, 0.12, 1) * speed;
  p.in.mx = dx / d * mag;
  p.in.my = dy / d * mag;
}
function laneFree(w2, p, tx, ty) {
  const sx = tx - p.x, sy = ty - p.y, sl = Math.hypot(sx, sy) || 1;
  for (const o of w2.players) {
    if (o.team === p.team) continue;
    const t = clamp2(((o.x - p.x) * sx + (o.y - p.y) * sy) / (sl * sl), 0, 1);
    if (Math.hypot(p.x + sx * t - o.x, p.y + sy * t - o.y) < 62) return false;
  }
  return true;
}
function botThink(w2, p, dt) {
  if (!p.ai) p.ai = newAI(w2, p);
  const ai = p.ai;
  const D = DIFFICULTIES[p.diff in DIFFICULTIES ? p.diff : "normal"];
  const inp = p.in;
  inp.hasAim = false;
  if (w2.phase === "countdown" || w2.phase === "end") {
    inp.mx = inp.my = 0;
    inp.kick = false;
    return;
  }
  ai.tNext -= dt;
  if (ai.tNext <= 0) {
    ai.tNext = D.react * rnd(0.7, 1.3);
    ai.seen = { x: w2.ball.x, y: w2.ball.y, vx: w2.ball.vx, vy: w2.ball.vy };
  }
  const b = ai.seen, ball = w2.ball;
  const dirX = p.team === 0 ? 1 : -1;
  const ownX = p.team === 0 ? 0 : W, oppX = W - ownX;
  const speed = D.speed;
  if (ai.kicking) {
    ai.kickT -= dt;
    inp.hasAim = true;
    inp.ax = ai.aimX;
    inp.ay = ai.aimY;
    inp.kick = true;
    if (ai.kickT <= 0) {
      ai.kicking = false;
      inp.kick = false;
    }
    moveTo(p, ball.x, ball.y, 0.4 * speed);
    return;
  }
  inp.kick = false;
  const mates = w2.players.filter((q) => q.team === p.team && q !== p);
  const opps = w2.players.filter((q) => q.team !== p.team);
  const dBall = (q) => Math.hypot(q.x - b.x, q.y - b.y) + (q.role === "goalie" ? 400 : 0);
  const teamField = [p, ...mates].filter((q) => q.role === "field");
  const chaser = teamField.reduce((best, q) => dBall(q) < dBall(best) ? q : best, teamField[0] ?? p);
  const iChase = chaser === p;
  const myDist = Math.hypot(ball.x - p.x, ball.y - p.y);
  const inReach = myDist < p.r + BALL_R + 24;
  const oppClosest = Math.min(...opps.map((o) => Math.hypot(o.x - ball.x, o.y - ball.y)), 9999);
  const ballInOwnHalf = (ball.x - W / 2) * dirX < 0;
  const solo = w2.sizes[p.team] === 1;
  const shoot = () => {
    const gy = H / 2 + (Math.random() < 0.5 ? -1 : 1) * (GOAL_W / 2 - 55);
    let ax = oppX - ball.x, ay = gy - ball.y;
    const l = Math.hypot(ax, ay) || 1;
    ax /= l;
    ay /= l;
    const err = gauss() * D.error;
    const c = Math.cos(err), s = Math.sin(err);
    ai.aimX = ax * c - ay * s;
    ai.aimY = ax * s + ay * c;
    ai.kicking = true;
    ai.kickT = rnd(0.22, 0.55);
  };
  if (p.role === "goalie") {
    const gx = ownX + dirX * clamp2(Math.hypot(ball.x - ownX, ball.y - H / 2) * 0.14, 64, 150);
    let ty = H / 2 + clamp2((b.y - H / 2) * 0.5, -GOAL_W / 2 + 25, GOAL_W / 2 - 25);
    const toward = b.vx * -dirX > 160;
    if (toward) {
      const t = (gx - b.x) / (b.vx || 1);
      if (t > 0 && t < 1.6) ty = clamp2(b.y + b.vy * t, Y1 - 10, Y2 + 10);
      if (t > 0 && t < 0.45 && p.dashCd <= 0 && Math.abs(ty - p.y) > 40 && Math.random() < D.dash) inp.dash++;
    }
    const inBox = Math.abs(ball.x - ownX) < 330 && Math.abs(ball.y - H / 2) < 230;
    if (inBox && Math.hypot(ball.vx, ball.vy) < 260 && opps.every((o) => Math.hypot(o.x - ball.x, o.y - ball.y) > 120)) {
      moveTo(p, ball.x - dirX * 18, ball.y, speed);
      if (inReach) {
        ai.aimX = dirX * 0.8;
        ai.aimY = (ball.y > H / 2 ? -1 : 1) * 0.6;
        ai.kicking = true;
        ai.kickT = 0.3;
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
      const dx2 = ball.x - ownX, dy2 = ball.y - H / 2, dl2 = Math.hypot(dx2, dy2) || 1;
      moveTo(p, ownX + dx2 / dl2 * clamp2(dl2 * 0.5, 180, 420), H / 2 + dy2 / dl2 * clamp2(dl2 * 0.35, 0, 180), speed);
    } else if (inReach) {
      const goalDist = Math.hypot(oppX - ball.x, H / 2 - ball.y);
      const mate = mates.filter((q) => q.role === "field").map((q) => ({ q, adv: (q.x - p.x) * dirX, d: Math.hypot(q.x - p.x, q.y - p.y) })).filter((m) => m.adv > 140 && m.d > 160 && m.d < 750 && laneFree(w2, p, m.q.x, m.q.y)).sort((a, c) => c.adv - a.adv)[0];
      if (goalDist < 640 && tl > 1 && Math.random() < 0.06 + (underPressure ? 0.08 : 0) + (640 - goalDist) / 4e3) shoot();
      else if (mate && underPressure && Math.random() < 0.05) {
        inp.pass++;
        p.in.hasAim = true;
        inp.ax = mate.q.x - p.x;
        inp.ay = mate.q.y - p.y;
      } else if (!ballInOwnHalf || !underPressure) moveTo(p, ball.x + toGx / tl * 140, ball.y + toGy / tl * 140, speed);
      else {
        ai.aimX = dirX;
        ai.aimY = ball.y > H / 2 ? -0.5 : 0.5;
        ai.kicking = true;
        ai.kickT = 0.2;
      }
      if (underPressure && p.dashCd <= 0 && Math.random() < 0.01 * D.dash && !ballInOwnHalf) inp.dash++;
    } else {
      const lx = b.x + b.vx * 0.22, ly = b.y + b.vy * 0.22;
      const bx = lx - toGx / tl * (p.r + BALL_R + 10), by = ly - toGy / tl * (p.r + BALL_R + 10);
      const behind = (p.x - lx) * dirX < -10;
      if (behind || myDist < 150) moveTo(p, lx, ly, speed);
      else moveTo(p, bx, by - Math.sign(ly - p.y) * 60, speed);
      if (myDist > 160 && myDist < 340 && p.dashCd <= 0 && Math.random() < 0.012 * D.dash && ((ball.x - p.x) * dirX > -50 || ballInOwnHalf)) inp.dash++;
    }
    return;
  }
  const dx = ball.x - ownX, dy = ball.y - H / 2, dl = Math.hypot(dx, dy) || 1;
  const sorted = [...teamField].sort((a, c) => (a.x - c.x) * dirX);
  const isDefender = teamField.length >= 3 ? sorted[0] === p : teamField.length === 2 && sorted[0] === p && ballInOwnHalf;
  if (isDefender) moveTo(p, ownX + dx / dl * clamp2(dl * 0.5, 190, 430), H / 2 + dy / dl * clamp2(dl * 0.4, -200, 200), speed);
  else {
    const mateHas = Math.hypot(chaser.x - ball.x, chaser.y - ball.y) < 90;
    const side = chaser.y > H / 2 ? -1 : 1;
    const tx = mateHas ? oppX - dirX * clamp2(Math.abs(oppX - ball.x) * 0.45 + 160, 220, 520) : ball.x + dirX * 190;
    moveTo(p, clamp2(tx, 120, W - 120), clamp2(H / 2 + side * 190 + (ball.y - H / 2) * 0.3, 90, H - 90), speed * 0.95);
    if (inReach) {
      ai.aimX = dirX;
      ai.aimY = (H / 2 - ball.y) / 400;
      ai.kicking = true;
      ai.kickT = 0.22;
    }
  }
}

// src/engine/look.ts
function resolveLook(l) {
  const L = sanitizeLoadoutShape(l);
  const base = ITEM_BY_ID[L.disc]?.disc ?? ITEM_BY_ID[DEFAULT_LOADOUT.disc].disc;
  const design = { ...base, a: L.colorA || base.a, b: L.colorB || base.b };
  const fxIt = ITEM_BY_ID[L.goalfx]?.fx ? ITEM_BY_ID[L.goalfx] : ITEM_BY_ID[DEFAULT_LOADOUT.goalfx];
  const fx = fxIt?.fx ? { kind: fxIt.fx.kind, pal: fxIt.fx.pal, name: fxIt.name, id: fxIt.id } : void 0;
  const frame = ITEM_BY_ID[L.frame]?.special?.pal;
  return {
    design,
    trail: ITEM_BY_ID[L.trail]?.trail,
    acc: ITEM_BY_ID[L.accessory]?.acc,
    cele: ITEM_BY_ID[L.celebration]?.cele?.kind,
    fx,
    emotes: L.emotes.map((id) => ITEM_BY_ID[id]?.emote ? { glyph: ITEM_BY_ID[id].emote.glyph, anim: ITEM_BY_ID[id].emote.anim } : null),
    frame
  };
}
var BOT_DISCS = ITEMS.filter((i) => i.cat === "disc" && i.src !== "pass" && i.src !== "event" && (i.rarity === "common" || i.rarity === "rare" || i.rarity === "epic"));
var BOT_EMOTES = ITEMS.filter((i) => i.cat === "emote" && (i.rarity === "common" || i.rarity === "rare"));
function botLook(team, seed) {
  const d = BOT_DISCS[(seed * 7 + team * 3 + 5) % BOT_DISCS.length];
  const e = [BOT_EMOTES[seed % BOT_EMOTES.length], BOT_EMOTES[(seed + 3) % BOT_EMOTES.length]];
  const l = resolveLook({ disc: d.id });
  l.emotes = [...e.map((x) => x.emote ? { glyph: x.emote.glyph, anim: x.emote.anim } : null), null, null];
  return l;
}

// .sim/render.ts
var { createCanvas } = require("@napi-rs/canvas");
var fs = require("fs");
globalThis.window = { devicePixelRatio: 1 };
globalThis.document = { createElement: () => createCanvas(1, 1) };
function mkCanvas(w2, h) {
  const c = createCanvas(w2, h);
  c.getBoundingClientRect = () => ({ width: w2, height: h });
  return c;
}
var errors = 0;
var guard = (name, fn) => {
  try {
    fn();
  } catch (e) {
    errors++;
    console.log("FAIL", name, e.message, (e.stack || "").split("\n")[1]);
  }
};
var c0 = mkCanvas(300, 300);
var g = c0.getContext("2d");
for (const it of ITEMS) {
  if (it.disc) guard("disc " + it.id, () => {
    drawDiscFace(g, it.disc, 100, 1.3, 0.5);
    drawDiscFx(g, it.disc.fx, it.disc, 100, 1.1);
  });
  if (it.fx) guard("fx " + it.id, () => {
    for (const p of [0.02, 0.1, 0.3, 0.5, 0.8, 0.99]) drawGoalFx(g, it.fx.kind, it.fx.pal, p, 150, 200, 0.7, -1, 300, 300);
  });
  if (it.trail) guard("trail " + it.id, () => {
    const pts = Array.from({ length: 28 }, (_, i) => ({ x: 10 + i * 8, y: 150 + Math.sin(i * 0.3) * 40 }));
    drawTrail(g, it.trail.kind, it.trail.pal, pts, 20, 1.7);
  });
  if (it.acc) guard("acc " + it.id, () => {
    g.save();
    g.translate(150, 150);
    g.scale(1, 0.78);
    g.rotate(0.4);
    drawAcc(g, it.acc.kind, it.acc.color, 60, 0.78, 1.2);
    g.restore();
  });
}
console.log("asset draw errors:", errors);
for (const q of ["low", "medium", "high"]) for (const a of ARENAS) {
  const cv2 = mkCanvas(1280, 720);
  const r2 = new Renderer(cv2);
  r2.setOpts({ quality: q, arena: a.id, camMode: "follow", names: true });
  const pool = ITEMS.filter((i) => i.cat === "disc");
  const roster = [];
  for (let t = 0; t < 2; t++) for (let i = 0; i < 3; i++) {
    const d = pool[(t * 7 + i * 13 + a.id.length) % pool.length];
    const look = resolveLook({ disc: d.id, trail: ITEMS.filter((x) => x.cat === "trail")[(i + t * 3) % 28].id, accessory: ITEMS.filter((x) => x.cat === "accessory")[(i * 5 + t) % 25].id, celebration: ITEMS.filter((x) => x.cat === "celebration")[(i + t) % 12].id, emotes: ["emote:bom-jogo", "emote:joinha", "", ""] });
    roster.push({ uid: `p${t}${i}`, name: `Jogador ${t}${i}`, team: t, role: i === 0 ? "goalie" : "field", human: t === 0 && i === 1, look, diff: "normal" });
  }
  const w2 = createWorld({ duration: 60, goalLimit: 0, knockout: false, startScore: [0, 0], assist: 0.5 }, roster);
  r2.localId = 1;
  r2.resize();
  guard(`render ${a.id}/${q}`, () => {
    for (let f = 0; f < 600; f++) {
      for (const p of w2.players) if (p.botCtl || p.id === 1) botThink(w2, p, 1 / 60);
      stepWorld(w2, 1 / 60);
      if (f === 200) {
        w2.players[2].celeT = 3;
        w2.players[2].emoteT = 2;
        w2.players[2].emoteSlot = 0;
        emit(w2, "emote", 2, 0);
      }
      r2.render(w2, 1 / 60);
    }
  });
  if (q === "high" && (a.id === "neon" || a.id === "cyber")) fs.writeFileSync(`/app/.sim/shot_${a.id}.png`, cv2.toBuffer("image/png"));
}
var cv = mkCanvas(1280, 720);
var r = new Renderer(cv);
r.setOpts({ arena: "solar", camMode: "full", quality: "high" });
var w = createWorld({ duration: 60, goalLimit: 0, knockout: false, startScore: [0, 0], assist: 0 }, [
  { uid: "a", name: "Voc\xEA", team: 0, role: "field", human: true, look: resolveLook({ disc: "disc:fenix-dourada", goalfx: "goalfx:buraco-negro", accessory: "accessory:coroa-real", trail: "trail:cometa-flamejante" }) },
  { uid: "b", name: "Rival", team: 1, role: "field", human: false, look: botLook(1, 2) }
]);
w.phase = "play";
r.localId = 0;
r.resize();
w.players[0].x = W - 300;
w.players[0].y = H / 2;
w.ball.x = W + 40;
w.ball.y = H / 2;
for (let f = 0; f < 90; f++) {
  r.render(w, 1 / 60);
  if (f === 10) {
    emit(w, "goal", 0, 0);
  }
}
fs.writeFileSync("/app/.sim/shot_goal.png", cv.toBuffer("image/png"));
console.log("done, total errors:", errors);
