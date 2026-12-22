"use client";
import { useCallback, useEffect, useState } from "react";
import { CLUB_CREATE_COST, CLUB_MAX_MEMBERS, CLUB_TIERS, EMBLEM_ICONS, EMBLEM_SHAPES, ROLE_LABEL, type Emblem } from "@/game/clubs";
import { fmt } from "@/game/util";
import { act } from "@/lib/actions";
import { apiGet } from "@/lib/api";
import { useStore } from "@/lib/store";
import { useT } from "@/lib/i18n";
import { Icon } from "../Icons";
import { Avatar, Btn, Empty, Header, Notice, Panel, Tabs } from "../kit";
import { RewardChips } from "./Quests";

const SHAPES: Record<string, string> = {
  shield: "M50 4 L92 18 V52 C92 76 74 90 50 98 C26 90 8 76 8 52 V18 Z", circle: "M50 4 A46 46 0 1 1 49.900 4 Z", hex: "M50 4 L90 27 V73 L50 96 L10 73 V27 Z",
  diamond: "M50 3 L95 50 L50 97 L5 50 Z", star: "M50 4 L62 36 L96 38 L69 59 L79 92 L50 73 L21 92 L31 59 L4 38 L38 36 Z",
};
export function ClubEmblem({ e, size = 56 }: { e: Partial<Emblem>; size?: number }) {
  const id = `em${e.c1}${e.c2}`.replace(/#/g, "");
  return (
    <svg width={size} height={size} viewBox="0 0 100 100"><defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={e.c1 || "#2563eb"} /><stop offset="1" stopColor={e.c2 || "#fbbf24"} /></linearGradient></defs>
      <path d={SHAPES[e.shape || "shield"]} fill={`url(#${id})`} stroke="#fff" strokeWidth="4" strokeLinejoin="round" /><path d={SHAPES[e.shape || "shield"]} fill="none" stroke="rgba(0,0,0,.3)" strokeWidth="2" transform="translate(50 50) scale(.84) translate(-50 -50)" />
      <foreignObject x="26" y="26" width="48" height="48"><div style={{ color: "#fff", display: "grid", placeItems: "center", width: 48, height: 48, filter: "drop-shadow(0 2px 2px rgba(0,0,0,.5))" }}><Icon n={e.icon || "bolt"} size={34} fill stroke={1.5} /></div></foreignObject></svg>
  );
}

interface ClubRow { id: number; name: string; tag: string; emblem: Emblem; points: number; wins: number; open: boolean; members: number; rank: number }
interface Detail { club: { id: number; name: string; tag: string; description: string; emblem: Emblem; open: boolean; points: number; wins: number; losses: number; draws: number; goalsFor: number; rank: number }; members: { uid: string; role: string; contributed: number; name: string; photo: string; level: number; rp: number; tag: string }[]; history: { id: number; a: string; b: string; sa: number; sb: number }[]; claimedTiers: number[] }

export default function Clubs() {
  const t = useT();
  const { server, user, go } = useStore();
  const tab = useStore((s) => s.tab.clubs ?? (server?.club ? "overview" : "browse")), setTab = useStore((s) => s.setTab);
  const [list, setList] = useState<ClubRow[]>([]), [q, setQ] = useState(""), [detail, setDetail] = useState<Detail | null>(null), [loading, setLoading] = useState(false);
  const [f, setF] = useState({ name: "", tag: "", description: "", open: true, emblem: { shape: "shield", icon: "bolt", c1: "#2563eb", c2: "#fbbf24" } as Emblem });
  const [invTag, setInvTag] = useState("");
  const clubId = server?.club?.id;
  const loadList = useCallback(() => { setLoading(true); apiGet<{ clubs: ClubRow[] }>(`/api/clubs?q=${encodeURIComponent(q)}`).then((r) => setList(r.clubs)).catch(() => setList([])).finally(() => setLoading(false)); }, [q]);
  const loadDetail = useCallback(() => { if (clubId) apiGet<Detail>(`/api/clubs?id=${clubId}`).then(setDetail).catch(() => setDetail(null)); else setDetail(null); }, [clubId]);
  useEffect(() => { if (user) loadList(); }, [user, loadList]);
  useEffect(() => { loadDetail(); }, [loadDetail, server?.club?.points]);
  if (!user || !server) return <div className="screen"><Header title={t("Clubes")} icon="shield" /><Notice kind="warn">Entre na sua conta para fundar ou participar de clubes. <Btn size="sm" variant="primary" onClick={() => go("auth")}>{t("Entrar")}</Btn></Notice></div>;
  const me = server.club, role = me?.role;
  const doAct = async (action: string, args: Record<string, unknown>, ok?: string) => { const r = await act(action, args, { ok }); if (r) { loadDetail(); loadList(); } return r; };
  const tabs = me ? [{ id: "overview", label: "Visão geral", icon: "home" }, { id: "members", label: "Membros", icon: "users" }, { id: "goals", label: "Metas", icon: "gift" }, { id: "history", label: "Histórico", icon: "clock" }, { id: "manage", label: "Gerenciar", icon: "settings" }, { id: "ranking", label: "Ranking", icon: "trophy" }]
    : [{ id: "browse", label: "Procurar", icon: "eye" }, { id: "create", label: t("Fundar clube"), icon: "plus" }, { id: "invites", label: "Convites", icon: "mail", badge: server.invites.length }, { id: "ranking", label: "Ranking", icon: "trophy" }];
  const ClubList = ({ rows }: { rows: ClubRow[] }) => rows.length === 0 ? <Empty icon="shield" text={loading ? "Carregando…" : "Nenhum clube encontrado."} /> : (
    <div className="flex flex-col gap-2">{rows.map((c) => (
      <div key={c.id} className="panel flex items-center gap-3 p-3"><span className="w-7 text-center font-black text-amber-300">{c.rank}</span><ClubEmblem e={c.emblem} size={46} /><div className="min-w-0 flex-1"><div className="truncate font-black">{c.name} <span className="text-xs text-[var(--dim)]">[{c.tag}]</span></div><div className="text-xs text-[var(--dim)]">{c.members}/{CLUB_MAX_MEMBERS} membros • {fmt(c.points)} pts • {c.wins} vitórias</div></div>
        {!me && (c.open ? <Btn size="sm" variant="green" onClick={() => doAct("clubJoin", { clubId: c.id }, `Você entrou em ${c.name}!`)}>Entrar</Btn> : <span className="chip"><Icon n="lock" size={12} /> convite</span>)}</div>
    ))}</div>
  );
  return (
    <div className="screen">
      <Header title={me ? me.name : t("Clubes")} icon="shield" sub={me ? `[${me.tag}] • ${ROLE_LABEL[me.role]}` : "Funde um clube, convide amigos e dispute o ranking"} right={me && <Btn variant="primary" size="sm" onClick={() => { useStore.getState().setTab("online", "rooms"); useStore.getState().setTab("online_type", "club"); go("online"); }}><Icon n="swords" size={16} /> Partida de clubes</Btn>} />
      <Tabs value={tabs.some((x) => x.id === tab) ? tab : tabs[0].id} onChange={(v) => setTab("clubs", v)} tabs={tabs} />
      <div className="scroll-y mt-2 min-h-0 flex-1 pb-3">
        {tab === "browse" && !me && <div className="flex flex-col gap-3"><div className="flex gap-2"><input className="input" placeholder="Buscar clube pelo nome…" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && loadList()} /><Btn variant="primary" onClick={loadList}><Icon n="eye" size={16} /></Btn></div><ClubList rows={list} /></div>}
        {tab === "ranking" && <ClubList rows={list} />}
        {tab === "invites" && !me && (server.invites.length === 0 ? <Empty icon="mail" text="Você não tem convites de clube." /> : <div className="flex flex-col gap-2">{server.invites.map((i) => <div key={i.clubId} className="panel flex items-center gap-3 p-3"><ClubEmblem e={i.emblem} size={46} /><div className="flex-1 font-black">{i.name} <span className="text-xs text-[var(--dim)]">[{i.tag}]</span></div><Btn size="sm" variant="green" onClick={() => doAct("clubInviteReply", { clubId: i.clubId, accept: true }, "Convite aceito!")}>Aceitar</Btn><Btn size="sm" variant="ghost" onClick={() => doAct("clubInviteReply", { clubId: i.clubId, accept: false })}>Recusar</Btn></div>)}</div>)}
        {tab === "create" && !me && (
          <div className="grid gap-3 md:grid-cols-[1fr_260px]">
            <Panel className="flex flex-col gap-2 p-4">
              <input className="input" placeholder="Nome do clube (3–22)" maxLength={22} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
              <input className="input" placeholder="Sigla (2–4 letras/números)" maxLength={4} value={f.tag} onChange={(e) => setF({ ...f, tag: e.target.value.toUpperCase() })} />
              <textarea className="input" rows={2} maxLength={160} placeholder="Descrição" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.open} onChange={(e) => setF({ ...f, open: e.target.checked })} /> Aberto para qualquer jogador entrar</label>
              <div className="text-xs font-black uppercase text-[var(--dim)]">Escudo</div>
              <div className="flex flex-wrap gap-1.5">{EMBLEM_SHAPES.map((s) => <button key={s} className={`rounded-lg border p-1 ${f.emblem.shape === s ? "border-cyan-300 bg-cyan-300/10" : "border-white/10"}`} onClick={() => setF({ ...f, emblem: { ...f.emblem, shape: s } })}><ClubEmblem e={{ ...f.emblem, shape: s }} size={36} /></button>)}</div>
              <div className="flex flex-wrap gap-1.5">{EMBLEM_ICONS.map((s) => <button key={s} className={`grid h-9 w-9 place-items-center rounded-lg border ${f.emblem.icon === s ? "border-cyan-300 bg-cyan-300/10" : "border-white/10"}`} onClick={() => setF({ ...f, emblem: { ...f.emblem, icon: s } })}><Icon n={s} size={18} /></button>)}</div>
              <div className="flex items-center gap-3 text-xs">Cores <input type="color" value={f.emblem.c1} onChange={(e) => setF({ ...f, emblem: { ...f.emblem, c1: e.target.value } })} /><input type="color" value={f.emblem.c2} onChange={(e) => setF({ ...f, emblem: { ...f.emblem, c2: e.target.value } })} /></div>
              <Btn variant="gold" disabled={f.name.trim().length < 3 || f.tag.length < 2} onClick={() => useStore.getState().ask({ title: "Fundar clube", body: `Fundar “${f.name}” [${f.tag}]?`, cost: { cur: "coins", amount: CLUB_CREATE_COST }, confirmLabel: "Fundar", onConfirm: async () => { const r = await doAct("clubCreate", { ...f }, "Clube fundado!"); if (r) setTab("clubs", "overview"); } })}><Icon n="shield" size={16} /> Fundar clube • <Icon n="coin" size={16} />{fmt(CLUB_CREATE_COST)}</Btn>
            </Panel>
            <Panel className="grid place-items-center gap-2 p-4 text-center"><ClubEmblem e={f.emblem} size={140} /><div className="title text-xl">{f.name || "Seu clube"}</div><div className="text-[var(--dim)]">[{f.tag || "TAG"}]</div></Panel>
          </div>
        )}
        {me && detail && tab === "overview" && (
          <div className="grid gap-3 md:grid-cols-2">
            <Panel className="flex items-center gap-4 p-4"><ClubEmblem e={detail.club.emblem} size={110} /><div><div className="title text-2xl">{detail.club.name}</div><div className="text-sm text-[var(--dim)]">{detail.club.description || "Sem descrição."}</div><div className="mt-2 flex flex-wrap gap-1.5"><span className="chip">#{detail.club.rank} no ranking</span><span className="chip">{detail.members.length}/{CLUB_MAX_MEMBERS} membros</span><span className="chip">{detail.club.open ? "Aberto" : "Só convite"}</span></div></div></Panel>
            <Panel className="grid grid-cols-3 gap-2 p-4 text-center">{[["Pontos", fmt(detail.club.points)], ["Vitórias", detail.club.wins], ["Empates", detail.club.draws], ["Derrotas", detail.club.losses], ["Gols", detail.club.goalsFor], ["Ranking", `#${detail.club.rank}`]].map(([k, v]) => <div key={String(k)} className="rounded-xl bg-black/25 p-3"><div className="text-xl font-black">{v}</div><div className="text-[0.65rem] uppercase text-[var(--dim)]">{k}</div></div>)}</Panel>
            <Panel className="p-4 md:col-span-2"><div className="title mb-2 text-lg">Como o clube ganha pontos</div><p className="text-sm text-[var(--dim)]">Vitórias, empates e derrotas online verificadas de qualquer membro rendem +10/+4/+2 pontos ao clube. Partidas de clubes contra outros clubes valem +30/+10/+5 e entram no histórico. Pontos desbloqueiam as metas coletivas.</p></Panel>
          </div>
        )}
        {me && detail && tab === "members" && (
          <div className="flex flex-col gap-2">
            {(role === "leader" || role === "officer") && <div className="flex gap-2"><input className="input" placeholder="Convidar pelo ID do jogador (BB-XXXXXX)" value={invTag} onChange={(e) => setInvTag(e.target.value.toUpperCase())} /><Btn variant="primary" disabled={invTag.length < 6} onClick={async () => { const r = await doAct("clubInvite", { tag: invTag }, "Convite enviado!"); if (r) setInvTag(""); }}><Icon n="send" size={16} /> {t("Convidar")}</Btn></div>}
            {detail.members.map((m) => (
              <div key={m.uid} className="panel flex items-center gap-3 p-2.5"><Avatar photo={m.photo} name={m.name} size={40} level={m.level} /><div className="min-w-0 flex-1"><div className="truncate font-black">{m.name} {m.uid === user.uid && <span className="text-xs text-cyan-300">(você)</span>}</div><div className="text-xs text-[var(--dim)]">{ROLE_LABEL[m.role]} • {m.rp} PR • {m.contributed} pts p/ clube</div></div>
                {m.uid !== user.uid && <div className="flex gap-1">
                  {role === "leader" && m.role === "member" && <Btn size="sm" variant="ghost" onClick={() => doAct("clubManage", { target: m.uid, op: "promote" })}>Promover</Btn>}
                  {role === "leader" && m.role === "officer" && <Btn size="sm" variant="ghost" onClick={() => doAct("clubManage", { target: m.uid, op: "demote" })}>Rebaixar</Btn>}
                  {role === "leader" && <Btn size="sm" variant="ghost" onClick={() => useStore.getState().ask({ title: "Transferir liderança", body: `Transferir a liderança para ${m.name}?`, danger: true, onConfirm: async () => { await doAct("clubManage", { target: m.uid, op: "transfer" }); } })}><Icon n="crown" size={14} /></Btn>}
                  {(role === "leader" || (role === "officer" && m.role === "member")) && <Btn size="sm" variant="danger" onClick={() => useStore.getState().ask({ title: "Expulsar membro", body: `Expulsar ${m.name} do clube?`, danger: true, onConfirm: async () => { await doAct("clubManage", { target: m.uid, op: "kick" }); } })}><Icon n="x" size={14} /></Btn>}</div>}
              </div>
            ))}
          </div>
        )}
        {me && detail && tab === "goals" && (
          <div className="grid gap-2 md:grid-cols-2">{CLUB_TIERS.map((tr, i) => { const ok = detail.club.points >= tr.points, done = detail.claimedTiers.includes(i); return (
            <div key={i} className="panel flex items-center gap-3 p-3"><div className={`grid h-12 w-12 place-items-center rounded-xl ${ok ? "bg-amber-400/20 text-amber-300" : "bg-white/5"}`}><Icon n={ok ? "gift" : "lock"} size={24} /></div><div className="flex-1"><div className="font-black">Meta de {fmt(tr.points)} pontos</div><div className="text-xs text-[var(--dim)]">{fmt(Math.min(detail.club.points, tr.points))}/{fmt(tr.points)}</div><RewardChips r={{ coins: tr.coins, gems: tr.gems }} /></div><Btn size="sm" variant={ok && !done ? "gold" : "ghost"} disabled={!ok || done} onClick={() => doAct("clubTierClaim", { tier: i })}>{done ? "✓" : "Resgatar"}</Btn></div>); })}</div>
        )}
        {me && detail && tab === "history" && (detail.history.length === 0 ? <Empty icon="clock" text="Nenhuma partida entre clubes ainda." /> : <div className="flex flex-col gap-2">{detail.history.map((h) => <div key={h.id} className="panel flex items-center justify-center gap-4 p-3 font-black"><span className="flex-1 text-right">{h.a}</span><span className="rounded-lg bg-black/40 px-3 py-1 text-xl tabular-nums">{h.sa} × {h.sb}</span><span className="flex-1">{h.b}</span></div>)}</div>)}
        {me && detail && tab === "manage" && (
          <div className="flex flex-col gap-3">
            {(role === "leader" || role === "officer") && <Panel className="flex flex-col gap-2 p-4"><div className="title text-lg">Editar clube</div><EditClub detail={detail} onSave={(d) => doAct("clubUpdate", d, "Clube atualizado!")} /></Panel>}
            <Panel className="flex flex-wrap gap-2 p-4"><Btn variant="danger" onClick={() => useStore.getState().ask({ title: "Sair do clube", body: role === "leader" && detail.members.length > 1 ? "Transfira a liderança antes de sair." : "Tem certeza que deseja sair?", danger: true, onConfirm: async () => { await doAct("clubLeave", {}, "Você saiu do clube."); setTab("clubs", "browse"); } })}><Icon n="logout" size={16} /> Sair do clube</Btn>
              {role === "leader" && <Btn variant="danger" onClick={() => useStore.getState().ask({ title: "Dissolver clube", body: "Isto remove o clube e todos os membros. Não pode ser desfeito.", danger: true, confirmLabel: "Dissolver", onConfirm: async () => { await doAct("clubDisband", {}, "Clube dissolvido."); setTab("clubs", "browse"); } })}><Icon n="trash" size={16} /> Dissolver clube</Btn>}</Panel>
          </div>
        )}
      </div>
    </div>
  );
}

function EditClub({ detail, onSave }: { detail: Detail; onSave: (d: { description: string; open: boolean; emblem: Emblem }) => void }) {
  const [d, setD] = useState(detail.club.description), [open, setOpen] = useState(detail.club.open), [e, setE] = useState<Emblem>(detail.club.emblem);
  return (<><textarea className="input" rows={2} maxLength={160} value={d} onChange={(x) => setD(x.target.value)} /><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={open} onChange={(x) => setOpen(x.target.checked)} /> Aberto para entrar</label>
    <div className="flex flex-wrap items-center gap-2">{EMBLEM_SHAPES.map((s) => <button key={s} className={`rounded-lg border p-1 ${e.shape === s ? "border-cyan-300" : "border-white/10"}`} onClick={() => setE({ ...e, shape: s })}><ClubEmblem e={{ ...e, shape: s }} size={32} /></button>)}{EMBLEM_ICONS.map((s) => <button key={s} className={`grid h-8 w-8 place-items-center rounded-lg border ${e.icon === s ? "border-cyan-300" : "border-white/10"}`} onClick={() => setE({ ...e, icon: s })}><Icon n={s} size={16} /></button>)}<input type="color" value={e.c1} onChange={(x) => setE({ ...e, c1: x.target.value })} /><input type="color" value={e.c2} onChange={(x) => setE({ ...e, c2: x.target.value })} /></div>
    <Btn variant="green" onClick={() => onSave({ description: d, open, emblem: e })}>Salvar alterações</Btn></>);
}
