import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFile } from "node:fs/promises";
import { PDFDocument } from "pdf-lib";
import { TOOLS, classicPath } from "../../src/catalog.ts";

/** Chaque outil de bout en bout, sur le site construit : on dépose un vrai fichier et on relit ce qui est téléchargé. */
const PERSON = "public/examples/person.webp";
const PRODUCT = "public/examples/product.webp";
const CLIP = "tests/fixtures/clip.mp4";

const open = (page: Page, id: string, lang: "fr" | "en" = "fr") => page.goto(classicPath(TOOLS.find((t) => t.id === id)!, lang));
const give = (page: Page, ...files: string[]) => page.locator("#app input[type=file]").first().setInputFiles(files);
async function save(page: Page, name: string | RegExp) {
  const button = page.getByRole("button", { name, exact: typeof name === "string" });
  await expect(button).toBeEnabled({ timeout: 60_000 });
  const [file] = await Promise.all([page.waitForEvent("download", { timeout: 90_000 }), button.click()]);
  const path = await file.path();
  if (process.env.KEEP) await file.saveAs(`${process.env.KEEP}/${test.info().title.replace(/\W+/g, "-")}-${file.suggestedFilename()}`);
  return { name: file.suggestedFilename(), data: await readFile(path) };
}
/** Relit une image : taille, transparence du coin, couleur moyenne du coin. */
const look = (page: Page, data: Buffer) => page.evaluate(async (bytes) => {
  const bitmap = await createImageBitmap(new Blob([new Uint8Array(bytes)]));
  const c = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d")!;
  c.drawImage(bitmap, 0, 0);
  const all = c.getImageData(0, 0, bitmap.width, bitmap.height).data;
  let clear = 0;
  for (let i = 3; i < all.length; i += 4) if (all[i] < 10) clear++;
  return { w: bitmap.width, h: bitmap.height, corner: [...all.slice(0, 4)], clear: clear / (all.length / 4) };
}, [...data]);
const probe = (page: Page, data: Buffer) => page.evaluate(async (bytes) => {
  const v = document.createElement("video");
  v.src = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: "video/mp4" }));
  await new Promise((ok, ko) => { v.onloadedmetadata = ok; v.onerror = () => ko(new Error("vidéo illisible")); });
  return { w: v.videoWidth, h: v.videoHeight, d: v.duration };
}, [...data]);
async function pdf(pages: number) {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) doc.addPage([300, 400]).drawText(`Page ${i + 1}`, { x: 40, y: 300 });
  return { name: "essai.pdf", mimeType: "application/pdf", buffer: Buffer.from(await doc.save()) };
}
async function photoPdf() {
  const { default: sharp } = await import("sharp");
  const doc = await PDFDocument.create();
  const image = await doc.embedJpg(await sharp(PERSON).resize(2800).jpeg({ quality: 98 }).toBuffer());
  doc.addPage([595, 842]).drawImage(image, { x: 40, y: 200, width: 500, height: 500 });
  return { name: "photos.pdf", mimeType: "application/pdf", buffer: Buffer.from(await doc.save()) };
}

let errors: string[] = [];
let posts: string[] = [];
test.beforeEach(({ page }) => {
  errors = [];
  posts = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" && /Content.Security|Refused/.test(m.text())) errors.push(m.text()); });
  page.on("request", (r) => { if (!["GET", "HEAD"].includes(r.method()) && !r.url().endsWith("/api/event") && !r.url().startsWith("blob:")) posts.push(r.url()); });
});
test.afterEach(() => { expect(errors).toEqual([]); expect(posts).toEqual([]); });

test("remove-bg", async ({ page }) => {
  test.setTimeout(180_000);
  await open(page, "remove-bg");
  await give(page, PERSON);
  const button = page.getByRole("button", { name: /^Télécharger/ }).first();
  await expect(button).toBeVisible({ timeout: 150_000 });
  const out = await look(page, (await save(page, /^Télécharger/)).data);
  expect(out).toMatchObject({ w: 1400, h: 1400 });
  expect(out.clear).toBeGreaterThan(0.3);
});

test("upscale", async ({ page }) => {
  test.setTimeout(180_000);
  await open(page, "upscale");
  const { default: sharp } = await import("sharp");
  await page.locator("#app input[type=file]").first().setInputFiles({ name: "petit.png", mimeType: "image/png", buffer: await sharp(PERSON).resize(120).png().toBuffer() });
  await page.getByRole("button", { name: /4×/ }).click();
  await expect(page.getByRole("button", { name: "Télécharger", exact: true })).toBeEnabled({ timeout: 150_000 });
  expect(await look(page, (await save(page, "Télécharger")).data)).toMatchObject({ w: 480, h: 480 });
});

test("compress-image", async ({ page }) => {
  await open(page, "compress-image");
  await give(page, PERSON);
  await page.getByLabel(/Poids cible/).fill("60");
  await page.getByLabel(/Poids cible/).blur();
  await expect(async () => { expect((await save(page, "Télécharger")).data.length).toBeLessThan(61 * 1024); }).toPass({ timeout: 30_000 });
});

test("convert-image", async ({ page }) => {
  await open(page, "convert-image");
  await give(page, PERSON);
  await page.getByRole("button", { name: "PNG", exact: true }).click();
  await page.getByRole("button", { name: "Côté maximum" }).click();
  await page.getByLabel("Taille en pixels").fill("400");
  const out = await save(page, "Convertir et télécharger");
  expect(out.name).toMatch(/\.png$/);
  expect(await look(page, out.data)).toMatchObject({ w: 400, h: 400 });
  await page.locator("#app input[type=file]").first().setInputFiles(PRODUCT);
  expect((await save(page, "Convertir 2 images")).name).toMatch(/\.zip$/);
});

test("blur", async ({ page }) => {
  await open(page, "blur");
  await give(page, PERSON);
  const canvas = page.locator(".tools-canvas").first();
  await expect(canvas).toBeVisible();
  const before = await look(page, (await save(page, "Télécharger")).data);
  const box = (await canvas.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.3);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.6, { steps: 5 });
  await page.mouse.up();
  await expect(page.getByRole("button", { name: "Retirer la dernière zone" })).toBeEnabled();
  const after = await save(page, "Télécharger");
  expect(await look(page, after.data)).toMatchObject({ w: before.w, h: before.h });
});

test("enhance", async ({ page }) => {
  await open(page, "enhance");
  await give(page, PERSON);
  await page.getByRole("button", { name: "Améliorer automatiquement" }).click();
  expect(await look(page, (await save(page, "Télécharger")).data)).toMatchObject({ w: 1400, h: 1400 });
});

test("photo-text", async ({ page }) => {
  await open(page, "photo-text");
  await give(page, PRODUCT);
  await page.getByLabel(/^Badge/).fill("-20 %");
  await page.getByLabel(/^Texte \(ex/).fill("Sac neuf, 45 €");
  expect((await look(page, (await save(page, "Télécharger")).data)).w).toBeGreaterThan(600);
});

test("logo", async ({ page }) => {
  await open(page, "logo");
  const { default: sharp } = await import("sharp");
  const logo = await sharp({ create: { width: 400, height: 300, channels: 3, background: "#ffffff" } }).composite([{ input: { create: { width: 160, height: 120, channels: 3, background: "#2546eb" } } }]).png().toBuffer();
  await page.locator("#app input[type=file]").first().setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: logo });
  await page.getByLabel(/Recadrer/).uncheck();
  const out = await look(page, (await save(page, "Télécharger")).data);
  expect(out).toMatchObject({ w: 400, h: 300 });
  expect(out.corner[3]).toBe(0);
  expect(out.clear).toBeCloseTo(1 - (160 * 120) / (400 * 300), 1);
});

test("signature", async ({ page }) => {
  await open(page, "signature");
  const { default: sharp } = await import("sharp");
  const ink = await sharp(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="400"><rect width="800" height="400" fill="#eceae4"/><path d="M120 260c60-180 120-180 100-20s60-120 110-60 60 60 130-20 100 60 220-30" fill="none" stroke="#1b2a6b" stroke-width="9"/></svg>')).png().toBuffer();
  await page.locator("#app input[type=file]").first().setInputFiles({ name: "sign.png", mimeType: "image/png", buffer: ink });
  const out = await look(page, (await save(page, "Télécharger")).data);
  expect(out.w).toBeLessThan(790);
  expect(out.clear).toBeGreaterThan(0.6);
});

test("profile-photo", async ({ page }) => {
  await open(page, "profile-photo");
  await give(page, PERSON);
  const out = await look(page, (await save(page, "Télécharger")).data);
  expect(out.w / out.h).toBeCloseTo(35 / 45, 1);
});

test("pdf-merge", async ({ page }) => {
  await open(page, "pdf-merge");
  await page.locator("#app input[type=file]").first().setInputFiles([await pdf(2), await pdf(1)]);
  await expect(page.locator(".pdf-card")).toHaveCount(3);
  expect((await PDFDocument.load((await save(page, "Télécharger le PDF")).data)).getPageCount()).toBe(3);
});

test("pdf-sign", async ({ page }) => {
  await open(page, "pdf-sign");
  await page.locator("#app input[type=file]").first().setInputFiles(await pdf(1));
  const pad = page.locator(".pdf-pad");
  if (!(await pad.isVisible().catch(() => false))) await page.getByRole("button", { name: /Ouvrir la page 1/ }).click({ timeout: 3000 }).catch(() => undefined);
  await expect(pad).toBeVisible();
  const box = (await pad.boundingBox())!;
  await page.mouse.move(box.x + 30, box.y + 40);
  await page.mouse.down();
  await page.mouse.move(box.x + 120, box.y + 80, { steps: 6 });
  await page.mouse.up();
  await page.getByRole("button", { name: "Placer la signature" }).click();
  await expect(page.locator(".pdf-mark img")).toBeVisible();
  const out = await save(page, "Télécharger le PDF");
  expect(out.data.includes("/Image")).toBe(true);
});

test("pdf-compress", async ({ page }) => {
  await open(page, "pdf-compress");
  const source = await photoPdf();
  await page.locator("#app input[type=file]").first().setInputFiles(source);
  await expect(page.locator(".pdf-card")).toHaveCount(1);
  const out = await save(page, "Compresser et télécharger");
  expect(out.data.length).toBeLessThan(source.buffer.length * 0.6);
  expect((await PDFDocument.load(out.data)).getPageCount()).toBe(1);
});

test("pdf-edit", async ({ page }) => {
  await open(page, "pdf-edit");
  const source = await pdf(1);
  await page.locator("#app input[type=file]").first().setInputFiles(source);
  await page.getByRole("button", { name: "Ajouter du texte" }).click();
  await page.getByLabel("Texte", { exact: true }).fill("Lu et approuvé : Zoé Łukasz");
  expect((await save(page, "Télécharger le PDF")).data.length).toBeGreaterThan(source.buffer.length + 1000);
});

test("pdf-split", async ({ page }) => {
  await open(page, "pdf-split");
  await page.locator("#app input[type=file]").first().setInputFiles(await pdf(3));
  const out = await save(page, "Un PDF par page");
  expect(out.name).toMatch(/\.zip$/);
  expect(out.data.toString("latin1").match(/PK\x01\x02/g)).toHaveLength(3);
});

test("pdf-organize", async ({ page }) => {
  await open(page, "pdf-organize");
  await page.locator("#app input[type=file]").first().setInputFiles(await pdf(3));
  await page.getByRole("button", { name: "Supprimer la page 1" }).click();
  await page.getByRole("button", { name: "Tourner la page 1" }).click();
  const doc = await PDFDocument.load((await save(page, "Télécharger le PDF")).data);
  expect(doc.getPages().map((p) => p.getRotation().angle)).toEqual([90, 0]);
});

test("pdf-to-jpg", async ({ page }) => {
  await open(page, "pdf-to-jpg");
  await page.locator("#app input[type=file]").first().setInputFiles(await pdf(2));
  const out = await save(page, "Télécharger en JPG");
  expect(out.data.toString("latin1").match(/PK\x01\x02/g)).toHaveLength(2);
});

test("jpg-to-pdf", async ({ page }) => {
  await open(page, "jpg-to-pdf");
  await give(page, PERSON, PRODUCT);
  await expect(page.locator(".pdf-card")).toHaveCount(2);
  expect((await PDFDocument.load((await save(page, "Télécharger le PDF")).data)).getPageCount()).toBe(2);
});

test("pdf-watermark", async ({ page }) => {
  await open(page, "pdf-watermark");
  const source = await pdf(2);
  await page.locator("#app input[type=file]").first().setInputFiles(source);
  await page.getByLabel(/Filigrane/).fill("BROUILLON");
  await page.getByLabel("Numéros de page").check();
  expect((await save(page, "Télécharger le PDF")).data.length).toBeGreaterThan(source.buffer.length + 500);
});

for (const [id, button] of [["letter", "Voir un exemple"], ["invoice", "Voir un exemple"]] as const) {
  test(id, async ({ page }) => {
    await open(page, id);
    await page.getByRole("button", { name: button }).click();
    const out = await save(page, "Télécharger le PDF");
    const doc = await PDFDocument.load(out.data);
    expect(doc.getPageCount()).toBe(1);
    expect(Math.round(doc.getPage(0).getWidth())).toBe(595);
    await page.reload();
    await expect(page.locator("#app input").filter({ hasNot: page.locator("[type=file]") }).first()).not.toHaveValue("");
  });
}

const DESIGNS = { poster: [2480, 3508], instagram: [1080, 1080], story: [1080, 1920], thumbnail: [1280, 720], "business-card": [2008, 1299] } as const;
/** Éditeur de design prêt ; `blank` : page vide. */
async function design(page: Page, id: string, blank = true) {
  await open(page, id);
  await expect(page.locator(".dz")).toHaveAttribute("data-ready", "1");
  if (blank) await page.getByRole("button", { name: "Page vide" }).click();
}
const tab = (page: Page, name: string) => page.locator(".st-rail").getByRole("button", { name }).click();
const app = (page: Page, name: string) => page.locator(".st-app").filter({ has: page.locator("strong").getByText(name, { exact: true }) }).click();
async function saveDesign(page: Page, name: RegExp) {
  const again = page.getByRole("button", { name: "Choisir un autre type de fichier" });
  if (await again.isVisible()) { await again.click(); await expect(page.locator(".st-download").first()).toBeVisible(); }
  if (!(await page.locator(".st-download").first().isVisible())) await page.locator(".st-top").getByRole("button", { name: "Télécharger" }).click();
  const file = await save(page, name);
  await expect(page.locator(".st-success")).toBeVisible();
  return file;
}
/** Couleur au milieu de la page à l'écran. */
const middle = (page: Page) => page.locator(".dz-page > canvas").evaluate((c: HTMLCanvasElement) => [...c.getContext("2d")!.getImageData(c.width / 2, c.height / 2, 1, 1).data]);

for (const [id, [w, h]] of Object.entries(DESIGNS)) {
  test(`design ${id}`, async ({ page }) => {
    test.setTimeout(90_000);
    await design(page, id, false);
    expect(await look(page, (await saveDesign(page, /en PNG/)).data)).toMatchObject({ w, h });
    const size = (await PDFDocument.load((await saveDesign(page, /en PDF/)).data)).getPage(0).getSize();
    if (id === "poster") expect(Math.round(size.width)).toBe(595);
    if (id === "business-card") expect(Math.round(size.width)).toBe(241);
  });
}

test("design : écrire sur la page, déplacer, tourner, annuler, calques, sauvegarde", async ({ page }) => {
  await design(page, "instagram");
  await tab(page, "Texte");
  await page.getByRole("button", { name: "Grand titre" }).click();
  const frame = page.locator(".dz-frame");
  const at = async () => (await frame.boundingBox())!;
  const first = await at();
  await page.mouse.dblclick(first.x + first.width / 2, first.y + first.height / 2);
  await page.locator(".dz-edit").fill("Bonjour à tous");
  await page.keyboard.press("Escape");
  const start = await at();
  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
  await page.mouse.down();
  await page.mouse.move(start.x + start.width / 2 + 60, start.y + start.height / 2 + 110, { steps: 8 });
  await page.mouse.up();
  expect((await at()).y).toBeGreaterThan(start.y + 90);
  await page.keyboard.press("Control+z");
  expect((await at()).y).toBeCloseTo(start.y, 0);
  await page.keyboard.press("Control+Shift+z");
  expect((await at()).y).toBeGreaterThan(start.y + 90);
  const turn = (await page.locator(".dz-turn").boundingBox())!;
  await page.mouse.move(turn.x + 7, turn.y + 7);
  await page.mouse.down();
  await page.mouse.move(turn.x + 160, turn.y - 60, { steps: 8 });
  await page.mouse.up();
  expect((await at()).height).toBeGreaterThan(start.height + 20);
  await tab(page, "Importer");
  await page.locator(".st-panel input[type=file]").setInputFiles(PERSON);
  await expect(page.getByRole("button", { name: "Supprimer le fond" })).toBeVisible();
  await tab(page, "Calques");
  await expect(page.locator(".dz-layer")).toHaveText(["Image", "Bonjour à tous"]);
  await page.waitForTimeout(900);
  await page.reload();
  await expect(page.locator(".dz")).toHaveAttribute("data-ready", "1");
  await tab(page, "Calques");
  await expect(page.locator(".dz-layer")).toHaveText(["Image", "Bonjour à tous"]);
  await page.locator(".dz-layer").first().click();
  await page.locator(".dz-page").focus();
  await page.keyboard.press("Delete");
  await expect(page.locator(".dz-layer")).toHaveCount(1);
});

test("design : options du texte", async ({ page }) => {
  await design(page, "instagram");
  await tab(page, "Texte");
  await page.getByRole("button", { name: "Grand titre" }).click();
  const shot = () => page.locator(".dz-page > canvas").evaluate((c: HTMLCanvasElement) => c.toDataURL());
  let before = await shot();
  const changed = async (act: () => Promise<unknown>) => { await act(); await expect.poll(shot).not.toBe(before); before = await shot(); };
  for (const name of ["Italique", "Souligné", "Barré", "Majuscules", "Liste à puces", "Plus grand"]) await changed(() => page.getByRole("button", { name, exact: true }).click());
  await changed(() => page.getByLabel("Police", { exact: true }).selectOption("Pacifico"));
  await page.getByRole("button", { name: "Effets", exact: true }).click();
  for (const name of ["Ombre nette", "Relief", "Néon", "Creux", "Fond", "Écho"]) await changed(() => page.locator(".st-pop").getByRole("button", { name, exact: true }).click());
  await page.getByRole("button", { name: "Couleur", exact: true }).click();
  await changed(() => page.locator(".st-pop").getByRole("button", { name: "Couleur #d7263d" }).last().click());
  await page.getByRole("button", { name: "Espacement" }).click();
  await changed(() => page.getByLabel("Entre les lettres").fill("0.4"));
});

test("design : éléments, recherche, cadre photo, tableau et graphique", async ({ page }) => {
  await design(page, "instagram");
  await tab(page, "Éléments");
  await page.getByLabel(/^Chercher/).fill("sapin");
  await page.getByRole("button", { name: "sapin noël" }).click();
  await expect.poll(async () => (await middle(page)).slice(0, 3)).not.toEqual([255, 255, 255]);
  await page.locator(".dz-page").focus();
  await page.keyboard.press("Delete");
  await page.getByLabel(/^Chercher/).fill("");
  await page.getByRole("button", { name: "Cadre 3" }).click();
  const empty = await middle(page);
  await tab(page, "Importer");
  await page.locator(".st-panel input[type=file]").setInputFiles(PERSON);
  await expect.poll(() => middle(page)).not.toEqual(empty);
  await tab(page, "Calques");
  await expect(page.locator(".dz-layer")).toHaveText(["Image"]);
  await tab(page, "Éléments");
  await page.getByRole("button", { name: "Tableau 2 × 3" }).click();
  await page.getByRole("button", { name: "Données" }).click();
  await page.getByLabel("Ligne 2, colonne 1").fill("Prix");
  await page.getByRole("button", { name: "Colonne en plus" }).click();
  await expect(page.locator(".st-cells input")).toHaveCount(9);
  await expect(page.getByLabel("Ligne 2, colonne 1")).toHaveValue("Prix");
  await page.keyboard.press("Escape");
  await page.locator(".st-tile--word", { hasText: "Anneau" }).click();
  for (const name of ["Barres", "Courbe", "Anneau"]) await page.locator(".st-tools").getByRole("button", { name }).click();
  await tab(page, "Calques");
  await expect(page.locator(".dz-layer")).toHaveText(["Graphique", "Tableau", "Image"]);
});

test("design : grille remplie par plusieurs photos", async ({ page }) => {
  await design(page, "instagram");
  await tab(page, "Éléments");
  await page.getByRole("button", { name: "Grille 1", exact: true }).click();
  await tab(page, "Importer");
  await page.locator(".st-panel input[type=file]").setInputFiles([PERSON, PRODUCT]);
  await expect(page.locator(".st-upload")).toHaveCount(2);
  await tab(page, "Calques");
  await expect(page.locator(".dz-layer")).toHaveText(["Image", "Image"]);
});

test("design : menu du clic droit, copier, grouper, verrouiller, ordre", async ({ page }) => {
  await design(page, "instagram");
  await tab(page, "Éléments");
  await page.getByRole("button", { name: "Pastille" }).first().click();
  const b = (await page.locator(".dz-frame").boundingBox())!;
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2, { button: "right" });
  await page.getByRole("menuitem", { name: /Dupliquer/ }).click();
  await tab(page, "Calques");
  await expect(page.locator(".dz-layer")).toHaveCount(2);
  await page.locator(".dz-page").focus();
  await page.keyboard.press("Control+c");
  await page.locator(".dz-page").evaluate((el) => el.dispatchEvent(new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData: new DataTransfer() })));
  await expect(page.locator(".dz-layer")).toHaveCount(3);
  await page.keyboard.press("Control+a");
  await page.keyboard.press("Control+g");
  await page.keyboard.press("Escape");
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  await expect(page.locator(".dz-layer[aria-pressed=true]")).toHaveCount(3);
  await page.getByRole("button", { name: "Verrouiller" }).click();
  await page.locator(".dz-page").focus();
  await page.keyboard.press("Delete");
  await expect(page.locator(".dz-layer")).toHaveCount(3);
  await page.getByRole("button", { name: "Déverrouiller" }).click();
  await page.locator(".dz-page").focus();
  await page.keyboard.press("Delete");
  await expect(page.locator(".dz-layer")).toHaveCount(0);
});

test("design : dessiner et gommer", async ({ page }) => {
  await design(page, "instagram");
  await tab(page, "Dessin");
  await page.getByRole("button", { name: "Crayon" }).click();
  const b = (await page.locator(".dz-page").boundingBox())!;
  const drag = async () => { await page.mouse.move(b.x + 100, b.y + b.height / 2); await page.mouse.down(); await page.mouse.move(b.x + b.width - 100, b.y + b.height / 2, { steps: 12 }); await page.mouse.up(); };
  await drag();
  expect((await middle(page))[0]).toBeLessThan(60);
  await page.getByRole("button", { name: "Gomme" }).click();
  await drag();
  expect((await middle(page))[0]).toBe(255);
});

test("design : marque, code QR, projets", async ({ page }) => {
  await design(page, "instagram");
  await tab(page, "Style");
  await page.getByLabel("Nouvelle couleur de marque").fill("#12ab34");
  await expect(page.getByRole("button", { name: "Retirer #12ab34" })).toBeVisible();
  await expect(page.locator(".st-coach")).toContainText("1/4");
  await tab(page, "Applis");
  await app(page, "Code QR");
  await page.getByLabel("Adresse du site").fill("https://cutova.app/");
  await page.getByRole("button", { name: "Ajouter le code QR" }).click();
  await expect(page.locator(".dz-frame.is-many")).toBeVisible();
  await page.getByLabel("Nom du projet").fill("Mon essai");
  await page.getByLabel("Nom du projet").blur();
  await page.waitForTimeout(900);
  await tab(page, "Projets");
  await expect(page.getByRole("button", { name: "Ouvrir Mon essai" })).toBeVisible();
  await page.getByRole("button", { name: "Nouveau projet" }).click();
  await expect(page.getByLabel("Nom du projet")).toHaveValue("");
  await tab(page, "Projets");
  await page.getByRole("button", { name: "Ouvrir Mon essai" }).click();
  await expect(page.getByLabel("Nom du projet")).toHaveValue("Mon essai");
  await page.waitForTimeout(300);
  await page.goto("/fr/compte/");
  await page.getByRole("link", { name: /Mon essai/ }).click();
  await expect(page.locator(".dz")).toHaveAttribute("data-ready", "1");
  await expect(page.getByLabel("Nom du projet")).toHaveValue("Mon essai");
});

test("design : chaque appli de dessin ajoute quelque chose", async ({ page }) => {
  test.setTimeout(90_000);
  await design(page, "instagram");
  const runs: [string, string][] = [["Code-barres", "Ajouter le code-barres"], ["Tableau ou graphique", "Ajouter à la page"], ["Calendrier", "Ajouter ce mois"], ["Nuage de mots", "Créer le nuage"], ["Frise", "Ajouter la frise"], ["Organigramme", "Ajouter l'organigramme"], ["Liste à cocher", "Ajouter la liste"], ["Pourcentage", "Ajouter"], ["Tampon", "Ajouter le tampon"], ["Étiquette de prix", "Ajouter l'étiquette"], ["Motifs", "Motif 3"], ["Vagues", "Ajouter les vagues"], ["Confettis", "Lancer les confettis"]];
  for (const [name, go] of runs) {
    if (!(await page.getByRole("button", { name: "Page vide" }).isVisible())) await tab(page, "Modèles");
    await page.getByRole("button", { name: "Page vide" }).click();
    await tab(page, "Applis");
    const back = page.getByRole("button", { name: "Toutes les applis" });
    if (await back.isVisible()) await back.click();
    await app(page, name);
    await page.locator(".st-panel").getByRole("button", { name: go, exact: true }).click();
    await expect(page.locator(".dz-frame").first(), name).toBeVisible();
  }
  await page.getByRole("button", { name: "Toutes les applis" }).click();
  await app(page, "Importer un PDF");
  await page.locator(".st-panel input[type=file]").setInputFiles(await pdf(2));
  await expect(page.locator(".st-pagecard")).toHaveCount(3);
});

test("design : modèle réseau adapté au format, recherche", async ({ page }) => {
  await design(page, "tiktok", false);
  await page.getByLabel("Chercher un modèle").fill("noël");
  await page.getByRole("button", { name: "Modèle Noël" }).click();
  await tab(page, "Calques");
  await expect(page.locator(".dz-layer").filter({ hasText: "Joyeux Noël" })).toHaveCount(1);
  const file = await saveDesign(page, /en PNG/);
  expect(await look(page, file.data)).toMatchObject({ w: 1080, h: 1920 });
});

test("presentation", async ({ page }) => {
  await design(page, "presentation", false);
  await expect(page.locator(".st-pagecard")).toHaveCount(6);
  await page.getByRole("button", { name: "Page 2" }).click();
  await page.getByRole("button", { name: "Ajouter une page" }).click();
  await expect(page.locator(".st-count")).toHaveText("3 / 7");
  await page.getByRole("button", { name: "Actions sur la page" }).click();
  await page.getByRole("button", { name: "Supprimer la page" }).click();
  await expect(page.locator(".st-pagecard")).toHaveCount(6);
  await page.getByRole("button", { name: "Page 1" }).click();
  await page.getByRole("button", { name: "Notes" }).click();
  await page.locator(".st-notes").fill("Dire bonjour");
  await page.getByRole("button", { name: "Présenter", exact: true }).click();
  await page.keyboard.press("n");
  await expect(page.locator(".st-show-notes")).toHaveText("Dire bonjour");
  await page.keyboard.press("ArrowRight");
  await expect(page.locator(".st-show-info")).toContainText("2 / 6");
  await page.getByRole("button", { name: "Quitter" }).click();
  await expect(page.locator(".st-count")).toHaveText("2 / 6");
  const pdfFile = await PDFDocument.load((await saveDesign(page, /en PDF/)).data);
  expect(pdfFile.getPageCount()).toBe(6);
  expect((await saveDesign(page, /en JPG/)).data.toString("latin1").match(/PK\x01\x02/g)).toHaveLength(6);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Modèle Présenter un projet" }).click();
  await page.getByRole("button", { name: "Ajouter les 5 pages" }).click();
  await expect(page.locator(".st-count")).toHaveText("7 / 11");
  await page.getByRole("button", { name: "Taille", exact: true }).click();
  await page.locator(".st-pop summary", { hasText: "Publications" }).click();
  await page.getByRole("button", { name: /Instagram carré/ }).click();
  await page.keyboard.press("Escape");
  const box = (await page.locator(".dz-page").boundingBox())!;
  expect(box.width / box.height).toBeCloseTo(1, 1);
});

test("design : un ancien projet est repris", async ({ page }) => {
  await page.goto("/fr/");
  await page.evaluate(() => new Promise<void>((ok) => { const r = indexedDB.open("cutova-design", 1); r.onupgradeneeded = () => r.result.createObjectStore("files"); r.onsuccess = () => { const t = r.result.transaction("files", "readwrite"); t.objectStore("files").put({ format: "square", w: 1080, h: 1080, bg: "#ffffff", bg2: "", els: [{ id: "a", type: "text", x: 540, y: 540, w: 800, h: 100, r: 0, opacity: 1, fill: "#131a33", stroke: "#ffffff", strokeW: 0, radius: 0, text: "Ancien", font: "Anton", size: 90, bold: true, align: "left", lineHeight: 1.1 }] }, "design:square"); t.oncomplete = () => { r.result.close(); ok(); }; }; }));
  await design(page, "instagram", false);
  await tab(page, "Calques");
  await expect(page.locator(".dz-layer")).toHaveText(["Ancien"]);
  await tab(page, "Projets");
  await expect(page.locator(".st-project")).toHaveCount(1);
});

test("design : supprimer le fond d'une image", async ({ page }) => {
  test.setTimeout(180_000);
  await design(page, "instagram");
  await tab(page, "Importer");
  await page.locator(".st-panel input[type=file]").setInputFiles(PERSON);
  await page.getByRole("button", { name: "Supprimer le fond" }).click();
  await expect(page.locator(".st-status")).toHaveText("Fond supprimé.", { timeout: 150_000 });
  await saveDesign(page, /en PNG/);
});

const screen = (page: Page) => page.locator(".dz-page > canvas").evaluate((c: HTMLCanvasElement) => c.toDataURL());

test("design : style en un clic, sans perdre de couleur ni de lisibilité", async ({ page }) => {
  await design(page, "poster", false);
  await tab(page, "Style");
  const before = await screen(page);
  for (const name of ["Océan", "Corail", "Encre"]) { const was = await screen(page); await page.getByRole("button", { name, exact: true }).click(); await expect.poll(() => screen(page)).not.toBe(was); }
  const after = await screen(page);
  await page.getByRole("button", { name: "Océan", exact: true }).click();
  await page.getByRole("button", { name: "Encre", exact: true }).click();
  expect(await screen(page)).toBe(after);
  await page.getByRole("button", { name: "Playfair Display + Poppins" }).click();
  await expect.poll(() => screen(page)).not.toBe(after);
  await page.getByRole("button", { name: "Surprenez-moi" }).click();
  await page.getByRole("button", { name: "Prendre les couleurs de la photo" }).click();
  for (let i = 0; i < 12; i++) { const undo = page.getByRole("button", { name: "Annuler", exact: true }); if (await undo.isEnabled()) await undo.click(); }
  expect(await screen(page)).toBe(before);
});

test("design : filtres photo, texte en arc", async ({ page }) => {
  await design(page, "instagram");
  await tab(page, "Importer");
  await page.locator(".st-panel input[type=file]").setInputFiles(PERSON);
  await page.getByRole("button", { name: "Filtres" }).click();
  let was = await screen(page);
  for (const name of ["Noir et blanc", "Cinéma", "Corail"]) { await page.locator(".st-pop").getByRole("button", { name }).click(); await expect.poll(() => screen(page)).not.toBe(was); was = await screen(page); }
  await page.locator(".st-pop").getByRole("button", { name: "Noir et blanc" }).click();
  await expect.poll(async () => { const [r, g, b] = await middle(page); return Math.abs(r - g) + Math.abs(g - b); }).toBeLessThan(4);
  await page.keyboard.press("Escape");
  await tab(page, "Texte");
  await page.getByRole("button", { name: "Sous-titre" }).click();
  const flat = (await page.locator(".dz-frame").boundingBox())!;
  await page.getByRole("button", { name: "Effets", exact: true }).click();
  await page.getByLabel("Courber le texte").fill("0.5");
  expect((await page.locator(".dz-frame").boundingBox())!.height).toBeGreaterThan(flat.height * 1.5);
});

test("design : animations, vidéo, GIF et PowerPoint", async ({ page }) => {
  test.setTimeout(150_000);
  await design(page, "instagram", false);
  await page.getByRole("button", { name: "Animer" }).click();
  await page.locator(".st-pop").getByRole("button", { name: "Joyeuse" }).click();
  await page.getByLabel(/Durée de cette page/).fill("2");
  await page.getByLabel(/Durée de cette page/).blur();
  const video = await probe(page, (await saveDesign(page, /en MP4/)).data);
  expect([video.w, video.h]).toEqual([1080, 1080]);
  expect(video.d).toBeCloseTo(2, 0);
  await expect(page.locator(".st-success")).toContainText("bravo");
  expect((await saveDesign(page, /en GIF/)).data.toString("latin1", 0, 6)).toBe("GIF89a");
  const deck = (await saveDesign(page, /en PowerPoint/)).data;
  expect(deck.subarray(0, 2).toString()).toBe("PK");
  expect(deck.length).toBeGreaterThan(20_000);
});

test("design : maquette, création en série, recherche, vérification", async ({ page }) => {
  await design(page, "instagram");
  await tab(page, "Texte");
  await page.getByRole("button", { name: "Grand titre" }).click();
  await page.locator(".dz-page").focus();
  await page.keyboard.press("Enter");
  await page.locator(".dz-edit").fill("Bravo {Nom} !");
  await page.keyboard.press("Escape");
  await tab(page, "Applis");
  await app(page, "Créer en série");
  await page.getByLabel("Votre tableau").fill('nom;ville\n"Inès";Lyon\nMalo;Nantes\nZoé;Brest');
  await page.getByRole("button", { name: "Créer les pages" }).click();
  await expect(page.locator(".st-count")).toHaveText("1 / 4");
  await page.getByRole("button", { name: "Page 3", exact: true }).click();
  await tab(page, "Calques");
  await expect(page.locator(".dz-layer")).toHaveText(["Bravo Malo !"]);
  await tab(page, "Applis");
  await page.getByRole("button", { name: "Toutes les applis" }).click();
  await app(page, "Maquettes");
  await page.getByRole("button", { name: "Téléphone", exact: true }).click();
  await expect(page.locator(".st-count")).toHaveText("4 / 5");
  await page.locator(".dz-page").focus();
  await page.keyboard.press("Control+k");
  await page.locator(".st-finder input").fill("ajouter une page");
  await page.keyboard.press("Enter");
  await expect(page.locator(".st-count")).toHaveText("5 / 6");
  await page.getByRole("button", { name: "Rechercher" }).click();
  await page.locator(".st-finder input").fill("sapin");
  await page.getByRole("button", { name: /Voir les éléments/ }).click();
  await page.getByRole("button", { name: "sapin noël" }).click();
  await tab(page, "Texte");
  await page.getByRole("button", { name: "Texte courant" }).click();
  await page.getByRole("button", { name: "Couleur", exact: true }).click();
  await page.locator(".st-pop").getByRole("button", { name: "Couleur #ffffff" }).first().click();
  await page.locator(".st-top").getByRole("button", { name: "Télécharger" }).click();
  await expect(page.locator(".st-review")).toContainText("se lit mal");
  await page.locator(".st-review").getByRole("button", { name: "Corriger" }).first().click();
  await expect(page.locator(".st-review")).toHaveCount(0);
});

test("design : modèle ouvert depuis l'accueil, copie dans un autre format, aide", async ({ page }) => {
  await page.goto("/classic/fr/outils/publication-instagram/?template=new-year");
  await expect(page.locator(".dz")).toHaveAttribute("data-ready", "1");
  await page.getByRole("button", { name: "Changez un texte" }).click();
  await page.locator(".dz-edit").fill("2028");
  await page.keyboard.press("Escape");
  await expect(page.locator(".st-coach")).toContainText("2/4");
  await saveDesign(page, /en PNG/);
  await expect(page.locator(".st-coach")).toContainText("3/4");
  await page.locator(".st-pop").getByRole("button", { name: "Story" }).click();
  await expect.poll(async () => { const b = (await page.locator(".dz-page").boundingBox())!; return b.width / b.height; }).toBeCloseTo(9 / 16, 1);
  await tab(page, "Style");
  await page.getByRole("button", { name: "Océan", exact: true }).click();
  await expect(page.locator(".st-coach")).toBeHidden();
});

test("video-editor : assembler, couper, texte, musique, exporter", async ({ page }) => {
  test.setTimeout(180_000);
  await open(page, "video-editor");
  await page.locator("#app input[type=file]").first().setInputFiles(["tests/fixtures/son.mp4", PERSON]);
  await expect(page.locator(".mt-clip")).toHaveCount(2);
  await expect(page.locator(".mt-time")).toContainText("0:07.0");
  await page.locator(".mt-ruler").click({ position: { x: 150, y: 10 } });
  await page.getByRole("button", { name: "Couper ici" }).click();
  await expect(page.locator(".mt-clip")).toHaveCount(3);
  await page.getByRole("button", { name: "2 ×" }).click();
  await page.getByRole("button", { name: "Annuler", exact: true }).click();
  await page.getByRole("button", { name: "Annuler", exact: true }).click();
  await expect(page.locator(".mt-clip")).toHaveCount(2);
  // Raccourcir la photo par son bord droit.
  const edge = (await page.locator(".mt-clip").nth(1).locator(".mt-edge--right").boundingBox())!;
  await page.mouse.move(edge.x + 5, edge.y + 20);
  await page.mouse.down();
  await page.mouse.move(edge.x - 220, edge.y + 20, { steps: 6 });
  await page.mouse.up();
  const seconds = async () => { const [m, s] = (await page.locator(".mt-time").textContent())!.split("/ ")[1].split(":"); return Number(m) * 60 + Number(s); };
  const all = await seconds();
  expect(all).toBeLessThan(6.5);
  // Mettre la photo en premier.
  const a = (await page.locator(".mt-clip").nth(1).boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + 20);
  await page.mouse.down();
  await page.mouse.move(a.x - 420, a.y + 20, { steps: 8 });
  await page.mouse.up();
  await page.locator(".mt-clip").first().click();
  await expect(page.getByLabel("Secondes à l'écran")).toBeVisible();
  const tab = (name: string) => page.locator(".st-rail").getByRole("button", { name, exact: true }).click();
  await tab("Sons");
  await page.locator(".st-panel input[accept='audio/*']").setInputFiles("tests/fixtures/musique.mp3");
  await expect(page.locator(".mt-sound")).toHaveCount(1);
  await tab("Texte");
  await page.locator(".mt-look").first().click();
  await page.locator(".st-panel textarea").first().fill("Salut");
  await tab("Sous-titres");
  await page.getByLabel("Texte à découper en sous-titres").fill("Bonjour à tous. Bienvenue ici.");
  await page.getByRole("button", { name: "Créer les sous-titres" }).click();
  await expect(page.locator(".mt-cues textarea")).not.toHaveCount(0);
  await tab("Format");
  await page.locator("[data-k='fmt-wide']").click();
  await page.getByRole("button", { name: "720p" }).click();
  await page.getByRole("button", { name: "Lire", exact: true }).click();
  await page.waitForTimeout(700);
  await page.getByRole("button", { name: "Pause" }).click();
  await expect(page.locator(".mt-time")).not.toContainText("0:00.0 /");
  const file = await save(page, "Exporter la vidéo");
  const out = await probe(page, file.data);
  expect([out.w, out.h]).toEqual([1280, 720]);
  expect(Math.abs(out.d - all)).toBeLessThan(0.25);
  // Le fichier contient bien du son.
  const loud = await page.evaluate(async (bytes) => { const b = await new AudioContext().decodeAudioData(new Uint8Array(bytes).buffer); return Math.max(...b.getChannelData(0).slice(0, 48000)); }, [...file.data]);
  expect(loud).toBeGreaterThan(0.02);
});

test("qr", async ({ page }) => {
  await open(page, "qr");
  await page.getByLabel("Adresse du site").fill("https://cutova.app/fr/");
  expect((await look(page, (await save(page, "Télécharger en PNG")).data)).w).toBeGreaterThan(500);
  expect((await save(page, "SVG")).data.toString()).toContain("<svg");
  await page.getByRole("button", { name: "Wi-Fi" }).click();
  await page.getByLabel("Nom du réseau").fill("Café");
  await page.getByLabel("Mot de passe du Wi-Fi").fill("bonjour;1");
  await save(page, "Télécharger en PNG");
});

test("chart", async ({ page }) => {
  await open(page, "chart");
  for (const kind of ["Barres", "Barres couchées", "Courbe", "Anneau"]) {
    await page.getByRole("button", { name: kind, exact: true }).click();
    expect((await look(page, (await save(page, "Télécharger en PNG")).data)).w).toBeGreaterThan(900);
  }
});

const VIDEOS: [string, string, (page: Page) => Promise<unknown>, { w: number; h: number; d: number }][] = [
  ["video-trim", "Exporter en MP4", async (page) => { await page.getByLabel("Fin").fill("2"); await page.getByLabel("Fin").blur(); }, { w: 640, h: 360, d: 2 }],
  ["video-vertical", "Exporter en MP4", async (page) => { await page.getByLabel(/image entière/).check(); }, { w: 360, h: 640, d: 4 }],
  ["video-subtitles", "Exporter en MP4", async (page) => { await page.locator("fieldset", { hasText: "Sous-titres" }).getByRole("button").last().click(); await page.locator("fieldset textarea").first().fill("Bonjour Moka"); }, { w: 640, h: 360, d: 4 }],
  ["video-compress", "Exporter en MP4", async (page) => { await page.getByRole("button", { name: "Légère" }).click(); }, { w: 640, h: 360, d: 4 }],
];
for (const [id, button, act, want] of VIDEOS) {
  test(id, async ({ page }) => {
    test.setTimeout(120_000);
    await open(page, id);
    await give(page, CLIP);
    await expect(page.getByRole("button", { name: button })).toBeEnabled();
    await act(page);
    const out = await probe(page, (await save(page, button)).data);
    expect(Math.abs(out.w - want.w)).toBeLessThan(3);
    expect(out.h).toBe(want.h);
    expect(out.d).toBeCloseTo(want.d, 0);
  });
}

test("video-gif", async ({ page }) => {
  test.setTimeout(120_000);
  await open(page, "video-gif");
  await give(page, CLIP);
  const out = await save(page, "Créer le GIF");
  expect(out.data.subarray(0, 6).toString()).toBe("GIF89a");
  expect((await look(page, out.data)).w).toBeGreaterThan(300);
});

test("video-audio", async ({ page }) => {
  test.setTimeout(120_000);
  await open(page, "video-audio");
  await give(page, CLIP);
  const out = await save(page, "Extraire le son");
  expect(out.name).toMatch(/\.m4a$/);
  expect((await probe(page, out.data)).d).toBeCloseTo(4, 0);
});

test("toutes les pages d'outil : aucune erreur, aucune faute d'accessibilité, aucun débordement à 360 px", async ({ page }) => {
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 360, height: 780 });
  const problems: string[] = [];
  for (const lang of ["fr", "en"] as const) for (const path of TOOLS.filter((t) => !["word", "measures", "coloring", "silences", "prompter", "tracker"].includes(t.mode ?? "")).map((t) => classicPath(t, lang))) {
    await page.goto(path);
    await page.locator("#app > *, main.home, main.t-index").first().waitFor();
    if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) problems.push(`${path} déborde`);
    if (lang === "fr") for (const v of (await new AxeBuilder({ page }).analyze()).violations) problems.push(`${path} ${v.id} ${v.nodes[0].target}`);
  }
  expect(problems).toEqual([]);
});
