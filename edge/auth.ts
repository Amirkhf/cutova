/**
 * Fonctions d'authentification partagées entre les Pages Functions.
 * Web Crypto API uniquement — aucune dépendance externe.
 */
import type { D1Database, User } from "./types.ts";

// ── Crypto helpers ─────────────────────────────────────────────────────────

export async function generateToken(): Promise<string> {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=/g, "");
}

export async function hashToken(token: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** SHA-256 encodé en base64url sans padding — utilisé pour le code_challenge PKCE. */
export async function sha256Base64url(input: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return btoa(String.fromCharCode(...new Uint8Array(buf)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=/g, "");
}

function uuidv4(): string {
  return crypto.randomUUID();
}

// ── Helpers sécurité ──────────────────────────────────────────────────────────

/**
 * Vérifie que l'Origin de la requête correspond au site (CSRF).
 * Autorise l'absence d'Origin (curl, outils serveur) ; rejette un Origin étranger.
 */
export function isSameOriginRequest(request: Request, siteUrl: string): boolean {
  const origin = request.headers.get("Origin");
  if (!origin) return true;
  try {
    return new URL(origin).origin === new URL(siteUrl).origin;
  } catch {
    return false;
  }
}

/** Adresse IP raccourcie : utile pour reconnaître une session, sans désigner un foyer précis. */
export const shortIp = (ip: string): string => (ip.includes(":") ? `${ip.split(":").slice(0, 3).join(":")}::` : ip.replace(/\.\d+$/, ".0"));

/**
 * Valide un chemin de redirection post-connexion : doit commencer par '/' mais pas par '//'
 * (une URL protocol-relative comme '//evil.com' serait interprétée comme https://evil.com).
 */
export function isSafeReturnTo(value: string): boolean {
  // Les navigateurs lisent « \\ » comme « / », et ignorent tabulations et retours à la ligne.
  return typeof value === "string" && value.length < 500 && /^\/(?![/\\])[^\\\u0000-\u001f]*$/.test(value);
}

// ── Magic tokens ───────────────────────────────────────────────────────────

const MAGIC_TTL_MS = 15 * 60 * 1_000; // 15 minutes

export async function createMagicToken(
  db: D1Database,
  email: string,
  now = Date.now(),
): Promise<string> {
  const raw = await generateToken();
  const hash = await hashToken(raw);
  await db
    .prepare(
      "INSERT INTO magic_tokens (id, email, token_hash, created_at, expires_at) VALUES (?, ?, ?, ?, ?)",
    )
    .bind(uuidv4(), email, hash, now, now + MAGIC_TTL_MS)
    .run();
  return raw;
}

/**
 * Vérifie et consomme atomiquement le jeton. Lance une erreur si invalide/expiré/déjà utilisé.
 * L'UPDATE atomique sur (token_hash AND used_at IS NULL AND expires_at > now) garantit
 * qu'un jeton ne peut être consommé qu'une seule fois, même en cas de requêtes concurrentes.
 */
export async function verifyMagicToken(
  db: D1Database,
  tokenRaw: string,
  now = Date.now(),
): Promise<string> {
  const hash = await hashToken(tokenRaw);
  const row = await db
    .prepare(
      `UPDATE magic_tokens SET used_at = ?
       WHERE token_hash = ? AND used_at IS NULL AND expires_at > ?
       RETURNING email`,
    )
    .bind(now, hash, now)
    .all<{ email: string }>();

  if (!row.results[0]) throw new Error("invalid_or_expired");
  return row.results[0].email;
}

// ── Users ──────────────────────────────────────────────────────────────────

export async function findOrCreateUser(
  db: D1Database,
  email: string,
  now = Date.now(),
): Promise<User> {
  const existing = await db
    .prepare("SELECT id, email, name, created_at FROM users WHERE email = ? AND deleted_at IS NULL")
    .bind(email)
    .all<User>();

  const known = existing.results[0];
  if (known) {
    // Première preuve de l'adresse (lien reçu ou Google) : un mot de passe posé avant par quelqu'un d'autre ne doit plus ouvrir ce compte.
    const claimed = await db.prepare("UPDATE users SET verified_at = ?, password_salt = NULL, password_hash = NULL, recovery_hash = NULL WHERE id = ? AND verified_at IS NULL RETURNING id").bind(now, known.id).all();
    if (claimed.results[0]) await db.prepare("DELETE FROM sessions WHERE user_id = ?").bind(known.id).run();
    return known;
  }

  const id = uuidv4();
  await db
    .prepare(
      "INSERT INTO users (id, email, name, created_at, updated_at, verified_at) VALUES (?, ?, '', ?, ?, ?) ON CONFLICT (email) DO NOTHING",
    )
    .bind(id, email, now, now, now)
    .run();

  // Deux connexions en même temps : la première a créé le compte, on relit le sien.
  const row = await db.prepare("SELECT id, email, name, created_at FROM users WHERE email = ? AND deleted_at IS NULL").bind(email).all<User>();
  if (!row.results[0]) throw new Error("user_unavailable");
  return row.results[0];
}

// ── Sessions ───────────────────────────────────────────────────────────────

const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1_000; // 30 jours

export async function createSession(
  db: D1Database,
  userId: string,
  ip: string,
  userAgent: string,
  now = Date.now(),
): Promise<string> {
  const raw = await generateToken();
  const hash = await hashToken(raw);
  const id = uuidv4();
  await db
    .prepare(
      `INSERT INTO sessions
         (id, user_id, token_hash, created_at, expires_at, last_seen_at, ip, user_agent)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(id, userId, hash, now, now + SESSION_TTL_MS, now, shortIp(ip), userAgent.slice(0, 200))
    .run();
  return raw;
}

export async function getSessionUser(
  db: D1Database,
  tokenRaw: string,
  now = Date.now(),
): Promise<User | null> {
  const hash = await hashToken(tokenRaw);
  const row = await db
    .prepare(
      `SELECT s.id as sid, u.id, u.email, u.name, u.created_at, u.verified_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?
         AND s.expires_at > ?
         AND u.deleted_at IS NULL`,
    )
    .bind(hash, now)
    .all<{ sid: string; id: string; email: string; name: string; created_at: number; verified_at: number | null }>();

  const r = row.results[0];
  if (!r) return null;

  // Mise à jour silencieuse de last_seen_at (best-effort, pas await)
  void db
    .prepare("UPDATE sessions SET last_seen_at = ? WHERE id = ?")
    .bind(now, r.sid)
    .run();

  return { id: r.id, email: r.email, name: r.name, created_at: r.created_at, verified: !!r.verified_at };
}

export async function deleteSession(db: D1Database, tokenRaw: string): Promise<void> {
  const hash = await hashToken(tokenRaw);
  await db.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(hash).run();
}

export async function getUserSessions(
  db: D1Database,
  userId: string,
  now = Date.now(),
): Promise<{ id: string; created_at: number; last_seen_at: number; ip: string; user_agent: string }[]> {
  const rows = await db
    .prepare(
      "SELECT id, created_at, last_seen_at, ip, user_agent FROM sessions WHERE user_id = ? AND expires_at > ? ORDER BY last_seen_at DESC",
    )
    .bind(userId, now)
    .all<{ id: string; created_at: number; last_seen_at: number; ip: string; user_agent: string }>();
  return rows.results;
}

export async function deleteSessionById(db: D1Database, sessionId: string, userId: string): Promise<void> {
  await db
    .prepare("DELETE FROM sessions WHERE id = ? AND user_id = ?")
    .bind(sessionId, userId)
    .run();
}

// ── Rate limiting email (D1-based, cross-instance) ─────────────────────────

export async function isEmailRateLimited(
  db: D1Database,
  email: string,
  limitPerHour: number,
  now = Date.now(),
): Promise<boolean> {
  const since = now - 3_600_000;
  const row = await db
    .prepare("SELECT COUNT(*) as n FROM magic_tokens WHERE email = ? AND created_at > ?")
    .bind(email, since)
    .all<{ n: number }>();
  return (row.results[0]?.n ?? 0) >= limitPerHour;
}

// ── Cookie helpers ──────────────────────────────────────────────────────────

/** « __Host- » : le navigateur refuse ce cookie s'il ne vient pas de ce domaine exact, en HTTPS. */
const COOKIE_NAME = "__Host-session";

export function sessionCookieHeader(token: string, maxAge = 2_592_000): string {
  return `${COOKIE_NAME}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}

export function clearCookieHeader(): string {
  return `${COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
}

export function getSessionTokenFromRequest(request: Request): string | null {
  const header = request.headers.get("Cookie") ?? "";
  for (const part of header.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name?.trim() === COOKIE_NAME) return rest.join("=").trim();
  }
  return null;
}

// ── Resend email ────────────────────────────────────────────────────────────

export async function sendMagicLinkEmail(apiKey: string, to: string, magicUrl: string, lang: "fr" | "en" = "fr"): Promise<void> {
  const t = lang === "fr"
    ? { subject: "Votre lien de connexion Cutova", open: "Ouvrir Cutova", intro: "Voici votre lien pour vous connecter à Cutova.", note: "Il est valable 15 minutes et ne sert qu'une fois. Si vous n'avez rien demandé, ignorez cet e-mail." }
    : { subject: "Your Cutova sign-in link", open: "Open Cutova", intro: "Here is your link to sign in to Cutova.", note: "It is valid for 15 minutes and works once. If you did not ask for it, ignore this email." };
  const url = magicUrl.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: "Cutova <noreply@cutova.app>",
      to,
      subject: t.subject,
      text: `${t.intro}\n\n${magicUrl}\n\n${t.note}`,
      html: `<div style="font-family:sans-serif;font-size:16px;color:#131a33"><p>${t.intro}</p><p><a href="${url}" style="display:inline-block;padding:13px 24px;border-radius:11px;background:#2546eb;color:#fff;font-weight:700;text-decoration:none">${t.open}</a></p><p style="color:#535d78;font-size:14px">${t.note}</p></div>`,
    }),
  });
  if (!res.ok) throw new Error(`resend_error:${res.status}`);
}
