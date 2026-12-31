import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

/** Suivi des candidatures : proposé une seule fois après le premier CV, puis gardé sur l'appareil. */
test.beforeEach(async ({ page }) => { await page.route("**/api/**", (r) => r.fulfill({ status: 401, json: {} })); });
const SUIVI = "/fr/outils/suivi-candidatures/";
const barre = (page: Page) => page.locator("#lieux").getByRole("link", { name: /Mes candida/ });
const cv = async (page: Page) => { await page.goto("/fr/outils/creer-cv/"); await page.locator("#tool[data-ready]").waitFor(); };
const nom = async (page: Page) => { await page.locator("#cvrail [data-v=infos]").click(); await page.getByLabel("Prénom et nom").fill("Lina Essai"); };
const telecharger = async (page: Page) => { await page.locator("#dl").click(); await Promise.all([page.waitForEvent("download", { timeout: 60_000 }), page.locator("[data-a=pdf]").click()]); };
const propose = (page: Page) => page.getByRole("dialog", { name: "On suit vos candidatures pour vous ?" });

test("premier CV : la page est proposée, le CV est classé, le bouton apparaît", async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = []; page.on("pageerror", (e) => errors.push(e.message));
  await cv(page); await nom(page);
  await expect(barre(page)).toHaveCount(0);
  await telecharger(page);
  const d = propose(page); await expect(d).toBeVisible();
  await d.getByRole("button", { name: "Oui, suivre mes candidatures" }).click();
  await expect(d).toContainText("Écrivez le poste.");
  await d.getByLabel("Poste").fill("Vendeur <b>");
  await d.getByLabel("Entreprise").fill("Maison Alba");
  await expect(d.locator(".su-fil")).toContainText("Vendeur <b>");
  await d.getByLabel(/Lien de l’annonce/).fill("javascript:alert(1)");
  await d.getByRole("button", { name: "Oui, suivre mes candidatures" }).click();
  await expect(d).toContainText("pas valable");
  await d.getByLabel(/Lien de l’annonce/).fill("exemple.fr/offre");
  await d.getByRole("button", { name: "Oui, suivre mes candidatures" }).click();
  const fini = page.getByRole("dialog", { name: "C’est classé" });
  await expect(fini).toContainText("sans abonnement");
  await fini.getByRole("link", { name: "Voir mes candidatures" }).click();
  await expect(page).toHaveURL(new RegExp(SUIVI));
  const a = page.locator(".su-it"); await expect(a).toHaveCount(1);
  await expect(a).toContainText("Vendeur <b>");
  await expect(barre(page)).toContainText("1");
  // la page parle à la personne, et montre la vraie page de son CV
  await expect(page.locator(".su-ph")).toContainText("Lina, votre candidature pour Maison Alba est prête");
  await expect(page.locator(".su-pa img")).toHaveCount(1, { timeout: 20_000 });
  await expect(page.getByRole("link", { name: "Voir l’annonce" })).toHaveAttribute("href", "https://exemple.fr/offre");
  await expect(page.getByRole("link", { name: "Ouvrir et modifier" })).toHaveAttribute("href", /creer-cv\/\?open=/);
  // postuler sur le site de l'entreprise : rien du CV d'exemple n'est proposé à copier
  await page.context().route("https://exemple.fr/**", (r) => r.fulfill({ body: "ok" }));
  await page.getByRole("button", { name: "Aller postuler" }).click();
  const g = page.locator("dialog[open]"); await expect(g).toContainText("Lina, tout est prêt");
  await expect(g.locator(".su-co")).toContainText("Lina Essai"); await expect(g.locator(".su-co")).not.toContainText("exemple");
  await Promise.all([page.waitForEvent("download"), g.getByRole("button", { name: "Télécharger le CV" }).click()]);
  await Promise.all([page.waitForEvent("popup"), g.getByRole("link", { name: "Ouvrir l’annonce" }).click()]);
  await expect(g).toContainText("Alors Lina, c’est envoyé ?");
  await g.getByRole("button", { name: "Oui, c’est envoyé" }).click();
  await expect(page.locator(".su-me [aria-current]")).toContainText("Envoyées");
  await expect(barre(page).locator("b")).toHaveCount(0);
  await page.locator("[data-v=resultats]").click();
  await expect(page.locator(".su-rs")).toContainText("Belle semaine Lina");
  await expect(page.locator(".su-jo li")).toHaveCount(1);
  // deuxième téléchargement : une petite question, plus jamais la page
  await cv(page); await telecharger(page);
  const q = page.getByRole("dialog", { name: "C’est pour quelle offre ?" }); await expect(q).toBeVisible();
  await expect(propose(page)).toHaveCount(0);
  await q.getByRole("button", { name: "Pas cette fois" }).click();
  await expect(q).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("refus : le CV est dans « Mes projets », on ne redemande pas, et on peut changer d'avis", async ({ page }) => {
  test.setTimeout(120_000);
  await cv(page); await nom(page); await telecharger(page);
  await propose(page).getByRole("button", { name: "Non merci" }).click();
  await expect(page.locator(".toast")).toContainText("Mes projets");
  await telecharger(page); await page.waitForTimeout(1500);
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await page.goto("/fr/compte/");
  await expect(barre(page)).toHaveCount(0);
  await expect(page.locator(".ac-group", { has: page.getByRole("heading", { name: /^CV/ }) }).locator("li")).toHaveCount(2);
  await page.getByRole("button", { name: "Suivre mes candidatures" }).click();
  await expect(page).toHaveURL(new RegExp(SUIVI));
  await expect(barre(page)).toHaveCount(1);
});

test("CV fait avec une annonce : l'entreprise lue par l'IA est déjà là, et la suite s'ajoute toute seule", async ({ page }) => {
  test.setTimeout(120_000);
  await cv(page); await nom(page);
  const ad = "Maison Alba cherche un vendeur en boutique à Lyon. Accueil, conseil, caisse et inventaire. CDI.";
  await page.locator("#cvrail [data-v=outils]").click();
  await page.locator("#ad").fill(ad);
  await page.waitForFunction(() => localStorage.getItem("cutova-draft-resume-builder")?.includes("Lina Essai"));
  const id = await page.evaluate(() => { const s = localStorage.getItem("cutova-draft-resume-builder")!; return JSON.parse(s).id ?? /"id":"([^"]+)"/.exec(s)?.[1]; });
  await page.evaluate((id) => new Promise<void>((ok) => { const q = indexedDB.open("cutova-kv", 1); q.onsuccess = () => { const x = q.result.transaction("kv", "readwrite"); x.objectStore("kv").put({ entreprise: "Maison Alba", objet: "", lettre: ["Texte"], relance: "", questions: [], unsure: [], id: "" }, "pk-cv:" + id); x.oncomplete = () => { q.result.close(); ok(); }; }; }), id);
  await telecharger(page);
  await expect(propose(page).locator(".su-res")).toContainText("Maison Alba");
  await propose(page).getByRole("button", { name: "Oui, suivre mes candidatures" }).click();
  await page.getByRole("link", { name: "Voir mes candidatures" }).click();
  await expect(page.locator(".su-ad")).toContainText("Accueil, conseil, caisse");
});

test("page : adresse directe sans accord, puis ajout, réponse, relance, suppression annulée, tableau", async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 15, 10));
  await page.goto(SUIVI);
  await expect(page.locator("meta[name=robots]")).toHaveAttribute("content", /noindex/);
  await expect(page.getByRole("link", { name: "Créer mon CV" })).toBeVisible();
  await expect(page.locator(".su-me")).toHaveCount(0);
  await page.evaluate(() => localStorage.setItem("cutova-suivi", "[]")); await page.reload();
  await page.getByRole("button", { name: "Ajouter une candidature" }).click();
  const f = page.locator("dialog[open]"), choisi = page.locator(".su-me [aria-current]");
  await f.getByLabel("Poste").fill("Libraire"); await f.getByLabel("Entreprise").fill("Moka"); await f.getByLabel(/Texte de l’annonce/).fill("Accueil des clients et conseil.");
  await f.getByRole("button", { name: "Oui, c’est envoyé" }).click();
  await f.getByRole("button", { name: "Ajouter", exact: true }).click();
  await expect(choisi).toContainText("Envoyées"); await expect(page.locator(".su-de")).toContainText("Accueil des clients");
  await page.clock.setFixedTime(new Date(2026, 11, 25, 10)); await page.reload();
  await expect(page.locator(".su-it")).toContainText("Sans réponse depuis 10 jours");
  await page.getByRole("button", { name: "Voir le message de relance" }).click();
  await expect(f.locator("textarea")).toHaveValue(/Libraire le 15 décembre/);
  await f.getByRole("button", { name: "C’est envoyé" }).click();
  await expect(page.locator(".su-it")).not.toContainText("Sans réponse");
  await page.getByRole("button", { name: "J’ai une réponse" }).click();
  await f.getByRole("button", { name: "Entretien" }).click();
  await expect(choisi).toContainText("Entretiens");
  await page.getByLabel("Jour").fill("2026-12-25"); await page.getByLabel("Heure").fill("14:30"); await page.getByLabel("Heure").blur();
  await expect(page.locator(".su-it")).toContainText(/vendredi 25 décembre, 14\sh\s30/);
  // un refus après un entretien : l'entretien compte toujours
  await page.getByRole("button", { name: "J’ai une réponse" }).click(); await f.getByRole("button", { name: "Refus" }).click();
  await page.locator("[data-v=resultats]").click(); await page.getByRole("button", { name: "Mois" }).click();
  await expect(page.locator(".su-rg dl")).toHaveText("Envoyées1Entretiens1Refus1En attente0");
  await page.locator("[data-v=refus]").click();
  await page.getByRole("button", { name: "Supprimer du suivi" }).click();
  await expect(page.locator(".su-it")).toHaveCount(0);
  await page.locator(".toast").getByRole("button", { name: "Annuler" }).click();
  await expect(page.locator(".su-it")).toHaveCount(1);
  const [d] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Télécharger le tableau" }).click()]);
  expect(await readFile(await d.path(), "utf8")).toContain('"Libraire";"Moka";"Refus"');
});

test("téléphone : page et écran de proposition tiennent dans 360 px, bouton dans le menu", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 360, height: 740 });
  await cv(page); await nom(page); await telecharger(page);
  const d = propose(page); await expect(d).toBeVisible();
  expect(await d.evaluate((e) => e.scrollWidth)).toBeLessThanOrEqual(360);
  await d.getByLabel("Poste").fill("Vendeur"); await d.getByLabel("Entreprise").fill("Alba");
  await d.getByRole("button", { name: "Oui, suivre mes candidatures" }).click();
  await page.getByRole("link", { name: "Voir mes candidatures" }).click();
  await expect(page.locator(".su-it")).toHaveCount(1); await expect(page.locator(".su-de")).toBeHidden();
  await page.locator(".su-it").click(); await expect(page.locator(".su-de")).toBeVisible(); await expect(page.locator(".su-li")).toBeHidden();
  await page.getByRole("button", { name: "Retour à la liste" }).click(); await expect(page.locator(".su-li")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.locator("#burger").click();
  await expect(page.locator("#megain").getByRole("link", { name: /Mes candida/ })).toBeVisible();
});

const OFFRES = [
  { id: "1", poste: "Libraire", boite: "Moka", ville: "Lyon", contrat: "CDI", duree: "", salaire: "", date: "2026-12-14", lien: "https://exemple.fr/1", ad: "Conseil aux lecteurs, caisse et inventaire dans une librairie de quartier. Travail du mardi au samedi.", comp: ["Caisse"] },
  { id: "2", poste: "Vendeur", boite: "Alba", ville: "Lyon", contrat: "CDD", duree: "", salaire: "", date: "2026-12-15", lien: "https://exemple.fr/2", ad: "Rien en commun avec ce CV.", comp: [] },
];
test("offres : classées selon le CV, écartées, puis « Postuler » ouvre le CV avec l'annonce et tout se range ensemble", async ({ page }) => {
  test.setTimeout(150_000);
  const vus: string[] = [];
  await page.route("**/api/offres**", (r) => { vus.push(r.request().url()); return r.fulfill({ json: r.request().url().includes("metier") ? { exemple: false, offres: OFFRES } : { ouvert: true, exemple: false } }); });
  await cv(page); await nom(page); await telecharger(page);
  await propose(page).getByLabel("Poste").fill("Serveur"); await propose(page).getByLabel("Entreprise").fill("Zinc");
  await propose(page).getByRole("button", { name: "Oui, suivre mes candidatures" }).click();
  await page.getByRole("link", { name: "Voir mes candidatures" }).waitFor();
  // les compétences du CV gardé sur l'appareil
  await expect.poll(() => page.evaluate(() => new Promise<number>((ok) => { const q = indexedDB.open("cutova"); q.onsuccess = () => { const c = q.result.transaction("docs").objectStore("docs").count(); c.onsuccess = () => { q.result.close(); ok(c.result); }; }; }))).toBe(1);
  await page.evaluate(() => new Promise<void>((ok) => { const q = indexedDB.open("cutova"); q.onsuccess = () => { const x = q.result.transaction("docs", "readwrite"), s = x.objectStore("docs"); s.getAll().onsuccess = (e) => { for (const d of (e.target as IDBRequest).result) { d.state.d.skills = "Caisse, Conseil"; s.put(d); } }; x.oncomplete = () => { q.result.close(); ok(); }; }; }));
  await page.goto(SUIVI + "#offres"); await page.reload();
  await expect(page.locator(".su-lt h2")).toHaveText("2 offres pour vous, Lina");
  await expect(page.locator(".su-it b").first()).toHaveText("Libraire");
  await expect(page.locator(".su-ph")).toContainText("elle parle de Caisse et Conseil");
  expect(vus.join()).not.toMatch(/Lina|Caisse/);
  await page.locator(".su-it").nth(1).click(); await page.getByRole("button", { name: "Pas pour moi" }).click();
  await expect(page.locator(".su-it")).toHaveCount(1);
  await page.getByRole("button", { name: "Postuler" }).click();
  await page.waitForURL(/creer-cv\/\?offre=/); await page.locator("#tool[data-ready]").waitFor();
  await expect(page.locator("#ad")).toHaveValue(/librairie de quartier/);
  await expect(page.locator("#docname")).toHaveValue("CV Moka");
  await telecharger(page); await expect(page.locator(".toast")).toContainText("Rangé avec votre candidature");
  await page.goto(SUIVI + "#preparer");
  await expect(page.locator(".su-it")).toHaveCount(2); // aucune candidature en double
  await page.locator(".su-it", { hasText: "Moka" }).click();
  await expect(page.locator(".su-pa img")).toHaveCount(1, { timeout: 20_000 });
  await page.locator("[data-v=offres]").click(); await expect(page.locator(".su-it")).toHaveCount(0);
});

test("offres fermées : la rubrique n'existe pas", async ({ page }) => {
  await page.route("**/api/offres**", (r) => r.fulfill({ json: { ouvert: false } }));
  await page.goto(SUIVI); await page.evaluate(() => localStorage.setItem("cutova-suivi", "[]"));
  const p = page.waitForResponse(/api\/offres/); await page.reload(); await p;
  await expect(page.locator(".su-me")).toBeVisible(); await expect(page.locator("[data-v=offres]")).toHaveCount(0);
});

test("accessibilité : liste, détail et résultats, en clair et en sombre", async ({ page }) => {
  await page.goto(SUIVI); await page.evaluate(() => localStorage.setItem("cutova-suivi", "[]")); await page.reload();
  await page.getByRole("button", { name: "Ajouter une candidature" }).click();
  const f = page.locator("dialog[open]"); await f.getByLabel("Poste").fill("Libraire"); await f.getByLabel("Entreprise").fill("Moka"); await f.getByRole("button", { name: "Ajouter", exact: true }).click();
  for (const theme of ["light", "dark"]) for (const v of ["preparer", "resultats"]) {
    await page.evaluate((t) => { document.documentElement.dataset.theme = t; }, theme); await page.locator(`[data-v=${v}]`).click();
    const r = await new AxeBuilder({ page }).include("#suivi").analyze();
    expect(r.violations.map((x) => `${x.id} ${x.nodes[0].html}`)).toEqual([]);
  }
});
