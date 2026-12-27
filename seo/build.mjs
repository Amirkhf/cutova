#!/usr/bin/env node
/**
 * Générateur statique SEO — tourne APRÈS `vite build` (voir package.json > build).
 *
 * - Pages article/tutoriel : content/<id>.json × locales → dist/<chemin>/index.html (gabarit unique
 *   seo/render.mjs, CSS = entrée Vite `src/seo/seo-page.ts`, lue dans dist/.vite/manifest.json).
 * - Accueil : dist/index.html (application) enrichi pour chaque locale (title, description, canonical,
 *   hreflang, Open Graph, JSON-LD, titre de repli dans #app, sections statiques sous l'application) →
 *   dist/index.html (en) et dist/fr/index.html (fr).
 * - dist/sitemap.xml (avec hreflang), dist/robots.txt (robots d'IA autorisés), dist/llms.txt.
 *
 * URL absolue du site : SITE_URL (seo/site-url.mjs) — obligatoire et vérifiée en production (CF_PAGES=1
 * ou CUTOVA_PRODUCTION=1) ; sinon http://localhost:4173 (preview local), annoncé clairement.
 */
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { en } from "../src/i18n/locales/en.ts";
import { fr } from "../src/i18n/locales/fr.ts";
import { es } from "../src/i18n/locales/es.ts";
import { ptBr } from "../src/i18n/locales/pt-br.ts";
import { id } from "../src/i18n/locales/id.ts";
import { resolveSiteUrl } from "./site-url.mjs";
import { toolsGroups } from "./nav.mjs";
import { ACCOUNT, GROUPS, HOME, INDEX, TOOLS, toolById, toolPath } from "../src/catalog.ts";
import { accountHtml, headerHtml as siteHeader, helpHtml, homeHtml, indexHtml, siteText, toolFaq, toolPageHtml } from "../src/ui/site/views.ts";
import {
  absoluteUrl,
  breadcrumbLd,
  faqPageLd,
  headTags,
  footerHtml,
  galleryHtml,
  headerHtml,
  homeSectionsHtml,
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
const DICTS = { en, fr, "pt-br": ptBr, es, id };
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

const readJson = async (file) => JSON.parse(await readFile(file, "utf8"));

async function writePage(urlPath, html) {
  const file = path.join(DIST, urlPath, "index.html");
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, html);
}

function seoAssets(manifest) {
  const entry = manifest["src/seo/seo-page.ts"];
  if (!entry) throw new Error("[seo] entrée src/seo/seo-page.ts absente du manifeste Vite (vite.config.ts > build.rollupOptions.input).");
  // Le CSS peut se trouver dans des chunks partagés (ex. seo.css est aussi importé par l'application, Vite
  // le range alors dans un chunk commun) : on suit les imports récursivement, sans doublon. Ordre : le CSS
  // de l'entrée d'abord (base.css : reset, jetons, boutons), puis celui des chunks importés (seo.css), pour
  // que les règles des pages (ex. bouton d'en-tête masqué sur mobile) passent après `.btn`.
  const css = [];
  const seen = new Set();
  const collect = (key) => {
    if (seen.has(key)) return;
    seen.add(key);
    const chunk = manifest[key];
    if (!chunk) return;
    for (const file of chunk.css ?? []) if (!css.includes(`/${file}`)) css.push(`/${file}`);
    for (const imported of chunk.imports ?? []) collect(imported);
  };
  collect("src/seo/seo-page.ts");
  return { css, js: entry.file?.endsWith(".js") ? [`/${entry.file}`] : [] };
}

async function main() {
  const site = await readJson(path.join(CONTENT, "site.json"));
  const home = await readJson(path.join(CONTENT, "home.json"));
  const pages = [];
  for (const file of (await readdir(CONTENT)).filter((f) => f.endsWith(".json") && f !== "site.json" && f !== "home.json").sort()) {
    pages.push(await readJson(path.join(CONTENT, file)));
  }
  const manifest = await readJson(path.join(DIST, ".vite/manifest.json"));
  const assets = seoAssets(manifest);
  const locales = Object.keys(site.locales);
  const url = (p) => absoluteUrl(SITE_URL, p);
  const alternatesOf = (doc) => locales.filter((l) => doc.locales[l]).map((l) => ({ hreflang: site.locales[l].hreflang, href: url(doc.locales[l].path) }));
  /** Toutes les versions linguistiques publiées d'une page (sélecteur de langue). */
  const languagesOf = (doc, locale) =>
    locales
      .filter((l) => doc.locales[l])
      .map((l) => ({ href: doc.locales[l].path, hreflang: site.locales[l].hreflang, label: site.locales[l].languageName, code: l === "pt-br" ? "PT" : l.toUpperCase(), current: l === locale }));
  const linksOf = (locale, types, tool = false) =>
    pages
      .filter((p) => types.includes(p.type ?? "article") && Boolean(p.tool) === tool && p.locales[locale])
      .map((p) => ({ path: p.locales[locale].path, label: p.locales[locale].h1 }));
  /** Colonnes du pied de page (mêmes sur toutes les pages d'une langue). */
  const columnsFor = (locale) => {
    const chrome = site.locales[locale];
    if (locale === "fr" || locale === "en") {
      return [
        ...Object.entries(GROUPS).map(([id, names]) => ({ title: names[locale][0], links: TOOLS.filter((tool) => tool.group === id).map((tool) => ({ path: toolPath(tool, locale), label: tool[locale].name })) })),
        { title: chrome.footerGuides, links: [...linksOf(locale, ["howto"]), ...linksOf(locale, ["article"]), ...linksOf(locale, ["howto"], true)] },
        { title: chrome.footerUses, links: pages.filter((p) => p.type === "segment" && p.locales[locale]).map((p) => ({ path: p.locales[locale].path, label: p.locales[locale].card.title })) },
        { title: chrome.footerLegal, links: linksOf(locale, ["legal"]) },
      ];
    }
    return [
      { title: chrome.footerTools, links: [{ path: chrome.home, label: chrome.footerToolRemove }, ...linksOf(locale, ["howto"], true), ...linksOf(locale, ["article"])] },
      { title: chrome.footerGuides, links: linksOf(locale, ["howto"]) },
      { title: chrome.footerUses, links: pages.filter((p) => p.type === "segment" && p.locales[locale]).map((p) => ({ path: p.locales[locale].path, label: p.locales[locale].card.title })) },
      { title: chrome.footerHelp, links: [{ path: `${chrome.home}#how`, label: chrome.footerHow }, { path: `${chrome.home}#faq-title`, label: chrome.footerFaq }] },
      { title: chrome.footerLegal, links: linksOf(locale, ["legal"]) },
    ];
  };
  // Galerie : dimensions réelles des images (attributs width/height → pas de décalage de mise en page).
  const GALLERY_IDS = ["people", "products", "animals", "cars", "graphics"];
  const galleryItems = [];
  for (const id of GALLERY_IDS) {
    const sizes = {};
    try {
      for (const stage of ["original", "cutout", "background", "variant"]) {
        const meta = await sharp(path.join(ROOT, "public/showcase", `${id}-${stage}.webp`)).metadata();
        sizes[stage] = { width: meta.width, height: meta.height };
      }
      galleryItems.push({ id, sizes });
    } catch {
      console.warn(`[seo] images de galerie manquantes pour ${id} (node scripts/build-showcase.mjs)`);
    }
  }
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
        brand: site.brand,
        chrome,
        homePath: chrome.home,
        toolPath: locale === "fr" || locale === "en" ? toolPath(toolById("remove-bg"), locale) : chrome.home,
        page: { ...page, trademark: doc.id === "remove-bg-alternative", noCta: doc.type === "legal" },
        breadcrumb,
        columns: columnsFor(locale),
        languages: languagesOf(doc, locale),
        tools: toolsGroups({ site, pages }, locale),
        labels: { toolsMenu: DICTS[locale].header.toolsMenu },
        assets,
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
  const writeApp = async ({ locale, path: urlPath, head, header, main, languages, preload }) => {
    const chunk = preload && manifest[preload];
    const hints = chunk ? [`<link rel="modulepreload" href="/${chunk.file}" />`, ...(chunk.css ?? []).map((href) => `<link rel="stylesheet" href="/${href}" />`)].join("\n    ") : "";
    const html = appHtml
      .replace(/<html lang="[^"]*">/, `<html lang="${locale}">`)
      .replace(/<title>[^<]*<\/title>/, () => `${head}\n    ${hints}`)
      .replace('<div id="site"></div>', () => `<a class="skip-link" href="#main">${site.locales[locale].skipToContent}</a>\n${header}\n${main}\n${footerHtml({ chrome: site.locales[locale], brand: site.brand, columns: columnsFor(locale), languages })}`);
    if (html.includes('id="site"') || !html.includes('rel="canonical"')) throw new Error("[seo] dist/index.html n'a pas la structure attendue (#site / title).");
    await writePage(urlPath, html);
  };
  /** Adresses d'une page fr/en (et, pour le détourage, des accueils pt-br, es et id). */
  const pathsOf = (pick, others = false) => ({ en: pick("en"), fr: pick("fr"), ...(others ? Object.fromEntries(["pt-br", "es", "id"].map((l) => [l, site.locales[l].home])) : {}) });
  const publish = async ({ paths, locale, title, description, jsonLd, main, group, preload, image, first, hidden }) => {
    const canonical = url(paths[locale]);
    const alternates = Object.entries(paths).map(([l, p]) => ({ hreflang: site.locales[l].hreflang, href: url(p) }));
    const xDefault = url(paths.en);
    const languages = Object.entries(paths).map(([l, p]) => ({ href: p, hreflang: site.locales[l].hreflang, lang: site.locales[l].hreflang, label: site.locales[l].languageName, code: l === "pt-br" ? "PT" : l.toUpperCase(), current: l === locale }));
    const chrome = site.locales[locale];
    const header = locale === "fr" || locale === "en" ? siteHeader(locale, languages, group) : headerHtml({ lang: locale, brand: site.brand, chrome, homePath: chrome.home, languages, tools: toolsGroups({ site, pages }, locale), labels: { toolsMenu: DICTS[locale].header.toolsMenu } });
    const head = headTags({ title, description, canonical, alternates, xDefault, ogLocale: chrome.ogLocale, siteName: site.brand, jsonLd, image });
    await writeApp({ locale, path: paths[locale], head: hidden ? `${head}\n    <meta name="robots" content="noindex,nofollow" />` : head, header, main, languages, preload });
    if (!hidden) (first ? homeEntries : sitemap).push({ locale, loc: canonical, alternates, xDefault });
  };
  const PRELOAD = { "remove-bg": "src/ui/home/remove-bg.ts", image: "src/ui/tools/tools.ts", convert: "src/ui/tools/convert/convert.ts", pdf: "src/ui/tools/pdf-editor/pdf-editor.ts", "pdf-lock": "src/ui/tools/pdf-lock/pdf-lock.ts", cv: "src/ui/tools/cv-builder/cv-builder.ts", letter: "src/ui/tools/letter/letter.ts", invoice: "src/ui/tools/invoice/invoice.ts", design: "src/ui/tools/design-maker/design-maker.ts", document: "src/ui/tools/document/document.ts", qr: "src/ui/tools/qr/qr.ts", chart: "src/ui/tools/chart-editor/chart-editor.ts", video: "src/ui/tools/video-trimmer/video-trimmer.ts", montage: "src/ui/tools/montage/montage.ts" };
  for (const key of Object.values(PRELOAD)) if (!manifest[key]) throw new Error(`[seo] ${key} absent du manifeste Vite`);
  const app = (locale, name, address, description) => webApplicationLd({ name, url: address, description, inLanguage: locale });

  for (const locale of ["en", "fr"]) {
    const s = siteText(locale);
    const free = locale === "fr" ? "Gratuit et sans compte." : "Free, no account.";
    await publish({ paths: HOME, locale, first: true, main: homeHtml(locale),
      title: locale === "fr" ? "Cutova : outils photo, PDF, vidéo et design gratuits" : "Cutova: Free Photo, PDF, Video and Design Tools",
      description: locale === "fr" ? `Créer un CV, une affiche ou un montage vidéo, supprimer un fond, signer un PDF : ${TOOLS.length} outils gratuits, sans compte.` : `Make a resume, a poster or a video, remove a background, sign a PDF: ${TOOLS.length} free tools, no account.`,
      jsonLd: [webSiteLd({ name: site.brand, url: url(HOME[locale]), inLanguage: locale }), app(locale, site.brand, url(HOME[locale]), s.sub), faqPageLd(s.faq.map(([q, a]) => ({ q, a })))] });
    await publish({ paths: INDEX, locale, main: indexHtml(locale),
      title: locale === "fr" ? "Tous les outils gratuits : photo, PDF, design, vidéo | Cutova" : "All Free Tools: Photo, PDF, Design, Video | Cutova",
      description: `${s.indexDesc} ${free}`,
      jsonLd: [breadcrumbLd([{ name: s.home, url: url(HOME[locale]) }, { name: s.indexTitle, url: url(INDEX[locale]) }]), { "@context": "https://schema.org", "@type": "ItemList", itemListElement: TOOLS.map((tool, i) => ({ "@type": "ListItem", position: i + 1, name: tool[locale].name, url: url(toolPath(tool, locale)) })) }] });
    // Page personnelle : hors des moteurs de recherche et du plan du site.
    await publish({ paths: ACCOUNT, locale, main: accountHtml(locale), title: `${s.account} | Cutova`, description: s.accountDesc, jsonLd: [], hidden: true });
    for (const tool of TOOLS) {
      const text = tool[locale];
      const address = url(toolPath(tool, locale));
      const description = `${text.desc} ${free}`;
      await publish({ paths: pathsOf((l) => toolPath(tool, l), tool.id === "remove-bg"), locale, group: tool.group, preload: PRELOAD[tool.app], image: `/previews/${locale}/${tool.id}.webp`,
        main: toolPageHtml(tool, locale, tool.id === "remove-bg" && galleryItems.length ? galleryHtml(home.locales[locale].gallery, galleryItems) : ""),
        title: `${text.title} | Cutova`, description,
        jsonLd: [app(locale, `${text.name} | Cutova`, address, description), howToLd({ name: text.title, description: text.desc, steps: text.steps.map((step, i) => ({ name: `${i + 1}`, text: step })), url: address, inLanguage: locale }), breadcrumbLd([{ name: s.home, url: url(HOME[locale]) }, { name: GROUPS[tool.group][locale][0], url: `${url(INDEX[locale])}#${tool.group}` }, { name: text.name, url: address }]), faqPageLd(toolFaq(tool, locale).map(([q, a]) => ({ q, a })))] });
    }
  }
  // pt-br, es et id : l'accueil est l'outil de détourage, avec ses textes traduits.
  for (const locale of ["pt-br", "es", "id"]) {
    const content = home.locales[locale];
    const dict = DICTS[locale];
    const uses = pages.filter((p) => p.type === "segment" && p.locales[locale]).map((p) => ({ path: p.locales[locale].path, ...p.locales[locale].card }));
    await publish({ paths: pathsOf((l) => toolPath(toolById("remove-bg"), l), true), locale, first: true, title: content.title, description: content.description, preload: PRELOAD["remove-bg"],
      main: `<main id="main" class="tool g-image"><div class="tool-head"><h1>${dict.hero.title}</h1><p>${dict.hero.subtitle}</p></div>\n<div id="app" class="tool-app"></div>\n<div class="tool-more">${helpHtml(site.locales[locale].footerHelp, homeSectionsHtml({ chrome: site.locales[locale], home: content, uses, galleryItems }))}</div></main>`,
      jsonLd: [webSiteLd({ name: site.brand, url: url(content.path), inLanguage: locale }), app(locale, site.brand, url(content.path), content.description), faqPageLd(content.faq)] });
  }
  // Anciennes adresses remplacées par une page d'outil.
  await writeFile(path.join(DIST, "_redirects"), "/upscale-image/ /tools/upscale-image/ 301\n/fr/agrandir-image/ /fr/outils/agrandir-image/ 301\n");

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
      summary: `Cutova is a free website with ${TOOLS.length} tools for photos, PDFs, documents, design and video. Files are processed in the browser, no account is required and there is no watermark. Projects are stored online only when the user chooses to save or share them.`,
      details: [
        "Background removal: free, no account, full-resolution download (up to about 50 megapixels on desktop), input PNG/JPEG/WebP/AVIF/GIF up to 50 MB, output transparent PNG, WebP or JPG.",
        "Resume builder: 50 templates, import from PDF or Word, photo, comparison with a job ad, PDF export with selectable text. Document editor: real A4 pages, automatic outline, export to PDF and Word, sharing by link with view, comment or edit rights.",
        "Design editor: 27 formats (Instagram, TikTok, Snapchat, LinkedIn, YouTube, print), about 90 templates, export to PNG, JPG, PDF, PowerPoint, GIF and MP4. Video editor: several clips, titles, captions, music, voice recording, transitions, MP4 export.",
        "Cutova Plus (optional subscription): edit projects shared by other people, tailor a resume to a job ad with AI. Everything else is free.",
        "Models: BiRefNet_lite (MIT) on WebGPU, ormbg (Apache-2.0) on CPU/WebAssembly. All tools are available in English and French; background removal also in Brazilian Portuguese, Spanish and Indonesian.",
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
