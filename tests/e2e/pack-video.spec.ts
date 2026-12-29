import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

/** Pack Vidéo : aperçu, paiement, ouverture et fichiers. Le modèle « voyage » a déjà des sous-titres : la reconnaissance vocale n'est pas appelée ici. */
const DAY = 864e5;
async function open(page: Page, gift: { pack: string; until: number } | null) {
  await page.route("**/api/**", (r) => {
    const path = new URL(r.request().url()).pathname, json = (status: number, body: object) => r.fulfill({ status, json: body });
    if (path === "/api/auth/me") return json(200, { id: "u", email: "a@exemple.fr", name: "A", plan: "free", used: 0, quota: 1e9, canPay: true, until: 0, gift, prices: { 30: 499, 365: 2990 }, ai: true, reserve: false, verified: true, password: true, mail: true, session: "s" });
    if (path === "/api/packs/open") { if (gift) return json(402, { error: "plan_required" }); gift = { pack: "video", until: Date.now() + DAY }; return json(200, { by: "gift" }); }
    return r.fulfill({ status: 204 });
  });
  await page.goto("/fr/outils/montage-video/?modele=voyage");
  await expect(page.locator("#vided .ck.p").first()).toBeVisible({ timeout: 30_000 });
  await expect(page.locator("#vided .busy")).toHaveCount(0);
  await page.locator("#exp").click();
  await expect(page.locator('#pop [data-a="dl"]')).toBeVisible();
  await page.locator('#pop [data-a="pack"]').click();
  await expect(page.locator(".pk")).toBeVisible({ timeout: 60_000 });
}

test("offert : aperçu puis fichiers", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 375, height: 740 });
  await open(page, null);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await expect(page.locator(".pk-bar .on")).toHaveCount(10);
  await expect(page.getByRole("button", { name: /Tout télécharger/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Tout récupérer · 0 € la première fois" }).click();
  await expect(page.getByRole("heading", { name: "Vos vidéos sont prêtes" })).toBeVisible();
  const get = async (name: RegExp) => { const [d] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name }).click()]); return readFileSync(await d.path()); };
  await page.locator(".kv-c textarea").first().fill("Une phrase corrigée.");
  expect((await get(/SRT/)).toString()).toMatch(/^1\n00:00:04,000 --> 00:00:06,400\nUne phrase corrigée\./);
  await page.getByRole("button", { name: "Couverture 2" }).click();
  expect([...(await get(/cette couverture/)).subarray(0, 3)]).toEqual([255, 216, 255]);
});

test("à payer : la fenêtre s'ouvre, rien n'est débloqué", async ({ page }) => {
  test.setTimeout(120_000);
  await open(page, { pack: "cv", until: 1 });
  await page.getByRole("button", { name: /Tout débloquer/ }).click();
  await expect(page.getByRole("dialog", { name: "Pass Cutova" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".pk")).toBeVisible();
  await expect(page.getByText("Vos vidéos sont prêtes")).toHaveCount(0);
  await page.getByRole("button", { name: "Retour à mon montage" }).click();
  await expect(page.locator(".kv")).toHaveCount(0);
});
