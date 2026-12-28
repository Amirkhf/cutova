/**
 * POST /api/auth/confirm : prouver l'adresse de son compte.
 *   Sans jeton : renvoie l'e-mail. Avec le jeton reçu : l'adresse est prouvée.
 * Il faut être connecté : quelqu'un qui inscrit l'adresse d'une autre personne ne peut pas la faire confirmer par elle.
 */
import { sendAccountEmail, verifyMagicToken } from "../../../edge/auth.ts";
import { HttpError, json, readJson, route, run, signedIn, text } from "../../../edge/http.ts";

export const onRequest = route(async (ctx) => {
  if (ctx.request.method !== "POST") throw new HttpError(405, "method_not_allowed");
  const { user, db, env, now } = await signedIn(ctx);
  const body = await readJson(ctx.request, 2000);
  if (user.verified) return json({ ok: true });
  const token = text(body.token, 100);
  if (!token) {
    if (!env.RESEND_API_KEY) throw new HttpError(503, "email_not_configured");
    await sendAccountEmail(db, env, "confirm", user, body.lang === "en" ? "en" : "fr", now);
    return json({ ok: true });
  }
  const proven = await verifyMagicToken(db, token, now, `confirm:${user.id}`).catch(() => "");
  if (proven !== user.email) throw new HttpError(400, "expired");
  await run(db, "UPDATE users SET verified_at = COALESCE(verified_at, ?), updated_at = ? WHERE id = ?", now, now, user.id);
  return json({ ok: true });
});
