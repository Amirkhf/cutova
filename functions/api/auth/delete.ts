/** POST /api/auth/delete — suppression définitive de compte RGPD (hard delete). */
import {
  getSessionUser,
  getSessionTokenFromRequest,
  getUserSessions,
  clearCookieHeader,
  isSameOriginRequest,
} from "../../../edge/auth.ts";
import type { EdgeEnv, PagesContext } from "../../../edge/types.ts";

async function handle(request: Request, env: EdgeEnv, now = Date.now()): Promise<Response> {
  if (request.method !== "POST") return new Response(null, { status: 405 });
  if (!isSameOriginRequest(request, env.SITE_URL ?? "https://cutova.app"))
    return new Response(null, { status: 403 });
  if (!env.DB) return new Response("storage not configured", { status: 503 });

  const token = getSessionTokenFromRequest(request);
  if (!token) return new Response("unauthenticated", { status: 401 });

  const user = await getSessionUser(env.DB, token, now);
  if (!user) return new Response("unauthenticated", { status: 401 });

  // Export des données avant suppression (retourné dans la réponse)
  const sessions = await getUserSessions(env.DB, user.id, now);
  const exportData = {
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

  // Supprime sessions + tokens magiques d'abord (FK ON DELETE CASCADE couvrirait les sessions,
  // mais on le fait explicitement pour la clarté)
  await env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(user.id).run();
  await env.DB.prepare("DELETE FROM magic_tokens WHERE email = ?").bind(user.email).run();
  // Suppression définitive : aucune donnée personnelle (e-mail, nom, identifiant) ne survit
  await env.DB.prepare("DELETE FROM users WHERE id = ?").bind(user.id).run();

  return new Response(JSON.stringify(exportData, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": 'attachment; filename="cutova-data-deleted.json"',
      "Set-Cookie": clearCookieHeader(),
      "Cache-Control": "no-store",
    },
  });
}

export const onRequest = (ctx: PagesContext): Promise<Response> => handle(ctx.request, ctx.env);
