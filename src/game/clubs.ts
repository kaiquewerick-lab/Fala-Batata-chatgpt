export const CLUB_CREATE_COST = 2500;
export const CLUB_MAX_MEMBERS = 30;
export const CLUB_TIERS = [
  { points: 100, coins: 500, gems: 0 },
  { points: 500, coins: 1000, gems: 5 },
  { points: 1500, coins: 2000, gems: 15 },
  { points: 4000, coins: 4000, gems: 30 },
];
export const EMBLEM_SHAPES = ["shield", "circle", "hex", "diamond", "star"] as const;
export const EMBLEM_ICONS = ["bolt", "flame", "crown", "star", "skull", "wing", "paw", "disc"] as const;
export interface Emblem { shape: string; icon: string; c1: string; c2: string }
export const ROLE_LABEL: Record<string, string> = { leader: "Líder", officer: "Oficial", member: "Membro" };
