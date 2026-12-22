/* eslint-disable @typescript-eslint/no-explicit-any */
import { ApiClientError, rpc } from "./api";
import { useStore } from "./store";
import type { Competition } from "@/game/competitions";

// Fila local de recompensas offline. Cada item tem ID único: o servidor é idempotente, então reenviar nunca duplica recompensas.
export interface QueueItem { qid: string; action: "reportMatch" | "compComplete"; payload: Record<string, unknown>; ts: number }
const QKEY = "bb_queue_v1";
export const uuid = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`);

export function readQueue(): QueueItem[] { try { return JSON.parse(localStorage.getItem(QKEY) || "[]"); } catch { return []; } }
function writeQueue(q: QueueItem[]) { try { localStorage.setItem(QKEY, JSON.stringify(q)); } catch { /* quota */ } useStore.getState().setPending(q.length); }
export function enqueue(action: QueueItem["action"], payload: Record<string, unknown>) {
  const q = readQueue(); const item: QueueItem = { qid: uuid(), action, payload, ts: Date.now() };
  q.push(item); writeQueue(q); return item;
}
let flushing = false;
export interface FlushResult { item: QueueItem; result?: any; error?: string }
export async function flushQueue(): Promise<FlushResult[]> {
  const st = useStore.getState();
  if (flushing || !st.user || !st.netOnline) return [];
  flushing = true;
  const out: FlushResult[] = [];
  try {
    for (const item of readQueue()) {
      try {
        const result = await rpc(item.action, item.payload);
        out.push({ item, result });
        writeQueue(readQueue().filter((x) => x.qid !== item.qid));
      } catch (e) {
        const err = e as ApiClientError;
        if (err.status === 0 || err.status === 401 || err.status >= 500 || err.status === 429) break; // tenta de novo depois
        out.push({ item, error: err.message }); // rejeição definitiva do servidor (não reenvia)
        writeQueue(readQueue().filter((x) => x.qid !== item.qid));
      }
    }
  } finally { flushing = false; }
  useStore.getState().setPending(readQueue().length);
  return out;
}

// -------------------------------------------------------------- campeonatos locais
const ck = (kind: string) => `bb_comp_${kind}`;
export function loadComp(kind: "cup" | "league"): Competition | null { try { return JSON.parse(localStorage.getItem(ck(kind)) || "null"); } catch { return null; } }
export function saveComp(kind: "cup" | "league", c: Competition | null) { try { c ? localStorage.setItem(ck(kind), JSON.stringify(c)) : localStorage.removeItem(ck(kind)); } catch { /* quota */ } }
export function localChallenges(): string[] { try { return JSON.parse(localStorage.getItem("bb_chal_done") || "[]"); } catch { return []; } }
export function markChallenge(id: string) { const s = new Set(localChallenges()); s.add(id); try { localStorage.setItem("bb_chal_done", JSON.stringify([...s])); } catch { /* quota */ } }
