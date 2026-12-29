/** POST /api/auth/logout — invalide la session courante. */
import {
  deleteSession,
  getSessionTokenFromRequest,
  clearCookieHeader,
  isSameOriginRequest,
} from "../../../edge/auth.ts";
import type { EdgeEnv, PagesContext } from "../../../edge/types.ts";

async function handle(request: Request, env: EdgeEnv): Promise<Response> {
  if (request.method !== "POST") return new Response(null, { status: 405 });
  if (!isSameOriginRequest(request, env.SITE_URL ?? "https://cutova.app"))
    return new Response(null, { status: 403 });

  const token = getSessionTokenFromRequest(request);
  if (token && env.DB) {
    await deleteSession(env.DB, token).catch(() => {});
  }

  return new Response(null, {
    status: 204,
    headers: {
      "Set-Cookie": clearCookieHeader(),
      "Cache-Control": "no-store",
    },
  });
}

export const onRequest = (ctx: PagesContext): Promise<Response> => handle(ctx.request, ctx.env);
