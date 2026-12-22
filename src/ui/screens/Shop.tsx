"use client";
import { useMemo, useState } from "react";
import {
  BUNDLES, CATS, ITEMS, ITEM_BY_ID, RARITIES, bundleItems, bundlePrice, dailyOffers, discounted, isAvailable, isConsumable, specialOffers, type Bundle, type Cat, type Item, type Rarity,
} from "@/game/catalog";
import { fmt, msToNextDay, msToNextWeek, fmtTime } from "@/game/util";
import { buyBundle, buyItem, equipItem, isEquipped } from "@/lib/actions";
import { useStore } from "@/lib/store";
import { useT } from "@/lib/i18n";
import { Icon } from "../Icons";
import { ItemCard, ItemThumb, PreviewModal } from "../ItemViews";
import { Btn, Header, Modal, Notice, Pill, Price, Tabs, useCountdown } from "../kit";

type Prev = { item: Item; offerKey?: string; discount?: number } | null;

export default function Shop() {
  const t = useT();
  const { server, user, go } = useStore();
  const tab = useStore((s) => s.tab.shop ?? "offers"), setTab = useStore((s) => s.setTab);
  const [prev, setPrev] = useState<Prev>(null), [bundle, setBundle] = useState<Bundle | null>(null);
  const [q, setQ] = useState(""), [rar, setRar] = useState<"all" | Rarity>("all"), [sort, setSort] = useState("rarity"), [hideOwned, setHideOwned] = useState(false);
  const owned = useMemo(() => new Set(server?.inventory ?? []), [server]);
  const dayMs = useCountdown(msToNextDay), weekMs = useCountdown(msToNextWeek);
  const offers = useMemo(() => dailyOffers(), []), specials = useMemo(() => specialOffers(), []);
  const loadout = server?.loadout;

  const list = useMemo(() => {
    if (tab === "offers" || tab === "bundles") return [];
    let l = ITEMS.filter((i) => i.cat === (tab as Cat) && isAvailable(i));
    if (q) l = l.filter((i) => i.name.toLowerCase().includes(q.toLowerCase()));
    if (rar !== "all") l = l.filter((i) => i.rarity === rar);
    if (hideOwned) l = l.filter((i) => !owned.has(i.id) || isConsumable(i));
    l.sort((a, b) => sort === "price" ? a.price * (a.cur === "gems" ? 40 : 1) - b.price * (b.cur === "gems" ? 40 : 1) : sort === "name" ? a.name.localeCompare(b.name) : RARITIES[b.rarity].order - RARITIES[a.rarity].order || a.price - b.price);
    return l;
  }, [tab, q, rar, sort, hideOwned, owned]);

  const act = (item: Item, offerKey?: string, discount?: number) => {
    const price = discount ? discounted(item.price, discount) : item.price;
    const has = owned.has(item.id) && !isConsumable(item);
    if (has) return void equipItem(item);
    buyItem(item, price, offerKey);
  };
  const card = (item: Item, offerKey?: string, discount?: number, tag?: string) => {
    const has = owned.has(item.id) && !isConsumable(item);
    return <ItemCard key={item.id + (offerKey ?? "")} item={item} owned={has} equipped={isEquipped(loadout, item)} price={discount ? discounted(item.price, discount) : item.price} strike={discount ? item.price : undefined} tag={tag}
      onPreview={() => setPrev({ item, offerKey, discount })} onAction={() => act(item, offerKey, discount)} actionLabel={has ? (isEquipped(loadout, item) ? "✓" : t("Equipar")) : t("Comprar")} />;
  };

  return (
    <div className="screen">
      <Header title={t("Loja")} icon="shop" right={server ? <div className="flex gap-2"><Pill icon="coin" value={server.player.coins} /><Pill icon="gem" value={server.player.gems} /></div> : <Btn variant="primary" onClick={() => go("auth")}>{t("Entrar")}</Btn>} />
      {!user && <Notice kind="warn">Você pode visualizar tudo, mas precisa entrar na sua conta para comprar. Compras são validadas no servidor.</Notice>}
      <Tabs className="mt-2" value={tab} onChange={(v) => setTab("shop", v)} tabs={[{ id: "offers", label: "Ofertas", icon: "burst" }, { id: "bundles", label: t("Pacotes"), icon: "gift" }, ...CATS.map((c) => ({ id: c.id, label: t(c.label), icon: c.icon }))]} />
      <div className="scroll-y mt-2 min-h-0 flex-1 pb-4">
        {tab === "offers" && (
          <div className="flex flex-col gap-5">
            <section>
              <div className="mb-2 flex items-center justify-between"><div className="title text-lg">{t("Ofertas do Dia")}</div><span className="chip"><Icon n="clock" size={13} /> renova em {fmtTime(dayMs)}</span></div>
              <div className="stagger grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">{offers.map((o) => card(ITEM_BY_ID[o.itemId], o.key, o.discount, `-${o.discount}%`))}</div>
            </section>
            <section>
              <div className="mb-2 flex items-center justify-between"><div className="title text-lg">{t("Ofertas Especiais")} • {t("Itens Limitados")}</div><span className="chip text-rose-300"><Icon n="clock" size={13} /> sai da loja em {fmtTime(weekMs)}</span></div>
              <div className="stagger grid grid-cols-2 gap-3 sm:grid-cols-4">{specials.map((o) => card(ITEM_BY_ID[o.itemId], o.key, o.discount, "LIMITADO"))}</div>
            </section>
            <section>
              <div className="mb-2 title text-lg">{t("Pacotes")} temáticos</div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">{BUNDLES.map((b) => <BundleCard key={b.id} b={b} owned={owned} onOpen={() => setBundle(b)} />)}</div>
            </section>
          </div>
        )}
        {tab === "bundles" && <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">{BUNDLES.map((b) => <BundleCard key={b.id} b={b} owned={owned} onOpen={() => setBundle(b)} />)}</div>}
        {tab !== "offers" && tab !== "bundles" && (
          <>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <input className="input !w-44 !py-1.5" placeholder="Buscar…" value={q} onChange={(e) => setQ(e.target.value)} />
              <select className="input !w-36 !py-1.5" value={rar} onChange={(e) => setRar(e.target.value as Rarity | "all")}><option value="all">Todas raridades</option>{(Object.keys(RARITIES) as Rarity[]).filter((r) => r !== "exclusive").map((r) => <option key={r} value={r}>{RARITIES[r].label}</option>)}</select>
              <select className="input !w-36 !py-1.5" value={sort} onChange={(e) => setSort(e.target.value)}><option value="rarity">Raridade</option><option value="price">Preço</option><option value="name">Nome</option></select>
              <label className="flex items-center gap-1.5 text-sm"><input type="checkbox" checked={hideOwned} onChange={(e) => setHideOwned(e.target.checked)} /> Ocultar que já tenho</label>
              <span className="ml-auto text-xs text-[var(--dim)]">{list.length} itens</span>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6">{list.map((i) => card(i))}</div>
          </>
        )}
      </div>
      {prev && (
        <PreviewModal item={prev.item} discount={prev.discount} onClose={() => setPrev(null)}
          footer={<>{owned.has(prev.item.id) && !isConsumable(prev.item) ? (prev.item.cat !== "special" || prev.item.special?.kind !== "boost") && <Btn variant="primary" onClick={() => { void equipItem(prev.item); setPrev(null); }}>{t("Equipar")}</Btn>
            : isAvailable(prev.item) ? <Btn variant="green" onClick={() => { const p = prev; setPrev(null); act(p.item, p.offerKey, p.discount); }}>{t("Comprar")}</Btn> : null}<Btn variant="ghost" onClick={() => setPrev(null)}>Fechar</Btn></>} />
      )}
      {bundle && (
        <Modal title={bundle.name} onClose={() => setBundle(null)}>
          <p className="mb-3 text-sm text-[var(--dim)]">{bundle.desc}</p>
          <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-3">{bundleItems(bundle).map((i) => (
            <button key={i.id} className="card" style={{ ["--rc" as string]: RARITIES[i.rarity].color }} onClick={() => { setBundle(null); setPrev({ item: i }); }}><div className="thumb"><ItemThumb item={i} loadout={loadout} /></div><div className="truncate text-sm font-black">{i.name}</div><div className="text-xs text-emerald-300">{owned.has(i.id) ? "Você já tem" : <Price cur={i.cur} amount={i.price} />}</div></button>
          ))}</div>
          <div className="flex items-center justify-between"><Price cur="gems" amount={bundlePrice(bundle, owned)} big /><Btn variant="green" disabled={bundlePrice(bundle, owned) <= 0} onClick={() => { const b = bundle; setBundle(null); buyBundle(b, bundlePrice(b, owned)); }}>{bundlePrice(bundle, owned) <= 0 ? "Completo" : "Comprar pacote (-30%)"}</Btn></div>
        </Modal>
      )}
    </div>
  );
}

function BundleCard({ b, owned, onOpen }: { b: Bundle; owned: Set<string>; onOpen: () => void }) {
  const items = bundleItems(b), price = bundlePrice(b, owned), full = items.reduce((s, i) => s + (i.cur === "gems" ? i.price : Math.ceil(i.price / 40)), 0);
  return (
    <div className="relative cursor-pointer overflow-hidden rounded-2xl border border-white/20 p-3 transition hover:-translate-y-1 hover:brightness-110" style={{ background: `linear-gradient(135deg, ${b.color[0]}55, ${b.color[1]}55), #0b1030` }} onClick={onOpen}>
      <div className="title text-lg">{b.name}</div><div className="mb-2 text-xs text-white/70">{b.desc}</div>
      <div className="mb-2 flex -space-x-2">{items.slice(0, 5).map((i) => <div key={i.id} className="grid h-11 w-11 place-items-center overflow-hidden rounded-full border-2 border-white/30 bg-black/50 text-xl">{i.cat === "emote" ? i.emote!.glyph : <Icon n={i.cat === "disc" ? "disc" : i.cat === "goalfx" ? "burst" : i.cat === "trail" ? "trail" : i.cat === "accessory" ? "crown" : i.cat === "celebration" ? "dance" : "gift"} size={20} />}</div>)}</div>
      <div className="flex items-center justify-between"><div>{price > 0 ? <><Price cur="gems" amount={price} strike={full} /><div className="text-[0.65rem] font-bold text-emerald-300">-30% • {items.length} itens</div></> : <span className="text-sm font-bold text-emerald-300">Completo ✓</span>}</div><Btn size="sm" variant="primary"><Icon n="eye" size={14} /> Ver</Btn></div>
      <span className="absolute right-2 top-2 chip bg-black/40 text-[0.6rem]">PACOTE • {fmt(items.length)} itens</span>
    </div>
  );
}
