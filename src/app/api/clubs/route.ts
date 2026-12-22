import { route } from "@/lib/server/http";
import { clubDetail, listClubs } from "@/lib/server/clubs";

export const dynamic = "force-dynamic";

export const GET = route(async ({ req, user }) => {
  const sp = new URL(req.url).searchParams;
  const id = Number(sp.get("id"));
  if (id) return clubDetail(id, user.uid);
  return { clubs: await listClubs(sp.get("q") || "") };
});
