import { route } from "@/lib/server/http";
import { buildState, ensurePlayer } from "@/lib/server/core";

export const dynamic = "force-dynamic";

// Perfil + economia autoritativos (cria a conta de jogo no primeiro acesso).
export const GET = route(async ({ user }) => {
  await ensurePlayer(user);
  return buildState(user.uid);
});
