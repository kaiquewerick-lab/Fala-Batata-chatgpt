"use client";
import { useRef, useState } from "react";
import { DEFAULT_TOUCH, type TouchId } from "@/lib/settings";
import { useStore } from "@/lib/store";
import { Icon } from "../Icons";
import { TOUCH_META, TouchGlyph } from "../TouchControls";
import { Btn, Header } from "../kit";
import { Slider } from "./Settings";

/** Editor de posição e tamanho dos botões de toque (arraste os botões; ajuste o tamanho no controle deslizante). */
export default function ControlsEditor() {
  const { settings, setSettings } = useStore();
  const area = useRef<HTMLDivElement>(null);
  const [sel, setSel] = useState<TouchId>("kick"), drag = useRef<{ id: TouchId; pid: number } | null>(null);
  const layout = settings.touch;
  const move = (e: React.PointerEvent) => {
    if (!drag.current || drag.current.pid !== e.pointerId || !area.current) return;
    const r = area.current.getBoundingClientRect(), x = Math.max(4, Math.min(96, ((e.clientX - r.left) / r.width) * 100)), y = Math.max(6, Math.min(94, ((e.clientY - r.top) / r.height) * 100));
    setSettings({ touch: { ...layout, [drag.current.id]: { ...layout[drag.current.id], x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 } } });
  };
  return (
    <div className="screen">
      <Header title="Controles de toque" icon="hand" sub="Arraste os botões para onde preferir e ajuste o tamanho." right={<Btn size="sm" variant="ghost" onClick={() => setSettings({ touch: DEFAULT_TOUCH })}><Icon n="refresh" size={14} /> Padrão</Btn>} />
      <div className="grid min-h-0 flex-1 gap-3 md:grid-cols-[1fr_240px]">
        <div ref={area} className="relative min-h-[240px] overflow-hidden rounded-2xl border border-[var(--line)] bg-[radial-gradient(circle_at_50%_40%,#14602c,#0a2e17)]" onPointerMove={move} onPointerUp={() => (drag.current = null)} style={{ touchAction: "none" }}>
          <div className="absolute inset-4 rounded-xl border-2 border-white/20" /><div className="absolute left-1/2 top-4 bottom-4 w-0.5 bg-white/20" /><div className="absolute left-1/2 top-1/2 h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/20" />
          {(Object.keys(layout) as TouchId[]).map((id) => { const b = layout[id], s = TOUCH_META[id].base * b.s; return (
            <div key={id} style={{ position: "absolute", left: `${b.x}%`, top: `${b.y}%`, transform: "translate(-50%,-50%)", opacity: settings.touchOpacity, touchAction: "none", cursor: "grab", outline: sel === id ? "3px dashed #fde047" : "none", outlineOffset: 6, borderRadius: 999 }}
              onPointerDown={(e) => { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); drag.current = { id, pid: e.pointerId }; setSel(id); }}><TouchGlyph id={id} size={s} /></div>); })}
        </div>
        <div className="panel flex flex-col gap-3 p-3">
          <div className="title text-lg">{TOUCH_META[sel].label || "Emote"}</div>
          <Slider label="Tamanho" min={0.6} max={1.7} step={0.05} value={layout[sel].s} onChange={(v) => setSettings({ touch: { ...layout, [sel]: { ...layout[sel], s: v } } })} show={(v) => `${Math.round(v * 100)}%`} />
          <Slider label="Opacidade" min={0.3} max={1} value={settings.touchOpacity} onChange={(v) => setSettings({ touchOpacity: v })} />
          <div className="flex flex-wrap gap-1.5">{(Object.keys(layout) as TouchId[]).map((id) => <Btn key={id} size="sm" variant={sel === id ? "primary" : "ghost"} onClick={() => setSel(id)}>{TOUCH_META[id].label || "Emote"}</Btn>)}</div>
          <p className="text-xs text-[var(--dim)]">As alterações são salvas automaticamente e valem para todas as partidas.</p>
        </div>
      </div>
    </div>
  );
}
