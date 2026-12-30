/** Pass et packs : l'accès est décidé par le serveur, un paiement ne compte qu'une fois, le premier pack est offert une seule fois. */
import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { webhook } from "../../edge/billing.ts";
import { onRequest as billing } from "../../functions/api/billing/[[path]].ts";
import { onRequest as me } from "../../functions/api/auth/me.ts";
import { onRequest as packs } from "../../functions/api/packs/[[path]].ts";
import { testEnv } from "./edge-kit.ts";

afterEach(() => vi.unstubAllGlobals());
const SECRET = "whsec_essai", PAY = { STRIPE_SECRET_KEY: "sk_test", STRIPE_WEBHOOK_SECRET: SECRET };
const DAY = 864e5;
const send = (k: ReturnType<typeof testEnv>, type: string, object: object) => {
  const body = JSON.stringify({ type, data: { object } }), at = Math.floor(Date.now() / 1000);
  return webhook({ request: new Request("https://cutova.app/api/billing/webhook", { method: "POST", body, headers: { "Stripe-Signature": `t=${at},v1=${createHmac("sha256", SECRET).update(`${at}.${body}`).digest("hex")}` } }), env: k.env });
};
const profile = async (k: ReturnType<typeof testEnv>, cookie: string) => (await k.call(me, "GET", "/api/auth/me", { cookie })).data;

describe("Pass", () => {
  it("demande un paiement unique au prix du serveur", async () => {
    const k = testEnv(PAY), { user, cookie } = await k.login("a@exemple.fr");
    let sent = new URLSearchParams();
    vi.stubGlobal("fetch", async (_: string, o: RequestInit) => { sent = new URLSearchParams(String(o.body)); return Response.json({ url: "https://checkout.stripe.com/c/1" }); });
    expect((await k.call(billing, "POST", "/api/billing/checkout?lang=fr", { cookie, body: { plan: "30", cents: 1 } })).status).toBe(200);
    expect([sent.get("mode"), sent.get("line_items[0][price_data][unit_amount]"), sent.get("metadata[user_id]")]).toEqual(["payment", "499", user.id]);
    expect((await k.call(billing, "POST", "/api/billing/checkout", { cookie, body: { plan: "gratuit" } })).status).toBe(400);
  });
  it("s'ouvre une fois payé, s'ajoute, ne compte pas deux fois, s'arrête au remboursement", async () => {
    const k = testEnv(PAY), { user, cookie } = await k.login("a@exemple.fr");
    let state = "unpaid", refunded = false;
    vi.stubGlobal("fetch", async (u: string) => Response.json(u.includes("payment_intents") ? { latest_charge: { refunded } } : { payment_status: state, payment_intent: `pi_${u.split("_").pop()}`, metadata: { user_id: user.id, plan: "30" } }));
    const pay = (id: string) => send(k, "checkout.session.completed", { id, mode: "payment" });
    await pay("cs_1"); expect((await profile(k, cookie)).plan).toBe("free");
    state = "paid"; await pay("cs_1"); await pay("cs_1");
    const left = async () => Math.round(((await profile(k, cookie)).until - Date.now()) / DAY);
    expect(await left()).toBe(30);
    await pay("cs_2"); expect(await left()).toBe(60);
    await send(k, "charge.refunded", { id: "ch_1", payment_intent: "pi_2" }); expect(await left()).toBe(60);
    refunded = true; await send(k, "charge.refunded", { id: "ch_1", payment_intent: "pi_2" }); expect(await left()).toBe(30);
  });
});

describe("ouverture d'une suite", () => {
  it("demande un Pass : rien n'est donné en entier ; un accès posé à la main vaut pour sa suite, jusqu'à sa fin", async () => {
    const k = testEnv(), { cookie, user } = await k.login("a@exemple.fr");
    const open = (pack: string) => k.call(packs, "POST", "/api/packs/open", { cookie, body: { pack } });
    expect((await k.call(packs, "POST", "/api/packs/open", { body: { pack: "photo" } })).status).toBe(401);
    expect((await open("inconnu")).status).toBe(400);
    expect((await open("photo")).status).toBe(402);
    expect(k.sql.prepare("SELECT count(*) AS n FROM gifts").get()).toEqual({ n: 0 });
    k.sql.prepare("INSERT INTO gifts (user_id, pack, until) VALUES (?, 'photo', ?)").run(user.id, Date.now() + 864e5);
    expect((await open("photo")).status).toBe(200);
    expect((await open("fete")).status).toBe(402);
    k.sql.prepare("UPDATE gifts SET until = 1").run();
    expect((await open("photo")).status).toBe(402);
    k.plus(user.id);
    expect((await open("fete")).data.by).toBe("plus");
  });
});
