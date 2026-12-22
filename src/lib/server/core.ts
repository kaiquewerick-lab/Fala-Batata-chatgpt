import { and, eq, inArray, like, or, sql } from "drizzle-orm";
import { db } from "@/db";
import * as S from "@/db/schema";
import { ITEM_BY_ID, STARTER_IDS, coinEq, sanitizeLoadoutShape, type Loadout } from "@/game/catalog";
import { CHALLENGES } from "@/game/competitions";
import { ACHIEVEMENTS, DAILY_LOGIN, LEAGUES, PASS_SEASON_XP, PASS_TIERS, PASS_XP, dailyQuests, leagueOf, levelInfo, levelUpReward, weeklyQuests, type Reward, type Stat } from "@/game/progression";
import { DAY_MS, dayIndex, dayKey, seasonIdOf, weekIndex } from "@/game/util";
import { ApiError, type AuthUser } from "./http";

export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export type PlayerRow = typeof S.players.$inferSelect;

const TAG_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const randTag = () => "BB-" + Array.from({ length: 6 }, () => TAG_CHARS[Math.floor(Math.random() * TAG_CHARS.length)]).join("");

export const REGIONS = ["BR", "LATAM", "NA", "EU", "ASIA", "OCE", "AFR"];

export async function lockPlayer(tx: Tx, uid: string): Promise<PlayerRow> {
  const [p] = await tx.select().from(S.players).where(eq(S.players.uid, uid)).for("update");
  if (!p) throw new ApiError(404, "Perfil não encontrado.", "no_player");
  return p;
}

export async function claimOnce(tx: Tx, uid: string, key: string) {
  const r = await tx.insert(S.claims).values({ uid, key }).onConflictDoNothing().returning({ k: S.claims.key });
  if (!r.length) throw new ApiError(409, "Recompensa já resgatada.", "already_claimed");
}

export async function tryClaim(tx: Tx, uid: string, key: string) {
  const r = await tx.insert(S.claims).values({ uid, key }).onConflictDoNothing().returning({ k: S.claims.key });
  return r.length > 0;
}

export async function bump(tx: Tx, uid: string, key: string, n: number) {
  if (!n) return;
  await tx.insert(S.counters).values({ uid, key, value: n }).onConflictDoUpdate({
    target: [S.counters.uid, S.counters.key], set: { value: sql`${S.counters.value} + ${n}` },
  });
}
export async function getCounter(tx: Tx | typeof db, uid: string, key: string) {
  const [r] = await tx.select({ v: S.counters.value }).from(S.counters).where(and(eq(S.counters.uid, uid), eq(S.counters.key, key)));
  return r?.v ?? 0;
}
export async function bumpStats(tx: Tx, uid: string, stats: Partial<Record<Stat, number>>) {
  const dk = dayKey(), wk = weekIndex();
  for (const [s, n] of Object.entries(stats)) {
    if (!n) continue;
    await bump(tx, uid, `day:${dk}:${s}`, n);
    await bump(tx, uid, `wk:${wk}:${s}`, n);
    await bump(tx, uid, `tot:${s}`, n);
  }
}

export interface GrantResult { coins: number; gems: number; xp: number; items: string[]; dupes: string[]; levelUp?: number }

export async function grant(tx: Tx, uid: string, r: Reward & { passXp?: number }, source: string): Promise<GrantResult> {
  const res: GrantResult = { coins: r.coins || 0, gems: r.gems || 0, xp: r.xp || 0, items: [], dupes: [] };
  if (r.item) {
    const it = ITEM_BY_ID[r.item];
    if (it) {
      const ins = await tx.insert(S.inventory).values({ uid, itemId: r.item, source }).onConflictDoNothing().returning({ i: S.inventory.itemId });
      if (ins.length) res.items.push(r.item);
      else { res.dupes.push(r.item); res.coins += Math.round(coinEq(it) * 0.25); }
    }
  }
  let levelUp: number | undefined;
  if (res.xp > 0) {
    const [cur] = await tx.select({ xp: S.players.xp }).from(S.players).where(eq(S.players.uid, uid));
    const before = levelInfo(cur?.xp ?? 0).level;
    const after = levelInfo((cur?.xp ?? 0) + res.xp).level;
    for (let l = before + 1; l <= after; l++) { const b = levelUpReward(l); res.coins += b.coins; res.gems += b.gems; }
    if (after > before) levelUp = after;
  }
  res.levelUp = levelUp;
  const set: Record<string, unknown> = { updatedAt: new Date() };
  if (res.coins) set.coins = sql`${S.players.coins} + ${res.coins}`;
  if (res.gems) set.gems = sql`${S.players.gems} + ${res.gems}`;
  if (res.xp) set.xp = sql`${S.players.xp} + ${res.xp}`;
  if (r.passXp) set.seasonXp = sql`${S.players.seasonXp} + ${r.passXp}`;
  if (r.boostCoins) set.boostCoins = sql`${S.players.boostCoins} + ${r.boostCoins}`;
  await tx.update(S.players).set(set).where(eq(S.players.uid, uid));
  return res;
}

export async function ensurePlayer(u: AuthUser): Promise<PlayerRow> {
  return db.transaction(async (tx) => {
    let [p] = await tx.select().from(S.players).where(eq(S.players.uid, u.uid)).for("update");
    if (!p) {
      const name = (u.name || u.email.split("@")[0] || "Jogador").replace(/[^\p{L}\p{N} _.-]/gu, "").slice(0, 20) || "Jogador";
      const photo = /^https:\/\/[a-z0-9.-]*googleusercontent\.com\//i.test(u.picture) ? u.picture.slice(0, 500) : "";
      for (let i = 0; i < 8 && !p; i++) {
        await tx.insert(S.players).values({ uid: u.uid, tag: randTag(), name, photo, region: "BR", loadout: sanitizeLoadoutShape(null), seasonId: seasonIdOf() }).onConflictDoNothing();
        [p] = await tx.select().from(S.players).where(eq(S.players.uid, u.uid)).for("update");
      }
      if (!p) throw new ApiError(500, "Falha ao criar perfil.");
      await tx.insert(S.inventory).values(STARTER_IDS.map((itemId) => ({ uid: u.uid, itemId, source: "starter" }))).onConflictDoNothing();
      return p;
    }
    const season = seasonIdOf();
    if (p.seasonId !== season) {
      // Virada de temporada: recompensa pela liga alcançada (idempotente) e redução parcial de pontos.
      if (p.seasonId && p.matches > 0 && (await tryClaim(tx, u.uid, `season:${p.seasonId}`))) {
        const lg = LEAGUES[leagueOf(p.rp).idx];
        await grant(tx, u.uid, { coins: lg.reward.coins, gems: lg.reward.gems }, "season");
      }
      await tx.update(S.players).set({ seasonId: season, seasonXp: 0, passPremium: "", rp: Math.floor(p.rp * 0.6) }).where(eq(S.players.uid, u.uid));
      [p] = await tx.select().from(S.players).where(eq(S.players.uid, u.uid)).for("update");
    }
    return p;
  });
}

export function publicPlayer(p: PlayerRow) {
  const li = levelInfo(p.xp);
  const lg = leagueOf(p.rp);
  return {
    uid: p.uid, tag: p.tag, name: p.name, photo: p.photo, bio: p.bio, region: p.region, level: li.level,
    rp: p.rp, league: lg.label, leagueIdx: lg.idx, wins: p.wins, losses: p.losses, draws: p.draws, matches: p.matches,
    goalsFor: p.goalsFor, goalsAgainst: p.goalsAgainst, cleanSheets: p.cleanSheets, loadout: sanitizeLoadoutShape(p.loadout as Partial<Loadout>),
  };
}

export async function buildState(uid: string) {
  const [p] = await db.select().from(S.players).where(eq(S.players.uid, uid));
  if (!p) throw new ApiError(404, "Perfil não encontrado.");
  const now = Date.now();
  const dk = dayKey(now), wk = weekIndex(now), season = seasonIdOf(now), day = dayIndex(now);
  const [invRows, ctrRows, memberRows] = await Promise.all([
    db.select({ id: S.inventory.itemId }).from(S.inventory).where(eq(S.inventory.uid, uid)),
    db.select().from(S.counters).where(and(eq(S.counters.uid, uid), or(like(S.counters.key, `day:${dk}:%`), like(S.counters.key, `wk:${wk}:%`), like(S.counters.key, "tot:%"), like(S.counters.key, `ev:${wk}`), like(S.counters.key, `ev:${wk - 1}`)))),
    db.select().from(S.clubMembers).where(eq(S.clubMembers.uid, uid)),
  ]);
  const ctr: Record<string, number> = Object.fromEntries(ctrRows.map((r) => [r.key, r.value]));
  const dq = dailyQuests(day), wq = weeklyQuests(wk);
  const claimKeys = [
    ...dq.map((q) => `q:${dk}:${q.id}`), ...wq.map((q) => `qw:${wk}:${q.id}`), ...ACHIEVEMENTS.map((a) => `ach:${a.id}`),
    ...Array.from({ length: PASS_TIERS }, (_, i) => [`pass:${season}:${i + 1}:free`, `pass:${season}:${i + 1}:premium`]).flat(),
    `login:${dk}`, `event:${wk - 1}`, ...CHALLENGES.map((c) => `chal:${c.id}`),
  ];
  const claimRows = await db.select({ k: S.claims.key }).from(S.claims).where(and(eq(S.claims.uid, uid), inArray(S.claims.key, claimKeys)));
  const claimed = new Set(claimRows.map((r) => r.k));
  const li = levelInfo(p.xp), lg = leagueOf(p.rp);
  const inv = invRows.map((r) => r.id);
  const statVal = (stat: string, scope: string) => {
    if (stat === "level") return li.level;
    if (stat === "items") return inv.length;
    if (stat === "league") return lg.idx;
    return ctr[`${scope}:${stat}`] ?? 0;
  };
  const yesterday = dayKey(now - DAY_MS);
  const streakAlive = p.lastLogin === dk || p.lastLogin === yesterday;
  const streak = streakAlive ? p.loginStreak : 0;
  const claimedToday = p.lastLogin === dk;

  let club = null, invites: unknown[] = [];
  if (memberRows[0]) {
    const [c] = await db.select().from(S.clubs).where(eq(S.clubs.id, memberRows[0].clubId));
    if (c) club = { id: c.id, name: c.name, tag: c.tag, role: memberRows[0].role, emblem: c.emblem, points: c.points };
  }
  const invRowsC = await db.select({ clubId: S.clubInvites.clubId, name: S.clubs.name, tag: S.clubs.tag, emblem: S.clubs.emblem }).from(S.clubInvites).innerJoin(S.clubs, eq(S.clubs.id, S.clubInvites.clubId)).where(eq(S.clubInvites.uid, uid));
  invites = invRowsC;
  const recent = await db.select().from(S.matchLog).where(eq(S.matchLog.uid, uid)).orderBy(sql`${S.matchLog.createdAt} desc`).limit(12);
  const tier = Math.min(PASS_TIERS, Math.floor(p.seasonXp / PASS_XP));

  return {
    serverTime: now,
    player: {
      ...publicPlayer(p), coins: p.coins, gems: p.gems, xp: p.xp, levelInfo: li, leagueInfo: { idx: lg.idx, div: lg.div, progress: lg.progress, label: lg.label },
      boostCoins: p.boostCoins, boostXp: p.boostXp, createdAt: p.createdAt,
    },
    inventory: inv,
    loadout: sanitizeLoadoutShape(p.loadout as Partial<Loadout>),
    daily: { streak, claimedToday, nextDay: claimedToday ? ((streak - 1) % 7) + 1 : (streak % 7) + 1, rewards: DAILY_LOGIN },
    quests: {
      daily: dq.map((q) => ({ ...q, progress: Math.min(q.target, statVal(q.stat, `day:${dk}`)), claimed: claimed.has(`q:${dk}:${q.id}`) })),
      weekly: wq.map((q) => ({ ...q, progress: Math.min(q.target, statVal(q.stat, `wk:${wk}`)), claimed: claimed.has(`qw:${wk}:${q.id}`) })),
    },
    achievements: ACHIEVEMENTS.map((a) => ({ ...a, progress: Math.min(a.target, statVal(a.stat, "tot")), claimed: claimed.has(`ach:${a.id}`) })),
    pass: {
      season, xp: p.seasonXp, tier, premium: p.passPremium === season,
      claimed: [...claimed].filter((k) => k.startsWith(`pass:${season}:`)).map((k) => k.split(":").slice(2).join(":")),
    },
    event: { week: wk, points: ctr[`ev:${wk}`] ?? 0, prevPoints: ctr[`ev:${wk - 1}`] ?? 0, prevClaimed: claimed.has(`event:${wk - 1}`) },
    club, invites, recent, challenges: CHALLENGES.filter((c) => claimed.has(`chal:${c.id}`)).map((c) => c.id),
  };
}

export { PASS_SEASON_XP };
