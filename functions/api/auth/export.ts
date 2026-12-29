/** GET /api/auth/export — export RGPD des données de l'utilisateur connecté. */
import {
  getSessionUser,
  getSessionTokenFromRequest,
} from "../../../edge/auth.ts";
import { personalData } from "../../../edge/personal-data.ts";
import type { EdgeEnv, PagesContext } from "../../../edge/types.ts";

async function handle(request: Request, env: EdgeEnv, now = Date.now()): Promise<Response> {
  if (request.method !== "GET") return new Response(null, { status: 405 });
  if (!env.DB) return new Response("storage not configured", { status: 503 });

  const token = getSessionTokenFromRequest(request);
  if (!token) return new Response("unauthenticated", { status: 401 });

  const user = await getSessionUser(env.DB, token, now);
  if (!user) return new Response("unauthenticated", { status: 401 });

  const data = await personalData(env.DB, user, now);

  return new Response(JSON.stringify(data, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": 'attachment; filename="cutova-data.json"',
      "Cache-Control": "no-store",
    },
  });
}

export const onRequest = (ctx: PagesContext): Promise<Response> => handle(ctx.request, ctx.env);
