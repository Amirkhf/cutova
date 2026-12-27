import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { HOME, INDEX, TOOLS, toolById, toolPath } from "../../src/catalog.ts";

/** Pages statiques générées par seo/build.mjs (après `npm run build`), lues depuis content/. */
const CONTENT = path.resolve(import.meta.dirname, "../../content");
const SITE = JSON.parse(readFileSync(path.join(CONTENT, "site.json"), "utf8")) as { locales: Record<string, { hreflang: string; home: string }> };
const LOCALES = Object.keys(SITE.locales);
const BG = toolById("remove-bg");
const PAGES = [
  ...(["en", "fr"] as const).flatMap((lang) => [HOME[lang], INDEX[lang], ...TOOLS.map((t) => toolPath(t, lang))].map((p) => ({ path: p, lang, hreflang: lang as string, legal: false, index: p === INDEX[lang], count: p === toolPath(BG, lang) ? 5 : 2 }))),
  ...["pt-br", "es", "id"].map((lang) => ({ path: SITE.locales[lang]!.home, lang, hreflang: SITE.locales[lang]!.hreflang, legal: false, index: false, count: 5 })),
  ...readdirSync(CONTENT)
  .filter((f) => f.endsWith(".json") && f !== "site.json" && f !== "home.json")
  .flatMap((f) => {
    const doc = JSON.parse(readFileSync(path.join(CONTENT, f), "utf8")) as { type?: string; locales: Record<string, { path: string }> };
    return Object.entries(doc.locales).map(([lang, page]) => ({ path: page.path, lang, hreflang: SITE.locales[lang]!.hreflang, legal: doc.type === "legal", index: false, count: Object.keys(doc.locales).length }));
  }),
];

async function hreflangs(page: Page): Promise<Record<string, string>> {
  return page.$$eval('link[rel="alternate"][hreflang]', (links) =>
    Object.fromEntries(links.map((l) => [l.getAttribute("hreflang")!, new URL(l.getAttribute("href")!).pathname])),
  );
}

for (const { path, lang, hreflang, legal, index, count } of PAGES) {
  test(`SEO ${path} : langue, titre, description, canonical, hreflang réciproques, JSON-LD, h1`, async ({ page, request }) => {
    const external: string[] = [];
    page.on("request", (r) => {
      const host = new URL(r.url()).hostname;
      if (host && host !== "localhost" && host !== "127.0.0.1") external.push(r.url());
    });
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    expect((await page.title()).length).toBeGreaterThan(20);
    const description = await page.locator('meta[name="description"]').getAttribute("content");
    expect(description!.length).toBeGreaterThan(70);
    expect(description!.length).toBeLessThanOrEqual(200);
    const canonical = await page.locator('link[rel="canonical"]').getAttribute("href");
    expect(new URL(canonical!).pathname).toBe(path);
    await expect(page.locator("h1")).toHaveCount(1);

    // hreflang : la page se cite elle-même, et chaque alternative renvoie vers elle (réciprocité).
    const alts = await hreflangs(page);
    expect(alts[hreflang]).toBe(path);
    expect(Object.keys(alts)).toHaveLength(count + 1); // toutes les langues + x-default
    expect(alts["x-default"]).toBeTruthy();
    for (const [code, altPath] of Object.entries(alts)) {
      if (code === "x-default" || altPath === path) continue;
      const html = await (await request.get(altPath)).text();
      expect(html, `${altPath} doit pointer vers ${path}`).toContain(`hreflang="${hreflang}" href="${new URL(canonical!).href}"`);
    }

    // JSON-LD valide.
    const blocks = await page.$$eval('script[type="application/ld+json"]', (els) => els.map((e) => e.textContent ?? ""));
    expect(blocks.length).toBeGreaterThan(0);
    for (const block of blocks) expect(() => JSON.parse(block)).not.toThrow();
    // FAQ sur toutes les pages sauf légales (fil d'Ariane pour celles-ci).
    expect(blocks.some((b) => b.includes(legal || index ? '"BreadcrumbList"' : '"FAQPage"'))).toBe(true);

    expect(external).toEqual([]);
  });
}

test("/remove-bg-alternative : date de fermeture de remove.bg avec sa source officielle (EN et FR)", async ({ page }) => {
  for (const [path, date] of [
    ["/remove-bg-alternative/", "December 1, 2026"],
    ["/fr/alternative-remove-bg/", "1er décembre 2026"],
  ] as const) {
    await page.goto(path);
    await expect(page.locator("main")).toContainText(date);
    const source = page.locator('.seo-source a[href="https://www.remove.bg/faq"]');
    await expect(source).toHaveCount(1);
    await expect(source).toHaveAttribute("rel", /noopener/);
  }
});

test("fichiers racine : robots.txt (robots IA autorisés), sitemap.xml (toutes les pages), llms.txt", async ({ request }) => {
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("User-agent: GPTBot\nAllow: /");
  expect(robots).toContain("User-agent: ClaudeBot\nAllow: /");
  expect(robots).toMatch(/Sitemap: https?:\/\/.+\/sitemap\.xml/);
  const index = await (await request.get("/sitemap.xml")).text();
  expect(index).toContain("<sitemapindex");
  expect(index.match(/<loc>/g)).toHaveLength(LOCALES.length);
  let total = 0;
  for (const locale of LOCALES) {
    expect(index).toContain(`/sitemap-${locale}.xml</loc>`);
    const sitemap = await (await request.get(`/sitemap-${locale}.xml`)).text();
    const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]!).pathname);
    expect(locs.sort()).toEqual(PAGES.filter((p) => p.lang === locale).map((p) => p.path).sort());
    expect(sitemap).toContain('hreflang="x-default"');
    total += locs.length;
  }
  expect(total).toBe(PAGES.length);
  const llms = await request.get("/llms.txt");
  expect(llms.status()).toBe(200);
  expect(await llms.text()).toMatch(/^# Cutova\n\n> /);
});

test("pages guides : aucune violation axe (5 langues)", async ({ page }) => {
  test.setTimeout(120_000);
  for (const url of ["/", "/remove-bg-alternative/", "/fr/tutoriels/creer-png-transparent/", "/fr/", "/for/ecommerce/", "/fr/confidentialite/", "/pt-br/", "/es/guias/quitar-fondo-de-una-foto/", "/id/untuk/toko-online/"]) {
    await page.goto(url);
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations.map((v) => `${url}: ${v.id}`)).toEqual([]);
  }
});

test("accueil : recherche, suggestion de clavier, fichier déposé vers le bon outil, changement de langue", async ({ page }) => {
  await page.goto("/fr/");
  await page.getByRole("searchbox").or(page.locator(".h-search input")).first().fill("signature");
  await expect(page.getByRole("link", { name: /Signer un PDF/ }).first()).toBeVisible();
  await page.getByRole("button", { name: /^Langue/ }).click();
  await page.locator("#dd-lang-panel").getByRole("link", { name: "English" }).click();
  await page.waitForURL((url) => url.pathname === "/");
  await expect(page.locator("h1")).toContainText("Create");
});

test("anciennes adresses de l'application : elles mènent à la page de l'outil", async ({ page }) => {
  await page.goto("/fr/?editor=cv");
  await page.waitForURL((url) => url.pathname === "/fr/outils/creer-cv/");
  await page.goto("/?bg=white");
  await page.waitForURL((url) => url.pathname === toolPath(BG, "en") && url.search === "?bg=white");
});

test("détourage : galerie à onglets (clic, flèches), images chargées, pied de page", async ({ page }) => {
  await page.goto(toolPath(BG, "en"));
  await page.locator(".s-help > summary").click();
  await page.locator(".seo-footer-more > summary").click();
  const tabs = page.locator(".gallery-tabs [role=tab]");
  await expect(tabs).toHaveCount(5);
  await page.getByRole("tab", { name: "Cars" }).click();
  await expect(page.locator("#gallery-panel-cars")).toBeVisible();
  await expect(page.locator("#gallery-panel-people")).toBeHidden();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: "Graphics" })).toBeFocused();
  await expect(page.locator("#gallery-panel-graphics")).toBeVisible();
  const imgs = page.locator("#gallery-panel-graphics img");
  await expect(imgs).toHaveCount(4);
  for (const img of await imgs.all()) {
    await img.scrollIntoViewIfNeeded();
    await expect.poll(() => img.evaluate((el) => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  }
  for (const href of ["/for/ecommerce/", "/legal/", "/privacy/", "/terms/"]) {
    await expect(page.locator(`footer a[href="${href}"]`).first()).toBeVisible();
  }
});

test("exemples et démo : vraies photos optimisées (≤ 150 Ko) avec leurs sources", async ({ page, request }) => {
  await page.goto(toolPath(BG, "en"));
  const thumbs = page.locator(".upload-example img");
  await expect(thumbs).toHaveCount(4);
  for (const t of await thumbs.all()) await expect.poll(() => t.evaluate((el) => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  for (const file of ["/examples/person.webp", "/examples/car.webp", "/showcase/demo-before.webp", "/showcase/demo-after.webp"]) {
    const res = await request.get(file);
    expect(res.status()).toBe(200);
    expect((await res.body()).length).toBeLessThanOrEqual(150 * 1024);
  }
  expect((await request.get("/examples/SOURCES.md")).status()).toBe(200);
});

test("pages légales : complètes, liées depuis toutes les pages", async ({ page }) => {
  for (const url of ["/legal/", "/fr/mentions-legales/", "/privacy/", "/fr/conditions/"]) {
    await page.goto(url);
    await expect(page.locator("main")).not.toContainText("[À COMPLÉTER]");
  }
  await page.goto("/how-to/make-transparent-png/");
  await expect(page.locator('footer a[href="/privacy/"]')).toBeVisible();
});

test("accueils pt-br, es, id : l'application démarre dans la langue de la page", async ({ page }) => {
  for (const [url, label] of [["/pt-br/", "Escolher uma imagem"], ["/es/", "Elegir una imagen"], ["/id/", "Pilih gambar"]] as const) {
    await page.goto(url);
    await expect(page.getByRole("button", { name: label })).toBeVisible();
  }
  await page.getByRole("button", { name: /^Bahasa/ }).click();
  await page.locator("#dd-lang-panel").getByRole("link", { name: "Español" }).click();
  await page.waitForURL((u) => u.pathname === "/es/");
});

test("menu langue (pages statiques) : 5 langues dans leur propre langue, langue active, même page dans l'autre langue", async ({ page }) => {
  await page.goto("/es/para/fotografos/");
  const trigger = page.locator(".site-header .dd-lang .dd-trigger").first();
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await trigger.click();
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  const links = page.locator("#dd-lang-panel a.dd-item");
  await expect(links).toHaveText(["English", "Français", "Português (Brasil)", "Español", "Bahasa Indonesia"]);
  await expect(links.nth(2)).toHaveAttribute("lang", "pt-BR");
  await expect(page.locator('#dd-lang-panel a[aria-current="page"]')).toHaveAttribute("href", "/es/para/fotografos/");
  await links.filter({ hasText: "Bahasa Indonesia" }).click();
  await page.waitForURL((u) => u.pathname === "/id/untuk/fotografer/");
  await expect(page.locator(".seo-footer-lang-list a")).toHaveCount(5);
});

test("menus : clavier (flèches, Échap), clic en dehors, un seul ouvert, panneau dans l'écran à 360 px", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  for (const url of ["/fr/tutoriels/creer-png-transparent/", "/fr/"]) {
    await page.goto(url);
    // Aucun débordement horizontal à 360 px (le bouton d'appel de l'en-tête est masqué sur mobile).
    expect(await page.evaluate(() => document.documentElement.scrollWidth), url).toBeLessThanOrEqual(360);
    const lang = page.locator(".dd-lang .dd-trigger");
    await lang.focus();
    await page.keyboard.press("ArrowDown");
    await expect(lang).toHaveAttribute("aria-expanded", "true");
    await expect(page.locator("#dd-lang-panel a.dd-item").first()).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(page.locator("#dd-lang-panel a.dd-item").nth(1)).toBeFocused();
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("ArrowUp");
    await expect(page.locator("#dd-lang-panel a.dd-item").last()).toBeFocused();
    const box = (await page.locator("#dd-lang-panel").boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(360);
    await page.keyboard.press("Escape");
    await expect(lang).toHaveAttribute("aria-expanded", "false");
    await expect(lang).toBeFocused();
    // Menu Outils (bouton « menu » sur mobile) : ouvre, ferme l'autre, se ferme au clic en dehors.
    const tools = page.locator(".dd-nav .dd-trigger");
    await lang.click();
    await tools.click();
    await expect(tools).toHaveAttribute("aria-expanded", "true");
    await expect(lang).toHaveAttribute("aria-expanded", "false");
    const toolsBox = (await page.locator(".dd-nav .dd-panel").boundingBox())!;
    expect(toolsBox.x).toBeGreaterThanOrEqual(0);
    expect(toolsBox.x + toolsBox.width).toBeLessThanOrEqual(360);
    await page.mouse.click(5, 700);
    await expect(tools).toHaveAttribute("aria-expanded", "false");
  }
});

test("menu Outils : pages outils et guides, liens qui marchent (pt-br, es, id)", async ({ page, request }) => {
  for (const url of ["/pt-br/", "/es/", "/id/", "/es/guias/crear-png-transparente/"]) {
    await page.goto(url);
    await page.locator(".dd-nav .dd-trigger").click();
    const links = page.locator("#dd-tools-panel a.dd-item");
    await expect(links).toHaveCount(7);
    await expect(page.locator("#dd-tools-panel .dd-group-title")).toHaveCount(2);
    for (const href of await links.evaluateAll((els) => els.map((e) => e.getAttribute("href")!))) {
      expect((await request.get(href)).status(), href).toBe(200);
    }
  }
});

test("toutes les pages du sitemap : style du design system appliqué, en-tête visible, aucun CSS/JS en 404", async ({ page, request }) => {
  test.setTimeout(300_000);
  const index = await (await request.get("/sitemap.xml")).text();
  const urls: string[] = [];
  for (const m of index.matchAll(/<loc>([^<]+)<\/loc>/g)) {
    const sitemap = await (await request.get(new URL(m[1]!).pathname)).text();
    for (const u of sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)) urls.push(new URL(u[1]!).pathname);
  }
  expect(urls.length).toBe(PAGES.length);
  const failed: string[] = [];
  page.on("response", (r) => {
    const type = r.request().resourceType();
    if ((type === "stylesheet" || type === "script") && r.status() >= 400) failed.push(`${r.status()} ${r.url()}`);
  });
  for (const url of urls) {
    await page.goto(url);
    const style = await page.evaluate(() => {
      const header = document.querySelector<HTMLElement>(".site-header");
      const cs = header ? getComputedStyle(header) : null;
      const rect = header?.getBoundingClientRect();
      return {
        font: getComputedStyle(document.body).fontFamily,
        bg: getComputedStyle(document.body).backgroundColor,
        headerDisplay: cs?.display,
        headerHeight: rect?.height ?? 0,
        footerList: document.querySelector(".seo-footer-links") ? getComputedStyle(document.querySelector(".seo-footer-links")!).listStyleType : "none",
      };
    });
    expect(style.font, url).toContain("Schibsted Grotesk");
    expect(style.bg, url).toBe("rgb(255, 255, 255)");
    expect(style.headerDisplay, url).toBe("flex");
    expect(style.headerHeight, url).toBeGreaterThan(40);
    expect(style.footerList, url).toBe("none");
  }
  expect(failed).toEqual([]);
});

test("mode sombre sur toutes les sortes de pages quand le système est en sombre", async ({ browser }) => {
  const context = await browser.newContext({ colorScheme: "dark" });
  const page = await context.newPage();
  for (const url of ["/", "/es/", "/white-background/", "/fr/confidentialite/", "/stats/"]) {
    await page.goto(url);
    const { bg, color } = await page.evaluate(() => ({ bg: getComputedStyle(document.body).backgroundColor, color: getComputedStyle(document.body).color }));
    expect(bg, url).toBe("rgb(15, 20, 36)");
    expect(color, url).toBe("rgb(238, 241, 250)");
  }
  await context.close();
});
