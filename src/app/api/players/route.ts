import { inArray, eq } from "drizzle-orm";
import { db } from "@/db";
import * as S from "@/db/schema";
import { ApiError, route } from "@/lib/server/http";
import { publicPlayer } from "@/lib/server/core";

export const dynamic = "force-dynamic";

// Perfis públicos + loadout equipado (fonte confiável para exibir cosméticos de outros jogadores).
export const GET = route(async ({ req }) => {
  const sp = new URL(req.url).searchParams;
  const tag = (sp.get("tag") || "").trim().toUpperCase();
  if (tag) {
    const [p] = await db.select().from(S.players).where(eq(S.players.tag, tag));
    if (!p) throw new ApiError(404, "Jogador não encontrado.");
    return { players: [publicPlayer(p)] };
  }
  const uids = (sp.get("uids") || "").split(",").filter(Boolean).slice(0, 24);
  if (!uids.length) return { players: [] };
  const rows = await db.select().from(S.players).where(inArray(S.players.uid, uids));
  return { players: rows.map(publicPlayer) };
});
