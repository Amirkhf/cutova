/** Formulaire « Nous contacter » : ce qui part, ce qui est refusé. */
import { expect, it } from "vitest";
import { onRequest } from "../../functions/api/contact.ts";
import mailer from "../../mailer/index.js";

const SITE = "https://cutova.app";
const GOOD = { email: "lea@exemple.fr", subject: "Une\nquestion", message: "Bonjour,\nmerci." };
let ip = 0;
async function send(body: object, { status = 200, client = `10.0.0.${++ip}`, method = "POST" } = {}) {
  const sent: Record<string, string>[] = [];
  const MAILER = { fetch: async (_: string, init: RequestInit) => { sent.push(JSON.parse(String(init.body))); return new Response("{}", { status }); } };
  const request = new Request(`${SITE}/api/contact`, { method, headers: { Origin: SITE, "X-Cutova": "1", "CF-Connecting-IP": client }, ...(method === "POST" ? { body: JSON.stringify(body) } : {}) });
  const res = await onRequest({ request, env: { SITE_URL: SITE, DB: {} as never, MAILER } });
  return { status: res.status, body: await res.json() as Record<string, string>, sent };
}

it("un message complet part, avec l'adresse de la personne et un objet sur une ligne", async () => {
  const { status, body, sent } = await send(GOOD);
  expect([status, body.status]).toEqual([200, "sent"]);
  expect(sent[0]).toMatchObject({ from: "lea@exemple.fr", subject: "[Cutova] Une question" });
  expect(sent[0]!.text).toContain("Bonjour,\nmerci.");
});

it("refuse une adresse fausse, un champ vide, une lecture", async () => {
  for (const email of ["", "lea", "lea@exemple", "a@b.fr, c@d.fr", "a@b.fr\nBcc: c@d.fr", "Léa <a@b.fr>"]) expect(await send({ ...GOOD, email })).toMatchObject({ status: 400, sent: [] });
  expect(await send({ ...GOOD, subject: " " })).toMatchObject({ status: 400, sent: [] });
  expect(await send({ ...GOOD, message: "" })).toMatchObject({ status: 400, sent: [] });
  expect((await send(GOOD, { method: "GET" })).status).toBe(405);
});

it("un robot qui remplit le champ caché croit avoir envoyé", async () => {
  expect(await send({ ...GOOD, website: "x" })).toMatchObject({ status: 200, sent: [] });
});

it("ne dit jamais « envoyé » si l'envoi a échoué, et limite les envois", async () => {
  expect(await send(GOOD, { status: 502 })).toMatchObject({ status: 502, body: { error: "not_sent" } });
  const all = [];
  for (let i = 0; i < 9; i++) all.push((await send(GOOD, { client: "9.9.9.9" })).status);
  expect(all).toEqual([...Array(8).fill(200), 429]);
});

it("le programme d'envoi écrit au propriétaire et répond à la personne", async () => {
  const mails: object[] = [];
  const env = (ok: boolean) => ({ OWNER_EMAIL: "moi@exemple.fr", PER_CLIENT: { limit: async () => ({ success: ok }) }, TOTAL: { limit: async () => ({ success: true }) }, EMAIL: { send: async (m: object) => { mails.push(m); return { messageId: "1" }; } } });
  const ask = () => new Request("https://mailer/", { method: "POST", body: JSON.stringify({ from: "lea@exemple.fr", subject: "s", text: "t", client: "c" }) });
  expect((await mailer.fetch(ask(), env(true))).status).toBe(200);
  expect(mails[0]).toMatchObject({ to: "moi@exemple.fr", replyTo: "lea@exemple.fr", from: { email: "contact@cutova.app" } });
  expect((await mailer.fetch(ask(), env(false))).status).toBe(429);
  expect(mails).toHaveLength(1);
});
