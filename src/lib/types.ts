import type { Loadout } from "@/game/catalog";
import type { AchDef, QuestDef, Reward } from "@/game/progression";

export interface ServerPlayer {
  uid: string; tag: string; name: string; photo: string; bio: string; region: string; level: number; rp: number; league: string; leagueIdx: number;
  wins: number; losses: number; draws: number; matches: number; goalsFor: number; goalsAgainst: number; cleanSheets: number;
  coins: number; gems: number; xp: number; levelInfo: { level: number; into: number; need: number };
  leagueInfo: { idx: number; div: number; progress: number; label: string }; boostCoins: number; boostXp: number; createdAt: string; loadout: Loadout;
}
export interface QuestView extends QuestDef { progress: number; claimed: boolean }
export interface AchView extends AchDef { progress: number; claimed: boolean }
export interface RecentMatch { id: string; mode: string; result: string; gf: number; ga: number; coins: number; xp: number; rpDelta: number; verified: boolean; createdAt: string }
export interface ClubBrief { id: number; name: string; tag: string; role: string; emblem: { shape: string; icon: string; c1: string; c2: string }; points: number }
export interface ServerState {
  serverTime: number; player: ServerPlayer; inventory: string[]; loadout: Loadout;
  daily: { streak: number; claimedToday: boolean; nextDay: number; rewards: Reward[] };
  quests: { daily: QuestView[]; weekly: QuestView[] }; achievements: AchView[];
  pass: { season: string; xp: number; tier: number; premium: boolean; claimed: string[] };
  event: { week: number; points: number; prevPoints: number; prevClaimed: boolean };
  club: ClubBrief | null; invites: { clubId: number; name: string; tag: string; emblem: ClubBrief["emblem"] }[]; recent: RecentMatch[]; challenges: string[];
}
export interface Granted { coins: number; gems: number; xp: number; items: string[]; dupes: string[]; levelUp?: number }
