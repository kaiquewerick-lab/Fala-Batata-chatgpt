"use client";
import { useState } from "react";
import { ARENAS } from "@/engine/arenas";
import type { MatchSetup } from "@/engine/session";
import {
  AI_TEAMS, CHALLENGES, YOU, advance, newCup, newLeague, nextFixture, standings, teamInfo, teamName, compReward, type Competition, type Fixture,
} from "@/game/competitions";
import { DIFFICULTIES, MATCH_DURATIONS, type Difficulty } from "@/game/progression";
import { flushQueue, enqueue, loadComp, localChallenges, saveComp } from "@/lib/progress";
import { refreshState } from "@/lib/api";
import { describeGranted } from "@/lib/actions";
import { useStore } from "@/lib/store";
import { useT } from "@/lib/i18n";
import { Icon } from "../Icons";
import { Btn, Header, Notice, Panel, Tabs } from "../kit";
import { RewardChips } from "./Quests";

function Seg<T extends string | number>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: [T, string][] }) {
  return <div className="flex flex-wrap gap-1.5">{options.map(([v, l]) => <button key={String(v)} className={`tab ${value === v ? "tab-active" : "border border-[var(--line)]"}`} onClick={() => onChange(v)}>{l}</button>)}</div>;
}

function Standings({ comp, ids, stage, group }: { comp: Competition; ids: string[]; stage: Fixture["stage"]; group?: "A" | "B" }) {
  const rows = standings(comp, ids, stage, group);
  return (
    <table className="w-full text-sm"><thead className="text-[0.65rem] uppercase text-[var(--dim)]"><tr><th className="text-left">Equipe</th><th>J</th><th>V</th><th>E</th><th>D</th><th>SG</th><th>Pts</th></tr></thead>
      <tbody>{rows.map((r, i) => <tr key={r.id} className={`border-t border-white/5 ${r.id === YOU ? "bg-cyan-400/10 font-black" : ""}`}><td className="py-1.5"><span className="mr-2 text-[var(--dim)]">{i + 1}</span><span style={{ color: teamInfo(r.id)?.color }}>{teamName(r.id)}</span></td><td className="text-center">{r.p}</td><td className="text-center">{r.w}</td><td className="text-center">{r.d}</td><td className="text-center">{r.l}</td><td className="text-center">{r.gf - r.ga}</td><td className="text-center font-black">{r.pts}</td></tr>)}</tbody></table>
  );
}

function CompView({ kind }: { kind: "cup" | "league" }) {
  const { settings, user } = useStore();
  const [comp, setComp] = useState<Competition | null>(() => (typeof window === "undefined" ? null : loadComp(kind)));
  const [size, setSize] = useState(2), [dur, setDur] = useState(90), [arena, setArena] = useState("neon"), [busy, setBusy] = useState(false);
  void settings;
  const start = () => { const c = advance(kind === "cup" ? newCup(size, dur) : newLeague(size, dur)); saveComp(kind, c); setComp(c); };
  const next = comp ? nextFixture(comp) : undefined;
  const play = (f: Fixture) => {
    const opp = f.a === YOU ? f.b : f.a, ti = teamInfo(opp);
    const setup: MatchSetup = { kind: "offline", mode: kind, teamSize: comp!.teamSize, oppSize: comp!.teamSize, diff: (ti?.diff ?? "normal") as Difficulty, duration: comp!.duration, arena, role: "field", startScore: [0, 0], goalLimit: 0, knockout: f.stage === "semi" || f.stage === "final", oppName: teamName(opp), title: `${kind === "cup" ? "Copa Beatball" : "Liga das Arenas"} • ${f.stage === "group" ? `Grupo ${f.group}` : f.stage === "semi" ? "Semifinal" : f.stage === "final" ? "Final" : "Rodada"}`, comp: { kind, fixtureId: f.id, oppId: opp } };
    useStore.getState().startMatch(setup);
  };
  const claim = async () => {
    if (!comp || comp.placement === undefined) return;
    setBusy(true);
    enqueue("compComplete", { runId: comp.runId, kind, placement: comp.placement });
    const c = { ...comp, claimed: true }; saveComp(kind, c); setComp(c);
    if (user) { const res = await flushQueue(); await refreshState(); const r = res.find((x) => x.item.action === "compComplete"); useStore.getState().toast(r?.error ? `Servidor: ${r.error}` : r?.result?.granted ? describeGranted(r.result.granted) : "Recompensa registrada.", r?.error ? "err" : "reward", "trophy"); }
    else useStore.getState().toast("Recompensa guardada — entre na sua conta para sincronizar.", "info");
    setBusy(false);
  };
  if (!comp) return (
    <Panel className="flex flex-col gap-3 p-4"><div className="title text-lg">{kind === "cup" ? "Copa Beatball" : "Liga das Arenas"}</div><p className="text-sm text-[var(--dim)]">{kind === "cup" ? "Você joga em um grupo de 4 equipes (3 jogos). Os 2 melhores avançam para semifinais e final em mata-mata com gol de ouro." : "Pontos corridos contra 5 equipes. Vence quem somar mais pontos."} Os bots rivais ficam mais fortes ao longo do torneio.</p>
      <div><div className="mb-1 text-xs font-black uppercase text-[var(--dim)]">Formato</div><Seg value={size} onChange={setSize} options={[[1, "1v1"], [2, "2v2"], [3, "3v3"]]} /></div>
      <div><div className="mb-1 text-xs font-black uppercase text-[var(--dim)]">Duração das partidas</div><Seg value={dur} onChange={setDur} options={MATCH_DURATIONS.map((d) => [d, `${d}s`] as [number, string])} /></div>
      <div><div className="mb-1 text-xs font-black uppercase text-[var(--dim)]">Arena</div><Seg value={arena} onChange={setArena} options={ARENAS.map((a) => [a.id, a.name] as [string, string])} /></div>
      <Btn variant="green" size="lg" onClick={start}><Icon n="play" size={18} /> Iniciar {kind === "cup" ? "Copa" : "Liga"}</Btn></Panel>
  );
  const done = comp.stage === "done";
  const placeTxt = comp.kind === "cup" ? ["", "🏆 CAMPEÃO!", "Vice-campeão", "Eliminado na semifinal", "Eliminado na fase de grupos"][comp.placement ?? 4] : `Terminou em ${comp.placement}º lugar`;
  const semis = comp.fixtures.filter((f) => f.stage === "semi"), final = comp.fixtures.filter((f) => f.stage === "final");
  const fx = (f: Fixture) => <div key={f.id} className={`flex items-center gap-2 rounded-lg bg-black/25 px-3 py-1.5 text-sm ${f.a === YOU || f.b === YOU ? "ring-1 ring-cyan-300/60" : ""}`}><span className="flex-1 text-right font-bold">{teamName(f.a)}</span><span className="rounded bg-black/40 px-2 font-black tabular-nums">{f.played ? `${f.sa} × ${f.sb}` : "vs"}</span><span className="flex-1 font-bold">{teamName(f.b)}</span></div>;
  return (
    <div className="grid gap-3 lg:grid-cols-[1.3fr_1fr]">
      <div className="flex flex-col gap-3">
        {comp.kind === "cup" ? <div className="grid gap-3 sm:grid-cols-2"><Panel className="p-3"><div className="title mb-1">Grupo A</div><Standings comp={comp} ids={comp.teams.slice(0, 4)} stage="group" group="A" /></Panel><Panel className="p-3"><div className="title mb-1">Grupo B</div><Standings comp={comp} ids={comp.teams.slice(4)} stage="group" group="B" /></Panel></div>
          : <Panel className="p-3"><div className="title mb-1">Classificação</div><Standings comp={comp} ids={comp.teams} stage="league" /></Panel>}
        {comp.kind === "cup" && (semis.length > 0 || final.length > 0) && <Panel className="flex flex-col gap-1.5 p-3"><div className="title">Mata-mata</div>{semis.map(fx)}{final.map(fx)}</Panel>}
      </div>
      <Panel className="flex flex-col gap-3 p-4">
        {done ? (<><div className="title text-xl">{placeTxt}</div>{comp.placement !== undefined && <div><div className="mb-1 text-xs text-[var(--dim)]">Recompensa</div><RewardChips r={compReward(comp.kind, comp.placement)} /></div>}
          <Btn variant="gold" disabled={comp.claimed || busy} onClick={claim}><Icon n="gift" size={16} /> {comp.claimed ? "Recompensa registrada" : "Resgatar recompensa"}</Btn>
          <Btn variant="ghost" onClick={() => { saveComp(kind, null); setComp(null); }}>Novo campeonato</Btn></>) : next ? (
          <><div className="title text-lg">Próxima partida</div><div className="rounded-xl bg-black/30 p-3 text-center"><div className="text-xs uppercase text-[var(--dim)]">{next.stage === "group" ? `Grupo ${next.group}` : next.stage === "semi" ? "Semifinal" : next.stage === "final" ? "Final" : "Liga"}</div><div className="mt-1 flex items-center justify-center gap-3 text-lg font-black"><span className="text-cyan-300">Você</span> vs <span style={{ color: teamInfo(next.a === YOU ? next.b : next.a)?.color }}>{teamName(next.a === YOU ? next.b : next.a)}</span></div><div className="text-xs text-[var(--dim)]">{comp.teamSize}v{comp.teamSize} • {comp.duration}s • nível {DIFFICULTIES[teamInfo(next.a === YOU ? next.b : next.a)?.diff ?? "normal"].label}</div></div>
            <Seg value={arena} onChange={setArena} options={ARENAS.slice(0, 4).map((a) => [a.id, a.name] as [string, string])} />
            <Btn variant="green" size="lg" onClick={() => play(next)}><Icon n="play" size={18} /> Jogar</Btn>
            <Btn variant="ghost" size="sm" onClick={() => useStore.getState().ask({ title: "Abandonar campeonato", body: "O progresso deste campeonato será perdido.", danger: true, onConfirm: () => { saveComp(kind, null); setComp(null); } })}>Abandonar</Btn></>) : <div>Calculando…</div>}
        <div className="text-xs text-[var(--dim)]">Rivais: {AI_TEAMS.map((t) => t.name).join(", ")}.</div>
      </Panel>
    </div>
  );
}

export default function Offline() {
  const t = useT();
  const { server, guest } = useStore();
  const tab = useStore((s) => s.tab.offline ?? "quick"), setTab = useStore((s) => s.setTab);
  const level = server?.player.levelInfo.level ?? 1;
  const [f, setF] = useState({ teamSize: 2, diff: "normal" as Difficulty, duration: 90, arena: "neon", role: "field" as "field" | "goalie" });
  const done = new Set([...(server?.challenges ?? []), ...localChallenges()]);
  const startQuick = () => useStore.getState().startMatch({ kind: "offline", mode: "quick", teamSize: f.teamSize, oppSize: f.teamSize, diff: f.diff, duration: f.duration, arena: f.arena, role: f.teamSize === 1 ? "field" : f.role, startScore: [0, 0], goalLimit: 0, knockout: false, oppName: "Bots", title: "Partida rápida" });
  return (
    <div className="screen">
      <Header title={t("Jogar Offline")} icon="bot" sub="Sem internet? Sem problema: o progresso é guardado e sincronizado depois." />
      <Tabs value={tab} onChange={(v) => setTab("offline", v)} tabs={[{ id: "quick", label: t("Partida Rápida"), icon: "play" }, { id: "cup", label: "Copa", icon: "trophy" }, { id: "league", label: "Liga", icon: "flag" }, { id: "challenges", label: t("Desafios"), icon: "bolt" }]} />
      <div className="scroll-y mt-2 min-h-0 flex-1 pb-3">
        {guest && <div className="mb-2"><Notice kind="warn">Modo convidado: as recompensas ficam guardadas neste aparelho e são enviadas quando você entrar numa conta.</Notice></div>}
        {tab === "quick" && (
          <div className="grid gap-3 md:grid-cols-[1fr_1fr]">
            <Panel className="flex flex-col gap-3 p-4">
              <div><div className="mb-1 text-xs font-black uppercase text-[var(--dim)]">Formato</div><Seg value={f.teamSize} onChange={(v) => setF({ ...f, teamSize: v })} options={[[1, "1v1"], [2, "2v2"], [3, "3v3"]]} /></div>
              <div><div className="mb-1 text-xs font-black uppercase text-[var(--dim)]">Dificuldade dos bots</div><Seg value={f.diff} onChange={(v) => setF({ ...f, diff: v })} options={(Object.keys(DIFFICULTIES) as Difficulty[]).map((d) => [d, `${DIFFICULTIES[d].label} ×${DIFFICULTIES[d].mult}`] as [Difficulty, string])} /></div>
              <div><div className="mb-1 text-xs font-black uppercase text-[var(--dim)]">Duração</div><Seg value={f.duration} onChange={(v) => setF({ ...f, duration: v })} options={MATCH_DURATIONS.map((d) => [d, `${d}s`] as [number, string])} /></div>
              <div><div className="mb-1 text-xs font-black uppercase text-[var(--dim)]">Posição</div><Seg value={f.teamSize === 1 ? "field" : f.role} onChange={(v) => setF({ ...f, role: v })} options={[["field", "Linha"], ["goalie", "Goleiro"]]} />{f.teamSize === 1 && <div className="mt-1 text-xs text-[var(--dim)]">Goleiro disponível a partir do 2v2.</div>}</div>
              <Btn variant="green" size="lg" onClick={startQuick}><Icon n="play" size={20} /> {t("Jogar")}</Btn>
            </Panel>
            <Panel className="p-4"><div className="mb-2 text-xs font-black uppercase text-[var(--dim)]">Arena</div>
              <div className="grid grid-cols-2 gap-2">{ARENAS.map((a) => { const lock = (a.minLevel ?? 0) > level; return (
                <button key={a.id} disabled={lock} onClick={() => setF({ ...f, arena: a.id })} className={`relative overflow-hidden rounded-xl border p-2 text-left ${f.arena === a.id ? "border-cyan-300 ring-2 ring-cyan-300/40" : "border-[var(--line)]"} ${lock ? "opacity-50" : "hover:brightness-125"}`} style={{ background: `linear-gradient(135deg, ${a.turfA}, ${a.sky[1]})` }}>
                  <div className="font-black drop-shadow">{a.name}</div><div className="text-[0.68rem] opacity-90">{a.desc}</div>{lock && <div className="mt-1 flex items-center gap-1 text-xs font-black text-amber-200"><Icon n="lock" size={12} /> Nível {a.minLevel}</div>}</button>); })}</div></Panel>
          </div>
        )}
        {tab === "cup" && <CompView kind="cup" />}
        {tab === "league" && <CompView kind="league" />}
        {tab === "challenges" && (
          <div className="grid gap-2 md:grid-cols-2">{CHALLENGES.map((c) => (
            <Panel key={c.id} className="flex items-center gap-3 p-3"><div className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl ${done.has(c.id) ? "bg-emerald-500/20 text-emerald-300" : "bg-amber-400/15 text-amber-300"}`}><Icon n={done.has(c.id) ? "check" : "bolt"} size={24} /></div>
              <div className="min-w-0 flex-1"><div className="font-black">{c.title}</div><div className="text-xs text-[var(--dim)]">{c.desc}</div><div className="mt-1 flex items-center gap-2 text-xs"><span className="chip">{c.teamSize}v{c.oppSize}</span><span className="chip">{DIFFICULTIES[c.diff].label}</span><RewardChips r={{ coins: c.coins, gems: c.gems }} /></div></div>
              <Btn size="sm" variant="green" onClick={() => useStore.getState().startMatch({ kind: "offline", mode: "challenge", teamSize: c.teamSize, oppSize: c.oppSize, diff: c.diff, duration: c.duration, arena: "neon", role: c.role ?? "field", startScore: c.startScore ?? [0, 0], goalLimit: c.goalLimit ?? 0, knockout: !!c.goalLimit, challengeId: c.id, oppName: "Bots", title: `Desafio: ${c.title}` })}>{done.has(c.id) ? "Repetir" : "Jogar"}</Btn></Panel>))}</div>
        )}
      </div>
    </div>
  );
}
