/** Paiement, réécriture par IA et photos : rien ne dépend de ce que le navigateur affirme. */
import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { check, cleanInput } from "../../edge/ai-cv.ts";
import { validSignature, webhook } from "../../edge/billing.ts";
import { allowedImage, commonsFile, photos } from "../../edge/photos.ts";
import { onRequest as ai } from "../../functions/api/ai/[[path]].ts";
import { onRequest as meRoute } from "../../functions/api/auth/me.ts";
import { onRequest as billing } from "../../functions/api/billing/[[path]].ts";
import { testEnv } from "./edge-kit.ts";

afterEach(() => vi.unstubAllGlobals());

const SECRET = "whsec_essai";
const sign = (body: string, at = Math.floor(Date.now() / 1000), secret = SECRET) => `t=${at},v1=${createHmac("sha256", secret).update(`${at}.${body}`).digest("hex")}`;
const PAY = { STRIPE_SECRET_KEY: "sk_test", STRIPE_WEBHOOK_SECRET: SECRET };

describe("signature Stripe", () => {
  it("accepte la bonne, refuse les autres", async () => {
    const now = Date.now();
    expect(await validSignature("{}", sign("{}"), SECRET, now)).toBe(true);
    expect(await validSignature('{"a":1}', sign("{}"), SECRET, now)).toBe(false);
    expect(await validSignature("{}", sign("{}", undefined, "autre"), SECRET, now)).toBe(false);
    expect(await validSignature("{}", sign("{}", Math.floor(now / 1000) - 600), SECRET, now)).toBe(false);
    expect(await validSignature("{}", "", SECRET, now)).toBe(false);
  });
});

describe("abonnement", () => {
  const send = async (k: ReturnType<typeof testEnv>, event: object, signature?: string) => {
    const body = JSON.stringify(event);
    return webhook({ request: new Request("https://cutova.app/api/billing/webhook", { method: "POST", body, headers: { "Stripe-Signature": signature ?? sign(body) } }), env: k.env });
  };
  const remote = (sub: object) => vi.stubGlobal("fetch", async () => Response.json(sub));
  const status = (k: ReturnType<typeof testEnv>) => k.sql.prepare("SELECT subscription_id, status FROM subscriptions").all().map((r) => ({ ...r }));

  it("n'ouvre la formule que sur un message signé, avec l'état relu chez Stripe", async () => {
    const k = testEnv(PAY);
    const { user } = await k.login("a@exemple.fr");
    remote({ id: "sub_1", customer: "cus_1", status: "active", metadata: { user_id: user.id }, items: { data: [{ current_period_end: Date.now() / 1000 + 1000 }] } });
    const event = { type: "customer.subscription.updated", data: { object: { id: "sub_1", status: "canceled" } } };
    expect((await send(k, event, "t=1,v1=00")).status).toBe(400);
    expect(status(k)).toEqual([]);
    expect((await send(k, event)).status).toBe(200);
    expect(status(k)).toEqual([{ subscription_id: "sub_1", status: "active" }]);
  });
  it("la fin d'un ancien abonnement ne coupe pas le nouveau", async () => {
    const k = testEnv(PAY);
    const { user } = await k.login("a@exemple.fr");
    const sub = (id: string, s: string) => remote({ id, customer: "cus_1", status: s, current_period_end: Date.now() / 1000 + 1000, metadata: { user_id: user.id } });
    sub("sub_new", "active");
    await send(k, { type: "checkout.session.completed", data: { object: { id: "cs_1", subscription: "sub_new" } } });
    sub("sub_old", "canceled");
    await send(k, { type: "customer.subscription.deleted", data: { object: { id: "sub_old" } } });
    expect(status(k)).toEqual([{ subscription_id: "sub_new", status: "active" }]);
  });
  it("le paiement s'ouvre pour le compte connecté, jamais pour un autre", async () => {
    const k = testEnv(PAY);
    const { user, cookie } = await k.login("a@exemple.fr");
    let sent = "";
    vi.stubGlobal("fetch", async (_: string, o: RequestInit) => { sent = String(o.body); return Response.json({ url: "https://checkout.stripe.com/c/1" }); });
    expect((await k.call(billing, "POST", "/api/billing/checkout?user=autre", { cookie, body: { plan: "30", user_id: "autre" } })).data.url).toContain("stripe.com");
    expect(sent).toContain(`client_reference_id=${user.id}`);
    expect((await k.call(billing, "POST", "/api/billing/checkout", {})).status).toBe(401);
  });
  it("adresse d'essai : le Pass s'ouvre sans payer, sans rien écrire en base, et jamais sur cutova.app", async () => {
    const pay = async (vars: Record<string, string>) => {
      const k = testEnv(vars);
      const { cookie } = await k.login("a@exemple.fr");
      const site = vars.SITE_URL!;
      const send = (path: string, method: string, c: string) => new Request(`${site}/api/${path}`, { method, headers: { Cookie: c, Origin: site, "X-Cutova": "1", "Content-Type": "application/json" }, ...(method === "POST" && { body: '{"plan":"30"}' }) });
      const res = await billing({ request: send("billing/checkout", "POST", cookie), env: k.env, params: { path: ["checkout"] } } as never);
      const pass = (res.headers.get("Set-Cookie") ?? "").split(";")[0];
      const who = (c: string) => meRoute({ request: send("auth/me", "GET", c), env: k.env } as never).then((r) => r.json()) as Promise<{ plan: string }>;
      return { status: res.status, plan: (await who(`${cookie}; ${pass || `essai_pass=${Date.now() + 1e9}`}`)).plan, without: (await who(cookie)).plan, rows: k.sql.prepare("SELECT COUNT(*) AS n FROM passes").get()?.n };
    };
    expect(await pay({ ESSAI: "1", SITE_URL: "https://essai-packs.cutova.pages.dev" })).toEqual({ status: 200, plan: "plus", without: "free", rows: 0 });
    expect(await pay({ ESSAI: "1", SITE_URL: "https://cutova.app" })).toMatchObject({ status: 503, plan: "free" });
    expect(await pay({ SITE_URL: "https://essai-packs.cutova.pages.dev" })).toMatchObject({ status: 503, plan: "free" });
  });
  it("rétractation : remboursé une fois, dans les 14 jours, et seulement son propre Pass", async () => {
    const k = testEnv(PAY), now = Date.now(), sent: [string, RequestInit][] = [];
    const { user, cookie } = await k.login("a@exemple.fr"), other = await k.login("b@exemple.fr");
    const pass = (id: string, who: string, age: number) => k.sql.prepare("INSERT INTO passes VALUES (?, ?, ?, ?, ?)").run(`cs_${id}`, who, `pi_${id}`, now + 1e9, now - age * 864e5);
    pass("vieux", user.id, 20);
    vi.stubGlobal("fetch", async (u: string, o: RequestInit) => { sent.push([u, o]); return Response.json({ id: "re_1" }); });
    const ask = (c: string) => k.call(billing, "POST", "/api/billing/withdraw", { cookie: c, body: { lang: "fr" } });
    expect((await ask(cookie)).status).toBe(404);
    pass("neuf", user.id, 2);
    expect((await ask(other.cookie)).status).toBe(404);
    expect(sent).toHaveLength(0);
    expect((await ask(cookie)).status).toBe(200);
    expect(sent[0]![0]).toContain("/refunds");
    expect(String(sent[0]![1].body)).toContain("payment_intent=pi_neuf");
    expect((await ask(cookie)).status).toBe(404);
    expect(sent).toHaveLength(1);
    expect(k.sql.prepare("SELECT until FROM passes WHERE payment_intent = 'pi_neuf'").get()?.until).toBe(0);
    expect(k.sql.prepare("SELECT count FROM visit_events WHERE type = 'pass_refunded'").get()?.count).toBe(1);
  });
  it("sans clés, le paiement est fermé", async () => {
    const k = testEnv();
    const { cookie } = await k.login("a@exemple.fr");
    expect((await k.call(billing, "POST", "/api/billing/checkout", { cookie })).status).toBe(503);
  });
});

const CV = cleanInput({ titre: "Vendeuse", profil: "Trois ans en boutique.", skills: "Vente, Excel", exp: [{ a: "Vendeuse", b: "Maison Alba", c: "2021 à 2023", d: "Caisse\nConseil à 40 clients par jour" }] });

describe("réécriture de CV", () => {
  it("retire une compétence inventée et signale chiffres et noms ajoutés", () => {
    const out = check(CV, { titre: "Conseillère de vente", profil: "Trois ans en boutique avec Salesforce.", skills: ["Vente", "Excel", "Python"], exp: [{ i: 0, taches: ["Conseil à 40 clients par jour", "Hausse des ventes de 25 %"] }, { i: 7, taches: ["poste inventé"] }] });
    expect(out.skills).toEqual(["Vente", "Excel"]);
    expect(out.unsure).toEqual(expect.arrayContaining(["Python", "25", "Salesforce"]));
    expect(out.unsure).not.toContain("40");
    expect(out.exp).toHaveLength(1);
  });
  it("ne casse pas sur une réponse vide ou fausse", () => {
    expect(check(CV, {})).toEqual({ titre: "", profil: "", skills: [], exp: [], unsure: [] });
    expect(check(CV, { skills: "x", exp: [null, { i: "a" }] }).exp).toEqual([]);
  });
  const ad = "Boutique de vêtements cherche une conseillère de vente. Accueil, caisse et mise en rayon.";
  it("demande la formule Plus, compte les demandes et n'envoie ni nom ni coordonnées", async () => {
    const k = testEnv({ AI_API_KEY: "k" });
    const { user, cookie } = await k.login("a@exemple.fr");
    const ask = () => k.call(ai, "POST", "/api/ai/cv", { cookie, body: { ad, lang: "fr", cv: { ...CV, nom: "Martin", email: "secret@exemple.fr", photo: "data:" } } });
    expect((await ask()).status).toBe(402);
    k.plus(user.id);
    let sent = "";
    vi.stubGlobal("fetch", async (_: string, o: RequestInit) => { sent = String(o.body); return Response.json({ content: [{ type: "tool_use", input: { titre: "Conseillère", profil: "", skills: ["Vente"], exp: [] } }] }); });
    expect((await ask()).data.skills).toEqual(["Vente"]);
    expect(sent).not.toMatch(/secret@exemple|Martin/);
    k.sql.prepare("UPDATE ai_usage SET count = 200").run();
    expect((await ask()).status).toBe(429);
  });
  it("une panne ne coûte pas une demande", async () => {
    const k = testEnv({ AI_API_KEY: "k" });
    const { user, cookie } = await k.login("a@exemple.fr");
    k.plus(user.id);
    vi.stubGlobal("fetch", async () => new Response("", { status: 500 }));
    expect((await k.call(ai, "POST", "/api/ai/cv", { cookie, body: { ad, cv: CV } })).status).toBe(502);
    expect(k.sql.prepare("SELECT count FROM ai_usage").get()?.count).toBe(0);
  });
});

describe("photos libres", () => {
  it("ne va chercher que chez les hébergeurs prévus", () => {
    expect(allowedImage("https://live.staticflickr.com/1/2.jpg")).not.toBeNull();
    for (const bad of ["http://live.staticflickr.com/a.jpg", "https://169.254.169.254/latest", "https://live.staticflickr.com.pirate.example/a.jpg", "https://localhost/a", "https://x@live.staticflickr.com/a", "https://live.staticflickr.com:8080/a", "file:///etc/passwd", "pas une adresse"]) expect([bad, allowedImage(bad)]).toEqual([bad, null]);
  });
  const get = (path: string) => photos({ request: new Request(`https://cutova.app/api/photos${path}`), env: {}, params: { path: path.split("?")[0].split("/").filter(Boolean) } });
  const ID = "8dac0234-5511-43f8-bcc7-0c6c0c41c83d";
  it("rend les photos du domaine public, filtre le reste", async () => {
    vi.stubGlobal("fetch", async (u: string) => { expect(u).toContain("license=cc0,pdm"); return Response.json({ results: [{ id: ID, title: "Mer", url: "https://live.staticflickr.com/1.jpg", license: "cc0" }, { id: ID, url: "https://inconnu.example/1.jpg", license: "cc0" }] }); });
    expect(((await (await get("?q=mer")).json()) as { photos: unknown[] }).photos).toHaveLength(1);
  });
  it("passe par Wikimedia Commons quand Openverse refuse, en CC0 seulement", async () => {
    const page = (n: number, license: string) => ({ index: n, title: `File:Plage ${n}.jpg`, imageinfo: [{ url: `https://upload.wikimedia.org/wikipedia/commons/a/ab/Plage_${n}.jpg`, width: 4000, height: 3000, mime: "image/jpeg", extmetadata: { License: { value: license }, Artist: { value: "<a href='x'>Léa</a>" } } }] });
    const seen: string[] = [];
    vi.stubGlobal("fetch", async (u: string | URL) => { seen.push(String(u)); return String(u).includes("api.openverse") ? new Response("", { status: 429 }) : String(u).includes("api.php") ? Response.json({ query: { pages: { 2: page(2, "cc-by-sa-4.0"), 1: page(1, "cc0") } } }) : new Response("x", { headers: { "Content-Type": "image/jpeg" } }); });
    const { photos: list } = (await (await get("?q=plage")).json()) as { photos: { id: string; title: string; by: string }[] };
    expect(list).toMatchObject([{ title: "Plage 1", by: "Léa" }]);
    expect((await get(`/thumb/${list[0].id}`)).status).toBe(200);
    expect(seen.at(-1)).toBe("https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Plage_1.jpg/330px-Plage_1.jpg");
    expect((await get(`/full/${list[0].id}`)).status).toBe(200);
    expect(seen.at(-1)).toBe("https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Plage_1.jpg/1920px-Plage_1.jpg");
  });
  it("refuse un identifiant Commons fabriqué", () => {
    const id = (s: string) => `c${btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")}`;
    expect(commonsFile(id("0a/ab/ok.jpg"), false)?.href).toBe("https://upload.wikimedia.org/wikipedia/commons/a/ab/ok.jpg");
    for (const bad of ["0../../../x.jpg", "0a/ab/x.svg", "0a/ab/x?y.jpg", "https://pirate.example/x.jpg", "0a/ab/c/d.jpg"]) expect(commonsFile(id(bad), false)).toBeNull();
  });
  it("refuse un fichier qui n'est pas une image, une redirection et une licence non libre", async () => {
    const full = async (license: string, res: Response) => { vi.stubGlobal("fetch", async (u: string | URL) => (String(u).includes("api.openverse") ? Response.json({ id: ID, url: "https://live.staticflickr.com/1.jpg", license }) : res)); return (await get(`/full/${ID}`)).status; };
    expect(await full("cc0", new Response("x", { headers: { "Content-Type": "image/jpeg" } }))).toBe(200);
    expect(await full("cc0", new Response("<script>", { headers: { "Content-Type": "text/html" } }))).toBe(502);
    expect(await full("cc0", new Response(null, { status: 302, headers: { Location: "http://169.254.169.254" } }))).toBe(502);
    expect(await full("by-nc", new Response("x", { headers: { "Content-Type": "image/jpeg" } }))).toBe(404);
    expect((await get("/full/../../etc")).status).toBe(404);
  });
});
