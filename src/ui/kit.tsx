"use client";
import { useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { audio } from "@/engine/audio";
import { RARITIES, type Rarity } from "@/game/catalog";
import { fmt } from "@/game/util";
import { useStore } from "@/lib/store";
import { Icon } from "./Icons";

export function Btn({ variant = "", size = "", sfx = "click", onClick, children, className = "", ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: string; size?: string; sfx?: "click" | "back" | "none" }) {
  return (
    <button {...rest} className={`btn ${variant ? `btn-${variant}` : ""} ${size ? `btn-${size}` : ""} ${className}`}
      onMouseEnter={() => audio.sfx("hover")}
      onClick={(e) => { if (sfx !== "none") audio.sfx(sfx); onClick?.(e); }}>{children}</button>
  );
}

export function Panel({ children, className = "", style }: { children: ReactNode; className?: string; style?: React.CSSProperties }) {
  return <div className={`panel ${className}`} style={style}>{children}</div>;
}

export function Tabs({ tabs, value, onChange, className = "" }: { tabs: { id: string; label: string; icon?: string; badge?: number }[]; value: string; onChange: (v: string) => void; className?: string }) {
  return (
    <div className={`scroll-x flex gap-1.5 pb-1 ${className}`}>
      {tabs.map((t) => (
        <button key={t.id} className={`tab relative ${value === t.id ? "tab-active" : ""}`} onClick={() => { audio.sfx("click"); onChange(t.id); }} onMouseEnter={() => audio.sfx("hover")}>
          {t.icon && <Icon n={t.icon} size={16} />}{t.label}{!!t.badge && <span className="dot">{t.badge}</span>}
        </button>
      ))}
    </div>
  );
}

export function Header({ title, icon, onBack, right, sub }: { title: string; icon?: string; onBack?: () => void; right?: ReactNode; sub?: string }) {
  const back = useStore((s) => s.back);
  return (
    <div className="flex items-center gap-3 pb-2">
      <Btn variant="ghost" size="icon" sfx="back" onClick={onBack ?? back} aria-label="Voltar"><Icon n="back" size={22} /></Btn>
      <div className="min-w-0 flex-1">
        <div className="title flex items-center gap-2 text-xl sm:text-2xl">{icon && <Icon n={icon} size={24} className="text-cyan-300" />}{title}</div>
        {sub && <div className="truncate text-xs text-[var(--dim)]">{sub}</div>}
      </div>
      {right}
    </div>
  );
}

export function RarityBadge({ r }: { r: Rarity }) {
  const c = RARITIES[r];
  return <span className="chip" style={{ color: c.color, borderColor: c.color + "88", background: c.color + "18" }}>{c.label}</span>;
}

export function Price({ cur, amount, big = false, strike }: { cur: "coins" | "gems"; amount: number; big?: boolean; strike?: number }) {
  return (
    <span className={`inline-flex items-center gap-1 font-black ${big ? "text-lg" : "text-sm"}`}>
      <Icon n={cur === "coins" ? "coin" : "gem"} size={big ? 22 : 17} />
      {strike ? <s className="text-xs font-semibold text-[var(--dim)]">{fmt(strike)}</s> : null}
      <span className={cur === "coins" ? "text-amber-300" : "text-cyan-300"}>{fmt(amount)}</span>
    </span>
  );
}

export function Pill({ icon, value, onClick, attn }: { icon: string; value: number | string; onClick?: () => void; attn?: boolean }) {
  const [shown, setShown] = useState(value);
  useEffect(() => {
    if (typeof value !== "number" || typeof shown !== "number") { setShown(value); return; }
    let raf = 0; const from = shown, t0 = performance.now();
    const tick = (t: number) => { const k = Math.min(1, (t - t0) / 600); setShown(Math.round(from + (value - from) * (1 - Math.pow(1 - k, 3)))); if (k < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <button className={`pill ${attn ? "attn" : ""}`} onClick={onClick} style={{ cursor: onClick ? "pointer" : "default" }}>
      <Icon n={icon} size={24} /><span className="min-w-[2.5ch] text-right tabular-nums">{typeof shown === "number" ? fmt(shown) : shown}</span>
      {onClick && <Icon n="plus" size={14} className="text-emerald-300" />}
    </button>
  );
}

export function Bar({ value, max, className = "" }: { value: number; max: number; className?: string }) {
  return <div className={`bar ${className}`}><i style={{ width: `${Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100))}%` }} /></div>;
}

export function Avatar({ photo, name, size = 48, frame, level }: { photo?: string; name: string; size?: number; frame?: [string, string, string]; level?: number }) {
  const ring = frame ? `conic-gradient(from 0deg, ${frame[0]}, ${frame[1]}, ${frame[2]}, ${frame[0]})` : "linear-gradient(135deg,#22d3ee,#6366f1)";
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <div className="absolute inset-0 rounded-full" style={{ background: ring, padding: Math.max(2, size * 0.06), animation: frame ? "spin 6s linear infinite" : undefined }}><div className="h-full w-full rounded-full bg-[#0b1030]" /></div>
      <div className="absolute rounded-full overflow-hidden bg-gradient-to-br from-indigo-600 to-fuchsia-600 grid place-items-center font-black text-white" style={{ inset: Math.max(3, size * 0.09), fontSize: size * 0.4 }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {photo ? <img src={photo} alt="" className="h-full w-full object-cover" referrerPolicy="no-referrer" /> : (name || "?").slice(0, 1).toUpperCase()}
      </div>
      {level !== undefined && <div className="absolute -bottom-1 -right-1 grid place-items-center rounded-full bg-amber-400 px-1.5 text-[0.65rem] font-black text-amber-950 ring-2 ring-[#0b1030]">{level}</div>}
    </div>
  );
}

export function Modal({ children, onClose, wide = false, title }: { children: ReactNode; onClose?: () => void; wide?: boolean; title?: string }) {
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === "Escape" && onClose?.(); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);
  return (
    <div className="modal-back" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose?.(); }}>
      <div className="modal panel-solid" style={{ width: wide ? "min(100%, 980px)" : undefined }}>
        <div className="flex items-center gap-2 border-b border-[var(--line)] px-4 py-3">
          <div className="title flex-1 text-lg">{title}</div>
          {onClose && <Btn variant="ghost" size="icon" sfx="back" onClick={onClose} aria-label="Fechar"><Icon n="x" size={18} /></Btn>}
        </div>
        <div className="scroll-y min-h-0 flex-1 p-4">{children}</div>
      </div>
    </div>
  );
}

export function Toasts() {
  const toasts = useStore((s) => s.toasts), dismiss = useStore((s) => s.dismissToast);
  return (
    <div className="pointer-events-none fixed right-3 top-3 z-[80] flex w-[min(92vw,340px)] flex-col gap-2" style={{ top: "calc(var(--safe-t) + 12px)" }}>
      {toasts.map((t) => (
        <div key={t.id} onClick={() => dismiss(t.id)} className="toast pointer-events-auto flex cursor-pointer items-center gap-3 rounded-2xl border px-4 py-3 font-bold shadow-2xl backdrop-blur"
          style={{ background: t.kind === "err" ? "rgba(127,29,29,.92)" : t.kind === "ok" ? "rgba(6,78,59,.92)" : t.kind === "reward" ? "linear-gradient(90deg,rgba(120,53,15,.95),rgba(88,28,135,.95))" : "rgba(17,26,61,.95)", borderColor: t.kind === "err" ? "#f87171" : t.kind === "ok" ? "#34d399" : t.kind === "reward" ? "#fbbf24" : "#6366f1" }}>
          <Icon n={t.icon || (t.kind === "err" ? "x" : t.kind === "ok" ? "check" : t.kind === "reward" ? "gift" : "info")} size={22} />
          <span className="text-sm leading-snug">{t.msg}</span>
        </div>
      ))}
    </div>
  );
}

export function ConfirmHost() {
  const c = useStore((s) => s.confirm), close = useStore((s) => s.closeConfirm);
  const [busy, setBusy] = useState(false);
  if (!c) return null;
  return (
    <div className="modal-back" style={{ zIndex: 70 }}>
      <div className="modal panel-solid" style={{ width: "min(100%, 440px)" }}>
        <div className="p-5">
          <div className="title mb-2 text-xl">{c.title}</div>
          <p className="mb-3 text-sm text-[var(--dim)] leading-relaxed">{c.body}</p>
          {c.cost && <div className="mb-4 flex items-center justify-between rounded-xl bg-black/30 px-4 py-3"><span className="text-sm font-bold">Custo</span><Price cur={c.cost.cur} amount={c.cost.amount} big /></div>}
          <div className="flex justify-end gap-2">
            <Btn variant="ghost" sfx="back" disabled={busy} onClick={close}>Cancelar</Btn>
            <Btn variant={c.danger ? "danger" : "green"} disabled={busy} onClick={async () => { setBusy(true); try { await c.onConfirm(); } finally { setBusy(false); close(); } }}>
              {busy ? <Icon n="refresh" className="spin" size={18} /> : null}{c.confirmLabel || "Confirmar"}
            </Btn>
          </div>
        </div>
      </div>
    </div>
  );
}

export function Notice({ kind = "info", children }: { kind?: "info" | "warn" | "err"; children: ReactNode }) {
  const col = kind === "err" ? "#f87171" : kind === "warn" ? "#fbbf24" : "#22d3ee";
  return <div className="flex items-start gap-2 rounded-xl border px-3 py-2 text-sm" style={{ borderColor: col + "77", background: col + "14" }}><Icon n={kind === "info" ? "info" : "bell"} size={18} className="mt-0.5 shrink-0" /><div>{children}</div></div>;
}

export function Empty({ icon = "info", text }: { icon?: string; text: string }) {
  return <div className="grid place-items-center gap-2 py-10 text-center text-[var(--dim)]"><Icon n={icon} size={36} />{text}</div>;
}

export function useCountdown(msFn: () => number) {
  const [ms, setMs] = useState(msFn());
  useEffect(() => { const t = setInterval(() => setMs(msFn()), 1000); return () => clearInterval(t); }, [msFn]);
  return ms;
}
