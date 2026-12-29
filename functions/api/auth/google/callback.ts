/** GET /api/auth/google/callback — callback OAuth 2.0 Google (PKCE S256 + email_verified). */
import {
  findOrCreateUser,
  createSession,
  sessionCookieHeader,
  isSafeReturnTo,
} from "../../../../edge/auth.ts";
import type { EdgeEnv, PagesContext } from "../../../../edge/types.ts";

function parseCookie(header: string | null, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k?.trim() === name) return decodeURIComponent(v.join("=").trim());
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

  let cookieCtx: { state?: string; codeVerifier?: string };
  try {
    cookieCtx = JSON.parse(atob(rawCtxCookie)) as { state?: string; codeVerifier?: string };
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
    email?: string;
    email_verified?: boolean;
    name?: string;
  };

  if (!profile.email) return new Response("no email from Google", { status: 502 });
  if (profile.email_verified !== true) return new Response("email not verified by Google", { status: 403 });

  const email = profile.email.trim().toLowerCase();
  const user = await findOrCreateUser(env.DB, email, now);

  if (profile.name && !user.name) {
    await env.DB.prepare("UPDATE users SET name = ?, updated_at = ? WHERE id = ?")
      .bind(profile.name.slice(0, 100), now, user.id)
      .run();
  }

  const ip = request.headers.get("CF-Connecting-IP") ?? "";
  const ua = request.headers.get("User-Agent") ?? "";
  const sessionToken = await createSession(env.DB, user.id, ip, ua, now);

  const clearCtx = `__oauth_ctx=; Path=/api/auth/google; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;

  // Compte créé à l'instant : la page d'arrivée présente le Pass, une seule fois.
  if (user.created_at === now) returnTo += `${returnTo.includes("?") ? "&" : "?"}bienvenue=1`;

  const response = new Response(null, {
    status: 302,
    headers: { Location: returnTo, "Cache-Control": "no-store" },
  });
  response.headers.append("Set-Cookie", sessionCookieHeader(sessionToken));
  response.headers.append("Set-Cookie", clearCtx);
  return response;
}

export const onRequest = (ctx: PagesContext): Promise<Response> => handle(ctx.request, ctx.env);
