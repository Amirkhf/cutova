import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { toolById, toolPath } from "../../src/catalog.ts";

/** Dégradés : fond, formes et texte d'un design, gardés dans le fichier téléchargé et après rechargement. */
const open = async (page: Page, id: string) => {
  await page.goto(toolPath(toolById(id), "fr"));
  await page.locator("#tool[data-ready]").waitFor();
};
const tab = (page: Page, name: string) => page.locator("#cvrail button", { hasText: name }).click();
const download = async (page: Page) => {
  await page.locator("#dl").click();
  const [file] = await Promise.all([page.waitForEvent("download"), page.locator("#pop .pill.main").click()]);
  await page.keyboard.press("Escape");
  return readFile(await file.path());
};
/** Couleurs de l'image aux points donnés (de 0 à 1). */
const colours = (page: Page, png: Buffer, at: number[][]) => page.evaluate(async ([b64, points]) => {
  const im = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))])), c = new OffscreenCanvas(im.width, im.height), x = c.getContext("2d")!;
  x.drawImage(im, 0, 0);
  return points.map(([u, v]) => [...x.getImageData(Math.floor(u * (im.width - 1)), Math.floor(v * (im.height - 1)), 1, 1).data.slice(0, 3)]);
}, [png.toString("base64"), at] as [string, number[][]]);
const near = (got: number[], want: number[]) => got.forEach((v, i) => expect(Math.abs(v - want[i])).toBeLessThan(14));
const setColour = (page: Page, n: number, value: string) => page.locator(".side .own input[type=color]:visible").nth(n).evaluate((e: HTMLInputElement, v) => { e.value = v; e.dispatchEvent(new Event("input")); e.dispatchEvent(new Event("change")); }, value);

test("fond de design : ses propres couleurs, sa direction, puis l'image et le rechargement", async ({ page }) => {
  await open(page, "instagram");
  await tab(page, "Fond");
  await page.getByRole("button", { name: "Tout effacer" }).click();
  await page.getByRole("button", { name: "Créer un dégradé" }).click();
  await setColour(page, 0, "#ff0000");
  await setColour(page, 1, "#0000ff");
  const png = await download(page), [top, bottom] = await colours(page, png, [[0.5, 0], [0.5, 1]]);
  near(top, [255, 0, 0]); near(bottom, [0, 0, 255]);
  // direction : 0° va de gauche à droite
  await page.getByLabel("Direction").fill("0");
  await page.waitForTimeout(900);
  await page.reload();
  await page.locator("#tool[data-ready]").waitFor();
  const again = await colours(page, await download(page), [[0, 0.5], [1, 0.5]]);
  near(again[0], [255, 0, 0]); near(again[1], [0, 0, 255]);
  // les réglages retrouvent le dégradé enregistré, une couleur unie le remplace
  await tab(page, "Fond");
  await expect(page.locator(".side .own input[type=color]")).toHaveCount(2);
  await expect(page.getByLabel("Direction")).toHaveValue("0");
  await page.getByRole("button", { name: "#131113" }).first().click();
  await expect(page.getByLabel("Direction")).toBeHidden();
});

test("changer de taille garde le dégradé d'un bord à l'autre", async ({ page }) => {
  await open(page, "instagram");
  await tab(page, "Fond");
  await page.getByRole("button", { name: "Tout effacer" }).click();
  await page.getByRole("button", { name: "Créer un dégradé" }).click();
  await setColour(page, 0, "#ff0000");
  await setColour(page, 1, "#0000ff");
  await tab(page, "Format");
  await page.getByLabel("Changer de format").selectOption("story-maker");
  await expect.poll(async () => { const b = await page.locator("#tool .view canvas").first().boundingBox(); return b!.height / b!.width; }).toBeGreaterThan(1.7);
  const [top, bottom] = await colours(page, await download(page), [[0.5, 0], [0.5, 1]]);
  near(top, [255, 0, 0]); near(bottom, [0, 0, 255]);
});

test("forme : le bouton de la barre ouvre le dégradé, une couleur unie l'enlève, sans mot parasite", async ({ page }) => {
  await open(page, "instagram");
  await tab(page, "Éléments");
  await page.getByRole("button", { name: "Carré", exact: true }).click();
  const bar = page.locator("#tb").getByRole("button", { name: "Couleur" }), dot = bar.locator("i"), card = page.locator("#pop .gradient");
  await expect(dot).not.toHaveCSS("background-image", /gradient/);
  await bar.click();
  await card.getByRole("button", { name: "Dégradé 2" }).click();
  await expect(dot).toHaveCSS("background-image", /gradient/);
  await card.getByRole("button", { name: "Ajouter une couleur" }).click();
  await expect(card.locator("input[type=color]")).toHaveCount(3);
  await card.getByRole("button", { name: "Rond" }).click();
  await expect(card).not.toContainText("false");
  await page.locator("#pop .sw button").first().click();
  await expect(dot).not.toHaveCSS("background-image", /gradient/);
  await expect(card.locator("input[type=color]:visible")).toHaveCount(0);
});
