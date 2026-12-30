import { expect, test, type Page } from "@playwright/test";

/** Le prix se voit avant tout clic, un seul nom est employé, et chaque proposition vient au bon moment, une seule fois. */
const offline = (page: Page) => page.route("**/api/**", (r) => r.fulfill({ status: r.request().url().includes("/auth/me") ? 401 : 204, json: {} }));

test("Tarifs : prix, liens et conditions d'accord entre eux", async ({ page }) => {
  await offline(page);
  await page.goto("/fr/");
  await expect(page.locator(".ho-p")).toContainText("4,99");
  await page.locator(".ho-p .pill").click();
  await expect(page).toHaveURL(/\/fr\/tarifs\/$/);
  await expect(page.locator(".ta-on")).toContainText("29,90");
  await expect(page.locator(".ta-on")).toContainText("Remboursé sous 14 jours");
  await expect(page.locator(".ta-s")).toHaveCount(8);
  for (const path of ["/fr/tarifs/", "/fr/conditions/", "/fr/confidentialite/", "/pricing/", "/terms/"]) {
    await page.goto(path);
    const text = await page.locator("body").innerText();
    expect(text).not.toContain("Cutova Plus");
    expect(text).not.toMatch(/abonnement Cutova|\bpacks?\b/i);
  }
});

test("téléphone : les tarifs sont dans le menu, rien ne dépasse", async ({ page }) => {
  await offline(page);
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/fr/tarifs/");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.locator("#burger").click();
  await expect(page.locator(".m-prix").last()).toContainText("4,99");
});

test("invitation : prénoms changés, la fête assortie se montre une fois avec son prix", async ({ page }) => {
  test.setTimeout(90_000);
  await offline(page);
  await page.goto("/fr/outils/creer-invitation/?modele=lune");
  const box = page.locator("#tool canvas.upper-canvas, #cved canvas.upper-canvas").first();
  await expect(box).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(1500);
  const b = (await box.boundingBox())!;
  await expect(page.locator(".pk-n")).toHaveCount(0);
  await page.mouse.dblclick(b.x + b.width / 2, b.y + b.height * 0.69);
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("Zoé");
  await page.keyboard.press("Escape");
  const n = page.locator(".pk-n");
  await expect(n).toContainText("4,99", { timeout: 30_000 });
  await expect(n.locator("canvas")).toHaveCount(3);
  await n.getByRole("button", { name: "Voir toute la fête" }).click();
  await expect(page.getByRole("heading", { name: "Ma fête" })).toBeVisible();
  await expect(n).toHaveCount(0);
});

test("CV : la candidature est proposée à côté du PDF gratuit, avec le prix", async ({ page }) => {
  await offline(page);
  await page.goto("/fr/outils/creer-cv/");
  await page.locator("#sheet .pg").waitFor({ timeout: 20_000 });
  await page.locator("#dl").click();
  await expect(page.locator("#modal .paye")).toContainText("4,99");
  await expect(page.locator("#cvrail .pass")).toHaveCount(1);
  await page.getByRole("button", { name: "Avec la lettre" }).click();
  await expect(page.locator("#ad")).toBeFocused();
});

test("lettre : la proposition suit ce qui est écrit, après les premières lignes", async ({ page }) => {
  await offline(page);
  await page.goto("/fr/outils/lettre-de-motivation/");
  await page.locator("#sheet .pg").waitFor({ timeout: 20_000 });
  await page.locator("#sheet [data-p='body.1']").click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("Bonjour,");
  await expect(page.locator(".pk-n")).toHaveCount(0);
  await page.keyboard.type(" je vous écris au sujet de ma candidature dans votre librairie.");
  await expect(page.locator(".pk-n")).toContainText("à partir de votre CV");
  await expect(page.locator(".pk-n")).toContainText("4,99");
});
