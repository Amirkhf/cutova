/** Cutova Plus : paiement par Stripe. Le droit d'accès ne vient que du serveur, jamais d'une valeur envoyée par le navigateur. */
import { first, HttpError, json, readBody, run, signedIn, siteUrl, type Ctx } from "./http.ts";
import { RateLimiter } from "./ratelimit.ts";
import type { D1Database, EdgeEnv, PagesContext } from "./types.ts";

const ACTIVE = ["active", "trialing"];

export async function isPlus(db: D1Database, userId: string, now: number): Promise<boolean> {
  const row = await first<{ status: string; period_end: number }>(db, "SELECT status, period_end FROM subscriptions WHERE user_id = ?", userId);
  return !!row && ACTIVE.includes(row.status) && row.period_end > now;
}
export const canPay = (env: EdgeEnv): boolean => !!(env.STRIPE_SECRET_KEY && env.STRIPE_PRICE_ID && env.STRIPE_WEBHOOK_SECRET && env.PLUS_PRICE_LABEL);

async function stripe<T>(env: EdgeEnv, path: string, form?: Record<string, string>, method = form ? "POST" : "GET"): Promise<T> {
  const res = await fetch(`https://api.stripe.com/v1/${path}`, { method, headers: { Authorization: `Bearer ${env.STRIPE_SECRET_KEY}`, ...(form ? { "Content-Type": "application/x-www-form-urlencoded" } : {}) }, body: form && new URLSearchParams(form) });
  if (!res.ok) { console.error("stripe", path.split("/")[0], res.status); throw new HttpError(502, "payment_unavailable"); }
  return res.json() as Promise<T>;
}

const payLimiter = new RateLimiter(20, 3_600_000);
/** /api/billing/checkout et /api/billing/portal : rendent l'adresse de la page de Stripe. Aucun numéro de carte ne passe par Cutova. */
export async function billing(base: Ctx): Promise<Response> {
  if (base.request.method !== "POST") throw new HttpError(405, "method_not_allowed");
  const { user, env, db, plus, path, now } = await signedIn(base);
  if (!canPay(env)) throw new HttpError(503, "payment_not_configured");
  if (!payLimiter.allow(user.id, now)) throw new HttpError(429, "too_many");
  const home = `${siteUrl(env)}/${base.url.searchParams.get("lang") === "fr" ? "fr/compte/" : "account/"}`;
  const current = await first<{ customer_id: string }>(db, "SELECT customer_id FROM subscriptions WHERE user_id = ?", user.id);
  if (path[0] === "portal") {
    if (!current) throw new HttpError(404, "not_found");
    const { url } = await stripe<{ url: string }>(env, "billing_portal/sessions", { customer: current.customer_id, return_url: home });
    return json({ url });
  }
  if (path[0] !== "checkout") throw new HttpError(404, "not_found");
  if (plus) throw new HttpError(409, "already_plus");
  const { url } = await stripe<{ url: string }>(env, "checkout/sessions", {
    mode: "subscription", "line_items[0][price]": env.STRIPE_PRICE_ID!, "line_items[0][quantity]": "1",
    client_reference_id: user.id, "subscription_data[metadata][user_id]": user.id,
    ...(current ? { customer: current.customer_id } : { customer_email: user.email }),
    success_url: `${home}?plus=ok`, cancel_url: home,
  });
  return json({ url });
}

/** Vérifie la signature de Stripe (HMAC SHA-256, cinq minutes de tolérance) en temps constant. */
export async function validSignature(body: string, header: string, secret: string, now: number): Promise<boolean> {
  const parts = header.split(",").map((p) => p.trim().split("="));
  const at = Number(parts.find(([k]) => k === "t")?.[1]);
  if (!at || Math.abs(now / 1000 - at) > 300) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  for (const [k, hex = ""] of parts) {
    if (k !== "v1" || !/^[\da-f]{64}$/.test(hex)) continue;
    const bytes = Uint8Array.from(hex.match(/../g)!, (h) => parseInt(h, 16));
    if (await crypto.subtle.verify("HMAC", key, bytes, new TextEncoder().encode(`${at}.${body}`))) return true;
  }
  return false;
}

interface Subscription { id: string; customer: string; status: string; current_period_end?: number; metadata?: { user_id?: string }; items?: { data: { current_period_end?: number }[] } }

/** POST /api/billing/webhook : appelé par Stripe, donc sans cookie ni en-tête maison ; seule la signature compte. */
export async function webhook({ request, env }: PagesContext, now = Date.now()): Promise<Response> {
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  if (!env.DB || !env.STRIPE_WEBHOOK_SECRET || !env.STRIPE_SECRET_KEY) return json({ error: "payment_not_configured" }, 503);
  try {
    const body = new TextDecoder().decode(await readBody(request, 500_000));
    if (!(await validSignature(body, request.headers.get("Stripe-Signature") ?? "", env.STRIPE_WEBHOOK_SECRET, now))) return json({ error: "bad_signature" }, 400);
    const event = JSON.parse(body) as { type: string; data: { object: { id: string; subscription?: string } } };
    const id = event.type === "checkout.session.completed" ? event.data.object.subscription : event.type.startsWith("customer.subscription.") ? event.data.object.id : undefined;
    if (!id || !/^sub_\w+$/.test(id)) return json({ ok: true });
    // Les messages peuvent arriver en double ou dans le désordre : on relit toujours l'état réel chez Stripe.
    const sub = await stripe<Subscription>(env, `subscriptions/${id}`);
    const userId = sub.metadata?.user_id;
    const end = sub.current_period_end ?? sub.items?.data[0]?.current_period_end ?? 0;
    if (userId && (await first(env.DB, "SELECT id FROM users WHERE id = ?", userId))) {
      // L'annulation d'un ancien abonnement ne doit pas couper le nouveau.
      await run(env.DB, "INSERT INTO subscriptions (user_id, customer_id, subscription_id, status, period_end, updated_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (user_id) DO UPDATE SET customer_id = excluded.customer_id, subscription_id = excluded.subscription_id, status = excluded.status, period_end = excluded.period_end, updated_at = excluded.updated_at WHERE subscriptions.subscription_id = excluded.subscription_id OR excluded.status IN ('active', 'trialing')",
        userId, sub.customer, sub.id, sub.status, end * 1000 + 2 * 864e5, now);
    }
    return json({ ok: true });
  } catch (error) {
    // Une réponse en erreur demande à Stripe de réessayer plus tard.
    console.error("webhook", (error as Error).message);
    return json({ error: "server" }, 500);
  }
}

/** Avant d'effacer un compte : l'abonnement s'arrête, sinon la personne continuerait à payer. */
export async function cancelPlan(db: D1Database, env: EdgeEnv, userId: string): Promise<void> {
  const row = await first<{ subscription_id: string; status: string }>(db, "SELECT subscription_id, status FROM subscriptions WHERE user_id = ?", userId);
  if (row && !["canceled", "incomplete_expired"].includes(row.status)) await stripe(env, `subscriptions/${row.subscription_id}`, undefined, "DELETE");
}
