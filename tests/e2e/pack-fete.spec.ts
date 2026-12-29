import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";

/** Pack Fête : offert une fois, à payer ensuite ; les pièces portent les textes de l'invitation. Le serveur est simulé. */
const account = (gift: object | null) => ({ id: "u", email: "a@exemple.fr", name: "", plan: "free", used: 0, quota: 1e8, canPay: true, until: 0, gift, prices: { 30: 499, 365: 2990 }, ai: false, reserve: false, verified: true, password: true, mail: false, session: "s" });
async function start(page: Page, gift: { pack: string; until: number } | null, modele: string) {
  await page.route("**/api/**", (r) => {
    const url = r.request().url();
    if (url.includes("/auth/me")) return r.fulfill({ json: account(gift) });
    if (url.includes("/packs/open")) { gift ??= { pack: "fete", until: Date.now() + 864e5 }; return gift.pack === "fete" ? r.fulfill({ json: { by: "gift" } }) : r.fulfill({ status: 402, json: { error: "plan_required" } }); }
    return r.fulfill({ json: {} });
  });
  await page.goto(`/fr/outils/creer-invitation/?modele=${modele}`);
  await page.locator("#tool[data-ready] #dsed").waitFor({ timeout: 30_000 });
}
const save = async (page: Page, name: string, exact = true) => { const [d] = await Promise.all([page.waitForEvent("download", { timeout: 60_000 }), page.getByRole("button", { name, exact }).click()]); return { name: d.suggestedFilename(), data: await readFile(await d.path()) }; };

test("après le téléchargement gratuit : pack offert, textes corrigés, fichiers, modification", async ({ page, context }) => {
  test.setTimeout(120_000);
  await start(page, null, "sixans");
  await expect(page.locator(".pk")).toHaveCount(0);
  await page.locator("#dl").click();
  expect((await save(page, "Télécharger en PDF")).name).toBe("Invitation.pdf");
  await expect(page.getByRole("img", { name: "7 éléments prêts sur 7" })).toBeVisible({ timeout: 60_000 });
  await expect(page.locator(".fe-g button")).toHaveCount(7);
  await page.getByRole("button", { name: "Agrandir : Menu" }).click();
  await expect(page.locator(".fe-d").getByRole("button", { name: /PDF/ })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Tout récupérer · 0 € la première fois" }).click();
  await expect(page.getByRole("heading", { name: "Votre fête est prête" })).toBeVisible();
  await page.getByText("Vos textes, plats et invités").click();
  await expect(page.getByLabel("Prénoms ou nom de la fête")).toHaveValue("Milo");
  await expect(page.getByLabel("Lieu")).toHaveValue("4 allée des Pins");
  await page.getByLabel("Prénoms ou nom de la fête").fill("Milo et Lou");
  await page.getByLabel("Plat", { exact: true }).fill("Pizza maison");
  await page.getByLabel(/Invités/).fill(Array.from({ length: 9 }, (_, i) => `Ami ${"ABCDEFGHI"[i]}`).join("\n"));
  await page.waitForTimeout(700);
  await page.getByRole("button", { name: "Agrandir : Marque-places" }).click();
  await expect(page.getByRole("button", { name: "Page 1 sur 2" })).toBeVisible();
  const places = await save(page, "PDF A4");
  expect(places.name).toBe("Marque-places, Milo et Lou.pdf");
  expect(places.data.subarray(0, 4).toString()).toBe("%PDF");
  await page.getByRole("button", { name: "Pièce précédente" }).click();
  await expect(page.locator(".fe-d h3")).toHaveText("Menu");
  const png = (await save(page, "PNG")).data;
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1748, 2480]);
  const [tab] = await Promise.all([context.waitForEvent("page"), page.getByRole("button", { name: "Modifier" }).click()]);
  await tab.locator("#tool[data-ready] #dsed").waitFor({ timeout: 30_000 });
  await expect(tab.locator("#docname")).toHaveValue("Menu, Milo et Lou");
  await tab.getByRole("button", { name: "Calques" }).click();
  await expect(tab.locator(".lay").getByRole("button", { name: "Pizza maison" })).toBeVisible();
});

test("pack offert déjà utilisé : le Pass est proposé et rien ne s'ouvre", async ({ page }) => {
  test.setTimeout(90_000);
  await start(page, { pack: "cv", until: Date.now() + 864e5 }, "minuit");
  await page.locator("#cvrail").getByRole("button", { name: "Ma fête" }).click();
  await page.getByRole("button", { name: "Tout débloquer · 4,99 €" }).click({ timeout: 60_000 });
  await expect(page.locator(".cl-modal")).toContainText("Votre invitation reste gratuite.");
  await page.keyboard.press("Escape");
  await expect(page.locator(".pk")).toBeVisible();
  await expect(page.getByRole("button", { name: "Tout télécharger (ZIP)" })).toHaveCount(0);
});
