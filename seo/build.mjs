#!/usr/bin/env node
/**
 * Générateur statique SEO — tourne APRÈS `vite build` (voir package.json > build).
 *
 * - Pages article/tutoriel : content/<id>.json × locales → dist/<chemin>/index.html (gabarit unique
 *   seo/render.mjs, CSS = entrée Vite `src/front/pages.js`, lue dans dist/.vite/manifest.json).
 * - Accueil : dist/index.html (application) enrichi pour chaque locale (title, description, canonical,
 *   hreflang, Open Graph, JSON-LD, titre de repli dans #app, sections statiques sous l'application) →
 *   dist/index.html (en) et dist/fr/index.html (fr).
 * - dist/sitemap.xml (avec hreflang), dist/robots.txt (robots d'IA autorisés), dist/llms.txt.
 *
 * URL absolue du site : SITE_URL (seo/site-url.mjs) — obligatoire et vérifiée en production (CF_PAGES=1
 * ou CUTOVA_PRODUCTION=1) ; sinon http://localhost:4173 (preview local), annoncé clairement.
 */
import { copyFile, mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { resolveSiteUrl } from "./site-url.mjs";
import { ACCOUNT, classicPath, GROUPS, HOME, INDEX, TOOLS, toolById, toolPath } from "../src/catalog.ts";
import { headerHtml as siteHeader, siteText, toolFaq, toolPageHtml } from "../src/ui/site/views.ts";
import * as front from "../src/front/views.js";
import * as gallery from "../src/front/templates/page.js";
import { FAMILIES, familyHtml, familyName } from "../src/front/templates/family.js";
import { FAMILY } from "../src/front/templates/page-url.js";
import * as settings from "../src/front/compte-pages.js";
import { TYPES } from "../src/front/templates/list.js";
import * as tarifs from "../src/front/tarifs.js";
import * as assistant from "../src/front/assistant/page.js";
import {
  absoluteUrl,
  breadcrumbLd,
  esc,
  faqPageLd,
  headTags,
  footerHtml,
  linkListHtml,
  howToLd,
  llmsTxt,
  renderArticlePage,
  robotsTxt,
  sitemapIndexXml,
  sitemapXml,
  webApplicationLd,
  webSiteLd,
} from "./render.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIST = path.join(ROOT, "dist");
const CONTENT = path.join(ROOT, "content");
const DEFAULT_LOCALE = "en";

let SITE_URL;
try {
  const resolved = resolveSiteUrl(process.env);
  SITE_URL = resolved.url;
  if (resolved.warning) console.warn(`[seo] ${resolved.warning}`);
} catch (error) {
  console.error(`[seo] ${error instanceof Error ? error.message : error}`);
  process.exit(1);
}

/** Langue des pages de src/front : 0 ou 1. */
const L = (locale) => (locale === "fr" ? 0 : 1);

const readJson = async (file) => JSON.parse(await readFile(file, "utf8"));

async function writePage(urlPath, html) {
  const file = path.join(DIST, urlPath, "index.html");
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, html);
}

/**
 * CSS et JS d'une entrée du manifeste Vite, chunks importés compris, sans doublon. `depsFirst` : le CSS commun
 * passe avant celui de l'entrée (pages du site) ; sinon après (pages de texte : base.css puis l'en-tête commun).
 */
function assetsOf(manifest, name, depsFirst = false) {
  if (!manifest[name]) throw new Error(`[seo] ${name} absent du manifeste Vite (vite.config.ts > build.rollupOptions.input).`);
  const css = new Set();
  const seen = new Set();
  const collect = (key) => {
    if (seen.has(key) || !manifest[key]) return;
    seen.add(key);
    const own = () => (manifest[key].css ?? []).forEach((file) => css.add(`/${file}`));
    if (!depsFirst) own();
    (manifest[key].imports ?? []).forEach(collect);
    if (depsFirst) own();
  };
  collect(name);
  return { css: [...css], js: [`/${manifest[name].file}`] };
}

async function main() {
  const site = await readJson(path.join(CONTENT, "site.json"));
  const pages = [];
  for (const file of (await readdir(CONTENT)).filter((f) => f.endsWith(".json") && f !== "site.json").sort()) {
    pages.push(await readJson(path.join(CONTENT, file)));
  }
  const manifest = await readJson(path.join(DIST, ".vite/manifest.json"));
  const pageAssets = assetsOf(manifest, "src/front/pages.js");
  const frontAssets = assetsOf(manifest, "src/front/front.js", true);
  const classicAssets = assetsOf(manifest, "src/app.ts");
  const locales = Object.keys(site.locales);
  const url = (p) => absoluteUrl(SITE_URL, p);
  const alternatesOf = (doc) => locales.filter((l) => doc.locales[l]).map((l) => ({ hreflang: site.locales[l].hreflang, href: url(doc.locales[l].path) }));
  const linksOf = (locale, types, tool = false) =>
    pages
      .filter((p) => types.includes(p.type ?? "article") && Boolean(p.tool) === tool && p.locales[locale])
      .map((p) => ({ path: p.locales[locale].path, label: p.locales[locale].h1 }));
  /** Guides et usages : repliés en bas de la page « Tous les outils » (sinon Google ne les trouverait que par le sitemap). */
  const guidesHtml = (locale) =>
    front.moreHtml(site.locales[locale].footerGuides, linkListHtml([...linksOf(locale, ["howto", "article"]), ...linksOf(locale, ["howto"], true), ...linksOf(locale, ["segment"])], "links"));
  const sitemap = [];
  const homeEntries = [];

  // Pages article / tutoriel.
  for (const doc of pages) {
    for (const locale of locales) {
      const page = doc.locales[locale];
      if (!page) continue;
      const chrome = site.locales[locale];
      const canonical = url(page.path);
      const breadcrumb = [
        { name: chrome.breadcrumbHome, path: chrome.home },
        { name: page.h1, path: page.path },
      ];
      const jsonLd = [breadcrumbLd(breadcrumb.map((b) => ({ name: b.name, url: url(b.path) })))];
      if (doc.type === "howto" && page.steps) {
        jsonLd.push(howToLd({ name: page.h1, description: page.description, totalTime: page.totalTime, steps: page.steps, url: canonical, inLanguage: locale }));
      }
      if (page.faq?.length) jsonLd.push(faqPageLd(page.faq));
      const head = headTags({
        title: page.title,
        description: page.description,
        canonical,
        alternates: alternatesOf(doc),
        xDefault: url(doc.locales[DEFAULT_LOCALE]?.path ?? page.path),
        ogLocale: chrome.ogLocale,
        ogType: "article",
        siteName: site.brand,
        jsonLd,
      });
      const html = renderArticlePage({
        lang: locale,
        head,
        chrome,
        homePath: chrome.home,
        toolPath: toolPath(toolById("remove-bg"), locale),
        page: { ...page, trademark: doc.id === "remove-bg-alternative", noCta: ["legal", "contact"].includes(doc.type), email: doc.email },
        breadcrumb,
        header: front.headerHtml(L(locale)),
        footer: front.footerHtml(L(locale)),
        assets: pageAssets,
      });
      await writePage(page.path, html);
      sitemap.push({ locale, loc: canonical, alternates: alternatesOf(doc), xDefault: url(doc.locales[DEFAULT_LOCALE]?.path ?? page.path) });
    }
  }

  // Accueil : l'application construite par Vite, enrichie par locale.
  // Gabarit vierge de l'application, gardé à part : relancer ce script sur le même dist/ donne le même
  // résultat (dist/index.html est réécrit plus bas avec la page d'accueil anglaise).
  const shell = path.join(DIST, ".vite/app-shell.html");
  const appHtml = await readFile(shell, "utf8").catch(async () => {
    const html = await readFile(path.join(DIST, "index.html"), "utf8");
    await writeFile(shell, html);
    return html;
  });
  /** Une page de l'application : gabarit Vite + balises SEO + HTML complet, lisible sans JavaScript. */
  const writeApp = async ({ locale, path: urlPath, head, header, main, footer, assets: files, bodyClass, skip = "#main" }) => {
    const hints = [...files.js.map((href) => `<link rel="modulepreload" href="${href}" />`), ...files.css.map((href) => `<link rel="stylesheet" href="${href}" />`)].join("\n    ");
    const html = appHtml
      .replace(/<html lang="[^"]*">/, `<html lang="${locale}">`)
      .replace("<body>", bodyClass ? `<body class="${bodyClass}">` : "<body>")
      .replace(/<title>[^<]*<\/title>/, () => `${head}\n    ${hints}`)
      .replace('<div id="site"></div>', () => `<a class="skip-link" href="${skip}">${site.locales[locale].skipToContent}</a>\n${header}\n${main}\n${footer}`);
    if (html.includes('id="site"') || !html.includes('rel="canonical"')) throw new Error("[seo] dist/index.html n'a pas la structure attendue (#site / title).");
    await writePage(urlPath, html);
  };
  const pathsOf = (pick) => ({ en: pick("en"), fr: pick("fr") });
  const publish = async ({ paths, locale, title, description, jsonLd, image, first, hidden, header, footer = front.footerHtml(L(locale)), assets: files = frontAssets, ...page }) => {
    const canonical = url(paths[locale]);
    const alternates = Object.entries(paths).map(([l, p]) => ({ hreflang: site.locales[l].hreflang, href: url(p) }));
    const xDefault = url(paths.en);
    const head = headTags({ title, description, canonical, alternates, xDefault, ogLocale: site.locales[locale].ogLocale, siteName: site.brand, jsonLd, image });
    await writeApp({ ...page, locale, path: paths[locale], assets: files, footer, head: hidden ? head.replace(/<meta name="robots"[^>]*>/, '<meta name="robots" content="noindex,nofollow" />') : head, header: header ?? front.headerHtml(L(locale), { home: first }) });
    if (!hidden) (first ? homeEntries : sitemap).push({ locale, loc: canonical, alternates, xDefault });
  };
  const app = (locale, name, address, description) => webApplicationLd({ name, url: address, description, inLanguage: locale });
  const questions = (faq) => `<div class="q">${faq.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join("")}</div>`;

  for (const locale of ["en", "fr"]) {
    const s = siteText(locale);
    const n = L(locale);
    const free = locale === "fr" ? "Gratuit et sans compte." : "Free, no account.";
    await publish({ paths: HOME, locale, first: true, skip: "#top", main: front.homeHtml(n),
      title: locale === "fr" ? "Cutova : outils photo, PDF, vidéo et design gratuits" : "Cutova: Free Photo, PDF, Video and Design Tools",
      description: locale === "fr" ? `Créer un CV, une affiche ou un montage vidéo, supprimer un fond, signer un PDF : ${TOOLS.length} outils gratuits, sans compte.` : `Make a resume, a poster or a video, remove a background, sign a PDF: ${TOOLS.length} free tools, no account.`,
      jsonLd: [webSiteLd({ name: site.brand, url: url(HOME[locale]), inLanguage: locale }), app(locale, site.brand, url(HOME[locale]), s.indexDesc)] });
    await publish({ paths: INDEX, locale, main: front.indexHtml(n, s.indexTitle, `${guidesHtml(locale)}${front.moreHtml(s.faqTitle, questions(s.faq))}`),
      title: locale === "fr" ? "Tous les outils gratuits : photo, PDF, design, vidéo | Cutova" : "All Free Tools: Photo, PDF, Design, Video | Cutova",
      description: `${s.indexDesc} ${free}`,
      jsonLd: [breadcrumbLd([{ name: s.home, url: url(HOME[locale]) }, { name: s.indexTitle, url: url(INDEX[locale]) }]), { "@context": "https://schema.org", "@type": "ItemList", itemListElement: TOOLS.map((tool, i) => ({ "@type": "ListItem", position: i + 1, name: tool[locale].name, url: url(toolPath(tool, locale)) })) }, faqPageLd(s.faq.map(([q, a]) => ({ q, a })))] });
    await publish({ paths: { fr: gallery.PAGE[0], en: gallery.PAGE[1] }, locale, main: gallery.templatesHtml(n, front.moreHtml(s.faqTitle, questions(gallery.FAQ[n]))), title: gallery.HEAD[n].title, description: gallery.HEAD[n].desc, image: `/app/img/${n ? "en/" : ""}poster-maker.webp`,
      jsonLd: [breadcrumbLd([{ name: s.home, url: url(HOME[locale]) }, { name: gallery.HEAD[n].h1, url: url(gallery.PAGE[n]) }]), { "@context": "https://schema.org", "@type": "CollectionPage", name: gallery.HEAD[n].h1, description: gallery.HEAD[n].desc, url: url(gallery.PAGE[n]), inLanguage: locale }, faqPageLd(gallery.FAQ[n].map(([q, a]) => ({ q, a })))] });
    for (const [key, f] of Object.entries(FAMILIES)) {
      await publish({ paths: { fr: FAMILY[key][0], en: FAMILY[key][1] }, locale, main: familyHtml(key, n, front.moreHtml(s.faqTitle, questions(f.faq[n]))), title: `${f.title[n]} | Cutova`, description: f.desc[n], image: front.imgSrc(TYPES[key].tool, n),
        jsonLd: [breadcrumbLd([{ name: s.home, url: url(HOME[locale]) }, { name: gallery.HEAD[n].h1, url: url(gallery.PAGE[n]) }, { name: f.h1[n], url: url(FAMILY[key][n]) }]), { "@context": "https://schema.org", "@type": "CollectionPage", name: f.h1[n], description: f.desc[n], url: url(FAMILY[key][n]), inLanguage: locale }, faqPageLd(f.faq[n].map(([q, a]) => ({ q, a })))] });
    }
    await publish({ paths: { fr: front.PRICING[0], en: front.PRICING[1] }, locale, main: tarifs.pricingHtml(n, front.moreHtml(s.faqTitle, questions(tarifs.FAQ[n])).replace('<details', '<details open')), title: tarifs.HEAD[n].title, description: tarifs.HEAD[n].description,
      jsonLd: [breadcrumbLd([{ name: s.home, url: url(HOME[locale]) }, { name: tarifs.HEAD[n].h1, url: url(front.PRICING[n]) }]), faqPageLd(tarifs.FAQ[n].map(([q, a]) => ({ q, a })))] });
    await publish({ paths: { fr: front.ASSISTANT[0], en: front.ASSISTANT[1] }, locale, main: assistant.assistantHtml(n, front.moreHtml(s.faqTitle, questions(assistant.FAQ[n]))), title: assistant.HEAD[n].title, description: assistant.HEAD[n].description,
      hidden: !front.ASSISTANT_ON, jsonLd: [breadcrumbLd([{ name: s.home, url: url(HOME[locale]) }, { name: "Assistant", url: url(front.ASSISTANT[n]) }]), faqPageLd(assistant.FAQ[n].map(([q, a]) => ({ q, a })))] });
    await publish({ paths: { fr: front.SUIVI[0], en: front.SUIVI[1] }, locale, main: front.suiviHtml(n), title: locale === "fr" ? "Mes candidatures | Cutova" : "My applications | Cutova", description: locale === "fr" ? "Le suivi de vos candidatures, classées par jour." : "Your job applications, sorted by day.", jsonLd: [], hidden: true });
    // Page personnelle : hors des moteurs de recherche et du plan du site.
    await publish({ paths: ACCOUNT, locale, main: front.accountHtml(n), assets: pageAssets, title: `${s.account} | Cutova`, description: s.accountDesc, jsonLd: [], hidden: true });
    for (const [key, , , fr, en] of settings.PAGES) await publish({ paths: { fr: settings.pageUrl(key, 0), en: settings.pageUrl(key, 1) }, locale, main: front.accountHtml(n), assets: pageAssets, title: `${n ? en : fr} | Cutova`, description: s.accountDesc, jsonLd: [], hidden: true });
    for (const tool of TOOLS) {
      const text = tool[locale];
      const slug = tool.en.slug;
      const address = url(toolPath(tool, locale));
      const description = `${text.desc} ${free}`;
      const faq = toolFaq(tool, locale);
      const name = front.nm(front.tool(slug), n);
      const related = tool.related.map((id) => front.tool(toolById(id).en.slug));
      const more = [...(tool.guides ?? []).map((id) => pages.find((p) => p.id === id).locales[locale]).filter(Boolean).map((g) => ({ path: g.path, label: g.h1 })), ...Object.keys(FAMILY).filter((key) => TYPES[key].tool === slug).map((key) => ({ path: FAMILY[key][n], label: familyName(key, n) })), ...(gallery.hasTemplates(slug) ? [{ path: gallery.PAGE[n], label: gallery.HEAD[n].h1 }] : [])];
      const example = tool.example ? front.shotHtml(slug, n, tool.example[n]) : "";
      const bullets = (title, items) => items ? `<h2>${title}</h2><ul class="tips">${items[n].map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : "";
      const help = `${example}<h2>${s.steps}</h2><ol>${text.steps.map((step, i) => `<li id="step-${i + 1}">${esc(step)}</li>`).join("")}</ol>${bullets(s.uses, tool.uses)}${bullets(s.limits, tool.limits)}<h2>${s.faqTitle}</h2>${questions(faq)}<h2>${s.related}</h2><div class="tiles">${related.map((o) => `<a href="${front.url(o, n)}"><span class="im">${front.img(o[3], n)}</span>${front.nm(o, n)}</a>`).join("")}</div>${more.length ? linkListHtml(more, "links") : ""}<a class="all" href="${INDEX[locale]}">${s.all}</a>`;
      await publish({ paths: pathsOf((l) => toolPath(tool, l)), locale, skip: "#tool", bodyClass: "in-tool", image: front.imgSrc(slug, n),
        main: front.toolHtml(tool.h1[n], `${tool.lead[n]} ${/gratuit|free/i.test(tool.h1[n]) ? (n ? "No account." : "Sans compte.") : free}`, front.moreHtml(s.help, help)),
        title: `${text.title} | Cutova`, description,
        jsonLd: [app(locale, `${name} | Cutova`, address, description), howToLd({ name: text.title, description: text.desc, steps: text.steps.map((step, i) => ({ name: `${i + 1}`, text: step })), url: address, inLanguage: locale }), breadcrumbLd([{ name: s.home, url: url(HOME[locale]) }, { name: GROUPS[tool.group][locale][0], url: `${url(INDEX[locale])}#${tool.group}` }, { name, url: address }]), faqPageLd(faq.map(([q, a]) => ({ q, a })))] });
      // Archive de l'ancien éditeur : ouvre les projets et les liens de partage déjà créés.
      if (["word", "measures", "coloring", "silences"].includes(tool.mode)) continue; // outil né après l'ancien éditeur
      const old = pathsOf((l) => classicPath(tool, l));
      await publish({ paths: old, locale, hidden: true, header: siteHeader(locale, tool.group), footer: footerHtml({ brand: site.brand, legal: linksOf(locale, ["legal"]) }), assets: classicAssets, main: toolPageHtml(tool, locale), title: `${text.name} | Cutova`, description: text.desc, jsonLd: [] });
    }
  }
  // Adresse inconnue : Cloudflare Pages renvoie ce fichier avec le code 404.
  await writeFile(path.join(DIST, "404.html"), `<!doctype html>
<html lang="fr">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <script src="/theme.js"></script>
    <link rel="icon" href="/cutova-icon.ico" sizes="32x32" />
    <link rel="icon" type="image/svg+xml" href="/cutova-icon.svg" />
    ${pageAssets.css.map((href) => `<link rel="stylesheet" href="${href}" />`).join("\n    ")}
    <title>404 | Cutova</title>
    <meta name="robots" content="noindex" />
  </head>
  <body class="seo-page">
    <main class="e404 w"><h1>Page introuvable</h1><p lang="en">This page does not exist.</p><div><a class="btn btn-primary" href="/fr/">Accueil</a><a class="btn btn-secondary" href="/" lang="en" hreflang="en">Home</a></div></main>
  </body>
</html>
`);
  // Anciennes adresses (pages remplacées, langues retirées).
  await copyFile(path.join(import.meta.dirname, "redirects.txt"), path.join(DIST, "_redirects"));

  sitemap.unshift(...homeEntries);
  // Un sitemap par langue (avec alternances hreflang) + index `sitemap.xml` (cité par robots.txt).
  for (const locale of locales) {
    await writeFile(path.join(DIST, `sitemap-${locale}.xml`), sitemapXml(sitemap.filter((e) => e.locale === locale)));
  }
  await writeFile(path.join(DIST, "sitemap.xml"), sitemapIndexXml(locales.map((l) => url(`/sitemap-${l}.xml`))));
  await writeFile(path.join(DIST, "robots.txt"), robotsTxt(SITE_URL));
  await writeFile(
    path.join(DIST, "llms.txt"),
    llmsTxt({
      siteUrl: SITE_URL,
      summary: `Cutova is a free website with ${TOOLS.length} tools for photos, PDFs, documents, design and video. Files are processed in the browser, no account is required and there is no watermark. Recent creations are kept on the device.`,
      details: [
        "Background removal: free, no account, full-resolution download (up to about 50 megapixels on desktop), input PNG/JPEG/WebP/AVIF/GIF up to 50 MB, output transparent PNG, WebP or JPG.",
        "Resume builder: 46 templates, photo, comparison with a job ad on the device, PDF export with selectable text. Report writer: cover page, automatic outline, page numbers, export to PDF and Word.",
        "Design editor: 15 formats (Instagram, TikTok, Snapchat, LinkedIn, YouTube, print), about a hundred templates on one searchable page (/templates/), export to PNG, JPG and PDF. Video editor: several clips and photos, titles, music, voice recording, transitions, MP4 export.",
        "Models: BiRefNet_lite (MIT) on WebGPU, ormbg (Apache-2.0) on CPU/WebAssembly. All tools are available in English and French.",
      ],
      sections: [
        {
          title: "Tools",
          links: TOOLS.map((tool) => ({ label: tool.en.name, path: toolPath(tool, "en"), description: tool.en.desc })),
        },
        {
          title: "Outils (français)",
          links: TOOLS.map((tool) => ({ label: tool.fr.name, path: toolPath(tool, "fr"), description: tool.fr.desc })),
        },
        ...locales.flatMap((locale) =>
          [
            [["article", "howto"], "Guides"],
            [["segment"], "Use cases"],
            [["legal"], "Legal"],
            [["contact"], "Contact"],
          ].map(([types, title]) => ({
            title: `${title} (${site.locales[locale].languageName})`,
            links: pages
              .filter((p) => types.includes(p.type ?? "article") && p.locales[locale])
              .map((p) => ({ label: p.locales[locale].h1, path: p.locales[locale].path, description: p.locales[locale].description })),
          })),
        ),
      ],
    }),
  );
  console.log(`[seo] ${sitemap.length} pages, sitemap.xml, robots.txt, llms.txt écrits dans dist/ (SITE_URL=${SITE_URL}).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
