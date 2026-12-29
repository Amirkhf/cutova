import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { HOME, INDEX, TOOLS, toolById, toolPath } from "../../src/catalog.ts";
import { PAGE } from "../../src/front/templates/page-url.js";
import { PRICING } from "../../src/front/views.js";

/** Pages statiques générées par seo/build.mjs (après `npm run build`), lues depuis content/. */
const CONTENT = path.resolve(import.meta.dirname, "../../content");
const SITE = JSON.parse(readFileSync(path.join(CONTENT, "site.json"), "utf8")) as { locales: Record<string, { hreflang: string; home: string }> };
const LOCALES = Object.keys(SITE.locales);
const BG = toolById("remove-bg");
const PAGES = [
  ...(["en", "fr"] as const).flatMap((lang) => [HOME[lang], INDEX[lang], PAGE[lang === "en" ? 1 : 0]!, PRICING[lang === "en" ? 1 : 0]!, ...TOOLS.map((t) => toolPath(t, lang))].map((p) => ({ path: p, lang, hreflang: lang as string, legal: false, index: p === HOME[lang], count: 2 }))),
  ...readdirSync(CONTENT)
  .filter((f) => f.endsWith(".json") && f !== "site.json")
  .flatMap((f) => {
    const doc = JSON.parse(readFileSync(path.join(CONTENT, f), "utf8")) as { type?: string; locales: Record<string, { path: string }> };
    return Object.entries(doc.locales).map(([lang, page]) => ({ path: page.path, lang, hreflang: SITE.locales[lang]!.hreflang, legal: ["legal", "contact"].includes(doc.type ?? ""), index: false, count: Object.keys(doc.locales).length }));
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
    // Compté dans la page publiée : l'éditeur de rapport ajoute ensuite les titres du document.
    expect((await response!.text()).match(/<h1[ >]/g)).toHaveLength(1);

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
    // FAQ sur toutes les pages sauf légales et contact (fil d'Ariane pour celles-ci).
    expect(blocks.some((b) => b.includes(index ? '"WebApplication"' : legal ? '"BreadcrumbList"' : '"FAQPage"'))).toBe(true);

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

test("pages guides : aucune violation axe (2 langues)", async ({ page }) => {
  test.setTimeout(120_000);
  for (const url of ["/", "/tools/", "/fr/outils/signer-pdf/", "/fr/compte/", "/remove-bg-alternative/", "/fr/tutoriels/creer-png-transparent/", "/fr/", "/for/ecommerce/", "/fr/confidentialite/"]) {
    await page.goto(url);
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations.map((v) => `${url}: ${v.id}`)).toEqual([]);
  }
});

test("anciennes adresses de l'application : elles mènent à la page de l'outil", async ({ page }) => {
  await page.goto("/fr/?editor=cv");
  await page.waitForURL((url) => url.pathname === "/fr/outils/creer-cv/");
  await page.goto("/?bg=white");
  await page.waitForURL((url) => url.pathname === toolPath(BG, "en") && url.search === "?bg=white");
});

test("liens : l'aide des outils, la liste et les guides se rejoignent sans JavaScript", async ({ request }) => {
  const tool = await (await request.get(toolPath(BG, "en"))).text();
  expect(tool).toContain('href="/tools/"');
  expect(tool).toContain("<details");
  const index = await (await request.get("/tools/")).text();
  for (const t of TOOLS) expect(index).toContain(`href="${toolPath(t, "en")}"`);
  expect(index).toContain('href="/for/ecommerce/"');
  const home = await (await request.get("/")).text();
  for (const t of TOOLS) expect(home).toContain(`href="${toolPath(t, "en")}"`);
});

test("archives des anciens éditeurs : ouvertes, mais hors des moteurs et du plan du site", async ({ request }) => {
  const old = await (await request.get("/classic/fr/outils/creer-cv/")).text();
  expect(old).toContain('content="noindex,nofollow"');
  expect(await (await request.get("/sitemap-fr.xml")).text()).not.toContain("/classic/");
});

test("exemples et démo : vraies photos optimisées (≤ 150 Ko) avec leurs sources", async ({ page, request }) => {
  await page.goto("/classic/tools/remove-background/");
  const thumbs = page.locator(".upload-example img");
  await expect(thumbs).toHaveCount(4);
  for (const t of await thumbs.all()) await expect.poll(() => t.evaluate((el) => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  for (const file of ["/examples/person.webp", "/examples/car.webp", "/showcase/products-cutout.webp"]) {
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

for (const [home, contact, label, sent, failed] of [["/fr/", "/fr/contact/", "Nous contacter", "Message envoyé. Nous répondrons à lea@exemple.fr.", "Le message n'est pas parti"], ["/", "/contact/", "Contact us", "Message sent. We will reply to lea@exemple.fr.", "The message was not sent"]] as const) {
  test(`${label} : en bas seulement, le formulaire envoie et ne perd rien en cas d'échec`, async ({ page }) => {
    let status = 502, body: unknown;
    await page.route("**/api/contact", (r) => { body = r.request().postDataJSON(); return r.fulfill({ status, json: status === 200 ? { status: "sent" } : { error: "not_sent" } }); });
    await page.goto(home);
    await expect(page.locator(`header a[href="${contact}"]`)).toHaveCount(0);
    await page.locator("footer a", { hasText: label }).click();
    await expect(page).toHaveURL(contact);
    const button = page.locator(".contact button"), message = page.locator("textarea");
    await button.click(); // champs vides : le navigateur refuse
    expect(body).toBeUndefined();
    await page.locator("[name=email]").fill("lea@exemple.fr");
    await page.locator("[name=subject]").fill("Question");
    await message.fill("Bonjour");
    await button.click();
    await expect(page.locator(".contact-status")).toContainText(failed);
    await expect(message).toHaveValue("Bonjour");
    status = 200;
    await button.click();
    await expect(page.locator(".contact-status")).toHaveText(sent);
    await expect(message).toHaveValue("");
    expect(body).toEqual({ email: "lea@exemple.fr", subject: "Question", message: "Bonjour", website: "" });
  });
}

test("menu langue (archives) : 2 langues dans leur propre langue, langue active, même page dans l'autre langue", async ({ page }) => {
  await page.goto("/classic/tools/remove-background/");
  const trigger = page.locator(".site-header .dd-lang .dd-trigger").first();
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await trigger.click();
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  const links = page.locator("#dd-lang-panel a.dd-item");
  await expect(links).toHaveText(["English", "Français"]);
  await expect(page.locator('#dd-lang-panel a[aria-current="page"]')).toHaveAttribute("href", "/classic/tools/remove-background/");
  await links.filter({ hasText: "Français" }).click();
  await page.waitForURL((u) => u.pathname === "/classic/fr/outils/supprimer-fond-image/");
});

test("menus : clavier (flèches, Échap), clic en dehors, un seul ouvert, panneau dans l'écran à 360 px", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  for (const url of ["/classic/tools/remove-background/", "/classic/fr/outils/supprimer-fond-image/"]) {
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

test("langues retirées : chaque ancienne adresse mène à une page publiée", async ({ request }) => {
  const published = PAGES.map((p) => p.path);
  const rules = readFileSync(path.resolve(import.meta.dirname, "../../seo/redirects.txt"), "utf8").trim().split("\n").map((line) => line.split(" "));
  for (const [from, to, code] of rules) {
    expect(published, from).toContain(to);
    expect(code, from).toBe("301");
  }
  for (const lang of ["pt-br", "id", "es"]) expect(rules.map(([from]) => from)).toContain(`/${lang}/*`);
  expect(await (await request.get("/_redirects")).text()).toContain("/es/fondo-blanco/ /white-background/ 301");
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
      const header = document.querySelector<HTMLElement>("#head .bar, .site-header");
      const cs = header ? getComputedStyle(header) : null;
      const rect = header?.getBoundingClientRect();
      return {
        font: getComputedStyle(document.body).fontFamily,
        bg: getComputedStyle(document.body).backgroundColor,
        headerDisplay: cs?.display,
        headerHeight: rect?.height ?? 0,
        footerList: document.querySelector(".seo-footer-legal") ? getComputedStyle(document.querySelector(".seo-footer-legal")!).listStyleType : "none",
      };
    });
    expect(style.font, url).toContain("Schibsted Grotesk");
    expect(style.bg, url).toBe("rgb(254, 254, 251)");
    expect(style.headerDisplay, url).toBe("flex");
    expect(style.headerHeight, url).toBeGreaterThan(40);
    expect(style.footerList, url).toBe("none");
  }
  expect(failed).toEqual([]);
});

test("mode sombre sur toutes les sortes de pages quand le système est en sombre", async ({ browser }) => {
  const context = await browser.newContext({ colorScheme: "dark" });
  const page = await context.newPage();
  for (const url of ["/", "/classic/tools/remove-background/", "/white-background/", "/fr/confidentialite/", "/stats/"]) {
    await page.goto(url);
    const { bg, color } = await page.evaluate(() => ({ bg: getComputedStyle(document.body).backgroundColor, color: getComputedStyle(document.body).color }));
    expect(bg, url).toBe("rgb(19, 17, 19)");
    expect(color, url).toBe("rgb(254, 254, 251)");
  }
  await context.close();
});
