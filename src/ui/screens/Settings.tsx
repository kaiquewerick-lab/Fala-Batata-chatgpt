"use client";
import { useEffect, useState } from "react";
import { audio } from "@/engine/audio";
import { DEFAULT_KEYS, keyLabel, type KeyMap } from "@/engine/input";
import { DEFAULT_SETTINGS } from "@/lib/settings";
import { useStore } from "@/lib/store";
import { useT } from "@/lib/i18n";
import { logout } from "@/online/auth";
import { stopSocial } from "@/lib/social";
import { Icon } from "../Icons";
import { Btn, Header, Panel, Tabs } from "../kit";

export function Slider({ label, value, min = 0, max = 1, step = 0.01, onChange, show }: { label: string; value: number; min?: number; max?: number; step?: number; onChange: (v: number) => void; show?: (v: number) => string }) {
  return <label className="block"><div className="mb-0.5 flex justify-between text-sm"><span className="font-bold">{label}</span><span className="text-[var(--dim)]">{show ? show(value) : `${Math.round(value * 100)}%`}</span></div><input type="range" className="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} /></label>;
}
export function Toggle({ label, desc, value, onChange }: { label: string; desc?: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button className="flex w-full items-center justify-between gap-3 rounded-xl bg-black/20 px-3 py-2.5 text-left" onClick={() => { audio.sfx("click"); onChange(!value); }}>
      <span><span className="block text-sm font-bold">{label}</span>{desc && <span className="block text-xs text-[var(--dim)]">{desc}</span>}</span>
      <span className={`relative h-6 w-11 shrink-0 rounded-full transition ${value ? "bg-cyan-500" : "bg-white/15"}`}><span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${value ? "left-[22px]" : "left-0.5"}`} /></span>
    </button>
  );
}

export default function Settings() {
  const t = useT();
  const { settings: s, setSettings: set, go, user, guest } = useStore();
  const [tab, setTab] = useState("audio"), [listen, setListen] = useState<keyof KeyMap | null>(null);
  useEffect(() => {
    if (!listen) return;
    const kd = (e: KeyboardEvent) => { e.preventDefault(); if (e.code !== "Escape") set({ keys: { ...s.keys, [listen]: e.code } }); setListen(null); };
    window.addEventListener("keydown", kd, true); return () => window.removeEventListener("keydown", kd, true);
  }, [listen, s.keys, set]);
  const keyRow = (k: keyof KeyMap, label: string) => <div key={k} className="flex items-center justify-between rounded-xl bg-black/20 px-3 py-2"><span className="text-sm font-bold">{label}</span><Btn size="sm" variant={listen === k ? "gold" : "ghost"} onClick={() => setListen(k)}>{listen === k ? "Pressione…" : keyLabel(s.keys[k])}</Btn></div>;
  return (
    <div className="screen">
      <Header title={t("Configurações")} icon="settings" />
      <Tabs value={tab} onChange={setTab} tabs={[{ id: "audio", label: t("Áudio"), icon: "volume" }, { id: "gfx", label: t("Gráficos"), icon: "eye" }, { id: "cam", label: t("Câmera"), icon: "camera" }, { id: "ctl", label: t("Controles"), icon: "hand" }, { id: "acc", label: t("Acessibilidade"), icon: "user" }, { id: "lang", label: t("Idioma"), icon: "globe" }, { id: "acct", label: "Conta", icon: "key" }]} />
      <div className="scroll-y mt-2 min-h-0 flex-1 pb-3">
        <Panel className="mx-auto flex max-w-2xl flex-col gap-3 p-4">
          {tab === "audio" && <><Slider label={t("Volume da música")} value={s.music} onChange={(v) => { set({ music: v }); }} /><Slider label={t("Volume dos efeitos")} value={s.sfx} onChange={(v) => set({ sfx: v })} /><Slider label={t("Volume da torcida")} value={s.crowd} onChange={(v) => set({ crowd: v })} /><div className="flex gap-2"><Btn size="sm" variant="ghost" onClick={() => audio.sfx("goal")}>Testar gol</Btn><Btn size="sm" variant="ghost" onClick={() => audio.sfx("kick")}>Testar chute</Btn><Btn size="sm" variant="ghost" onClick={() => audio.sfx("buy")}>Testar compra</Btn></div></>}
          {tab === "gfx" && <><div><div className="mb-1 text-sm font-bold">{t("Qualidade gráfica")}</div><div className="flex gap-2">{(["low", "medium", "high"] as const).map((q) => <Btn key={q} size="sm" variant={s.quality === q ? "primary" : "ghost"} onClick={() => set({ quality: q })}>{q === "low" ? "Baixa" : q === "medium" ? "Média" : "Alta"}</Btn>)}</div><p className="mt-1 text-xs text-[var(--dim)]">Baixa: sem luzes/partículas pesadas (melhor para celulares antigos). Alta: resolução total, flashes da torcida e brilhos.</p></div><Toggle label={t("Mostrar nomes")} value={s.showNames} onChange={(v) => set({ showNames: v })} /></>}
          {tab === "cam" && <><div><div className="mb-1 text-sm font-bold">Modo de câmera</div><div className="flex gap-2"><Btn size="sm" variant={s.camMode === "follow" ? "primary" : "ghost"} onClick={() => set({ camMode: "follow" })}>Seguir ação</Btn><Btn size="sm" variant={s.camMode === "full" ? "primary" : "ghost"} onClick={() => set({ camMode: "full" })}>Campo inteiro</Btn></div></div><Slider label="Zoom" min={0.7} max={1.5} value={s.camZoom} onChange={(v) => set({ camZoom: v })} show={(v) => `${v.toFixed(2)}×`} /><Slider label="Inclinação da câmera" min={0.5} max={1} value={s.camTilt} onChange={(v) => set({ camTilt: v })} show={(v) => (v > 0.95 ? "Vista de cima" : `${Math.round(v * 100)}%`)} /><Toggle label="Tremor de câmera" desc="Impactos e gols sacodem a tela." value={s.camShake} onChange={(v) => set({ camShake: v })} /></>}
          {tab === "ctl" && <><Slider label={t("Sensibilidade")} min={0.5} max={1.5} value={s.sens} onChange={(v) => set({ sens: v })} show={(v) => `${v.toFixed(2)}×`} /><Toggle label={t("Vibração")} desc="Feedback tátil em celulares compatíveis." value={s.vibration} onChange={(v) => set({ vibration: v })} /><Toggle label="Mira com o mouse" desc="Clique esquerdo chuta na direção do cursor; clique direito passa." value={s.mouseAim} onChange={(v) => set({ mouseAim: v })} /><Slider label="Assistência de mira" value={s.aimAssist} onChange={(v) => set({ aimAssist: v })} />
            <div className="text-sm font-black uppercase text-[var(--dim)]">Teclado (mover: WASD / setas)</div><div className="grid gap-1.5 sm:grid-cols-2">{keyRow("kick", "Chutar (segure p/ carregar)")}{keyRow("pass", "Passar")}{keyRow("dash", "Impulso")}{keyRow("emote", "Emote (1–4 também)")}</div>
            <div className="flex flex-wrap gap-2"><Btn variant="primary" onClick={() => go("controls")}><Icon n="hand" size={16} /> {t("Editar controles")} de toque</Btn><Btn variant="ghost" onClick={() => set({ keys: DEFAULT_KEYS })}>Restaurar teclas</Btn></div>
            <Slider label="Opacidade dos botões de toque" min={0.3} max={1} value={s.touchOpacity} onChange={(v) => set({ touchOpacity: v })} /></>}
          {tab === "acc" && <><Toggle label={t("Daltonismo")} desc="Times diferenciados por formas (●/■) e contorno tracejado." value={s.colorblind} onChange={(v) => set({ colorblind: v })} /><Toggle label={t("Alto contraste")} desc="Contornos reforçados nos discos e painéis mais escuros." value={s.highContrast} onChange={(v) => set({ highContrast: v })} /><Toggle label={t("Texto grande")} value={s.bigText} onChange={(v) => set({ bigText: v })} /><Toggle label={t("Reduzir movimento")} desc="Desativa tremores, partículas e animações intensas." value={s.reduceMotion} onChange={(v) => set({ reduceMotion: v })} /></>}
          {tab === "lang" && <div className="flex gap-2">{([["pt", "Português (BR)"], ["en", "English"], ["es", "Español"]] as const).map(([k, l]) => <Btn key={k} variant={s.lang === k ? "primary" : "ghost"} onClick={() => set({ lang: k })}>{l}</Btn>)}</div>}
          {tab === "acct" && <><div className="text-sm text-[var(--dim)]">{user ? `Conectado como ${user.name} (${user.email || "Google"})` : guest ? "Jogando como convidado." : "Sem conta conectada."}</div>
            <div className="flex flex-wrap gap-2">{user ? <Btn variant="danger" onClick={async () => { stopSocial(); await logout(); useStore.getState().setServer(null, "idle"); go("auth"); }}><Icon n="logout" size={16} /> {t("Sair")}</Btn> : <Btn variant="primary" onClick={() => go("auth")}>{t("Entrar")}</Btn>}<Btn variant="ghost" onClick={() => go("status")}><Icon n="wifi" size={16} /> Diagnóstico Firebase</Btn><Btn variant="ghost" onClick={() => set(DEFAULT_SETTINGS)}>Restaurar todas as configurações</Btn></div></>}
        </Panel>
      </div>
    </div>
  );
}
