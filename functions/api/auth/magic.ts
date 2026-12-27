/** POST /api/auth/magic — envoie un magic link par e-mail. */
import { RateLimiter } from "../../../edge/ratelimit.ts";
import {
  createMagicToken,
  isEmailRateLimited,
  isSafeReturnTo,
  isSameOriginRequest,
  sendMagicLinkEmail,
} from "../../../edge/auth.ts";
import type { EdgeEnv, PagesContext } from "../../../edge/types.ts";

const ipLimiter = new RateLimiter(5, 3_600_000); // 5 req/heure par IP

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

async function handle(request: Request, env: EdgeEnv, now = Date.now()): Promise<Response> {
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  if (!isSameOriginRequest(request, env.SITE_URL ?? "https://cutova.app")) return json({ error: "forbidden" }, 403);

  if (!env.DB) return json({ error: "storage_not_configured" }, 503);
  if (!env.RESEND_API_KEY) return json({ error: "email_not_configured" }, 503);

  const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
  if (!ipLimiter.allow(ip, now)) return json({ status: "sent" }); // silencieux

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "invalid_json" }, 400);
  }

  if (typeof body !== "object" || body === null) return json({ error: "invalid_body" }, 400);
  const email = (body as Record<string, unknown>).email;
  if (typeof email !== "string" || !EMAIL_RE.test(email) || email.length > 254) {
    // Répondre "sent" pour ne pas révéler si l'e-mail est valide
    return json({ status: "sent" });
  }

  const normalizedEmail = email.trim().toLowerCase();

  // Rate limit par e-mail (D1, cross-instance)
  const limited = await isEmailRateLimited(env.DB, normalizedEmail, 5, now);
  if (limited) return json({ status: "sent" }); // silencieux

  const raw = await createMagicToken(env.DB, normalizedEmail, now);
  const siteUrl = (env.SITE_URL ?? "https://cutova.app").replace(/\/$/, "");
  const wanted = (body as Record<string, unknown>).returnTo;
  const returnTo = typeof wanted === "string" && isSafeReturnTo(wanted) ? wanted : "/";
  const magicUrl = `${siteUrl}/api/auth/verify?token=${encodeURIComponent(raw)}&returnTo=${encodeURIComponent(returnTo)}`;

  try {
    await sendMagicLinkEmail(env.RESEND_API_KEY, normalizedEmail, magicUrl, (body as Record<string, unknown>).lang === "en" ? "en" : "fr");
  } catch {
    // Ne pas révéler les erreurs d'envoi à l'appelant
  }

  return json({ status: "sent" });
}

export const onRequestPost = (ctx: PagesContext): Promise<Response> =>
  handle(ctx.request, ctx.env);

export const onRequest = (ctx: PagesContext): Promise<Response> => handle(ctx.request, ctx.env);
