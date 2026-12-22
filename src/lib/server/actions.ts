/* eslint-disable @typescript-eslint/no-explicit-any */
import { and, eq, gte, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import * as S from "@/db/schema";
import { BUNDLES, ITEM_BY_ID, bundleItems, bundlePrice, dailyOffers, discounted, isAvailable, isConsumable, specialOffers, type Item } from "@/game/catalog";
import { CHALLENGE_BY_ID, COMP_MIN_MATCHES, challengeMet, compReward } from "@/game/competitions";
import {
  ACHIEVEMENTS, DAILY_LOGIN, DIFFICULTIES, EVENT_MIN_POINTS, EVENT_PRIZES, PASS_PRICE_GEMS, PASS_SEASON_XP, PASS_TIERS, PASS_XP,
  dailyQuests, matchRewards, passReward, rpDelta, weeklyQuests, levelInfo, leagueOf, type Difficulty,
} from "@/game/progression";
import { DAY_MS, dayIndex, dayKey, seasonIdOf, weekIndex } from "@/game/util";
import { ApiError, type AuthUser } from "./http";
import { REGIONS, bump, bumpStats, claimOnce, getCounter, grant, lockPlayer, tryClaim, type Tx } from "./core";
import { clubActions, clubAfterMatch } from "./clubs";

type Ctx = { user: AuthUser; a: any };
const HEX = /^#[0-9a-f]{6}$/i;
export function int(v: unknown, min: number, max: number, name = "valor") {
  const n = Math.floor(Number(v));
  if (!Number.isFinite(n) || n < min || n > max) throw new ApiError(400, `Valor inválido: ${name}.`, "bad_request");
  return n;
}
const str = (v: unknown, min: number, max: number, name: string) => {
  const s = String(v ?? "").trim();
  if (s.length < min || s.length > max) throw new ApiError(400, `Campo inválido: ${name}.`, "bad_request");
  return s;
};
const cleanId = (v: unknown, name = "id") => {
  const s = String(v ?? "");
  if (!/^[A-Za-z0-9_-]{6,80}$/.test(s)) throw new ApiError(400, `Identificador inválido: ${name}.`, "bad_request");
  return s;
};

// ------------------------------------------------------------------ perfil / equipar
async function equip({ user, a }: Ctx) {
  return db.transaction(async (tx) => {
    await lockPlayer(tx, user.uid);
    const inv = new Set((await tx.select({ id: S.inventory.itemId }).from(S.inventory).where(eq(S.inventory.uid, user.uid))).map((r) => r.id));
    const l = a.loadout || {};
    const chk = (id: unknown, cat: string, kind?: string, required = false) => {
      const s = String(id || "");
      if (!s) { if (required) throw new ApiError(400, "Seleção obrigatória ausente."); return ""; }
      const it = ITEM_BY_ID[s];
      if (!it || it.cat !== cat || (kind && it.special?.kind !== kind)) throw new ApiError(400, "Item inválido para este slot.");
      if (!inv.has(s)) throw new ApiError(403, "Você não possui este item.", "not_owned");
      return s;
    };
    const out: any = {
      disc: chk(l.disc, "disc", undefined, true), goalfx: chk(l.goalfx, "goalfx"), trail: chk(l.trail, "trail"), accessory: chk(l.accessory, "accessory"),
      celebration: chk(l.celebration, "celebration"), frame: chk(l.frame, "special", "frame"), title: chk(l.title, "special", "title"),
      emotes: (Array.isArray(l.emotes) ? l.emotes : []).slice(0, 4).map((e: unknown) => chk(e, "emote")),
    };
    while (out.emotes.length < 4) out.emotes.push("");
    if (typeof l.colorA === "string" && HEX.test(l.colorA)) out.colorA = l.colorA;
    if (typeof l.colorB === "string" && HEX.test(l.colorB)) out.colorB = l.colorB;
    await tx.update(S.players).set({ loadout: out, updatedAt: new Date() }).where(eq(S.players.uid, user.uid));
    return { ok: true };
  });
}

async function profile({ user, a }: Ctx) {
  return db.transaction(async (tx) => {
    await lockPlayer(tx, user.uid);
    const name = str(String(a.name ?? "").replace(/[^\p{L}\p{N} _.-]/gu, ""), 3, 20, "nome");
    const bio = String(a.bio ?? "").replace(/[<>]/g, "").slice(0, 120);
    const region = REGIONS.includes(a.region) ? a.region : "BR";
    let photo = String(a.photo ?? "");
    if (photo && !/^https:\/\/(firebasestorage\.googleapis\.com|[a-z0-9-]+\.googleusercontent\.com|storage\.googleapis\.com|firebasestorage\.app)\//i.test(photo)) photo = "";
    if (photo.length > 600) photo = "";
    await tx.update(S.players).set({ name, bio, region, photo, updatedAt: new Date() }).where(eq(S.players.uid, user.uid));
    return { ok: true };
  });
}

// ------------------------------------------------------------------ loja
async function spend(tx: Tx, uid: string, cur: "coins" | "gems", price: number) {
  const col = cur === "coins" ? S.players.coins : S.players.gems;
  const set = cur === "coins" ? { coins: sql`${col} - ${price}` } : { gems: sql`${col} - ${price}` };
  const r = await tx.update(S.players).set({ ...set, updatedAt: new Date() }).where(and(eq(S.players.uid, uid), sql`${col} >= ${price}`)).returning({ c: S.players.coins });
  if (!r.length) throw new ApiError(402, cur === "coins" ? "Moedas insuficientes." : "Gemas insuficientes.", "insufficient_funds");
}

async function buy({ user, a }: Ctx) {
  const kind = a.kind === "bundle" ? "bundle" : "item";
  return db.transaction(async (tx) => {
    await lockPlayer(tx, user.uid);
    const owned = new Set((await tx.select({ id: S.inventory.itemId }).from(S.inventory).where(eq(S.inventory.uid, user.uid))).map((r) => r.id));
    if (kind === "bundle") {
      const b = BUNDLES.find((x) => x.id === a.id);
      if (!b) throw new ApiError(404, "Pacote não encontrado.");
      const price = bundlePrice(b, owned);
      if (price <= 0) throw new ApiError(409, "Você já possui todos os itens deste pacote.");
      await spend(tx, user.uid, "gems", price);
      const toAdd = bundleItems(b).filter((i) => !owned.has(i.id));
      await tx.insert(S.inventory).values(toAdd.map((i) => ({ uid: user.uid, itemId: i.id, source: "bundle" }))).onConflictDoNothing();
      await tx.insert(S.purchases).values({ uid: user.uid, kind: "bundle", refId: b.id, currency: "gems", price });
      return { ok: true, bought: toAdd.map((i) => i.id), price, currency: "gems" };
    }
    const item: Item | undefined = ITEM_BY_ID[String(a.id)];
    if (!item) throw new ApiError(404, "Item não encontrado.");
    if (!isConsumable(item) && owned.has(item.id)) throw new ApiError(409, "Você já possui este item.", "owned");
    if (!isAvailable(item)) throw new ApiError(403, "Item indisponível na loja agora.", "unavailable");
    let discount = 0;
    const key = String(a.offerKey || "");
    if (key) {
      const offer = [...dailyOffers(dayIndex()), ...specialOffers(weekIndex())].find((o) => o.key === key && o.itemId === item.id);
      if (!offer) throw new ApiError(409, "Esta oferta expirou.", "offer_expired");
      discount = offer.discount;
    }
    const price = discount ? discounted(item.price, discount) : item.price;
    await spend(tx, user.uid, item.cur, price);
    if (isConsumable(item)) {
      const p = await lockPlayer(tx, user.uid);
      const add = item.special!.charges || 10;
      if (item.special!.boost === "coins") await tx.update(S.players).set({ boostCoins: Math.min(100, p.boostCoins + add) }).where(eq(S.players.uid, user.uid));
      else await tx.update(S.players).set({ boostXp: Math.min(100, p.boostXp + add) }).where(eq(S.players.uid, user.uid));
    } else {
      await tx.insert(S.inventory).values({ uid: user.uid, itemId: item.id, source: "shop" }).onConflictDoNothing();
    }
    await tx.insert(S.purchases).values({ uid: user.uid, kind: "item", refId: item.id, currency: item.cur, price, offerKey: key });
    return { ok: true, bought: [item.id], price, currency: item.cur };
  });
}

// ------------------------------------------------------------------ recompensas
async function daily({ user }: Ctx) {
  return db.transaction(async (tx) => {
    const p = await lockPlayer(tx, user.uid);
    const now = Date.now(), today = dayKey(now);
    if (p.lastLogin === today) throw new ApiError(409, "Recompensa de hoje já resgatada.", "already_claimed");
    await claimOnce(tx, user.uid, `login:${today}`);
    const streak = p.lastLogin === dayKey(now - DAY_MS) ? p.loginStreak + 1 : 1;
    const dayN = ((streak - 1) % 7) + 1;
    await tx.update(S.players).set({ loginStreak: streak, lastLogin: today }).where(eq(S.players.uid, user.uid));
    const g = await grant(tx, user.uid, DAILY_LOGIN[dayN - 1], "login");
    return { ok: true, granted: g, day: dayN };
  });
}

async function questClaim({ user, a }: Ctx) {
  return db.transaction(async (tx) => {
    await lockPlayer(tx, user.uid);
    const now = Date.now(), dk = dayKey(now), wk = weekIndex(now);
    const weekly = a.kind === "weekly";
    const def = (weekly ? weeklyQuests(wk) : dailyQuests(dayIndex(now))).find((q) => q.id === a.id);
    if (!def) throw new ApiError(404, "Missão não encontrada.");
    const prog = await getCounter(tx, user.uid, `${weekly ? `wk:${wk}` : `day:${dk}`}:${def.stat}`);
    if (prog < def.target) throw new ApiError(409, "Missão ainda não concluída.", "not_done");
    await claimOnce(tx, user.uid, weekly ? `qw:${wk}:${def.id}` : `q:${dk}:${def.id}`);
    const g = await grant(tx, user.uid, { coins: def.coins, gems: def.gems, xp: def.xp, passXp: weekly ? 100 : 30 }, "quest");
    return { ok: true, granted: g };
  });
}

async function achClaim({ user, a }: Ctx) {
  return db.transaction(async (tx) => {
    const p = await lockPlayer(tx, user.uid);
    const def = ACHIEVEMENTS.find((x) => x.id === a.id);
    if (!def) throw new ApiError(404, "Conquista não encontrada.");
    let prog = 0;
    if (def.stat === "level") prog = levelInfo(p.xp).level;
    else if (def.stat === "league") prog = leagueOf(p.rp).idx;
    else if (def.stat === "items") prog = (await tx.select({ n: sql<number>`count(*)::int` }).from(S.inventory).where(eq(S.inventory.uid, user.uid)))[0].n;
    else prog = await getCounter(tx, user.uid, `tot:${def.stat}`);
    if (prog < def.target) throw new ApiError(409, "Conquista ainda não concluída.", "not_done");
    await claimOnce(tx, user.uid, `ach:${def.id}`);
    const g = await grant(tx, user.uid, { coins: def.coins, gems: def.gems, xp: def.xp ?? 100, item: def.item }, "achievement");
    return { ok: true, granted: g };
  });
}

async function passClaim({ user, a }: Ctx) {
  return db.transaction(async (tx) => {
    const p = await lockPlayer(tx, user.uid);
    const season = seasonIdOf();
    const tier = int(a.tier, 1, PASS_TIERS, "nível");
    const track = a.track === "premium" ? "premium" : "free";
    if (p.seasonId !== season) throw new ApiError(409, "Temporada desatualizada, recarregue.");
    if (Math.floor(p.seasonXp / PASS_XP) < tier) throw new ApiError(409, "Nível do passe ainda não alcançado.", "not_done");
    if (track === "premium" && p.passPremium !== season) throw new ApiError(403, "Requer o Passe Premium.", "premium_required");
    await claimOnce(tx, user.uid, `pass:${season}:${tier}:${track}`);
    const g = await grant(tx, user.uid, passReward(tier)[track], "pass");
    return { ok: true, granted: g };
  });
}

async function passBuy({ user }: Ctx) {
  return db.transaction(async (tx) => {
    const p = await lockPlayer(tx, user.uid);
    const season = seasonIdOf();
    if (p.passPremium === season) throw new ApiError(409, "Você já possui o Passe Premium.");
    await spend(tx, user.uid, "gems", PASS_PRICE_GEMS);
    await tx.update(S.players).set({ passPremium: season }).where(eq(S.players.uid, user.uid));
    await tx.insert(S.purchases).values({ uid: user.uid, kind: "pass", refId: season, currency: "gems", price: PASS_PRICE_GEMS });
    return { ok: true };
  });
}

async function eventClaim({ user, a }: Ctx) {
  return db.transaction(async (tx) => {
    await lockPlayer(tx, user.uid);
    const wk = int(a.week, 0, 1e6, "semana"), cur = weekIndex();
    if (wk >= cur || wk < cur - 3) throw new ApiError(409, "Evento não disponível para resgate.");
    const pts = await getCounter(tx, user.uid, `ev:${wk}`);
    if (pts < EVENT_MIN_POINTS) throw new ApiError(409, "Pontos insuficientes para premiação.", "not_done");
    await claimOnce(tx, user.uid, `event:${wk}`);
    const [{ n }] = await tx.select({ n: sql<number>`count(*)::int` }).from(S.counters).where(and(eq(S.counters.key, `ev:${wk}`), sql`${S.counters.value} > ${pts}`));
    const rank = n + 1;
    const prize = EVENT_PRIZES.find((x) => rank <= x.upTo)!;
    const g = await grant(tx, user.uid, { coins: prize.coins, gems: prize.gems, xp: 150 }, "event");
    return { ok: true, granted: g, rank, label: prize.label };
  });
}

// ------------------------------------------------------------------ resultado de partida (comum)
interface ApplyOpts {
  id: string; mode: string; gf: number; ga: number; duration: number; ratio: number; online: boolean; verified: boolean;
  diffMult: number; allowRp: boolean; oppUid?: string; stats?: any; rewardScale?: number;
}
async function applyResult(tx: Tx, uid: string, o: ApplyOpts) {
  if (!(await tryClaim(tx, uid, `m:${o.id}`))) return { duplicate: true as const };
  const p = await lockPlayer(tx, uid);
  const dk = dayKey(), wk = weekIndex();
  const result = o.gf > o.ga ? "win" : o.gf < o.ga ? "loss" : "draw";
  const counts = o.ratio >= 0.6;
  const capKey = `day:${dk}:${o.online ? "onm" : "offm"}`;
  const played = await getCounter(tx, uid, capKey);
  const capped = played >= (o.online ? 60 : 40);
  const useBoostC = p.boostCoins > 0 && counts && !capped, useBoostX = p.boostXp > 0 && counts && !capped;
  let { coins, xp } = matchRewards({ result, gf: o.gf, ga: o.ga, durationRatio: o.ratio, diffMult: o.diffMult, online: o.online, boostCoins: useBoostC, boostXp: useBoostX });
  const scale = (counts && !capped ? 1 : 0) * (o.rewardScale ?? 1);
  coins = Math.round(coins * scale); xp = Math.round(xp * scale);
  let rpChange = 0;
  if (o.allowRp && counts) {
    let allow = true;
    if (o.oppUid) { const k = `day:${dk}:vs:${o.oppUid}`; const n = await getCounter(tx, uid, k); if (n >= 4) allow = false; else await bump(tx, uid, k, 1); }
    if (allow) { const d = rpDelta(result, o.gf - o.ga); rpChange = Math.max(d, -p.rp); }
  }
  await tx.insert(S.matchLog).values({ uid, id: o.id, mode: o.mode, result, gf: o.gf, ga: o.ga, duration: o.duration, coins, xp, rpDelta: rpChange, verified: o.verified });
  if (counts) {
    const clean = result === "win" && o.ga === 0;
    await tx.update(S.players).set({
      matches: sql`${S.players.matches} + 1`,
      wins: sql`${S.players.wins} + ${result === "win" ? 1 : 0}`, losses: sql`${S.players.losses} + ${result === "loss" ? 1 : 0}`, draws: sql`${S.players.draws} + ${result === "draw" ? 1 : 0}`,
      goalsFor: sql`${S.players.goalsFor} + ${o.gf}`, goalsAgainst: sql`${S.players.goalsAgainst} + ${o.ga}`, cleanSheets: sql`${S.players.cleanSheets} + ${clean ? 1 : 0}`,
      rp: sql`greatest(0, ${S.players.rp} + ${rpChange})`,
      boostCoins: sql`greatest(0, ${S.players.boostCoins} - ${useBoostC ? 1 : 0})`, boostXp: sql`greatest(0, ${S.players.boostXp} - ${useBoostX ? 1 : 0})`,
    }).where(eq(S.players.uid, uid));
    const st = o.stats || {};
    const c = (v: unknown, m: number) => Math.max(0, Math.min(m, Math.floor(Number(v) || 0)));
    await bumpStats(tx, uid, {
      matches: 1, wins: result === "win" ? 1 : 0, draws: result === "draw" ? 1 : 0, goals: Math.min(o.gf, 20), cleansheets: clean ? 1 : 0,
      online: o.online ? 1 : 0, onlinewins: o.online && result === "win" ? 1 : 0, shots: c(st.shots, 40), saves: c(st.saves, 30), dashes: c(st.dashes, 60),
    });
    await bump(tx, uid, capKey, 1);
    await bump(tx, uid, `ev:${wk}`, (result === "win" ? 3 : result === "draw" ? 1 : 0) + (o.online && o.verified ? 1 : 0));
  }
  const g = await grant(tx, uid, { coins, xp, passXp: counts && !capped ? Math.round(PASS_SEASON_XP[result] * o.ratio) : 0 }, "match");
  return { duplicate: false as const, result, coins: g.coins, xp: g.xp, rpDelta: rpChange, levelUp: g.levelUp, capped, counted: counts };
}

// ------------------------------------------------------------------ partidas offline (idempotentes)
async function reportMatch({ user, a }: Ctx) {
  const id = cleanId(a.id, "partida");
  const mode = ["quick", "cup", "league", "challenge"].includes(a.mode) ? a.mode : "quick";
  const diff: Difficulty = a.difficulty in DIFFICULTIES ? a.difficulty : "normal";
  const gf = int(a.gf, 0, 20, "gols"), ga = int(a.ga, 0, 20, "gols");
  const duration = int(a.duration, 5, 600, "duração");
  const target = int(a.target, 30, 300, "tempo");
  const chal = mode === "challenge" ? CHALLENGE_BY_ID[String(a.challengeId)] : undefined;
  if (mode === "challenge" && !chal) throw new ApiError(400, "Desafio inválido.");
  if (gf + ga > duration / 3 + 2) throw new ApiError(400, "Placar incompatível com a duração.", "implausible");
  let ratio = Math.min(1, duration / target);
  if (chal?.goalLimit && gf + ga >= chal.goalLimit) ratio = 1;
  return db.transaction(async (tx) => {
    const res = await applyResult(tx, user.uid, { id, mode, gf, ga, duration, ratio, online: false, verified: false, diffMult: DIFFICULTIES[diff].mult, allowRp: false, stats: a.stats });
    let challenge: any = null;
    if (!res.duplicate && chal && ratio >= 0.6 && challengeMet(chal, { gf, ga }) && (await tryClaim(tx, user.uid, `chal:${chal.id}`))) {
      const g = await grant(tx, user.uid, { coins: chal.coins, gems: chal.gems, xp: chal.xp }, "challenge");
      await bumpStats(tx, user.uid, { challenges: 1 });
      challenge = { id: chal.id, granted: g };
    }
    return { ok: true, ...res, challenge };
  });
}

async function compComplete({ user, a }: Ctx) {
  const runId = cleanId(a.runId, "campeonato");
  const kind = a.kind === "league" ? "league" : "cup";
  const placement = int(a.placement, 1, 8, "colocação");
  return db.transaction(async (tx) => {
    await lockPlayer(tx, user.uid);
    const since = new Date(Date.now() - 3 * DAY_MS);
    const [{ n }] = await tx.select({ n: sql<number>`count(*)::int` }).from(S.matchLog).where(and(eq(S.matchLog.uid, user.uid), eq(S.matchLog.mode, kind), gte(S.matchLog.createdAt, since)));
    const need = kind === "cup" ? COMP_MIN_MATCHES.cup[Math.min(4, placement)] ?? 3 : COMP_MIN_MATCHES.league;
    if (n < need) throw new ApiError(409, "Partidas insuficientes registradas para este campeonato.", "not_enough_matches");
    await claimOnce(tx, user.uid, `comp:${runId}`);
    if ((await getCounter(tx, user.uid, `day:${dayKey()}:comps`)) >= 3) throw new ApiError(429, "Limite diário de premiações de campeonato atingido.");
    await bump(tx, user.uid, `day:${dayKey()}:comps`, 1);
    const r = compReward(kind, placement);
    const g = await grant(tx, user.uid, { coins: r.coins, gems: r.gems, xp: r.xp, passXp: 120 }, "competition");
    if (placement === 1) await bumpStats(tx, user.uid, { cups: 1 });
    return { ok: true, granted: g };
  });
}

// ------------------------------------------------------------------ partidas online (validadas por servidor)
async function matchStart({ user, a }: Ctx) {
  const roomId = cleanId(a.roomId, "sala");
  let mode = ["ranked", "casual", "private", "club"].includes(a.mode) ? a.mode : "casual";
  const teamSize = int(a.teamSize, 1, 3, "formato");
  const duration = int(a.duration, 30, 300, "tempo");
  const list = (v: unknown) => (Array.isArray(v) ? v.map(String).slice(0, 3) : []);
  const home = list(a.home), away = list(a.away);
  const all = [...home, ...away];
  if (!all.includes(user.uid) || new Set(all).size !== all.length) throw new ApiError(400, "Participantes inválidos.");
  return db.transaction(async (tx) => {
    await lockPlayer(tx, user.uid);
    const hk = `hr:${Math.floor(Date.now() / 3600000)}:ms`;
    if ((await getCounter(tx, user.uid, hk)) >= 25) throw new ApiError(429, "Limite de partidas por hora atingido.");
    await bump(tx, user.uid, hk, 1);
    const found = await tx.select({ uid: S.players.uid }).from(S.players).where(inArray(S.players.uid, all));
    if (found.length !== all.length) throw new ApiError(400, "Há participantes sem conta válida.");
    if (mode === "ranked" && (!home.length || !away.length)) mode = "casual";
    let clubHome: number | null = null, clubAway: number | null = null;
    if (mode === "club") {
      const ms = await tx.select().from(S.clubMembers).where(inArray(S.clubMembers.uid, all));
      const cl = (side: string[]) => { const s = new Set(side.map((u) => ms.find((m) => m.uid === u)?.clubId ?? -1)); return s.size === 1 && !s.has(-1) ? [...s][0] : null; };
      clubHome = cl(home); clubAway = cl(away);
      if (!clubHome || !clubAway || clubHome === clubAway) { mode = "private"; clubHome = clubAway = null; }
    }
    const id = crypto.randomUUID();
    await tx.insert(S.onlineMatches).values({ id, hostUid: user.uid, roomId, mode, teamSize, duration, home, away, clubHome, clubAway });
    return { ok: true, matchId: id, mode };
  });
}

async function evaluate(tx: Tx, matchId: string) {
  const [m] = await tx.select().from(S.onlineMatches).where(eq(S.onlineMatches.id, matchId)).for("update");
  if (!m) throw new ApiError(404, "Partida não encontrada.");
  if (m.status !== "live") return m.status;
  const reports = await tx.select().from(S.matchReports).where(eq(S.matchReports.matchId, matchId));
  if (!reports.length) return "live";
  const home = m.home as string[], away = m.away as string[];
  if (!reports.every((r) => r.sh === reports[0].sh && r.sa === reports[0].sa)) {
    await tx.update(S.onlineMatches).set({ status: "disputed", finalizedAt: new Date() }).where(eq(S.onlineMatches.id, matchId));
    return "disputed";
  }
  const hr = reports.filter((r) => home.includes(r.uid)), ar = reports.filter((r) => away.includes(r.uid));
  const complete = (!home.length || hr.length > 0) && (!away.length || ar.length > 0);
  const elapsed = (Date.now() - m.startedAt.getTime()) / 1000;
  if (!complete && elapsed < m.duration + 120) return "live";
  const { sh, sa } = reports[0];
  const bothSides = home.length > 0 && away.length > 0;
  const ratio = Math.min(1, elapsed / m.duration);
  const uids = [...home, ...away].sort();
  for (const uid of uids) {
    const isHome = home.includes(uid);
    const opp = (isHome ? away : home)[0];
    await applyResult(tx, uid, {
      id: matchId, mode: m.mode, gf: isHome ? sh : sa, ga: isHome ? sa : sh, duration: Math.round(Math.min(elapsed, m.duration)), ratio: Math.max(ratio, 0.6),
      online: true, verified: complete, diffMult: 1, allowRp: complete && bothSides && m.mode === "ranked", oppUid: opp, rewardScale: complete ? 1 : 0.5,
      stats: reports.find((r) => r.uid === uid)?.stats,
    });
  }
  await tx.update(S.onlineMatches).set({ status: "final", scoreHome: sh, scoreAway: sa, finalizedAt: new Date() }).where(eq(S.onlineMatches.id, matchId));
  if (complete) await clubAfterMatch(tx, m, sh, sa);
  return "final";
}

async function matchFinish({ user, a }: Ctx) {
  const matchId = cleanId(a.matchId, "partida");
  return db.transaction(async (tx) => {
    const [m] = await tx.select().from(S.onlineMatches).where(eq(S.onlineMatches.id, matchId));
    if (!m) throw new ApiError(404, "Partida não encontrada.");
    const home = m.home as string[], away = m.away as string[];
    if (!home.includes(user.uid) && !away.includes(user.uid)) throw new ApiError(403, "Você não participou desta partida.");
    if (a.sh !== undefined && m.status === "live") {
      const elapsed = (Date.now() - m.startedAt.getTime()) / 1000;
      if (elapsed < m.duration * 0.6) throw new ApiError(409, "Partida curta demais para ser registrada.", "too_short");
      if (elapsed > m.duration + 1800) throw new ApiError(409, "Partida expirada.", "expired");
      const sh = int(a.sh, 0, 25, "placar"), sa = int(a.sa, 0, 25, "placar");
      await tx.insert(S.matchReports).values({ matchId, uid: user.uid, sh, sa, stats: a.stats && typeof a.stats === "object" ? a.stats : {} }).onConflictDoNothing();
    }
    const status = await evaluate(tx, matchId);
    return { ok: true, status };
  });
}

export const ACTIONS: Record<string, (c: Ctx) => Promise<any>> = {
  equip, profile, buy, daily, questClaim, achClaim, passClaim, passBuy, eventClaim, reportMatch, compComplete, matchStart, matchFinish,
  matchPoll: matchFinish,
  ...clubActions,
};
export { DAILY_LOGIN };
