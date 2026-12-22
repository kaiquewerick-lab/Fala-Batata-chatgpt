import { create } from "zustand";
import type { Unsubscribe } from "firebase/firestore";
import { acceptRequest, declineRequest, syncPublicProfile, watchFriends, watchIncomingRequests, type FriendReq, type Friendship } from "@/online/social";
import { clearInvite, startPresence, watchInvites, watchPresence, type Invite } from "@/online/rooms";
import { useStore } from "./store";

interface Social {
  friends: Friendship[]; requests: FriendReq[]; invites: Invite[]; presence: Record<string, boolean>; fsError: string; rtError: string;
  set: (p: Partial<Social>) => void;
}
export const useSocial = create<Social>((set) => ({ friends: [], requests: [], invites: [], presence: {}, fsError: "", rtError: "", set: (p) => set(p) }));

let stops: (() => void)[] = [];
let presenceUnsubs = new Map<string, Unsubscribe>();
export function stopSocial() { stops.forEach((s) => s()); stops = []; presenceUnsubs.forEach((u) => u()); presenceUnsubs = new Map(); useSocial.getState().set({ friends: [], requests: [], invites: [], presence: {} }); useStore.getState().setRtdb(false); }

/** Liga presença (RTDB), amigos/pedidos (Firestore) e convites de sala (RTDB) para o usuário logado. */
export function startSocial(uid: string, name: string) {
  stopSocial();
  const S = useSocial.getState();
  try {
    stops.push(startPresence(uid, name, (c) => useStore.getState().setRtdb(c)));
    stops.push(watchInvites(uid, (inv) => { const prev = useSocial.getState().invites.length; useSocial.getState().set({ invites: inv, rtError: "" }); if (inv.length > prev) useStore.getState().toast(`${inv[inv.length - 1].fromName} convidou você para uma partida!`, "info", "mail"); }));
  } catch (e) { S.set({ rtError: (e as Error).message }); }
  try {
    stops.push(watchFriends(uid, (f) => {
      useSocial.getState().set({ friends: f, fsError: "" });
      f.forEach((fr) => { if (!presenceUnsubs.has(fr.uid)) presenceUnsubs.set(fr.uid, watchPresence(fr.uid, (o) => useSocial.getState().set({ presence: { ...useSocial.getState().presence, [fr.uid]: o } }))); });
    }, (e) => useSocial.getState().set({ fsError: e.message })));
    stops.push(watchIncomingRequests(uid, (r) => { const prev = useSocial.getState().requests.length; useSocial.getState().set({ requests: r }); if (r.length > prev) useStore.getState().toast(`${r[r.length - 1].fromName} quer ser seu amigo!`, "info", "users"); }, (e) => useSocial.getState().set({ fsError: e.message })));
  } catch (e) { S.set({ fsError: (e as Error).message }); }
}
export { acceptRequest, declineRequest, clearInvite, syncPublicProfile };
