"use client";
import { useRef, useState } from "react";
import type { InputController } from "@/engine/input";
import type { TouchId, TouchLayout } from "@/lib/settings";
import { Icon } from "./Icons";

export const TOUCH_META: Record<TouchId, { label: string; icon: string; base: number; color: string }> = {
  stick: { label: "Direcional", icon: "plus", base: 132, color: "rgba(255,255,255,0.15)" },
  kick: { label: "CHUTE", icon: "bolt", base: 96, color: "rgba(244,63,94,0.45)" },
  pass: { label: "PASSE", icon: "send", base: 74, color: "rgba(56,189,248,0.45)" },
  dash: { label: "IMPULSO", icon: "flame", base: 74, color: "rgba(251,191,36,0.45)" },
  emote: { label: "", icon: "smile", base: 54, color: "rgba(232,121,249,0.45)" },
};

export function TouchGlyph({ id, size, active }: { id: TouchId; size: number; active?: boolean }) {
  const m = TOUCH_META[id];
  return (
    <div className={`touch-btn ${active ? "active" : ""}`} style={{ position: "relative", transform: "none", width: size, height: size, background: `radial-gradient(circle at 35% 30%, rgba(255,255,255,.35), ${m.color})` }}>
      {id === "stick" ? <div className="rounded-full border-2 border-white/60 bg-white/25" style={{ width: size * 0.42, height: size * 0.42 }} /> : <div className="flex flex-col items-center leading-none"><Icon n={m.icon} size={size * 0.34} />{m.label && <span style={{ fontSize: Math.max(9, size * 0.14) }}>{m.label}</span>}</div>}
    </div>
  );
}

/** Controles de toque (joystick + botões) com posição/tamanho configuráveis. */
export function TouchControls({ input, layout, opacity, vibrate }: { input: InputController; layout: TouchLayout; opacity: number; vibrate: boolean }) {
  const [knob, setKnob] = useState({ x: 0, y: 0 }), [down, setDown] = useState<Record<string, boolean>>({});
  const stickPtr = useRef<number | null>(null);
  const buzz = (ms = 12) => { if (vibrate && navigator.vibrate) navigator.vibrate(ms); };
  const setD = (k: string, v: boolean) => setDown((d) => ({ ...d, [k]: v }));
  const pos = (id: TouchId): React.CSSProperties => { const b = layout[id], s = TOUCH_META[id].base * b.s; return { position: "absolute", left: `${b.x}%`, top: `${b.y}%`, width: s, height: s, transform: "translate(-50%,-50%)", opacity, touchAction: "none" }; };
  const stickMove = (e: React.PointerEvent) => {
    if (stickPtr.current !== e.pointerId) return;
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, rad = r.width / 2;
    let dx = (e.clientX - cx) / rad, dy = (e.clientY - cy) / rad; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
    input.touch.mx = Math.abs(dx) < 0.12 ? 0 : dx; input.touch.my = Math.abs(dy) < 0.12 ? 0 : dy; setKnob({ x: dx, y: dy });
  };
  const stickEnd = (e: React.PointerEvent) => { if (stickPtr.current !== e.pointerId) return; stickPtr.current = null; input.touch.mx = 0; input.touch.my = 0; setKnob({ x: 0, y: 0 }); };
  const btn = (id: "kick" | "pass" | "dash" | "emote") => (
    <div key={id} style={pos(id)}
      onPointerDown={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); setD(id, true); buzz(id === "kick" ? 8 : 16);
        if (id === "kick") input.touch.kick = true; else if (id === "pass") input.touch.pass++; else if (id === "dash") input.touch.dash++; else input.touchEmote(); }}
      onPointerUp={() => { setD(id, false); if (id === "kick") input.touch.kick = false; }} onPointerCancel={() => { setD(id, false); if (id === "kick") input.touch.kick = false; }}>
      <TouchGlyph id={id} size={TOUCH_META[id].base * layout[id].s} active={down[id]} />
    </div>
  );
  const sz = TOUCH_META.stick.base * layout.stick.s;
  return (
    <div className="pointer-events-none absolute inset-0 z-20 [&>*]:pointer-events-auto" style={{ paddingLeft: "var(--safe-l)", paddingRight: "var(--safe-r)" }}>
      <div style={pos("stick")} onPointerDown={(e) => { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); stickPtr.current = e.pointerId; stickMove(e); }} onPointerMove={stickMove} onPointerUp={stickEnd} onPointerCancel={stickEnd}>
        <div className="touch-btn" style={{ position: "relative", transform: "none", width: sz, height: sz, background: "radial-gradient(circle, rgba(255,255,255,.10), rgba(255,255,255,.04))" }}>
          <div className="absolute rounded-full border-2 border-white/70 bg-white/30" style={{ width: sz * 0.42, height: sz * 0.42, left: sz / 2 - sz * 0.21 + knob.x * sz * 0.3, top: sz / 2 - sz * 0.21 + knob.y * sz * 0.3 }} />
        </div>
      </div>
      {btn("kick")}{btn("pass")}{btn("dash")}{btn("emote")}
    </div>
  );
}
