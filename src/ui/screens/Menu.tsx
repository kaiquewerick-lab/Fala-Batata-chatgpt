"use client";
import { useEffect, useMemo, useState } from "react";
import { DEFAULT_LOADOUT, ITEM_BY_ID, RARITIES } from "@/game/catalog";
import { PASS_TIERS, PASS_XP } from "@/game/progression";
import { resolveLook } from "@/engine/look";
import { flushQueue } from "@/lib/progress";
import { refreshState } from "@/lib/api";
import { useSocial } from "@/lib/social";
import { useStore, type Screen } from "@/lib/store";
import { useT } from "@/lib/i18n";
import { DiscViewer } from "../DiscView";
import { Icon } from "../Icons";
import { Avatar, Bar, Btn, Modal, Pill } from "../kit";
import { DailyModal } from "./Quests";

function MenuBtn({ icon, label, sub, onClick, variant, badge, big }: { icon: string; label: string; sub?: string; onClick: () => void; variant: string; badge?: number; big?: boolean }) {
  return (
    <Btn variant={variant} onClick={onClick} className={`relative w-full !justify-start gap-3 text-left ${big ? "!py-4 text-xl" : "!py-2.5 text-base"}`}>
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-black/25"><Icon n={icon} size={big ? 26 : 22} /></span>
      <span className="min-w-0 flex-1"><span className="block truncate uppercase italic">{label}</span>{sub && <span className="block truncate text-[0.7rem] font-semibold normal-case not-italic opacity-80">{sub}</span>}</span>
      {!!badge && <span className="dot !right-2 !top-2">{badge}</span>}
    </Btn>
  );
}

export default function Menu() {
  const t = useT();
  const { server, user, guest, go, netOnline, rtdb, pending, serverStatus } = useStore();
  const social = useSocial();
  const [bell, setBell] = useState(false), [daily, setDaily] = useState(false);
  const loadout = server?.loadout ?? DEFAULT_LOADOUT, look = resolveLook(loadout), disc = ITEM_BY_ID[loadout.disc], p = server?.player;

  const notes = useMemo(() => {
    const n: { icon: string; text: string; go: () => void }[] = [];
    if (!server) return n;
    if (!server.daily.claimedToday) n.push({ icon: "gift", text: "Recompensa de login diária disponível!", go: () => setDaily(true) });
    const q = [...server.quests.daily, ...server.quests.weekly].filter((x) => x.progress >= x.target && !x.claimed).length;
    if (q) n.push({ icon: "quests", text: `${q} missão(ões) pronta(s) para resgatar`, go: () => { useStore.getState().setTab("quests", "daily"); go("quests"); } });
    const a = server.achievements.filter((x) => x.progress >= x.target && !x.claimed).length;
    if (a) n.push({ icon: "trophy", text: `${a} conquista(s) para resgatar`, go: () => { useStore.getState().setTab("quests", "ach"); go("quests"); } });
    const tier = Math.min(PASS_TIERS, Math.floor(server.pass.xp / PASS_XP));
    const freeClaimed = server.pass.claimed.filter((c) => c.endsWith(":free")).length;
    if (tier > freeClaimed) n.push({ icon: "star", text: "Recompensas do Passe de Temporada disponíveis", go: () => { useStore.getState().setTab("quests", "pass"); go("quests"); } });
    if (server.event.prevPoints >= 5 && !server.event.prevClaimed) n.push({ icon: "trophy", text: "Prêmio do evento semanal anterior disponível", go: () => { useStore.getState().setTab("quests", "event"); go("quests"); } });
    server.invites.forEach((i) => n.push({ icon: "shield", text: `Convite do clube ${i.name}`, go: () => go("clubs") }));
    return n;
  }, [server, go]);
  const socialNotes = [...social.requests.map((r) => ({ icon: "users", text: `${r.fromName} enviou um pedido de amizade`, go: () => go("profile") })), ...social.invites.map((i) => ({ icon: "mail", text: `${i.fromName} convidou você para uma sala`, go: () => go("online") }))];
  const all = [...notes, ...socialNotes, ...(pending ? [{ icon: "cloud", text: `${pending} partida(s) offline aguardando sincronização`, go: () => { void flushQueue().then(() => refreshState()); } }] : [])];

  useEffect(() => { if (server && !server.daily.claimedToday && !sessionStorage.getItem("bb_daily_shown")) { sessionStorage.setItem("bb_daily_shown", "1"); setTimeout(() => setDaily(true), 600); } }, [server]);
  const nav = (s: Screen) => () => go(s);
  const claimables = server ? [...server.quests.daily, ...server.quests.weekly].filter((x) => x.progress >= x.target && !x.claimed).length : 0;
  const connLabel = !user ? (guest ? "Convidado (offline)" : "Sem conta") : !netOnline ? "Sem internet" : serverStatus === "error" ? "Servidor indisponível" : rtdb ? "Online" : "Conectando…";
  const connColor = !user ? "#fbbf24" : !netOnline || serverStatus === "error" ? "#f87171" : rtdb ? "#4ade80" : "#fbbf24";

  return (
    <div className="screen">
      <div className="absolute inset-0 -z-0 opacity-30" style={{ backgroundImage: "url(/images/menu.jpg)", backgroundSize: "cover", backgroundPosition: "center" }} />
      <div className="relative z-10 flex items-center gap-2 pb-2 sm:gap-3">
        {p ? (
          <button className="flex min-w-0 items-center gap-2 rounded-2xl bg-black/25 py-1 pl-1 pr-3 text-left hover:bg-black/40" onClick={nav("profile")}>
            <Avatar photo={p.photo} name={p.name} size={46} level={p.levelInfo.level} frame={ITEM_BY_ID[loadout.frame]?.special?.pal} />
            <div className="min-w-0"><div className="truncate text-sm font-black">{p.name}</div><div className="w-24 sm:w-36"><Bar value={p.levelInfo.into} max={p.levelInfo.need} /></div><div className="text-[0.62rem] text-[var(--dim)]">{p.levelInfo.into}/{p.levelInfo.need} XP • {p.leagueInfo.label}</div></div>
          </button>
        ) : (
          <Btn variant="primary" onClick={nav("auth")}><Icon n="user" size={18} /> {t("Entrar")}</Btn>
        )}
        <div className="flex-1" />
        {p && <><Pill icon="coin" value={p.coins} onClick={nav("shop")} /><Pill icon="gem" value={p.gems} onClick={nav("shop")} /></>}
        <div className="relative"><Btn variant="ghost" size="icon" onClick={() => setBell(true)} aria-label="Notificações"><Icon n="bell" size={22} /></Btn>{all.length > 0 && <span className="dot">{all.length}</span>}</div>
        <Btn variant="ghost" size="icon" onClick={nav("settings")} aria-label="Configurações"><Icon n="settings" size={22} /></Btn>
      </div>

      <div className="relative z-10 grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-y-auto md:grid-cols-[1fr_1.15fr_1fr] md:overflow-visible">
        <div className="stagger flex flex-col justify-center gap-2.5">
          <MenuBtn big variant="primary" icon="globe" label={t("Jogar Online")} sub="Ranqueada, salas e amigos" onClick={nav("online")} />
          <MenuBtn big variant="green" icon="bot" label={t("Jogar Offline")} sub="Bots, copas e desafios" onClick={nav("offline")} />
          <MenuBtn variant="pink" icon="trophy" label={t("Competições")} sub="Ligas, rankings e eventos" onClick={nav("competitions")} />
          <MenuBtn variant="" icon="shield" label={t("Clubes")} sub={server?.club ? server.club.name : "Funde ou entre em um clube"} onClick={nav("clubs")} badge={server?.invites.length} />
        </div>

        <div className="relative flex min-h-[260px] flex-col items-center justify-center md:min-h-0">
          <div className="pointer-events-none absolute inset-0 rounded-[40px]" style={{ background: `radial-gradient(circle at 50% 45%, ${RARITIES[disc?.rarity ?? "common"].color}33, transparent 65%)` }} />
          <div className="relative w-full flex-1" style={{ minHeight: 220 }}><div className="absolute inset-0"><DiscViewer design={look.design} acc={look.acc} height="100%" /></div></div>
          <div className="mt-2 text-center"><div className="title text-xl sm:text-2xl">{disc?.name ?? "Disco"}</div><div className="rar-tag" style={{ ["--rc" as string]: RARITIES[disc?.rarity ?? "common"].color }}>{RARITIES[disc?.rarity ?? "common"].label}{look.acc ? ` • ${ITEM_BY_ID[loadout.accessory]?.name}` : ""}</div></div>
          <div className="mt-1 flex gap-2"><Btn size="sm" variant="ghost" onClick={nav("inventory")}><Icon n="disc" size={16} /> Trocar disco</Btn><Btn size="sm" variant="ghost" onClick={nav("shop")}><Icon n="shop" size={16} /> Ver loja</Btn></div>
        </div>

        <div className="stagger flex flex-col justify-center gap-2.5">
          <MenuBtn variant="gold" icon="shop" label={t("Loja")} sub="Ofertas do dia e pacotes" onClick={nav("shop")} />
          <MenuBtn variant="" icon="bag" label={t("Inventário")} sub="Equipe e personalize" onClick={nav("inventory")} />
          <MenuBtn variant="" icon="quests" label={t("Missões")} sub="Diárias, semanais e conquistas" onClick={() => { useStore.getState().setTab("quests", "daily"); go("quests"); }} badge={claimables} />
          <MenuBtn variant="pink" icon="gift" label={t("Recompensas")} sub="Login diário e Passe" onClick={() => { useStore.getState().setTab("quests", "pass"); go("quests"); }} badge={server && !server.daily.claimedToday ? 1 : 0} />
          <MenuBtn variant="" icon="user" label={t("Perfil")} sub="Estatísticas e amigos" onClick={nav("profile")} badge={social.requests.length} />
        </div>
      </div>

      <div className="relative z-10 flex items-center justify-between gap-2 pt-2 text-xs">
        <button className="chip" onClick={nav("status")} title="Diagnóstico de conexão"><span className="inline-block h-2 w-2 rounded-full" style={{ background: connColor, boxShadow: `0 0 8px ${connColor}` }} />{connLabel}</button>
        {pending > 0 && <Btn size="sm" variant="gold" onClick={() => { void flushQueue().then(() => refreshState()); }}><Icon n="cloud" size={14} /> Sincronizar ({pending})</Btn>}
        <span className="text-[var(--dim)]">Beatball Ultimate v1.0</span>
      </div>

      {bell && (
        <Modal title="Notificações" onClose={() => setBell(false)}>
          {all.length === 0 ? <div className="py-8 text-center text-[var(--dim)]">Nada novo por aqui.</div> : <div className="flex flex-col gap-2">{all.map((n, i) => (
            <button key={i} className="panel flex items-center gap-3 p-3 text-left hover:brightness-125" onClick={() => { setBell(false); n.go(); }}><Icon n={n.icon} size={22} className="text-cyan-300" /><span className="text-sm font-bold">{n.text}</span></button>
          ))}</div>}
        </Modal>
      )}
      {daily && <DailyModal onClose={() => setDaily(false)} />}
    </div>
  );
}
