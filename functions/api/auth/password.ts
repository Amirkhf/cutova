/**
 * GET  /api/auth/password : dit si nos e-mails sont ouverts (le formulaire choisit alors le lien ou le code de secours).
 * POST /api/auth/password : créer un compte, se connecter, changer de mot de passe (`change`), ou en choisir un nouveau
 * avec le code de secours (`recover`) ou avec un lien reçu par e-mail (`forgot`, puis `reset`).
 */
import { createSession, generateToken, hashToken, sendAccountEmail, sessionCookieHeader, verifyMagicToken } from "../../../edge/auth.ts";
import { attempt, isKey, passes, PER_NETWORK, take, WINDOW } from "../../../edge/attempts.ts";
import type { D1Database } from "../../../edge/types.ts";
import { all, first, HttpError, json, readJson, route, run, signedIn, text } from "../../../edge/http.ts";
import { clientKey, RateLimiter } from "../../../edge/ratelimit.ts";

/** Comptes créés par quart d'heure depuis un même réseau. */
const PER_SIGNUP = 10;
const perIp = new RateLimiter(60, 3_600_000);
const newAccounts = new RateLimiter(10, 3_600_000);

/** Nouveau mot de passe : tout ce qu'un intrus aurait laissé tombe avec l'ancien (appareils, adresse en attente, compte Google d'une autre adresse). */
async function shutOut(db: D1Database, id: string): Promise<void> {
  await run(db, "DELETE FROM sessions WHERE user_id = ?", id);
  await run(db, "DELETE FROM email_changes WHERE user_id = ?", id);
  await run(db, "DELETE FROM linked_accounts WHERE user_id = ? AND email <> (SELECT email FROM users WHERE id = ?)", id, id);
}

/** Code de secours : 20 caractères sans lettres qui se ressemblent (environ 99 bits). */
function recoveryCode(): string {
  const letters = "abcdefghjkmnpqrstuvwxyz23456789";
  const out: string[] = [];
  while (out.length < 20) for (const n of crypto.getRandomValues(new Uint8Array(32))) if (n < letters.length * 8 && out.length < 20) out.push(letters[n % letters.length]);
  return out.join("").replace(/(.{5})(?=.)/g, "$1-");
}

export const onRequest = route(async (ctx) => {
  const { request, db, env, now } = ctx;
  if (request.method === "GET") return json({ mail: !!env.RESEND_API_KEY });
  if (request.method !== "POST") throw new HttpError(405, "method_not_allowed");
  const ip = request.headers.get("CF-Connecting-IP") ?? "?";
  const from = clientKey(request);
  if (!perIp.allow(from, now)) throw new HttpError(429, "too_many");
  const body = await readJson(request, 2000);
  const email = text(body.email, 255).toLowerCase();
  const key = text(body.key, 100);
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new HttpError(400, "invalid_email");
  const lang = body.lang === "en" ? "en" : "fr";
  if (body.action === "forgot") {
    if (!env.RESEND_API_KEY) throw new HttpError(503, "email_not_configured");
    if (!(await take(db, await hashToken(`forgot|${from}`), PER_NETWORK, now))) throw new HttpError(429, "too_many");
    const known = await first<{ id: string; email: string }>(db, "SELECT id, email FROM users WHERE email = ? AND deleted_at IS NULL", email);
    if (known) await sendAccountEmail(db, env, "reset", known, lang, now);
    // Même réponse que l'adresse soit connue ou non.
    return json({ ok: true });
  }
  if (!isKey(key)) throw new HttpError(400, "invalid_key");

  const { action } = body;
  if (action !== "signup" && action !== "recover" && action !== "login" && action !== "reset" && action !== "change") throw new HttpError(400, "invalid_action");
  // Rien d'inutile ne reste en base : essais de plus de 15 minutes, sessions et liens de connexion finis.
  await run(db, "DELETE FROM login_failures WHERE at < ?", now - WINDOW);
  await run(db, "DELETE FROM sessions WHERE expires_at < ?", now);
  await run(db, "DELETE FROM magic_tokens WHERE expires_at < ?", now - 3_600_000);

  const salt = await generateToken();
  const code = recoveryCode();
  const fresh = [salt, await hashToken(salt + key), await hashToken(code)] as const;
  const enter = async (id: string, data: Record<string, unknown> = {}, status = 200) =>
    json({ ok: true, ...data }, status, { "Set-Cookie": sessionCookieHeader(await createSession(db, id, ip === "?" ? "" : ip, request.headers.get("User-Agent") ?? "", now)) });

  if (action === "signup") {
    if (!newAccounts.allow(from, now) || !(await take(db, await hashToken(`signup|${from}`), PER_SIGNUP, now))) throw new HttpError(429, "too_many");
    const id = crypto.randomUUID();
    const made = await all(db, "INSERT INTO users (id, email, name, created_at, updated_at, password_salt, password_hash, recovery_hash) VALUES (?, ?, '', ?, ?, ?, ?, ?) ON CONFLICT (email) DO NOTHING RETURNING id", id, email, now, now, ...fresh);
    if (!made.length) throw new HttpError(409, "exists");
    if (env.RESEND_API_KEY) await sendAccountEmail(db, env, "confirm", { id, email }, lang, now);
    return enter(id, { code }, 201);
  }

  if (action === "reset") {
    const proven = await verifyMagicToken(db, text(body.code, 100), now, "reset").catch(() => "");
    // Le lien reçu prouve aussi l'adresse. Tous les appareils sont déconnectés.
    const done = proven === email ? await all<{ id: string }>(db, "UPDATE users SET password_salt = ?, password_hash = ?, recovery_hash = ?, verified_at = COALESCE(verified_at, ?), updated_at = ? WHERE email = ? AND deleted_at IS NULL RETURNING id", ...fresh, now, now, email) : [];
    if (!done.length) throw new HttpError(401, "expired");
    await run(db, "UPDATE magic_tokens SET used_at = ? WHERE email = ? AND used_at IS NULL", now, email);
    await shutOut(db, done[0].id);
    return enter(done[0].id);
  }

  const passed = await attempt(db, email, from, now);
  const user = await first<{ id: string; password_salt: string | null; password_hash: string | null }>(db, "SELECT id, password_salt, password_hash FROM users WHERE email = ? AND deleted_at IS NULL", email);

  if (action === "recover") {
    const given = await hashToken(text(body.code, 60).toLowerCase().replace(/[^a-z0-9]/g, "").replace(/(.{5})(?=.)/g, "$1-"));
    // Le code ne sert qu'une fois : il change dans la même écriture que le mot de passe.
    const done = await all(db, "UPDATE users SET password_salt = ?, password_hash = ?, recovery_hash = ?, updated_at = ? WHERE email = ? AND recovery_hash = ? AND deleted_at IS NULL RETURNING id", ...fresh, now, email, given);
    if (!done.length || !user) throw new HttpError(401, "wrong");
    await shutOut(db, user.id);
    await passed();
    return enter(user.id, { code });
  }
  // Même réponse pour une adresse inconnue et pour un mauvais mot de passe.
  if (!user || !(await passes(user, key))) throw new HttpError(401, "wrong");
  await passed();
  if (action === "change") {
    const next = text(body.next, 100);
    if ((await signedIn(ctx)).user.id !== user.id) throw new HttpError(403, "forbidden");
    if (!isKey(next)) throw new HttpError(400, "invalid_key");
    await run(db, "UPDATE users SET password_salt = ?, password_hash = ?, updated_at = ? WHERE id = ?", salt, await hashToken(salt + next), now, user.id);
    await shutOut(db, user.id);
  }
  return enter(user.id);
});
