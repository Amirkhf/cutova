import { expect, it } from "vitest";
import { findOrCreateUser } from "../../edge/auth.ts";
import { onRequest } from "../../functions/api/auth/password.ts";
import { onRequest as me } from "../../functions/api/auth/me.ts";
import { accountKey } from "../../src/core/password.ts";
import { testEnv } from "./edge-kit.ts";

const URL_ = "/api/auth/password";
let ip = 0;
/** Une adresse IP par appel : la limite par IP est essayée à part. */
const post = (t: ReturnType<typeof testEnv>, body: unknown, from = `10.0.0.${++ip}`) => t.call(onRequest, "POST", URL_, { body, headers: { "CF-Connecting-IP": from } });
const cookieOf = (r: { headers: Headers }) => r.headers.get("Set-Cookie")!.split(";")[0];
const K = "k".repeat(43), WRONG = "w".repeat(43), NEXT = "n".repeat(43);
const email = "lea@exemple.fr";

it("crée un compte, connecte, puis reconnecte avec le même mot de passe", async () => {
  const t = testEnv();
  const made = await post(t, { action: "signup", email: " Lea@Exemple.fr ", key: K });
  expect(made.status).toBe(201);
  expect(made.data.code).toMatch(/^[a-hjkmnp-z2-9]{5}(-[a-hjkmnp-z2-9]{5}){3}$/);
  expect(made.headers.get("Set-Cookie")).toMatch(/__Host-session=.+HttpOnly; Secure; SameSite=Lax/);
  expect((await t.call(me, "GET", "/api/auth/me", { cookie: cookieOf(made) })).data).toMatchObject({ email, reserve: false });
  expect((await post(t, { action: "signup", email, key: WRONG })).data.error).toBe("exists");
  expect((await post(t, { action: "login", email, key: WRONG })).status).toBe(401);
  const back = await post(t, { action: "login", email, key: K });
  expect(back.status).toBe(200);
  expect(back.data.code).toBeUndefined();
  // Ni la clé ni le code ne sont lisibles dans la base.
  const row = JSON.stringify(t.sql.prepare("SELECT * FROM users").all());
  expect(row).not.toContain(K);
  expect(row).not.toContain(made.data.code);
});

it("répond pareil pour une adresse inconnue et bloque après 10 essais ratés", async () => {
  const t = testEnv();
  await post(t, { action: "signup", email, key: K });
  expect((await post(t, { action: "login", email: "inconnu@exemple.fr", key: K })).data).toEqual((await post(t, { action: "login", email, key: WRONG })).data);
  const HOME = "7.7.7.7";
  for (let i = 0; i < 10; i++) expect((await post(t, { action: "login", email, key: WRONG }, HOME)).status).toBe(401);
  expect((await post(t, { action: "login", email, key: K }, HOME)).status).toBe(429);
  // Les essais bloqués ne prolongent pas le blocage et ne remplissent pas la base.
  const rows = () => t.sql.prepare("SELECT COUNT(*) AS n FROM login_failures").get()!.n;
  const before = rows();
  await post(t, { action: "login", email, key: K }, HOME);
  expect(rows()).toBe(before);
  t.sql.exec("UPDATE login_failures SET at = 0");
  expect((await post(t, { action: "login", email, key: K })).status).toBe(200);
  expect(t.sql.prepare("SELECT COUNT(*) AS n FROM login_failures").get()!.n).toBe(0);
});

it("un inconnu ne peut pas fermer le compte de quelqu'un depuis son réseau, mais des essais venus de partout sont bloqués", async () => {
  const t = testEnv();
  await post(t, { action: "signup", email, key: K });
  // En IPv6, changer d'adresse dans le même bloc ne donne pas de nouveaux essais.
  for (let i = 0; i < 15; i++) expect((await post(t, { action: "login", email, key: WRONG }, `2001:db8:1:2::${i + 1}`)).status).toBe(i < 10 ? 401 : 429);
  expect((await post(t, { action: "login", email, key: K })).status).toBe(200);
  for (let i = 0; i < 30; i++) expect((await post(t, { action: "login", email, key: WRONG })).status).toBe(401);
  expect((await post(t, { action: "login", email, key: K })).status).toBe(429);
  // Aucune adresse IP en clair.
  expect(JSON.stringify(t.sql.prepare("SELECT * FROM login_failures").all())).not.toContain("2001:db8");
});

it("efface les sessions et les liens finis", async () => {
  const t = testEnv();
  await post(t, { action: "signup", email, key: K });
  t.sql.exec("UPDATE sessions SET expires_at = 1; INSERT INTO magic_tokens VALUES ('a', 'x@y.fr', 'h', 1, 1, NULL)");
  await post(t, { action: "login", email, key: K });
  expect(t.sql.prepare("SELECT COUNT(*) AS n FROM sessions").get()!.n).toBe(1);
  expect(t.sql.prepare("SELECT COUNT(*) AS n FROM magic_tokens").get()!.n).toBe(0);
});

it("code de secours : nouveau mot de passe, anciens appareils déconnectés, code à usage unique", async () => {
  const t = testEnv();
  const made = await post(t, { action: "signup", email, key: K });
  expect((await post(t, { action: "recover", email, key: NEXT, code: "aaaaa-aaaaa-aaaaa-aaaaa" })).status).toBe(401);
  const done = await post(t, { action: "recover", email, key: NEXT, code: made.data.code.toUpperCase().replace(/-/g, " ") });
  expect(done.status).toBe(200);
  expect(done.data.code).not.toBe(made.data.code);
  expect((await t.call(me, "GET", "/api/auth/me", { cookie: cookieOf(made) })).status).toBe(401);
  expect((await post(t, { action: "login", email, key: K })).status).toBe(401);
  expect((await post(t, { action: "login", email, key: NEXT })).status).toBe(200);
  expect((await post(t, { action: "recover", email, key: K, code: made.data.code })).status).toBe(401);
});

it("quand la vraie personne prouve son adresse, le mot de passe posé avant ne marche plus", async () => {
  const t = testEnv();
  const squatter = await post(t, { action: "signup", email, key: K });
  await findOrCreateUser(t.env.DB!, email);
  expect((await t.call(me, "GET", "/api/auth/me", { cookie: cookieOf(squatter) })).status).toBe(401);
  expect((await post(t, { action: "login", email, key: K })).status).toBe(401);
  // Un compte déjà prouvé n'est plus touché.
  const { cookie } = await t.login(email);
  await findOrCreateUser(t.env.DB!, email);
  expect((await t.call(me, "GET", "/api/auth/me", { cookie })).status).toBe(200);
});

it("refuse un autre site, une clé bricolée, et trop de comptes depuis la même adresse", async () => {
  const t = testEnv();
  expect((await t.call(onRequest, "POST", URL_, { body: { action: "signup", email, key: K }, headers: { Origin: "https://autre.fr" } })).status).toBe(403);
  expect((await post(t, { action: "signup", email, key: "motdepasse" })).data.error).toBe("invalid_key");
  expect((await post(t, { action: "signup", email: "lea", key: K })).data.error).toBe("invalid_email");
  for (let i = 0; i < 10; i++) expect((await post(t, { action: "signup", email: `a${i}@b.fr`, key: K }, "9.9.9.9")).status).toBe(201);
  expect((await post(t, { action: "signup", email: "a11@b.fr", key: K }, "9.9.9.9")).status).toBe(429);
});

it("la clé dépend de l'adresse et du mot de passe, et a la bonne forme", async () => {
  const a = await accountKey("Lea@exemple.fr ", "tramway-citron");
  expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
  expect(await accountKey("lea@exemple.fr", "tramway-citron")).toBe(a);
  expect(await accountKey("max@exemple.fr", "tramway-citron")).not.toBe(a);
});
