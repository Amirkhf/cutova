import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

/** Pack Photo, avec un vrai détourage et un serveur simulé : offert, à payer, puis les fichiers relus. */
const AD = { titre: "Baskets grises et turquoise", description: "Baskets grises, lacets blancs.\n\nSemelle blanche.", categorie: "chaussures", incertain: [{ quoi: "matiere", peut_etre: "daim" }] };
async function start(page: Page, used: boolean) {
  let gift: { pack: string; until: number } | null = used ? { pack: "cv", until: 1 } : null;
  const sent: { input: { image: string } }[] = [];
  await page.route("**/api/**", (r) => {
    const url = r.request().url(), json = (body: object, status = 200) => r.fulfill({ status, json: body });
    if (url.includes("/auth/me")) return json({ id: "1", email: "a@exemple.fr", name: "", plan: "free", used: 0, quota: 1, canPay: true, until: 0, gift, prices: { 30: 499, 365: 2990 }, ai: true, reserve: false, verified: true, password: true, mail: false, session: "s" });
    if (url.includes("/packs/open")) { if (used) return json({ error: "plan_required" }, 402); gift = { pack: "photo", until: Date.now() + 1e6 }; return json({ by: "gift" }); }
    if (url.includes("/ai/pack/photo")) { sent.push(r.request().postDataJSON()); return json({ full: !!gift && !used, result: gift && !used ? AD : { titre: AD.titre, debut: "Baskets grises" } }); }
    return r.fulfill({ status: 204 });
  });
  await page.goto("/fr/outils/supprimer-fond-image/");
  const [choice] = await Promise.all([page.waitForEvent("filechooser"), page.locator("#tool .drop button").first().click()]);
  await choice.setFiles("public/app/samples/product.webp");
  await expect(page.getByRole("heading", { name: "Et si vous le vendiez ?" })).toBeVisible({ timeout: 150_000 });
  return sent;
}
const jpeg = (page: Page, data: Uint8Array) => page.evaluate(async (b) => { const i = await createImageBitmap(new Blob([new Uint8Array(b)])); return [i.width, i.height]; }, [...data]);

test("offert : décors, annonce, photos en pleine qualité", async ({ page }) => {
  test.setTimeout(200_000);
  const sent = await start(page, false);
  await page.getByRole("button", { name: "Voir en grand : Parquet" }).click();
  await expect(page.getByRole("dialog", { name: "Décor en grand" })).toContainText("Parquet");
  await page.keyboard.press("Escape");
  expect(sent).toHaveLength(0);
  await page.getByRole("button", { name: "Écrire aussi mon annonce" }).click();
  await expect(page.locator(".pk-ad")).toContainText(AD.titre);
  const image = Buffer.from(sent[0]!.input.image, "base64");
  expect(Math.max(...await jpeg(page, image))).toBeLessThanOrEqual(768);
  expect(image.includes("Exif")).toBe(false);
  await expect(page.locator("#tool")).not.toContainText("Semelle blanche");

  await page.getByRole("button", { name: "Récupérer mon pack, il est offert" }).click();
  await page.getByLabel("Pointure").fill("40");
  await page.getByLabel("Pointure").fill("41");
  await page.getByLabel("État", { exact: true }).selectOption({ label: "Bon état" });
  await expect(page.getByLabel("Description", { exact: true })).toHaveValue(`${AD.description}\n\nPointure : 41\nÉtat : bon état`);
  await expect(page.getByLabel("Matière")).toHaveValue("");

  const get = async (name: string) => { const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name }).click()]); return readFile(await file.path()); };
  const zip = [...await get("Télécharger les 5 photos")];
  expect(await page.evaluate(async (b) => {
    const files = Object.values((window as unknown as { fflate: { unzipSync(d: Uint8Array): Record<string, BlobPart> } }).fflate.unzipSync(new Uint8Array(b)));
    return Promise.all(files.map(async (f) => { const i = await createImageBitmap(new Blob([f])); return `${i.width}x${i.height}`; }));
  }, zip)).toEqual(Array(5).fill("1600x2000"));
  await page.getByRole("button", { name: "Leboncoin (4:3)" }).click();
  expect(await jpeg(page, await get("Télécharger : Soleil"))).toEqual([2000, 1500]);
});

test("à payer : le Pass est proposé, rien ne s'ouvre, le gratuit reste", async ({ page }) => {
  test.setTimeout(200_000);
  await start(page, true);
  await page.getByRole("button", { name: /Tout débloquer/ }).click();
  const pass = page.getByRole("dialog", { name: "Pass Cutova" });
  await expect(pass).toContainText("4,99");
  expect(await pass.evaluate((d) => getComputedStyle(d).backgroundColor)).not.toBe("rgba(0, 0, 0, 0)");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Télécharger les 5 photos" })).toHaveCount(0);
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Télécharger", exact: true }).click()]);
  expect(file.suggestedFilename()).toBe("product sans fond.png");
});
