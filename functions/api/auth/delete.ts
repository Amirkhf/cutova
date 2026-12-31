/** POST /api/auth/delete — suppression définitive de compte RGPD (hard delete). */
import {
  getSessionUser,
  getSessionTokenFromRequest,
  clearCookieHeader,
  isSameOriginRequest,
} from "../../../edge/auth.ts";
import { cancelPlan } from "../../../edge/billing.ts";
import { all } from "../../../edge/http.ts";
import { personalData } from "../../../edge/personal-data.ts";
import { removeProject } from "../../../edge/projects.ts";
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

  // L'abonnement d'abord : si Stripe ne répond pas, on n'efface rien et la personne peut réessayer.
  try { await cancelPlan(env.DB, env, user.id); } catch { return new Response("payment_unavailable", { status: 502 }); }
  const exportData = await personalData(env.DB, user, now);
  for (const p of await all<{ id: string }>(env.DB, "SELECT id FROM projects WHERE owner_id = ?", user.id)) await removeProject(env.DB, env, p.id);
  const photo = (await all<{ photo: string }>(env.DB, "SELECT photo FROM users WHERE id = ?", user.id))[0]?.photo;
  if (photo) await env.FILES?.delete(photo);
  for (const table of ["linked_accounts", "email_changes", "project_members", "comments", "ai_usage", "subscriptions", "passes", "gifts"]) await env.DB.prepare(`DELETE FROM ${table} WHERE user_id = ?`).bind(user.id).run();

  // Supprime sessions + tokens magiques d'abord (FK ON DELETE CASCADE couvrirait les sessions,
  // mais on le fait explicitement pour la clarté)
  await env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(user.id).run();
  await env.DB.prepare("DELETE FROM magic_tokens WHERE email = ?").bind(user.email).run();
  await env.DB.prepare("DELETE FROM login_failures WHERE email = ?").bind(user.email).run();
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
