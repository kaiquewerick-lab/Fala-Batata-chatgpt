import { botThink, celebrateBots } from "./bots";
import { botLook } from "./look";
import { createWorld, stepWorld, type Cfg, type InputState, type Look, type RosterEntry, type World } from "./physics";
import type { Difficulty } from "@/game/progression";

export interface MatchSetup {
  kind: "offline" | "online"; mode: string; teamSize: number; oppSize: number; diff: Difficulty; duration: number; arena: string; role: "field" | "goalie";
  startScore: [number, number]; goalLimit: number; knockout: boolean; challengeId?: string; title?: string; oppName?: string;
  comp?: { kind: "cup" | "league"; fixtureId: string; oppId: string };
  online?: { roomId: string; isHost: boolean; matchId: string; roomMode: string };
}
export interface Session { world: World; localId: number; isHost: boolean; update(dt: number, input: InputState): void; destroy(): void; lost?: boolean }

export const cfgFromSetup = (s: MatchSetup, assist: number): Cfg => ({ duration: s.duration, goalLimit: s.goalLimit, knockout: s.knockout, startScore: s.startScore, assist });

const NAMES = ["Nova", "Rex", "Zap", "Lyra", "Orion", "Mika", "Blaze", "Echo", "Volt", "Luna", "Kai", "Dash", "Pixel", "Turbo", "Astra", "Neo"];
export const botName = (i: number) => `🤖 ${NAMES[i % NAMES.length]}`;

/** Monta a escalação (time 0 = jogador + aliados; time 1 = oponentes), com goleiro quando o time tem 2+ discos. */
export function buildOfflineRoster(s: MatchSetup, me: { name: string; look: Look }): RosterEntry[] {
  const out: RosterEntry[] = [];
  const mateDiff = s.diff === "easy" ? "easy" : "normal";
  const mk = (team: 0 | 1, size: number, humanFirst: boolean) => {
    for (let i = 0; i < size; i++) {
      const human = humanFirst && i === 0;
      let role: "field" | "goalie" = "field";
      if (size >= 2) role = humanFirst ? (s.role === "goalie" ? (i === 0 ? "goalie" : "field") : i === 1 ? "goalie" : "field") : i === 0 ? "goalie" : "field";
      const seed = out.length + 1;
      out.push({ uid: human ? "me" : `bot${out.length}`, name: human ? me.name : botName(seed), team, role, human, look: human ? me.look : botLook(team, seed), diff: team === 0 ? mateDiff : s.diff });
    }
  };
  mk(0, s.teamSize, true);
  mk(1, s.oppSize, false);
  return out;
}

export class LocalSession implements Session {
  world: World; localId = 0; isHost = true; private acc = 0; private lastEv = 0;
  constructor(world: World) { this.world = world; }
  update(dt: number, input: InputState) {
    this.acc += Math.min(dt, 0.1);
    const step = 1 / 60;
    while (this.acc >= step) {
      this.acc -= step;
      const w = this.world;
      w.players[this.localId].in = input;
      for (const p of w.players) if (p.botCtl) botThink(w, p, step);
      stepWorld(w, step);
      for (const e of w.events) if (e.n > this.lastEv) { this.lastEv = e.n; if (e.type === "goal") celebrateBots(w, e.a); }
    }
  }
  destroy() { /* nada a liberar */ }
}
export function makeLocalSession(s: MatchSetup, me: { name: string; look: Look }, assist: number) {
  const roster = buildOfflineRoster(s, me);
  const world = createWorld(cfgFromSetup(s, assist), roster);
  return new LocalSession(world);
}
