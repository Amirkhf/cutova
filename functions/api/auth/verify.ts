/** GET /api/auth/verify?token=… — vérifie un magic link et crée une session. */
import {
  verifyMagicToken,
  findOrCreateUser,
  createSession,
  sessionCookieHeader,
} from "../../../edge/auth.ts";
import type { EdgeEnv, PagesContext } from "../../../edge/types.ts";

function isSameOrigin(url: string, siteUrl: string): boolean {
  try {
    const target = new URL(url);
    const site = new URL(siteUrl);
    return target.origin === site.origin;
  } catch {
    return false;
  }
}

async function handle(request: Request, env: EdgeEnv, now = Date.now()): Promise<Response> {
  if (request.method !== "GET") return new Response(null, { status: 405 });
  if (!env.DB) return new Response("storage not configured", { status: 503 });

  const url = new URL(request.url);
  const tokenRaw = url.searchParams.get("token") ?? "";

  if (!tokenRaw) return new Response("missing token", { status: 400 });

  let email: string;
  try {
    email = await verifyMagicToken(env.DB, tokenRaw, now);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "invalid";
    return new Response(`Token ${msg}`, { status: 400 });
  }

  const user = await findOrCreateUser(env.DB, email, now);
  const ip = request.headers.get("CF-Connecting-IP") ?? "";
  const ua = request.headers.get("User-Agent") ?? "";
  const sessionToken = await createSession(env.DB, user.id, ip, ua, now);

  const siteUrl = (env.SITE_URL ?? "https://cutova.app").replace(/\/$/, "");
  const returnTo = url.searchParams.get("returnTo") ?? "/";
  const redirectTo = isSameOrigin(siteUrl + returnTo, siteUrl) ? returnTo : "/";

  return new Response(null, {
    status: 302,
    headers: {
      Location: redirectTo,
      "Set-Cookie": sessionCookieHeader(sessionToken),
      "Cache-Control": "no-store",
    },
  });
}

export const onRequest = (ctx: PagesContext): Promise<Response> => handle(ctx.request, ctx.env);
