import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

/** Pack Photo, avec un vrai détourage et un serveur simulé : offert, à payer, puis les fichiers relus. */
const AD = { titre: "Baskets grises et turquoise", description: "Baskets grises, lacets blancs.\n\nSemelle blanche.", categorie: "chaussures", incertain: [{ quoi: "matiere", peut_etre: "daim" }] };
async function start(page: Page, used: boolean, photo = "product") {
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
  await choice.setFiles(`public/app/samples/${photo}.webp`);
  // le fichier gratuit d'abord ; la proposition ne vient qu'après
  const free = page.getByRole("button", { name: "Télécharger", exact: true });
  await expect(free).toBeVisible({ timeout: 150_000 });
  await expect(page.locator(".pk")).toBeHidden();
  const [file] = await Promise.all([page.waitForEvent("download"), free.click()]);
  expect(file.suggestedFilename()).toBe(`${photo} sans fond.png`);
  if (photo === "product") await expect(page.getByRole("heading", { name: "C’est un objet à vendre ?" })).toBeVisible({ timeout: 20_000 });
  return sent;
}
const jpeg = (page: Page, data: Uint8Array) => page.evaluate(async (b) => { const i = await createImageBitmap(new Blob([new Uint8Array(b)])); return [i.width, i.height]; }, [...data]);

test("offert : décors, annonce, photos en pleine qualité", async ({ page }) => {
  test.setTimeout(200_000);
  const sent = await start(page, false);
  const mot = page.locator(".pk-n");
  await expect(mot).toContainText("4,99");
  await mot.getByRole("button", { name: "Voir les 5 décors" }).click();
  await expect(mot).toHaveCount(0);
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

  await page.getByRole("button", { name: "Tout récupérer · 0 € la première fois" }).click();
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
  // descendre soi-même jusqu'aux décors suffit à effacer la fenêtre
  await page.getByRole("button", { name: /Tout débloquer/ }).click({ timeout: 15_000 });
  await expect(page.locator(".pk-n")).toHaveCount(0);
  const pass = page.getByRole("dialog", { name: "Pass Cutova" });
  await expect(pass).toContainText("4,99");
  expect(await pass.evaluate((d) => getComputedStyle(d).backgroundColor)).not.toBe("rgba(0, 0, 0, 0)");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Télécharger les 5 photos" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Télécharger", exact: true })).toBeEnabled();
});

test("portrait : aucune vente proposée, sauf si la personne le demande", async ({ page }) => {
  test.setTimeout(200_000);
  await start(page, false, "person");
  const ask = page.getByRole("button", { name: "C’est un objet à vendre ?" });
  await expect(ask).toBeVisible({ timeout: 20_000 });
  await expect(page.locator(".pk")).toBeHidden();
  await expect(page.getByText("À vendre ? Voyez-le")).toBeHidden();
  await ask.click();
  await expect(page.locator(".pk")).toBeVisible();
});
