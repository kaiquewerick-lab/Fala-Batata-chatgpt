"use client";
import { useCallback, useEffect, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import { get, ref as rref } from "firebase/database";
import { getDownloadURL, ref as sref } from "firebase/storage";
import { apiGet } from "@/lib/api";
import { useStore } from "@/lib/store";
import { configWarnings, fbRtdb, fbStorage, fbStore, firebaseConfig } from "@/online/firebase";
import { Icon } from "../Icons";
import { Btn, Header, Notice, Panel } from "../kit";

type R = { name: string; ok: boolean | null; msg: string };
const errMsg = (e: unknown) => { const c = (e as { code?: string }).code; return c ? `${c}: ${(e as Error).message}` : (e as Error).message; };

export default function Status() {
  const { user, rtdb } = useStore();
  const [res, setRes] = useState<R[]>([]), [busy, setBusy] = useState(false);
  const run = useCallback(async () => {
    setBusy(true); const out: R[] = [];
    const t = async (name: string, fn: () => Promise<string>) => { try { out.push({ name, ok: true, msg: await fn() }); } catch (e) { out.push({ name, ok: false, msg: errMsg(e) }); } setRes([...out]); };
    await t("Servidor do jogo (/api/health)", async () => { const r = await fetch("/api/health"); if (!r.ok) throw new Error(`HTTP ${r.status}`); return "Banco de dados autoritativo respondendo."; });
    if (!user) { out.push({ name: "Autenticação Firebase", ok: null, msg: "Nenhum usuário conectado — entre para testar o restante." }); setRes([...out]); setBusy(false); return; }
    await t("Firebase Auth + verificação do token no servidor", async () => { const s = await apiGet<{ player: { name: string } }>("/api/state"); return `Token validado no servidor para “${s.player.name}”.`; });
    await t("Realtime Database (leitura de presença)", async () => { await get(rref(fbRtdb(), `presence/${user.uid}`)); return rtdb ? "Conectado em tempo real." : "Leitura permitida (aguardando conexão em tempo real)."; });
    await t("Firestore (leitura do perfil público)", async () => { await getDoc(doc(fbStore(), "users", user.uid)); return "Leitura permitida pelas regras."; });
    await t("Storage (acesso ao bucket)", async () => { try { await getDownloadURL(sref(fbStorage(), `avatars/${user.uid}/avatar.jpg`)); return "Bucket acessível (avatar existente)."; } catch (e) { if ((e as { code?: string }).code === "storage/object-not-found") return "Bucket acessível (sem avatar enviado ainda)."; throw e; } });
    setBusy(false);
  }, [user, rtdb]);
  useEffect(() => { void run(); }, [run]);
  const warns = configWarnings();
  return (
    <div className="screen">
      <Header title="Diagnóstico Firebase" icon="wifi" right={<Btn size="sm" variant="primary" disabled={busy} onClick={run}><Icon n="refresh" size={14} className={busy ? "spin" : ""} /> Testar novamente</Btn>} />
      <div className="scroll-y min-h-0 flex-1 pb-3">
        <div className="mx-auto flex max-w-3xl flex-col gap-3">
          <Notice>Cada linha abaixo é um teste real contra os serviços. Nada é simulado: se algo falhar, o motivo aparece aqui.</Notice>
          {warns.map((w) => <Notice key={w} kind="warn">{w}</Notice>)}
          <Panel className="divide-y divide-white/5">{res.map((r) => (
            <div key={r.name} className="flex items-start gap-3 p-3"><span className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full ${r.ok === null ? "bg-amber-500" : r.ok ? "bg-emerald-500" : "bg-rose-500"}`}><Icon n={r.ok === null ? "info" : r.ok ? "check" : "x"} size={14} stroke={3} /></span><div><div className="font-black">{r.name}</div><div className="break-words text-sm text-[var(--dim)]">{r.msg}</div></div></div>
          ))}{busy && <div className="p-3 text-sm text-[var(--dim)]">Executando testes…</div>}</Panel>
          <Panel className="p-4 text-sm"><div className="title mb-1 text-lg">Configuração necessária no Console do Firebase</div>
            <ol className="list-decimal space-y-1.5 pl-5 text-[var(--dim)]">
              <li><b className="text-white">Authentication</b> → Método de login: ative <i>E-mail/senha</i> e <i>Google</i>. Em Configurações → Domínios autorizados, adicione o domínio onde o jogo roda.</li>
              <li><b className="text-white">Realtime Database</b>: crie o banco e publique <code>database.rules.json</code>. Região diferente de us-central1? Defina <code>NEXT_PUBLIC_FIREBASE_DATABASE_URL</code> (atual: <code>{firebaseConfig.databaseURL}</code>).</li>
              <li><b className="text-white">Firestore</b>: crie o banco e publique <code>firestore.rules</code>.</li>
              <li><b className="text-white">Storage</b>: ative e publique <code>storage.rules</code>.</li>
              <li>Comando: <code>firebase deploy --only firestore:rules,database,storage --project {firebaseConfig.projectId}</code></li>
              <li>O servidor valida o ID token com as chaves públicas do Google (projeto <code>{firebaseConfig.projectId}</code>) — nenhuma credencial administrativa é usada ou exposta.</li>
            </ol></Panel>
        </div>
      </div>
    </div>
  );
}
