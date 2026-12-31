/** Réglages du compte : préférences, photo, changement d'adresse, Google relié. Vraie base SQLite, faux Resend et faux Google. */
import { afterEach, expect, test, vi } from "vitest";
import { onRequest as email } from "../../functions/api/auth/email.ts";
import { onRequest as erase } from "../../functions/api/auth/delete.ts";
import { onRequest as google } from "../../functions/api/auth/google.ts";
import { onRequest as callback } from "../../functions/api/auth/google/callback.ts";
import { onRequest as link } from "../../functions/api/auth/link.ts";
import { onRequest as me } from "../../functions/api/auth/me.ts";
import { onRequest as password } from "../../functions/api/auth/password.ts";
import { onRequest as photo } from "../../functions/api/auth/photo.ts";
import { PAGES, pageAt, pageUrl } from "../../src/front/compte-pages.js";
import { testEnv } from "./edge-kit.ts";

afterEach(() => vi.unstubAllGlobals());
const KEY = "k".repeat(43), NEXT = "n".repeat(43), OTHER = "o".repeat(43);
const cookieOf = (r: { headers: Headers }) => r.headers.get("Set-Cookie")!.split(";")[0]!;
type Kit = ReturnType<typeof testEnv>;
const get = async (k: Kit, cookie: string) => (await k.call(me, "GET", "/api/auth/me", { cookie })).data;
const signup = async (k: Kit, address: string) => cookieOf(await k.call(password, "POST", "/api/auth/password", { body: { action: "signup", email: address, key: KEY } }));

test("préférences : fusionnées, relues, séparées entre deux comptes, valeurs inconnues refusées", async () => {
  const k = testEnv(), lea = await k.login("lea@test.fr"), paul = await k.login("paul@test.fr");
  const patch = (cookie: string | undefined, prefs: unknown) => k.call(me, "PATCH", "/api/auth/me", { cookie, body: { prefs } });
  await patch(lea.cookie, { mode: "auto", contrast: true });
  expect((await patch(lea.cookie, { contrast: false })).data.prefs).toEqual({ mode: "auto", contrast: false });
  expect((await get(k, paul.cookie)).prefs).toEqual({});
  for (const bad of [{ mode: "rose" }, { admin: true }, { contrast: "true" }, { __proto__x: 1 }, [], "x", null]) expect((await patch(lea.cookie, bad)).status).toBe(400);
  expect((await get(k, lea.cookie)).prefs).toEqual({ mode: "auto", contrast: false });
  expect((await patch(undefined, { contrast: true })).status).toBe(401);
});

test("photo : JPG seulement, remplacée, jamais lue par un autre compte, effacée avec le compte", async () => {
  const k = testEnv(), lea = await k.login("lea@test.fr"), paul = await k.login("paul@test.fr");
  const jpg = (n: number) => btoa(String.fromCharCode(0xff, 0xd8, 0xff, ...new Array(200).fill(n)));
  const send = (image: unknown, cookie?: string) => k.call(photo, "POST", "/api/auth/photo", { cookie, body: { image } });
  expect((await send(jpg(1))).status).toBe(401);
  for (const bad of [btoa("<svg onload=alert(1)>".repeat(9)), "***", 3, ""]) expect((await send(bad, lea.cookie)).status).toBe(400);
  expect((await send(jpg(1), lea.cookie)).status).toBe(200);
  expect((await send(jpg(2), lea.cookie)).status).toBe(200);
  expect(k.store.size).toBe(1);
  expect((await get(k, lea.cookie)).photo).toMatch(/^[0-9a-f-]{36}$/);
  const read = (cookie: string) => photo({ request: new Request("https://cutova.app/api/auth/photo", { headers: { Cookie: cookie } }), env: k.env });
  const mine = await read(lea.cookie);
  expect(mine.headers.get("Content-Type")).toBe("image/jpeg");
  expect(new Uint8Array(await mine.arrayBuffer())[5]).toBe(2);
  expect((await read(paul.cookie)).status).toBe(404);
  await k.call(erase, "POST", "/api/auth/delete", { cookie: lea.cookie, body: {} });
  expect(k.store.size).toBe(0);
});

test("changer d'adresse : mot de passe, lien, alerte, puis connexion avec la nouvelle adresse seulement", async () => {
  const mails: { to: string; text: string }[] = [];
  vi.stubGlobal("fetch", vi.fn(async (_: string, init: RequestInit) => { mails.push(JSON.parse(String(init.body))); return new Response("{}"); }));
  const k = testEnv({ RESEND_API_KEY: "re_test" }), lea = await signup(k, "lea@test.fr"), paul = await signup(k, "paul@test.fr");
  mails.length = 0;
  const post = (cookie: string | undefined, body: unknown) => k.call(email, "POST", "/api/auth/email", { cookie, body });
  const ask = (cookie: string, address: string, key = KEY) => post(cookie, { action: "ask", email: address, key, next: NEXT, lang: "fr" });
  expect((await ask(lea, "neuve@test.fr", OTHER)).data.error).toBe("wrong");
  expect((await ask(lea, "paul@test.fr")).data.error).toBe("exists");
  expect(mails).toEqual([]);
  expect((await ask(lea, "Neuve@Test.fr")).status).toBe(200);
  expect(mails.map((m) => m.to)).toEqual(["neuve@test.fr", "lea@test.fr"]);
  expect((await get(k, lea)).email).toBe("lea@test.fr");
  const token = /#t=([\w-]+)/.exec(mails[0]!.text)![1];
  expect(mails[1]!.text).not.toContain(token);
  // Le lien ne sert ni à un autre compte, ni sans connexion.
  expect((await post(paul, { action: "confirm", token })).data.error).toBe("expired");
  expect((await post(undefined, { action: "confirm", token })).status).toBe(401);
  expect((await post(lea, { action: "confirm", token })).data).toEqual({ ok: true, email: "neuve@test.fr" });
  expect((await post(lea, { action: "confirm", token })).data.error).toBe("expired");
  expect(await get(k, lea)).toMatchObject({ email: "neuve@test.fr", verified: true });
  const login = (address: string, key: string) => k.call(password, "POST", "/api/auth/password", { body: { action: "login", email: address, key } });
  expect((await login("lea@test.fr", KEY)).status).toBe(401);
  expect((await login("neuve@test.fr", KEY)).status).toBe(401);
  expect((await login("neuve@test.fr", NEXT)).status).toBe(200);
});

test("changer de mot de passe annule une nouvelle adresse en attente ; dix essais ratés bloquent", async () => {
  const mails: { text: string }[] = [];
  vi.stubGlobal("fetch", vi.fn(async (_: string, init: RequestInit) => { mails.push(JSON.parse(String(init.body))); return new Response("{}"); }));
  const k = testEnv({ RESEND_API_KEY: "re_test" }), lea = await signup(k, "lea@test.fr");
  mails.length = 0;
  const ask = (key: string) => k.call(email, "POST", "/api/auth/email", { cookie: lea, body: { action: "ask", email: "neuve@test.fr", key, next: NEXT } });
  await ask(KEY);
  const changed = cookieOf(await k.call(password, "POST", "/api/auth/password", { cookie: lea, body: { action: "change", email: "lea@test.fr", key: KEY, next: OTHER } }));
  expect((await k.call(email, "POST", "/api/auth/email", { cookie: changed, body: { action: "confirm", token: /#t=([\w-]+)/.exec(mails[0]!.text)![1] } })).data.error).toBe("expired");
  const tries = [];
  for (let i = 0; i < 11; i++) tries.push((await k.call(email, "POST", "/api/auth/email", { cookie: changed, body: { action: "ask", email: "neuve@test.fr", key: KEY, next: NEXT } })).status);
  expect(tries.filter((s) => s === 401)).toHaveLength(10);
  expect(tries.at(-1)).toBe(429);
});

/** Un passage complet par Google, avec un faux compte. */
async function viaGoogle(k: Kit, who: { sub: string; email: string }, { cookie = "", linking = false } = {}) {
  const start = await google({ request: new Request(`https://cutova.app/api/auth/google?returnTo=${encodeURIComponent("/fr/compte/")}${linking ? "&link=1" : ""}`), env: k.env });
  const state = new URL(start.headers.get("Location")!).searchParams.get("state")!;
  vi.stubGlobal("fetch", vi.fn(async (url: string) => Response.json(url.includes("token") ? { access_token: "t" } : { ...who, email_verified: true })));
  const res = await callback({ request: new Request(`https://cutova.app/api/auth/google/callback?code=c&state=${encodeURIComponent(state)}`, { headers: { Cookie: [start.headers.get("Set-Cookie")!.split(";")[0], cookie].filter(Boolean).join("; ") } }), env: k.env });
  return { to: res.headers.get("Location"), session: /__Host-session=[^;]+/.exec(res.headers.getSetCookie().join("\n"))?.[0] };
}

test("Google : relié, reconnu même si l'adresse change, dissocié seulement avec un mot de passe", async () => {
  const k = testEnv({ GOOGLE_CLIENT_ID: "id", GOOGLE_CLIENT_SECRET: "s" });
  const G = { sub: "g-1", email: "lea@gmail.com" };
  const first = await viaGoogle(k, G);
  expect(first.to).toBe("/fr/compte/?bienvenue=1");
  expect(await get(k, first.session!)).toMatchObject({ email: "lea@gmail.com", google: "lea@gmail.com", password: false });
  expect((await k.call(link, "DELETE", "/api/auth/link", { cookie: first.session })).data.error).toBe("no_password");
  // Même compte Google, autre adresse : même compte Cutova.
  const again = await viaGoogle(k, { ...G, email: "lea.neuve@gmail.com" });
  expect((await get(k, again.session!)).email).toBe("lea@gmail.com");

  const paul = await k.login("paul@test.fr");
  k.sql.exec("UPDATE users SET password_salt = 's', password_hash = 'h' WHERE email = 'paul@test.fr'");
  expect((await viaGoogle(k, G, { cookie: paul.cookie, linking: true })).to).toBe("/fr/compte/profil/?google=taken");
  const P = { sub: "g-2", email: "paul.perso@gmail.com" };
  expect(await viaGoogle(k, P, { cookie: paul.cookie, linking: true })).toEqual({ to: "/fr/compte/profil/?google=ok", session: undefined });
  expect((await get(k, (await viaGoogle(k, P)).session!)).email).toBe("paul@test.fr");
  expect((await k.call(link, "DELETE", "/api/auth/link", { cookie: paul.cookie })).status).toBe(200);
  // Dissocié : la même adresse chez Google n'ouvre plus le compte.
  expect(await viaGoogle(k, { sub: "g-3", email: "paul@test.fr" })).toEqual({ to: "/fr/compte/?mode=login&google=off", session: undefined });
});

test("Google : un compte à l'adresse jamais prouvée ne peut pas relier un autre Google", async () => {
  const k = testEnv({ GOOGLE_CLIENT_ID: "id", GOOGLE_CLIENT_SECRET: "s" }), thief = await signup(k, "victime@gmail.com");
  expect((await viaGoogle(k, { sub: "voleur", email: "voleur@gmail.com" }, { cookie: thief, linking: true })).to).toBe("/fr/compte/profil/?google=unverified");
  // La vraie personne arrive : elle prend le compte, l'autre est dehors.
  await viaGoogle(k, { sub: "victime", email: "victime@gmail.com" });
  expect((await k.call(me, "GET", "/api/auth/me", { cookie: thief })).status).toBe(401);
});

test("export et suppression : réglages, photo et Google compris", async () => {
  const k = testEnv({ GOOGLE_CLIENT_ID: "id", GOOGLE_CLIENT_SECRET: "s" }), { session } = await viaGoogle(k, { sub: "g-1", email: "lea@gmail.com" });
  await k.call(me, "PATCH", "/api/auth/me", { cookie: session, body: { prefs: { usage: "study" } } });
  const { data } = await k.call(erase, "POST", "/api/auth/delete", { cookie: session, body: {} });
  expect(data).toMatchObject({ settings: { usage: "study" }, photo: null, linked_accounts: [{ provider: "google", email: "lea@gmail.com" }], pending_email: null });
  for (const table of ["users", "linked_accounts", "email_changes", "sessions"]) expect(k.sql.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get()).toEqual({ n: 0 });
});

test("adresses des pages de réglages", () => {
  expect(pageUrl("security", 0)).toBe("/fr/compte/securite/");
  expect(pageUrl("plan", 1)).toBe("/account/pass/");
  for (const [key] of PAGES) for (const L of [0, 1]) expect(pageAt(pageUrl(key, L))).toBe(key);
  expect(pageAt("/fr/compte/")).toBeUndefined();
});

test("nouveau mot de passe : le Google d'une autre adresse, relié par un intrus, n'ouvre plus le compte", async () => {
  const k = testEnv({ GOOGLE_CLIENT_ID: "id", GOOGLE_CLIENT_SECRET: "s" }), lea = await signup(k, "lea@test.fr");
  k.sql.exec("UPDATE users SET verified_at = 1");
  const change = (cookie: string, key: string, next: string) => k.call(password, "POST", "/api/auth/password", { cookie, body: { action: "change", email: "lea@test.fr", key, next } });
  expect((await viaGoogle(k, { sub: "voleur", email: "voleur@gmail.com" }, { cookie: lea, linking: true })).to).toContain("google=ok");
  const fresh = cookieOf(await change(lea, KEY, NEXT));
  expect((await get(k, fresh)).google).toBe("");
  const other = await viaGoogle(k, { sub: "voleur", email: "voleur@gmail.com" });
  expect((await get(k, other.session!)).email).toBe("voleur@gmail.com");
  // Son propre Google, à la même adresse, reste relié.
  await viaGoogle(k, { sub: "lea", email: "lea@test.fr" }, { cookie: fresh, linking: true });
  expect((await get(k, cookieOf(await change(fresh, NEXT, OTHER)))).google).toBe("lea@test.fr");
});

test("changement d'adresse : trois demandes par quart d'heure, même en effaçant l'attente", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response("{}")));
  const k = testEnv({ RESEND_API_KEY: "re_test" }), lea = await signup(k, "lea@test.fr"), codes = [];
  for (let i = 0; i < 4; i++) {
    codes.push((await k.call(email, "POST", "/api/auth/email", { cookie: lea, body: { action: "ask", email: `neuve${i}@test.fr`, key: KEY, next: NEXT } })).status);
    k.sql.exec("UPDATE email_changes SET created_at = 0");
  }
  expect(codes).toEqual([200, 200, 200, 429]);
});

test("adresse d'essai : le Pass d'essai ne donne pas plus de place dans la vraie base", async () => {
  const k = testEnv({ ESSAI: "1", SITE_URL: "https://essai-compte.cutova.pages.dev" }), lea = await k.login("lea@test.fr");
  const mine = await get(k, `${lea.cookie}; essai_pass=${Date.now() + 1e9}`);
  expect(mine).toMatchObject({ plan: "plus", quota: 100 * 1024 * 1024 });
});
