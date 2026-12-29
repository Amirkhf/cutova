/** GET /api/auth/google — démarre le flux OAuth 2.0 Google avec PKCE (S256). */
import { generateToken, sha256Base64url, isSafeReturnTo } from "../../../edge/auth.ts";
import type { EdgeEnv, PagesContext } from "../../../edge/types.ts";

async function handle(request: Request, env: EdgeEnv): Promise<Response> {
  // Le formulaire de connexion demande d'abord si Google est configuré (HEAD) : sinon le bouton reste caché.
  if (request.method === "HEAD") return new Response(null, { status: env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET ? 204 : 503 });
  if (request.method !== "GET") return new Response(null, { status: 405 });
  if (!env.GOOGLE_CLIENT_ID) return new Response("Google OAuth not configured", { status: 503 });

  const url = new URL(request.url);
  const returnToRaw = url.searchParams.get("returnTo") ?? "/";
  const returnTo = isSafeReturnTo(returnToRaw) ? returnToRaw : "/";
  const siteUrl = (env.SITE_URL ?? "https://cutova.app").replace(/\/$/, "");

  const stateNonce = await generateToken();
  const codeVerifier = await generateToken(); // PKCE code_verifier
  const codeChallenge = await sha256Base64url(codeVerifier); // S256

  // state = nonce + returnTo (signé implicitement par le cookie)
  // btoa n'accepte pas les accents.
  const statePayload = JSON.stringify({ nonce: stateNonce, returnTo: returnTo.replace(/[^\x20-\x7e]+/g, encodeURIComponent) });
  const stateEncoded = btoa(statePayload);

  // Le code_verifier et le state sont stockés dans le même cookie sécurisé
  const cookiePayload = JSON.stringify({ state: stateEncoded, codeVerifier, link: url.searchParams.get("link") === "1" });
  const cookieValue = btoa(cookiePayload);

  const redirectUri = `${siteUrl}/api/auth/google/callback`;
  const googleUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  googleUrl.searchParams.set("client_id", env.GOOGLE_CLIENT_ID);
  googleUrl.searchParams.set("redirect_uri", redirectUri);
  googleUrl.searchParams.set("response_type", "code");
  googleUrl.searchParams.set("scope", "openid email profile");
  googleUrl.searchParams.set("state", stateEncoded);
  googleUrl.searchParams.set("code_challenge", codeChallenge);
  googleUrl.searchParams.set("code_challenge_method", "S256");
  googleUrl.searchParams.set("access_type", "online");
  googleUrl.searchParams.set("prompt", "select_account");

  return new Response(null, {
    status: 302,
    headers: {
      Location: googleUrl.toString(),
      "Set-Cookie": `__oauth_ctx=${encodeURIComponent(cookieValue)}; Path=/api/auth/google; HttpOnly; Secure; SameSite=Lax; Max-Age=600`,
      "Cache-Control": "no-store",
    },
  });
}

export const onRequest = (ctx: PagesContext): Promise<Response> => handle(ctx.request, ctx.env);
