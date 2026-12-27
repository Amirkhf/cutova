/**
 * Passage obligé de toute l'API : une route ajoutée plus tard est protégée d'office.
 * Écriture : même origine, plus l'en-tête maison qu'un autre site ne peut pas envoyer. Réponse : jamais devinée comme une page.
 */
import { isSameOriginRequest } from "../../edge/auth.ts";
import { json, siteUrl } from "../../edge/http.ts";
import type { PagesContext } from "../../edge/types.ts";

/** Stripe n'a pas d'origine : sa signature est vérifiée par la route. */
const SIGNED = "/api/billing/webhook";
/** Un formulaire et `sendBeacon` ne peuvent pas ajouter d'en-tête : l'origine seule est contrôlée. */
const NO_HEADER = ["/api/auth/verify", "/api/event"];

export async function onRequest({ request, env, next }: PagesContext): Promise<Response> {
  const path = new URL(request.url).pathname.replace(/\/+$/, "");
  if (request.method !== "GET" && request.method !== "HEAD" && path !== SIGNED) {
    if (!isSameOriginRequest(request, siteUrl(env)) || (!NO_HEADER.includes(path) && request.headers.get("X-Cutova") !== "1")) return json({ error: "forbidden" }, 403);
  }
  const res = await next!();
  const out = new Response(res.body, res);
  const defaults = { "X-Content-Type-Options": "nosniff", "Cross-Origin-Resource-Policy": "same-origin", "Strict-Transport-Security": "max-age=31536000; includeSubDomains", "Referrer-Policy": "no-referrer", "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'; sandbox" };
  for (const [name, value] of Object.entries(defaults)) if (!out.headers.has(name)) out.headers.set(name, value);
  return out;
}
