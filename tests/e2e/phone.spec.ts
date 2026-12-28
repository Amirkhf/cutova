import { expect, test, type Page } from "@playwright/test";

/** Ce qui change sur un iPhone : Safari (pas de `ctx.filter`, base locale plus stricte) et les navigateurs de TikTok et d'Instagram. */
const open = async (page: Page, url: string) => {
  await page.goto(url);
  await page.locator("#tool[data-ready]").waitFor({ timeout: 20_000 });
};
const main = (page: Page) => page.locator("#tool .side .pill.main").last();

test("d'un outil de design à l'autre : chacun s'ouvre, la création reste", async ({ page }) => {
  test.setTimeout(60_000);
  for (const tool of ["creer-affiche", "creer-presentation", "publication-instagram", "creer-story"]) {
    await open(page, `/fr/outils/${tool}/`);
    await expect(page.locator(".tpls button").first()).toBeVisible();
    await page.waitForTimeout(900);
  }
  await open(page, "/fr/outils/creer-affiche/");
});

test("flouter une photo : la zone est vraiment lisse, sans gros carrés", async ({ page }) => {
  await open(page, "/fr/outils/flouter-photo/");
  await page.locator(".drop button", { hasText: /exemple/i }).click();
  await expect(page.locator(".view canvas").first()).toBeVisible();
  await page.waitForTimeout(500);
  // Dans la zone posée au départ (36 à 64 % en largeur, 40 à 60 % en hauteur), aucun saut net entre deux pixels voisins.
  const jump = await page.locator(".view canvas").first().evaluate((c: HTMLCanvasElement) => {
    const w = Math.round(c.width * .2), h = Math.round(c.height * .12), d = c.getContext("2d")!.getImageData(Math.round(c.width * .4), Math.round(c.height * .44), w, h).data;
    let max = 0;
    for (let y = 0; y < h; y++) for (let x = 1; x < w; x++) max = Math.max(max, Math.abs(d[(y * w + x) * 4 + 1] - d[(y * w + x - 1) * 4 + 1]));
    return max;
  });
  expect(jump).toBeLessThan(12);
});

for (const [app, ua] of [["TikTok", "musical_ly_41.0.0 BytedanceWebview/d8a21c6"], ["Instagram", "Instagram 400.0.0.1 (iPhone15,2; iOS 18_7)"]] as const) {
  test(`${app} : le fichier s'affiche au lieu d'un téléchargement ignoré`, async ({ browser, baseURL }) => {
    const page = await browser.newPage({ baseURL, viewport: { width: 390, height: 700 }, userAgent: `Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 ${ua}` });
    await open(page, "/fr/outils/code-qr/");
    await expect(page.locator(".inapp")).toContainText(`Vous êtes dans ${app}`);
    await main(page).click();
    const box = page.getByRole("dialog", { name: "Votre fichier est prêt" });
    await expect(box.locator("img")).toHaveJSProperty("complete", true);
    expect(await box.locator("img").evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(200);
    expect(await box.evaluate((e) => e.getBoundingClientRect().right <= innerWidth)).toBe(true);
    await box.getByRole("button", { name: "Fermer" }).click();
    await expect(box).toHaveCount(0);
    await page.close();
  });
}
