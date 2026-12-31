/** Pass Cutova : paiement par Stripe. Le droit d'accès ne vient que du serveur, jamais d'une valeur envoyée par le navigateur. */
import { sendMagicLinkEmail } from "./auth.ts";
import { recordEvent } from "./event.ts";
import { first, HttpError, json, readBody, readJson, run, signedIn, siteUrl, type Ctx } from "./http.ts";
import { PLANS } from "../src/core/cloud/prix.ts";
import { RateLimiter } from "./ratelimit.ts";
import type { D1Database, EdgeEnv, PagesContext } from "./types.ts";

const ACTIVE = ["active", "trialing"];

export async function isPlus(db: D1Database, userId: string, now: number): Promise<boolean> {
  return (await plusUntil(db, userId, now)) > now;
}
/** Fin de l'accès Plus (Pass, ou ancien abonnement), en Unix ms ; 0 sans accès. */
export async function plusUntil(db: D1Database, userId: string, now: number): Promise<number> {
  const pass = await first<{ until: number | null }>(db, "SELECT MAX(until) AS until FROM passes WHERE user_id = ?", userId);
  const sub = await first<{ status: string; period_end: number }>(db, "SELECT status, period_end FROM subscriptions WHERE user_id = ?", userId);
  const end = Math.max(pass?.until ?? 0, sub && ACTIVE.includes(sub.status) ? sub.period_end : 0);
  return end > now ? end : 0;
}
/** Durées en vente. Le prix payé est toujours celui du serveur, jamais une valeur envoyée. */
export { PLANS };
export const canPay = (env: EdgeEnv): boolean => !!(env.STRIPE_SECRET_KEY && env.STRIPE_WEBHOOK_SECRET);

/** Adresse d'essai : le Pass s'ouvre sans payer. Impossible sur cutova.app, même si la variable y était posée par erreur. */
export const essai = (env: EdgeEnv): boolean => env.ESSAI === "1" && /^https:\/\/[\w-]+\.cutova\.pages\.dev\/?$/.test(env.SITE_URL ?? "");
/** Fin du Pass d'essai, gardée dans un cookie de cette adresse et jamais en base. */
export const essaiUntil = (env: EdgeEnv, request: Request, now: number): number => {
  const end = essai(env) ? Number(/(?:^|;\s*)essai_pass=(\d{13})(?:;|$)/.exec(request.headers.get("Cookie") ?? "")?.[1] ?? 0) : 0;
  return end > now ? end : 0;
};

async function stripe<T>(env: EdgeEnv, path: string, form?: Record<string, string>, method = form ? "POST" : "GET", once = ""): Promise<T> {
  const res = await fetch(`https://api.stripe.com/v1/${path}`, { method, headers: { Authorization: `Bearer ${env.STRIPE_SECRET_KEY}`, ...(form ? { "Content-Type": "application/x-www-form-urlencoded" } : {}), ...(once ? { "Idempotency-Key": once } : {}) }, body: form && new URLSearchParams(form) });
  if (!res.ok) { console.error("stripe", path.split("/")[0], res.status); throw new HttpError(502, "payment_unavailable"); }
  return res.json() as Promise<T>;
}

/** Délai pour changer d'avis : 14 jours après le jour du paiement. */
const WITHDRAW_MS = 15 * 864e5;
/** Dernier Pass payé que la personne peut encore se faire rembourser. */
export const refundable = (db: D1Database, userId: string, now: number): Promise<{ session_id: string; payment_intent: string } | undefined> =>
  first(db, "SELECT session_id, payment_intent FROM passes WHERE user_id = ? AND until > ? AND created_at > ? AND payment_intent <> '' ORDER BY created_at DESC", userId, now, now - WITHDRAW_MS);

const payLimiter = new RateLimiter(20, 3_600_000);
/** /api/billing/checkout et /api/billing/portal : rendent l'adresse de la page de Stripe. Aucun numéro de carte ne passe par Cutova. */
export async function billing(base: Ctx): Promise<Response> {
  if (base.request.method !== "POST") throw new HttpError(405, "method_not_allowed");
  const { user, env, db, path, now } = await signedIn(base);
  if (essai(env) && path[0] === "checkout") {
    const { plan } = await readJson(base.request, 500), days = PLANS[plan === "365" ? "365" : "30"].days;
    const res = json({ essai: true });
    res.headers.append("Set-Cookie", `essai_pass=${now + days * 864e5}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${days * 86400}`);
    return res;
  }
  if (!canPay(env)) throw new HttpError(503, "payment_not_configured");
  if (!payLimiter.allow(user.id, now)) throw new HttpError(429, "too_many");
  const home = `${siteUrl(env)}/${base.url.searchParams.get("lang") === "fr" ? "fr/compte/" : "account/"}`;
  const current = await first<{ customer_id: string }>(db, "SELECT customer_id FROM subscriptions WHERE user_id = ?", user.id);
  if (path[0] === "portal") {
    if (!current) throw new HttpError(404, "not_found");
    const { url } = await stripe<{ url: string }>(env, "billing_portal/sessions", { customer: current.customer_id, return_url: home });
    return json({ url });
  }
  if (path[0] === "withdraw") {
    const fr = (await readJson(base.request, 500)).lang !== "en", pass = await refundable(db, user.id, now);
    if (!pass) throw new HttpError(404, "not_found");
    // Même clé pour une demande répétée : Stripe ne rembourse qu'une fois.
    await stripe(env, "refunds", { payment_intent: pass.payment_intent, reason: "requested_by_customer" }, "POST", `refund-${pass.session_id}`);
    await closePass(db, pass.payment_intent, now);
    // Accusé de réception par e-mail, dès que l'envoi d'e-mails est configuré.
    if (env.RESEND_API_KEY) await withdrawalEmail(env, user.email, fr, now).catch((e: Error) => console.error("e-mail", e.message));
    return json({ ok: true });
  }
  if (path[0] !== "checkout") throw new HttpError(404, "not_found");
  const { plan } = await readJson(base.request, 500);
  if (plan !== "30" && plan !== "365") throw new HttpError(400, "unknown_plan");
  const fr = base.url.searchParams.get("lang") === "fr";
  // Paiement unique : aucun renouvellement, aucune carte gardée.
  const { url } = await stripe<{ url: string }>(env, "checkout/sessions", {
    mode: "payment", locale: fr ? "fr" : "en", "line_items[0][quantity]": "1", "line_items[0][price_data][currency]": "eur", "line_items[0][price_data][unit_amount]": String(PLANS[plan].cents),
    "line_items[0][price_data][product_data][name]": fr ? `Pass Cutova, ${PLANS[plan].days} jours` : `Cutova Pass, ${PLANS[plan].days} days`,
    client_reference_id: user.id, "metadata[user_id]": user.id, "metadata[plan]": plan, customer_email: user.email,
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

function withdrawalEmail(env: EdgeEnv, to: string, fr: boolean, now: number): Promise<void> {
  const at = new Date(now).toLocaleString(fr ? "fr-FR" : "en-GB", { timeZone: "Europe/Paris", dateStyle: "long", timeStyle: "short" });
  return sendMagicLinkEmail(env.RESEND_API_KEY!, to, `${siteUrl(env)}${fr ? "/fr/compte/pass/" : "/account/pass/"}`, fr ? "fr" : "en", fr
    ? { subject: "Votre rétractation est enregistrée", open: "Voir mon compte", intro: `Vous avez renoncé à votre Pass Cutova le ${at}. Vous êtes remboursé en entier, sur la carte utilisée.`, note: "Gardez cet e-mail : il prouve votre demande. Vos fichiers et vos projets restent." }
    : { subject: "Your withdrawal is recorded", open: "See my account", intro: `You withdrew from your Cutova Pass on ${at}. You get a full refund on the card you used.`, note: "Keep this email: it proves your request. Your files and projects stay." });
}

/** Ferme un Pass remboursé, et le compte une seule fois. */
async function closePass(db: D1Database, paymentIntent: string, now: number): Promise<void> {
  if (!(await first(db, "SELECT 1 AS x FROM passes WHERE payment_intent = ? AND until > 0", paymentIntent))) return;
  await run(db, "UPDATE passes SET until = 0 WHERE payment_intent = ?", paymentIntent);
  await count(db, "pass_refunded", now);
}
/** Compteur anonyme : un paiement ne doit jamais échouer à cause de lui. */
const count = (db: D1Database, type: "pass_paid" | "pass_refunded", now: number): Promise<void> => recordEvent(db, { type }, now).catch((e: Error) => console.error("compteur", e.message));

/** Ouvre le Pass d'un paiement, relu chez Stripe. Un Pass acheté avant la fin du précédent s'ajoute à la suite. */
async function openPass(env: EdgeEnv, db: D1Database, id: string, now: number): Promise<void> {
  if (!/^cs_\w+$/.test(id)) return;
  const paid = await stripe<{ payment_status: string; payment_intent?: string; metadata?: { user_id?: string; plan?: string } }>(env, `checkout/sessions/${id}`);
  const plan = PLANS[paid.metadata?.plan as keyof typeof PLANS], userId = paid.metadata?.user_id;
  if (paid.payment_status !== "paid" || !plan || !userId || !(await first(db, "SELECT id FROM users WHERE id = ?", userId))) return;
  if (await first(db, "SELECT 1 AS x FROM passes WHERE session_id = ?", id)) return;
  await run(db, "INSERT INTO passes (session_id, user_id, payment_intent, until, created_at) SELECT ?, ?, ?, MAX(?, COALESCE((SELECT MAX(until) FROM passes WHERE user_id = ?), 0)) + ?, ? ON CONFLICT (session_id) DO NOTHING", id, userId, paid.payment_intent ?? "", now, userId, plan.days * 864e5, now);
  await count(db, "pass_paid", now);
}

/** POST /api/billing/webhook : appelé par Stripe, donc sans cookie ni en-tête maison ; seule la signature compte. */
export async function webhook({ request, env }: PagesContext, now = Date.now()): Promise<Response> {
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  if (!env.DB || !env.STRIPE_WEBHOOK_SECRET || !env.STRIPE_SECRET_KEY) return json({ error: "payment_not_configured" }, 503);
  try {
    const body = new TextDecoder().decode(await readBody(request, 500_000));
    if (!(await validSignature(body, request.headers.get("Stripe-Signature") ?? "", env.STRIPE_WEBHOOK_SECRET, now))) return json({ error: "bad_signature" }, 400);
    const event = JSON.parse(body) as { type: string; data: { object: { id: string; subscription?: string; mode?: string; payment_intent?: string } } };
    if (event.type.startsWith("checkout.session.") && event.data.object.mode === "payment") { await openPass(env, env.DB, event.data.object.id, now); return json({ ok: true }); }
    // Remboursement complet : l'accès acheté s'arrête.
    if (event.type === "charge.refunded" && /^pi_\w+$/.test(event.data.object.payment_intent ?? "")) {
      const paid = await stripe<{ latest_charge?: { refunded?: boolean } }>(env, `payment_intents/${event.data.object.payment_intent}?expand[]=latest_charge`);
      if (paid.latest_charge?.refunded) await closePass(env.DB, event.data.object.payment_intent!, now);
      return json({ ok: true });
    }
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
