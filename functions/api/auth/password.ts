/** POST /api/auth/password : créer un compte, se connecter, ou choisir un nouveau mot de passe avec le code de secours. */
import { createSession, generateToken, hashToken, sessionCookieHeader } from "../../../edge/auth.ts";
import { all, first, HttpError, json, readJson, route, run, text } from "../../../edge/http.ts";
import { RateLimiter } from "../../../edge/ratelimit.ts";

const WINDOW = 15 * 60_000;
const MAX_FAILURES = 10;
const perIp = new RateLimiter(60, 3_600_000);
const newAccounts = new RateLimiter(10, 3_600_000);

/** Code de secours : 20 caractères sans lettres qui se ressemblent (environ 99 bits). */
function recoveryCode(): string {
  const letters = "abcdefghjkmnpqrstuvwxyz23456789";
  const out: string[] = [];
  while (out.length < 20) for (const n of crypto.getRandomValues(new Uint8Array(32))) if (n < letters.length * 8 && out.length < 20) out.push(letters[n % letters.length]);
  return out.join("").replace(/(.{5})(?=.)/g, "$1-");
}

export const onRequest = route(async ({ request, db, now }) => {
  if (request.method !== "POST") throw new HttpError(405, "method_not_allowed");
  const ip = request.headers.get("CF-Connecting-IP") ?? "?";
  if (!perIp.allow(ip, now)) throw new HttpError(429, "too_many");
  const body = await readJson(request, 2000);
  const email = text(body.email, 255).toLowerCase();
  const key = text(body.key, 100);
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new HttpError(400, "invalid_email");
  // La clé vient toujours de notre calcul dans le navigateur : 32 octets en base64url.
  if (!/^[A-Za-z0-9_-]{43}$/.test(key)) throw new HttpError(400, "invalid_key");

  const salt = await generateToken();
  const code = recoveryCode();
  const fresh = [salt, await hashToken(salt + key), await hashToken(code)] as const;
  const enter = async (id: string, data: Record<string, unknown> = {}, status = 200) =>
    json({ ok: true, ...data }, status, { "Set-Cookie": sessionCookieHeader(await createSession(db, id, ip === "?" ? "" : ip, request.headers.get("User-Agent") ?? "", now)) });

  if (body.action === "signup") {
    if (!newAccounts.allow(ip, now)) throw new HttpError(429, "too_many");
    const id = crypto.randomUUID();
    const made = await all(db, "INSERT INTO users (id, email, name, created_at, updated_at, password_salt, password_hash, recovery_hash) VALUES (?, ?, '', ?, ?, ?, ?, ?) ON CONFLICT (email) DO NOTHING RETURNING id", id, email, now, now, ...fresh);
    if (!made.length) throw new HttpError(409, "exists");
    return enter(id, { code }, 201);
  }

  // L'essai est compté avant la vérification : des essais lancés en même temps ne passent pas à travers.
  await run(db, "DELETE FROM login_failures WHERE at < ?", now - WINDOW);
  await run(db, "INSERT INTO login_failures (email, at) VALUES (?, ?)", email, now);
  const { n } = (await first<{ n: number }>(db, "SELECT COUNT(*) AS n FROM login_failures WHERE email = ?", email))!;
  if (n > MAX_FAILURES) throw new HttpError(429, "too_many");
  const user = await first<{ id: string; password_salt: string | null; password_hash: string | null }>(db, "SELECT id, password_salt, password_hash FROM users WHERE email = ? AND deleted_at IS NULL", email);
  const passed = () => run(db, "DELETE FROM login_failures WHERE email = ?", email);

  if (body.action === "recover") {
    const given = await hashToken(text(body.code, 60).toLowerCase().replace(/[^a-z0-9]/g, "").replace(/(.{5})(?=.)/g, "$1-"));
    // Le code ne sert qu'une fois : il change dans la même écriture que le mot de passe.
    const done = await all(db, "UPDATE users SET password_salt = ?, password_hash = ?, recovery_hash = ?, updated_at = ? WHERE email = ? AND recovery_hash = ? AND deleted_at IS NULL RETURNING id", ...fresh, now, email, given);
    if (!done.length || !user) throw new HttpError(401, "wrong");
    await run(db, "DELETE FROM sessions WHERE user_id = ?", user.id);
    await passed();
    return enter(user.id, { code });
  }
  if (body.action !== "login") throw new HttpError(400, "invalid_action");
  // Même réponse pour une adresse inconnue et pour un mauvais mot de passe.
  if (!user?.password_salt || (await hashToken(user.password_salt + key)) !== user.password_hash) throw new HttpError(401, "wrong");
  await passed();
  return enter(user.id);
});
