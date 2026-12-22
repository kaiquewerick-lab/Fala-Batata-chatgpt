// @ts-nocheck
const { createCanvas } = require("@napi-rs/canvas");
const fs = require("fs");
(globalThis as any).window = { devicePixelRatio: 1 };
(globalThis as any).document = { createElement: () => createCanvas(1, 1) };
import { Renderer } from "@/engine/render";
import { createWorld, stepWorld, W, H, emit } from "@/engine/physics";
import { botThink } from "@/engine/bots";
import { botLook, resolveLook } from "@/engine/look";
import { ITEMS, ITEM_BY_ID } from "@/game/catalog";
import { drawGoalFx } from "@/engine/fx";
import { drawTrail, drawAcc, drawDiscFace, drawDiscFx } from "@/engine/discArt";
import { ARENAS } from "@/engine/arenas";

function mkCanvas(w: number, h: number) { const c = createCanvas(w, h); c.getBoundingClientRect = () => ({ width: w, height: h }); return c; }
let errors = 0;
const guard = (name: string, fn: () => void) => { try { fn(); } catch (e: any) { errors++; console.log("FAIL", name, e.message, (e.stack || "").split("\n")[1]); } };

// 1. todos os discos, efeitos, trilhas, acessórios no canvas
const c0 = mkCanvas(300, 300), g = c0.getContext("2d");
for (const it of ITEMS) {
  if (it.disc) guard("disc " + it.id, () => { drawDiscFace(g, it.disc, 100, 1.3, 0.5); drawDiscFx(g, it.disc.fx, it.disc, 100, 1.1); });
  if (it.fx) guard("fx " + it.id, () => { for (const p of [0.02, 0.1, 0.3, 0.5, 0.8, 0.99]) drawGoalFx(g, it.fx.kind, it.fx.pal, p, 150, 200, 0.7, -1, 300, 300); });
  if (it.trail) guard("trail " + it.id, () => { const pts = Array.from({ length: 28 }, (_, i) => ({ x: 10 + i * 8, y: 150 + Math.sin(i * 0.3) * 40 })); drawTrail(g, it.trail.kind, it.trail.pal, pts, 20, 1.7); });
  if (it.acc) guard("acc " + it.id, () => { g.save(); g.translate(150, 150); g.scale(1, 0.78); g.rotate(0.4); drawAcc(g, it.acc.kind, it.acc.color, 60, 0.78, 1.2); g.restore(); });
}
console.log("asset draw errors:", errors);

// 2. renderer completo em todas as arenas e qualidades
for (const q of ["low", "medium", "high"]) for (const a of ARENAS) {
  const cv = mkCanvas(1280, 720); const r = new Renderer(cv);
  r.setOpts({ quality: q, arena: a.id, camMode: "follow", names: true });
  const pool = ITEMS.filter((i) => i.cat === "disc");
  const roster = [];
  for (let t = 0; t < 2; t++) for (let i = 0; i < 3; i++) {
    const d = pool[(t * 7 + i * 13 + a.id.length) % pool.length];
    const look = resolveLook({ disc: d.id, trail: ITEMS.filter((x) => x.cat === "trail")[(i + t * 3) % 28].id, accessory: ITEMS.filter((x) => x.cat === "accessory")[(i * 5 + t) % 25].id, celebration: ITEMS.filter((x) => x.cat === "celebration")[(i + t) % 12].id, emotes: ["emote:bom-jogo", "emote:joinha", "", ""] });
    roster.push({ uid: `p${t}${i}`, name: `Jogador ${t}${i}`, team: t, role: i === 0 ? "goalie" : "field", human: t === 0 && i === 1, look, diff: "normal" });
  }
  const w = createWorld({ duration: 60, goalLimit: 0, knockout: false, startScore: [0, 0], assist: 0.5 }, roster);
  r.localId = 1; r.resize();
  guard(`render ${a.id}/${q}`, () => {
    for (let f = 0; f < 600; f++) { for (const p of w.players) if (p.botCtl || p.id === 1) botThink(w, p, 1 / 60); stepWorld(w, 1 / 60); if (f === 200) { w.players[2].celeT = 3; w.players[2].emoteT = 2; w.players[2].emoteSlot = 0; emit(w, "emote", 2, 0); } r.render(w, 1 / 60); }
  });
  if (q === "high" && (a.id === "neon" || a.id === "cyber")) fs.writeFileSync(`/app/.sim/shot_${a.id}.png`, cv.toBuffer("image/png"));
}
// 3. gol com efeito
const cv = mkCanvas(1280, 720), r = new Renderer(cv); r.setOpts({ arena: "solar", camMode: "full", quality: "high" });
const w = createWorld({ duration: 60, goalLimit: 0, knockout: false, startScore: [0, 0], assist: 0 }, [
  { uid: "a", name: "Você", team: 0, role: "field", human: true, look: resolveLook({ disc: "disc:fenix-dourada", goalfx: "goalfx:buraco-negro", accessory: "accessory:coroa-real", trail: "trail:cometa-flamejante" }) },
  { uid: "b", name: "Rival", team: 1, role: "field", human: false, look: botLook(1, 2) }]);
w.phase = "play"; r.localId = 0; r.resize();
w.players[0].x = W - 300; w.players[0].y = H / 2; w.ball.x = W + 40; w.ball.y = H / 2;
for (let f = 0; f < 90; f++) { r.render(w, 1 / 60); if (f === 10) { emit(w, "goal", 0, 0); } }
fs.writeFileSync("/app/.sim/shot_goal.png", cv.toBuffer("image/png"));
console.log("done, total errors:", errors);
