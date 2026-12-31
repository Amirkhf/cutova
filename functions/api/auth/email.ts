/**
 * /api/auth/email : changer l'adresse de son compte.
 *   POST { action: "ask", email, key, next, lang } : mot de passe vérifié, lien envoyé à la nouvelle adresse, alerte à l'ancienne.
 *   POST { action: "confirm", token } : la nouvelle adresse est prouvée, elle remplace l'ancienne.
 * Il faut être connecté les deux fois : une adresse mal tapée ne donne pas le compte à la personne qui reçoit le lien.
 */
import { generateToken, hashToken, sendEmailChange } from "../../../edge/auth.ts";
import { attempt, isKey, passes, take } from "../../../edge/attempts.ts";
import { all, first, HttpError, json, readJson, route, run, signedIn, text } from "../../../edge/http.ts";
import { clientKey } from "../../../edge/ratelimit.ts";

const DAY = 24 * 3_600_000;

export const onRequest = route(async (ctx) => {
  if (ctx.request.method !== "POST") throw new HttpError(405, "method_not_allowed");
  const { user, db, env, now } = await signedIn(ctx);
  const body = await readJson(ctx.request, 2000);
  await run(db, "DELETE FROM email_changes WHERE expires_at < ?", now);

  if (body.action === "ask") {
    if (!env.RESEND_API_KEY) throw new HttpError(503, "email_not_configured");
    const email = text(body.email, 255).toLowerCase(), key = text(body.key, 100), next = text(body.next, 100);
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new HttpError(400, "invalid_email");
    if (email === user.email) throw new HttpError(400, "same_email");
    if (!isKey(key) || !isKey(next)) throw new HttpError(400, "invalid_key");
    const passed = await attempt(db, user.email, clientKey(ctx.request), now);
    if (!(await passes(await first(db, "SELECT password_salt, password_hash FROM users WHERE id = ?", user.id), key))) throw new HttpError(401, "wrong");
    if (await first(db, "SELECT id FROM users WHERE email = ?", email)) throw new HttpError(409, "exists");
    const recent = await first<{ created_at: number }>(db, "SELECT created_at FROM email_changes WHERE user_id = ?", user.id);
    if (recent && now - recent.created_at < 60_000) throw new HttpError(429, "too_many");
    // Chaque demande envoie deux e-mails : trois par quart d'heure et par compte, pas plus.
    if (!(await take(db, await hashToken(`email-change|${user.id}`), 3, now))) throw new HttpError(429, "too_many");
    await passed();
    const token = await generateToken(), salt = await generateToken();
    await run(db, "INSERT OR REPLACE INTO email_changes (user_id, email, password_salt, password_hash, token_hash, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)", user.id, email, salt, await hashToken(salt + next), await hashToken(`email|${token}`), now, now + DAY);
    try { await sendEmailChange(env, user.email, email, token, body.lang === "en" ? "en" : "fr"); } catch (error) {
      console.error(error);
      await run(db, "DELETE FROM email_changes WHERE user_id = ?", user.id);
      throw new HttpError(502, "not_sent");
    }
    return json({ ok: true });
  }

  if (body.action === "confirm") {
    // Le lien ne sert qu'une fois : il disparaît dans la même écriture.
    const [change] = await all<{ email: string; password_salt: string; password_hash: string }>(db, "DELETE FROM email_changes WHERE user_id = ? AND token_hash = ? AND expires_at > ? RETURNING email, password_salt, password_hash", user.id, await hashToken(`email|${text(body.token, 100)}`), now);
    if (!change) throw new HttpError(400, "expired");
    const done = await all(db, "UPDATE users SET email = ?, password_salt = ?, password_hash = ?, verified_at = ?, updated_at = ? WHERE id = ? AND NOT EXISTS (SELECT 1 FROM users WHERE email = ?) RETURNING id", change.email, change.password_salt, change.password_hash, now, now, user.id, change.email);
    if (!done.length) throw new HttpError(409, "exists");
    // Les liens déjà envoyés à l'ancienne adresse et les autres appareils ne donnent plus accès au compte.
    await run(db, "DELETE FROM magic_tokens WHERE email = ?", user.email);
    await run(db, "DELETE FROM login_failures WHERE email = ?", user.email);
    await run(db, "DELETE FROM sessions WHERE user_id = ? AND id <> ?", user.id, user.session ?? "");
    return json({ ok: true, email: change.email });
  }
  throw new HttpError(400, "invalid_action");
});
