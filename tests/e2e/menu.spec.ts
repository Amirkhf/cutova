import { expect, test, type Page } from "@playwright/test";

/** Menu de gauche sur grand écran : un volet à côté de la barre, et le fichier avant l'outil. */
const PHOTO = "public/app/samples/product.webp";
const vo = (page: Page) => page.locator("#mega.on .vo");
const famille = (page: Page, nom: string) => page.locator("#nav button", { hasText: nom });
test.use({ viewport: { width: 1440, height: 900 } });
test.beforeEach(async ({ page }) => {
  await page.route("**/api/**", (r) => r.fulfill({ status: 401, json: {} }));
  await page.goto("/fr/");
});

test("barre : cinq familles, un trait, Mes projets, puis le compte", async ({ page }) => {
  await expect(page.locator("#head").getByRole("button").filter({ visible: true })).toHaveText(["Photo", "PDF", "Documents", "Design", "Vidéo"]);
  await expect(page.locator("#head").getByRole("link").filter({ visible: true })).toHaveText(["cutova", "Mes projets", ""]);
  await expect(page.getByRole("link", { name: "Mes projets" })).toHaveAttribute("href", "/fr/compte/");
});

test("survol : le volet s'ouvre après un court instant, garde sa largeur, puis se ferme", async ({ page }) => {
  // traverser la barre sans s'arrêter n'ouvre rien
  const b = (await famille(page, "Photo").boundingBox())!;
  await page.mouse.move(b.x + 20, b.y + 10);
  await page.mouse.move(900, 500, { steps: 3 });
  await page.waitForTimeout(500);
  await expect(vo(page)).toHaveCount(0);
  const largeurs = new Set<number>();
  for (const [nom, titre] of [["Photo", "Photo"], ["PDF", "PDF"], ["Documents", "Documents"], ["Design", "Design"], ["Vidéo", "Vidéo"]]) {
    await famille(page, nom).hover();
    await expect(vo(page).locator("h2")).toHaveText(titre);
    largeurs.add(Math.round((await vo(page).boundingBox())!.width));
  }
  expect([...largeurs]).toEqual([272]);
  await expect(page.locator("#scrim")).not.toHaveClass("on");
  await page.mouse.move(1000, 500);
  await expect(page.locator("#mega")).not.toHaveClass(/on/);
});

test("vers le volet en diagonale : la famille ne change pas en route", async ({ page }) => {
  await famille(page, "Photo").hover();
  await expect(vo(page).locator("h2")).toHaveText("Photo");
  const pdf = (await famille(page, "PDF").boundingBox())!;
  await page.mouse.move(pdf.x + pdf.width / 2, pdf.y + 6);
  await page.mouse.move(pdf.x + pdf.width - 4, pdf.y + 10, { steps: 4 });
  await page.mouse.move(pdf.x + pdf.width + 90, pdf.y + 60, { steps: 4 });
  await page.waitForTimeout(500);
  await expect(vo(page).locator("h2")).toHaveText("Photo");
});

test("clavier : ouvrir, parcourir, fermer et revenir au bouton", async ({ page }) => {
  await famille(page, "PDF").focus();
  await page.keyboard.press("Enter");
  await expect(vo(page).locator("h2")).toHaveText("PDF");
  await page.locator(".vo-l a").first().focus();
  await page.keyboard.press("Escape");
  await expect(page.locator("#mega")).not.toHaveClass(/on/);
  await expect(famille(page, "PDF")).toBeFocused();
});

test("garder ouvert : la page se décale, s'en souvient, et se rend libre d'un clic", async ({ page }) => {
  const gauche = () => page.evaluate(() => getComputedStyle(document.body).paddingLeft);
  await famille(page, "Photo").click();
  await page.locator("#pin").click();
  await expect.poll(gauche).toBe("356px");
  await page.reload();
  await expect(vo(page).locator("h2")).toHaveText("Photo");
  expect(await gauche()).toBe("356px");
  await famille(page, "Vidéo").click();
  await expect(vo(page).locator("h2")).toHaveText("Vidéo");
  // un outil a besoin de toute la largeur
  await page.goto("/fr/outils/creer-cv/");
  await expect.poll(gauche).not.toBe("356px");
  await page.goto("/fr/");
  await page.locator("#pin").click();
  await expect.poll(gauche).toBe("84px");
  await expect(page.locator("#mega")).not.toHaveClass(/on/);
});

test("déposer d'abord : le volet propose les bons outils, et le fichier arrive dedans", async ({ page }) => {
  const envois: string[] = [];
  page.on("request", (r) => { if (r.method() !== "GET" && !/\/api\/(stats|event|e)\b/.test(r.url())) envois.push(r.url()); });
  await famille(page, "Photo").click();
  let [c] = await Promise.all([page.waitForEvent("filechooser"), page.locator(".vo-d button").click()]);
  await c.setFiles(PHOTO);
  await expect(page.locator(".vo-f")).toContainText("product.webp");
  await expect(page.locator(".vo-l button")).toHaveCount(10);
  // la souris qui s'en va ne fait pas perdre le fichier
  await page.mouse.move(1100, 500);
  await page.waitForTimeout(600);
  await page.locator(".vo-l button", { hasText: "Compresser" }).click();
  await page.locator('#tool[data-ready="compress-image"]').waitFor();
  await expect(page.locator("#tool")).toContainText("product.webp");
  // plusieurs images dans PDF : seulement les outils qui les réunissent
  await page.goto("/fr/");
  await famille(page, "PDF").click();
  [c] = await Promise.all([page.waitForEvent("filechooser"), page.locator(".vo-d button").click()]);
  await c.setFiles([PHOTO, "public/app/samples/person.webp"]);
  await expect(page.locator(".vo-f")).toContainText("2 fichiers");
  await expect(page.locator(".vo-l button")).toHaveText(["Fusionner", "JPG en PDF"]);
  await page.locator(".vo-l button", { hasText: "JPG en PDF" }).click();
  await page.locator('#tool[data-ready="jpg-to-pdf"]').waitFor();
  await expect(page.getByRole("button", { name: "Retirer" })).toHaveCount(2);
  expect(envois).toEqual([]);
});

/** Chaque outil proposé doit vraiment ouvrir le fichier, pas redemander de le déposer. */
for (const [nom, fichier] of [["Photo", PHOTO], ["PDF", "tests/fixtures/deux-pages.pdf"], ["PDF", PHOTO], ["Vidéo", "public/app/samples/video.mp4"]]) {
  test(`${nom}, ${fichier.split(".").pop()} : tous les outils proposés prennent le fichier`, async ({ page }) => {
    test.setTimeout(180_000);
    const depose = async () => {
      await page.goto("/fr/");
      await famille(page, nom).click();
      const [c] = await Promise.all([page.waitForEvent("filechooser"), page.locator(".vo-d button").click()]);
      await c.setFiles(fichier);
      await page.locator(".vo-l button").first().waitFor();
    };
    await depose();
    const outils = await page.locator(".vo-l button").evaluateAll((l) => l.map((b) => (b as HTMLElement).dataset.s!));
    expect(outils.length).toBeGreaterThan(1);
    for (const s of outils) {
      await depose();
      await page.locator(`.vo-l [data-s="${s}"]`).click();
      await page.locator(`#tool[data-ready="${s}"]`).waitFor();
      await expect.soft(page.locator("#tool .drop"), s).toHaveCount(0, { timeout: 8000 });
    }
  });
}
