import { child, get, off, onDisconnect, onValue, push, ref, remove, set, update, type Unsubscribe } from "firebase/database";
import { fbRtdb } from "./firebase";

export type RoomType = "public" | "private" | "ranked" | "club";
export interface RoomMeta {
  host: string; hostName: string; code: string; type: RoomType; teamSize: number; duration: number; arena: string; status: "waiting" | "playing" | "ended";
  fillBots: boolean; diff: string; createdAt: number; matchId?: string; mode?: string; hostRp?: number; clubId?: number;
}
export interface RoomPlayer { name: string; team: 0 | 1; online: boolean; role: "field" | "goalie"; joinedAt: number; rp?: number; clubId?: number }
export interface Room { id: string; meta: RoomMeta; players: Record<string, RoomPlayer> }
export interface Invite { key: string; from: string; fromName: string; roomId: string; code: string; ts: number }

const db = () => fbRtdb();
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const genCode = () => Array.from({ length: 6 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join("");
export const maxPlayers = (teamSize: number) => teamSize * 2;

let serverOffset = 0;
export function serverNow() { return Date.now() + serverOffset; }

/** Presença online + deslocamento do relógio do servidor. Retorna função de limpeza. */
export function startPresence(uid: string, name: string, onConn?: (c: boolean) => void): () => void {
  const pres = ref(db(), `presence/${uid}`);
  const conn = ref(db(), ".info/connected"), off1 = ref(db(), ".info/serverTimeOffset");
  const u1 = onValue(off1, (s) => { serverOffset = Number(s.val()) || 0; });
  const u2 = onValue(conn, (s) => {
    const c = s.val() === true; onConn?.(c);
    if (c) { void onDisconnect(pres).set({ online: false, name, ts: serverNow() }); void set(pres, { online: true, name, ts: serverNow() }); }
  });
  return () => { u1(); u2(); void set(pres, { online: false, name, ts: serverNow() }); };
}
export function watchPresence(uid: string, cb: (online: boolean) => void): Unsubscribe {
  return onValue(ref(db(), `presence/${uid}/online`), (s) => cb(s.val() === true));
}

function teamFor(players: Record<string, RoomPlayer>): 0 | 1 {
  let a = 0, b = 0; Object.values(players).forEach((p) => (p.team === 0 ? a++ : b++));
  return a <= b ? 0 : 1;
}

export interface CreateOpts { me: { uid: string; name: string; rp: number; clubId?: number }; type: RoomType; teamSize: number; duration: number; arena: string; fillBots: boolean; diff: string }
export async function createRoom(o: CreateOpts): Promise<{ id: string; code: string }> {
  const rootRef = ref(db(), "rooms");
  const id = push(rootRef).key!;
  let code = genCode();
  for (let i = 0; i < 5; i++) { const ex = await get(ref(db(), `roomCodes/${code}`)); if (!ex.exists()) break; code = genCode(); }
  const meta: RoomMeta = { host: o.me.uid, hostName: o.me.name, code, type: o.type, teamSize: o.teamSize, duration: o.duration, arena: o.arena, status: "waiting", fillBots: o.fillBots, diff: o.diff, createdAt: Date.now(), hostRp: o.me.rp, clubId: o.me.clubId };
  const players = { [o.me.uid]: { name: o.me.name, team: 0, online: true, role: "field", joinedAt: Date.now(), rp: o.me.rp, clubId: o.me.clubId ?? 0 } };
  await set(ref(db(), `rooms/${id}`), JSON.parse(JSON.stringify({ meta, players })));
  await set(ref(db(), `roomCodes/${code}`), id);
  void onDisconnect(ref(db(), `rooms/${id}`)).remove();
  void onDisconnect(ref(db(), `roomCodes/${code}`)).remove();
  if (o.type === "public" || o.type === "ranked") {
    const lob = ref(db(), `lobby/${o.type}_${o.teamSize}/${id}`);
    await set(lob, { host: o.me.uid, hostName: o.me.name, rp: o.me.rp, filled: 1, max: maxPlayers(o.teamSize), ts: serverNow() });
    void onDisconnect(lob).remove();
  }
  return { id, code };
}

export async function joinRoom(id: string, me: { uid: string; name: string; rp: number; clubId?: number }): Promise<Room> {
  const snap = await get(ref(db(), `rooms/${id}`));
  if (!snap.exists()) throw new Error("Sala não encontrada ou já encerrada.");
  const room = snap.val() as { meta: RoomMeta; players?: Record<string, RoomPlayer> };
  const players = room.players || {};
  const existing = players[me.uid];
  if (!existing) {
    if (room.meta.status !== "waiting") throw new Error("A partida já começou.");
    if (Object.keys(players).length >= maxPlayers(room.meta.teamSize)) throw new Error("A sala está cheia.");
  }
  const mine: RoomPlayer = existing ? { ...existing, online: true } : { name: me.name, team: teamFor(players), online: true, role: "field", joinedAt: Date.now(), rp: me.rp, clubId: me.clubId ?? 0 };
  const pref = ref(db(), `rooms/${id}/players/${me.uid}`);
  await set(pref, mine);
  void onDisconnect(child(pref, "online")).set(false);
  return { id, meta: room.meta, players: { ...players, [me.uid]: mine } };
}

export async function roomIdByCode(code: string): Promise<string> {
  const s = await get(ref(db(), `roomCodes/${code.trim().toUpperCase()}`));
  if (!s.exists()) throw new Error("Código inválido ou sala encerrada.");
  return String(s.val());
}

export function watchRoom(id: string, cb: (r: Room | null) => void): Unsubscribe {
  const r = ref(db(), `rooms/${id}`);
  const unsub = onValue(r, (s) => {
    if (!s.exists()) return cb(null);
    const v = s.val() as { meta: RoomMeta; players?: Record<string, RoomPlayer> };
    cb({ id, meta: v.meta, players: v.players || {} });
  }, () => cb(null));
  return () => { unsub(); off(r); };
}
// observação leve: apenas meta+players (evita baixar o estado do jogo na sala de espera)
export function watchLobby(id: string, cb: (r: Room | null) => void): Unsubscribe {
  let meta: RoomMeta | null = null, players: Record<string, RoomPlayer> = {}, gotMeta = false, gotPlayers = false;
  const emit = () => { if (gotMeta && gotPlayers) cb(meta ? { id, meta, players } : null); };
  const u1 = onValue(ref(db(), `rooms/${id}/meta`), (s) => { gotMeta = true; meta = s.exists() ? (s.val() as RoomMeta) : null; emit(); }, () => cb(null));
  const u2 = onValue(ref(db(), `rooms/${id}/players`), (s) => { gotPlayers = true; players = (s.val() as Record<string, RoomPlayer>) || {}; emit(); }, () => cb(null));
  return () => { u1(); u2(); };
}

export async function leaveRoom(id: string, uid: string, isHost: boolean) {
  try {
    if (isHost) { const m = await get(ref(db(), `rooms/${id}/meta`)); const code = m.exists() ? (m.val() as RoomMeta).code : ""; const t = m.exists() ? (m.val() as RoomMeta) : null; if (code) await remove(ref(db(), `roomCodes/${code}`)).catch(() => undefined); if (t && (t.type === "public" || t.type === "ranked")) await remove(ref(db(), `lobby/${t.type}_${t.teamSize}/${id}`)).catch(() => undefined); await remove(ref(db(), `rooms/${id}`)); }
    else { const p = ref(db(), `rooms/${id}/players/${uid}`); await onDisconnect(p).cancel(); await remove(p); }
  } catch { /* sala já removida */ }
}
export const setMyTeam = (id: string, uid: string, team: 0 | 1) => update(ref(db(), `rooms/${id}/players/${uid}`), { team });
export const setMyRole = (id: string, uid: string, role: "field" | "goalie") => update(ref(db(), `rooms/${id}/players/${uid}`), { role });
export const kickPlayer = (id: string, uid: string) => remove(ref(db(), `rooms/${id}/players/${uid}`));
export const updateMeta = (id: string, patch: Partial<RoomMeta>) => update(ref(db(), `rooms/${id}/meta`), patch);

/** Host: mantém a entrada do lobby público atualizada (vagas + heartbeat). */
export function hostLobbyHeartbeat(room: Room): () => void {
  if (room.meta.type !== "public" && room.meta.type !== "ranked") return () => undefined;
  const lob = ref(db(), `lobby/${room.meta.type}_${room.meta.teamSize}/${room.id}`);
  const beat = () => update(lob, { filled: Object.keys(room.players).length, ts: serverNow() }).catch(() => undefined);
  void beat();
  const t = setInterval(beat, 8000);
  return () => clearInterval(t);
}
export async function setLobbyFilled(room: Room) {
  if (room.meta.type !== "public" && room.meta.type !== "ranked") return;
  await update(ref(db(), `lobby/${room.meta.type}_${room.meta.teamSize}/${room.id}`), { filled: Object.keys(room.players).length, ts: serverNow() }).catch(() => undefined);
}
export async function closeLobbyEntry(room: Room) {
  await remove(ref(db(), `lobby/${room.meta.type}_${room.meta.teamSize}/${room.id}`)).catch(() => undefined);
}

/** Matchmaking: procura sala compatível por faixa de pontos; se não achar, cria uma. */
export async function quickMatch(o: { me: { uid: string; name: string; rp: number; clubId?: number }; type: "public" | "ranked"; teamSize: number; duration: number; arena: string; band: number }): Promise<{ id: string; host: boolean }> {
  const snap = await get(ref(db(), `lobby/${o.type}_${o.teamSize}`));
  const now = serverNow();
  const list = Object.entries((snap.val() || {}) as Record<string, { host: string; rp: number; filled: number; max: number; ts: number }>)
    .filter(([, v]) => v.host !== o.me.uid && v.filled < v.max && now - v.ts < 25000 && (o.type === "public" || Math.abs((v.rp || 0) - o.me.rp) <= o.band))
    .sort((a, b) => Math.abs(a[1].rp - o.me.rp) - Math.abs(b[1].rp - o.me.rp));
  for (const [id] of list) { try { await joinRoom(id, o.me); return { id, host: false }; } catch { /* tenta a próxima */ } }
  const r = await createRoom({ me: o.me, type: o.type, teamSize: o.teamSize, duration: o.duration, arena: o.arena, fillBots: true, diff: "normal" });
  return { id: r.id, host: true };
}

// ---------------------------------------------------------------- convites
export async function sendInvite(toUid: string, room: Room, me: { uid: string; name: string }) {
  await push(ref(db(), `invites/${toUid}`), { from: me.uid, fromName: me.name, roomId: room.id, code: room.meta.code, ts: serverNow() });
}
export function watchInvites(uid: string, cb: (i: Invite[]) => void): Unsubscribe {
  return onValue(ref(db(), `invites/${uid}`), (s) => {
    const v = (s.val() || {}) as Record<string, Omit<Invite, "key">>;
    cb(Object.entries(v).map(([key, i]) => ({ key, ...i })).filter((i) => serverNow() - i.ts < 10 * 60000));
  });
}
export const clearInvite = (uid: string, key: string) => remove(ref(db(), `invites/${uid}/${key}`));

// ---------------------------------------------------------------- início de partida
import type { WireRoster } from "./netmatch";
export async function writeRoster(id: string, roster: WireRoster[]) { await set(ref(db(), `rooms/${id}/roster`), roster); }
export async function readRoster(id: string): Promise<WireRoster[]> {
  const s = await get(ref(db(), `rooms/${id}/roster`));
  return s.exists() ? (Object.values(s.val()) as WireRoster[]) : [];
}
export async function readMeta(id: string): Promise<RoomMeta | null> { const s = await get(ref(db(), `rooms/${id}/meta`)); return s.exists() ? (s.val() as RoomMeta) : null; }
export async function markPlaying(id: string, code: string, matchId: string, mode: string) {
  await onDisconnect(ref(db(), `rooms/${id}`)).cancel();
  await onDisconnect(ref(db(), `roomCodes/${code}`)).cancel();
  await update(ref(db(), `rooms/${id}/meta`), { status: "playing", matchId, mode });
  void onDisconnect(ref(db(), `rooms/${id}/meta/status`)).set("ended");
  await remove(ref(db(), `roomCodes/${code}`)).catch(() => undefined);
}
export async function findJoinable(o: { uid: string; type: "public" | "ranked"; teamSize: number; rp: number; band: number; exclude?: string }): Promise<string[]> {
  const snap = await get(ref(db(), `lobby/${o.type}_${o.teamSize}`));
  const now = serverNow();
  return Object.entries((snap.val() || {}) as Record<string, { host: string; rp: number; filled: number; max: number; ts: number }>)
    .filter(([id, v]) => id !== o.exclude && v.host !== o.uid && v.filled < v.max && now - v.ts < 25000 && (o.type === "public" || Math.abs((v.rp || 0) - o.rp) <= o.band))
    .sort((a, b) => Math.abs(a[1].rp - o.rp) - Math.abs(b[1].rp - o.rp)).map(([id]) => id);
}
