/* eslint-disable @typescript-eslint/no-explicit-any */
import { getToken } from "@/online/auth";
import { useStore } from "./store";
import type { ServerState } from "./types";
import { sanitizeLoadoutShape } from "@/game/catalog";

export class ApiClientError extends Error {
  constructor(message: string, public status: number, public code: string) { super(message); }
  get network() { return this.status === 0; }
}

async function call(path: string, init: RequestInit = {}, retry = true): Promise<any> {
  const token = await getToken();
  if (!token) throw new ApiClientError("Faça login para continuar.", 401, "unauthenticated");
  let res: Response;
  try {
    res = await fetch(path, { ...init, headers: { ...(init.headers || {}), Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, cache: "no-store" });
  } catch {
    throw new ApiClientError("Sem conexão com o servidor do jogo.", 0, "network");
  }
  if (res.status === 401 && retry) { await getToken(true); return call(path, init, false); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiClientError(data.error || `Erro ${res.status}`, res.status, data.code || "error");
  return data;
}

const cacheKey = (uid: string) => `bb_cache_v1_${uid}`;
export function readCache(uid: string): ServerState | null {
  try { const raw = localStorage.getItem(cacheKey(uid)); return raw ? (JSON.parse(raw) as ServerState) : null; } catch { return null; }
}
function writeCache(s: ServerState) { try { localStorage.setItem(cacheKey(s.player.uid), JSON.stringify(s)); } catch { /* quota */ } }

export function applyState(s: ServerState) {
  s.loadout = sanitizeLoadoutShape(s.loadout);
  const dirty = localStorage.getItem(`bb_dirty_loadout_${s.player.uid}`);
  useStore.getState().setServer(s, "ok");
  writeCache(s);
  void dirty;
}

/** Busca perfil/economia no servidor. Se estiver offline, usa o último cache (marcado como desatualizado). */
export async function refreshState(): Promise<ServerState | null> {
  const st = useStore.getState();
  if (st.serverStatus === "idle") st.setServer(st.server, "loading");
  try {
    const s = (await call("/api/state")) as ServerState;
    applyState(s);
    return s;
  } catch (e) {
    const err = e as ApiClientError;
    const uid = st.user?.uid;
    const cached = uid ? readCache(uid) : null;
    if (cached) useStore.getState().setServer(cached, err.network ? "offline" : "stale", err.message);
    else useStore.getState().setServer(null, err.network ? "offline" : "error", err.message);
    return null;
  }
}

export async function rpc<T = any>(action: string, args: Record<string, unknown> = {}): Promise<T & { state: ServerState }> {
  const data = await call("/api/rpc", { method: "POST", body: JSON.stringify({ action, ...args }) });
  if (data.state) applyState(data.state as ServerState);
  return data;
}
export const apiGet = <T = any>(path: string): Promise<T> => call(path);
