import { expect, test, type Page } from "@playwright/test";

/** « Créer mon CV avec l'IA » : serveur simulé. Les réponses, le CV écrit, le vrai PDF relu, un autre style, puis la lettre. */
const LETTRE = { entreprise: "", objet: "Candidature au poste de conseiller clientèle", unsure: [], relance: "Je reviens vers vous.", lettre: ["Je conseille des clients chaque jour.", "Je serais ravi de vous rencontrer."], questions: [{ question: "Pourquoi nous ?", pistes: [] }] };
async function serve(page: Page, sansIa = false) {
  const sent: Record<string, string> = {};
  await page.route("**/api/**", (r) => {
    const u = new URL(r.request().url()).pathname, body = r.request().postData() ?? "", k = u.split("/").pop()!;
    if (u === "/api/auth/me") return r.fulfill({ json: { id: "u", email: "a@exemple.fr", name: "", plan: "plus", used: 0, quota: 1e8, canPay: true, until: Date.now() + 1e9, gift: null, prices: { 30: 499, 365: 2990 }, ai: true, reserve: false, verified: true, password: true, mail: false, session: "" } });
    if (u === "/api/packs/open") return r.fulfill({ json: { by: "plus" } });
    if (u.startsWith("/api/ai/")) sent[k] = body;
    if (sansIa && u.startsWith("/api/ai/")) return r.fulfill({ status: 503, json: { error: "ai_not_configured" } });
    if (k === "cv-lecture") return r.fulfill({ json: { full: true, result: { metier: "Conseiller clientèle", profil: "", experiences: [{ poste: "Vendeur", entreprise: "Maison Alba, Lyon", dates: "2021 à 2023", missions: ["Conseil à 40 clients par jour"] }], formations: [{ diplome: "BTS NDRC", ecole: "Lycée Lamartine", dates: "2021" }], competences: ["Vente", "Excel"], langues: ["Français"], certifications: [], loisirs: [] } } });
    if (k === "cv-precisions") return r.fulfill({ json: { full: true, result: { questions: [{ i: 0, question: "Chez Maison Alba, combien de personnes avez-vous formées ?", exemple: "Deux" }] } } });
    if (k === "cv-redaction") return r.fulfill({ json: { full: true, result: { titre: "Conseiller clientèle", profil: "Deux ans de conseil en boutique, auprès de 40 clients par jour.", skills: ["Relation client", "Vente", "Excel"], exp: [{ i: 0, d: "Conseil à 40 clients par jour\nFormation de deux collègues" }], unsure: [], pourquoi: "Votre contact quotidien avec les clients passe en premier." } } });
    if (k === "cv") return r.fulfill({ json: { full: true, result: LETTRE } });
    return r.fulfill({ status: 204 });
  });
  return sent;
}
const AD = "Boutique cherche conseiller clientèle : relation client, vente, Excel et Salesforce. Accueil des clients et relation client au quotidien.";
const next = (page: Page) => page.getByRole("button", { name: "Continuer", exact: true }).click();
async function start(page: Page) {
  await page.goto("/fr/outils/creer-cv/?onglet=outils");
  const go = page.getByRole("button", { name: "Préparer ma candidature" });
  if ((page.viewportSize()?.width ?? 0) < 760) await page.locator("#cvrail [data-v=outils]").click();
  await expect(go).toBeVisible();
  await expect(page.getByText("Créer mon CV avec l’IA")).toHaveCount(0);
  await page.locator("#ad").fill(AD); await go.click();
  await expect(page.locator(".gd-e")).toContainText("une seule fois, pas à chaque candidature");
  await page.getByRole("button", { name: "Commencer, 5 minutes" }).click();
}
async function identity(page: Page) {
  await page.getByLabel("Prénom").fill("Karim"); await page.getByLabel("Nom", { exact: true }).fill("Duval"); await next(page);
  await page.getByLabel("E-mail").fill("karim.duval@exemple.fr"); await page.getByLabel("Téléphone").fill("06 11 22 33 44"); await next(page);
  await page.getByLabel("Ville").fill("Lyon"); await next(page);
}
async function answers(page: Page, annonce = true) {
  await page.getByRole("button", { name: "Je travaille et je veux changer" }).click();
  await page.getByLabel("Métier recherché").fill("Conseiller clientèle"); await next(page);
  await next(page);
  await expect(page.getByRole("alert").filter({ hasText: "Remplissez une expérience" })).toBeVisible();
  await page.getByLabel("Poste", { exact: true }).fill("Vendeur"); await page.getByLabel("Entreprise et ville").fill("Maison Alba, Lyon"); await page.getByLabel("Dates").fill("2021 à 2023"); await page.getByLabel(/Ce que vous faisiez/).fill("Conseil à 40 clients par jour, avec Karim Duval"); await next(page);
  await page.getByLabel("Diplôme ou formation").fill("BTS NDRC"); await page.getByLabel("Année").fill("2021"); await next(page);
  if (annonce) await page.getByRole("button", { name: "Excel", exact: true }).click(); await page.getByLabel(annonce ? "Autres compétences" : "Vos compétences").fill("vente, caisse"); await next(page);
  await page.getByLabel("Langues").fill("Français"); await next(page);
  await page.getByRole("button", { name: "Passer cette question" }).click();
}

test("des questions au CV, puis un autre style et la lettre", async ({ page }) => {
  const sent = await serve(page);
  await start(page);
  await page.getByRole("button", { name: "Je n’en ai pas, commencer" }).click();
  await next(page);
  await expect(page.getByRole("alert").filter({ hasText: "prénom" })).toBeVisible();
  await identity(page); await answers(page);
  await page.getByRole("button", { name: "Écrire mon CV" }).click();
  await page.getByLabel(/combien de personnes/).fill("deux");
  await page.getByRole("button", { name: "Terminer mon CV" }).click();
  await expect(page.locator("#page")).toContainText("Formation de deux collègues");
  await expect(page.locator("#page")).toContainText("Karim Duval");
  await expect(page.locator(".gd .chk .ok")).toHaveCount(5, { timeout: 20_000 });
  await expect(page.locator(".gd-w")).toContainText("3 mots-clés de l’offre sur 5");
  expect(Object.values(sent).join("")).not.toMatch(/Karim|Duval|06 11|@exemple/);
  expect(sent["cv-redaction"]).toContain("deux");
  await page.locator(".gd-s button").nth(1).click();
  await expect(page.locator(".gd .chk .ok")).toHaveCount(5, { timeout: 20_000 });
  await page.getByRole("button", { name: "Oui, je garde ce CV" }).click();
  await page.getByRole("button", { name: "Oui, écrire ma lettre" }).click();
  await expect(page.getByRole("heading", { name: "Votre lettre" })).toBeVisible();
  expect(sent["cv"]).toContain("Salesforce");
  expect(sent["cv-redaction"]).toBeDefined();
  await page.reload();
  await expect(page.locator("#page")).toContainText("Karim Duval");
  // Annonce suivante : plus de questions, le CV en place est adapté.
  await page.locator("#cvrail [data-v=outils]").click();
  await page.getByRole("button", { name: "Essayer une autre offre" }).click();
  await page.locator("#ad").fill(AD + " Permis B demandé."); await page.getByRole("button", { name: "Préparer ma candidature" }).click();
  await expect(page.getByRole("heading", { name: "Votre lettre" })).toBeVisible();
  await expect(page.locator(".gd-e")).toHaveCount(0);
});

test("sans annonce, le parcours reste ouvert ; avec un CV neuf, les réponses gardées suffisent", async ({ page }) => {
  await serve(page);
  await page.goto("/fr/outils/creer-cv/?onglet=outils");
  await page.getByRole("button", { name: "Je n’ai pas d’annonce" }).click();
  await page.getByRole("button", { name: "Commencer, 5 minutes" }).click();
  await page.getByRole("button", { name: "Je n’en ai pas, commencer" }).click();
  await identity(page); await answers(page, false);
  await page.getByRole("button", { name: "Écrire mon CV" }).click();
  await page.getByRole("button", { name: "Terminer mon CV" }).click();
  await page.getByRole("button", { name: "Oui, je garde ce CV" }).click();
  await page.getByRole("button", { name: "Non merci" }).click();
  await page.locator("#cvrail [data-v=mescv]").click(); await page.getByRole("button", { name: "Nouveau CV" }).click();
  await page.locator("#cvrail [data-v=outils]").click();
  await page.locator("#ad").fill(AD); await page.getByRole("button", { name: "Préparer ma candidature" }).click();
  await expect(page.getByRole("heading", { name: /tout est là/ })).toBeVisible();
});

test("un ancien CV remplit les réponses, sans envoyer nom ni coordonnées", async ({ page }) => {
  const sent = await serve(page);
  const { PDFDocument, StandardFonts } = await import("pdf-lib"), doc = await PDFDocument.create(), font = await doc.embedFont(StandardFonts.Helvetica), p = doc.addPage();
  ["Karim DUVAL", "Vendeur", "karim.duval@exemple.fr", "06 11 22 33 44", "69003 Lyon", "Vendeur, Maison Alba, Lyon, 2021 à 2023", "Conseil à 40 clients par jour", "BTS NDRC, Lycée Lamartine, 2021"].forEach((s, i) => p.drawText(s, { x: 50, y: 780 - i * 24, size: 12, font }));
  await start(page);
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.getByRole("button", { name: /Téléverser mon CV/ }).click()]);
  await chooser.setFiles({ name: "cv.pdf", mimeType: "application/pdf", buffer: Buffer.from(await doc.save()) });
  await expect(page.getByLabel("Prénom")).toHaveValue("Karim"); await expect(page.getByLabel("Nom", { exact: true })).toHaveValue("Duval"); await next(page);
  await expect(page.getByLabel("Téléphone")).toHaveValue("06 11 22 33 44"); await next(page);
  await expect(page.getByLabel("Ville")).toHaveValue("Lyon"); await next(page);
  await page.getByRole("button", { name: "Je cherche du travail" }).click();
  await expect(page.getByLabel("Métier recherché")).toHaveValue("Conseiller clientèle");
  expect(sent["cv-lecture"]).toContain("Maison Alba");
  expect(sent["cv-lecture"]).not.toMatch(/Karim|DUVAL|06 11|@exemple/);
});

test("sans IA, les réponses font quand même un CV ; sur téléphone, rien ne dépasse", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await serve(page, true);
  await start(page);
  await page.getByRole("button", { name: "Je n’en ai pas, commencer" }).click();
  await identity(page);
  expect(await page.evaluate(() => document.querySelector("#app")!.scrollLeft)).toBe(0);
  await answers(page);
  await page.getByRole("button", { name: "Écrire mon CV" }).click();
  await page.getByRole("button", { name: "Faire le CV avec mes mots, sans IA" }).click();
  await expect(page.locator("#page")).toContainText("Conseil à 40 clients par jour");
  await expect(page.locator(".gd .chk .ok")).toHaveCount(5, { timeout: 20_000 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelector("#panel")!.scrollWidth <= document.querySelector("#panel")!.clientWidth)).toBe(true);
});
