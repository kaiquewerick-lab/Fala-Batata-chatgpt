"use client";
import { useEffect, useRef, useState } from "react";
import { useStore } from "@/lib/store";
import { Icon } from "../Icons";

const TIPS = [
  "Segure o botão de chute para carregar a força — solte para disparar. Toques rápidos funcionam como passe curto.",
  "O impulso (Shift) empurra adversários e é perfeito para roubar a bola — mas tem recarga!",
  "Goleiros podem usar o impulso como mergulho para defender chutes no ângulo.",
  "Use o botão de passe para enviar a bola ao companheiro mais bem posicionado na direção em que você olha.",
  "Complete missões diárias para ganhar moedas, XP e avançar no Passe de Temporada.",
  "Visualize qualquer item da loja antes de comprar: discos em 3D e efeitos de gol na arena de teste.",
  "No modo ranqueado, o resultado só vale quando os dois lados confirmam o placar no servidor.",
  "Seu progresso offline é guardado no aparelho e sincronizado sem duplicar recompensas.",
  "Clubes ganham pontos com as vitórias dos membros — fundem um clube e subam no ranking!",
  "Personalize as cores do seu disco no inventário e deixe sua marca em campo.",
];
const NEWS = [
  { v: "1.0", t: "Lançamento", d: "7 arenas, 64 discos, 55+ efeitos de gol e modos online/offline." },
  { v: "NOVO", t: "Passe de Temporada", d: "30 níveis de recompensas gratuitas e premium." },
  { v: "NOVO", t: "Clubes", d: "Funde seu clube, convide amigos e dispute o ranking." },
];

export default function Loading({ onDone }: { onDone: () => void }) {
  const ready = useStore((s) => s.authReady), status = useStore((s) => s.serverStatus), user = useStore((s) => s.user);
  const [p, setP] = useState(0), [tip, setTip] = useState(0);
  const t0 = useRef<number | null>(null), fired = useRef(false), gate = useRef(0.35);
  const stepDone = [true, ready, !user || (status !== "loading" && status !== "idle"), p >= 0.9];
  useEffect(() => { gate.current = 0.35 + (ready ? 0.3 : 0) + (!user || (status !== "loading" && status !== "idle") ? 0.35 : 0); }, [ready, status, user]);
  useEffect(() => { setTip(Math.floor(Math.random() * TIPS.length)); }, []);
  useEffect(() => {
    let raf = 0; if (t0.current === null) t0.current = performance.now();
    const loop = (now: number) => {
      const time = Math.min(1, (now - t0.current!) / 2600), target = Math.min(time, gate.current);
      setP((x) => x + (target - x) * 0.12);
      if (!fired.current && time >= 1 && gate.current >= 0.999) { fired.current = true; setP(1); setTimeout(onDone, 350); }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop); return () => cancelAnimationFrame(raf);
  }, [onDone]);
  useEffect(() => { const t = setInterval(() => setTip((x) => (x + 1) % TIPS.length), 3800); return () => clearInterval(t); }, []);
  const labels = ["Motor de física e arenas", "Autenticação Firebase", "Perfil e economia do servidor", "Preparando a partida"];
  return (
    <div className="screen items-center justify-center" style={{ background: "radial-gradient(900px 500px at 50% 30%, rgba(99,102,241,.35), transparent), #050816" }}>
      <div className="absolute inset-0 opacity-50" style={{ backgroundImage: "url(/images/loading.jpg)", backgroundSize: "cover", backgroundPosition: "center" }} />
      <div className="absolute inset-0 bg-gradient-to-b from-[#050816]/70 via-transparent to-[#050816]/95" />
      <div className="relative z-10 flex w-full max-w-5xl flex-1 flex-col items-center justify-center gap-4 lg:flex-row lg:items-center lg:gap-10">
        <div className="flex flex-col items-center gap-3 text-center">
          <svg viewBox="0 0 120 120" width="clamp(90px,20vh,150px)" height="clamp(90px,20vh,150px)" className="float" style={{ width: "clamp(90px,20vh,150px)", height: "clamp(90px,20vh,150px)" }}>
            <defs><linearGradient id="ld" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#22d3ee" /><stop offset="1" stopColor="#e879f9" /></linearGradient></defs>
            <g style={{ transformOrigin: "60px 60px", animation: "spin 3s linear infinite" }}>
              <circle cx="60" cy="60" r="52" fill="#0b1030" stroke="url(#ld)" strokeWidth="6" />
              <circle cx="60" cy="60" r="36" fill="none" stroke="url(#ld)" strokeWidth="3" strokeDasharray="10 8" />
              <path d="M60 22l8 24 26 .5-21 15 8 25-21-15-21 15 8-25-21-15 26-.5z" fill="url(#ld)" opacity=".9" />
            </g>
            <circle cx="60" cy="60" r="9" fill="#fff" />
          </svg>
          <div className="title text-4xl sm:text-6xl glow-text">Beatball</div>
          <div className="-mt-2 text-lg font-black uppercase tracking-[0.5em] text-fuchsia-300 sm:text-2xl">Ultimate</div>
        </div>
        <div className="panel w-full max-w-md p-4">
          <div className="mb-3 space-y-1.5">
            {labels.map((l, i) => (
              <div key={l} className="flex items-center gap-2 text-sm"><span className={`grid h-5 w-5 place-items-center rounded-full ${stepDone[i] ? "bg-emerald-500" : "bg-white/10"}`}>{stepDone[i] ? <Icon n="check" size={12} stroke={3.5} /> : <Icon n="refresh" size={12} className="spin" />}</span><span className={stepDone[i] ? "text-white" : "text-[var(--dim)]"}>{l}</span></div>
            ))}
          </div>
          <div className="bar"><i style={{ width: `${p * 100}%` }} /></div>
          <div className="mt-3 min-h-[3.2rem] rounded-xl bg-black/30 p-3 text-sm leading-snug"><span className="font-black text-amber-300">DICA • </span>{TIPS[tip]}</div>
          <div className="mt-3 grid gap-1.5">{NEWS.map((n) => <div key={n.t} className="flex items-start gap-2 text-xs"><span className="chip bg-fuchsia-500/20 text-fuchsia-200">{n.v}</span><span><b>{n.t}</b> — <span className="text-[var(--dim)]">{n.d}</span></span></div>)}</div>
        </div>
      </div>
    </div>
  );
}
