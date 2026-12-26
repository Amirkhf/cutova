/** DELETE /api/auth/session/:id — révoque une session spécifique. */
import { getSessionUser, getSessionTokenFromRequest, deleteSessionById, isSameOriginRequest } from "../../../../edge/auth.ts";
import type { EdgeEnv } from "../../../../edge/types.ts";

interface PagesContextWithParams {
  request: Request;
  env: EdgeEnv;
  params: Record<string, string>;
}

async function handle(request: Request, env: EdgeEnv, sessionId: string, now = Date.now()): Promise<Response> {
  if (request.method !== "DELETE") return new Response(null, { status: 405 });
  if (!isSameOriginRequest(request, env.SITE_URL ?? "https://cutova.app"))
    return new Response(null, { status: 403 });
  if (!env.DB) return new Response(null, { status: 503 });

  const token = getSessionTokenFromRequest(request);
  if (!token) return new Response(null, { status: 401 });

  const user = await getSessionUser(env.DB, token, now);
  if (!user) return new Response(null, { status: 401 });

  await deleteSessionById(env.DB, sessionId, user.id);
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}

export const onRequest = (ctx: PagesContextWithParams): Promise<Response> =>
  handle(ctx.request, ctx.env, ctx.params["id"] ?? "");
