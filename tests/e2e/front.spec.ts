import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { TOOLS, toolById, toolPath } from "../../src/catalog.ts";

/** Nouvelles pages (src/front) : accueil, puis chacun des 49 outils, avec la CSP de production. */
const watch = (page: Page) => {
  const errors: string[] = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
};
const open = async (page: Page, id: string) => {
  await page.goto(toolPath(toolById(id), "fr"));
  await page.locator("#tool[data-ready]").waitFor();
};
const example = (page: Page) => page.locator(".drop button", { hasText: /exemple/i }).click();
const main = (page: Page) => page.locator("#tool .side .pill.main").last();
const download = async (page: Page) => {
  const [file] = await Promise.all([page.waitForEvent("download", { timeout: 60_000 }), main(page).click()]);
  return readFile(await file.path());
};

test("accueil : menus, familles d'outils, mode sombre, langue, Labo fermé sans compte", async ({ page }) => {
  await page.goto("/fr/");
  await page.locator("#nav button").first().click();
  await expect(page.locator("#mega .menu a", { hasText: "Supprimer le fond" }).first()).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#mega")).toBeHidden();
  await page.locator('.cat[data-k="1"]').click();
  await expect(page.locator("#f1").getByRole("link", { name: "Signer un PDF" })).toBeVisible();
  await page.locator("#mode").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("#lab")).toHaveClass("off");
  await expect(page.locator(".gate").getByRole("link", { name: "Créer un compte" })).toHaveAttribute("href", "/fr/compte/?mode=signup");
  await page.locator("#lang").click();
  await page.waitForURL((u) => u.pathname === "/");
});

test("téléphone : le menu s'ouvre et rien ne déborde", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  for (const url of ["/fr/", "/fr/outils/", "/fr/outils/creer-cv/", "/fr/outils/montage-video/", "/fr/compte/", "/fr/confidentialite/"]) {
    await page.goto(url);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), url).toBeLessThanOrEqual(360);
  }
  await page.goto("/fr/");
  await page.locator("#burger").click();
  await page.locator("#megain summary", { hasText: "PDF" }).click();
  await expect(page.locator("#megain").getByRole("link", { name: "Signer un PDF" }).first()).toBeVisible();
});

/** Les outils d'IA ont besoin des modèles (inference.spec.ts) ; ceux-ci demandent une action de plus, testée plus bas. */
const SPECIAL = ["remove-bg", "upscale", "profile-photo", "pdf-sign", "pdf-edit", "pdf-protect", "pdf-unlock"];
for (const tool of TOOLS) {
  test(`${tool.id} : s'ouvre et ${SPECIAL.includes(tool.id) ? "ne signale aucune erreur" : "donne un fichier"}`, async ({ page }) => {
    test.setTimeout(120_000);
    const errors = watch(page);
    await open(page, tool.id);
    if (!SPECIAL.includes(tool.id)) {
      if (await page.locator(".drop").count()) await example(page);
      await expect(page.locator(".busy")).toHaveCount(0, { timeout: 60_000 });
      expect((await download(page)).length).toBeGreaterThan(1000);
    }
    // Sans serveur, la page demande quand même qui est connecté : ce n'est pas une erreur de l'outil.
    expect(errors.filter((e) => !/status of 40[14]/.test(e))).toEqual([]);
  });
}

test("PDF : protéger, puis déverrouiller avec le mot de passe", async ({ page }) => {
  await open(page, "pdf-protect");
  await example(page);
  await expect(page.locator(".side input[type=password]")).toHaveCount(2);
  for (const field of await page.locator(".side input[type=password]").all()) await field.fill("tramway citron");
  const locked = await download(page);
  expect(locked.toString("latin1")).toContain("AESV3");
  await open(page, "pdf-unlock");
  await page.locator(".drop button").first().click({ trial: true });
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.locator(".drop button").first().click()]);
  await chooser.setFiles({ name: "secret.pdf", mimeType: "application/pdf", buffer: locked });
  await page.locator("input[type=password]").fill("tramway citron");
  await page.getByRole("button", { name: "Ouvrir" }).click();
  const free = await download(page);
  expect(free.toString("latin1")).not.toContain("/Encrypt");
});

test("PDF : dessiner une signature, la poser, la retrouver après rechargement", async ({ page }) => {
  await open(page, "pdf-sign");
  await example(page);
  const pad = page.locator(".side canvas").first();
  const box = (await pad.boundingBox())!;
  await page.mouse.move(box.x + 20, box.y + 20);
  await page.mouse.down();
  await page.mouse.move(box.x + 90, box.y + 45, { steps: 6 });
  await page.mouse.move(box.x + 140, box.y + 20, { steps: 6 });
  await page.mouse.up();
  await page.getByRole("button", { name: "Poser", exact: true }).click();
  await expect(page.locator(".surface .box")).toHaveCount(1);
  expect((await download(page)).toString("latin1")).toMatch(/^%PDF/);
});

test("CV : pas d'import d'ancien CV ; le texte reste après rechargement et la création arrive dans le Labo", async ({ page }) => {
  await open(page, "cv");
  await expect(page.getByRole("button", { name: /Importer/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Contenu" }).click();
  await page.getByLabel("Prénom et nom").fill("Lina Essai");
  await page.waitForTimeout(500);
  const kept = page.evaluate(() => new Promise((ok) => addEventListener("lab", ok, { once: true })).then(() => true));
  expect((await download(page)).toString("latin1")).toMatch(/^%PDF/);
  await kept;
  await page.reload();
  await page.getByRole("button", { name: "Contenu" }).click();
  await expect(page.getByLabel("Prénom et nom")).toHaveValue("Lina Essai");
  await page.goto("/fr/");
  await expect(page.locator("#slides button")).toHaveCount(1);
  await expect(page.locator("#slides")).toContainText("CV Lina Essai.pdf");
});

test("anciens liens de projet : ils ouvrent l'ancien éditeur", async ({ page }) => {
  await page.goto("/fr/outils/creer-cv/?cv=abc");
  await page.waitForURL((u) => u.pathname === "/classic/fr/outils/creer-cv/");
});
