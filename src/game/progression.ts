import { iid } from "./catalog";
import { mulberry32, shuffle } from "./util";

// ---------------------------------------------------------------- NÍVEIS
export const xpToNext = (level: number) => 100 + 40 * (level - 1);
export function levelInfo(xp: number) {
  let level = 1;
  let rest = Math.max(0, xp);
  while (rest >= xpToNext(level) && level < 200) { rest -= xpToNext(level); level++; }
  return { level, into: rest, need: xpToNext(level) };
}
export const levelUpReward = (level: number) => ({ coins: 50 * level, gems: level % 5 === 0 ? 5 : 0 });

// ---------------------------------------------------------------- LIGAS
export const LEAGUES = [
  { id: "bronze", name: "Bronze", color: "#c2824a", reward: { coins: 500, gems: 0 } },
  { id: "silver", name: "Prata", color: "#cbd5e1", reward: { coins: 1000, gems: 10 } },
  { id: "gold", name: "Ouro", color: "#fbbf24", reward: { coins: 2000, gems: 20 } },
  { id: "platinum", name: "Platina", color: "#5eead4", reward: { coins: 3500, gems: 35 } },
  { id: "diamond", name: "Diamante", color: "#60a5fa", reward: { coins: 5000, gems: 60 } },
  { id: "master", name: "Mestre", color: "#c084fc", reward: { coins: 8000, gems: 100 } },
  { id: "legend", name: "Lenda", color: "#fb7185", reward: { coins: 12000, gems: 160 } },
];
export const RP_PER_DIV = 100;
export function leagueOf(rp: number) {
  const idx = Math.min(LEAGUES.length - 1, Math.floor(rp / (RP_PER_DIV * 3)));
  const league = LEAGUES[idx];
  const legend = idx === LEAGUES.length - 1;
  const into = legend ? rp - idx * RP_PER_DIV * 3 : rp % (RP_PER_DIV * 3);
  const div = legend ? 0 : 3 - Math.floor(into / RP_PER_DIV);
  const progress = legend ? 100 : into % RP_PER_DIV;
  const roman = ["", "I", "II", "III"][div] || "";
  return { idx, league, div, progress, label: legend ? `${league.name} ${rp - idx * 300} PR` : `${league.name} ${roman}` };
}
export function rpDelta(result: "win" | "loss" | "draw", gd: number) {
  if (result === "win") return 22 + Math.min(8, Math.max(0, gd) * 2);
  if (result === "draw") return 3;
  return -(14 + Math.min(4, Math.max(0, -gd)));
}

// ---------------------------------------------------------------- RECOMPENSAS
export interface Reward { coins?: number; gems?: number; xp?: number; item?: string; boostCoins?: number }
export const DAILY_LOGIN: Reward[] = [
  { coins: 200 }, { coins: 300 }, { gems: 5 }, { coins: 500 }, { coins: 600, xp: 100 }, { gems: 10 },
  { coins: 1500, gems: 25 },
];

export type Stat = "matches" | "wins" | "goals" | "cleansheets" | "online" | "onlinewins" | "shots" | "saves" | "cups" | "challenges" | "draws" | "dashes";
export interface QuestDef { id: string; title: string; stat: Stat; target: number; coins: number; xp: number; gems?: number }
export const DAILY_POOL: QuestDef[] = [
  { id: "d_play3", title: "Jogue 3 partidas", stat: "matches", target: 3, coins: 150, xp: 60 },
  { id: "d_play5", title: "Jogue 5 partidas", stat: "matches", target: 5, coins: 250, xp: 90 },
  { id: "d_win1", title: "Vença 1 partida", stat: "wins", target: 1, coins: 200, xp: 70 },
  { id: "d_win2", title: "Vença 2 partidas", stat: "wins", target: 2, coins: 320, xp: 100 },
  { id: "d_goal5", title: "Marque 5 gols", stat: "goals", target: 5, coins: 220, xp: 80 },
  { id: "d_goal10", title: "Marque 10 gols", stat: "goals", target: 10, coins: 400, xp: 130, gems: 2 },
  { id: "d_clean1", title: "Vença sem sofrer gols", stat: "cleansheets", target: 1, coins: 300, xp: 100 },
  { id: "d_online1", title: "Jogue 1 partida online", stat: "online", target: 1, coins: 300, xp: 110 },
  { id: "d_shots10", title: "Faça 10 chutes", stat: "shots", target: 10, coins: 160, xp: 60 },
  { id: "d_dash15", title: "Use o impulso 15 vezes", stat: "dashes", target: 15, coins: 140, xp: 50 },
];
export const WEEKLY_POOL: QuestDef[] = [
  { id: "w_win10", title: "Vença 10 partidas", stat: "wins", target: 10, coins: 1200, xp: 400, gems: 5 },
  { id: "w_goal40", title: "Marque 40 gols", stat: "goals", target: 40, coins: 1400, xp: 450, gems: 5 },
  { id: "w_play25", title: "Jogue 25 partidas", stat: "matches", target: 25, coins: 1500, xp: 500, gems: 8 },
  { id: "w_clean5", title: "5 partidas sem sofrer gols", stat: "cleansheets", target: 5, coins: 1300, xp: 420, gems: 6 },
  { id: "w_online8", title: "Jogue 8 partidas online", stat: "online", target: 8, coins: 1600, xp: 500, gems: 8 },
  { id: "w_onwin4", title: "Vença 4 partidas online", stat: "onlinewins", target: 4, coins: 1800, xp: 550, gems: 10 },
  { id: "w_cup1", title: "Conclua 1 campeonato offline", stat: "cups", target: 1, coins: 1500, xp: 450, gems: 6 },
  { id: "w_chal3", title: "Complete 3 desafios", stat: "challenges", target: 3, coins: 1400, xp: 420, gems: 6 },
];
export function dailyQuests(day: number) { return shuffle(DAILY_POOL, mulberry32(day * 31 + 7)).slice(0, 3); }
export function weeklyQuests(week: number) { return shuffle(WEEKLY_POOL, mulberry32(week * 57 + 3)).slice(0, 3); }

export interface AchDef { id: string; title: string; desc: string; stat: Stat | "level" | "items" | "league"; target: number; coins: number; gems: number; xp?: number; item?: string }
export const ACHIEVEMENTS: AchDef[] = [
  { id: "a_win1", title: "Primeira Vitória", desc: "Vença sua primeira partida.", stat: "wins", target: 1, coins: 300, gems: 2 },
  { id: "a_win10", title: "Em Ascensão", desc: "Vença 10 partidas.", stat: "wins", target: 10, coins: 800, gems: 5 },
  { id: "a_win50", title: "Dominador", desc: "Vença 50 partidas.", stat: "wins", target: 50, coins: 2500, gems: 15 },
  { id: "a_win200", title: "Imparável", desc: "Vença 200 partidas.", stat: "wins", target: 200, coins: 8000, gems: 40, item: iid("special", "Título: Campeão") },
  { id: "a_goal10", title: "Faro de Gol", desc: "Marque 10 gols.", stat: "goals", target: 10, coins: 400, gems: 2 },
  { id: "a_goal100", title: "Artilheiro", desc: "Marque 100 gols.", stat: "goals", target: 100, coins: 2000, gems: 12 },
  { id: "a_goal500", title: "Máquina de Gols", desc: "Marque 500 gols.", stat: "goals", target: 500, coins: 6000, gems: 30 },
  { id: "a_goal2000", title: "Lenda dos Gols", desc: "Marque 2000 gols.", stat: "goals", target: 2000, coins: 15000, gems: 80, item: iid("goalfx", "Glória Eterna") },
  { id: "a_clean5", title: "Muralha", desc: "Termine 5 partidas sem sofrer gols.", stat: "cleansheets", target: 5, coins: 900, gems: 5 },
  { id: "a_clean25", title: "Parede de Aço", desc: "Termine 25 partidas sem sofrer gols.", stat: "cleansheets", target: 25, coins: 3500, gems: 20 },
  { id: "a_play100", title: "Viciado em Discos", desc: "Jogue 100 partidas.", stat: "matches", target: 100, coins: 3000, gems: 15 },
  { id: "a_online10", title: "Estreia Online", desc: "Jogue 10 partidas online.", stat: "online", target: 10, coins: 1200, gems: 8 },
  { id: "a_onwin25", title: "Campeão Online", desc: "Vença 25 partidas online.", stat: "onlinewins", target: 25, coins: 5000, gems: 30 },
  { id: "a_cup1", title: "Campeão da Copa", desc: "Conclua um campeonato offline.", stat: "cups", target: 1, coins: 1500, gems: 10, item: iid("disc", "Troféu Lendário") },
  { id: "a_chal10", title: "Desafiante", desc: "Complete 10 desafios offline.", stat: "challenges", target: 10, coins: 2000, gems: 12 },
  { id: "a_lv10", title: "Nível 10", desc: "Alcance o nível 10.", stat: "level", target: 10, coins: 1000, gems: 5 },
  { id: "a_lv30", title: "Veterano", desc: "Alcance o nível 30.", stat: "level", target: 30, coins: 5000, gems: 30, item: iid("disc", "Disco Fundador") },
  { id: "a_items10", title: "Colecionador", desc: "Tenha 10 itens no inventário.", stat: "items", target: 10, coins: 800, gems: 5 },
  { id: "a_items50", title: "Colecionador Mestre", desc: "Tenha 50 itens no inventário.", stat: "items", target: 50, coins: 6000, gems: 40 },
  { id: "a_gold", title: "Ouro Competitivo", desc: "Alcance a liga Ouro.", stat: "league", target: 2, coins: 3000, gems: 20 },
  { id: "a_diamond", title: "Brilho de Diamante", desc: "Alcance a liga Diamante.", stat: "league", target: 4, coins: 9000, gems: 60 },
];

// ---------------------------------------------------------------- PASSE DE TEMPORADA
export const PASS_TIERS = 30;
export const PASS_XP = 400;
export const PASS_PRICE_GEMS = 900;
export function passReward(tier: number): { free: Reward; premium: Reward } {
  const free: Reward = tier % 5 === 0 ? { gems: 15 + tier / 5 * 3 } : { coins: 150 + tier * 25 };
  const premium: Reward = { coins: 400 + tier * 60 };
  const items: Record<number, string> = {
    1: iid("disc", "Plasma Elétrico"), 5: iid("accessory", "Halo Neon"), 8: iid("emote", "Troféu"), 10: iid("goalfx", "Aurora Boreal"),
    13: iid("celebration", "Mortal Duplo"), 15: iid("trail", "Arco Voltaico"), 18: iid("special", "Moldura Neon"), 20: iid("emote", "Estrela Fundadora"),
    23: iid("accessory", "Coroa Platinada"), 25: iid("trail", "Rastro Imperial"), 28: iid("goalfx", "Coroação"), 30: iid("disc", "Campeão da Temporada"),
  };
  if (items[tier]) premium.item = items[tier];
  if (tier % 5 === 0) premium.gems = 25;
  if (tier === 3 || tier === 12 || tier === 22) free.item = [iid("emote", "Sorte"), iid("trail", "Faíscas"), iid("special", "Moldura de Louros")][[3, 12, 22].indexOf(tier)];
  return { free, premium };
}
export const PASS_SEASON_XP = { win: 80, draw: 40, loss: 25 };

// ---------------------------------------------------------------- EVENTO SEMANAL
export const EVENT_PRIZES = [
  { upTo: 1, label: "1º lugar", coins: 3000, gems: 60 },
  { upTo: 3, label: "Top 3", coins: 2000, gems: 30 },
  { upTo: 10, label: "Top 10", coins: 1500, gems: 15 },
  { upTo: 50, label: "Top 50", coins: 800, gems: 5 },
  { upTo: 1e9, label: "Participação (5+ pts)", coins: 300, gems: 0 },
];
export const EVENT_MIN_POINTS = 5;

// ---------------------------------------------------------------- DIFICULDADE / RECOMPENSAS DE PARTIDA
export const DIFFICULTIES = {
  easy: { label: "Fácil", mult: 0.6, speed: 0.78, react: 0.32, error: 0.34, dash: 0.2 },
  normal: { label: "Normal", mult: 1, speed: 0.9, react: 0.18, error: 0.18, dash: 0.5 },
  hard: { label: "Difícil", mult: 1.3, speed: 1, react: 0.1, error: 0.08, dash: 0.8 },
  legend: { label: "Lendário", mult: 1.6, speed: 1.08, react: 0.05, error: 0.03, dash: 1 },
} as const;
export type Difficulty = keyof typeof DIFFICULTIES;
export const MATCH_DURATIONS = [60, 90, 120, 180];

export function matchRewards(o: { result: "win" | "loss" | "draw"; gf: number; ga: number; durationRatio: number; diffMult: number; online: boolean; boostCoins: boolean; boostXp: boolean }) {
  const baseCoins = o.result === "win" ? 120 : o.result === "draw" ? 60 : 40;
  let coins = baseCoins + Math.min(o.gf, 8) * 12 + (o.ga === 0 && o.result === "win" ? 40 : 0);
  coins *= o.diffMult * (o.online ? 1.4 : 1) * Math.min(1, o.durationRatio);
  let xp = (o.result === "win" ? 90 : o.result === "draw" ? 50 : 30) + Math.min(o.gf, 8) * 8;
  xp *= (0.6 + o.diffMult * 0.4) * (o.online ? 1.3 : 1) * Math.min(1, o.durationRatio);
  if (o.boostCoins) coins *= 1.5;
  if (o.boostXp) xp *= 1.5;
  return { coins: Math.min(600, Math.round(coins)), xp: Math.min(500, Math.round(xp)) };
}
