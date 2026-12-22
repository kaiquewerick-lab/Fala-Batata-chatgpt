import { DEFAULT_LOADOUT, ITEMS, ITEM_BY_ID, sanitizeLoadoutShape, type Loadout } from "@/game/catalog";
import type { Look } from "./physics";

export function resolveLook(l?: Partial<Loadout> | null): Look {
  const L = sanitizeLoadoutShape(l);
  const base = ITEM_BY_ID[L.disc]?.disc ?? ITEM_BY_ID[DEFAULT_LOADOUT.disc].disc!;
  const design = { ...base, a: L.colorA || base.a, b: L.colorB || base.b };
  const fxIt = ITEM_BY_ID[L.goalfx]?.fx ? ITEM_BY_ID[L.goalfx] : ITEM_BY_ID[DEFAULT_LOADOUT.goalfx];
  const fx = fxIt?.fx ? { kind: fxIt.fx.kind, pal: fxIt.fx.pal, name: fxIt.name, id: fxIt.id } : undefined;
  const frame = ITEM_BY_ID[L.frame]?.special?.pal;
  return {
    design,
    trail: ITEM_BY_ID[L.trail]?.trail,
    acc: ITEM_BY_ID[L.accessory]?.acc,
    cele: ITEM_BY_ID[L.celebration]?.cele?.kind,
    fx,
    emotes: L.emotes.map((id) => (ITEM_BY_ID[id]?.emote ? { glyph: ITEM_BY_ID[id].emote!.glyph, anim: ITEM_BY_ID[id].emote!.anim } : null)),
    frame,
  };
}

const BOT_DISCS = ITEMS.filter((i) => i.cat === "disc" && i.src !== "pass" && i.src !== "event" && (i.rarity === "common" || i.rarity === "rare" || i.rarity === "epic"));
const BOT_EMOTES = ITEMS.filter((i) => i.cat === "emote" && (i.rarity === "common" || i.rarity === "rare"));
export function botLook(team: 0 | 1, seed: number): Look {
  const d = BOT_DISCS[(seed * 7 + team * 3 + 5) % BOT_DISCS.length];
  const e = [BOT_EMOTES[seed % BOT_EMOTES.length], BOT_EMOTES[(seed + 3) % BOT_EMOTES.length]];
  const l = resolveLook({ disc: d.id });
  l.emotes = [...e.map((x) => (x.emote ? { glyph: x.emote.glyph, anim: x.emote.anim } : null)), null, null];
  return l;
}
