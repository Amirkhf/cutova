/** Sécurité des projets en ligne : qui peut lire, modifier, partager, effacer. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { onRequest as projects } from "../../functions/api/projects/[[path]].ts";
import { onRequest as shared } from "../../functions/api/shared/[[path]].ts";
import { onRequest as me } from "../../functions/api/auth/me.ts";
import { onRequest as erase } from "../../functions/api/auth/delete.ts";
import { onRequest as exportAll } from "../../functions/api/auth/export.ts";
import { testEnv } from "./edge-kit.ts";

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

async function setup(extra = {}) {
  const kit = testEnv(extra);
  const lea = await kit.login("lea@exemple.fr");
  const paul = await kit.login("paul@exemple.fr");
  const made = await kit.call(projects, "POST", "/api/projects?kind=doc", { cookie: lea.cookie, raw: '{"texte":"v1"}', headers: { "X-Title": encodeURIComponent("Rapport de stage é") } });
  const id = made.data.id as string;
  const share = async (body: object) => (await kit.call(projects, "POST", `/api/projects/${id}/shares`, { cookie: lea.cookie, body })).data as { id: string; token: string };
  const open = (token: string, cookie?: string) => kit.call(shared, "POST", "/api/shared", { cookie, body: { token } });
  const save = (cookie: string, version: number, raw: string) => kit.call(projects, "PUT", `/api/projects/${id}?version=${version}`, { cookie, raw });
  const read = (cookie: string) => kit.call(projects, "GET", `/api/projects/${id}/content`, { cookie });
  return { ...kit, lea, paul, id, share, open, save, read };
}

describe("accès", () => {
  it("enregistre, relit et liste ses projets", async () => {
    const k = await setup();
    expect((await k.read(k.lea.cookie)).data).toEqual({ texte: "v1" });
    const list = await k.call(projects, "GET", "/api/projects", { cookie: k.lea.cookie });
    expect(list.data.projects).toMatchObject([{ id: k.id, kind: "doc", title: "Rapport de stage é", owner: "" }]);
  });
  it("accepte les outils actuels, et aucun type mal formé", async () => {
    const k = await setup();
    const make = (kind: string) => k.call(projects, "POST", `/api/projects?kind=${encodeURIComponent(kind)}`, { cookie: k.lea.cookie, raw: '{"a":1}' });
    expect((await make("app:resume-builder")).status).toBe(201);
    for (const bad of ["app:", "app:../x", "app:<b>", "app:A", "autre", `app:${"a".repeat(60)}`]) expect((await make(bad)).status, bad).toBe(400);
  });
  it("refuse toute route à une autre personne, sans révéler que le projet existe", async () => {
    const k = await setup();
    const absent = await k.call(projects, "GET", "/api/projects/inconnu", { cookie: k.paul.cookie });
    for (const [method, path, raw] of [["GET", ""], ["GET", "/content"], ["GET", "/versions"], ["GET", "/versions/1"], ["GET", "/shares"], ["GET", "/comments"], ["POST", "/shares", "{}"], ["POST", "/comments", '{"body":"x"}'], ["PUT", "?version=1", "{}"], ["DELETE", ""]] as const) {
      const res = await k.call(projects, method, `/api/projects/${k.id}${path}`, { cookie: k.paul.cookie, raw });
      expect([method, path, res.status, res.data]).toEqual([method, path, 404, absent.data]);
    }
    expect((await k.read(k.lea.cookie)).data.texte).toBe("v1");
  });
  it("demande une connexion", async () => {
    const k = await setup();
    expect((await k.call(projects, "GET", "/api/projects")).status).toBe(401);
    expect((await k.read("__Host-session=faux")).status).toBe(401);
  });
  it("refuse une écriture venue d'un autre site ou sans l'en-tête maison", async () => {
    const k = await setup();
    const opts = { cookie: k.lea.cookie, raw: "{}" };
    expect((await k.call(projects, "POST", "/api/projects?kind=doc", { ...opts, headers: { Origin: "https://pirate.example" } })).status).toBe(403);
    expect((await k.call(projects, "POST", "/api/projects?kind=doc", { ...opts, headers: { "X-Cutova": "" } })).status).toBe(403);
    expect((await k.call(projects, "DELETE", `/api/projects/${k.id}`, { cookie: k.lea.cookie, headers: { Origin: "null" } })).status).toBe(403);
  });
  it("ne rend jamais une page qui pourrait s'exécuter", async () => {
    const k = await setup();
    const { headers } = await k.read(k.lea.cookie);
    expect(headers.get("Content-Type")).toBe("application/json");
    expect(headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(headers.get("Content-Security-Policy")).toContain("sandbox");
    expect(headers.get("Cache-Control")).toBe("no-store");
  });
  it("les tentatives d'injection SQL restent du texte", async () => {
    const k = await setup();
    await k.call(projects, "POST", "/api/projects?kind=doc", { cookie: k.lea.cookie, raw: "{}", headers: { "X-Title": encodeURIComponent("'); DROP TABLE projects; --") } });
    expect((await k.call(projects, "GET", `/api/projects/${encodeURIComponent("' OR 1=1 --")}`, { cookie: k.paul.cookie })).status).toBe(404);
    expect((await k.call(projects, "GET", "/api/projects", { cookie: k.lea.cookie })).data.projects).toHaveLength(2);
  });
});

describe("partage", () => {
  it("un lien « lecture » permet de voir, sans compte, et rien de plus", async () => {
    const k = await setup();
    const { token } = await k.share({ role: "view" });
    expect((await k.open(token)).data).toMatchObject({ role: "view", title: "Rapport de stage é", owner: "lea", signedIn: false });
    expect((await k.call(shared, "POST", "/api/shared/content", { body: { token } })).data).toEqual({ texte: "v1" });
    k.plus(k.paul.user.id);
    expect((await k.open(token, k.paul.cookie)).data.role).toBe("view");
    expect((await k.save(k.paul.cookie, 1, '{"texte":"pirate"}')).status).toBe(403);
  });
  it("un lien « modification » demande Cutova Plus à la personne invitée", async () => {
    const k = await setup();
    const { token } = await k.share({ role: "edit" });
    expect((await k.open(token, k.paul.cookie)).data).toMatchObject({ role: "view", upgrade: true });
    expect(await k.save(k.paul.cookie, 1, '{"texte":"gratuit"}')).toMatchObject({ status: 402, data: { error: "plan_required" } });
    k.plus(k.paul.user.id);
    expect((await k.save(k.paul.cookie, 1, '{"texte":"corrigé par Paul"}')).data).toEqual({ version: 2 });
    // La propriétaire voit la modification et son auteur.
    expect((await k.read(k.lea.cookie)).data.texte).toBe("corrigé par Paul");
    expect((await k.call(projects, "GET", `/api/projects/${k.id}`, { cookie: k.lea.cookie })).data).toMatchObject({ version: 2, by: "paul", editor: "paul", role: "owner" });
  });
  it("une personne en lecture ne voit pas les anciennes versions", async () => {
    const k = await setup();
    await k.save(k.lea.cookie, 1, '{"texte":"sans le secret"}');
    await k.open((await k.share({ role: "view" })).token, k.paul.cookie);
    expect((await k.read(k.paul.cookie)).data.texte).toBe("sans le secret");
    for (const path of ["/versions", "/versions/1"]) expect((await k.call(projects, "GET", `/api/projects/${k.id}${path}`, { cookie: k.paul.cookie })).status).toBe(403);
    expect((await k.call(projects, "GET", `/api/projects/${k.id}/versions/1`, { cookie: k.lea.cookie })).data.texte).toBe("v1");
  });
  it("un abonnement terminé ne permet plus de modifier", async () => {
    const k = await setup();
    await k.open((await k.share({ role: "edit" })).token, k.paul.cookie);
    k.plus(k.paul.user.id, "active", Date.now() - 1000);
    expect((await k.save(k.paul.cookie, 1, "{}")).status).toBe(402);
    k.plus(k.paul.user.id, "past_due");
    expect((await k.save(k.paul.cookie, 1, "{}")).status).toBe(402);
  });
  it("un lien réservé à une adresse ne s'ouvre qu'avec ce compte, et si l'adresse est prouvée", async () => {
    expect((await (await setup()).share({ role: "view", email: "paul@exemple.fr" })) as unknown).toEqual({ error: "email_not_configured" });
    const k = await setup({ RESEND_API_KEY: "essai" });
    const { token } = await k.share({ role: "view", email: "PAUL@exemple.fr" });
    const zoe = await k.login("zoe@exemple.fr");
    expect((await k.open(token)).data.error).toBe("sign_in_to_open");
    expect((await k.open(token, zoe.cookie)).data).toEqual({ error: "wrong_account" });
    k.sql.prepare("UPDATE users SET verified_at = NULL WHERE id = ?").run(k.paul.user.id);
    expect((await k.open(token, k.paul.cookie)).data).toEqual({ error: "wrong_account" });
    k.sql.prepare("UPDATE users SET verified_at = 1 WHERE id = ?").run(k.paul.user.id);
    expect((await k.open(token, k.paul.cookie)).status).toBe(200);
  });
  it("retirer un lien coupe l'accès de ceux qui l'ont utilisé", async () => {
    const k = await setup();
    const { id, token } = await k.share({ role: "view" });
    await k.open(token, k.paul.cookie);
    expect((await k.read(k.paul.cookie)).status).toBe(200);
    await k.call(projects, "DELETE", `/api/projects/${k.id}/shares/${id}`, { cookie: k.lea.cookie });
    expect((await k.read(k.paul.cookie)).status).toBe(404);
    expect((await k.open(token, k.paul.cookie)).status).toBe(404);
  });
  it("un lien a une fin si on le demande", async () => {
    const k = await setup();
    const { token } = await k.share({ role: "view", days: 7 });
    await k.open(token, k.paul.cookie);
    vi.useFakeTimers({ now: Date.now() + 8 * 864e5, toFake: ["Date"] });
    expect((await k.open(token)).status).toBe(404);
    expect((await k.read(k.paul.cookie)).status).toBe(404);
  });
  it("ne garde que l'empreinte du lien", async () => {
    const k = await setup();
    const { token } = await k.share({ role: "view" });
    expect(JSON.stringify(k.sql.prepare("SELECT * FROM shares").all())).not.toContain(token);
  });
  it("une personne invitée ne peut ni repartager ni effacer", async () => {
    const k = await setup();
    k.plus(k.paul.user.id);
    await k.open((await k.share({ role: "edit" })).token, k.paul.cookie);
    expect((await k.call(projects, "POST", `/api/projects/${k.id}/shares`, { cookie: k.paul.cookie, body: { role: "edit" } })).status).toBe(404);
    await k.call(projects, "DELETE", `/api/projects/${k.id}`, { cookie: k.paul.cookie });
    expect((await k.read(k.lea.cookie)).status).toBe(200);
    expect((await k.read(k.paul.cookie)).status).toBe(404);
  });
});

describe("versions et travail à plusieurs", () => {
  it("n'écrase jamais une version plus récente", async () => {
    const k = await setup();
    await k.save(k.lea.cookie, 1, '{"texte":"v2"}');
    expect(await k.save(k.lea.cookie, 1, '{"texte":"vieux"}')).toMatchObject({ status: 409, data: { version: 2 } });
    expect((await k.read(k.lea.cookie)).data.texte).toBe("v2");
  });
  it("une seule personne modifie à la fois, puis rend la main", async () => {
    const k = await setup();
    k.plus(k.paul.user.id);
    await k.open((await k.share({ role: "edit" })).token, k.paul.cookie);
    await k.save(k.lea.cookie, 1, '{"texte":"Léa écrit"}');
    expect((await k.save(k.paul.cookie, 2, "{}")).status).toBe(423);
    vi.useFakeTimers({ now: Date.now() + 21_000, toFake: ["Date"] });
    expect((await k.save(k.paul.cookie, 2, '{"texte":"Paul écrit"}')).status).toBe(200);
  });
  it("garde les anciennes versions, vingt au plus, sans fichier oublié", async () => {
    const k = await setup();
    let t = Date.now();
    vi.useFakeTimers({ now: t, toFake: ["Date"] });
    for (let v = 1; v < 30; v++) { vi.setSystemTime((t += 11 * 60_000)); expect((await k.save(k.lea.cookie, v, `{"v":${v + 1}}`)).status).toBe(200); }
    const { versions } = (await k.call(projects, "GET", `/api/projects/${k.id}/versions`, { cookie: k.lea.cookie })).data;
    expect(versions).toHaveLength(20);
    expect(k.store.size).toBe(20);
    expect((await k.call(projects, "GET", `/api/projects/${k.id}/versions/12`, { cookie: k.lea.cookie })).data).toEqual({ v: 12 });
  });
  it("les frappes rapprochées ne remplissent pas l'historique", async () => {
    const k = await setup();
    for (let v = 1; v < 10; v++) await k.save(k.lea.cookie, v, `{"v":${v + 1}}`);
    expect(k.store.size).toBe(2);
    expect((await k.read(k.lea.cookie)).data).toEqual({ v: 10 });
  });
});

describe("limites", () => {
  it("refuse un contenu trop lourd, même si la taille annoncée est fausse", async () => {
    const k = await setup();
    const big = `{"x":"${"a".repeat(15 * 1024 * 1024)}"}`;
    expect((await k.save(k.lea.cookie, 1, big)).status).toBe(413);
    expect((await k.call(projects, "PUT", `/api/projects/${k.id}?version=1`, { cookie: k.lea.cookie, raw: big, headers: { "Content-Length": "10" } })).status).toBe(413);
  });
  it("des envois lancés ensemble ne dépassent pas la place", async () => {
    const k = await setup();
    k.sql.prepare("UPDATE projects SET size = ?").run(100 * 1024 * 1024 - 25);
    const made = await Promise.all(Array.from({ length: 10 }, () => k.call(projects, "POST", "/api/projects?kind=doc", { cookie: k.lea.cookie, raw: '{"a":"bcdef"}' })));
    expect(made.filter((r) => r.status === 201)).toHaveLength(1);
    expect(k.store.size).toBe(2);
  });
  it("refuse au-delà de la place gratuite, et un contenu qui n'est pas du JSON", async () => {
    const k = await setup();
    k.sql.prepare("UPDATE projects SET size = ?").run(100 * 1024 * 1024 - 5);
    expect((await k.save(k.lea.cookie, 1, '{"texte":"un peu trop long pour la place qui reste"}')).data.error).toBe("storage_full");
    expect((await k.call(projects, "POST", "/api/projects?kind=doc", { cookie: k.lea.cookie, raw: "<script>" })).status).toBe(400);
    expect((await k.call(projects, "POST", "/api/projects?kind=virus", { cookie: k.lea.cookie, raw: "{}" })).status).toBe(400);
  });
});

describe("commentaires", () => {
  it("une personne invitée commente gratuitement ; chacun n'efface que les siens", async () => {
    const k = await setup();
    await k.open((await k.share({ role: "view" })).token, k.paul.cookie);
    const url = `/api/projects/${k.id}/comments`;
    await k.call(projects, "POST", url, { cookie: k.lea.cookie, body: { body: "Qu'en pensez-vous ?" } });
    await k.call(projects, "POST", url, { cookie: k.paul.cookie, body: { body: "<img src=x onerror=alert(1)>" } });
    const { comments } = (await k.call(projects, "GET", url, { cookie: k.paul.cookie })).data;
    expect(comments).toMatchObject([{ by: "lea", mine: false }, { by: "paul", mine: true, body: "<img src=x onerror=alert(1)>" }]);
    await k.call(projects, "DELETE", `${url}/${comments[0].id}`, { cookie: k.paul.cookie });
    expect((await k.call(projects, "GET", url, { cookie: k.lea.cookie })).data.comments).toHaveLength(2);
  });
});

describe("compte et RGPD", () => {
  it("la formule affichée vient de la base", async () => {
    const k = await setup();
    expect((await k.call(me, "GET", "/api/auth/me", { cookie: k.lea.cookie })).data).toMatchObject({ plan: "free", canPay: false, ai: false, used: 14 });
    k.plus(k.lea.user.id);
    expect((await k.call(me, "GET", "/api/auth/me", { cookie: k.lea.cookie })).data.plan).toBe("plus");
  });
  it("l'export contient tout, la suppression ne laisse rien", async () => {
    const k = await setup();
    const { token } = await k.share({ role: "view" });
    await k.open(token, k.paul.cookie);
    await k.call(projects, "POST", `/api/projects/${k.id}/comments`, { cookie: k.lea.cookie, body: { body: "note" } });
    const data = (await k.call(exportAll, "GET", "/api/auth/export", { cookie: k.lea.cookie })).data;
    expect(data).toMatchObject({ projects: [{ id: k.id }], shares: [{ role: "view" }], comments: [{ body: "note" }] });
    expect((await k.call(erase, "POST", "/api/auth/delete", { cookie: k.lea.cookie })).status).toBe(200);
    expect(k.store.size).toBe(0);
    for (const t of ["projects", "project_versions", "shares", "project_members", "comments"]) expect([t, k.sql.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get()?.n]).toEqual([t, 0]);
    expect(k.sql.prepare("SELECT email FROM users").all().map((u) => u.email)).toEqual(["paul@exemple.fr"]);
  });
  it("n'efface pas le compte si l'abonnement n'a pas pu être arrêté", async () => {
    const k = await setup();
    k.plus(k.lea.user.id);
    vi.stubGlobal("fetch", async () => new Response("{}", { status: 500 }));
    const res = await erase({ request: new Request("https://cutova.app/api/auth/delete", { method: "POST", headers: { Origin: "https://cutova.app", Cookie: k.lea.cookie } }), env: k.env });
    expect(res.status).toBe(502);
    expect((await k.read(k.lea.cookie)).status).toBe(200);
  });
});
