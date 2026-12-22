import type { Difficulty } from "./progression";
import { mulberry32 } from "./util";

// ---------------------------------------------------------------- DESAFIOS OFFLINE
export interface ChallengeDef {
  id: string; title: string; desc: string;
  teamSize: number; oppSize: number; diff: Difficulty; duration: number;
  role?: "field" | "goalie"; startScore?: [number, number]; goalLimit?: number;
  win: boolean; minGoals?: number; maxConceded?: number;
  coins: number; gems: number; xp: number;
}
export const CHALLENGES: ChallengeDef[] = [
  { id: "ch01", title: "Aquecimento", desc: "Vença um 1v1 contra um bot iniciante.", teamSize: 1, oppSize: 1, diff: "easy", duration: 60, win: true, coins: 200, gems: 1, xp: 60 },
  { id: "ch02", title: "Placar Limpo", desc: "Vença o 2v2 sem sofrer gols.", teamSize: 2, oppSize: 2, diff: "normal", duration: 90, win: true, maxConceded: 0, coins: 400, gems: 2, xp: 100 },
  { id: "ch03", title: "Goleada", desc: "Vença o 1v1 marcando 4 gols ou mais.", teamSize: 1, oppSize: 1, diff: "normal", duration: 120, win: true, minGoals: 4, coins: 500, gems: 3, xp: 120 },
  { id: "ch04", title: "Contra-ataque Relâmpago", desc: "Marque 2 gols em apenas 60 segundos (difícil).", teamSize: 1, oppSize: 1, diff: "hard", duration: 60, win: false, minGoals: 2, coins: 700, gems: 4, xp: 150 },
  { id: "ch05", title: "Um Contra Dois", desc: "Sozinho contra 2 bots — vença!", teamSize: 1, oppSize: 2, diff: "normal", duration: 90, win: true, coins: 800, gems: 5, xp: 160 },
  { id: "ch06", title: "Muralha", desc: "Jogue como goleiro no 2v2 e não sofra gols.", teamSize: 2, oppSize: 2, diff: "normal", duration: 90, role: "goalie", win: false, maxConceded: 0, coins: 700, gems: 4, xp: 150 },
  { id: "ch07", title: "Time Entrosado", desc: "Vença o 3v3 no modo difícil.", teamSize: 3, oppSize: 3, diff: "hard", duration: 120, win: true, coins: 900, gems: 5, xp: 180 },
  { id: "ch08", title: "Virada Épica", desc: "Comece perdendo por 0 a 2 e vença o 2v2.", teamSize: 2, oppSize: 2, diff: "normal", duration: 120, startScore: [0, 2], win: true, coins: 1000, gems: 6, xp: 200 },
  { id: "ch09", title: "Gol de Ouro", desc: "O primeiro gol vence — contra um bot difícil.", teamSize: 1, oppSize: 1, diff: "hard", duration: 120, goalLimit: 1, win: true, coins: 900, gems: 5, xp: 170 },
  { id: "ch10", title: "Maratona", desc: "180s de 2v2 difícil — marque 5 gols ou mais.", teamSize: 2, oppSize: 2, diff: "hard", duration: 180, win: false, minGoals: 5, coins: 1200, gems: 8, xp: 240 },
  { id: "ch11", title: "Lendário 1v1", desc: "Derrote o bot lendário em um 1v1.", teamSize: 1, oppSize: 1, diff: "legend", duration: 120, win: true, coins: 1800, gems: 12, xp: 320 },
  { id: "ch12", title: "Duelo de Gigantes", desc: "Vença o 3v3 lendário marcando 3 gols ou mais.", teamSize: 3, oppSize: 3, diff: "legend", duration: 180, win: true, minGoals: 3, coins: 2500, gems: 20, xp: 450 },
];
export const CHALLENGE_BY_ID = Object.fromEntries(CHALLENGES.map((c) => [c.id, c]));
export function challengeMet(c: ChallengeDef, r: { gf: number; ga: number }) {
  if (c.win && !(r.gf > r.ga)) return false;
  if (c.minGoals !== undefined && r.gf < c.minGoals) return false;
  if (c.maxConceded !== undefined && r.ga > c.maxConceded) return false;
  return true;
}

// ---------------------------------------------------------------- CAMPEONATOS OFFLINE
export interface AITeam { id: string; name: string; color: string; diff: Difficulty; strength: number }
export const AI_TEAMS: AITeam[] = [
  { id: "falcoes", name: "Falcões FC", color: "#38bdf8", diff: "easy", strength: 0.35 },
  { id: "titas", name: "Titãs United", color: "#f97316", diff: "easy", strength: 0.4 },
  { id: "raios", name: "Raios SC", color: "#facc15", diff: "normal", strength: 0.5 },
  { id: "dragoes", name: "Dragões AC", color: "#22c55e", diff: "normal", strength: 0.55 },
  { id: "lobos", name: "Lobos da Neve", color: "#a5b4fc", diff: "normal", strength: 0.6 },
  { id: "fenix", name: "Fênix EC", color: "#ef4444", diff: "hard", strength: 0.7 },
  { id: "piratas", name: "Piratas do Neon", color: "#e879f9", diff: "hard", strength: 0.78 },
  { id: "cometas", name: "Cometas", color: "#22d3ee", diff: "legend", strength: 0.9 },
];
export const YOU = "you";
export interface Fixture { id: string; stage: "group" | "semi" | "final" | "league"; a: string; b: string; sa?: number; sb?: number; played?: boolean; group?: "A" | "B" }
export interface Competition {
  runId: string; kind: "cup" | "league"; teamSize: number; duration: number; createdAt: number;
  teams: string[]; fixtures: Fixture[]; stage: "group" | "semi" | "final" | "league" | "done"; placement?: number; claimed?: boolean; seed: number;
}
const uid8 = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
function robin(ids: string[], stage: Fixture["stage"], group?: "A" | "B"): Fixture[] {
  const out: Fixture[] = [];
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) out.push({ id: `${stage}${group ?? ""}-${ids[i]}-${ids[j]}`, stage, a: ids[i], b: ids[j], group });
  return out;
}
export function newCup(teamSize: number, duration: number): Competition {
  const ai = AI_TEAMS.map((t) => t.id);
  const A = [YOU, ai[0], ai[3], ai[6]]; // grupo A
  const B = [ai[5], ai[1], ai[2], ai[7]]; // grupo B
  return { runId: uid8(), kind: "cup", teamSize, duration, createdAt: Date.now(), teams: [...A, ...B], fixtures: [...robin(A, "group", "A"), ...robin(B, "group", "B")], stage: "group", seed: Math.floor(Math.random() * 1e9) };
}
export function newLeague(teamSize: number, duration: number): Competition {
  const ids = [YOU, "falcoes", "raios", "lobos", "fenix", "cometas"];
  return { runId: uid8(), kind: "league", teamSize, duration, createdAt: Date.now(), teams: ids, fixtures: robin(ids, "league"), stage: "league", seed: Math.floor(Math.random() * 1e9) };
}
export interface Row { id: string; p: number; w: number; d: number; l: number; gf: number; ga: number; pts: number }
export function standings(comp: Competition, ids: string[], stage: Fixture["stage"], group?: "A" | "B"): Row[] {
  const rows: Record<string, Row> = Object.fromEntries(ids.map((id) => [id, { id, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 }]));
  for (const f of comp.fixtures) {
    if (f.stage !== stage || !f.played || (group && f.group !== group)) continue;
    const a = rows[f.a], b = rows[f.b];
    if (!a || !b) continue;
    a.p++; b.p++; a.gf += f.sa!; a.ga += f.sb!; b.gf += f.sb!; b.ga += f.sa!;
    if (f.sa! > f.sb!) { a.w++; a.pts += 3; b.l++; } else if (f.sa! < f.sb!) { b.w++; b.pts += 3; a.l++; } else { a.d++; b.d++; a.pts++; b.pts++; }
  }
  return Object.values(rows).sort((x, y) => y.pts - x.pts || (y.gf - y.ga) - (x.gf - x.ga) || y.gf - x.gf || x.id.localeCompare(y.id));
}
const strengthOf = (id: string) => (id === YOU ? 0.6 : AI_TEAMS.find((t) => t.id === id)?.strength ?? 0.5);
export function simulate(a: string, b: string, seed: number, knockout: boolean): [number, number] {
  const rnd = mulberry32(seed);
  const sa = strengthOf(a), sb = strengthOf(b);
  const goals = (s: number) => { let g = 0; for (let i = 0; i < 6; i++) if (rnd() < 0.18 + s * 0.3) g++; return g; };
  let x = goals(sa), y = goals(sb);
  if (knockout && x === y) { if (rnd() < sa / (sa + sb)) x++; else y++; }
  return [x, y];
}
/** Simula todas as partidas que não envolvem o jogador e avança as fases. */
export function advance(comp: Competition): Competition {
  const c: Competition = JSON.parse(JSON.stringify(comp));
  const sim = (f: Fixture) => {
    if (f.played || f.a === YOU || f.b === YOU) return;
    const [x, y] = simulate(f.a, f.b, c.seed + f.id.length * 31 + f.id.charCodeAt(f.id.length - 1), f.stage === "semi" || f.stage === "final");
    f.sa = x; f.sb = y; f.played = true;
  };
  for (let guard = 0; guard < 6; guard++) {
    c.fixtures.forEach(sim);
    const of = (st: Fixture["stage"]) => c.fixtures.filter((f) => f.stage === st);
    if (c.kind === "league") {
      if (of("league").every((f) => f.played)) { c.stage = "done"; c.placement = standings(c, c.teams, "league").findIndex((r) => r.id === YOU) + 1; }
      break;
    }
    if (c.stage === "group" && of("group").every((f) => f.played)) {
      const ga = standings(c, c.teams.slice(0, 4), "group", "A"), gb = standings(c, c.teams.slice(4), "group", "B");
      const inFinal = [ga[0].id, ga[1].id, gb[0].id, gb[1].id];
      if (!inFinal.includes(YOU)) { c.stage = "done"; c.placement = 4; break; }
      c.fixtures.push({ id: "semi-1", stage: "semi", a: ga[0].id, b: gb[1].id }, { id: "semi-2", stage: "semi", a: gb[0].id, b: ga[1].id });
      c.stage = "semi";
      continue;
    }
    if (c.stage === "semi" && of("semi").every((f) => f.played)) {
      const w = of("semi").map((f) => (f.sa! > f.sb! ? f.a : f.b));
      if (!w.includes(YOU)) { c.stage = "done"; c.placement = 3; break; }
      c.fixtures.push({ id: "final", stage: "final", a: w[0], b: w[1] });
      c.stage = "final";
      continue;
    }
    if (c.stage === "final" && of("final").every((f) => f.played)) {
      const f = of("final")[0];
      const winner = f.sa! > f.sb! ? f.a : f.b;
      c.stage = "done"; c.placement = winner === YOU ? 1 : 2;
    }
    break;
  }
  return c;
}
export function nextFixture(c: Competition): Fixture | undefined {
  return c.fixtures.find((f) => !f.played && (f.a === YOU || f.b === YOU));
}
export function teamName(id: string) { return id === YOU ? "Você" : AI_TEAMS.find((t) => t.id === id)?.name ?? id; }
export function teamInfo(id: string) { return AI_TEAMS.find((t) => t.id === id); }
export function compReward(kind: "cup" | "league", placement: number) {
  if (kind === "cup") return [null, { coins: 1500, gems: 10, xp: 400 }, { coins: 800, gems: 4, xp: 250 }, { coins: 400, gems: 0, xp: 150 }, { coins: 150, gems: 0, xp: 60 }][placement] ?? { coins: 100, gems: 0, xp: 40 };
  return [null, { coins: 1200, gems: 8, xp: 300 }, { coins: 700, gems: 3, xp: 200 }, { coins: 400, gems: 0, xp: 120 }][placement] ?? { coins: 150, gems: 0, xp: 60 };
}
export const COMP_MIN_MATCHES = { cup: { 1: 5, 2: 5, 3: 4, 4: 3 } as Record<number, number>, league: 5 };
