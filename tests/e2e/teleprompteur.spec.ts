import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { chromiumExecutablePath } from "../../playwright.config.ts";

/** Téléprompteur (caméra factice de Chrome) et suivi des candidatures. */
test.use({ permissions: ["camera", "microphone"], launchOptions: { executablePath: chromiumExecutablePath, args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] } });
test.beforeEach(async ({ page }) => { await page.route("**/api/**", (r) => r.fulfill({ status: 401, json: {} })); });
const open = async (page: Page, slug: string) => { await page.goto(`/fr/outils/${slug}/`); await page.locator("#tool[data-ready]").waitFor(); };

test("téléprompteur : le texte défile, la vidéo sort et passe à « Couper les silences »", async ({ page }) => {
  test.setTimeout(90_000);
  await open(page, "teleprompteur");
  const filmer = page.getByRole("button", { name: "Me filmer" });
  await expect(filmer).toBeDisabled();
  await page.locator(".tp-t textarea").fill("Bonjour à tous et bienvenue dans cette vidéo. ".repeat(30));
  await expect(page.locator(".tp-d")).toHaveText("240 mots, 1:43");
  await filmer.click();
  const film = page.locator(".tp"), haut = () => page.locator(".tp-z").evaluate((e) => e.scrollTop);
  await expect(film.locator("video")).toBeVisible();
  await film.getByRole("button", { name: "Vitesse +" }).click();
  await expect(film.locator(".tp-c").nth(1)).toContainText("1,1×");
  expect(await haut()).toBe(0);
  await film.getByRole("button", { name: "Commencer" }).click();
  await expect(film).toHaveClass(/on/, { timeout: 10_000 });
  await expect.poll(haut, { timeout: 10_000 }).toBeGreaterThan(20);
  await page.waitForTimeout(1500);
  await film.getByRole("button", { name: "Arrêter", exact: true }).click();
  await expect(film).toHaveCount(0);
  const [f] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Télécharger la vidéo" }).click()]);
  expect((await readFile(await f.path())).length).toBeGreaterThan(10_000);
  await page.getByRole("button", { name: "Couper les silences" }).click();
  await page.locator('#tool[data-ready="remove-silences"]').waitFor();
  await expect(page.locator(".si-g")).toBeVisible({ timeout: 20_000 });
});

test("téléprompteur : fermer coupe la caméra, le texte est gardé", async ({ page }) => {
  await open(page, "teleprompteur");
  await page.evaluate(() => { const m = navigator.mediaDevices, g = m.getUserMedia.bind(m); m.getUserMedia = async (c) => ((window as never as { flux: MediaStream }).flux = await g(c)); });
  await page.locator(".tp-t textarea").fill("Un petit texte.");
  await page.getByRole("button", { name: "Me filmer" }).click();
  await page.locator(".tp video").waitFor();
  await page.keyboard.press("Escape");
  await expect(page.locator(".tp")).toHaveCount(0);
  expect(await page.evaluate(() => (window as never as { flux: MediaStream }).flux.getTracks().every((p) => p.readyState === "ended"))).toBe(true);
  await page.reload();
  await expect(page.locator(".tp-t textarea")).toHaveValue("Un petit texte.");
});

test("candidatures : ajouter, déplacer, relancer, supprimer puis annuler, télécharger", async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 1, 10));
  await open(page, "suivi-candidatures");
  await page.getByRole("button", { name: "Ajouter une offre" }).click();
  const f = page.locator(".ca-f");
  await f.getByLabel("Poste").fill("Libraire <b>");
  await f.getByLabel("Entreprise").fill("Moka");
  await f.getByLabel("Lien de l’offre").fill("javascript:alert(1)");
  await f.getByRole("button", { name: "Ajouter" }).click();
  await expect(page.locator(".toast")).toContainText("pas valable");
  await f.getByLabel("Lien de l’offre").fill("exemple.fr/offre");
  await f.getByRole("button", { name: "Ajouter" }).click();
  const col = (n: string) => page.locator(".ca section", { has: page.getByRole("heading", { name: n }) });
  await expect(col("À envoyer").locator("article")).toContainText("Libraire <b>");
  await page.locator("article select").selectOption("1");
  await expect(col("Envoyées").locator("article small")).toHaveText("Relance dans 10 jours");
  await page.clock.setFixedTime(new Date(2026, 11, 12, 10));
  await page.reload();
  await expect(col("Envoyées").locator("article small")).toHaveText("À relancer");
  await page.getByRole("button", { name: "C’est fait" }).click();
  await expect(col("Envoyées").locator("article small")).toHaveText("Relance dans 10 jours");
  await page.locator("article").dragTo(col("Entretien"));
  await expect(col("Entretien").locator("article")).toHaveCount(1);
  await page.locator(".ca-o").click();
  await expect(f.getByRole("link", { name: "Ouvrir l’offre" })).toHaveAttribute("href", "https://exemple.fr/offre");
  await f.getByLabel("Entretien le").fill("2026-12-13");
  await f.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.locator("article small")).toHaveText("Demain");
  await page.locator(".ca-o").click();
  await f.getByRole("button", { name: "Supprimer" }).click();
  await expect(page.locator("article")).toHaveCount(0);
  await page.locator(".toast").getByRole("button", { name: "Annuler" }).click();
  await expect(page.locator("article")).toHaveCount(1);
  const [d] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Télécharger le tableau" }).click()]);
  expect(await readFile(await d.path(), "utf8")).toContain('"Libraire <b>";"Moka";"Entretien"');
});

test("téléphone : les deux outils tiennent dans 360 px", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  for (const s of ["teleprompteur", "suivi-candidatures"]) {
    await open(page, s);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), s).toBeLessThanOrEqual(360);
  }
});
