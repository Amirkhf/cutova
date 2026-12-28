import { expect, test, type Browser, type Page } from "@playwright/test";

/** Arrivée depuis un téléphone : bonne langue, provenance comptée, bouton principal toujours à portée. */
const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 ";
async function phone(browser: Browser, baseURL: string | undefined, locale: string, app = "Safari/604.1") {
  const context = await browser.newContext({ baseURL, locale, userAgent: UA + app, viewport: { width: 390, height: 664 }, hasTouch: true });
  await context.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, "webdriver", { get: () => false }); // sinon la visite est écartée comme un essai
    navigator.sendBeacon = (_url, data) => {
      if (location.pathname === "/" && /^fr/.test(navigator.language) && !document.referrer.startsWith(location.origin) && !localStorage.getItem("cutova-lang")) console.error("visite comptée deux fois"); void (data as Blob).text().then((b) => { (window as unknown as { sent: unknown[] }).sent = [...((window as unknown as { sent?: unknown[] }).sent ?? []), JSON.parse(b)]; }); return true; };
  });
  return context.newPage();
}
const sent = (page: Page) => page.evaluate(() => (window as unknown as { sent?: Record<string, string>[] }).sent ?? []);

test("cutova.app s'ouvre en français sur un téléphone français, et le bouton EN est respecté", async ({ browser, baseURL }) => {
  const page = await phone(browser, baseURL, "fr-FR");
  await page.goto("/");
  await expect(page).toHaveURL(/\/fr\/$/);
  await page.locator("#lang").click();
  await expect(page).toHaveURL(/[^r]\/$/);
  await page.waitForTimeout(500);
  await expect(page).toHaveURL(/[^r]\/$/);
  await page.goto("about:blank");
  await page.goto("/");
  await page.waitForTimeout(500);
  expect(new URL(page.url()).pathname).toBe("/");
  await page.context().close();
});

test("les autres langues gardent l'anglais, et une page anglaise précise reste anglaise", async ({ browser, baseURL }) => {
  const en = await phone(browser, baseURL, "en-GB");
  await en.goto("/");
  await en.waitForTimeout(500);
  expect(new URL(en.url()).pathname).toBe("/");
  await en.context().close();
  const fr = await phone(browser, baseURL, "fr-FR");
  await fr.goto("/tools/sign-pdf/");
  await fr.waitForTimeout(500);
  expect(new URL(fr.url()).pathname).toBe("/tools/sign-pdf/");
  await fr.context().close();
});

for (const [name, app, referer, source] of [
  ["TikTok sans référent", "musical_ly_41.0.0 BytedanceWebview/d8a21c6", undefined, "tiktok"],
  ["Instagram", "Instagram 400.0.0.1", "https://l.instagram.com/", "instagram"],
  ["Google", "Safari/604.1", "https://www.google.fr/", "google"],
  ["adresse tapée", "Safari/604.1", undefined, "direct"],
] as const) {
  test(`provenance gardée malgré le passage en français : ${name}`, async ({ browser, baseURL }) => {
    const page = await phone(browser, baseURL, "fr-FR", app);
    const twice: string[] = [];
    page.on("console", (m) => { if (m.text().includes("deux fois")) twice.push(m.text()); });
    await page.goto("/", { referer });
    await expect.poll(() => sent(page)).toEqual([{ type: "page_view", page: "/fr/", lang: "fr", source }]);
    await expect(page).toHaveURL(/\/fr\/$/);
    expect(twice).toEqual([]);
    await page.context().close();
  });
}

test("téléphone : « Télécharger » est visible sans descendre, et le téléchargement est compté", async ({ browser, baseURL }) => {
  const page = await phone(browser, baseURL, "fr-FR");
  await page.goto("/fr/outils/logo-transparent/");
  await page.getByRole("button", { name: /exemple/i }).click();
  const button = page.locator("#tool .side > .pill.main");
  await expect(button).toBeInViewport({ ratio: 1 });
  await expect(button).toBeEnabled();
  await Promise.all([page.waitForEvent("download"), button.click()]);
  await expect.poll(async () => (await sent(page)).filter((e) => e.type === "download")).toEqual([{ type: "download", page: "/fr/outils/logo-transparent/", lang: "fr", format: "png" }]);
  // Tout en bas de la page, le bouton ne cache pas l'aide ; le message ne cache pas le bouton.
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  const [b, help, toast] = await Promise.all([button.boundingBox(), page.locator(".t-more > summary").boundingBox(), page.locator(".toast").boundingBox()]);
  expect(help!.y + help!.height).toBeLessThanOrEqual(b!.y);
  expect(toast!.y + toast!.height).toBeLessThanOrEqual(b!.y);
  await page.context().close();
});
