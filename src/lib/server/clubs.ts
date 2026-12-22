/* eslint-disable @typescript-eslint/no-explicit-any */
import { and, desc, eq, ilike, sql } from "drizzle-orm";
import { db } from "@/db";
import * as S from "@/db/schema";
import { CLUB_CREATE_COST, CLUB_MAX_MEMBERS, CLUB_TIERS } from "@/game/clubs";
import { levelInfo } from "@/game/progression";
import { DAY_MS } from "@/game/util";
import { ApiError, type AuthUser } from "./http";
import { claimOnce, grant, lockPlayer, type Tx } from "./core";

type Ctx = { user: AuthUser; a: any };
const ROLE_RANK: Record<string, number> = { leader: 3, officer: 2, member: 1 };

async function memberOf(tx: Tx, uid: string) {
  const [m] = await tx.select().from(S.clubMembers).where(eq(S.clubMembers.uid, uid)).for("update");
  return m;
}
async function count(tx: Tx, clubId: number) {
  const [{ n }] = await tx.select({ n: sql<number>`count(*)::int` }).from(S.clubMembers).where(eq(S.clubMembers.clubId, clubId));
  return n;
}
function emblemOf(e: any) {
  const hex = (v: unknown, d: string) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v : d);
  return {
    shape: ["shield", "circle", "hex", "diamond", "star"].includes(e?.shape) ? e.shape : "shield",
    icon: ["bolt", "flame", "crown", "star", "skull", "wing", "paw", "disc"].includes(e?.icon) ? e.icon : "bolt",
    c1: hex(e?.c1, "#2563eb"), c2: hex(e?.c2, "#fbbf24"),
  };
}
const clean = (v: unknown, max: number) => String(v ?? "").replace(/[<>]/g, "").trim().slice(0, max);

async function clubCreate({ user, a }: Ctx) {
  const name = clean(a.name, 22).replace(/[^\p{L}\p{N} _.-]/gu, "");
  const tag = clean(a.tag, 4).toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (name.length < 3 || tag.length < 2) throw new ApiError(400, "Nome (3+) e sigla (2-4) são obrigatórios.");
  return db.transaction(async (tx) => {
    const p = await lockPlayer(tx, user.uid);
    if (await memberOf(tx, user.uid)) throw new ApiError(409, "Você já está em um clube.");
    if (p.coins < CLUB_CREATE_COST) throw new ApiError(402, "Moedas insuficientes para fundar o clube.", "insufficient_funds");
    const ins = await tx.insert(S.clubs).values({ name, tag, description: clean(a.description, 160), emblem: emblemOf(a.emblem), ownerUid: user.uid, open: a.open !== false }).onConflictDoNothing().returning({ id: S.clubs.id });
    if (!ins.length) throw new ApiError(409, "Nome ou sigla já em uso.", "taken");
    await tx.update(S.players).set({ coins: sql`${S.players.coins} - ${CLUB_CREATE_COST}` }).where(eq(S.players.uid, user.uid));
    await tx.insert(S.purchases).values({ uid: user.uid, kind: "club", refId: String(ins[0].id), currency: "coins", price: CLUB_CREATE_COST });
    await tx.insert(S.clubMembers).values({ uid: user.uid, clubId: ins[0].id, role: "leader" });
    return { ok: true, clubId: ins[0].id };
  });
}

async function clubJoin({ user, a }: Ctx) {
  return db.transaction(async (tx) => {
    await lockPlayer(tx, user.uid);
    if (await memberOf(tx, user.uid)) throw new ApiError(409, "Você já está em um clube.");
    const id = Number(a.clubId);
    const [c] = await tx.select().from(S.clubs).where(eq(S.clubs.id, id)).for("update");
    if (!c) throw new ApiError(404, "Clube não encontrado.");
    const invited = (await tx.select().from(S.clubInvites).where(and(eq(S.clubInvites.clubId, id), eq(S.clubInvites.uid, user.uid)))).length > 0;
    if (!c.open && !invited) throw new ApiError(403, "Este clube é apenas por convite.");
    if ((await count(tx, id)) >= CLUB_MAX_MEMBERS) throw new ApiError(409, "Clube lotado.");
    await tx.insert(S.clubMembers).values({ uid: user.uid, clubId: id, role: "member" });
    await tx.delete(S.clubInvites).where(eq(S.clubInvites.uid, user.uid));
    return { ok: true };
  });
}

async function clubLeave({ user }: Ctx) {
  return db.transaction(async (tx) => {
    const m = await memberOf(tx, user.uid);
    if (!m) throw new ApiError(404, "Você não está em um clube.");
    const n = await count(tx, m.clubId);
    if (m.role === "leader" && n > 1) throw new ApiError(409, "Transfira a liderança antes de sair.");
    await tx.delete(S.clubMembers).where(eq(S.clubMembers.uid, user.uid));
    if (n <= 1) { await tx.delete(S.clubs).where(eq(S.clubs.id, m.clubId)); await tx.delete(S.clubInvites).where(eq(S.clubInvites.clubId, m.clubId)); }
    return { ok: true };
  });
}

async function clubInvite({ user, a }: Ctx) {
  return db.transaction(async (tx) => {
    const me = await memberOf(tx, user.uid);
    if (!me || ROLE_RANK[me.role] < 2) throw new ApiError(403, "Apenas líderes e oficiais podem convidar.");
    const tag = clean(a.tag, 12).toUpperCase();
    const [t] = await tx.select().from(S.players).where(eq(S.players.tag, tag));
    if (!t) throw new ApiError(404, "Jogador não encontrado pelo ID.");
    if (await memberOf(tx, t.uid)) throw new ApiError(409, "Este jogador já está em um clube.");
    await tx.insert(S.clubInvites).values({ clubId: me.clubId, uid: t.uid, fromUid: user.uid }).onConflictDoNothing();
    return { ok: true, name: t.name };
  });
}

async function clubInviteReply({ user, a }: Ctx) {
  const id = Number(a.clubId);
  if (!a.accept) { await db.delete(S.clubInvites).where(and(eq(S.clubInvites.clubId, id), eq(S.clubInvites.uid, user.uid))); return { ok: true }; }
  return clubJoin({ user, a: { clubId: id } });
}

async function clubManage({ user, a }: Ctx) {
  return db.transaction(async (tx) => {
    const me = await memberOf(tx, user.uid);
    if (!me) throw new ApiError(404, "Você não está em um clube.");
    const [t] = await tx.select().from(S.clubMembers).where(and(eq(S.clubMembers.uid, String(a.target)), eq(S.clubMembers.clubId, me.clubId))).for("update");
    if (!t || t.uid === me.uid) throw new ApiError(404, "Membro inválido.");
    const op = String(a.op);
    if (op === "kick") {
      if (ROLE_RANK[me.role] < 2 || ROLE_RANK[t.role] >= ROLE_RANK[me.role]) throw new ApiError(403, "Sem permissão para expulsar.");
      await tx.delete(S.clubMembers).where(eq(S.clubMembers.uid, t.uid));
    } else if (op === "promote" || op === "demote") {
      if (me.role !== "leader") throw new ApiError(403, "Apenas o líder altera cargos.");
      await tx.update(S.clubMembers).set({ role: op === "promote" ? "officer" : "member" }).where(eq(S.clubMembers.uid, t.uid));
    } else if (op === "transfer") {
      if (me.role !== "leader") throw new ApiError(403, "Apenas o líder transfere a liderança.");
      await tx.update(S.clubMembers).set({ role: "leader" }).where(eq(S.clubMembers.uid, t.uid));
      await tx.update(S.clubMembers).set({ role: "officer" }).where(eq(S.clubMembers.uid, me.uid));
      await tx.update(S.clubs).set({ ownerUid: t.uid }).where(eq(S.clubs.id, me.clubId));
    } else throw new ApiError(400, "Operação inválida.");
    return { ok: true };
  });
}

async function clubUpdate({ user, a }: Ctx) {
  return db.transaction(async (tx) => {
    const me = await memberOf(tx, user.uid);
    if (!me || ROLE_RANK[me.role] < 2) throw new ApiError(403, "Apenas líderes e oficiais editam o clube.");
    await tx.update(S.clubs).set({ description: clean(a.description, 160), emblem: emblemOf(a.emblem), open: a.open !== false }).where(eq(S.clubs.id, me.clubId));
    return { ok: true };
  });
}

async function clubDisband({ user }: Ctx) {
  return db.transaction(async (tx) => {
    const me = await memberOf(tx, user.uid);
    if (!me || me.role !== "leader") throw new ApiError(403, "Apenas o líder pode dissolver o clube.");
    await tx.delete(S.clubMembers).where(eq(S.clubMembers.clubId, me.clubId));
    await tx.delete(S.clubInvites).where(eq(S.clubInvites.clubId, me.clubId));
    await tx.delete(S.clubs).where(eq(S.clubs.id, me.clubId));
    return { ok: true };
  });
}

async function clubTierClaim({ user, a }: Ctx) {
  return db.transaction(async (tx) => {
    await lockPlayer(tx, user.uid);
    const me = await memberOf(tx, user.uid);
    if (!me) throw new ApiError(404, "Você não está em um clube.");
    const [c] = await tx.select().from(S.clubs).where(eq(S.clubs.id, me.clubId));
    const tier = CLUB_TIERS[Number(a.tier)];
    if (!tier || c.points < tier.points) throw new ApiError(409, "Meta do clube ainda não alcançada.", "not_done");
    if (Date.now() - me.joinedAt.getTime() < DAY_MS) throw new ApiError(409, "Entre há pelo menos 24h para resgatar recompensas do clube.");
    await claimOnce(tx, user.uid, `clubtier:${me.clubId}:${Number(a.tier)}`);
    const g = await grant(tx, user.uid, { coins: tier.coins, gems: tier.gems, xp: 100 }, "club");
    return { ok: true, granted: g };
  });
}

export async function clubAfterMatch(tx: Tx, m: typeof S.onlineMatches.$inferSelect, sh: number, sa: number) {
  const bump = async (clubId: number, gf: number, ga: number) => {
    const r = gf > ga ? "w" : gf < ga ? "l" : "d";
    await tx.update(S.clubs).set({
      points: sql`${S.clubs.points} + ${r === "w" ? 30 : r === "d" ? 10 : 5}`, wins: sql`${S.clubs.wins} + ${r === "w" ? 1 : 0}`,
      losses: sql`${S.clubs.losses} + ${r === "l" ? 1 : 0}`, draws: sql`${S.clubs.draws} + ${r === "d" ? 1 : 0}`, goalsFor: sql`${S.clubs.goalsFor} + ${gf}`,
    }).where(eq(S.clubs.id, clubId));
  };
  if (m.clubHome && m.clubAway && m.mode === "club") {
    await bump(m.clubHome, sh, sa); await bump(m.clubAway, sa, sh);
    await tx.insert(S.clubMatches).values({ matchId: m.id, clubA: m.clubHome, clubB: m.clubAway, scoreA: sh, scoreB: sa }).onConflictDoNothing();
    return;
  }
  // partidas online verificadas rendem pontos ao clube do jogador
  const uids = [...(m.home as string[]), ...(m.away as string[])];
  for (const uid of uids) {
    const [mem] = await tx.select().from(S.clubMembers).where(eq(S.clubMembers.uid, uid));
    if (!mem) continue;
    const home = (m.home as string[]).includes(uid);
    const gf = home ? sh : sa, ga = home ? sa : sh;
    const pts = gf > ga ? 10 : gf === ga ? 4 : 2;
    await tx.update(S.clubs).set({ points: sql`${S.clubs.points} + ${pts}` }).where(eq(S.clubs.id, mem.clubId));
    await tx.update(S.clubMembers).set({ contributed: sql`${S.clubMembers.contributed} + ${pts}` }).where(eq(S.clubMembers.uid, uid));
  }
}

export async function listClubs(q: string) {
  const rows = await db.select().from(S.clubs).where(q ? ilike(S.clubs.name, `%${q.replace(/[%_]/g, "")}%`) : undefined).orderBy(desc(S.clubs.points)).limit(40);
  const counts = await db.select({ clubId: S.clubMembers.clubId, n: sql<number>`count(*)::int` }).from(S.clubMembers).groupBy(S.clubMembers.clubId);
  const cm = new Map(counts.map((c) => [c.clubId, c.n]));
  return rows.map((c, i) => ({ id: c.id, name: c.name, tag: c.tag, emblem: c.emblem, points: c.points, wins: c.wins, open: c.open, members: cm.get(c.id) ?? 0, rank: i + 1 }));
}

export async function clubDetail(id: number, uid: string) {
  const [c] = await db.select().from(S.clubs).where(eq(S.clubs.id, id));
  if (!c) throw new ApiError(404, "Clube não encontrado.");
  const members = await db.select({ uid: S.clubMembers.uid, role: S.clubMembers.role, contributed: S.clubMembers.contributed, name: S.players.name, photo: S.players.photo, xp: S.players.xp, rp: S.players.rp, tag: S.players.tag })
    .from(S.clubMembers).innerJoin(S.players, eq(S.players.uid, S.clubMembers.uid)).where(eq(S.clubMembers.clubId, id)).orderBy(desc(S.clubMembers.contributed));
  const hist = await db.select().from(S.clubMatches).where(sql`${S.clubMatches.clubA} = ${id} or ${S.clubMatches.clubB} = ${id}`).orderBy(desc(S.clubMatches.createdAt)).limit(10);
  const names = await db.select({ id: S.clubs.id, name: S.clubs.name }).from(S.clubs);
  const nm = new Map(names.map((n) => [n.id, n.name]));
  const [{ n: above }] = await db.select({ n: sql<number>`count(*)::int` }).from(S.clubs).where(sql`${S.clubs.points} > ${c.points}`);
  const claimedRows = await db.select({ k: S.claims.key }).from(S.claims).where(and(eq(S.claims.uid, uid), sql`${S.claims.key} like ${`clubtier:${id}:%`}`));
  return {
    club: { id: c.id, name: c.name, tag: c.tag, description: c.description, emblem: c.emblem, open: c.open, points: c.points, wins: c.wins, losses: c.losses, draws: c.draws, goalsFor: c.goalsFor, rank: above + 1 },
    members: members.map((m) => ({ ...m, level: levelInfo(m.xp).level, xp: undefined })),
    history: hist.map((h) => ({ id: h.id, a: nm.get(h.clubA) ?? "?", b: nm.get(h.clubB) ?? "?", sa: h.scoreA, sb: h.scoreB, at: h.createdAt })),
    claimedTiers: claimedRows.map((r) => Number(r.k.split(":")[2])),
  };
}

export const clubActions: Record<string, (c: Ctx) => Promise<any>> = {
  clubCreate, clubJoin, clubLeave, clubInvite, clubInviteReply, clubManage, clubUpdate, clubDisband, clubTierClaim,
};
