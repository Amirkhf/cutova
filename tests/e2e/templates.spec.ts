import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";

/** Page « Tous les modèles », et modèles dans les vrais outils : pose, formats, retour à sa création, téléchargements. */
const open = async (page: Page, url: string) => { await page.goto(url); await page.locator("#tool[data-ready] .tpls").waitFor({ timeout: 20_000 }); };
const pick = async (page: Page, id: string) => { const b = page.locator(`.tpls [data-m="${id}"]`); await b.evaluate((e: HTMLElement) => e.click()); await expect(b).toHaveAttribute("aria-pressed", "true"); };
const download = async (page: Page, name = /^(Télécharger|Télécharger en PDF)$/) => { const [d] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name }).click()]); return { data: await readFile(await d.path()) }; };
/** Texte et taille des pages, lus par pdf.js dans la page. */
const readPdf = (page: Page, data: Buffer) => page.evaluate(async (b64) => {
  const lib = (globalThis as any).pdfjsLib ?? await new Promise((ok) => { const s = document.createElement("script"); s.src = "/app/lib/pdf.min.js"; s.onload = () => ok((globalThis as any).pdfjsLib); document.head.append(s); });
  lib.GlobalWorkerOptions.workerSrc = "/app/lib/pdf.worker.min.js"; const pdf = await lib.getDocument({ data: Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)), isEvalSupported: false }).promise, out = [];
  for (let i = 1; i <= pdf.numPages; i++) { const p = await pdf.getPage(i), v = p.getViewport({ scale: 1 }); out.push({ mm: [v.width, v.height].map((x) => Math.round(x / 72 * 25.4)), text: (await p.getTextContent()).items.map((x: any) => x.str).join(" ").replace(/\s+/g, " ") }) }
  return out;
}, data.toString("base64"));

test("page des modèles : recherche, type et style, adresse à partager", async ({ page }) => {
  await page.goto("/fr/modeles/");
  const cards = page.locator("#grid > a");
  await expect(cards).toHaveCount(148);
  await page.locator("#types").getByRole("button", { name: "Carte de visite" }).click();
  await expect(cards).toHaveCount(22);
  await page.locator("#styles").getByRole("button", { name: "Rétro" }).click();
  expect(await cards.count()).toBeLessThan(10);
  expect(new URL(page.url()).search).toBe("?type=carte&style=retro");
  await page.reload();
  await expect(page.locator("#types [aria-pressed=true]")).toHaveText("Carte de visite");
  await page.getByRole("searchbox").fill("barbier");
  await expect(cards).toHaveCount(1);
  await page.getByRole("searchbox").fill("zzzz");
  await page.getByRole("button", { name: "Tout afficher" }).click();
  await expect(cards).toHaveCount(148);
  await page.locator("#types").getByRole("button", { name: "Story" }).click();
  await expect(cards.first()).toHaveAttribute("href", /creer-story\/\?modele=/);
});

test("modèle choisi sur la page : posé dans l'outil, la création d'avant se retrouve", async ({ page }) => {
  await open(page, "/fr/outils/creer-affiche/");
  await page.getByRole("button", { name: "Texte", exact: true }).click();
  await page.getByRole("button", { name: "Un grand titre" }).click();
  await page.waitForTimeout(1200);
  await open(page, "/fr/outils/creer-affiche/?modele=marche");
  expect(new URL(page.url()).search).toBe("");
  await expect(page.locator('.tpls [data-m="marche"]')).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Reprendre ma création précédente" }).click();
  await expect(page.locator('.tpls [data-m="marche"]')).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("button", { name: "Éléments", exact: true }).click();
  await expect(page.locator(".lay")).toContainText("Un grand titre");
});

test("carte de visite : recto et verso, PDF à la bonne taille", async ({ page }) => {
  await open(page, "/fr/outils/carte-de-visite/?modele=gatsby");
  await expect(page.locator(".strip [data-p]")).toHaveCount(2);
  const pdf = await readPdf(page, (await download(page)).data);
  expect(pdf.map((p) => p.mm)).toEqual([[85, 55], [85, 55]]);
});

test("Instagram : portrait puis carré, image à la taille exacte", async ({ page }) => {
  await open(page, "/fr/outils/publication-instagram/");
  await pick(page, "latte");
  for (const [label, h] of [["Carré", 1080], ["Portrait", 1350]] as const) {
    await page.getByRole("button", { name: label, exact: true }).click();
    await expect(page.locator(".tpls img").first()).toHaveAttribute("src", h === 1080 ? /carre-/ : /post-/);
    const { data } = await download(page);
    expect([data.readUInt32BE(16), data.readUInt32BE(20)]).toEqual([1080, h]);
  }
});

test("diplôme : une page par nom avec un nouveau modèle", async ({ page }) => {
  await open(page, "/fr/outils/creer-diplome/?modele=confettis");
  await page.getByLabel("Une liste de noms, un par ligne").fill("Lina Benali\nYanis Morel\nMaya Fabre");
  const [d] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Créer la série" }).click()]);
  expect(await readPdf(page, await readFile(await d.path()))).toHaveLength(3);
});

test("présentation : PowerPoint avec un nouveau modèle", async ({ page }) => {
  await open(page, "/fr/outils/creer-presentation/?modele=deckelan");
  await expect(page.locator(".strip [data-p]")).toHaveCount(6);
  await page.getByRole("button", { name: "PowerPoint" }).click();
  expect((await download(page)).data.subarray(0, 2).toString()).toBe("PK");
});

test("CV : le texte se sélectionne, la personne écrite reste quand le modèle change", async ({ page }) => {
  await open(page, "/fr/outils/creer-cv/?modele=bistro");
  const one = await readPdf(page, (await download(page, /Télécharger en PDF/)).data);
  expect(one).toHaveLength(1);
  expect(one[0].text).toContain("Mathis Garnier CHEF DE PARTIE");
  await page.getByRole("button", { name: "Contenu", exact: true }).click();
  await page.getByLabel("Prénom et nom").fill("Zoé Lefort");
  await page.getByRole("button", { name: "Modèles", exact: true }).click();
  await pick(page, "code");
  const two = await readPdf(page, (await download(page, /Télécharger en PDF/)).data);
  expect(two).toHaveLength(1);
  expect(two[0].text).toContain("Zoé Lefort");
  expect((await download(page, /Télécharger en Word/)).data.subarray(0, 2).toString()).toBe("PK");
});
