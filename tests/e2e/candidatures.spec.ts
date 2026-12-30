import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

/** Suivi des candidatures : tout reste sur l'appareil. */
test.beforeEach(async ({ page }) => { await page.route("**/api/**", (r) => r.fulfill({ status: 401, json: {} })); });
const open = async (page: Page, slug: string) => { await page.goto(`/fr/outils/${slug}/`); await page.locator("#tool[data-ready]").waitFor(); };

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

test("téléphone : le tableau tient dans 360 px", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await open(page, "suivi-candidatures");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});
