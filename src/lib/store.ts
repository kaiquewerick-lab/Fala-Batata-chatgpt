import { create } from "zustand";
import { DEFAULT_SETTINGS, loadSettings, persistSettings, type Settings } from "./settings";
import type { ServerState } from "./types";
import type { MatchSetup } from "@/engine/session";

export type Screen = "loading" | "auth" | "menu" | "shop" | "inventory" | "profile" | "quests" | "clubs" | "competitions" | "online" | "offline" | "settings" | "controls" | "game" | "status";
export interface Toast { id: number; msg: string; kind: "info" | "ok" | "err" | "reward"; icon?: string }
export interface ConfirmReq { title: string; body: string; confirmLabel?: string; cost?: { cur: "coins" | "gems"; amount: number }; danger?: boolean; onConfirm: () => Promise<void> | void }
export interface SessionUser { uid: string; name: string; email: string; photo: string }
export type ServerStatus = "idle" | "loading" | "ok" | "error" | "offline" | "stale";

interface Store {
  settings: Settings; setSettings: (p: Partial<Settings>) => void;
  screen: Screen; history: Screen[]; go: (s: Screen) => void; back: () => void;
  user: SessionUser | null; guest: boolean; authReady: boolean; setUser: (u: SessionUser | null) => void; setGuest: (g: boolean) => void; setAuthReady: (v: boolean) => void;
  server: ServerState | null; serverStatus: ServerStatus; serverError: string; setServer: (s: ServerState | null, status?: ServerStatus, err?: string) => void;
  toasts: Toast[]; toast: (msg: string, kind?: Toast["kind"], icon?: string) => void; dismissToast: (id: number) => void;
  confirm: ConfirmReq | null; ask: (c: ConfirmReq) => void; closeConfirm: () => void;
  setup: MatchSetup | null; startMatch: (s: MatchSetup) => void;
  netOnline: boolean; setNetOnline: (v: boolean) => void; pending: number; setPending: (n: number) => void; rtdb: boolean; setRtdb: (v: boolean) => void;
  tab: Record<string, string>; setTab: (k: string, v: string) => void;
}
let toastId = 1;
export const useStore = create<Store>((set, get) => ({
  settings: DEFAULT_SETTINGS,
  setSettings: (p) => { const s = { ...get().settings, ...p }; persistSettings(s); set({ settings: s }); },
  screen: "loading", history: [],
  go: (s) => set((st) => ({ screen: s, history: s === "menu" ? [] : [...st.history.slice(-8), st.screen] })),
  back: () => set((st) => { const h = [...st.history]; const prev = h.pop() ?? "menu"; return { screen: prev === "loading" || prev === "game" ? "menu" : prev, history: h }; }),
  user: null, guest: false, authReady: false,
  setUser: (u) => set({ user: u }), setGuest: (g) => set({ guest: g }), setAuthReady: (v) => set({ authReady: v }),
  server: null, serverStatus: "idle", serverError: "",
  setServer: (s, status = "ok", err = "") => set({ server: s, serverStatus: status, serverError: err }),
  toasts: [],
  toast: (msg, kind = "info", icon) => { const id = toastId++; set((st) => ({ toasts: [...st.toasts.slice(-3), { id, msg, kind, icon }] })); setTimeout(() => get().dismissToast(id), kind === "reward" ? 5000 : 3600); },
  dismissToast: (id) => set((st) => ({ toasts: st.toasts.filter((t) => t.id !== id) })),
  confirm: null, ask: (c) => set({ confirm: c }), closeConfirm: () => set({ confirm: null }),
  setup: null, startMatch: (s) => set((st) => ({ setup: s, screen: "game", history: [...st.history.slice(-8), st.screen === "game" ? "menu" : st.screen] })),
  netOnline: true, setNetOnline: (v) => set({ netOnline: v }), pending: 0, setPending: (n) => set({ pending: n }), rtdb: false, setRtdb: (v) => set({ rtdb: v }),
  tab: {}, setTab: (k, v) => set((st) => ({ tab: { ...st.tab, [k]: v } })),
}));
export function initSettings() { useStore.setState({ settings: loadSettings() }); }
