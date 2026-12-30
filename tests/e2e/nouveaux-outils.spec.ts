import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { PDFDocument } from "pdf-lib";

/** Photo avec mesures, photo à colorier, couper les silences. */
const VIDEO = "tests/fixtures/parole-75s.mp4";
const ME = { id: "1", email: "camille@exemple.fr", name: "Camille", plan: "free", used: 0, quota: 1, canPay: true, until: 0, refundable: false, portal: false, gift: null, prices: { 30: 499, 365: 2990 }, ai: true, reserve: false, verified: true, password: true, mail: false, session: "s", prefs: {}, photo: "", google: "", googleOpen: false };
const account = async (page: Page, me: object | null) => {
  await page.route("**/api/**", (r) => {
    const u = r.request().url();
    if (u.includes("/auth/me")) return me ? r.fulfill({ json: me }) : r.fulfill({ status: 401, json: {} });
    if (u.includes("/packs/open")) return (me as { plan?: string } | null)?.plan === "plus" ? r.fulfill({ json: { by: "plus" } }) : r.fulfill({ status: 402, json: { error: "plan_required" } });
    return r.fulfill({ json: {} });
  });
};
const PASS = { ...ME, plan: "plus", until: Date.now() + 20 * 864e5 };
const open = async (page: Page, slug: string) => {
  await page.goto(`/fr/outils/${slug}/`);
  await page.locator("#tool[data-ready]").waitFor();
};
const exemple = (page: Page) => page.locator(".drop button", { hasText: /exemple/i }).click();
const depose = async (page: Page, file: string) => {
  const [c] = await Promise.all([page.waitForEvent("filechooser"), page.locator(".drop button").first().click()]);
  await c.setFiles(file);
};
const telecharge = async (page: Page, clic: () => Promise<void>) => {
  const [f] = await Promise.all([page.waitForEvent("download", { timeout: 90_000 }), clic()]);
  return readFile(await f.path());
};
const main = (page: Page) => page.locator("#tool .side > .pill.main");

test("mesures : le trait suit la poignée, et la photo sort à sa taille", async ({ page }) => {
  await account(page, null);
  await open(page, "photo-avec-mesures");
  await depose(page, "public/app/samples/lunettes.webp");
  await expect(main(page)).toBeDisabled();
  await page.getByLabel("Longueur (cm)").fill("27");
  await expect(main(page)).toBeEnabled();
  const dot = page.getByRole("button", { name: "Longueur, début" }), avant = await dot.boundingBox();
  await dot.focus();
  for (let i = 0; i < 5; i++) await page.keyboard.press("Shift+ArrowRight");
  expect((await dot.boundingBox())!.x).toBeGreaterThan(avant!.x + 30);
  await page.mouse.move(avant!.x + avant!.width / 2, avant!.y);
  const now = (await dot.boundingBox())!;
  await page.mouse.move(now.x + 22, now.y + 22);
  await page.mouse.down();
  await page.mouse.move(now.x + 22, now.y - 60, { steps: 4 });
  await page.mouse.up();
  expect((await dot.boundingBox())!.y).toBeLessThan(now.y - 50);
  const jpg = await telecharge(page, () => main(page).click());
  expect([jpg[0], jpg[1]]).toEqual([0xff, 0xd8]);
});

test("coloriage : une page gratuite, le cahier demande un Pass", async ({ page }) => {
  await account(page, null);
  await open(page, "photo-a-colorier");
  await exemple(page);
  const pdf = await PDFDocument.load(await telecharge(page, () => main(page).click()));
  expect(pdf.getPageCount()).toBe(1);
  await page.locator(".pk .pill:not(.alt)").click();
  await expect(page.locator("dialog[open]")).toContainText("compte");
});

test("coloriage : avec le Pass, la couverture au prénom et toutes les pages", async ({ page }) => {
  await account(page, PASS);
  await open(page, "photo-a-colorier");
  await exemple(page);
  await page.getByLabel("Prénom sur la couverture").fill("Amir");
  await expect(page.locator(".pk h3")).toContainText("Le cahier d’Amir");
  const [c] = await Promise.all([page.waitForEvent("filechooser"), page.getByRole("button", { name: "Ajouter des photos" }).click()]);
  await c.setFiles(["public/app/samples/rose.webp", "public/app/samples/tour.webp"]);
  await expect(page.locator(".pk")).toContainText("vos 3 pages");
  const pdf = await PDFDocument.load(await telecharge(page, () => page.locator(".pk .pill:not(.alt)").click()));
  expect(pdf.getPageCount()).toBe(4);
});

test("silences : trouvés, remis d'un geste, et le Pass au-delà d'une minute", async ({ page }) => {
  await account(page, null);
  await open(page, "couper-silences");
  await depose(page, VIDEO);
  const gain = page.locator(".si-g"), reds = page.locator(".si-m button");
  await expect(gain).toContainText("15 blancs coupés", { timeout: 30_000 });
  await expect(main(page)).toHaveText("Télécharger la vidéo coupée");
  await reds.first().click();
  await expect(gain).toContainText("14 blancs coupés");
  // Il reste plus d'une minute : le Pass est demandé, avec son prix.
  for (let i = 1; i < 5; i++) await reds.nth(i).click();
  await expect(main(page)).toContainText("4,99");
  await main(page).click();
  await expect(page.locator("dialog[open]")).toBeVisible();
});

test("silences : moins d'une minute, la vidéo sort coupée et gratuite", async ({ page }) => {
  test.setTimeout(120_000);
  await account(page, null);
  await open(page, "couper-silences");
  await depose(page, VIDEO);
  await expect(page.locator(".si-g")).toContainText("15 blancs coupés", { timeout: 30_000 });
  const mp4 = await telecharge(page, () => main(page).click());
  expect(mp4.subarray(4, 8).toString()).toBe("ftyp");
  const s = await page.evaluate(async (b) => { const v = document.createElement("video"); v.src = URL.createObjectURL(new Blob([Uint8Array.from(b)], { type: "video/mp4" })); await new Promise((r) => { v.onloadedmetadata = r; }); return v.duration; }, [...mp4]);
  expect(Math.abs(s - 57.6)).toBeLessThan(0.6);
});

test("Mon Pass : actif, avec sa date et la rétractation en deux temps", async ({ page }) => {
  await account(page, { ...PASS, refundable: true });
  await page.goto("/fr/compte/pass/");
  await expect(page.getByRole("heading", { name: "Votre Pass" })).toBeVisible();
  await expect(page.locator(".rg-body")).not.toContainText(/votre abonnement|Cutova Plus/i);
  await page.getByRole("button", { name: "Renoncer au contrat ici" }).click();
  const [ask] = await Promise.all([page.waitForRequest("**/api/billing/withdraw**"), page.getByRole("button", { name: "Confirmer la rétractation" }).click()]);
  expect(ask.method()).toBe("POST");
  await expect(page.locator(".rg-say")).toContainText("Rétractation enregistrée");
});
