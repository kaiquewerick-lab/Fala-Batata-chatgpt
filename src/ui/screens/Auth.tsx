"use client";
import { useState } from "react";
import { audio } from "@/engine/audio";
import { authErrorMessage, resetPassword, signIn, signInGoogle, signUp } from "@/online/auth";
import { configWarnings } from "@/online/firebase";
import { useStore } from "@/lib/store";
import { Btn, Notice, Tabs } from "../kit";
import { Icon } from "../Icons";

export default function Auth() {
  const [mode, setMode] = useState("login"), [email, setEmail] = useState(""), [pw, setPw] = useState(""), [name, setName] = useState("");
  const [busy, setBusy] = useState(false), [err, setErr] = useState(""), [ok, setOk] = useState("");
  const { setGuest, go, toast } = useStore.getState();
  const warns = configWarnings();
  const run = async (fn: () => Promise<unknown>) => { setBusy(true); setErr(""); setOk(""); try { await fn(); } catch (e) { audio.sfx("error"); setErr(authErrorMessage(e)); } finally { setBusy(false); } };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === "reset") return run(async () => { await resetPassword(email); setOk("Enviamos um e-mail com o link para redefinir sua senha."); });
    if (mode === "signup") return run(async () => { if (name.trim().length < 3) throw new Error("Escolha um nome com ao menos 3 caracteres."); await signUp(email, pw, name); toast("Conta criada! Bem-vindo(a)!", "ok"); });
    return run(async () => { await signIn(email, pw); });
  };
  return (
    <div className="screen items-center justify-center">
      <div className="relative z-10 grid w-full max-w-4xl gap-4 md:grid-cols-[1fr_1.1fr]">
        <div className="hidden flex-col items-start justify-center gap-3 md:flex">
          <div className="title text-5xl glow-text">Beatball<br /><span className="text-fuchsia-300">Ultimate</span></div>
          <p className="max-w-sm text-[var(--dim)]">Futebol de discos competitivo. Entre para salvar moedas, itens, clubes e ranking na sua conta — ou jogue offline como convidado.</p>
          <ul className="space-y-1.5 text-sm">{["Progresso salvo na nuvem", "Partidas online e ranqueadas", "Loja, clubes e passe de temporada"].map((t) => <li key={t} className="flex items-center gap-2"><Icon n="check" size={16} className="text-emerald-400" />{t}</li>)}</ul>
        </div>
        <form onSubmit={submit} className="panel flex flex-col gap-3 p-5">
          <Tabs value={mode} onChange={(m) => { setMode(m); setErr(""); setOk(""); }} tabs={[{ id: "login", label: "Entrar", icon: "key" }, { id: "signup", label: "Criar conta", icon: "plus" }, { id: "reset", label: "Esqueci a senha", icon: "mail" }]} />
          {mode === "signup" && <input className="input" placeholder="Nome de jogador" maxLength={20} value={name} onChange={(e) => setName(e.target.value)} autoComplete="nickname" />}
          <input className="input" type="email" placeholder="E-mail" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
          {mode !== "reset" && <input className="input" type="password" placeholder="Senha (mín. 6 caracteres)" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete={mode === "signup" ? "new-password" : "current-password"} required minLength={6} />}
          {err && <Notice kind="err">{err}</Notice>}
          {ok && <Notice>{ok}</Notice>}
          <Btn type="submit" variant="primary" size="lg" disabled={busy}>{busy && <Icon n="refresh" className="spin" size={18} />}{mode === "login" ? "Entrar" : mode === "signup" ? "Criar conta" : "Enviar link de recuperação"}</Btn>
          {mode !== "reset" && (
            <>
              <div className="flex items-center gap-3 text-xs text-[var(--dim)]"><div className="h-px flex-1 bg-[var(--line)]" />ou<div className="h-px flex-1 bg-[var(--line)]" /></div>
              <Btn type="button" variant="ghost" size="lg" disabled={busy} onClick={() => run(async () => { await signInGoogle(); })}><Icon n="google" size={22} /> Entrar com Google</Btn>
            </>
          )}
          <Btn type="button" variant="ghost" onClick={() => { localStorage.setItem("bb_guest", "1"); setGuest(true); go("menu"); }}><Icon n="bot" size={18} /> Jogar como convidado (offline)</Btn>
          {warns.length > 0 && <details className="text-xs text-amber-200"><summary className="cursor-pointer font-bold">⚠ Diagnóstico da configuração Firebase ({warns.length})</summary><ul className="mt-1 list-disc space-y-1 pl-5">{warns.map((w) => <li key={w}>{w}</li>)}</ul></details>}
        </form>
      </div>
    </div>
  );
}
