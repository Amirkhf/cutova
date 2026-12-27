import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFile } from "node:fs/promises";
import { PDFDocument } from "pdf-lib";

/** Documents (CV, PDF) : le fichier téléchargé est relu, sur le site construit (CSP de production). */
async function saved(page: import("@playwright/test").Page, button: string): Promise<PDFDocument> {
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: button }).click()]);
  return PDFDocument.load(await readFile(await file.path()));
}

async function samplePdf(pages: number) {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) doc.addPage([300, 400]);
  return { name: "essai.pdf", mimeType: "application/pdf", buffer: Buffer.from(await doc.save()) };
}

const OLD_CV = `Camille Martin
Chargée de clientèle
camille@exemple.fr
06 12 34 56 78

EXPÉRIENCES
Chargée de clientèle, Assurances Rouget, Lyon
2021 - 2025
- Suivi de 200 clients
- Traitement des réclamations

FORMATION
BTS Négociation, Lycée Lumière, Lyon
2019 - 2021

COMPÉTENCES
Excel, Accueil, Vente
`;
test("CV : ancien CV importé, modèle changé, PDF d'une puis de plusieurs pages, sauvegarde", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto("/fr/outils/creer-cv/");
  await page.locator("#app input[type=file]").first().setInputFiles({ name: "cv.txt", mimeType: "text/plain", buffer: Buffer.from(OLD_CV) });
  const sheet = page.locator(".st-main .cv, .st-stage .cv").first();
  await expect(sheet).toContainText("Suivi de 200 clients");
  await expect(page.locator("input[name=email]")).toHaveValue("camille@exemple.fr");
  // La CSP interdit les styles en ligne : l'aperçu doit garder sa largeur A4.
  await expect(sheet).toHaveCSS("width", "794px");
  await page.getByRole("button", { name: "Modèles", exact: true }).click();
  await page.locator(".cv-gallery button").nth(1).click();
  await expect(sheet).toContainText("Camille Martin");
  const pdf = () => saved(page, "Télécharger");
  const one = await pdf();
  expect(one.getPageCount()).toBe(1);
  expect(one.getTitle()).toBe("CV Camille Martin");

  await page.getByRole("button", { name: "Contenu", exact: true }).click();
  await page.locator("textarea[name=d]").first().fill(Array.from({ length: 45 }, (_, i) => `Mission ${i + 1}`).join("\n"));
  await expect.poll(async () => (await pdf()).getPageCount(), { timeout: 20_000 }).toBe(2);

  await page.reload();
  await expect(sheet).toContainText("Mission 45");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("CV : chacun des 50 modèles donne un PDF sur le site construit", async ({ page }) => {
  test.setTimeout(420_000);
  await page.goto("/fr/outils/creer-cv/");
  await page.locator("#app input[type=file]").first().setInputFiles({ name: "cv.txt", mimeType: "text/plain", buffer: Buffer.from(OLD_CV) });
  await page.getByRole("button", { name: "Modèles", exact: true }).click();
  const models = page.locator(".st-panel .cv-gallery button");
  await expect(models).toHaveCount(50);
  for (let i = 0; i < 50; i++) {
    await models.nth(i).click();
    const doc = await saved(page, "Télécharger");
    expect(doc.getPageCount(), `modèle ${i + 1}`).toBe(1);
  }
});

test("PDF : réunir, supprimer, tourner, écrire, numéroter ; aucun envoi de fichier", async ({ page }) => {
  const posts: string[] = [];
  page.on("request", (r) => r.method() !== "GET" && !r.url().endsWith("/api/event") && posts.push(r.url()));
  await page.goto("/fr/outils/fusionner-pdf/");
  await page.locator(".ed input[type=file]").setInputFiles([await samplePdf(2), await samplePdf(1)]);
  await expect(page.locator(".pdf-card")).toHaveCount(3);
  await page.getByRole("button", { name: "Supprimer la page 1" }).click();
  await page.getByRole("button", { name: "Tourner la page 2" }).click();
  await page.getByRole("checkbox", { name: "Numéros de page" }).check();
  await page.getByRole("button", { name: "Ouvrir la page 1" }).click();
  await page.getByRole("button", { name: "Ajouter du texte" }).click();
  await expect(page.locator(".pdf-mark")).toHaveText("Votre texte");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  const doc = await saved(page, "Télécharger le PDF");
  expect(doc.getPages().map((p) => p.getRotation().angle)).toEqual([0, 90]);
  expect(posts).toEqual([]);
});

test("PDF : un fichier illisible est refusé avec un message", async ({ page }) => {
  await page.goto("/fr/outils/fusionner-pdf/");
  await page.locator(".ed input[type=file]").setInputFiles({ name: "faux.pdf", mimeType: "application/pdf", buffer: Buffer.from("rien") });
  await expect(page.getByRole("status")).toContainText("faux.pdf");
});
