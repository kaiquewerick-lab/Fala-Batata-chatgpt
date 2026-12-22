"use client";
import { useEffect, useState } from "react";
import { LEAGUES, RP_PER_DIV } from "@/game/progression";
import { fmt, msToNextDay } from "@/game/util";
import { apiGet } from "@/lib/api";
import { useSocial } from "@/lib/social";
import { useStore } from "@/lib/store";
import { useT } from "@/lib/i18n";
import { Icon } from "../Icons";
import { Avatar, Bar, Btn, Empty, Header, Notice, Panel, Tabs } from "../kit";
import { RewardChips } from "./Quests";
import { ClubEmblem } from "./Clubs";

export function LeagueBadge({ idx, label, size = 96 }: { idx: number; label: string; size?: number }) {
  const l = LEAGUES[idx];
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" width={size} height={size}><defs><linearGradient id={`lg${idx}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={l.color} /><stop offset="1" stopColor="#0b1030" /></linearGradient></defs>
        <path d="M50 4 L90 20 V54 C90 76 72 90 50 97 C28 90 10 76 10 54 V20 Z" fill={`url(#lg${idx})`} stroke={l.color} strokeWidth="4" /><path d="M50 18l7 17 18 1-14 12 5 18-16-10-16 10 5-18-14-12 18-1z" fill="#fff" opacity=".85" /></svg>
      <div className="absolute -bottom-2 rounded-full bg-black/70 px-2 py-0.5 text-[0.65rem] font-black uppercase" style={{ color: l.color }}>{label}</div>
    </div>
  );
}

interface Row { rank: number; uid: string; name: string; photo: string; rp: number; level: number; league: string; score: number; region: string }
export default function Competitions() {
  const t = useT();
  const { server, user, go } = useStore();
  const social = useSocial();
  const tab = useStore((s) => s.tab.comp ?? "ranked"), setTab = useStore((s) => s.setTab);
  const [scope, setScope] = useState("global"), [region, setRegion] = useState("BR"), [rows, setRows] = useState<Row[]>([]), [me, setMe] = useState<{ rank: number | null; score: number } | null>(null), [clubRows, setClubRows] = useState<{ id: number; name: string; tag: string; emblem: never; points: number; rank: number; members: number }[]>([]), [loading, setLoading] = useState(false);
  useEffect(() => {
    if (tab !== "rankings" || !user) return;
    setLoading(true);
    const qs = scope === "region" ? `&region=${region}` : scope === "friends" ? `&uids=${social.friends.map((f) => f.uid).join(",")}` : "";
    apiGet(`/api/leaderboard?scope=${scope}${qs}`).then((r) => { if (scope === "clubs") setClubRows(r.rows); else { setRows(r.rows); setMe(r.me); } }).catch(() => { setRows([]); setClubRows([]); }).finally(() => setLoading(false));
  }, [tab, scope, region, user, social.friends]);
  const p = server?.player, li = p?.leagueInfo;
  const daysLeft = (() => { const d = new Date(); const end = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1); return Math.max(0, Math.ceil((end - Date.now() + msToNextDay() * 0) / 86400000)); })();
  return (
    <div className="screen">
      <Header title={t("Competições")} icon="trophy" />
      <Tabs value={tab} onChange={(v) => setTab("comp", v)} tabs={[{ id: "ranked", label: t("Ranqueada"), icon: "swords" }, { id: "rankings", label: "Rankings", icon: "users" }, { id: "season", label: "Temporada", icon: "star" }, { id: "offline", label: "Campeonatos offline", icon: "bot" }]} />
      <div className="scroll-y mt-2 min-h-0 flex-1 pb-3">
        {tab === "ranked" && (!p || !li ? <Notice kind="warn">Entre na sua conta para participar da liga ranqueada. <Btn size="sm" variant="primary" onClick={() => go("auth")}>{t("Entrar")}</Btn></Notice> : (
          <div className="grid gap-3 md:grid-cols-[320px_1fr]">
            <Panel className="flex flex-col items-center gap-3 p-4 text-center"><LeagueBadge idx={li.idx} label={li.label} size={130} /><div className="mt-2 text-3xl font-black">{p.rp} <span className="text-sm text-[var(--dim)]">PR</span></div>
              {li.idx < LEAGUES.length - 1 ? <div className="w-full"><Bar value={li.progress} max={RP_PER_DIV} /><div className="mt-1 text-xs text-[var(--dim)]">{li.progress}/{RP_PER_DIV} para a próxima divisão</div></div> : <div className="text-sm text-amber-300">Divisão máxima!</div>}
              <div className="grid w-full grid-cols-3 gap-2 text-center text-sm"><div className="rounded-lg bg-black/25 p-2"><b className="text-emerald-300">{p.wins}</b><div className="text-[0.6rem] uppercase text-[var(--dim)]">Vitórias</div></div><div className="rounded-lg bg-black/25 p-2"><b className="text-rose-300">{p.losses}</b><div className="text-[0.6rem] uppercase text-[var(--dim)]">Derrotas</div></div><div className="rounded-lg bg-black/25 p-2"><b>{p.draws}</b><div className="text-[0.6rem] uppercase text-[var(--dim)]">Empates</div></div></div>
              <Btn variant="primary" size="lg" className="w-full" onClick={() => { useStore.getState().setTab("online", "quick"); useStore.getState().setTab("online_mode", "ranked"); go("online"); }}><Icon n="swords" size={20} /> Jogar ranqueada</Btn>
              <p className="text-xs text-[var(--dim)]">Vitória: +22 a +30 PR • Derrota: −14 a −18 PR • Resultados só valem quando os dois lados confirmam o placar no servidor.</p></Panel>
            <Panel className="p-4"><div className="title mb-2 text-lg">Escada de ligas</div><div className="grid gap-2">{LEAGUES.map((l, i) => (
              <div key={l.id} className={`flex items-center gap-3 rounded-xl border p-2.5 ${i === li.idx ? "border-cyan-300 bg-cyan-300/10" : "border-[var(--line)] bg-black/20"}`}><div className="grid h-10 w-10 place-items-center rounded-lg font-black" style={{ background: l.color + "33", color: l.color }}>{i + 1}</div><div className="flex-1"><div className="font-black" style={{ color: l.color }}>{l.name}</div><div className="text-xs text-[var(--dim)]">{i < LEAGUES.length - 1 ? `${i * RP_PER_DIV * 3}–${(i + 1) * RP_PER_DIV * 3 - 1} PR • 3 divisões` : `${i * RP_PER_DIV * 3}+ PR`}</div></div><div className="text-right text-xs"><div className="text-[var(--dim)]">Prêmio da temporada</div><RewardChips r={l.reward} /></div></div>))}</div></Panel>
          </div>))}
        {tab === "rankings" && (
          !user ? <Notice kind="warn">Entre para ver os rankings.</Notice> : (
            <div className="flex flex-col gap-3">
              <Tabs value={scope} onChange={setScope} tabs={[{ id: "global", label: t("Ranking global"), icon: "globe" }, { id: "region", label: t("Regional"), icon: "flag" }, { id: "friends", label: t("Amigos"), icon: "users" }, { id: "clubs", label: "Clubes", icon: "shield" }, { id: "event", label: "Evento semanal", icon: "burst" }]} />
              {scope === "region" && <select className="input !w-48" value={region} onChange={(e) => setRegion(e.target.value)}>{["BR", "LATAM", "NA", "EU", "ASIA", "OCE", "AFR"].map((r) => <option key={r}>{r}</option>)}</select>}
              {loading ? <Empty icon="refresh" text="Carregando ranking…" /> : scope === "clubs" ? (clubRows.length === 0 ? <Empty icon="shield" text="Nenhum clube ainda." /> : <div className="flex flex-col gap-1.5">{clubRows.map((c) => <div key={c.id} className="panel flex items-center gap-3 p-2.5"><span className="w-8 text-center font-black text-amber-300">{c.rank}</span><ClubEmblem e={c.emblem} size={38} /><div className="flex-1 truncate font-black">{c.name} <span className="text-xs text-[var(--dim)]">[{c.tag}]</span></div><span className="text-xs text-[var(--dim)]">{c.members} membros</span><span className="font-black">{fmt(c.points)} pts</span></div>)}</div>) :
                rows.length === 0 ? <Empty icon="trophy" text="Ainda não há jogadores neste ranking." /> : (
                  <div className="flex flex-col gap-1.5">{me && me.rank && <div className="chip w-fit">Sua posição: #{me.rank} • {fmt(me.score)} {scope === "event" ? "pts" : "PR"}</div>}{rows.map((r) => (
                    <div key={r.uid} className={`panel flex items-center gap-3 p-2.5 ${r.uid === user.uid ? "!border-cyan-300" : ""}`}><span className="w-8 text-center text-lg font-black" style={{ color: r.rank <= 3 ? ["#fbbf24", "#cbd5e1", "#c2824a"][r.rank - 1] : undefined }}>{r.rank}</span><Avatar photo={r.photo} name={r.name} size={38} level={r.level} /><div className="min-w-0 flex-1"><div className="truncate font-black">{r.name}</div><div className="text-xs text-[var(--dim)]">{r.league} • {r.region}</div></div><div className="text-right font-black">{fmt(r.score)}<div className="text-[0.6rem] uppercase text-[var(--dim)]">{scope === "event" ? "pontos" : "PR"}</div></div></div>))}</div>)}
            </div>)
        )}
        {tab === "season" && (
          <div className="grid gap-3 md:grid-cols-2">
            <Panel className="p-4"><div className="title text-lg">Temporada {server?.pass.season ?? new Date().toISOString().slice(0, 7)}</div><p className="my-2 text-sm text-[var(--dim)]">As temporadas duram um mês. Ao virar a temporada você recebe o prêmio da liga em que terminou e seus pontos de ranking são reduzidos em 40% (redefinição suave). Termina em ~{daysLeft} dia(s).</p>
              <div className="flex gap-2"><Btn variant="pink" onClick={() => { useStore.getState().setTab("quests", "pass"); go("quests"); }}><Icon n="star" size={16} /> Passe de Temporada</Btn><Btn variant="gold" onClick={() => { useStore.getState().setTab("quests", "event"); go("quests"); }}><Icon n="burst" size={16} /> Torneio semanal</Btn></div></Panel>
            <Panel className="p-4"><div className="title mb-2 text-lg">Premiação por liga</div>{LEAGUES.map((l) => <div key={l.id} className="flex items-center justify-between border-b border-white/5 py-1.5 text-sm"><span className="font-black" style={{ color: l.color }}>{l.name}</span><RewardChips r={l.reward} /></div>)}</Panel>
          </div>
        )}
        {tab === "offline" && (
          <div className="grid gap-3 md:grid-cols-3">{[["cup", "Copa Beatball", "8 equipes: fase de grupos, semifinais e final.", "trophy"], ["league", "Liga das Arenas", "6 equipes em pontos corridos.", "flag"], ["challenges", "Desafios", "12 desafios com regras especiais.", "bolt"]].map(([id, n, d, ic]) => (
            <Panel key={id} className="flex flex-col items-start gap-2 p-4"><Icon n={ic} size={34} className="text-amber-300" /><div className="title text-lg">{n}</div><p className="text-sm text-[var(--dim)]">{d}</p><Btn variant="green" onClick={() => { useStore.getState().setTab("offline", id); go("offline"); }}>Abrir</Btn></Panel>))}</div>
        )}
      </div>
    </div>
  );
}
