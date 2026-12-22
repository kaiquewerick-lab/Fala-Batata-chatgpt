"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ARENAS } from "@/engine/arenas";
import { botName } from "@/engine/session";
import { rpc } from "@/lib/api";
import { useSocial, clearInvite } from "@/lib/social";
import { useStore } from "@/lib/store";
import { useT } from "@/lib/i18n";
import type { WireRoster } from "@/online/netmatch";
import {
  closeLobbyEntry, createRoom, findJoinable, hostLobbyHeartbeat, joinRoom, kickPlayer, leaveRoom, markPlaying, maxPlayers, quickMatch, readMeta, roomIdByCode, sendInvite,
  setLobbyFilled, setMyRole, setMyTeam, updateMeta, watchLobby, writeRoster, type Room, type RoomType,
} from "@/online/rooms";
import { Icon } from "../Icons";
import { Avatar, Btn, Header, Notice, Panel, Tabs } from "../kit";

const TYPE_LABEL: Record<RoomType, string> = { public: "Casual", private: "Privada", ranked: "Ranqueada", club: "Clubes" };
const errText = (e: unknown) => { const m = (e as Error)?.message || "Erro desconhecido"; return /permission[_ ]denied/i.test(m) ? "Permissão negada pelo Realtime Database. Publique o arquivo database.rules.json no Console do Firebase." : /network|offline|timeout/i.test(m) ? "Sem conexão com o Realtime Database." : m; };

export default function Online() {
  const t = useT();
  const { server, user, rtdb, go, toast, startMatch } = useStore();
  const social = useSocial();
  const tab = useStore((s) => s.tab.online ?? "quick"), setTab = useStore((s) => s.setTab);
  const mode = (useStore((s) => s.tab.online_mode) ?? "public") as "public" | "ranked", presetType = (useStore((s) => s.tab.online_type) ?? "public") as RoomType;
  const [size, setSize] = useState(2), [roomId, setRoomId] = useState<string | null>(null), [room, setRoom] = useState<Room | null>(null);
  const [searching, setSearching] = useState(false), [busy, setBusy] = useState(false), [code, setCode] = useState(""), [last, setLast] = useState<string | null>(null);
  const [cf, setCf] = useState({ type: presetType, teamSize: 2, duration: 90, arena: "neon", fillBots: true }), [starting, setStarting] = useState(false), [auto, setAuto] = useState<number | null>(null);
  const entered = useRef(false), had = useRef(false);
  const uid = user?.uid ?? "";
  const me = useMemo(() => ({ uid, name: server?.player.name ?? user?.name ?? "Jogador", rp: server?.player.rp ?? 0, clubId: server?.club?.id }), [uid, server, user]);
  const isHost = !!room && room.meta.host === uid;

  const enterGame = useCallback((r: Room, host: boolean) => {
    if (entered.current) return; entered.current = true;
    const m = r.meta;
    startMatch({ kind: "online", mode: m.mode ?? "casual", teamSize: m.teamSize, oppSize: m.teamSize, diff: "normal", duration: m.duration, arena: m.arena, role: "field", startScore: [0, 0], goalLimit: 0, knockout: false, title: `${TYPE_LABEL[m.type]} ${m.teamSize}v${m.teamSize}`, oppName: "Adversários", online: { roomId: r.id, isHost: host, matchId: m.matchId ?? "", roomMode: m.mode ?? "casual" } });
  }, [startMatch]);
  const resetLocal = useCallback(() => { setRoomId(null); setRoom(null); setSearching(false); setStarting(false); setAuto(null); had.current = false; entered.current = false; try { localStorage.removeItem("bb_last_room"); } catch { /* */ } }, []);

  useEffect(() => { if (!user) return; const id = localStorage.getItem("bb_last_room"); if (id) readMeta(id).then((m) => { if (m && m.status === "playing") setLast(id); else localStorage.removeItem("bb_last_room"); }).catch(() => undefined); }, [user]);
  useEffect(() => {
    if (!roomId) return;
    return watchLobby(roomId, (r) => { if (r) { had.current = true; setRoom(r); } else if (had.current) { toast("A sala foi encerrada.", "info"); resetLocal(); } });
  }, [roomId, toast, resetLocal]);
  useEffect(() => { if (room && room.meta.status === "playing" && room.meta.matchId && room.meta.host !== uid) enterGame(room, false); }, [room, uid, enterGame]);
  // manutenção do host: lobby público, jogadores desconectados
  useEffect(() => { if (!room || !isHost || room.meta.status !== "waiting") return; return hostLobbyHeartbeat(room); }, [room?.id, isHost]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!room || !isHost || room.meta.status !== "waiting") return;
    void setLobbyFilled(room);
    const off = Object.entries(room.players).filter(([u, p]) => u !== uid && p.online === false);
    if (!off.length) return; const tm = setTimeout(() => off.forEach(([u]) => void kickPlayer(room.id, u)), 6000); return () => clearTimeout(tm);
  }, [room, isHost, uid]);
  // início automático (busca rápida)
  const count = room ? Object.keys(room.players).length : 0, max = room ? maxPlayers(room.meta.teamSize) : 0;
  useEffect(() => {
    if (!room || !isHost || room.meta.status !== "waiting" || (room.meta.type !== "public" && room.meta.type !== "ranked") || starting) { setAuto(null); return; }
    if (count < 2) { setAuto(null); return; }
    const ms = count >= max ? 3000 : 10000, at = Date.now() + ms; setAuto(at);
    const tm = setTimeout(() => void hostStart(room), ms); return () => clearTimeout(tm);
  }, [count, isHost, room?.meta.status]); // eslint-disable-line react-hooks/exhaustive-deps
  const [, tick] = useState(0); useEffect(() => { const i = setInterval(() => tick((x) => x + 1), 500); return () => clearInterval(i); }, []);
  // anfitrião sozinho procurando: migra para sala com ID menor (evita duas salas esperando uma à outra)
  useEffect(() => {
    if (!room || !isHost || !searching || count > 1 || (room.meta.type !== "public" && room.meta.type !== "ranked")) return;
    const iv = setInterval(async () => {
      try { const ids = (await findJoinable({ uid, type: room.meta.type as "public" | "ranked", teamSize: room.meta.teamSize, rp: me.rp, band: 300, exclude: room.id })).filter((id) => id < room.id);
        for (const id of ids) { try { await leaveRoom(room.id, uid, true); await joinRoom(id, me); localStorage.setItem("bb_last_room", id); had.current = false; setRoom(null); setRoomId(id); return; } catch { /* próxima */ } } } catch { /* */ }
    }, 4000);
    return () => clearInterval(iv);
  }, [room, isHost, searching, count, uid, me]);

  if (!user || !server) return <div className="screen"><Header title={t("Jogar Online")} icon="globe" /><Notice kind="warn">O modo online exige uma conta Firebase. <Btn size="sm" variant="primary" onClick={() => go("auth")}>{t("Entrar")}</Btn></Notice></div>;

  const wrap = async (fn: () => Promise<void>) => { setBusy(true); try { await fn(); } catch (e) { toast(errText(e), "err"); setSearching(false); } finally { setBusy(false); } };
  const joinById = (id: string) => wrap(async () => {
    const r = await joinRoom(id, me);
    if (r.meta.type === "club") { const mine = server.club?.id; if (!mine) { await leaveRoom(id, uid, false); throw new Error("Você precisa estar em um clube para entrar em salas de clubes."); } await setMyTeam(id, uid, mine === r.meta.clubId ? 0 : 1); }
    localStorage.setItem("bb_last_room", id); had.current = false; setRoomId(id);
  });
  const search = () => wrap(async () => { setSearching(true); const r = await quickMatch({ me, type: mode, teamSize: size, duration: 90, arena: "neon", band: 300 }); localStorage.setItem("bb_last_room", r.id); had.current = false; setRoomId(r.id); });
  const create = () => wrap(async () => {
    if (cf.type === "club" && !server.club) throw new Error("Você precisa estar em um clube para criar uma sala de clubes.");
    const r = await createRoom({ me, type: cf.type, teamSize: cf.teamSize, duration: cf.duration, arena: cf.arena, fillBots: cf.fillBots, diff: "normal" });
    localStorage.setItem("bb_last_room", r.id); had.current = false; setRoomId(r.id);
  });
  const leave = async () => { if (roomId) await leaveRoom(roomId, uid, isHost); resetLocal(); };

  async function hostStart(r: Room) {
    if (starting) return; setStarting(true);
    try {
      const size = r.meta.teamSize, humans = Object.entries(r.players).filter(([, p]) => p.online !== false).sort((a, b) => a[1].joinedAt - b[1].joinedAt);
      const wire: WireRoster[] = [], home: string[] = [], away: string[] = []; let bn = 0;
      for (const team of [0, 1] as const) {
        const ms = humans.filter(([, p]) => p.team === team).slice(0, size); let goalie = false;
        const entries: WireRoster[] = ms.map(([u, p]) => { let role: "field" | "goalie" = "field"; if (size >= 2 && p.role === "goalie" && !goalie) { role = "goalie"; goalie = true; } return { uid: u, name: p.name, team, role, human: true, diff: "normal" }; });
        (team === 0 ? home : away).push(...ms.map(([u]) => u));
        const bots = r.meta.fillBots ? size - ms.length : 0;
        for (let i = 0; i < bots; i++) { let role: "field" | "goalie" = "field"; if (size >= 2 && !goalie) { role = "goalie"; goalie = true; } entries.push({ uid: `bot:${team}:${i}`, name: botName(bn++), team, role, human: false, diff: r.meta.diff }); }
        wire.push(...entries);
      }
      if (wire.length < 2) throw new Error("São necessários ao menos 2 discos para iniciar.");
      const mm = r.meta.type === "ranked" ? "ranked" : r.meta.type === "private" ? "private" : r.meta.type === "club" ? "club" : "casual";
      const res = await rpc<{ matchId: string; mode: string }>("matchStart", { roomId: r.id, mode: mm, teamSize: size, duration: r.meta.duration, home, away });
      await writeRoster(r.id, wire); await markPlaying(r.id, r.meta.code, res.matchId, res.mode); await closeLobbyEntry(r);
      enterGame({ ...r, meta: { ...r.meta, matchId: res.matchId, mode: res.mode, status: "playing" } }, true);
    } catch (e) { toast(errText(e), "err"); setStarting(false); }
  }

  // ------------------------------------------------------------------ sala (lobby)
  if (roomId) {
    if (!room) return <div className="screen items-center justify-center"><Icon n="refresh" size={36} className="spin" /><div className="mt-2 text-[var(--dim)]">Conectando à sala…</div><Btn className="mt-3" variant="ghost" onClick={leave}>Cancelar</Btn></div>;
    const players = Object.entries(room.players), mine = room.players[uid];
    const team = (tm: 0 | 1) => {
      const ms = players.filter(([, p]) => p.team === tm).sort((a, b) => a[1].joinedAt - b[1].joinedAt);
      return (
        <Panel className="flex flex-1 flex-col gap-2 p-3" style={{ borderColor: tm === 0 ? "#38bdf8" : "#fb923c" }}>
          <div className="title" style={{ color: tm === 0 ? "#38bdf8" : "#fb923c" }}>{tm === 0 ? "Time Azul (esquerda → direita)" : "Time Laranja"}</div>
          {Array.from({ length: room.meta.teamSize }, (_, i) => { const e = ms[i]; return e ? (
            <div key={e[0]} className="flex items-center gap-2 rounded-xl bg-black/30 p-2"><Avatar name={e[1].name} size={34} /><div className="min-w-0 flex-1"><div className="truncate text-sm font-black">{e[1].name} {e[0] === uid && <span className="text-cyan-300">(você)</span>} {e[0] === room.meta.host && <Icon n="crown" size={12} className="inline text-amber-300" />}</div><div className="text-[0.65rem] text-[var(--dim)]">{e[1].role === "goalie" ? "Goleiro" : "Linha"} • {e[1].rp ?? 0} PR</div></div><span className="h-2.5 w-2.5 rounded-full" style={{ background: e[1].online === false ? "#f87171" : "#4ade80" }} />{isHost && e[0] !== uid && <Btn size="sm" variant="ghost" onClick={() => kickPlayer(room.id, e[0])} aria-label="Remover"><Icon n="x" size={12} /></Btn>}</div>
          ) : <div key={i} className="rounded-xl border border-dashed border-white/15 p-3 text-center text-sm text-[var(--dim)]">{room.meta.fillBots ? "🤖 Bot preencherá a vaga" : "Aguardando jogador…"}</div>; })}
        </Panel>
      );
    };
    const canStart = isHost && !starting && count >= 1 && (room.meta.type !== "ranked" || (players.some(([, p]) => p.team === 0) && players.some(([, p]) => p.team === 1)));
    return (
      <div className="screen">
        <Header title={`Sala ${TYPE_LABEL[room.meta.type]} ${room.meta.teamSize}v${room.meta.teamSize}`} icon="users" onBack={leave} sub={`Anfitrião: ${room.meta.hostName}`}
          right={<button className="chip text-base" onClick={() => { void navigator.clipboard?.writeText(room.meta.code); toast("Código copiado!", "ok"); }}><Icon n="copy" size={14} /> {room.meta.code}</button>} />
        <div className="scroll-y min-h-0 flex-1 pb-3">
          <div className="grid gap-3 lg:grid-cols-[1fr_300px]">
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-3 sm:flex-row">{team(0)}{team(1)}</div>
              {searching && count < 2 && <Notice>Procurando adversários {room.meta.type === "ranked" ? "com PR parecido" : ""}… <b>{count}/{max}</b></Notice>}
              {auto && <Notice kind="info">A partida começa em <b>{Math.max(0, Math.ceil((auto - Date.now()) / 1000))}s</b>{count < max ? " (vagas vazias serão preenchidas por bots)" : ""}.</Notice>}
              {room.meta.type === "ranked" && <Notice>Ranqueada: o resultado só vale quando os dois lados enviam o mesmo placar ao servidor. Vagas vazias são preenchidas por bots (sem afetar quem joga).</Notice>}
              {room.meta.type === "club" && <Notice>Partida de clubes: membros do clube anfitrião ficam no Time Azul; outro clube entra no Time Laranja.</Notice>}
              {!isHost && <Notice>Aguardando o anfitrião iniciar a partida…</Notice>}
            </div>
            <div className="flex flex-col gap-3">
              <Panel className="flex flex-col gap-2 p-3"><div className="title">Meu disco</div>
                <div className="flex gap-2"><Btn size="sm" variant={mine?.team === 0 ? "primary" : "ghost"} disabled={room.meta.type === "club"} onClick={() => setMyTeam(room.id, uid, 0)}>Time Azul</Btn><Btn size="sm" variant={mine?.team === 1 ? "pink" : "ghost"} disabled={room.meta.type === "club"} onClick={() => setMyTeam(room.id, uid, 1)}>Time Laranja</Btn></div>
                {room.meta.teamSize >= 2 && <Btn size="sm" variant={mine?.role === "goalie" ? "gold" : "ghost"} onClick={() => setMyRole(room.id, uid, mine?.role === "goalie" ? "field" : "goalie")}><Icon n="shield" size={14} /> {mine?.role === "goalie" ? "Sou goleiro" : "Jogar de goleiro"}</Btn>}</Panel>
              {isHost && <Panel className="flex flex-col gap-2 p-3"><div className="title">Anfitrião</div>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={room.meta.fillBots} onChange={(e) => updateMeta(room.id, { fillBots: e.target.checked })} /> Preencher vagas com bots</label>
                <select className="input !py-1.5" value={room.meta.duration} onChange={(e) => updateMeta(room.id, { duration: Number(e.target.value) })}>{[60, 90, 120, 180].map((d) => <option key={d} value={d}>{d}s</option>)}</select>
                <select className="input !py-1.5" value={room.meta.arena} onChange={(e) => updateMeta(room.id, { arena: e.target.value })}>{ARENAS.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
                <Btn variant="green" size="lg" disabled={!canStart} onClick={() => hostStart(room)}>{starting ? <Icon n="refresh" className="spin" size={18} /> : <Icon n="play" size={18} />} {t("Iniciar partida")}</Btn></Panel>}
              <Panel className="flex flex-col gap-1.5 p-3"><div className="title">Convidar amigos</div>
                {social.friends.length === 0 ? <div className="text-xs text-[var(--dim)]">Adicione amigos no Perfil.</div> : social.friends.map((f) => (
                  <div key={f.id} className="flex items-center gap-2 text-sm"><span className="h-2 w-2 rounded-full" style={{ background: social.presence[f.uid] ? "#4ade80" : "#64748b" }} /><span className="flex-1 truncate font-bold">{f.name}</span><Btn size="sm" variant="primary" disabled={!social.presence[f.uid]} onClick={() => sendInvite(f.uid, room, me).then(() => toast(`Convite enviado para ${f.name}`, "ok")).catch((e) => toast(errText(e), "err"))}><Icon n="send" size={12} /></Btn></div>))}</Panel>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ------------------------------------------------------------------ menu online
  return (
    <div className="screen">
      <Header title={t("Jogar Online")} icon="globe" sub="Partidas em tempo real pelo Firebase Realtime Database" />
      {!rtdb && <div className="mb-2"><Notice kind="warn">Realtime Database ainda não conectou. Verifique sua internet, a <button className="underline" onClick={() => go("status")}>configuração do Firebase</button> e se as regras foram publicadas.</Notice></div>}
      <Tabs value={tab} onChange={(v) => setTab("online", v)} tabs={[{ id: "quick", label: t("Busca rápida"), icon: "bolt" }, { id: "rooms", label: "Salas", icon: "users" }, { id: "invites", label: "Convites", icon: "mail", badge: social.invites.length }]} />
      <div className="scroll-y mt-2 min-h-0 flex-1 pb-3">
        {last && <div className="mb-2"><Notice kind="info">Você estava em uma partida em andamento. <Btn size="sm" variant="gold" onClick={() => wrap(async () => { const r = await joinRoom(last, me); had.current = false; setRoomId(last); if (r.meta.status === "playing" && r.meta.matchId) { /* o efeito entra na partida */ } })}>Reconectar</Btn> <Btn size="sm" variant="ghost" onClick={() => { localStorage.removeItem("bb_last_room"); setLast(null); }}>Ignorar</Btn></Notice></div>}
        {tab === "quick" && (
          <div className="mx-auto grid max-w-3xl gap-3 md:grid-cols-2">
            <Panel className="flex flex-col gap-3 p-4"><div className="title text-lg">Modo</div>
              <div className="flex gap-2"><Btn variant={mode === "public" ? "primary" : "ghost"} onClick={() => setTab("online_mode", "public")}>Casual</Btn><Btn variant={mode === "ranked" ? "pink" : "ghost"} onClick={() => setTab("online_mode", "ranked")}><Icon n="trophy" size={16} /> {t("Ranqueada")}</Btn></div>
              <div className="title text-lg">Formato</div><div className="flex gap-2">{[1, 2, 3].map((n) => <Btn key={n} variant={size === n ? "primary" : "ghost"} onClick={() => setSize(n)}>{n}v{n}</Btn>)}</div>
              <p className="text-xs text-[var(--dim)]">{mode === "ranked" ? "Pareamento por pontos de ranking (±300 PR). Valem PR, moedas e XP verificados pelo servidor." : "Partidas rápidas com qualquer jogador. Vagas vazias são preenchidas por bots."}</p></Panel>
            <Panel className="flex flex-col items-center justify-center gap-3 p-4 text-center"><Icon n="globe" size={56} className="float text-cyan-300" /><div className="text-sm text-[var(--dim)]">{searching ? "Procurando partida…" : "Encontre adversários agora"}</div>
              <Btn variant="primary" size="lg" disabled={busy || !rtdb} onClick={search}>{busy ? <Icon n="refresh" className="spin" size={18} /> : <Icon n="bolt" size={18} />} Buscar partida</Btn></Panel>
          </div>
        )}
        {tab === "rooms" && (
          <div className="mx-auto grid max-w-4xl gap-3 md:grid-cols-2">
            <Panel className="flex flex-col gap-2.5 p-4"><div className="title text-lg">{t("Criar sala")}</div>
              <div className="flex flex-wrap gap-1.5">{(["public", "private", "club"] as RoomType[]).map((x) => <Btn key={x} size="sm" variant={cf.type === x ? "primary" : "ghost"} onClick={() => setCf({ ...cf, type: x })}>{TYPE_LABEL[x]}</Btn>)}</div>
              <div className="flex gap-1.5">{[1, 2, 3].map((n) => <Btn key={n} size="sm" variant={cf.teamSize === n ? "primary" : "ghost"} onClick={() => setCf({ ...cf, teamSize: n })}>{n}v{n}</Btn>)}</div>
              <div className="grid grid-cols-2 gap-2"><select className="input !py-1.5" value={cf.duration} onChange={(e) => setCf({ ...cf, duration: Number(e.target.value) })}>{[60, 90, 120, 180].map((d) => <option key={d} value={d}>{d}s</option>)}</select><select className="input !py-1.5" value={cf.arena} onChange={(e) => setCf({ ...cf, arena: e.target.value })}>{ARENAS.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></div>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={cf.fillBots} onChange={(e) => setCf({ ...cf, fillBots: e.target.checked })} /> Preencher vagas com bots</label>
              <Btn variant="green" disabled={busy || !rtdb} onClick={create}><Icon n="plus" size={16} /> {t("Criar sala")}</Btn></Panel>
            <Panel className="flex flex-col gap-2.5 p-4"><div className="title text-lg">{t("Entrar com código")}</div>
              <input className="input text-center text-2xl font-black tracking-[0.3em]" maxLength={6} placeholder="ABC123" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} />
              <Btn variant="primary" disabled={busy || code.length < 6 || !rtdb} onClick={() => wrap(async () => { await joinById(await roomIdByCode(code)); })}><Icon n="key" size={16} /> Entrar na sala</Btn>
              <p className="text-xs text-[var(--dim)]">Peça o código de 6 caracteres ao anfitrião da sala privada.</p></Panel>
          </div>
        )}
        {tab === "invites" && (social.invites.length === 0 ? <div className="grid place-items-center gap-2 py-10 text-[var(--dim)]"><Icon n="mail" size={36} />Nenhum convite no momento.</div> : <div className="mx-auto flex max-w-xl flex-col gap-2">{social.invites.map((i) => (
          <Panel key={i.key} className="flex items-center gap-3 p-3"><Icon n="mail" size={24} className="text-cyan-300" /><div className="flex-1 text-sm"><b>{i.fromName}</b> convidou você para uma sala.<div className="text-xs text-[var(--dim)]">Código {i.code}</div></div><Btn size="sm" variant="green" onClick={() => { void clearInvite(uid, i.key); void joinById(i.roomId); }}>Entrar</Btn><Btn size="sm" variant="ghost" onClick={() => clearInvite(uid, i.key)}><Icon n="x" size={14} /></Btn></Panel>))}</div>)}
      </div>
    </div>
  );
}
