/** GET /api/auth/me — retourne l'utilisateur de la session courante.
 *  PATCH /api/auth/me — met à jour le nom de l'utilisateur. */
import { getSessionUser, getSessionTokenFromRequest, isSameOriginRequest } from "../../../edge/auth.ts";
import type { EdgeEnv, PagesContext } from "../../../edge/types.ts";

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

async function handle(request: Request, env: EdgeEnv, now = Date.now()): Promise<Response> {
  if (request.method !== "GET" && request.method !== "PATCH")
    return json({ error: "method_not_allowed" }, 405);
  if (request.method === "PATCH" && !isSameOriginRequest(request, env.SITE_URL ?? "https://cutova.app"))
    return json({ error: "forbidden" }, 403);
  if (!env.DB) return json({ error: "storage_not_configured" }, 503);

  const token = getSessionTokenFromRequest(request);
  if (!token) return json({ error: "unauthenticated" }, 401);

  const user = await getSessionUser(env.DB, token, now);
  if (!user) return json({ error: "unauthenticated" }, 401);

  if (request.method === "PATCH") {
    let body: unknown;
    try { body = await request.json(); } catch { return json({ error: "invalid_json" }, 400); }
    const name = typeof (body as Record<string, unknown>).name === "string"
      ? ((body as Record<string, unknown>).name as string).trim().slice(0, 100)
      : user.name;
    await env.DB.prepare("UPDATE users SET name = ?, updated_at = ? WHERE id = ?")
      .bind(name, now, user.id)
      .run();
    return json({ id: user.id, email: user.email, name, created_at: user.created_at });
  }

  return json({ id: user.id, email: user.email, name: user.name, created_at: user.created_at });
}

export const onRequest = (ctx: PagesContext): Promise<Response> => handle(ctx.request, ctx.env);
