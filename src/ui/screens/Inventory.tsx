"use client";
import { useEffect, useMemo, useState } from "react";
import { CATS, COLOR_PRESETS, DEFAULT_LOADOUT, ITEMS, ITEM_BY_ID, RARITIES, isConsumable, type Cat, type Item } from "@/game/catalog";
import { resolveLook } from "@/engine/look";
import { equipItem, isEquipped, saveLoadout, slotFor } from "@/lib/actions";
import { useStore } from "@/lib/store";
import { useT } from "@/lib/i18n";
import { DiscViewer } from "../DiscView";
import { Icon } from "../Icons";
import { ItemCard, PreviewModal } from "../ItemViews";
import { Btn, Header, Notice, Tabs } from "../kit";

export default function Inventory() {
  const t = useT();
  const { server, user, go } = useStore();
  const [cat, setCat] = useState<Cat>("disc"), [prev, setPrev] = useState<Item | null>(null), [slot, setSlot] = useState(0);
  const loadout = server?.loadout ?? DEFAULT_LOADOUT, look = resolveLook(loadout), base = ITEM_BY_ID[loadout.disc]?.disc;
  const [ca, setCa] = useState(loadout.colorA || base?.a || "#2563eb"), [cb, setCb] = useState(loadout.colorB || base?.b || "#93c5fd");
  useEffect(() => { setCa(loadout.colorA || base?.a || "#2563eb"); setCb(loadout.colorB || base?.b || "#93c5fd"); }, [loadout.disc, loadout.colorA, loadout.colorB, base]);
  const owned = useMemo(() => new Set(server?.inventory ?? []), [server]);
  const items = ITEMS.filter((i) => i.cat === cat && owned.has(i.id) && !isConsumable(i)).sort((a, b) => RARITIES[b.rarity].order - RARITIES[a.rarity].order);
  const liveLook = { ...look, design: { ...look.design, a: ca, b: cb } };
  const total = ITEMS.filter((i) => !isConsumable(i)).length;

  if (!user) return (<div className="screen"><Header title={t("Inventário")} icon="bag" /><Notice kind="warn">Entre na sua conta para ver o inventário. <Btn size="sm" variant="primary" onClick={() => go("auth")}>{t("Entrar")}</Btn></Notice></div>);
  const equipLike = (i: Item) => (i.cat === "emote" ? equipItem(i, slot) : equipItem(i));
  return (
    <div className="screen">
      <Header title={t("Inventário")} icon="bag" sub={`${owned.size} de ${total} itens coletados`} />
      <div className="grid min-h-0 flex-1 gap-3 md:grid-cols-[320px_1fr]">
        <div className="panel scroll-y flex flex-col gap-3 p-3">
          <DiscViewer design={liveLook.design} acc={look.acc} height={230} />
          <div className="rounded-xl bg-black/25 p-2.5">
            <div className="mb-1.5 text-xs font-black uppercase text-[var(--dim)]">Cores do disco</div>
            <div className="flex items-center gap-2"><label className="flex items-center gap-1 text-xs">Principal<input type="color" value={ca.slice(0, 7)} onChange={(e) => setCa(e.target.value)} className="h-8 w-10 rounded" /></label><label className="flex items-center gap-1 text-xs">Aro<input type="color" value={cb.slice(0, 7)} onChange={(e) => setCb(e.target.value)} className="h-8 w-10 rounded" /></label></div>
            <div className="mt-2 flex flex-wrap gap-1">{COLOR_PRESETS.map((c) => <button key={c} aria-label={c} className="h-6 w-6 rounded-full border-2 border-white/40" style={{ background: c }} onClick={() => setCa(c)} />)}</div>
            <div className="mt-2 flex gap-2"><Btn size="sm" variant="green" onClick={() => saveLoadout({ ...loadout, colorA: ca, colorB: cb })}>Aplicar cores</Btn><Btn size="sm" variant="ghost" onClick={() => saveLoadout({ ...loadout, colorA: undefined, colorB: undefined })}>Original</Btn></div>
          </div>
          <div className="rounded-xl bg-black/25 p-2.5">
            <div className="mb-1.5 text-xs font-black uppercase text-[var(--dim)]">Slots de emote (toque para escolher)</div>
            <div className="flex gap-2">{loadout.emotes.map((id, i) => (
              <button key={i} onClick={() => { setSlot(i); setCat("emote"); }} className={`grid h-12 w-12 place-items-center rounded-xl border-2 text-2xl ${slot === i ? "border-cyan-300 bg-cyan-300/10" : "border-white/20 bg-black/30"}`}>{ITEM_BY_ID[id]?.emote?.glyph ?? <span className="text-xs text-white/40">{i + 1}</span>}</button>
            ))}</div>
          </div>
          <div className="grid grid-cols-2 gap-1.5 text-xs">{(["trail", "accessory", "celebration", "frame", "title"] as const).map((k) => (
            <div key={k} className="flex items-center justify-between rounded-lg bg-black/25 px-2 py-1.5"><span className="truncate"><b className="text-[var(--dim)]">{k === "trail" ? "Trilha" : k === "accessory" ? "Acessório" : k === "celebration" ? "Animação" : k === "frame" ? "Moldura" : "Título"}:</b> {ITEM_BY_ID[loadout[k]]?.name ?? "—"}</span>{loadout[k] ? <button className="ml-1 text-rose-300" aria-label="Remover" onClick={() => saveLoadout({ ...loadout, [k]: "" })}><Icon n="x" size={14} /></button> : null}</div>
          ))}</div>
        </div>
        <div className="flex min-h-0 flex-col">
          <Tabs value={cat} onChange={(v) => setCat(v as Cat)} tabs={CATS.map((c) => ({ id: c.id, label: t(c.label), icon: c.icon }))} />
          <div className="scroll-y mt-2 min-h-0 flex-1 pb-3">
            {items.length === 0 ? <div className="grid place-items-center gap-3 py-12 text-center text-[var(--dim)]"><Icon n="bag" size={40} />Nenhum item desta categoria ainda.<Btn variant="gold" onClick={() => { useStore.getState().setTab("shop", cat); go("shop"); }}><Icon n="shop" size={16} /> Ir para a loja</Btn></div> :
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">{items.map((i) => (
                <ItemCard key={i.id} item={i} owned equipped={isEquipped(loadout, i)} onPreview={() => setPrev(i)} onAction={() => equipLike(i)} actionLabel={isEquipped(loadout, i) ? (slotFor(i) === "disc" || slotFor(i) === "goalfx" ? "✓" : "Remover") : t("Equipar")} />
              ))}</div>}
          </div>
        </div>
      </div>
      {prev && <PreviewModal item={prev} onClose={() => setPrev(null)} footer={<Btn variant="primary" onClick={() => { equipLike(prev); setPrev(null); }}>{isEquipped(loadout, prev) ? "Remover" : t("Equipar")}</Btn>} />}
    </div>
  );
}
