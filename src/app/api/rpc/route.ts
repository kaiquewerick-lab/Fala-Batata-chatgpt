import { ApiError, route } from "@/lib/server/http";
import { buildState, ensurePlayer } from "@/lib/server/core";
import { ACTIONS } from "@/lib/server/actions";

export const dynamic = "force-dynamic";

export const POST = route(async ({ req, user }) => {
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { throw new ApiError(400, "Corpo inválido."); }
  const fn = ACTIONS[String(body.action)];
  if (!fn) throw new ApiError(404, "Ação desconhecida.");
  await ensurePlayer(user);
  const result = await fn({ user, a: body });
  return { ...result, state: await buildState(user.uid) };
});
