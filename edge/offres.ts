/**
 * Offres d'emploi de France Travail (API « Offres d'emploi » v2). Fermé sans identifiants : la page cache alors la rubrique.
 * Reçoit un métier, une ville et un contrat, jamais le CV. Sur l'adresse d'essai sans identifiants : des offres d'exemple, annoncées comme telles.
 */
import { essai } from "./billing.ts";
import { EXEMPLES } from "./offres-exemples.ts";
import { HttpError, json } from "./http.ts";
import { clientKey, RateLimiter } from "./ratelimit.ts";
import type { EdgeEnv, PagesContext } from "./types.ts";

const TOKEN = "https://entreprise.francetravail.fr/connexion/oauth2/access_token?realm=%2Fpartenaire";
const API = "https://api.francetravail.io/partenaire/offresdemploi/v2/offres/search";
const GEO = "https://geo.api.gouv.fr/communes";
/** Contrats proposés à l'écran, et le filtre de France Travail. E2 : apprentissage. FS : professionnalisation. */
const CONTRATS: Record<string, [string, string]> = { alternance: ["natureContrat", "E2,FS"], cdi: ["typeContrat", "CDI"], cdd: ["typeContrat", "CDD"] };
/** Villes découpées en arrondissements : on cherche dans tout le département. */
const GRANDES = new Set(["75056", "69123", "13055"]);

export interface Offre { id: string; poste: string; boite: string; ville: string; contrat: string; duree: string; salaire: string; date: string; lien: string; ad: string; comp: string[] }
interface Brute {
  id?: string; intitule?: string; description?: string; dateCreation?: string; typeContratLibelle?: string; dureeTravailLibelle?: string; alternance?: boolean;
  lieuTravail?: { libelle?: string }; entreprise?: { nom?: string }; salaire?: { libelle?: string }; competences?: { libelle?: string }[]; contact?: { urlPostulation?: string }; origineOffre?: { urlOrigine?: string };
}

const court = (v: unknown, max: number): string => (typeof v === "string" ? v.trim().slice(0, max) : "");
const web = (v?: string): string => { try { const u = new URL(v ?? ""); return u.protocol === "https:" ? u.href : ""; } catch { return ""; } };
export function offre(o: Brute): Offre | null {
  if (!o.id || !o.intitule || !o.description) return null;
  return {
    id: court(o.id, 40), poste: court(o.intitule, 160), boite: court(o.entreprise?.nom, 120), ville: court(o.lieuTravail?.libelle, 80).replace(/^\d+\s*-\s*/, ""),
    contrat: o.alternance ? "Alternance" : court(o.typeContratLibelle, 80), duree: court(o.dureeTravailLibelle, 80), salaire: court(o.salaire?.libelle, 120), date: court(o.dateCreation, 10),
    lien: web(o.contact?.urlPostulation) || web(o.origineOffre?.urlOrigine) || `https://candidat.francetravail.fr/offres/recherche/detail/${encodeURIComponent(o.id)}`,
    ad: court(o.description, 11000), comp: (o.competences ?? []).map((c) => court(c.libelle, 90)).filter(Boolean).slice(0, 12),
  };
}

let token: { value: string; until: number } | null = null;
async function jeton(env: EdgeEnv, now: number): Promise<string> {
  if (!token || token.until < now) {
    const res = await fetch(TOKEN, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "client_credentials", client_id: env.FRANCE_TRAVAIL_CLIENT_ID!, client_secret: env.FRANCE_TRAVAIL_CLIENT_SECRET!, scope: "api_offresdemploiv2 o2dsoffre" }), signal: AbortSignal.timeout(10_000) });
    if (!res.ok) throw new HttpError(502, "offres_unavailable");
    const data = (await res.json()) as { access_token: string; expires_in: number };
    token = { value: data.access_token, until: now + (data.expires_in - 60) * 1000 };
  }
  return token.value;
}
async function lieu(ville: string): Promise<Record<string, string>> {
  const res = await fetch(`${GEO}?${new URLSearchParams({ nom: ville, boost: "population", limit: "1", fields: "code,codeDepartement" })}`, { signal: AbortSignal.timeout(8_000) });
  const [c] = res.ok ? ((await res.json()) as { code: string; codeDepartement: string }[]) : [];
  if (!c) throw new HttpError(404, "ville_inconnue");
  return GRANDES.has(c.code) ? { departement: c.codeDepartement } : { commune: c.code, distance: "25" };
}
async function chercher(env: EdgeEnv, metier: string, ville: string, contrat: string, now: number): Promise<Offre[]> {
  const filtre = CONTRATS[contrat], q = new URLSearchParams({ motsCles: metier, sort: "1", range: "0-49", publieeDepuis: "31", ...(ville ? await lieu(ville) : {}), ...(filtre ? { [filtre[0]]: filtre[1] } : {}) });
  const res = await fetch(`${API}?${q}`, { headers: { Authorization: `Bearer ${await jeton(env, now)}`, Accept: "application/json" }, signal: AbortSignal.timeout(12_000) });
  if (res.status === 401) token = null;
  if (res.status === 204) return [];
  if (res.status === 429) throw new HttpError(429, "offres_busy");
  if (!res.ok) throw new HttpError(502, "offres_unavailable");
  return ((await res.json()) as { resultats?: Brute[] }).resultats?.flatMap((o) => offre(o) ?? []) ?? [];
}

const limiter = new RateLimiter(30);
interface EdgeCache { match(r: Request): Promise<Response | undefined>; put(r: Request, res: Response): Promise<void> }
const net = (v: string | null): string => (v ?? "").toLowerCase().replace(/[^\p{L}\p{N} '+#.-]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 60);

/** GET /api/offres : la rubrique est-elle ouverte ? GET /api/offres?metier=&ville=&contrat= : les offres. */
export async function offres({ request, env }: PagesContext, now = Date.now()): Promise<Response> {
  try {
    if (request.method !== "GET") throw new HttpError(405, "method_not_allowed");
    const url = new URL(request.url), cles = !!(env.FRANCE_TRAVAIL_CLIENT_ID && env.FRANCE_TRAVAIL_CLIENT_SECRET), exemple = !cles && essai(env);
    if (!cles && !exemple) return json({ ouvert: false });
    const metier = net(url.searchParams.get("metier")), ville = net(url.searchParams.get("ville")), contrat = url.searchParams.get("contrat") ?? "";
    if (!url.searchParams.has("metier")) return json({ ouvert: true, exemple });
    if (metier.length < 2) throw new HttpError(400, "empty");
    if (exemple) return json({ exemple: true, offres: EXEMPLES });
    const cache = (globalThis as { caches?: { default?: EdgeCache } }).caches?.default;
    const key = new Request(`${url.origin}/api/offres?${new URLSearchParams({ metier, ville, contrat: contrat in CONTRATS ? contrat : "" })}`), hit = await cache?.match(key);
    if (hit) return hit;
    if (!limiter.allow(clientKey(request), now)) throw new HttpError(429, "too_many");
    const out = json({ exemple: false, offres: await chercher(env, metier, ville, contrat, now) }, 200, { "Cache-Control": "public, max-age=1800" });
    if (cache) await cache.put(key, out.clone());
    return out;
  } catch (error) {
    if (error instanceof HttpError) return json({ error: error.message }, error.status);
    console.error("offres", (error as Error).name);
    return json({ error: "offres_unavailable" }, 502);
  }
}
