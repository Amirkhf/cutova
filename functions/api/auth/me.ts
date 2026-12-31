/** GET /api/auth/me — retourne l'utilisateur de la session courante.
 *  PATCH /api/auth/me — met à jour le nom et les réglages (`prefs`, seuls les champs envoyés changent). */
import { getSessionUser, getSessionTokenFromRequest, isSameOriginRequest } from "../../../edge/auth.ts";
import { canPay, essai, essaiUntil, PLANS, plusUntil, refundable } from "../../../edge/billing.ts";
import { giftOf } from "../../../edge/packs.ts";
import { canProveEmail, LIMITS, usedBytes } from "../../../edge/projects.ts";
import { first, HttpError, readJson, text } from "../../../edge/http.ts";
import { checkPrefs } from "../../../edge/prefs.ts";
import type { D1Database, EdgeEnv, PagesContext, User } from "../../../edge/types.ts";

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

/** Ce que l'écran doit savoir du compte. La formule est relue en base à chaque fois. */
async function profile(db: D1Database, env: EdgeEnv, user: User, now: number, request: Request) {
  const paid = await plusUntil(db, user.id, now), until = Math.max(paid, essaiUntil(env, request, now)), plus = until > 0;
  const own = await first<{ has: number; prefs: string; photo: string }>(db, "SELECT password_hash IS NOT NULL AS has, prefs, photo FROM users WHERE id = ?", user.id);
  const google = await first<{ email: string }>(db, "SELECT email FROM linked_accounts WHERE user_id = ? AND provider = 'google'", user.id);
  return { id: user.id, email: user.email, name: user.name, created_at: user.created_at, plan: plus ? "plus" : "free", used: await usedBytes(db, user.id), quota: LIMITS[paid ? "plus" : "free"].total, canPay: canPay(env) || essai(env), ...(essai(env) && { essai: true }), until, refundable: canPay(env) && !!(await refundable(db, user.id, now)), portal: !!(await first(db, "SELECT 1 AS x FROM subscriptions WHERE user_id = ?", user.id)), gift: (await giftOf(db, user.id)) ?? null, prices: { "30": PLANS["30"].cents, "365": PLANS["365"].cents }, ai: !!env.AI_API_KEY, reserve: canProveEmail(env), verified: !!user.verified, password: !!own?.has, mail: !!env.RESEND_API_KEY, session: user.session ?? "", prefs: JSON.parse(own?.prefs ?? "{}") as unknown, photo: own?.photo.split("/").pop() ?? "", google: google?.email ?? "", googleOpen: !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET) };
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
    let body: Record<string, unknown>;
    try { body = await readJson(request, 2000); } catch (e) { return json({ error: "invalid_json" }, e instanceof HttpError ? e.status : 400); }
    const name = typeof body.name === "string" ? text(body.name, 100) : user.name;
    let prefs: Record<string, unknown> = {};
    if (body.prefs !== undefined) try { prefs = checkPrefs(body.prefs); } catch { return json({ error: "invalid_prefs" }, 400); }
    await env.DB.prepare("UPDATE users SET name = ?, prefs = json_patch(prefs, ?), updated_at = ? WHERE id = ?")
      .bind(name, JSON.stringify(prefs), now, user.id)
      .run();
    return json(await profile(env.DB, env, { ...user, name }, now, request));
  }

  return json(await profile(env.DB, env, user, now, request));
}

export const onRequest = (ctx: PagesContext): Promise<Response> => handle(ctx.request, ctx.env);
