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

test("CV : aperçu mis en page, sauvegarde locale, PDF d'une puis de plusieurs pages", async ({ page }) => {
  await page.goto("/fr/outils/creer-cv/");
  await page.getByRole("button", { name: "Voir un exemple" }).click();
  await expect(page.locator(".cv-name")).toHaveText("Camille Martin");
  // La CSP interdit les styles en ligne : l'aperçu doit garder sa largeur A4 et sa colonne de couleur.
  await expect(page.locator(".cv")).toHaveCSS("width", "794px");
  await expect(page.locator(".cv-side")).toHaveCSS("background-color", "rgb(22, 32, 74)");
  expect((await saved(page, "Télécharger le PDF")).getPageCount()).toBe(1);

  await page.locator("textarea[name=d]").first().fill(Array.from({ length: 30 }, (_, i) => `Mission ${i + 1}`).join("\n"));
  const long = await saved(page, "Télécharger le PDF");
  expect(long.getPageCount()).toBe(2);
  expect(long.getTitle()).toBe("CV Camille Martin");

  await page.reload();
  await expect(page.locator(".cv-name")).toHaveText("Camille Martin");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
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
