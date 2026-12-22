"use client";
import { useRef, useState } from "react";
import { ITEM_BY_ID } from "@/game/catalog";
import { fmt } from "@/game/util";
import { act } from "@/lib/actions";
import { apiGet, refreshState } from "@/lib/api";
import { useSocial, acceptRequest, declineRequest, syncPublicProfile } from "@/lib/social";
import { useStore } from "@/lib/store";
import { useT } from "@/lib/i18n";
import { logout } from "@/online/auth";
import { removeFriend, sendFriendRequest, uploadAvatar } from "@/online/social";
import { stopSocial } from "@/lib/social";
import { Icon } from "../Icons";
import { Avatar, Bar, Btn, Header, Notice, Panel } from "../kit";

const REGIONS = [["BR", "Brasil"], ["LATAM", "América Latina"], ["NA", "América do Norte"], ["EU", "Europa"], ["ASIA", "Ásia"], ["OCE", "Oceania"], ["AFR", "África"]];

export default function Profile() {
  const t = useT();
  const { server, user, go, toast, guest } = useStore();
  const social = useSocial();
  const p = server?.player;
  const [name, setName] = useState(p?.name ?? ""), [bio, setBio] = useState(p?.bio ?? ""), [region, setRegion] = useState(p?.region ?? "BR"), [busy, setBusy] = useState(false);
  const [tag, setTag] = useState(""), file = useRef<HTMLInputElement>(null);
  if (!user || !p || !server) return (<div className="screen"><Header title={t("Perfil")} icon="user" /><Notice kind="warn">{guest ? "Você está jogando como convidado. " : ""}Entre na sua conta para ter perfil, amigos e ranking. <Btn size="sm" variant="primary" onClick={() => go("auth")}>{t("Entrar")}</Btn></Notice></div>);
  const save = async (photo?: string) => {
    setBusy(true);
    const r = await act("profile", { name, bio, region, photo: photo ?? p.photo }, { ok: "Perfil atualizado!" });
    setBusy(false);
    if (r) { const np = r.state.player; void syncPublicProfile({ uid: np.uid, name: np.name, photo: np.photo, tag: np.tag, bio: np.bio, region: np.region, level: np.level }).catch(() => undefined); }
  };
  const onFile = async (f?: File) => {
    if (!f) return; setBusy(true);
    try { const url = await uploadAvatar(user.uid, f); await save(url); } catch (e) { toast(`Falha no upload: ${(e as Error).message}. Verifique se o Storage está ativo e as regras publicadas.`, "err"); setBusy(false); }
  };
  const addFriend = async () => {
    try {
      const r = await apiGet<{ players: { uid: string; name: string }[] }>(`/api/players?tag=${encodeURIComponent(tag.trim())}`);
      const to = r.players[0]; if (!to) return;
      if (to.uid === user.uid) return toast("Esse é o seu próprio ID.", "err");
      if (social.friends.some((f) => f.uid === to.uid)) return toast("Vocês já são amigos.", "info");
      await sendFriendRequest({ uid: user.uid, name: p.name }, to); toast(`Pedido enviado para ${to.name}!`, "ok"); setTag("");
    } catch (e) { toast((e as Error).message || "Não foi possível enviar o pedido (verifique as regras do Firestore).", "err"); }
  };
  const winRate = p.matches ? Math.round((p.wins / p.matches) * 100) : 0;
  const stats: [string, string | number][] = [["Partidas", p.matches], ["Vitórias", p.wins], ["Derrotas", p.losses], ["Empates", p.draws], ["Aproveitamento", `${winRate}%`], ["Gols", p.goalsFor], ["Gols sofridos", p.goalsAgainst], ["Jogos sem sofrer gol", p.cleanSheets]];
  return (
    <div className="screen">
      <Header title={t("Perfil")} icon="user" right={<Btn variant="danger" size="sm" onClick={async () => { stopSocial(); await logout(); useStore.getState().setServer(null, "idle"); go("auth"); }}><Icon n="logout" size={16} /> {t("Sair")}</Btn>} />
      <div className="scroll-y min-h-0 flex-1 pb-3">
        <div className="grid gap-3 lg:grid-cols-[1.1fr_1fr]">
          <Panel className="flex flex-col gap-3 p-4">
            <div className="flex items-center gap-4">
              <div className="relative"><Avatar photo={p.photo} name={p.name} size={92} level={p.levelInfo.level} frame={ITEM_BY_ID[server.loadout.frame]?.special?.pal} />
                <button className="absolute -bottom-1 -left-1 grid h-8 w-8 place-items-center rounded-full bg-cyan-500 text-white ring-2 ring-[#0b1030]" onClick={() => file.current?.click()} aria-label="Trocar foto"><Icon n="camera" size={16} /></button>
                <input ref={file} type="file" accept="image/*" hidden onChange={(e) => void onFile(e.target.files?.[0])} /></div>
              <div className="min-w-0 flex-1"><div className="truncate text-xl font-black">{p.name}</div>{server.loadout.title && <div className="text-xs font-black uppercase italic text-amber-300">{ITEM_BY_ID[server.loadout.title]?.special?.value}</div>}
                <div className="mt-1 flex flex-wrap items-center gap-1.5"><button className="chip" onClick={() => { void navigator.clipboard?.writeText(p.tag); toast("ID copiado!", "ok"); }}><Icon n="copy" size={12} /> {p.tag}</button><span className="chip">{p.leagueInfo.label} • {p.rp} PR</span></div>
                <Bar className="mt-2" value={p.levelInfo.into} max={p.levelInfo.need} /><div className="text-[0.65rem] text-[var(--dim)]">Nível {p.levelInfo.level} • {fmt(p.levelInfo.into)}/{fmt(p.levelInfo.need)} XP</div></div>
            </div>
            <div className="grid gap-2 sm:grid-cols-2"><input className="input" value={name} maxLength={20} onChange={(e) => setName(e.target.value)} placeholder="Nome" /><select className="input" value={region} onChange={(e) => setRegion(e.target.value)}>{REGIONS.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
            <textarea className="input" rows={2} maxLength={120} value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Bio (até 120 caracteres)" />
            <Btn variant="green" disabled={busy} onClick={() => save()}>{busy && <Icon n="refresh" className="spin" size={16} />} {t("Salvar")}</Btn>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{stats.map(([k, v]) => <div key={k} className="rounded-xl bg-black/25 p-2 text-center"><div className="text-lg font-black">{v}</div><div className="text-[0.62rem] uppercase text-[var(--dim)]">{k}</div></div>)}</div>
          </Panel>
          <Panel className="flex flex-col gap-2 p-4">
            <div className="title text-lg">{t("Amigos")}</div>
            {social.fsError && <Notice kind="err">Firestore: {social.fsError.includes("permission") ? "permissão negada — publique o arquivo firestore.rules no Console do Firebase." : social.fsError}</Notice>}
            <div className="flex gap-2"><input className="input" placeholder="ID do amigo (BB-XXXXXX)" value={tag} onChange={(e) => setTag(e.target.value.toUpperCase())} /><Btn variant="primary" disabled={tag.length < 6} onClick={addFriend}><Icon n="plus" size={16} /></Btn></div>
            {social.requests.map((r) => (
              <div key={r.id} className="flex items-center gap-2 rounded-xl bg-amber-400/10 p-2 text-sm"><Icon n="users" size={18} /><span className="flex-1 truncate font-bold">{r.fromName}</span><Btn size="sm" variant="green" onClick={() => acceptRequest({ uid: user.uid, name: p.name }, r).catch((e) => toast(e.message, "err"))}>Aceitar</Btn><Btn size="sm" variant="ghost" onClick={() => declineRequest(r.id)}><Icon n="x" size={14} /></Btn></div>
            ))}
            {social.friends.length === 0 ? <div className="py-4 text-center text-sm text-[var(--dim)]">Sem amigos ainda. Compartilhe seu ID: <b>{p.tag}</b></div> : social.friends.map((f) => (
              <div key={f.id} className="flex items-center gap-2 rounded-xl bg-black/25 p-2 text-sm"><span className="h-2.5 w-2.5 rounded-full" style={{ background: social.presence[f.uid] ? "#4ade80" : "#64748b" }} /><span className="flex-1 truncate font-bold">{f.name}</span><span className="text-xs text-[var(--dim)]">{social.presence[f.uid] ? "online" : "offline"}</span><Btn size="sm" variant="ghost" onClick={() => removeFriend(f.id)} aria-label="Remover amigo"><Icon n="trash" size={14} /></Btn></div>
            ))}
            <div className="title mt-2 text-lg">Últimas partidas</div>
            {server.recent.length === 0 ? <div className="text-sm text-[var(--dim)]">Nenhuma partida registrada.</div> : server.recent.slice(0, 8).map((m) => (
              <div key={m.id} className="flex items-center gap-2 rounded-lg bg-black/25 px-3 py-1.5 text-sm"><span className={`w-14 font-black ${m.result === "win" ? "text-emerald-400" : m.result === "loss" ? "text-rose-400" : "text-amber-300"}`}>{m.result === "win" ? "Vitória" : m.result === "loss" ? "Derrota" : "Empate"}</span><span className="font-black tabular-nums">{m.gf} × {m.ga}</span><span className="chip">{m.mode}</span>{m.verified && <Icon n="shield" size={14} className="text-cyan-300" />}<span className="ml-auto text-xs text-amber-300">+{m.coins}</span>{m.rpDelta !== 0 && <span className={`text-xs font-black ${m.rpDelta > 0 ? "text-emerald-300" : "text-rose-300"}`}>{m.rpDelta > 0 ? "+" : ""}{m.rpDelta} PR</span>}</div>
            ))}
            <Btn size="sm" variant="ghost" onClick={() => void refreshState()}><Icon n="refresh" size={14} /> Atualizar</Btn>
          </Panel>
        </div>
      </div>
    </div>
  );
}
