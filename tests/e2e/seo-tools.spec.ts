import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import sharp from "sharp";

/** Pages travaillées pour la recherche : ce que promettent leurs titres est vrai dans l'outil. */
test("compresser : les boutons de poids tiennent leur promesse, même sur une image difficile", async ({ page }) => {
  await page.goto("/fr/outils/compresser-image/");
  await expect(page.locator("h1")).toHaveText("Compresser une photo à 200 Ko");
  // Bruit : impossible à passer sous 50 Ko sans réduire les dimensions.
  const buffer = await sharp({ create: { width: 1200, height: 900, channels: 3, background: "#888", noise: { type: "gaussian", mean: 128, sigma: 60 } } }).jpeg({ quality: 90 }).toBuffer();
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.getByRole("button", { name: "Choisir des fichiers" }).click()]);
  await chooser.setFiles({ name: "bruit.jpg", mimeType: "image/jpeg", buffer });
  for (const kb of [200, 50]) {
    const button = page.getByRole("button", { name: `${kb} Ko`, exact: true });
    await button.click();
    await expect(button).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByLabel("Taille maximale en Ko")).toHaveValue(String(kb));
    await page.waitForTimeout(400);
    const main = page.locator(".pill.main");
    await expect(main).toBeEnabled({ timeout: 60_000 });
    const [file] = await Promise.all([page.waitForEvent("download"), main.click()]);
    expect((await readFile(await file.path())).length).toBeLessThanOrEqual(kb * 1024);
  }
  // Une photo déjà sous la limite garde son poids : elle ne doit jamais s'alourdir.
  const light = await sharp({ create: { width: 300, height: 200, channels: 3, background: "#8f9b7e" } }).jpeg().toBuffer();
  await page.getByRole("button", { name: "Vider" }).click();
  const [again] = await Promise.all([page.waitForEvent("filechooser"), page.getByRole("button", { name: "Choisir des fichiers" }).click()]);
  await again.setFiles({ name: "legere.jpg", mimeType: "image/jpeg", buffer: light });
  await page.getByRole("button", { name: "200 Ko", exact: true }).click();
  await page.waitForTimeout(400);
  const [same] = await Promise.all([page.waitForEvent("download"), page.locator(".pill.main").click()]);
  expect((await readFile(await same.path())).equals(light)).toBe(true);
  await page.getByRole("button", { name: "Qualité", exact: true }).click();
  await expect(page.getByRole("button", { name: "50 Ko", exact: true })).toHaveAttribute("aria-pressed", "false");
});

test("titres visibles et exemples : le même titre avec et sans JavaScript, images présentes", async ({ page, request }) => {
  for (const url of ["/fr/outils/compresser-image/", "/fr/outils/flouter-photo/", "/fr/outils/facture-devis/", "/fr/outils/rapport-document/", "/fr/outils/code-qr/", "/fr/outils/signer-pdf/", "/tools/blur-photo/", "/tools/qr-code-generator/"]) {
    const html = await (await request.get(url)).text();
    await page.goto(url);
    await page.locator("#tool[data-ready]").waitFor();
    expect(html).toContain(`<h1>${await page.locator(".t-head h1").textContent()}</h1>`);
    for (const src of await page.locator(".t-more figure img").evaluateAll((els) => els.map((e) => e.getAttribute("src")!))) expect((await request.get(src)).headers()["content-type"]).toBe("image/webp");
  }
});
