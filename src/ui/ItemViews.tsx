"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ITEM_BY_ID, RARITIES, DEFAULT_LOADOUT, discounted, type Item, type Loadout } from "@/game/catalog";
import { drawTrail } from "@/engine/discArt";
import { FX_DURATION, drawGoalFx } from "@/engine/fx";
import { resolveLook } from "@/engine/look";
import { useStore } from "@/lib/store";
import { DiscCanvas, DiscViewer } from "./DiscView";
import { Stage } from "./Stage";
import { Icon } from "./Icons";
import { Avatar, Btn, Modal, Price, RarityBadge } from "./kit";

function FxThumb({ item, hover }: { item: Item; hover: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!, dpr = Math.min(2, window.devicePixelRatio || 1), w = 220, h = 160;
    c.width = w * dpr; c.height = h * dpr; const ctx = c.getContext("2d")!, fx = item.fx!;
    const still = fx.kind === "lightning" ? 0.12 : fx.kind === "beam" ? 0.2 : fx.kind === "shockwave" ? 0.2 : 0.3;
    let raf = 0, t0 = performance.now();
    const draw = (p: number) => { ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h); ctx.fillStyle = "rgba(0,0,0,.25)"; ctx.fillRect(0, h * 0.8, w, h * 0.2); drawGoalFx(ctx, fx.kind, fx.pal, p, w * 0.45, h * 0.8, w / 900, -1, w, h); };
    if (hover) { const loop = (n: number) => { draw(((n - t0) / 1000 / FX_DURATION) % 1); raf = requestAnimationFrame(loop); }; raf = requestAnimationFrame(loop); } else draw(still);
    return () => cancelAnimationFrame(raf);
  }, [item, hover]);
  return <canvas ref={ref} style={{ width: "100%", height: "100%" }} />;
}
function TrailThumb({ item, hover }: { item: Item; hover: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!, dpr = Math.min(2, window.devicePixelRatio || 1), w = 220, h = 160;
    c.width = w * dpr; c.height = h * dpr; const ctx = c.getContext("2d")!, tr = item.trail!;
    let raf = 0; const t0 = performance.now();
    const draw = (t: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
      const pts = Array.from({ length: 30 }, (_, i) => ({ x: 20 + i * 5.6 + Math.sin(t) * 3, y: h / 2 + Math.sin(i * 0.28 + t * 2) * 30 }));
      drawTrail(ctx, tr.kind, tr.pal, pts, 14, t);
      const e = pts[pts.length - 1]; ctx.fillStyle = tr.pal[0]; ctx.beginPath(); ctx.ellipse(e.x, e.y, 14, 10, 0, 0, 7); ctx.fill(); ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.stroke();
    };
    if (hover) { const loop = (n: number) => { draw((n - t0) / 1000); raf = requestAnimationFrame(loop); }; raf = requestAnimationFrame(loop); } else draw(1.2);
    return () => cancelAnimationFrame(raf);
  }, [item, hover]);
  return <canvas ref={ref} style={{ width: "100%", height: "100%" }} />;
}

export function ItemThumb({ item, hover = false, loadout }: { item: Item; hover?: boolean; loadout?: Loadout | null }) {
  const base = ITEM_BY_ID[(loadout ?? DEFAULT_LOADOUT).disc]?.disc ?? ITEM_BY_ID[DEFAULT_LOADOUT.disc].disc!;
  switch (item.cat) {
    case "disc": return <DiscCanvas design={item.disc!} size={132} animate={hover} />;
    case "goalfx": return <FxThumb item={item} hover={hover} />;
    case "trail": return <TrailThumb item={item} hover={hover} />;
    case "accessory": return <DiscCanvas design={base} size={132} animate={hover} acc={item.acc} />;
    case "celebration": return <div className="grid place-items-center"><div className="float" style={{ color: RARITIES[item.rarity].color }}><Icon n="dance" size={56} /></div></div>;
    case "emote": return <div className="pop text-6xl drop-shadow-[0_6px_10px_rgba(0,0,0,.5)]">{item.emote!.glyph}</div>;
    case "special":
      if (item.special!.kind === "frame") return <Avatar name="B" size={76} frame={item.special!.pal} />;
      if (item.special!.kind === "title") return <div className="rounded-xl border border-amber-300/60 bg-amber-300/10 px-3 py-1.5 text-center font-black uppercase italic text-amber-200">{item.special!.value}</div>;
      return <div className="grid place-items-center text-amber-300"><Icon n="bolt" size={56} /><span className="text-xs font-black">×1.5 • {item.special!.charges} partidas</span></div>;
  }
}

export function ItemCard({ item, owned, equipped, price, strike, tag, onPreview, onAction, actionLabel, disabled }: {
  item: Item; owned?: boolean; equipped?: boolean; price?: number; strike?: number; tag?: string; onPreview: () => void; onAction?: () => void; actionLabel?: string; disabled?: boolean;
}) {
  const [hover, setHover] = useState(false);
  const loadout = useStore((s) => s.server?.loadout);
  return (
    <div className={`card ${item.rarity}`} style={{ ["--rc" as string]: RARITIES[item.rarity].color }} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)} onClick={onPreview}>
      <div className="thumb"><ItemThumb item={item} hover={hover} loadout={loadout} />
        {tag && <span className="absolute left-1.5 top-1.5 z-[3] rounded-md bg-rose-500 px-1.5 py-0.5 text-[0.62rem] font-black uppercase text-white">{tag}</span>}
        {owned && <span className="absolute right-1.5 top-1.5 z-[3] grid h-6 w-6 place-items-center rounded-full bg-emerald-500 text-white"><Icon n="check" size={14} stroke={3} /></span>}
        {item.limited && <span className="absolute bottom-1.5 left-1.5 z-[3] chip bg-black/50 text-[0.6rem] text-rose-300"><Icon n="clock" size={11} /> LIMITADO</span>}
      </div>
      <div className="rar-tag">{RARITIES[item.rarity].label}</div>
      <div className="truncate text-[0.95rem] font-black leading-tight" title={item.name}>{item.name}</div>
      <div className="mt-auto flex items-center justify-between gap-1 pt-1">
        {price !== undefined && !owned ? <Price cur={item.cur} amount={price} strike={strike} /> : <span className="text-xs font-bold text-emerald-300">{equipped ? "Equipado" : owned ? "No inventário" : item.rarity === "exclusive" ? "Exclusivo" : ""}</span>}
        <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
          <Btn size="sm" variant="ghost" className="btn-icon" onClick={onPreview} aria-label="Visualizar"><Icon n="eye" size={16} /></Btn>
          {onAction && <Btn size="sm" variant={equipped ? "ghost" : owned ? "primary" : "green"} onClick={onAction} disabled={disabled}>{actionLabel}</Btn>}
        </div>
      </div>
    </div>
  );
}

/** Pré-visualização funcional de qualquer item antes de comprar/equipar. */
export function PreviewModal({ item, onClose, footer, discount }: { item: Item; onClose: () => void; footer?: ReactNode; discount?: number }) {
  const loadout = useStore((s) => s.server?.loadout);
  const look = resolveLook(loadout);
  const price = discount ? discounted(item.price, discount) : item.price;
  let body: ReactNode;
  if (item.cat === "disc") body = <DiscViewer design={item.disc!} acc={look.acc} height={300} />;
  else if (item.cat === "special") {
    body = (
      <div className="grid h-[220px] place-items-center rounded-2xl border border-[var(--line)] bg-black/30">
        {item.special!.kind === "frame" && <Avatar name="B" size={130} frame={item.special!.pal} />}
        {item.special!.kind === "title" && <div className="text-3xl font-black uppercase italic text-amber-200 glow-text">{item.special!.value}</div>}
        {item.special!.kind === "boost" && <div className="text-center text-amber-300"><Icon n="bolt" size={80} /><div className="font-black">×1.5 {item.special!.boost === "coins" ? "moedas" : "XP"} • {item.special!.charges} partidas</div></div>}
      </div>
    );
  } else body = <Stage item={item} loadout={loadout} height={300} />;
  return (
    <Modal onClose={onClose} title={item.name}>
      <div className="flex flex-col gap-3">
        {body}
        <div className="flex flex-wrap items-center gap-2"><RarityBadge r={item.rarity} />{item.limited && <span className="chip text-rose-300"><Icon n="clock" size={12} /> Limitado</span>}<span className="chip">{item.cat === "disc" ? "Disco" : item.cat === "goalfx" ? "Efeito de gol" : item.cat === "trail" ? "Trilha" : item.cat === "accessory" ? "Acessório" : item.cat === "celebration" ? "Animação" : item.cat === "emote" ? "Emote" : "Especial"}</span></div>
        <p className="text-sm text-[var(--dim)]">{item.desc}</p>
        <div className="flex items-center justify-between gap-2">
          {item.price > 0 && item.src === "shop" ? <Price cur={item.cur} amount={price} strike={discount ? item.price : undefined} big /> : <span className="text-sm font-bold text-cyan-300">{item.src === "starter" ? "Item inicial" : item.src === "pass" ? "Recompensa do Passe de Temporada" : item.src === "event" ? "Recompensa de evento" : item.src === "ach" ? "Recompensa de conquista" : ""}</span>}
          <div className="flex gap-2">{footer}</div>
        </div>
      </div>
    </Modal>
  );
}
