"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useCallback, useEffect, useRef, useState } from "react";
import { audio } from "@/engine/audio";
import { InputController } from "@/engine/input";
import { resolveLook } from "@/engine/look";
import type { Cfg, Ev } from "@/engine/physics";
import { Renderer } from "@/engine/render";
import { makeLocalSession, type Session } from "@/engine/session";
import { ITEM_BY_ID, type Loadout } from "@/game/catalog";
import { advance, YOU, type Competition } from "@/game/competitions";
import { fmtTime } from "@/game/util";
import { apiGet, refreshState, rpc } from "@/lib/api";
import { describeGranted } from "@/lib/actions";
import { enqueue, flushQueue, loadComp, markChallenge, saveComp, uuid } from "@/lib/progress";
import { useStore } from "@/lib/store";
import { ClientSession, HostSession, rosterToEntries } from "@/online/netmatch";
import { leaveRoom, readRoster } from "@/online/rooms";
import { Icon } from "../Icons";
import { Btn, Modal } from "../kit";
import { TouchControls } from "../TouchControls";
import { Slider } from "./Settings";

interface Hud { score: [number, number]; clock: number; phase: string; overtime: boolean; dash: number }
interface Result { gf: number; ga: number; result: "win" | "loss" | "draw"; stats: { shots: number; passes: number; saves: number; goals: number }; status: "saving" | "done" | "pending" | "error"; msg?: string; coins?: number; xp?: number; rp?: number; items?: string; verified?: boolean }
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export default function GameScreen() {
  const setup = useStore((s) => s.setup), settings = useStore((s) => s.settings);
  const rootRef = useRef<HTMLDivElement>(null), canvasRef = useRef<HTMLCanvasElement>(null), ctrlRef = useRef(new InputController()), sessionRef = useRef<Session | null>(null);
  const pausedRef = useRef(false), finished = useRef(false), playTime = useRef(0);
  const [run, setRun] = useState(0), [ready, setReady] = useState(false), [err, setErr] = useState(""), [paused, setPaused] = useState(false), [lost, setLost] = useState(false);
  const [hud, setHud] = useState<Hud>({ score: [0, 0], clock: 0, phase: "countdown", overtime: false, dash: 1 }), [result, setResult] = useState<Result | null>(null);
  const [fs, setFs] = useState(false);
  const touch = typeof window !== "undefined" && (navigator.maxTouchPoints > 0 || "ontouchstart" in window);
  const server = useStore((s) => s.server);
  const loadout = server?.loadout;

  const finish = useCallback(async () => {
    const st = useStore.getState(), session = sessionRef.current, su = st.setup;
    if (!session || !su || finished.current) return;
    finished.current = true;
    const w = session.world, me = w.players[session.localId], gf = w.score[me.team], ga = w.score[1 - me.team];
    const result: Result["result"] = gf > ga ? "win" : gf < ga ? "loss" : "draw";
    audio.sfx(result === "win" ? "win" : result === "loss" ? "lose" : "whistle");
    const stats = { shots: me.stats.shots, passes: me.stats.passes, saves: me.stats.saves, goals: me.stats.goals };
    setResult({ gf, ga, result, stats, status: "saving" });
    try {
      if (su.kind === "offline") {
        if (su.comp) {
          const c = loadComp(su.comp.kind);
          if (c) { const f = c.fixtures.find((x) => x.id === su.comp!.fixtureId); if (f && !f.played) { const youA = f.a === YOU; f.sa = youA ? gf : ga; f.sb = youA ? ga : gf; f.played = true; saveComp(su.comp.kind, advance(c as Competition)); } }
        }
        const id = uuid();
        enqueue("reportMatch", { id, mode: su.mode, difficulty: su.diff, gf, ga, duration: Math.max(5, Math.round(playTime.current)), target: su.duration, stats: { shots: stats.shots, saves: stats.saves, dashes: me.stats.dashes }, challengeId: su.challengeId });
        if (su.challengeId && gf > ga) markChallenge(su.challengeId);
        if (st.user && st.netOnline) {
          const res = await flushQueue();
          const mine = res.find((r) => r.item.payload.id === id);
          if (mine?.result && !mine.result.duplicate) { const r = mine.result; setResult({ gf, ga, result, stats, status: "done", coins: r.coins, xp: r.xp, items: r.challenge ? `Desafio concluído! ${describeGranted(r.challenge.granted)}` : undefined, msg: r.capped ? "Limite diário de recompensas offline atingido." : !r.counted ? "Partida curta demais para valer recompensas." : undefined }); await refreshState(); if (r.levelUp) st.toast(`Nível ${r.levelUp}!`, "reward", "star"); }
          else if (mine?.error) setResult({ gf, ga, result, stats, status: "error", msg: `O servidor recusou o registro: ${mine.error}` });
          else setResult({ gf, ga, result, stats, status: "pending", msg: "Resultado salvo no aparelho; será sincronizado assim que possível." });
        } else setResult({ gf, ga, result, stats, status: "pending", msg: st.user ? "Sem internet: resultado salvo e será sincronizado depois (sem duplicar)." : "Entre numa conta para transformar este progresso em recompensas." });
      } else {
        const o = su.online!;
        let r: any = await rpc("matchFinish", { matchId: o.matchId, sh: w.score[0], sa: w.score[1], stats: { shots: stats.shots, saves: stats.saves, dashes: me.stats.dashes } });
        for (let i = 0; i < 8 && r.status === "live"; i++) { await sleep(2500); r = await rpc("matchPoll", { matchId: o.matchId }); }
        const s2 = await refreshState();
        const log = s2?.recent.find((x) => x.id === o.matchId);
        if (r.status === "final" && log) setResult({ gf, ga, result, stats, status: "done", coins: log.coins, xp: log.xp, rp: log.rpDelta, verified: log.verified });
        else if (r.status === "disputed") setResult({ gf, ga, result, stats, status: "error", msg: "Os placares enviados pelos jogadores divergiram: partida em disputa, sem recompensas." });
        else setResult({ gf, ga, result, stats, status: "pending", msg: "Aguardando o outro lado confirmar o placar. As recompensas chegam automaticamente." });
      }
    } catch (e) { setResult({ gf, ga, result, stats, status: "error", msg: (e as Error).message }); }
  }, []);

  useEffect(() => {
    if (!setup) return;
    let cancelled = false, raf = 0; const cleanups: (() => void)[] = [];
    finished.current = false; playTime.current = 0; setResult(null); setReady(false); setErr(""); setLost(false); setPaused(false);
    (async () => {
      audio.init(); audio.startMusic("game");
      const st = useStore.getState(), s = st.settings;
      const myLook = resolveLook(st.server?.loadout), myName = st.server?.player.name ?? "Você";
      let session: Session;
      if (setup.kind === "offline") session = makeLocalSession(setup, { name: myName, look: myLook }, s.aimAssist);
      else {
        const o = setup.online!, uid = st.user!.uid;
        let wire = await readRoster(o.roomId);
        for (let i = 0; i < 12 && !wire.length; i++) { await sleep(500); wire = await readRoster(o.roomId); }
        if (!wire.length) throw new Error("Não foi possível ler a escalação da partida.");
        const humans = wire.filter((x) => x.human).map((x) => x.uid);
        const r = await apiGet<{ players: { uid: string; loadout: Loadout }[] }>(`/api/players?uids=${humans.join(",")}`);
        const looks = Object.fromEntries(r.players.map((p) => [p.uid, resolveLook(p.loadout)]));
        const cfg: Cfg = { duration: setup.duration, goalLimit: 0, knockout: false, startScore: [0, 0], assist: s.aimAssist };
        const entries = rosterToEntries(wire, looks);
        session = o.isHost ? new HostSession(o.roomId, uid, entries, cfg, () => undefined) : new ClientSession(o.roomId, uid, entries, cfg);
      }
      if (cancelled) { session.destroy(); return; }
      sessionRef.current = session;
      const canvas = canvasRef.current!, root = rootRef.current!, renderer = new Renderer(canvas), ctrl = ctrlRef.current;
      renderer.localId = session.localId;
      renderer.setOpts({ quality: s.quality, camMode: s.camMode, zoom: s.camZoom, tilt: s.camTilt, shake: s.camShake, names: s.showNames, contrast: s.highContrast, colorblind: s.colorblind, reduceMotion: s.reduceMotion, arena: setup.arena });
      renderer.resize();
      const ro = new ResizeObserver(() => renderer.resize()); ro.observe(canvas); cleanups.push(() => ro.disconnect());
      ctrl.mapping = s.keys; ctrl.mouseAim = s.mouseAim; ctrl.sens = s.sens; ctrl.emoteSlots = session.world.players[session.localId].look.emotes.map((e, i) => (e ? i : -1)).filter((i) => i >= 0);
      ctrl.attach(root); cleanups.push(() => ctrl.detach());
      const kp = (e: KeyboardEvent) => { if (e.code === "Escape" || e.code === "KeyP") { pausedRef.current = !pausedRef.current; setPaused(pausedRef.current); } };
      window.addEventListener("keydown", kp); cleanups.push(() => window.removeEventListener("keydown", kp));
      setReady(true);
      let last = performance.now(), lastEv = 0, hudT = 0, done = false;
      const handle = (e: Ev) => {
        const vib = s.vibration && navigator.vibrate;
        switch (e.type) {
          case "kick": audio.sfx("kick", Math.min(1.2, e.a / 900)); if (e.b === session.localId && vib) navigator.vibrate(14); break;
          case "pass": audio.sfx("pass"); break;
          case "wall": if (e.a > 250) audio.sfx("wall", Math.min(1, e.a / 700)); break;
          case "hit": audio.sfx("hit", Math.min(1.2, e.a / 400)); if ((e.b === session.localId || e.c === session.localId) && vib) navigator.vibrate(30); break;
          case "dash": audio.sfx("dash"); break;
          case "goal": audio.sfx("goal"); if (vib) navigator.vibrate([60, 40, 140]); break;
          case "whistle": audio.sfx("whistle"); break;
          case "count": audio.sfx("count"); break;
          case "post": audio.sfx("post"); break;
          case "save": audio.sfx("save"); break;
          case "emote": audio.sfx("emote"); break;
        }
      };
      const loop = (now: number) => {
        const dt = Math.min(0.05, (now - last) / 1000); last = now;
        const w = session.world, me = w.players[session.localId];
        if (!pausedRef.current || setup.kind === "online") {
          let aim: { dx: number; dy: number } | null = null;
          if (s.mouseAim && ctrl.mouse.active) { const p = renderer.screenToWorld(ctrl.mouse.x, ctrl.mouse.y); aim = { dx: p.x - me.x, dy: p.y - me.y }; }
          session.update(dt, ctrl.read(aim));
          if (w.phase === "play") playTime.current += dt;
        }
        renderer.render(w, dt);
        for (const e of w.events) if (e.n > lastEv) { lastEv = e.n; handle(e); }
        hudT += dt;
        if (hudT > 0.1) { hudT = 0; setHud({ score: [w.score[0], w.score[1]], clock: w.clock, phase: w.phase, overtime: w.overtime, dash: 1 - Math.min(1, me.dashCd / 1.4) }); if (session.lost) setLost(true); }
        if (w.ended && !done) { done = true; void finish(); }
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
    })().catch((e) => setErr((e as Error).message || "Falha ao iniciar a partida."));
    return () => {
      cancelled = true; cancelAnimationFrame(raf); cleanups.forEach((c) => c());
      const session = sessionRef.current; sessionRef.current = null;
      if (session) { session.destroy(); const o = setup.online, uid = useStore.getState().user?.uid; if (o && uid) { if (o.isHost) setTimeout(() => void leaveRoom(o.roomId, uid, true), finished.current ? 8000 : 0); else void leaveRoom(o.roomId, uid, false); } }
      try { localStorage.removeItem("bb_last_room"); } catch { /* */ }
      audio.startMusic("menu");
    };
  }, [setup, run, finish]);

  const exit = (to?: "menu" | "offline" | "online") => { const st = useStore.getState(); st.go(to ?? (setup?.kind === "online" ? "online" : "offline")); };
  const goFs = () => { const el = rootRef.current as any; if (!document.fullscreenElement) { el?.requestFullscreen?.().then(() => (screen.orientation as any)?.lock?.("landscape").catch(() => undefined)).catch(() => undefined); setFs(true); } else { void document.exitFullscreen(); setFs(false); } };
  if (!setup) return null;
  const myTeam = sessionRef.current?.world.players[sessionRef.current.localId]?.team ?? 0;
  const nameA = setup.kind === "online" ? "Azul" : (server?.player.name ?? "Você"), nameB = setup.oppName ?? "Rivais";
  const emotes = loadout ? resolveLook(loadout).emotes : [];

  return (
    <div className="game-root" ref={rootRef} onPointerDown={() => { audio.init(); if (touch && !document.fullscreenElement) goFs(); }}>
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
      {!ready && !err && <div className="absolute inset-0 z-30 grid place-items-center bg-[#050816]"><div className="text-center"><Icon n="refresh" size={44} className="spin mx-auto" /><div className="mt-2 font-black">Preparando a partida…</div><div className="text-sm text-[var(--dim)]">{setup.title}</div></div></div>}
      {err && <div className="absolute inset-0 z-40 grid place-items-center bg-[#050816] p-6 text-center"><div><Icon n="x" size={44} className="mx-auto text-rose-400" /><div className="mt-2 max-w-md font-bold">{err}</div><Btn className="mt-4" variant="primary" onClick={() => exit()}>Voltar</Btn></div></div>}
      {ready && (
        <>
          <div className="pointer-events-none absolute left-0 right-0 top-0 z-10 flex justify-center" style={{ paddingTop: "calc(var(--safe-t) + 6px)" }}>
            <div className="flex items-stretch overflow-hidden rounded-2xl border border-white/20 bg-black/60 shadow-xl backdrop-blur">
              <div className="flex min-w-[88px] items-center justify-end gap-2 bg-sky-500/25 px-3 py-1"><span className="hidden max-w-[110px] truncate text-xs font-black sm:block">{nameA}</span><span className="text-3xl font-black tabular-nums">{hud.score[0]}</span></div>
              <div className="grid min-w-[84px] place-items-center px-3 py-1 text-center"><div className="text-xl font-black tabular-nums">{hud.overtime ? "GOL DE OURO" : fmtTime(hud.clock * 1000)}</div><div className="text-[0.6rem] uppercase text-[var(--dim)]">{setup.title}</div></div>
              <div className="flex min-w-[88px] items-center gap-2 bg-orange-500/25 px-3 py-1"><span className="text-3xl font-black tabular-nums">{hud.score[1]}</span><span className="hidden max-w-[110px] truncate text-xs font-black sm:block">{nameB}</span></div>
            </div>
          </div>
          <div className="pointer-events-none absolute left-2 top-14 z-10 hidden rounded-full bg-black/50 px-3 py-1 text-xs font-black sm:flex" style={{ marginLeft: "var(--safe-l)" }}>Você ataca {myTeam === 0 ? "→" : "←"}</div>
          <div className="absolute right-2 top-2 z-20 flex gap-1.5" style={{ marginRight: "var(--safe-r)", top: "calc(var(--safe-t) + 8px)" }}>
            <Btn size="icon" variant="ghost" className="!bg-black/50" onClick={goFs} aria-label="Tela cheia"><Icon n="fullscreen" size={18} /></Btn>
            <Btn size="icon" variant="ghost" className="!bg-black/50" onClick={() => { pausedRef.current = true; setPaused(true); }} aria-label="Pausa"><Icon n="pause" size={18} /></Btn>
          </div>
          {!touch && <div className="absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 items-end gap-2">
            <div className="flex gap-1.5">{emotes.map((e, i) => e && <button key={i} className="grid h-11 w-11 place-items-center rounded-xl border border-white/20 bg-black/50 text-2xl hover:bg-black/70" onClick={() => ctrlRef.current.emote(i)}>{e.glyph}</button>)}</div>
            <div className="w-28 rounded-lg bg-black/50 px-2 py-1 text-center text-[0.65rem] font-black">IMPULSO<div className="bar mt-0.5 !h-1.5"><i style={{ width: `${hud.dash * 100}%` }} /></div></div>
          </div>}
          {touch && <TouchControls input={ctrlRef.current} layout={settings.touch} opacity={settings.touchOpacity} vibrate={settings.vibration} />}
          {!touch && hud.phase === "countdown" && hud.clock >= setup.duration - 0.1 && <div className="pointer-events-none absolute bottom-20 left-1/2 z-10 -translate-x-1/2 rounded-xl bg-black/60 px-4 py-2 text-center text-xs"><b>WASD</b> mover • <b>Espaço</b> chutar (segure) • <b>K</b> passe • <b>Shift</b> impulso • <b>E / 1-4</b> emotes</div>}
        </>
      )}
      <div className="rotate-hint"><Icon n="refresh" size={56} className="float" /><div className="title text-2xl">Gire o aparelho</div><div className="text-[var(--dim)]">Beatball Ultimate é jogado na horizontal.</div></div>
      {lost && !result && <div className="absolute inset-0 z-40 grid place-items-center bg-black/70 p-6 text-center"><div><Icon n="wifi" size={44} className="mx-auto text-amber-300" /><div className="mt-2 font-black">Conexão com o anfitrião perdida</div><div className="text-sm text-[var(--dim)]">O Realtime Database tenta reconectar automaticamente. Se o anfitrião saiu, a partida foi encerrada.</div><Btn className="mt-4" variant="danger" onClick={() => exit()}>Sair da partida</Btn></div></div>}
      {paused && !result && (
        <Modal title="Pausa" onClose={() => { pausedRef.current = false; setPaused(false); }}>
          {setup.kind === "online" && <div className="mb-2 rounded-lg bg-amber-400/10 p-2 text-xs text-amber-200">Partida online: o jogo continua rodando enquanto o menu está aberto.</div>}
          <div className="flex flex-col gap-3">
            <Slider label="Música" value={settings.music} onChange={(v) => useStore.getState().setSettings({ music: v })} /><Slider label="Efeitos" value={settings.sfx} onChange={(v) => useStore.getState().setSettings({ sfx: v })} />
            <Btn variant="green" onClick={() => { pausedRef.current = false; setPaused(false); }}><Icon n="play" size={16} /> Continuar</Btn>
            {setup.kind === "offline" && <Btn variant="ghost" onClick={() => { finished.current = true; setRun((x) => x + 1); }}><Icon n="refresh" size={16} /> Reiniciar partida</Btn>}
            <Btn variant="danger" onClick={() => useStore.getState().ask({ title: "Sair da partida", body: setup.kind === "online" ? "Você abandonará a partida online (sem recompensas)." : "O progresso desta partida será perdido.", danger: true, confirmLabel: "Sair", onConfirm: () => { finished.current = true; exit(); } })}><Icon n="logout" size={16} /> Sair da partida</Btn>
          </div>
        </Modal>
      )}
      {result && (
        <div className="modal-back" style={{ zIndex: 50 }}>
          <div className="modal panel-solid" style={{ width: "min(100%, 460px)" }}>
            <div className="p-5 text-center">
              <div className="title text-4xl" style={{ color: result.result === "win" ? "#4ade80" : result.result === "loss" ? "#f87171" : "#fbbf24", WebkitTextFillColor: "initial" }}>{result.result === "win" ? "Vitória!" : result.result === "loss" ? "Derrota" : "Empate"}</div>
              <div className="my-2 text-5xl font-black tabular-nums">{result.gf} <span className="text-[var(--dim)]">×</span> {result.ga}</div>
              <div className="mb-3 grid grid-cols-4 gap-2 text-center">{[["Gols", result.stats.goals], ["Chutes", result.stats.shots], ["Passes", result.stats.passes], ["Defesas", result.stats.saves]].map(([k, v]) => <div key={String(k)} className="rounded-lg bg-black/30 py-1.5"><div className="text-lg font-black">{v}</div><div className="text-[0.6rem] uppercase text-[var(--dim)]">{k}</div></div>)}</div>
              {result.status === "saving" && <div className="flex items-center justify-center gap-2 py-3 text-sm text-[var(--dim)]"><Icon n="refresh" size={16} className="spin" /> Validando resultado no servidor…</div>}
              {result.status === "done" && <div className="mb-2 flex flex-wrap items-center justify-center gap-3 rounded-xl bg-black/30 p-3 pop"><span className="inline-flex items-center gap-1 font-black text-amber-300"><Icon n="coin" size={20} />+{result.coins}</span><span className="inline-flex items-center gap-1 font-black text-fuchsia-300"><Icon n="star" size={18} />+{result.xp} XP</span>{result.rp !== undefined && result.rp !== 0 && <span className={`font-black ${result.rp > 0 ? "text-emerald-300" : "text-rose-300"}`}>{result.rp > 0 ? "+" : ""}{result.rp} PR</span>}{result.verified && <span className="chip text-cyan-300"><Icon n="shield" size={12} /> verificado</span>}</div>}
              {result.items && <div className="mb-2 rounded-xl bg-amber-400/10 p-2 text-sm font-bold text-amber-200">{result.items}</div>}
              {result.msg && <div className={`mb-2 rounded-xl p-2 text-sm ${result.status === "error" ? "bg-rose-500/15 text-rose-200" : "bg-white/5 text-[var(--dim)]"}`}>{result.msg}</div>}
              <div className="flex flex-wrap justify-center gap-2">
                {setup.kind === "offline" && !setup.comp && !setup.challengeId && <Btn variant="green" disabled={result.status === "saving"} onClick={() => setRun((x) => x + 1)}><Icon n="refresh" size={16} /> Jogar de novo</Btn>}
                <Btn variant="primary" disabled={result.status === "saving"} onClick={() => exit()}>{setup.comp || setup.challengeId ? "Continuar" : "Voltar"}</Btn>
                <Btn variant="ghost" disabled={result.status === "saving"} onClick={() => exit("menu")}>Menu</Btn>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
void ITEM_BY_ID;
