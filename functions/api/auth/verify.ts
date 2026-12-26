/**
 * GET  /api/auth/verify?token=… — page de confirmation (ne consomme PAS le jeton).
 *   Les antivirus/robots qui scannent les liens ne peuvent pas effectuer le POST.
 * POST /api/auth/verify?token=… — consomme atomiquement le jeton, crée la session.
 */
import {
  verifyMagicToken,
  findOrCreateUser,
  createSession,
  sessionCookieHeader,
  isSafeReturnTo,
} from "../../../edge/auth.ts";
import type { EdgeEnv, PagesContext } from "../../../edge/types.ts";

const CSP = "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'";

function confirmPage(tokenRaw: string, returnTo: string): Response {
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
  const html = `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>Se connecter — Cutova</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{font-family:system-ui,sans-serif;background:#f9fafb;display:flex;align-items:center;
       justify-content:center;min-height:100vh;padding:16px}
  .card{background:#fff;border-radius:16px;padding:40px 32px;max-width:400px;width:100%;
        box-shadow:0 4px 24px rgba(0,0,0,.08);text-align:center}
  h1{font-size:20px;font-weight:700;color:#111827;margin-bottom:12px}
  p{font-size:14px;color:#6b7280;margin-bottom:28px;line-height:1.6}
  button{width:100%;padding:13px;background:#4f46e5;color:#fff;border:none;border-radius:10px;
         font-size:15px;font-weight:600;cursor:pointer}
  button:hover{background:#4338ca}
</style>
</head>
<body>
<div class="card">
  <h1>Se connecter à Cutova</h1>
  <p>Cliquez sur le bouton ci-dessous pour confirmer votre connexion.</p>
  <form method="POST" action="/api/auth/verify?token=${esc(encodeURIComponent(tokenRaw))}&amp;returnTo=${esc(encodeURIComponent(returnTo))}">
    <button type="submit">Me connecter</button>
  </form>
</div>
</body>
</html>`;
  return new Response(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": CSP,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

function errorPage(message: string): Response {
  const esc = (s: string) => s.replace(/</g, "&lt;");
  const html = `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>Lien expiré — Cutova</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{font-family:system-ui,sans-serif;background:#f9fafb;display:flex;align-items:center;
       justify-content:center;min-height:100vh;padding:16px}
  .card{background:#fff;border-radius:16px;padding:40px 32px;max-width:400px;width:100%;
        box-shadow:0 4px 24px rgba(0,0,0,.08);text-align:center}
  h1{font-size:20px;font-weight:700;color:#111827;margin-bottom:12px}
  p{font-size:14px;color:#6b7280;margin-bottom:28px;line-height:1.6}
  a{display:inline-block;padding:13px 24px;background:#4f46e5;color:#fff;border-radius:10px;
    font-size:15px;font-weight:600;text-decoration:none}
  a:hover{background:#4338ca}
</style>
</head>
<body>
<div class="card">
  <h1>Lien invalide ou expiré</h1>
  <p>${esc(message)}</p>
  <a href="/">Retour à l'accueil</a>
</div>
</body>
</html>`;
  return new Response(html, {
    status: 400,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": CSP,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

async function handle(request: Request, env: EdgeEnv, now = Date.now()): Promise<Response> {
  if (request.method !== "GET" && request.method !== "POST")
    return new Response(null, { status: 405 });
  if (!env.DB) return new Response("storage not configured", { status: 503 });

  const url = new URL(request.url);
  const tokenRaw = url.searchParams.get("token") ?? "";
  if (!tokenRaw) return errorPage("Le lien est incomplet. Redemandez un lien de connexion.");

  const returnToRaw = url.searchParams.get("returnTo") ?? "/";
  const returnTo = isSafeReturnTo(returnToRaw) ? returnToRaw : "/";

  // GET : affiche la page de confirmation sans toucher au jeton
  if (request.method === "GET") return confirmPage(tokenRaw, returnTo);

  // POST : consomme le jeton (atomique), crée la session
  let email: string;
  try {
    email = await verifyMagicToken(env.DB, tokenRaw, now);
  } catch {
    return errorPage("Ce lien de connexion est invalide, déjà utilisé ou expiré. Redemandez un lien.");
  }

  const user = await findOrCreateUser(env.DB, email, now);
  const ip = request.headers.get("CF-Connecting-IP") ?? "";
  const ua = request.headers.get("User-Agent") ?? "";
  const sessionToken = await createSession(env.DB, user.id, ip, ua, now);

  return new Response(null, {
    status: 302,
    headers: {
      Location: returnTo,
      "Set-Cookie": sessionCookieHeader(sessionToken),
      "Cache-Control": "no-store",
    },
  });
}

export const onRequest = (ctx: PagesContext): Promise<Response> => handle(ctx.request, ctx.env);
