import { afterEach, expect, it, vi } from "vitest";
import { offre, offres } from "../../edge/offres.ts";
import type { EdgeEnv } from "../../edge/types.ts";

const appel = (q: string, env: EdgeEnv, ip = "1.1.1.1") => offres({ request: new Request(`https://cutova.app/api/offres${q}`, { headers: { "CF-Connecting-IP": ip } }), env });
const CLES = { FRANCE_TRAVAIL_CLIENT_ID: "id", FRANCE_TRAVAIL_CLIENT_SECRET: "secret" };
afterEach(() => vi.unstubAllGlobals());

it("fermé sans identifiants, exemples seulement sur l'adresse d'essai", async () => {
  expect(await (await appel("?metier=vendeur", {})).json()).toEqual({ ouvert: false });
  expect(await (await appel("", { ESSAI: "1", SITE_URL: "https://cutova.app" })).json()).toEqual({ ouvert: false });
  const essai = { ESSAI: "1", SITE_URL: "https://essai-compte.cutova.pages.dev" };
  expect(await (await appel("", essai)).json()).toEqual({ ouvert: true, exemple: true });
  expect(await (await appel("?metier=vendeur", essai)).json()).toMatchObject({ exemple: true });
});
it("cherche chez France Travail avec le métier, la ville et le contrat, sans rien d'autre", async () => {
  const vus: string[] = [];
  vi.stubGlobal("fetch", async (u: string) => {
    vus.push(String(u));
    if (u.includes("access_token")) return Response.json({ access_token: "jeton", expires_in: 1500 });
    if (u.includes("geo.api")) return Response.json([{ code: u.includes("paris") ? "75056" : "69388", codeDepartement: u.includes("paris") ? "75" : "69" }]);
    return Response.json({ resultats: [{ id: "1", intitule: "Vendeur", description: "Texte", dateCreation: "2026-12-30T10:00:00Z", lieuTravail: { libelle: "69 - Lyon" }, contact: { urlPostulation: "javascript:alert(1)" } }, { id: "2" }] }, { status: 206 });
  });
  const r = (await (await appel("?metier=Vendeur&ville=Lyon&contrat=alternance", CLES)).json()) as { offres: { lien: string }[] };
  expect(r.offres).toHaveLength(1);
  expect(r.offres[0]).toMatchObject({ ville: "Lyon", date: "2026-12-30", lien: "https://candidat.francetravail.fr/offres/recherche/detail/1" });
  const q = new URL(vus.at(-1)!).searchParams;
  expect([q.get("motsCles"), q.get("commune"), q.get("distance"), q.get("natureContrat")]).toEqual(["vendeur", "69388", "25", "E2,FS"]);
  await appel("?metier=vendeur&ville=paris", CLES);
  expect(new URL(vus.at(-1)!).searchParams.get("departement")).toBe("75");
});
it("erreurs claires : ville inconnue, métier vide, panne, trop de demandes", async () => {
  vi.stubGlobal("fetch", async (u: string) => (u.includes("geo.api") ? Response.json([]) : u.includes("access_token") ? Response.json({ access_token: "j", expires_in: 1500 }) : new Response("", { status: 500 })));
  expect((await appel("?metier=vendeur&ville=zzz", CLES)).status).toBe(404);
  expect((await appel("?metier=", CLES)).status).toBe(400);
  expect((await appel("?metier=vendeur", CLES)).status).toBe(502);
  let s = 0; for (let i = 0; i < 32; i++) s = (await appel("?metier=vendeur", CLES, "9.9.9.9")).status;
  expect(s).toBe(429);
});
it("une offre sans texte est écartée, et tout est coupé à une taille sûre", () => {
  expect(offre({ id: "1", intitule: "x" })).toBeNull();
  expect(offre({ id: "1", intitule: "x", description: "a".repeat(20000) })!.ad).toHaveLength(11000);
});
