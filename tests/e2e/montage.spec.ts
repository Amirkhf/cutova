import { expect, test, type Page } from "@playwright/test";

// Fausse caméra et faux micro pour l'essai d'enregistrement.
test.use({ permissions: ["microphone", "camera"], launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH || undefined, args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] } });

/** Éditeur vidéo : modèle, retouches, reprise, export et enregistrement. */
const errors: string[] = [];
test.beforeEach(({ page }) => { errors.length = 0; page.on("pageerror", (e) => errors.push(e.message)); });
test.afterEach(() => expect(errors).toEqual([]));
const open = async (page: Page, model = "") => { await page.goto(`/fr/outils/montage-video/${model && `?modele=${model}`}`); await expect(page.locator(model ? "#vided .ck.p" : "#vided #vide").first()).toBeVisible({ timeout: 30_000 }); await expect(page.locator("#vided .busy")).toHaveCount(0); };
const act = (page: Page, a: string) => page.locator(`#vided [data-a="${a}"]`).first().click();

test("modèle : couper, annuler, texte, musique, passage, puis reprise", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, "voyage");
  const clips = page.locator(".ck.p"), ruler = (await page.locator(".rul").boundingBox())!;
  await expect(clips).toHaveCount(4);
  await page.mouse.click(ruler.x + 120, ruler.y + 8);
  await act(page, "split"); await expect(clips).toHaveCount(5);
  await act(page, "undo"); await expect(clips).toHaveCount(4);
  await act(page, "rail:texte"); await act(page, "titre:0");
  await page.locator(".sel").dblclick(); await page.keyboard.type("Salut"); await page.keyboard.press("Escape");
  await expect(page.locator(".ck.t", { hasText: "Salut" })).toHaveCount(1);
  await act(page, "rail:musique"); await act(page, "mus:music/elan");
  await expect(page.locator(".ck.s")).toHaveText("Élan");
  await page.locator(".jt").first().click(); await act(page, "pass:cercle");
  await expect(page.locator(".jt").first()).toHaveAttribute("title", "Cercle");
  await page.locator("#docname").fill("Mon essai");
  await expect(page.locator("#saved")).toHaveText("Enregistré sur cet appareil", { timeout: 10_000 });
  await page.waitForTimeout(1500);
  await page.goto("/fr/outils/montage-video/");
  await expect(page.locator(".ck.t", { hasText: "Salut" })).toHaveCount(1, { timeout: 20_000 });
  await expect(page.locator("#docname")).toHaveValue("Mon essai");
});

test("mes fichiers : vidéo posée sur une photo, export MP4 en 720p", async ({ page }) => {
  test.setTimeout(120_000);
  await open(page);
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.locator("#vide").click()]);
  await chooser.setFiles(["public/app/samples/video.mp4", "public/examples/person.webp"]);
  await expect(page.locator(".ck.p")).toHaveCount(2, { timeout: 30_000 });
  await page.locator(".ck.p").first().click(); await act(page, "pip");
  await expect(page.locator(".trk.dess .ck")).toHaveCount(1);
  await page.locator("#docname").fill("Mon essai"); // sans accent : Chromium sous Linux les refuse dans un nom de fichier
  await page.locator("#exp").click(); await act(page, "q:720");
  const [file] = await Promise.all([page.waitForEvent("download", { timeout: 90_000 }), act(page, "dl")]);
  expect(file.suggestedFilename()).toBe("Mon essai.mp4");
  const [w, h, d] = await page.evaluate(async (bytes) => { const v = document.createElement("video"); v.src = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: "video/mp4" })); await new Promise((ok) => (v.onloadedmetadata = ok)); return [v.videoWidth, v.videoHeight, v.duration]; }, [...(await import("node:fs")).readFileSync(await file.path())]);
  expect([w, h]).toEqual([1280, 720]);
  expect(d).toBeCloseTo(3, 0);
});

test("téléphone : rien ne dépasse, le panneau s'ouvre et se referme", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 700 });
  await open(page, "plat");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await act(page, "rail:elements"); await expect(page.locator("#panel")).toBeVisible();
  await act(page, "stk:cupcake-cut"); await expect(page.locator("#panel")).toBeHidden();
  await expect(page.locator(".sel")).toBeVisible();
});

test("voix et caméra", async ({ page }) => {
  await open(page, "sport");
  for (const [kind, track, n] of [["voix", ".ck.s", 2], ["camera", ".ck.p", 4]] as const) {
    await act(page, "rail:enreg"); await act(page, `rec:${kind}`);
    await page.locator(".rec .cta").click(); await page.waitForTimeout(1200); await page.locator(".rec .cta").click();
    await expect(page.locator(track)).toHaveCount(n, { timeout: 15_000 });
  }
});

test("deux pistes vidéo : poser par-dessus, couper à part, changer de piste, export", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, "sport");
  const bas = page.locator(".trk.v .ck"), haut = page.locator(".trk.dess .ck");
  await act(page, "pardessus"); await act(page, "chat");
  await expect(haut).toHaveCount(1); await expect(bas).toHaveCount(3);
  // Couper celle du dessus ne touche pas à la première piste.
  const box = (await haut.boundingBox())!, ruler = (await page.locator(".rul").boundingBox())!;
  expect(box.x).toBeLessThan(ruler.x + 25); // posée au début du plan
  await page.keyboard.press("ArrowRight");
  await act(page, "split"); await expect(haut).toHaveCount(2); await expect(bas).toHaveCount(3);
  await act(page, "undo"); await expect(haut).toHaveCount(1);
  // Glisser d'une piste à l'autre.
  const glisse = async (l: typeof bas, dy: number) => { const b = (await l.boundingBox())!; await page.mouse.move(b.x + b.width / 2, b.y + 20); await page.mouse.down(); await page.mouse.move(b.x + b.width / 2 + 8, b.y + 20 + dy, { steps: 6 }); await page.mouse.up(); };
  await glisse(bas.nth(1), -50); await expect(bas).toHaveCount(2); await expect(page.locator(".trk.dess .ck")).toHaveCount(2);
  await act(page, "undo"); await expect(bas).toHaveCount(3);
  await glisse(haut.first(), 55); await expect(bas).toHaveCount(4); await expect(haut).toHaveCount(0);
  await act(page, "undo"); await expect(haut).toHaveCount(1);
  // La caméra enregistrée se pose aussi par-dessus.
  await act(page, "rail:enreg"); await act(page, "rec:camera");
  await page.locator(".rec .cta").click(); await page.waitForTimeout(1200); await page.locator(".rec .cta").click();
  await expect(haut).toHaveCount(2, { timeout: 15_000 }); await expect(bas).toHaveCount(3);
  await page.locator("#exp").click(); await act(page, "q:720");
  const [file] = await Promise.all([page.waitForEvent("download", { timeout: 90_000 }), act(page, "dl")]);
  expect((await import("node:fs")).statSync(await file.path()).size).toBeGreaterThan(100_000);
});
