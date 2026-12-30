import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";

const open = async (page: Page, url: string) => {
  await page.goto(url);
  await page.locator("#tool[data-ready]").waitFor({ timeout: 20_000 });
};
const main = (page: Page) => page.locator("#tool .side .pill.main").last();
/** Ouvre la liste depuis `button`, cherche et choisit une police. */
const choose = async (page: Page, button: ReturnType<Page["locator"]>, name: string) => {
  await button.click();
  const box = page.getByRole("dialog", { name: "Choisir une police" });
  await box.getByRole("searchbox").fill(name);
  await box.getByRole("button", { name, exact: true }).click();
  await expect(box).toHaveCount(0);
  await expect(button).toHaveText(name);
};
const loaded = (page: Page, family: string) => page.evaluate((f) => [...document.fonts].some((x) => x.family.replace(/"/g, "") === f && x.status === "loaded"), family);
/** Noms des polices rangées dans un PDF (sans les flux compressés, pdf-lib les relit). */
const fontsIn = async (page: Page, path: string) => {
  const { PDFDocument, PDFName, PDFDict } = await import("pdf-lib");
  const doc = await PDFDocument.load(await readFile(path));
  return doc.context.enumerateIndirectObjects().flatMap(([, o]) => (o instanceof PDFDict && o.get(PDFName.of("BaseFont")) ? [String(o.get(PDFName.of("BaseFont")))] : []));
};
const download = async (page: Page, press: () => Promise<void>) => {
  const wait = page.waitForEvent("download");
  await press();
  return (await wait).path();
};

test("affiche : la police choisie s'applique, et revient après un rechargement", async ({ page }) => {
  const heavy: string[] = [];
  page.on("request", (r) => { if (/\/app\/fonts\/(g|noms)\/|fonts-list/.test(r.url())) heavy.push(r.url()); });
  await open(page, "/fr/outils/creer-affiche/");
  await expect(page.locator(".tpls button").first()).toBeVisible();
  expect(heavy, "le catalogue ne pèse rien tant qu'on ne l'ouvre pas").toEqual([]);
  await page.getByRole("button", { name: "Texte", exact: true }).click();
  await page.locator(".side .card2").first().click();
  await choose(page, page.locator("#tb .fontb"), "Abril Fatface");
  expect(await loaded(page, "CuAbrilFatface")).toBe(true);
  expect(heavy.filter((u) => u.includes("/g/")).every((u) => u.includes("AbrilFatface"))).toBe(true);
  await page.waitForTimeout(1200);
  await open(page, "/fr/outils/creer-affiche/");
  await expect.poll(() => loaded(page, "CuAbrilFatface")).toBe(true);
});

test("la liste : familles, recherche sans accent ni espace, récentes, raccourcis sans effet derrière", async ({ page }) => {
  await open(page, "/fr/outils/creer-affiche/");
  await page.getByRole("button", { name: "Texte", exact: true }).click();
  await page.locator(".side .card2").first().click();
  const button = page.locator("#tb .fontb"), box = page.getByRole("dialog", { name: "Choisir une police" }), rows = box.locator(".fontl button:visible");
  await button.click();
  await expect(rows.first().locator("svg")).toBeVisible();
  await box.getByRole("button", { name: "Manuscrites" }).click();
  await expect(box.getByRole("button", { name: "Pacifico", exact: true })).toBeVisible();
  await expect(box.getByRole("button", { name: "Roboto", exact: true })).toBeHidden();
  await box.getByRole("searchbox").fill("dancing SCRIPT");
  await expect(rows).toHaveCount(1);
  await box.getByRole("searchbox").fill("zzzz");
  await expect(box.getByText("Aucune police de ce nom.")).toBeVisible();
  await rows.first().waitFor({ state: "hidden" });
  await box.getByRole("button", { name: "Manuscrites" }).press("Delete");
  await page.keyboard.press("Escape");
  await expect(box).toHaveCount(0);
  await expect(button, "le texte choisi n'a pas été supprimé").toBeVisible();
  await button.click();
  await box.getByRole("button", { name: "Toutes" }).click();
  await box.getByRole("searchbox").fill("");
  await box.getByRole("button", { name: "Roboto", exact: true }).click();
  await button.click();
  await box.getByRole("button", { name: "Récentes" }).click();
  await expect(rows).toHaveCount(1);
});

test("CV : police des titres et du texte, dans le PDF", async ({ page }) => {
  test.setTimeout(60_000);
  await open(page, "/fr/outils/creer-cv/");
  const titre = page.locator("#sheet [data-h=exp]"), avant = await titre.evaluate((e) => getComputedStyle(e).fontFamily);
  for (const [label, name] of [["Toutes les polices, pour les titres", "Abril Fatface"], ["Toutes les polices, pour le texte", "Nunito"]]) {
    await page.locator("[data-a=p-gfont]").click();
    await page.getByRole("button", { name: label }).click();
    const box = page.getByRole("dialog", { name: "Choisir une police" });
    await box.getByRole("searchbox").fill(name);
    await box.getByRole("button", { name, exact: true }).click();
    await expect(box).toHaveCount(0);
  }
  await expect(page.locator("#sheet [data-p='exp.0.r']")).toHaveCSS("font-family", /CuNunito/);
  await page.getByRole("button", { name: "Télécharger" }).click();
  const names = (await fontsIn(page, (await download(page, () => page.locator("[data-a=pdf]").click()))!)).join();
  expect(names).toMatch(/Abril/);
  expect(names).toMatch(/Nunito/);
  expect(names).not.toMatch(/Instrument|DMSans/);
  // après le PDF, le panneau montre la candidature : on revient aux modèles
  await page.locator("#cvrail [data-v=modeles]").click();
  await page.locator("[data-a=p-gfont]").click();
  await page.getByRole("button", { name: "Polices du modèle" }).click();
  await expect(titre).toHaveCSS("font-family", avant);
});

test("document et lettre : la police choisie est dans le PDF", async ({ page }) => {
  test.setTimeout(60_000);
  await open(page, "/fr/outils/rapport-document/");
  await page.locator("[data-a=police]").click();
  await page.getByRole("dialog", { name: "Choisir une police" }).getByRole("searchbox").fill("Merriweather");
  await page.getByRole("dialog", { name: "Choisir une police" }).getByRole("button", { name: "Merriweather", exact: true }).click();
  await expect(page.locator("#corps")).toHaveCSS("font-family", /CuMerriweather/);
  await page.locator("#dl").click();
  expect((await fontsIn(page, (await download(page, () => page.locator("[data-a=pdf]").click()))!)).join()).toMatch(/Merriweather/);
  await open(page, "/fr/outils/lettre-de-motivation/");
  await page.locator("[data-a=p-gfont]").click();
  await page.getByRole("button", { name: "Toutes les polices, pour le texte" }).click();
  await page.getByRole("dialog", { name: "Choisir une police" }).getByRole("searchbox").fill("Merriweather");
  await page.getByRole("dialog", { name: "Choisir une police" }).getByRole("button", { name: "Merriweather", exact: true }).click();
  await expect(page.locator("#sheet [data-p='body.1']")).toHaveCSS("font-family", /CuMerriweather/);
  await page.locator("#dl").click();
  expect((await fontsIn(page, (await download(page, () => page.locator("[data-a=pdf]").click()))!)).join()).toMatch(/Merriweather/);
});

test("graphique : la police est dans le fichier SVG", async ({ page }) => {
  await open(page, "/fr/outils/creer-graphique/");
  await choose(page, page.locator(".side .fontb"), "Quicksand");
  const svg = await readFile((await download(page, () => page.getByRole("button", { name: "Télécharger en SVG" }).click()))!, "utf8");
  expect(svg).toContain("@font-face{font-family:Quicksand;");
  expect(svg).toContain('font-family="Quicksand,');
});

test("sur un téléphone : la liste tient dans l'écran, sans clavier ouvert", async ({ browser, baseURL }) => {
  const page = await browser.newPage({ baseURL, viewport: { width: 360, height: 700 }, isMobile: true, hasTouch: true });
  await open(page, "/fr/outils/creer-graphique/");
  await page.locator(".side .fontb").tap();
  const box = page.getByRole("dialog", { name: "Choisir une police" });
  await expect(box.locator(".fontl svg").first()).toBeVisible();
  expect(await box.evaluate((d) => { const r = d.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && Math.round(r.bottom) <= innerHeight; })).toBe(true);
  expect(await page.evaluate(() => document.activeElement?.tagName)).not.toBe("INPUT");
  await page.close();
});
