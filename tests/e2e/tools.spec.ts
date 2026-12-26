import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFile } from "node:fs/promises";
import { PDFDocument } from "pdf-lib";
import { TOOLS, toolPath } from "../../src/catalog.ts";

/** Chaque outil de bout en bout, sur le site construit : on dépose un vrai fichier et on relit ce qui est téléchargé. */
const PERSON = "public/examples/person.webp";
const PRODUCT = "public/examples/product.webp";
const CLIP = "tests/fixtures/clip.mp4";

const open = (page: Page, id: string, lang: "fr" | "en" = "fr") => page.goto(toolPath(TOOLS.find((t) => t.id === id)!, lang));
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
  page.on("request", (r) => { if (r.method() !== "GET" && !r.url().endsWith("/api/event") && !r.url().startsWith("blob:")) posts.push(r.url()); });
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

for (const [id, button] of [["cv", "Voir un exemple"], ["letter", "Voir un exemple"], ["invoice", "Voir un exemple"]] as const) {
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
for (const [id, [w, h]] of Object.entries(DESIGNS)) {
  test(`design ${id}`, async ({ page }) => {
    await open(page, id);
    await expect(page.locator(".dz")).toHaveAttribute("data-ready", "1");
    const png = await save(page, /PNG$/);
    expect(await look(page, png.data)).toMatchObject({ w, h });
    const size = (await PDFDocument.load((await save(page, /PDF$/)).data)).getPage(0).getSize();
    if (id === "poster") expect(Math.round(size.width)).toBe(595);
    if (id === "business-card") expect(Math.round(size.width)).toBe(241);
  });
}

test("design : ajouter, déplacer, tourner, annuler, calques, sauvegarde", async ({ page }) => {
  await open(page, "instagram");
  await expect(page.locator(".dz")).toHaveAttribute("data-ready", "1");
  await page.getByRole("button", { name: "Page vide" }).click();
  await page.getByRole("button", { name: "Ajouter", exact: true }).click();
  await page.getByRole("button", { name: "Grand titre" }).click();
  await page.getByLabel("Contenu").fill("Bonjour à tous");
  await page.getByLabel("Contenu").blur();
  const frame = page.locator(".dz-frame");
  const at = async () => (await frame.boundingBox())!;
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
  await page.mouse.move(turn.x + 160, turn.y + 60, { steps: 8 });
  await page.mouse.up();
  expect((await at()).height).toBeGreaterThan(start.height + 20);
  await page.locator("#app input[type=file]").setInputFiles(PERSON);
  await expect(page.getByRole("button", { name: "Supprimer le fond" })).toBeVisible();
  await page.getByRole("button", { name: "Calques" }).click();
  await expect(page.locator(".dz-layer")).toHaveText(["Image", "Bonjour à tous"]);
  await page.waitForTimeout(700);
  await page.reload();
  await expect(page.locator(".dz")).toHaveAttribute("data-ready", "1");
  await page.getByRole("button", { name: "Calques" }).click();
  await expect(page.locator(".dz-layer")).toHaveText(["Image", "Bonjour à tous"]);
  await page.locator(".dz-layer").first().click();
  await page.locator(".dz-page").focus();
  await page.keyboard.press("Delete");
  await expect(page.locator(".dz-layer")).toHaveCount(1);
});

test("design : supprimer le fond d'une image", async ({ page }) => {
  test.setTimeout(180_000);
  await open(page, "instagram");
  await expect(page.locator(".dz")).toHaveAttribute("data-ready", "1");
  await page.getByRole("button", { name: "Page vide" }).click();
  await page.getByRole("button", { name: "Ajouter", exact: true }).click();
  await page.locator("#app input[type=file]").setInputFiles(PERSON);
  await page.getByRole("button", { name: "Supprimer le fond" }).click();
  await expect(page.getByRole("status")).toHaveText("Fond supprimé.", { timeout: 150_000 });
  await save(page, /PNG$/);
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
  for (const lang of ["fr", "en"] as const) for (const path of [lang === "fr" ? "/fr/" : "/", lang === "fr" ? "/fr/outils/" : "/tools/", ...TOOLS.map((t) => toolPath(t, lang))]) {
    await page.goto(path);
    await page.locator("#app > *, main.home, main.t-index").first().waitFor();
    if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) problems.push(`${path} déborde`);
    if (lang === "fr") for (const v of (await new AxeBuilder({ page }).analyze()).violations) problems.push(`${path} ${v.id} ${v.nodes[0].target}`);
  }
  expect(problems).toEqual([]);
});
