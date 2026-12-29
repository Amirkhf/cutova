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

/** Crée un CV à la main depuis l'écran de départ : modèle, coordonnées, expérience, formation, compétences. */
async function writeCv(page: import("@playwright/test").Page): Promise<void> {
  await page.locator(".cv-start .cv-gallery button").first().click();
  for (const [name, value] of Object.entries({ prenom: "Camille", nom: "Martin", titre: "Chargée de clientèle", email: "camille@exemple.fr", tel: "06 12 34 56 78", ville: "Lyon" })) await page.locator(`.st-panel [name=${name}]`).fill(value);
  const fill = async (block: string, values: Record<string, string>) => {
    const box = page.locator("details.cv-block").filter({ has: page.locator("summary", { hasText: block }) });
    if (!(await box.evaluate((d: HTMLDetailsElement) => d.open))) await box.locator("summary").first().click();
    for (const [name, value] of Object.entries(values)) await box.locator(`[name=${name}]`).first().fill(value);
  };
  await fill("Expériences", { a: "Chargée de clientèle", b: "Assurances Rouget, Lyon", c: "2021 - 2025", d: "Suivi de 200 clients\nTraitement des réclamations" });
  await fill("Formation", { a: "BTS Négociation", b: "Lycée Lumière, Lyon", c: "2019 - 2021" });
  await fill("Compétences", { skills: "Excel, Accueil, Vente" });
}

test("CV : créé de A à Z avec photo, modèle changé, PDF d'une puis de plusieurs pages, sauvegarde", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto("/classic/fr/outils/creer-cv/");
  await expect(page.getByText(/import/i)).toHaveCount(0);
  await writeCv(page);
  const sheet = page.locator(".st-main .cv, .st-stage .cv").first();
  await expect(sheet).toContainText("Suivi de 200 clients");
  // Photo : ajoutée, puis changée de forme.
  await page.getByRole("button", { name: "Photo", exact: true }).click();
  await page.locator(".st-panel input[type=file]").setInputFiles("public/photos/portrait-1.webp");
  const photo = sheet.locator(".cv-photo");
  await expect(photo).toHaveAttribute("src", /^data:image\/png/);
  const round = await photo.getAttribute("src");
  await page.getByRole("button", { name: "Hexagone", exact: true }).click();
  await expect.poll(() => photo.getAttribute("src")).not.toBe(round);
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
  await page.goto("/classic/fr/outils/creer-cv/");
  await writeCv(page);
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
  await page.goto("/classic/fr/outils/fusionner-pdf/");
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
  await page.goto("/classic/fr/outils/fusionner-pdf/");
  await page.locator(".ed input[type=file]").setInputFiles({ name: "faux.pdf", mimeType: "application/pdf", buffer: Buffer.from("rien") });
  await expect(page.getByRole("status")).toContainText("faux.pdf");
});

/** Lecteur indépendant de notre code : pdf.js, dans Node. */
async function opens(bytes: Uint8Array, password?: string): Promise<number> {
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  return getDocument({ data: new Uint8Array(bytes), password, verbosity: 0 }).promise.then((d) => d.numPages, () => 0);
}
test("PDF : mot de passe mis puis retiré, rien n'est envoyé", async ({ page }) => {
  const posts: string[] = [];
  page.on("request", (r) => r.method() !== "GET" && !r.url().endsWith("/api/event") && posts.push(r.url()));
  const get = async (button: string) => { const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: button }).click()]); return { name: file.suggestedFilename(), data: await readFile(await file.path()) }; };
  const secret = "été-lampe-citron-42";
  await page.goto("/classic/fr/outils/proteger-pdf/");
  await page.locator("#app input[type=file]").setInputFiles(await samplePdf(3));
  const go = page.getByRole("button", { name: "Protéger et télécharger" });
  await expect(go).toBeDisabled();
  await page.getByLabel("Mot de passe du fichier").fill("1234");
  await expect(go).toBeDisabled();
  await page.getByLabel("Mot de passe du fichier").fill(secret);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  const locked = await get("Protéger et télécharger");
  expect(locked.name).toBe("essai-protege.pdf");
  await expect(page.locator(".pl-status")).toContainText("Nous avons vérifié");
  expect(locked.data.toString("latin1")).toContain("/AESV3");
  expect([await opens(locked.data), await opens(locked.data, "1234"), await opens(locked.data, secret)]).toEqual([0, 0, 3]);

  await page.goto("/classic/fr/outils/deverrouiller-pdf/");
  await page.locator("#app input[type=file]").setInputFiles({ name: locked.name, mimeType: "application/pdf", buffer: locked.data });
  await page.getByLabel("Mot de passe actuel").fill("faux mot de passe");
  await page.getByRole("button", { name: "Retirer le mot de passe" }).click();
  await expect(page.locator(".pl-status")).toContainText("mot de passe incorrect");
  await page.getByLabel("Mot de passe actuel").fill(secret);
  expect(await opens((await get("Retirer le mot de passe")).data)).toBe(3);
  expect(posts).toEqual([]);
});

test("Rapport : téléchargé en PDF protégé, avec le mot de passe proposé", async ({ page }) => {
  await page.goto("/classic/fr/outils/rapport-document/?template=stage");
  await expect(page.locator(".dc-text")).toContainText("Remerciements");
  await page.locator(".st-top").getByRole("button", { name: "Télécharger" }).click();
  await page.getByRole("button", { name: /PDF protégé/ }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Proposer un mot de passe solide" }).click();
  const password = await dialog.getByLabel("Mot de passe du fichier").inputValue();
  const [file] = await Promise.all([page.waitForEvent("download"), dialog.getByRole("button", { name: "Télécharger le PDF protégé" }).click()]);
  const data = await readFile(await file.path());
  expect(await opens(data)).toBe(0);
  expect(await opens(data, password)).toBeGreaterThan(4);
});

test("CV : « Mes CV » et « Mes projets » gardent chaque CV", async ({ page }) => {
  test.setTimeout(120_000);
  page.on("dialog", (d) => void d.accept());
  await page.goto("/classic/fr/outils/creer-cv/");
  await writeCv(page);
  const tab = page.getByRole("button", { name: "Mes CV", exact: true });
  await tab.click();
  await expect(page.locator(".st-panel .cv-mine > li input")).toHaveCount(1);
  // Un nouveau CV n'écrase pas le premier.
  await page.getByRole("button", { name: "Nouveau CV" }).click();
  await writeCv(page);
  await page.locator(".st-panel [name=prenom]").fill("Lina");
  await tab.click();
  await expect(page.locator(".st-panel .cv-mine > li input")).toHaveCount(2);
  await page.locator(".st-panel").getByLabel("Nom du CV").first().fill("CV boutique");
  await page.locator(".st-panel").getByLabel("Nom du CV").first().press("Enter");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  // Page « Mes projets », sans compte.
  await page.goto("/fr/compte/#projets");
  const cards = page.locator(".ac-local .h-recent > ul > li");
  await expect(cards).toHaveCount(2);
  await expect(cards.first()).toContainText("CV boutique");
  await expect(cards.first().locator(".cv")).toContainText("Lina Martin");
  await cards.nth(1).getByRole("link").click();
  await expect(page.locator(".cv-view .cv-name")).toHaveText("Camille Martin");
  await page.goto("/fr/compte/");
  await page.locator(".ac-local .h-recent > ul > li").first().getByRole("button").click();
  await expect(cards).toHaveCount(1);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.goto("/classic/fr/outils/creer-cv/");
  await expect(page.locator(".cv-start .cv-mine > li")).toHaveCount(1);
});
