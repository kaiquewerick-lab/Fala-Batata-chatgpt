"use client";
import { useEffect, useState } from "react";
import { ITEM_BY_ID } from "@/game/catalog";
import { EVENT_MIN_POINTS, EVENT_PRIZES, PASS_PRICE_GEMS, PASS_TIERS, PASS_XP, passReward, type Reward } from "@/game/progression";
import { fmt, msToNextWeek, fmtTime } from "@/game/util";
import { act } from "@/lib/actions";
import { apiGet } from "@/lib/api";
import { useStore } from "@/lib/store";
import type { QuestView } from "@/lib/types";
import { useT } from "@/lib/i18n";
import { Icon } from "../Icons";
import { Bar, Btn, Empty, Header, Modal, Notice, Tabs, useCountdown } from "../kit";

export function RewardChips({ r }: { r: Reward }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5 text-xs font-black">
      {!!r.coins && <span className="inline-flex items-center gap-1 text-amber-300"><Icon n="coin" size={15} />{fmt(r.coins)}</span>}
      {!!r.gems && <span className="inline-flex items-center gap-1 text-cyan-300"><Icon n="gem" size={15} />{fmt(r.gems)}</span>}
      {!!r.xp && <span className="inline-flex items-center gap-1 text-fuchsia-300"><Icon n="star" size={14} />{fmt(r.xp)} XP</span>}
      {r.item && <span className="inline-flex items-center gap-1 text-emerald-300"><Icon n="gift" size={14} />{ITEM_BY_ID[r.item]?.name}</span>}
    </span>
  );
}

export function DailyModal({ onClose }: { onClose: () => void }) {
  const server = useStore((s) => s.server); const [busy, setBusy] = useState(false);
  if (!server) return null;
  const d = server.daily;
  return (
    <Modal title="Recompensa de login diária" onClose={onClose} wide>
      <p className="mb-3 text-sm text-[var(--dim)]">Entre todos os dias para manter a sequência! Sequência atual: <b className="text-amber-300">{d.streak} dia(s)</b>. O dia 7 traz o prêmio máximo.</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
        {d.rewards.map((r, i) => {
          const day = i + 1, done = d.claimedToday ? day <= ((d.streak - 1) % 7) + 1 : day < d.nextDay, now = !d.claimedToday && day === d.nextDay;
          return <div key={i} className={`flex flex-col items-center gap-1.5 rounded-2xl border p-3 text-center ${now ? "attn border-amber-300 bg-amber-300/15" : done ? "border-emerald-400/50 bg-emerald-400/10" : "border-[var(--line)] bg-black/25"}`}>
            <div className="text-xs font-black uppercase text-[var(--dim)]">Dia {day}</div>{done ? <Icon n="check" size={26} className="text-emerald-400" stroke={3} /> : <Icon n={r.gems ? "gem" : "coin"} size={28} />}<RewardChips r={r} /></div>;
        })}
      </div>
      <div className="mt-4 flex justify-end gap-2"><Btn variant="ghost" onClick={onClose}>Fechar</Btn><Btn variant="gold" disabled={d.claimedToday || busy} onClick={async () => { setBusy(true); const r = await act("daily", {}, { sfx: "reward" }); setBusy(false); if (r) onClose(); }}>{d.claimedToday ? "Já resgatado hoje" : "Resgatar recompensa"}</Btn></div>
    </Modal>
  );
}

function QuestRow({ q, kind }: { q: QuestView; kind: "daily" | "weekly" }) {
  const done = q.progress >= q.target;
  return (
    <div className="panel flex items-center gap-3 p-3">
      <div className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${q.claimed ? "bg-emerald-500/20 text-emerald-300" : done ? "bg-amber-400/20 text-amber-300" : "bg-white/5"}`}><Icon n={q.claimed ? "check" : "quests"} size={22} /></div>
      <div className="min-w-0 flex-1"><div className="truncate font-black">{q.title}</div><Bar value={q.progress} max={q.target} className="my-1" /><div className="flex items-center justify-between text-xs"><span className="text-[var(--dim)]">{q.progress}/{q.target}</span><RewardChips r={{ coins: q.coins, gems: q.gems, xp: q.xp }} /></div></div>
      <Btn size="sm" variant={done && !q.claimed ? "gold" : "ghost"} disabled={!done || q.claimed} onClick={() => act("questClaim", { kind, id: q.id }, { sfx: "reward" })}>{q.claimed ? "Resgatado" : "Resgatar"}</Btn>
    </div>
  );
}

export default function Quests() {
  const t = useT();
  const { server, user, go } = useStore();
  const tab = useStore((s) => s.tab.quests ?? "daily"), setTab = useStore((s) => s.setTab);
  const [daily, setDaily] = useState(false), [board, setBoard] = useState<{ rank: number; name: string; score: number; uid: string }[]>([]);
  const wk = useCountdown(msToNextWeek);
  useEffect(() => { if (tab === "event" && user) apiGet("/api/leaderboard?scope=event").then((r) => setBoard(r.rows.slice(0, 10))).catch(() => setBoard([])); }, [tab, user]);
  if (!server) return <div className="screen"><Header title={t("Missões")} icon="quests" /><Notice kind="warn">Entre na sua conta para acompanhar missões, conquistas e o passe. <Btn size="sm" variant="primary" onClick={() => go("auth")}>{t("Entrar")}</Btn></Notice></div>;
  const pass = server.pass, tier = Math.min(PASS_TIERS, Math.floor(pass.xp / PASS_XP));
  const ach = [...server.achievements].sort((a, b) => Number(b.progress >= b.target && !b.claimed) - Number(a.progress >= a.target && !a.claimed) || Number(a.claimed) - Number(b.claimed));
  return (
    <div className="screen">
      <Header title={`${t("Missões")} & ${t("Recompensas")}`} icon="quests" />
      <Tabs value={tab} onChange={(v) => setTab("quests", v)} tabs={[{ id: "daily", label: t("Diárias"), icon: "clock" }, { id: "weekly", label: t("Semanais"), icon: "flag" }, { id: "ach", label: t("Conquistas"), icon: "trophy" }, { id: "pass", label: t("Passe de Temporada"), icon: "star" }, { id: "event", label: "Evento semanal", icon: "burst" }]} />
      <div className="scroll-y mt-2 min-h-0 flex-1 pb-3">
        {tab === "daily" && (
          <div className="flex flex-col gap-2">
            <button className={`panel flex items-center gap-3 p-3 text-left ${server.daily.claimedToday ? "" : "attn"}`} onClick={() => setDaily(true)}><Icon n="gift" size={30} className="text-amber-300" /><div className="flex-1"><div className="font-black">Recompensa de login diária</div><div className="text-xs text-[var(--dim)]">Sequência: {server.daily.streak} dia(s) • {server.daily.claimedToday ? "já resgatada hoje" : "disponível agora!"}</div></div><Icon n="back" size={18} className="rotate-180" /></button>
            {server.quests.daily.map((q) => <QuestRow key={q.id} q={q} kind="daily" />)}
          </div>
        )}
        {tab === "weekly" && <div className="flex flex-col gap-2"><div className="chip w-fit"><Icon n="clock" size={13} /> renova em {fmtTime(wk)}</div>{server.quests.weekly.map((q) => <QuestRow key={q.id} q={q} kind="weekly" />)}</div>}
        {tab === "ach" && <div className="grid gap-2 md:grid-cols-2">{ach.map((a) => { const done = a.progress >= a.target; return (
          <div key={a.id} className="panel flex items-center gap-3 p-3"><div className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${a.claimed ? "bg-emerald-500/20 text-emerald-300" : done ? "bg-amber-400/20 text-amber-300" : "bg-white/5"}`}><Icon n="trophy" size={22} /></div>
            <div className="min-w-0 flex-1"><div className="truncate font-black">{a.title}</div><div className="text-xs text-[var(--dim)]">{a.desc}</div><Bar value={a.progress} max={a.target} className="my-1" /><div className="flex justify-between text-xs"><span>{fmt(a.progress)}/{fmt(a.target)}</span><RewardChips r={{ coins: a.coins, gems: a.gems, item: a.item }} /></div></div>
            <Btn size="sm" variant={done && !a.claimed ? "gold" : "ghost"} disabled={!done || a.claimed} onClick={() => act("achClaim", { id: a.id }, { sfx: "reward" })}>{a.claimed ? "✓" : "Resgatar"}</Btn></div>); })}</div>}
        {tab === "pass" && (
          <div className="flex flex-col gap-3">
            <div className="panel flex flex-wrap items-center gap-3 p-3">
              <div className="grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-fuchsia-500 to-indigo-600 text-2xl font-black">{tier}</div>
              <div className="min-w-[180px] flex-1"><div className="title text-lg">Passe Estrelar • {pass.season}</div><Bar value={pass.xp % PASS_XP} max={PASS_XP} className="my-1" /><div className="text-xs text-[var(--dim)]">{tier >= PASS_TIERS ? "Passe completo!" : `${pass.xp % PASS_XP}/${PASS_XP} XP para o nível ${tier + 1}`} • ganhe XP jogando partidas e completando missões</div></div>
              {pass.premium ? <span className="chip bg-amber-400/20 text-amber-200"><Icon n="crown" size={14} /> Premium ativo</span> : <Btn variant="gold" onClick={() => useStore.getState().ask({ title: "Comprar Passe Premium", body: "Desbloqueia a trilha premium (discos, efeitos, trilhas e emotes exclusivos) para esta temporada.", cost: { cur: "gems", amount: PASS_PRICE_GEMS }, confirmLabel: "Comprar passe", onConfirm: async () => { await act("passBuy", {}, { ok: "Passe Premium ativado!", sfx: "buy" }); } })}><Icon n="crown" size={16} /> Passe Premium • <Icon n="gem" size={16} />{PASS_PRICE_GEMS}</Btn>}
            </div>
            <div className="scroll-x flex gap-2 pb-2">
              {Array.from({ length: PASS_TIERS }, (_, i) => i + 1).map((n) => {
                const rw = passReward(n), reached = n <= tier;
                const cell = (track: "free" | "premium", r: Reward) => { const done = pass.claimed.includes(`${n}:${track}`), locked = !reached || (track === "premium" && !pass.premium); const it = r.item ? ITEM_BY_ID[r.item] : null; return (
                  <div className={`flex flex-col items-center gap-1 rounded-xl border p-2 text-center ${track === "premium" ? "border-amber-300/50 bg-amber-300/5" : "border-[var(--line)] bg-black/20"}`}>
                    <div className="text-[0.6rem] font-black uppercase text-[var(--dim)]">{track === "free" ? "Grátis" : "Premium"}</div>
                    {it ? <div className="grid h-10 w-10 place-items-center rounded-lg bg-black/40 text-xl">{it.emote ? it.emote.glyph : <Icon n={it.cat === "disc" ? "disc" : it.cat === "goalfx" ? "burst" : it.cat === "trail" ? "trail" : it.cat === "accessory" ? "crown" : it.cat === "celebration" ? "dance" : "gift"} size={22} />}</div> : null}
                    <RewardChips r={r} />
                    <Btn size="sm" variant={!locked && !done ? "gold" : "ghost"} disabled={locked || done} onClick={() => act("passClaim", { tier: n, track }, { sfx: "reward" })}>{done ? "✓" : locked ? <Icon n="lock" size={13} /> : "Pegar"}</Btn>
                  </div>); };
                return <div key={n} className={`flex w-36 shrink-0 flex-col gap-1.5 rounded-2xl p-2 ${reached ? "bg-indigo-500/20 ring-1 ring-cyan-300/50" : "bg-white/5"}`}><div className="text-center text-sm font-black">Nível {n}</div>{cell("free", rw.free)}{cell("premium", rw.premium)}</div>;
              })}
            </div>
          </div>
        )}
        {tab === "event" && (
          <div className="grid gap-3 md:grid-cols-2">
            <div className="panel p-4"><div className="title text-lg">Torneio Semanal</div><p className="my-2 text-sm text-[var(--dim)]">Cada partida concluída soma pontos: vitória 3, empate 1 (+1 online verificada). Faça pelo menos {EVENT_MIN_POINTS} pontos para ser premiado ao fim da semana.</p>
              <div className="flex items-end gap-3"><div className="text-5xl font-black text-amber-300">{server.event.points}</div><div className="pb-2 text-sm">pontos esta semana<br /><span className="text-xs text-[var(--dim)]">encerra em {fmtTime(wk)}</span></div></div>
              {server.event.prevPoints >= EVENT_MIN_POINTS && !server.event.prevClaimed && <Btn className="mt-3" variant="gold" onClick={() => act("eventClaim", { week: server.event.week - 1 }, { sfx: "reward" })}><Icon n="gift" size={16} /> Resgatar prêmio da semana passada ({server.event.prevPoints} pts)</Btn>}
              <div className="mt-3 space-y-1">{EVENT_PRIZES.map((p) => <div key={p.label} className="flex items-center justify-between rounded-lg bg-black/25 px-3 py-1.5 text-sm"><span className="font-bold">{p.label}</span><RewardChips r={{ coins: p.coins, gems: p.gems }} /></div>)}</div></div>
            <div className="panel p-4"><div className="title mb-2 text-lg">Classificação da semana</div>{board.length === 0 ? <Empty icon="trophy" text="Ninguém pontuou ainda. Jogue uma partida!" /> : board.map((b) => <div key={b.uid} className="flex items-center gap-2 border-b border-white/5 py-1.5 text-sm"><span className="w-7 text-center font-black text-amber-300">{b.rank}</span><span className="flex-1 truncate font-bold">{b.name}</span><span className="font-black">{b.score} pts</span></div>)}</div>
          </div>
        )}
      </div>
      {daily && <DailyModal onClose={() => setDaily(false)} />}
    </div>
  );
}
