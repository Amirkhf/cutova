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
  isSameOriginRequest,
} from "../../../edge/auth.ts";
import type { EdgeEnv, PagesContext } from "../../../edge/types.ts";

const CSP = "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'";
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

type Lang = "fr" | "en";
const T = {
  fr: { title: "Se connecter à Cutova", ask: "Un clic et vous retrouvez vos projets.", go: "Me connecter", bad: "Ce lien ne fonctionne plus", why: "Il a déjà servi, ou il a plus de 15 minutes. Demandez-en un nouveau.", home: "Retour à l'accueil" },
  en: { title: "Sign in to Cutova", ask: "One click and your projects are back.", go: "Sign me in", bad: "This link no longer works", why: "It was already used, or it is over 15 minutes old. Ask for a new one.", home: "Back to home" },
};

function page(status: number, lang: Lang, title: string, body: string): Response {
  const html = `<!DOCTYPE html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${title}</title>
<style>*{box-sizing:border-box;margin:0}body{display:grid;place-items:center;min-height:100vh;padding:20px;background:#f4f5e6;color:#131113;font:16px/1.5 system-ui,sans-serif}main{width:100%;max-width:420px;padding:38px 32px;border-radius:22px;background:#fefefb;text-align:center}h1{margin-bottom:8px;font-size:24px;letter-spacing:-.03em}p{margin-bottom:24px;color:#565e50}button,a{display:block;width:100%;padding:14px;border:0;border-radius:12px;background:#131113;color:#fefefb;font:700 16px system-ui,sans-serif;text-decoration:none;cursor:pointer}</style></head><body><main><h1>${title}</h1>${body}</main></body></html>`;
  return new Response(html, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Content-Security-Policy": CSP, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "same-origin" } });
}
const confirmPage = (tokenRaw: string, returnTo: string, lang: Lang): Response =>
  page(200, lang, T[lang].title, `<p>${T[lang].ask}</p><form method="POST" action="/api/auth/verify?token=${esc(encodeURIComponent(tokenRaw))}&amp;returnTo=${esc(encodeURIComponent(returnTo))}"><button type="submit">${T[lang].go}</button></form>`);
const errorPage = (lang: Lang): Response => page(400, lang, T[lang].bad, `<p>${T[lang].why}</p><a href="${lang === "fr" ? "/fr/" : "/"}">${T[lang].home}</a>`);

async function handle(request: Request, env: EdgeEnv, now = Date.now()): Promise<Response> {
  if (request.method !== "GET" && request.method !== "POST")
    return new Response(null, { status: 405 });
  if (!env.DB) return new Response("storage not configured", { status: 503 });

  const url = new URL(request.url);
  const tokenRaw = url.searchParams.get("token") ?? "";
  const returnToRaw = url.searchParams.get("returnTo") ?? "/";
  const returnTo = isSafeReturnTo(returnToRaw) ? returnToRaw : "/";
  const lang: Lang = returnTo.startsWith("/fr") || returnTo === "/" ? "fr" : "en";
  if (!tokenRaw) return errorPage(lang);

  // GET : affiche la page de confirmation sans toucher au jeton
  if (request.method === "GET") return confirmPage(tokenRaw, returnTo, lang);

  // Un autre site ne peut pas connecter quelqu'un à un compte qui n'est pas le sien.
  if (!isSameOriginRequest(request, env.SITE_URL ?? "https://cutova.app")) return new Response(null, { status: 403 });

  // POST : consomme le jeton (atomique), crée la session
  let email: string;
  try {
    email = await verifyMagicToken(env.DB, tokenRaw, now);
  } catch {
    return errorPage(lang);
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
