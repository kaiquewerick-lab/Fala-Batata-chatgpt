import { createRemoteJWKSet, errors, jwtVerify } from "jose";

export class ApiError extends Error {
  constructor(public status: number, message: string, public code = "error") {
    super(message);
  }
}

const PROJECT_ID = process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "beatballofc";
// Chaves públicas do Firebase Auth — a verificação do ID token NÃO exige credenciais administrativas.
const JWKS = createRemoteJWKSet(new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"));

export interface AuthUser { uid: string; name: string; email: string; picture: string }

export async function authenticate(req: Request): Promise<AuthUser> {
  const m = /^Bearer (.+)$/.exec(req.headers.get("authorization") || "");
  if (!m) throw new ApiError(401, "Faça login para continuar.", "unauthenticated");
  try {
    const { payload } = await jwtVerify(m[1], JWKS, { issuer: `https://securetoken.google.com/${PROJECT_ID}`, audience: PROJECT_ID });
    if (!payload.sub || payload.sub.length > 128) throw new ApiError(401, "Token inválido.", "bad_token");
    return {
      uid: payload.sub,
      name: String(payload.name || "").slice(0, 40),
      email: String(payload.email || ""),
      picture: String(payload.picture || ""),
    };
  } catch (e) {
    if (e instanceof ApiError) throw e;
    if (e instanceof errors.JWTExpired) throw new ApiError(401, "Sessão expirada. Entre novamente.", "expired");
    if (e instanceof errors.JOSEError && !(e instanceof errors.JWKSTimeout)) throw new ApiError(401, "Token do Firebase inválido para este projeto.", "bad_token");
    throw new ApiError(503, "Não foi possível validar a sessão agora (chaves do Firebase indisponíveis).", "auth_unavailable");
  }
}

const hits = new Map<string, number[]>();
function rateLimit(uid: string, limit = 90, windowMs = 60000) {
  const now = Date.now();
  const arr = (hits.get(uid) || []).filter((t) => now - t < windowMs);
  if (arr.length >= limit) throw new ApiError(429, "Muitas requisições. Aguarde um instante.", "rate_limited");
  arr.push(now);
  hits.set(uid, arr);
  if (hits.size > 5000) hits.clear();
}

export function route(fn: (ctx: { req: Request; user: AuthUser }) => Promise<unknown>) {
  return async (req: Request) => {
    try {
      const user = await authenticate(req);
      rateLimit(user.uid);
      return Response.json(await fn({ req, user }), { headers: { "Cache-Control": "no-store" } });
    } catch (e) {
      if (e instanceof ApiError) return Response.json({ error: e.message, code: e.code }, { status: e.status });
      console.error("[api]", e);
      return Response.json({ error: "Erro interno do servidor.", code: "internal" }, { status: 500 });
    }
  };
}
