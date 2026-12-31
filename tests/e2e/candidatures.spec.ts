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
  const a = page.locator(".su-c"); await expect(a).toHaveCount(1);
  await expect(a).toContainText("Vendeur <b>");
  await expect(barre(page)).toContainText("1");
  // il a postulé : la semaine compte une candidature, la pastille s'en va
  await page.getByRole("button", { name: "J’ai postulé" }).click();
  await expect(page.locator(".su-gros")).toHaveText("1");
  await expect(barre(page).locator("b")).toHaveCount(0);
  // le CV envoyé se rouvre
  await a.locator(".su-o").click();
  await expect(page.getByRole("link", { name: "Ouvrir le lien de l’annonce" })).toHaveAttribute("href", "https://exemple.fr/offre");
  await expect(page.locator(".su-docs a")).toHaveAttribute("href", /creer-cv\/\?open=/);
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
  await page.locator(".su-o").click();
  await expect(page.locator(".su-t details")).toContainText("Accueil, conseil, caisse");
});

test("page : adresse directe sans accord, puis ajout, réponse, relance, suppression annulée, tableau", async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 15, 10));
  await page.goto(SUIVI);
  await expect(page.locator("meta[name=robots]")).toHaveAttribute("content", /noindex/);
  await expect(page.getByRole("link", { name: "Créer mon CV" })).toBeVisible();
  await expect(page.locator(".su-bilan")).toHaveCount(0);
  await page.evaluate(() => localStorage.setItem("cutova-suivi", "[]")); await page.reload();
  await page.getByRole("button", { name: "Ajouter une candidature" }).click();
  const f = page.locator("dialog[open]");
  await f.getByLabel("Poste").fill("Libraire"); await f.getByLabel("Entreprise").fill("Moka");
  await f.getByRole("button", { name: "Oui, c’est envoyé" }).click();
  await f.getByRole("button", { name: "Ajouter", exact: true }).click();
  await expect(page.locator(".su-jour h2")).toContainText("Aujourd’hui");
  await page.clock.setFixedTime(new Date(2026, 11, 25, 10)); await page.reload();
  await expect(page.locator(".su-auj")).toContainText("Relancer Moka");
  await page.getByRole("button", { name: "Voir le message" }).click();
  await expect(f.locator("textarea")).toHaveValue(/Libraire le 15 décembre/);
  await f.getByRole("button", { name: "C’est envoyé" }).click();
  await expect(page.locator(".su-auj")).not.toContainText("Relancer");
  await page.locator(".su-et").click();
  await f.getByRole("button", { name: "Entretien" }).click();
  await f.getByLabel("Jour").fill("2026-12-25"); await f.getByLabel("Heure").fill("14:30");
  await f.getByRole("button", { name: "Fermer" }).click();
  await expect(page.locator(".su-auj")).toContainText(/Entretien à 14\sh\s30/);
  await page.locator(".su-o").click();
  await f.getByRole("button", { name: "Supprimer du suivi" }).click();
  await expect(page.locator(".su-c")).toHaveCount(0);
  await page.locator(".toast").getByRole("button", { name: "Annuler" }).click();
  await expect(page.locator(".su-c")).toHaveCount(1);
  const [d] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Télécharger le tableau" }).click()]);
  expect(await readFile(await d.path(), "utf8")).toContain('"Libraire";"Moka";"Entretien"');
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
  await expect(page.locator(".su-c")).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.locator("#burger").click();
  await expect(page.locator("#megain").getByRole("link", { name: /Mes candida/ })).toBeVisible();
});
