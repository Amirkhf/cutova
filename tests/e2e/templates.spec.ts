import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";

/** Page « Tous les modèles », et modèles dans les vrais outils : pose, formats, retour à sa création, téléchargements. */
const open = async (page: Page, url: string) => { await page.goto(url); await page.locator("#tool[data-ready] .tpls").waitFor({ timeout: 20_000 }); };
const pick = async (page: Page, id: string) => { const b = page.locator(`.tpls [data-m="${id}"]`); await b.evaluate((e: HTMLElement) => e.click()); await expect(b).toHaveAttribute("aria-pressed", "true"); };
const download = async (page: Page, name = /^Télécharger en /) => { await page.locator("#dl").click(); const [d] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name }).click()]); await page.keyboard.press("Escape"); return { data: await readFile(await d.path()) }; };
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
  await page.getByRole("button", { name: "Calques", exact: true }).click();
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
  await page.locator("#cvrail").getByRole("button", { name: "En série" }).click();
  await page.getByLabel("Une liste de noms, un par ligne").fill("Lina Benali\nYanis Morel\nMaya Fabre");
  const [d] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Créer la série" }).click()]);
  expect(await readPdf(page, await readFile(await d.path()))).toHaveLength(3);
});

test("présentation : PowerPoint avec un nouveau modèle", async ({ page }) => {
  await open(page, "/fr/outils/creer-presentation/?modele=deckelan");
  await expect(page.locator(".strip [data-p]")).toHaveCount(6);
  await page.locator("#dl").click();
  await page.getByRole("button", { name: "PowerPoint", exact: true }).click();
  await page.keyboard.press("Escape");
  expect((await download(page)).data.subarray(0, 2).toString()).toBe("PK");
});

test("CV : écrire sur la page, changer de modèle, déplacer, télécharger", async ({ page }) => {
  test.setTimeout(60_000);
  const errors: string[] = []; page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => { if (m.type() === "error" && /Content Security/.test(m.text())) errors.push(m.text()); });
  await page.goto("/fr/outils/creer-cv/?modele=bistro");
  await page.locator("#sheet .pg").waitFor({ timeout: 20_000 });
  const cv = async (kind: string) => { await page.locator("#dl").click(); const [d] = await Promise.all([page.waitForEvent("download"), page.locator(`[data-a=${kind}]`).click()]); return readFile(await d.path()); };
  const one = await readPdf(page, await cv("pdf"));
  expect(one).toHaveLength(1);
  expect(one[0].text).toContain("Mathis Garnier CHEF DE PARTIE");
  for (const [p, x] of [["name.0", "Zoé"], ["name.1", "Lefort"]]) { await page.locator(`#sheet [data-p='${p}']`).click(); await page.keyboard.press("ControlOrMeta+a"); await page.keyboard.type(x); }
  await page.locator("#sheet [data-p=title]").click();
  // Après le premier téléchargement, le panneau montre la suite (pack « cv ») : les modèles restent à un clic.
  await page.locator("#cvrail [data-v=modeles]").click();
  await page.locator(".th[data-v=code]").click();
  await expect(page.locator("#sheet [data-p='name.1']")).toHaveText("Lefort");
  // Le nom déplacé et une illustration ajoutée : le texte du PDF reste du texte.
  const at = (await page.locator("#sheet [data-b=name]").first().boundingBox())!;
  await page.mouse.move(at.x + 12, at.y + 8); await page.mouse.down(); await page.mouse.move(at.x + 42, at.y + 28, { steps: 4 }); await page.mouse.up();
  const now = (await page.locator("#sheet [data-b=name]").first().boundingBox())!;
  expect(now.x - at.x).toBeGreaterThan(20);
  await page.locator("#cvrail [data-v=elements]").click();
  await page.locator("[data-a=cat][data-v=illus]").click();
  await page.locator("[data-item]").nth(3).click();
  const two = await readPdf(page, await cv("pdf"));
  // Le CV est maintenant le sien : le suivi des candidatures est proposé, une seule fois.
  await page.getByRole("button", { name: "Non merci" }).click();
  expect(two).toHaveLength(1);
  expect(two[0].text).toMatch(/Zoé\s+Lefort/);
  expect((await cv("word")).subarray(0, 2).toString()).toBe("PK");
  await page.reload();
  await expect(page.locator("#sheet [data-p='name.0']")).toHaveText("Zoé", { timeout: 20_000 });
  await expect(page.locator(".el")).toHaveCount(1);
  expect(errors).toEqual([]);
});

test("page « Modèles de CV » : sections, puis le modèle choisi s'ouvre dans l'éditeur, avec l'aide", async ({ page }) => {
  await page.goto("/fr/modeles/cv/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Modèles de CV gratuits");
  await expect(page.locator(".fam section a")).toHaveCount(46);
  await page.getByRole("link", { name: /Premier emploi/ }).click();
  await expect(page.locator('#tool[data-ready="resume-builder"]')).toBeVisible();
  await expect(page.locator("#sheet")).toContainText("Lina Benali");
  await page.getByRole("button", { name: "Aide", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Aide" }).getByRole("link", { name: "Modèles de CV gratuits" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Aide" })).toHaveCount(0);
});
