import {
  GoogleAuthProvider, createUserWithEmailAndPassword, getRedirectResult, onAuthStateChanged, sendPasswordResetEmail, signInWithEmailAndPassword,
  signInWithPopup, signInWithRedirect, signOut, updateProfile, type User,
} from "firebase/auth";
import { fbAuth } from "./firebase";

export function authErrorMessage(e: unknown): string {
  const code = (e as { code?: string })?.code || "";
  const map: Record<string, string> = {
    "auth/invalid-email": "E-mail inválido.", "auth/user-not-found": "Conta não encontrada.", "auth/wrong-password": "Senha incorreta.",
    "auth/invalid-credential": "E-mail ou senha incorretos.", "auth/email-already-in-use": "Este e-mail já está cadastrado.",
    "auth/weak-password": "Senha fraca: use ao menos 6 caracteres.", "auth/too-many-requests": "Muitas tentativas. Aguarde alguns minutos.",
    "auth/network-request-failed": "Sem conexão com o Firebase. Verifique sua internet.", "auth/popup-closed-by-user": "Janela de login fechada antes de concluir.",
    "auth/cancelled-popup-request": "Login cancelado.", "auth/operation-not-allowed": "Este método de login ainda não foi ativado no Console do Firebase (Authentication → Método de login).",
    "auth/unauthorized-domain": "Este domínio não está autorizado no Firebase. Adicione-o em Authentication → Configurações → Domínios autorizados.",
    "auth/invalid-api-key": "A chave de API do Firebase é inválida. Verifique a configuração (NEXT_PUBLIC_FIREBASE_API_KEY).",
    "auth/api-key-not-valid.-please-pass-a-valid-api-key.": "A chave de API do Firebase é inválida. Verifique a configuração.",
    "auth/configuration-not-found": "Firebase Authentication não está configurado neste projeto (clique em 'Começar' em Authentication no Console).",
    "auth/missing-password": "Informe a senha.", "auth/missing-email": "Informe o e-mail.", "auth/user-disabled": "Esta conta foi desativada.",
    "auth/internal-error": "Erro interno do Firebase. Verifique a configuração do projeto.",
  };
  return map[code] || (e instanceof Error ? e.message : "Erro desconhecido de autenticação.");
}

export async function signUp(email: string, password: string, name: string) {
  const cred = await createUserWithEmailAndPassword(fbAuth(), email.trim(), password);
  if (name.trim()) await updateProfile(cred.user, { displayName: name.trim().slice(0, 20) });
  await cred.user.getIdToken(true);
  return cred.user;
}
export async function signIn(email: string, password: string) { return (await signInWithEmailAndPassword(fbAuth(), email.trim(), password)).user; }
export async function signInGoogle() {
  const provider = new GoogleAuthProvider(); provider.setCustomParameters({ prompt: "select_account" });
  try { return (await signInWithPopup(fbAuth(), provider)).user; }
  catch (e) {
    const code = (e as { code?: string }).code;
    if (code === "auth/popup-blocked" || code === "auth/operation-not-supported-in-this-environment") { await signInWithRedirect(fbAuth(), provider); return null; }
    throw e;
  }
}
export const resetPassword = (email: string) => sendPasswordResetEmail(fbAuth(), email.trim());
export const logout = () => signOut(fbAuth());
export function watchAuth(cb: (u: User | null) => void) {
  void getRedirectResult(fbAuth()).catch(() => undefined);
  return onAuthStateChanged(fbAuth(), cb);
}
export async function getToken(force = false): Promise<string | null> {
  const u = fbAuth().currentUser;
  return u ? u.getIdToken(force) : null;
}
export const currentUid = () => fbAuth().currentUser?.uid ?? null;
