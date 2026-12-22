"use client";
import { useEffect, useRef, useState } from "react";
import type { DiscDesign } from "@/game/catalog";
import { drawAcc, drawDiscFace, drawDiscFx, shade } from "@/engine/discArt";
import type { Look } from "@/engine/physics";
import { Btn } from "./kit";
import { Icon } from "./Icons";

const FLOATING = ["halo", "antenna", "sprout", "tophat", "partyhat"];
export function drawDisc3D(ctx: CanvasRenderingContext2D, d: DiscDesign, cx: number, cy: number, r: number, yaw: number, pitch: number, t: number, o: { acc?: Look["acc"]; fx?: boolean; face?: number } = {}) {
  const k = Math.max(0.16, Math.cos(pitch)), th = r * 0.3 * Math.sin(pitch) + r * 0.08;
  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,0.38)"; ctx.beginPath(); ctx.ellipse(cx + r * 0.06, cy + th + r * k * 0.16, r * 1.05, r * k * 0.95, 0, 0, Math.PI * 2); ctx.fill();
  const sg = ctx.createLinearGradient(cx - r, 0, cx + r, 0);
  sg.addColorStop(0, shade(d.a, -0.7)); sg.addColorStop(0.3, shade(d.a, -0.3)); sg.addColorStop(0.6, shade(d.b, -0.5)); sg.addColorStop(1, shade(d.a, -0.75));
  ctx.fillStyle = sg; ctx.fillRect(cx - r, cy, r * 2, th);
  ctx.beginPath(); ctx.ellipse(cx, cy + th, r, r * k, 0, 0, Math.PI); ctx.fill();
  ctx.beginPath(); ctx.ellipse(cx, cy + th, r, r * k, 0, Math.PI, Math.PI * 2); ctx.fillStyle = shade(d.b, -0.6); ctx.fill();
  if (o.fx !== false && d.fx !== "none") { ctx.save(); ctx.translate(cx, cy); ctx.scale(1, k); drawDiscFx(ctx, d.fx, d, r, t); ctx.restore(); }
  ctx.save(); ctx.translate(cx, cy); ctx.scale(1, k);
  drawDiscFace(ctx, d, r, t, yaw);
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.restore();
  if (o.acc) { ctx.save(); ctx.translate(cx, cy); ctx.scale(1, k); if (!FLOATING.includes(o.acc.kind)) ctx.rotate(o.face ?? -0.6); drawAcc(ctx, o.acc.kind, o.acc.color, r, k, t); ctx.restore(); }
  ctx.restore();
}

export function DiscCanvas({ design, size = 120, animate = true, acc, pitch = 0.62, className = "" }: { design: DiscDesign; size?: number; animate?: boolean; acc?: Look["acc"]; pitch?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current; if (!c) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = size * dpr; c.height = size * dpr;
    const ctx = c.getContext("2d")!; let raf = 0, last = performance.now(), t = 0.7;
    const draw = () => { ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, size, size); drawDisc3D(ctx, design, size / 2, size * 0.46, size * 0.33, t * 0.9, pitch, t, { acc, face: -0.6 }); };
    const loop = (now: number) => { t += (now - last) / 1000; last = now; draw(); raf = requestAnimationFrame(loop); };
    draw();
    if (animate) raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [design, size, animate, acc, pitch]);
  return <canvas ref={ref} style={{ width: size, height: size }} className={className} />;
}

/** Visualizador 3D interativo: arraste para girar/inclinar, role ou use pinça para aproximar. */
export function DiscViewer({ design, acc, height = 320 }: { design: DiscDesign; acc?: Look["acc"]; height?: number | string }) {
  const wrap = useRef<HTMLDivElement>(null), cv = useRef<HTMLCanvasElement>(null);
  const st = useRef({ yaw: 0, pitch: 0.55, zoom: 1, auto: true, idle: 0, ptrs: new Map<number, { x: number; y: number }>(), pinch: 0 });
  const [showAcc, setShowAcc] = useState(true), [zoomUi, setZoomUi] = useState(1);
  const propsRef = useRef({ design, acc, showAcc });
  useEffect(() => { propsRef.current = { design, acc, showAcc }; });
  useEffect(() => {
    const c = cv.current!, w = wrap.current!, ctx = c.getContext("2d")!; let raf = 0, last = performance.now(), t = 0;
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
      const s = st.current, dpr = Math.min(2, window.devicePixelRatio || 1), W = w.clientWidth, H = w.clientHeight;
      if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
      s.idle += dt; if (s.idle > 2.5) s.auto = true;
      if (s.auto) { s.yaw += dt * 0.9; s.pitch += (0.55 - s.pitch) * dt * 1.2; }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      const g = ctx.createRadialGradient(W / 2, H * 0.55, 10, W / 2, H * 0.55, Math.max(W, H) * 0.6); g.addColorStop(0, "rgba(99,102,241,0.35)"); g.addColorStop(1, "rgba(0,0,0,0)"); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      const p = propsRef.current, r = Math.min(W, H) * 0.3 * s.zoom;
      drawDisc3D(ctx, p.design, W / 2, H * 0.48 - r * 0.1, r, s.yaw, s.pitch, t, { acc: p.showAcc ? p.acc : undefined, face: -0.6 + Math.sin(s.yaw * 0.5) * 0.2 });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  const zoom = (z: number) => { st.current.zoom = Math.max(0.55, Math.min(2.3, z)); setZoomUi(st.current.zoom); };
  return (
    <div ref={wrap} className="relative w-full overflow-hidden rounded-2xl border border-[var(--line)] bg-[radial-gradient(circle_at_50%_40%,#1b2560,#070b1d)]" style={{ height, touchAction: "none", cursor: "grab" }}
      onPointerDown={(e) => { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); st.current.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); st.current.auto = false; st.current.idle = 0; }}
      onPointerMove={(e) => {
        const s = st.current, p = s.ptrs.get(e.pointerId); if (!p) return;
        const dx = e.clientX - p.x, dy = e.clientY - p.y; s.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); s.idle = 0; s.auto = false;
        if (s.ptrs.size === 2) { const [a, b] = [...s.ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (s.pinch) zoom(s.zoom * (d / s.pinch)); s.pinch = d; }
        else { s.yaw += dx * 0.012; s.pitch = Math.max(0.05, Math.min(1.25, s.pitch + dy * 0.008)); }
      }}
      onPointerUp={(e) => { st.current.ptrs.delete(e.pointerId); st.current.pinch = 0; }} onPointerCancel={(e) => { st.current.ptrs.delete(e.pointerId); st.current.pinch = 0; }}
      onWheel={(e) => zoom(st.current.zoom * (e.deltaY < 0 ? 1.1 : 0.9))} onDoubleClick={() => { st.current.zoom = 1; st.current.pitch = 0.55; setZoomUi(1); }}>
      <canvas ref={cv} style={{ width: "100%", height: "100%" }} />
      <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between gap-2" onPointerDown={(e) => e.stopPropagation()}>
        <div className="chip bg-black/40"><Icon n="hand" size={14} /> Arraste para girar • role para zoom</div>
        <div className="flex items-center gap-1.5">
          {acc && <Btn size="sm" variant={showAcc ? "primary" : "ghost"} onClick={() => setShowAcc(!showAcc)}><Icon n="crown" size={14} /></Btn>}
          <Btn size="sm" variant="ghost" onClick={() => zoom(zoomUi / 1.2)}>−</Btn>
          <Btn size="sm" variant="ghost" onClick={() => zoom(zoomUi * 1.2)}>+</Btn>
        </div>
      </div>
    </div>
  );
}
