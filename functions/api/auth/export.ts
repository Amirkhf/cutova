/** GET /api/auth/export — export RGPD des données de l'utilisateur connecté. */
import {
  getSessionUser,
  getSessionTokenFromRequest,
  getUserSessions,
} from "../../../edge/auth.ts";
import type { EdgeEnv, PagesContext } from "../../../edge/types.ts";

async function handle(request: Request, env: EdgeEnv, now = Date.now()): Promise<Response> {
  if (request.method !== "GET") return new Response(null, { status: 405 });
  if (!env.DB) return new Response("storage not configured", { status: 503 });

  const token = getSessionTokenFromRequest(request);
  if (!token) return new Response("unauthenticated", { status: 401 });

  const user = await getSessionUser(env.DB, token, now);
  if (!user) return new Response("unauthenticated", { status: 401 });

  const sessions = await getUserSessions(env.DB, user.id, now);

  const data = {
    exported_at: new Date(now).toISOString(),
    user: { id: user.id, email: user.email, name: user.name, created_at: user.created_at },
    active_sessions: sessions.map((s) => ({
      id: s.id,
      created_at: new Date(s.created_at).toISOString(),
      last_seen_at: new Date(s.last_seen_at).toISOString(),
      ip: s.ip,
      user_agent: s.user_agent,
    })),
  };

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
