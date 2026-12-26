/** GET /api/auth/google — démarre le flux OAuth 2.0 Google. */
import { generateToken } from "../../../edge/auth.ts";
import type { EdgeEnv, PagesContext } from "../../../edge/types.ts";

async function handle(request: Request, env: EdgeEnv): Promise<Response> {
  if (request.method !== "GET") return new Response(null, { status: 405 });
  if (!env.GOOGLE_CLIENT_ID) return new Response("Google OAuth not configured", { status: 503 });

  const url = new URL(request.url);
  const returnTo = url.searchParams.get("returnTo") ?? "/";
  const siteUrl = (env.SITE_URL ?? "https://cutova.app").replace(/\/$/, "");

  const stateRaw = await generateToken();
  const statePayload = JSON.stringify({ nonce: stateRaw, returnTo });
  const stateEncoded = btoa(statePayload);

  const redirectUri = `${siteUrl}/api/auth/google/callback`;
  const googleUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  googleUrl.searchParams.set("client_id", env.GOOGLE_CLIENT_ID);
  googleUrl.searchParams.set("redirect_uri", redirectUri);
  googleUrl.searchParams.set("response_type", "code");
  googleUrl.searchParams.set("scope", "openid email profile");
  googleUrl.searchParams.set("state", stateEncoded);
  googleUrl.searchParams.set("access_type", "online");
  googleUrl.searchParams.set("prompt", "select_account");

  return new Response(null, {
    status: 302,
    headers: {
      Location: googleUrl.toString(),
      // Cookie HttpOnly pour vérifier le state au callback (10 min)
      "Set-Cookie": `__oauth_state=${encodeURIComponent(stateEncoded)}; Path=/api/auth/google; HttpOnly; Secure; SameSite=Lax; Max-Age=600`,
      "Cache-Control": "no-store",
    },
  });
}

export const onRequest = (ctx: PagesContext): Promise<Response> => handle(ctx.request, ctx.env);
