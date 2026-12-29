import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { unzipSync } from "fflate";

/** « Continuer avec ce fichier » : le fichier passe d'un outil à l'autre sans téléchargement. */
const shot = async (page: Page, name: string) => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` }); };
const next = (page: Page) => page.locator("dialog.suite");
const carry = (page: Page) => page.getByRole("button", { name: "Continuer avec ce fichier" }).click();
let downloads = 0;
const errors: string[] = [];
test.beforeEach(({ page }) => {
  downloads = 0; errors.length = 0;
  page.on("download", () => downloads++);
  page.on("pageerror", (e) => errors.push(e.message));
});
test.afterEach(() => expect(errors).toEqual([]));

for (const [mode, viewport] of [["ordi", { width: 1280, height: 800 }], ["tel", { width: 390, height: 780 }]] as const) {
  test(`un rapport passe dans « Signer » sans téléchargement (${mode})`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/fr/outils/rapport-document/");
    await page.locator('[data-a="dl"]:visible').first().click();
    await shot(page, `${mode}-1-rapport`);
    await page.getByRole("button", { name: /Continuer avec ce PDF/ }).click();
    await expect(next(page).getByText("Signer")).toBeVisible({ timeout: 30_000 });
    await shot(page, `${mode}-2-choix`);
    await next(page).getByText("Signer").click();
    await page.waitForURL(/open=/);
    await expect(page.locator("#tool .stg canvas").first()).toBeVisible({ timeout: 30_000 });
    expect(downloads).toBe(0);
    await page.getByRole("button", { name: "Continuer avec ce fichier" }).waitFor();
    await shot(page, `${mode}-3-signer`);
  });
}

test("plusieurs photos passent ensemble dans un PDF, puis en ZIP", async ({ page }) => {
  await page.goto("/fr/outils/compresser-image/");
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.getByRole("button", { name: "Choisir des fichiers" }).click()]);
  await chooser.setFiles(["public/examples/person.webp", "public/examples/product.webp"]);
  await expect(page.getByRole("button", { name: "Tout télécharger (2)" })).toBeEnabled({ timeout: 30_000 });
  await shot(page, "photos-1");
  await carry(page);
  await expect(next(page)).toContainText("2 fichiers");
  await shot(page, "photos-2-choix");
  await next(page).getByText("JPG en PDF").click();
  await page.waitForURL(/open=/);
  await expect(page.locator("#tool .stg")).toBeVisible();
  await carry(page);
  await expect(next(page)).toContainText(".pdf");
  await expect(next(page).locator("b", { hasText: "ZIP" })).toBeVisible();
  expect(downloads).toBe(0);
  const [file] = await Promise.all([page.waitForEvent("download"), next(page).getByText("Mettre en ZIP").click()]);
  expect(file.suggestedFilename()).toBe("images.zip");
  const inside = unzipSync(new Uint8Array(await readFile(await file.path())));
  expect(Object.keys(inside)).toEqual(["images.pdf"]);
  // après coup, le bouton principal télécharge de nouveau
  await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Créer le PDF" }).click()]);
});

test("une vidéo coupée passe dans l'outil suivant", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/fr/outils/couper-video/");
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.getByRole("button", { name: "Choisir un fichier" }).click()]);
  await chooser.setFiles("tests/fixtures/clip.mp4");
  await carry(page);
  await expect(next(page)).toBeVisible({ timeout: 60_000 });
  await shot(page, "video-choix");
  await next(page).getByText("Vidéo verticale").click();
  await page.waitForURL(/open=/);
  await expect(page.locator("#tool .vid canvas").first()).toBeVisible({ timeout: 30_000 });
  expect(downloads).toBe(0);
});

test("une photo retouchée passe dans « Texte et prix »", async ({ page }) => {
  await page.goto("/fr/outils/ameliorer-photo/");
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.getByRole("button", { name: "Choisir un fichier" }).click()]);
  await chooser.setFiles("public/examples/product.webp");
  await page.locator("#dl").click();
  await carry(page);
  await next(page).getByText("Texte et prix").click();
  await page.waitForURL(/open=/);
  await expect(page.locator("#tool .stg canvas").first()).toBeVisible({ timeout: 30_000 });
  expect(downloads).toBe(0);
});

for (const [slug, first] of [["creer-cv", "Fusionner"], ["facture-devis", "Signer"]] as const) test(`${slug} : le premier choix est « ${first} »`, async ({ page }) => {
  await page.goto(`/fr/outils/${slug}/`);
  await page.locator('[data-a="dl"]:visible').first().click();
  await page.getByRole("button", { name: /Continuer avec ce PDF/ }).click();
  await expect(next(page).locator(".nx b").first()).toHaveText(first, { timeout: 30_000 });
  await shot(page, `${slug}-choix`);
  await next(page).locator(".nx").first().click();
  await page.waitForURL(/open=/);
  await expect(page.locator("#tool .stg canvas").first()).toBeVisible({ timeout: 30_000 });
  expect(downloads).toBe(0);
});
