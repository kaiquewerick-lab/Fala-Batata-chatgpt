"use client";
import { useEffect, useRef, useState } from "react";
import { DEFAULT_LOADOUT, type Item, type Loadout, sanitizeLoadoutShape } from "@/game/catalog";
import { botLook, resolveLook } from "@/engine/look";
import { createWorld, H, W } from "@/engine/physics";
import { Renderer } from "@/engine/render";
import { audio } from "@/engine/audio";
import { useStore } from "@/lib/store";
import { Btn } from "./kit";
import { Icon } from "./Icons";

export function previewLoadout(base: Loadout | null | undefined, item: Item): Loadout {
  const l = sanitizeLoadoutShape(base ?? DEFAULT_LOADOUT);
  switch (item.cat) {
    case "disc": l.disc = item.id; break;
    case "goalfx": l.goalfx = item.id; break;
    case "trail": l.trail = item.id; break;
    case "accessory": l.accessory = item.id; break;
    case "celebration": l.celebration = item.id; break;
    case "emote": l.emotes = [item.id, "", "", ""]; break;
  }
  return l;
}

/** Arena de teste: executa o item (efeito de gol, trilha, animação, emote, acessório) no motor real do jogo. */
export function Stage({ item, loadout, height = 280 }: { item: Item; loadout: Loadout | null | undefined; height?: number }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const [run, setRun] = useState(0);
  const quality = useStore((s) => s.settings.quality);
  useEffect(() => {
    const canvas = cv.current!;
    const r = new Renderer(canvas);
    r.setOpts({ arena: item.cat === "goalfx" ? "neon" : "neon", quality: quality === "low" ? "low" : "medium", camMode: "full", names: false, shake: true, tilt: 0.78 });
    const look = resolveLook(previewLoadout(loadout, item));
    const w = createWorld({ duration: 90, goalLimit: 0, knockout: false, startScore: [0, 0], assist: 0 }, [
      { uid: "me", name: "Você", team: 0, role: "field", human: true, look }, { uid: "rival", name: "Rival", team: 1, role: "field", human: false, look: botLook(1, 3) },
    ]);
    w.phase = "play"; w.phaseT = 0; r.localId = 0;
    const me = w.players[0], rival = w.players[1];
    const focus = item.cat === "goalfx" ? { x: W - 330, y: H / 2, z: 1.55 } : item.cat === "trail" ? { x: W / 2, y: H / 2, z: 1.15 } : { x: W / 2, y: H / 2, z: 2.5 };
    r.setOpts({ focus });
    me.x = W / 2; me.y = H / 2; rival.x = W / 2 + 420; rival.y = H / 2 - 200; rival.vx = rival.vy = 0; rival.ang = Math.PI;
    let t = 0, raf = 0, last = performance.now(), triggered = -1;
    const ro = new ResizeObserver(() => r.resize()); ro.observe(canvas); r.resize();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
      const b = w.ball;
      if (item.cat === "goalfx") {
        const cyc = 5.2, local = t % cyc, n = Math.floor(t / cyc);
        me.x = W - 330; me.y = H / 2 + 20; me.ang = 0; me.vx = me.vy = 0; rival.x = W - 520; rival.y = H / 2 - 160;
        if (local < 0.65) { const k = local / 0.65; b.x = W - 560 + (W + 40 - (W - 560)) * k; b.y = H / 2 + 20 - 20 * k; b.vx = 900; b.vy = 0; b.rot += dt * 20; }
        else { b.x = W + 36 + Math.min(20, (local - 0.65) * 30); b.y = H / 2; b.vx = 0; b.vy = 0; }
        if (n !== triggered && local >= 0.62) { triggered = n; if (look.fx) { r.playGoal(look.fx, 0, "Você"); audio.sfx("goal"); } me.celeT = 3.2; w.score[0] = n % 5; }
      } else if (item.cat === "trail") {
        const px = W / 2 + Math.cos(t * 0.9) * 420, py = H / 2 + Math.sin(t * 1.8) * 190;
        me.vx = (px - me.x) / Math.max(dt, 0.001); me.vy = (py - me.y) / Math.max(dt, 0.001); me.x = px; me.y = py; me.ang = Math.atan2(me.vy, me.vx); me.spin += dt * 6;
        rival.x = W + 900; b.x = me.x + Math.cos(me.ang) * 60; b.y = me.y + Math.sin(me.ang) * 60;
      } else {
        rival.x = W + 900; b.x = W / 2 + 90; b.y = H / 2 + 30;
        me.x = W / 2 - 40; me.y = H / 2; me.vx = me.vy = 0;
        if (item.cat === "celebration") { me.ang = 0; if (t % 4 < dt) me.celeT = 3.2; }
        else if (item.cat === "emote") { me.ang = 0; if (t % 3.2 < dt) { me.emoteT = 2; me.emoteSlot = 0; audio.sfx("emote"); } }
        else { me.ang = t * 0.7; me.spin += dt * 2; }
      }
      w.t = t;
      r.render(w, dt);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, [item, loadout, run, quality]);
  return (
    <div className="relative w-full overflow-hidden rounded-2xl border border-[var(--line)]" style={{ height }}>
      <canvas ref={cv} style={{ width: "100%", height: "100%", display: "block" }} />
      <div className="absolute left-2 top-2 chip bg-black/50"><Icon n="eye" size={14} /> Arena de teste</div>
      <div className="absolute bottom-2 right-2"><Btn size="sm" variant="primary" onClick={() => setRun((x) => x + 1)}><Icon n="refresh" size={14} /> Repetir</Btn></div>
    </div>
  );
}
