import { collection, deleteDoc, doc, onSnapshot, query, serverTimestamp, setDoc, where, type Unsubscribe } from "firebase/firestore";
import { getDownloadURL, ref as sref, uploadBytes } from "firebase/storage";
import { fbStorage, fbStore } from "./firebase";

export interface PublicProfile { uid: string; name: string; photo: string; tag: string; bio: string; region: string; level: number }
export interface FriendReq { id: string; from: string; to: string; fromName: string }
export interface Friendship { id: string; uid: string; name: string }

/** Espelha os dados públicos de perfil no Firestore (somente campos cosméticos/informativos; a economia fica no servidor). */
export async function syncPublicProfile(p: PublicProfile) {
  await setDoc(doc(fbStore(), "users", p.uid), { uid: p.uid, name: p.name, photo: p.photo, tag: p.tag, bio: p.bio, region: p.region, level: p.level, updatedAt: serverTimestamp() }, { merge: true });
}

export async function sendFriendRequest(me: { uid: string; name: string }, to: { uid: string }) {
  await setDoc(doc(fbStore(), "friendRequests", `${me.uid}_${to.uid}`), { from: me.uid, to: to.uid, fromName: me.name, createdAt: serverTimestamp() });
}
export function watchIncomingRequests(uid: string, cb: (r: FriendReq[]) => void, err?: (e: Error) => void): Unsubscribe {
  return onSnapshot(query(collection(fbStore(), "friendRequests"), where("to", "==", uid)), (s) => cb(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FriendReq, "id">) }))), err);
}
export function watchFriends(uid: string, cb: (f: Friendship[]) => void, err?: (e: Error) => void): Unsubscribe {
  return onSnapshot(query(collection(fbStore(), "friendships"), where("users", "array-contains", uid)), (s) => cb(s.docs.map((d) => {
    const data = d.data() as { users: string[]; names: Record<string, string> };
    const other = data.users.find((u) => u !== uid) || "";
    return { id: d.id, uid: other, name: data.names?.[other] || "Jogador" };
  })), err);
}
export async function acceptRequest(me: { uid: string; name: string }, req: FriendReq) {
  const pair = [me.uid, req.from].sort();
  await setDoc(doc(fbStore(), "friendships", `${pair[0]}_${pair[1]}`), { users: pair, names: { [me.uid]: me.name, [req.from]: req.fromName }, createdAt: serverTimestamp(), requestId: req.id });
  await deleteDoc(doc(fbStore(), "friendRequests", req.id));
}
export const declineRequest = (id: string) => deleteDoc(doc(fbStore(), "friendRequests", id));
export const removeFriend = (id: string) => deleteDoc(doc(fbStore(), "friendships", id));

/** Redimensiona e envia a foto de perfil ao Firebase Storage. */
export async function uploadAvatar(uid: string, file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Selecione um arquivo de imagem.");
  const bmp = await createImageBitmap(file);
  const size = 256, c = document.createElement("canvas"); c.width = c.height = size;
  const g = c.getContext("2d")!, s = Math.min(bmp.width, bmp.height);
  g.drawImage(bmp, (bmp.width - s) / 2, (bmp.height - s) / 2, s, s, 0, 0, size, size);
  const blob: Blob = await new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("Falha ao processar imagem."))), "image/jpeg", 0.85));
  const r = sref(fbStorage(), `avatars/${uid}/avatar.jpg`);
  await uploadBytes(r, blob, { contentType: "image/jpeg" });
  return getDownloadURL(r);
}
