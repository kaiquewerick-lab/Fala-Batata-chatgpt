/* eslint-disable @typescript-eslint/no-explicit-any */
import { audio } from "@/engine/audio";
import { ITEM_BY_ID, sanitizeLoadoutShape, type Bundle, type Item, type Loadout } from "@/game/catalog";
import { fmt } from "@/game/util";
import { ApiClientError, refreshState, rpc } from "./api";
import { useStore } from "./store";
import type { Granted } from "./types";

export function describeGranted(g?: Granted | null) {
  if (!g) return "";
  const parts: string[] = [];
  if (g.coins) parts.push(`+${fmt(g.coins)} moedas`);
  if (g.gems) parts.push(`+${fmt(g.gems)} gemas`);
  if (g.xp) parts.push(`+${fmt(g.xp)} XP`);
  g.items?.forEach((i) => parts.push(`Novo: ${ITEM_BY_ID[i]?.name ?? i}`));
  g.dupes?.forEach((i) => parts.push(`${ITEM_BY_ID[i]?.name ?? i} (repetido → moedas)`));
  return parts.join(" • ");
}

/** Chama uma ação do servidor com tratamento padrão de erro/toast. */
export async function act<T = any>(action: string, args: Record<string, unknown> = {}, o: { ok?: string; sfx?: "buy" | "reward" | "click" | "none" } = {}): Promise<(T & { state: any }) | null> {
  const st = useStore.getState();
  if (!st.user) { st.toast("Entre na sua conta para usar este recurso.", "err"); audio.sfx("error"); return null; }
  try {
    const r = await rpc<T>(action, args);
    if (o.sfx && o.sfx !== "none") audio.sfx(o.sfx);
    const g = (r as any).granted as Granted | undefined;
    if (o.ok || g) st.toast(o.ok ?? describeGranted(g), g ? "reward" : "ok", g ? "gift" : undefined);
    if (g?.levelUp) st.toast(`Subiu para o nível ${g.levelUp}!`, "reward", "star");
    return r;
  } catch (e) {
    audio.sfx("error");
    st.toast((e as ApiClientError).message || "Falha na operação.", "err");
    if ((e as ApiClientError).status === 409) void refreshState();
    return null;
  }
}

export function buyItem(item: Item, price: number, offerKey?: string, onDone?: () => void) {
  const st = useStore.getState();
  if (!st.user) { st.toast("Entre na sua conta para comprar itens.", "err"); audio.sfx("error"); return; }
  const bal = item.cur === "coins" ? st.server?.player.coins ?? 0 : st.server?.player.gems ?? 0;
  if (bal < price) { st.toast(item.cur === "coins" ? "Você não tem moedas suficientes." : "Você não tem gemas suficientes.", "err"); audio.sfx("error"); return; }
  st.ask({
    title: "Confirmar compra", body: `Deseja comprar “${item.name}”? O valor só será debitado após a confirmação do servidor.`, cost: { cur: item.cur, amount: price }, confirmLabel: "Comprar",
    onConfirm: async () => { const r = await act("buy", { kind: "item", id: item.id, offerKey }, { ok: `“${item.name}” adicionado ao inventário!`, sfx: "buy" }); if (r) onDone?.(); },
  });
}
export function buyBundle(b: Bundle, price: number, onDone?: () => void) {
  const st = useStore.getState();
  if (!st.user) { st.toast("Entre na sua conta para comprar pacotes.", "err"); return; }
  if ((st.server?.player.gems ?? 0) < price) { st.toast("Você não tem gemas suficientes.", "err"); audio.sfx("error"); return; }
  st.ask({ title: "Confirmar pacote", body: `Comprar “${b.name}”? Itens que você já possui não são cobrados.`, cost: { cur: "gems", amount: price }, confirmLabel: "Comprar pacote",
    onConfirm: async () => { const r = await act("buy", { kind: "bundle", id: b.id }, { ok: `Pacote “${b.name}” liberado!`, sfx: "buy" }); if (r) onDone?.(); } });
}

const dirtyKey = (uid: string) => `bb_dirty_loadout_${uid}`;
export async function saveLoadout(l: Loadout): Promise<boolean> {
  const st = useStore.getState();
  if (!st.server || !st.user) return false;
  const clean = sanitizeLoadoutShape(l);
  st.setServer({ ...st.server, loadout: clean }, st.serverStatus, st.serverError);
  try {
    await rpc("equip", { loadout: clean });
    try { localStorage.removeItem(dirtyKey(st.user.uid)); } catch { /* */ }
    return true;
  } catch (e) {
    const err = e as ApiClientError;
    if (err.status === 0) { try { localStorage.setItem(dirtyKey(st.user.uid), JSON.stringify(clean)); } catch { /* */ } st.toast("Sem conexão: visual salvo localmente e sincronizado depois.", "info"); return true; }
    st.toast(err.message, "err"); void refreshState(); return false;
  }
}
export async function syncDirtyLoadout() {
  const st = useStore.getState(); if (!st.user) return;
  try { const raw = localStorage.getItem(dirtyKey(st.user.uid)); if (!raw) return; await rpc("equip", { loadout: JSON.parse(raw) }); localStorage.removeItem(dirtyKey(st.user.uid)); } catch { /* tenta depois */ }
}

export function slotFor(item: Item): keyof Loadout | null {
  switch (item.cat) {
    case "disc": return "disc"; case "goalfx": return "goalfx"; case "trail": return "trail"; case "accessory": return "accessory"; case "celebration": return "celebration";
    case "special": return item.special?.kind === "frame" ? "frame" : item.special?.kind === "title" ? "title" : null;
    default: return null;
  }
}
export function isEquipped(l: Loadout | undefined, item: Item) {
  if (!l) return false;
  if (item.cat === "emote") return l.emotes.includes(item.id);
  const s = slotFor(item); return s ? (l[s] as string) === item.id : false;
}
export async function equipItem(item: Item, emoteSlot?: number) {
  const st = useStore.getState(); if (!st.server) return;
  const l = sanitizeLoadoutShape(st.server.loadout);
  if (item.cat === "emote") {
    const emotes = [...l.emotes]; const at = emoteSlot ?? (emotes.indexOf("") >= 0 ? emotes.indexOf("") : 0);
    if (emotes.includes(item.id)) emotes[emotes.indexOf(item.id)] = ""; else emotes[at] = item.id;
    l.emotes = emotes;
  } else { const s = slotFor(item); if (!s) return; (l as any)[s] = (l as any)[s] === item.id && s !== "disc" && s !== "goalfx" ? "" : item.id; }
  audio.sfx("click");
  if (await saveLoadout(l)) st.toast(`${item.name} equipado.`, "ok");
}
