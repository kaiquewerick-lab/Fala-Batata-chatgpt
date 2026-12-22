import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import * as S from "@/db/schema";
import { route } from "@/lib/server/http";
import { listClubs } from "@/lib/server/clubs";
import { weekIndex } from "@/game/util";
import { levelInfo, leagueOf } from "@/game/progression";

export const dynamic = "force-dynamic";

const cols = { uid: S.players.uid, name: S.players.name, photo: S.players.photo, rp: S.players.rp, xp: S.players.xp, wins: S.players.wins, region: S.players.region, tag: S.players.tag, matches: S.players.matches };
type Row = { uid: string; name: string; photo: string; rp: number; xp: number; wins: number; region: string; tag: string; matches: number; score?: number };
const shape = (r: Row, i: number) => ({ rank: i + 1, uid: r.uid, name: r.name, photo: r.photo, rp: r.rp, level: levelInfo(r.xp).level, wins: r.wins, region: r.region, tag: r.tag, league: leagueOf(r.rp).label, score: r.score ?? r.rp });

export const GET = route(async ({ req, user }) => {
  const sp = new URL(req.url).searchParams;
  const scope = sp.get("scope") || "global";
  if (scope === "clubs") return { rows: await listClubs("") };
  const [me] = await db.select(cols).from(S.players).where(eq(S.players.uid, user.uid));
  if (scope === "event") {
    const key = `ev:${weekIndex()}`;
    const rows = await db.select({ ...cols, score: S.counters.value }).from(S.counters).innerJoin(S.players, eq(S.players.uid, S.counters.uid)).where(eq(S.counters.key, key)).orderBy(desc(S.counters.value)).limit(50);
    const mine = (await db.select({ v: S.counters.value }).from(S.counters).where(and(eq(S.counters.uid, user.uid), eq(S.counters.key, key))))[0]?.v ?? 0;
    const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(S.counters).where(and(eq(S.counters.key, key), sql`${S.counters.value} > ${mine}`));
    return { rows: rows.map(shape), me: mine > 0 ? { rank: n + 1, score: mine } : null };
  }
  let where;
  if (scope === "region") where = eq(S.players.region, sp.get("region") || me?.region || "BR");
  if (scope === "friends") {
    const uids = (sp.get("uids") || "").split(",").filter(Boolean).slice(0, 200);
    where = inArray(S.players.uid, [...uids, user.uid]);
  }
  const rows = await db.select(cols).from(S.players).where(where).orderBy(desc(S.players.rp), desc(S.players.wins)).limit(50);
  let mineRank: number | null = null;
  if (me && scope !== "friends") {
    const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(S.players).where(where ? and(where, sql`${S.players.rp} > ${me.rp}`) : sql`${S.players.rp} > ${me.rp}`);
    mineRank = n + 1;
  }
  return { rows: rows.map(shape), me: me ? { rank: mineRank, score: me.rp } : null };
});
