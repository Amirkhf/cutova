/** GET /api/auth/google/callback — callback OAuth 2.0 Google (PKCE S256 + email_verified). */
import {
  findOrCreateUser,
  getSessionTokenFromRequest,
  getSessionUser,
  createSession,
  sessionCookieHeader,
  isSafeReturnTo,
} from "../../../../edge/auth.ts";
import { first, run } from "../../../../edge/http.ts";
import type { EdgeEnv, PagesContext } from "../../../../edge/types.ts";

function parseCookie(header: string | null, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k?.trim() === name) try { return decodeURIComponent(v.join("=").trim()); } catch { return null; }
  }
  return null;
}

async function handle(request: Request, env: EdgeEnv, now = Date.now()): Promise<Response> {
  if (request.method !== "GET") return new Response(null, { status: 405 });
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET)
    return new Response("Google OAuth not configured", { status: 503 });
  if (!env.DB) return new Response("storage not configured", { status: 503 });

  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const stateParam = url.searchParams.get("state");

  // Lire le cookie __oauth_ctx (state + code_verifier PKCE)
  const rawCtxCookie = parseCookie(request.headers.get("Cookie"), "__oauth_ctx");
  if (!code || !stateParam || !rawCtxCookie)
    return new Response("missing oauth parameters", { status: 400 });

  let cookieCtx: { state?: string; codeVerifier?: string; link?: boolean };
  try {
    cookieCtx = JSON.parse(atob(rawCtxCookie)) as typeof cookieCtx;
  } catch {
    return new Response("malformed oauth context cookie", { status: 400 });
  }

  // Vérification du state (lie la requête au cookie, anti-CSRF)
  if (!cookieCtx.state || stateParam !== cookieCtx.state)
    return new Response("state mismatch", { status: 400 });

  if (!cookieCtx.codeVerifier)
    return new Response("missing pkce verifier", { status: 400 });

  let returnTo = "/";
  try {
    const payload = JSON.parse(atob(stateParam)) as { returnTo?: string };
    if (typeof payload.returnTo === "string" && isSafeReturnTo(payload.returnTo)) {
      returnTo = payload.returnTo;
    }
  } catch {
    // ignore malformed state payload
  }

  const siteUrl = (env.SITE_URL ?? "https://cutova.app").replace(/\/$/, "");
  const redirectUri = `${siteUrl}/api/auth/google/callback`;

  // Échange le code contre des tokens (inclut le code_verifier PKCE)
  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
      code_verifier: cookieCtx.codeVerifier, // PKCE
    }),
  });

  if (!tokenRes.ok) return new Response("token exchange failed", { status: 502 });
  const tokens = (await tokenRes.json()) as { access_token?: string };
  if (!tokens.access_token) return new Response("no access token", { status: 502 });

  // Récupère le profil et vérifie que l'e-mail est bien vérifié par Google
  const profileRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
  });
  if (!profileRes.ok) return new Response("userinfo failed", { status: 502 });
  const profile = (await profileRes.json()) as {
    sub?: string;
    email?: string;
    email_verified?: boolean;
    name?: string;
  };

  if (!profile.email) return new Response("no email from Google", { status: 502 });
  if (profile.email_verified !== true) return new Response("email not verified by Google", { status: 403 });

  const email = profile.email.trim().toLowerCase();
  const db = env.DB, subject = typeof profile.sub === "string" ? profile.sub.slice(0, 255) : "";
  const clearCtx = `__oauth_ctx=; Path=/api/auth/google; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
  const back = (address: string, session?: string) => {
    const response = new Response(null, { status: 302, headers: { Location: address, "Cache-Control": "no-store" } });
    if (session) response.headers.append("Set-Cookie", sessionCookieHeader(session));
    response.headers.append("Set-Cookie", clearCtx);
    return response;
  };
  const account = returnTo.startsWith("/fr") ? "/fr/compte/" : "/account/";
  const linked = subject ? await first<{ id: string; name: string; created_at: number }>(db, "SELECT u.id, u.name, u.created_at FROM linked_accounts l JOIN users u ON u.id = l.user_id WHERE l.provider = 'google' AND l.subject = ? AND u.deleted_at IS NULL", subject) : undefined;
  const link = async (id: string) => { if (subject) await run(db, "INSERT INTO linked_accounts (provider, subject, user_id, email, created_at) VALUES ('google', ?, ?, ?, ?) ON CONFLICT (provider, subject) DO UPDATE SET email = excluded.email", subject, id, email, now); };

  // Relier Google au compte déjà ouvert, demandé depuis « Mon profil ».
  if (cookieCtx.link) {
    const token = getSessionTokenFromRequest(request);
    const mine = token ? await getSessionUser(db, token, now) : null;
    const answer = (what: string) => back(`${account}${account.startsWith("/fr") ? "profil" : "profile"}/?google=${what}`);
    if (!mine || !subject) return answer("failed");
    if (linked && linked.id !== mine.id) return answer("taken");
    // Une adresse jamais prouvée pourrait être celle de quelqu'un d'autre : pas de porte de plus sur ce compte.
    if (!mine.verified && email !== mine.email) return answer("unverified");
    await run(db, "DELETE FROM linked_accounts WHERE user_id = ? AND provider = 'google'", mine.id);
    await link(mine.id);
    await run(db, "UPDATE users SET google_off = 0, verified_at = COALESCE(verified_at, ?), updated_at = ? WHERE id = ?", now, now, mine.id);
    return answer("ok");
  }
  // Google dissocié exprès : la même adresse ne suffit plus à entrer.
  if (!linked && (await first(db, "SELECT id FROM users WHERE email = ? AND google_off = 1 AND deleted_at IS NULL", email))) return back(`${account}?mode=login&google=off`);

  const user = linked ?? (await findOrCreateUser(db, email, now));
  // Un compte garde un seul Google : le premier relié.
  if (linked || !(await first(db, "SELECT 1 AS x FROM linked_accounts WHERE user_id = ? AND provider = 'google'", user.id))) await link(user.id);

  if (profile.name && !user.name) {
    await env.DB.prepare("UPDATE users SET name = ?, updated_at = ? WHERE id = ?")
      .bind(profile.name.slice(0, 100), now, user.id)
      .run();
  }

  const ip = request.headers.get("CF-Connecting-IP") ?? "";
  const ua = request.headers.get("User-Agent") ?? "";
  const sessionToken = await createSession(env.DB, user.id, ip, ua, now);
  // Compte créé à l'instant : la page d'arrivée présente le Pass, une seule fois.
  if (user.created_at === now) returnTo += `${returnTo.includes("?") ? "&" : "?"}bienvenue=1`;
  return back(returnTo, sessionToken);
}

export const onRequest = (ctx: PagesContext): Promise<Response> => handle(ctx.request, ctx.env);
