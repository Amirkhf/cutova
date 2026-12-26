/** GET /api/auth/google/callback — callback OAuth 2.0 Google. */
import {
  findOrCreateUser,
  createSession,
  sessionCookieHeader,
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
  const stateCookie = parseCookie(request.headers.get("Cookie"), "__oauth_state");

  if (!code || !stateParam || !stateCookie || stateParam !== stateCookie) {
    return new Response("state mismatch", { status: 400 });
  }

  let returnTo = "/";
  try {
    const payload = JSON.parse(atob(stateParam)) as { returnTo?: string };
    if (typeof payload.returnTo === "string" && payload.returnTo.startsWith("/")) {
      returnTo = payload.returnTo;
    }
  } catch {
    // ignore malformed state
  }

  const siteUrl = (env.SITE_URL ?? "https://cutova.app").replace(/\/$/, "");
  const redirectUri = `${siteUrl}/api/auth/google/callback`;

  // Échange le code contre des tokens
  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });

  if (!tokenRes.ok) return new Response("token exchange failed", { status: 502 });
  const tokens = (await tokenRes.json()) as { access_token?: string };
  if (!tokens.access_token) return new Response("no access token", { status: 502 });

  // Récupère l'email de l'utilisateur
  const profileRes = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
  });
  if (!profileRes.ok) return new Response("userinfo failed", { status: 502 });
  const profile = (await profileRes.json()) as { email?: string; name?: string };
  if (!profile.email) return new Response("no email from Google", { status: 502 });

  const email = profile.email.trim().toLowerCase();
  const user = await findOrCreateUser(env.DB, email, now);

  // Met à jour le nom si disponible et vide
  if (profile.name && !user.name) {
    await env.DB.prepare("UPDATE users SET name = ?, updated_at = ? WHERE id = ?")
      .bind(profile.name, now, user.id)
      .run();
  }

  const ip = request.headers.get("CF-Connecting-IP") ?? "";
  const ua = request.headers.get("User-Agent") ?? "";
  const sessionToken = await createSession(env.DB, user.id, ip, ua, now);

  const clearState = `__oauth_state=; Path=/api/auth/google; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;

  const response = new Response(null, {
    status: 302,
    headers: { Location: returnTo, "Cache-Control": "no-store" },
  });
  response.headers.append("Set-Cookie", sessionCookieHeader(sessionToken));
  response.headers.append("Set-Cookie", clearState);
  return response;
}

export const onRequest = (ctx: PagesContext): Promise<Response> => handle(ctx.request, ctx.env);
