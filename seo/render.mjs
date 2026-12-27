/**
 * Gabarit unique des pages statiques SEO (fonctions pures, testées : tests/unit/seo-render.test.ts).
 * Chaînes HTML échappées à la main ; menus : src/ui/menu/dropdown.ts (fonction pure). Utilisé par seo/build.mjs.
 */
import { dropdownHtml, GLOBE_ICON, MENU_ICON } from "../src/ui/menu/dropdown.ts";
import { headerHtml as siteHeaderHtml, themeButton } from "../src/ui/site/views.ts";

const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

/** Échappe du texte pour un contenu HTML ou une valeur d'attribut. */
export function esc(value) {
  return String(value).replace(/[&<>"']/g, (c) => ESCAPES[c]);
}

/** JSON-LD sûr dans un <script> : `<` échappé pour empêcher toute fermeture prématurée. */
export function jsonLdScript(data) {
  return `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`;
}

export function absoluteUrl(siteUrl, path) {
  return new URL(path, siteUrl.endsWith("/") ? siteUrl : `${siteUrl}/`).href;
}

// --- Données structurées (schema.org) -------------------------------------------------------

export function faqPageLd(faq) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map(({ q, a }) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
  };
}

export function breadcrumbLd(items) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({ "@type": "ListItem", position: i + 1, name: item.name, item: item.url })),
  };
}

export function howToLd({ name, description, totalTime, steps, url, inLanguage }) {
  return {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name,
    description,
    inLanguage,
    totalTime,
    tool: [{ "@type": "HowToTool", name: "Cutova" }],
    step: steps.map((s, i) => ({ "@type": "HowToStep", position: i + 1, name: s.name, text: s.text, url: `${url}#step-${i + 1}` })),
  };
}

export function webApplicationLd({ name, url, description, inLanguage }) {
  return {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name,
    url,
    description,
    inLanguage,
    applicationCategory: "MultimediaApplication",
    operatingSystem: "Any (web browser)",
    browserRequirements: "Requires a modern browser with WebAssembly (WebGPU used when available).",
    isAccessibleForFree: true,
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  };
}

export function webSiteLd({ name, url, inLanguage }) {
  return { "@context": "https://schema.org", "@type": "WebSite", name, url, inLanguage };
}

// --- <head> ----------------------------------------------------------------------------------

/**
 * Balises SEO du <head> : title, description, canonical, hreflang (+ x-default), Open Graph,
 * Twitter, JSON-LD. `alternates` = [{ hreflang, href }] incluant la page elle-même.
 */
export function headTags({ title, description, canonical, alternates, xDefault, ogLocale, ogType = "website", siteName, jsonLd = [], image = "/previews/en/home.webp" }) {
  const ogImage = new URL(image, canonical).href;
  return [
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(description)}" />`,
    `<link rel="canonical" href="${esc(canonical)}" />`,
    ...alternates.map((a) => `<link rel="alternate" hreflang="${esc(a.hreflang)}" href="${esc(a.href)}" />`),
    `<link rel="alternate" hreflang="x-default" href="${esc(xDefault)}" />`,
    `<meta property="og:type" content="${esc(ogType)}" />`,
    `<meta property="og:site_name" content="${esc(siteName)}" />`,
    `<meta property="og:title" content="${esc(title)}" />`,
    `<meta property="og:description" content="${esc(description)}" />`,
    `<meta property="og:url" content="${esc(canonical)}" />`,
    `<meta property="og:locale" content="${esc(ogLocale)}" />`,
    `<meta property="og:image" content="${esc(ogImage)}" />`,
    `<meta property="og:image:width" content="600" />`,
    `<meta property="og:image:height" content="400" />`,
    `<meta property="og:image:alt" content="${esc(title)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${esc(title)}" />`,
    `<meta name="twitter:description" content="${esc(description)}" />`,
    `<meta name="twitter:image" content="${esc(ogImage)}" />`,
    `<meta name="robots" content="index, follow, max-image-preview:large" />`,
    ...jsonLd.map(jsonLdScript),
  ].join("\n    ");
}

// --- Corps ---------------------------------------------------------------------------------

export function faqHtml(title, faq) {
  const items = faq.map(({ q, a }) => `<details class="seo-faq-item"><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join("\n");
  return `<section class="seo-section seo-faq" aria-labelledby="faq-title"><h2 id="faq-title">${esc(title)}</h2>\n${items}\n</section>`;
}

function sectionHtml({ h2, paragraphs = [], list = [], source = null }) {
  const ps = paragraphs.map((p) => `<p>${esc(p)}</p>`).join("\n");
  const ul = list.length ? `<ul>${list.map((li) => `<li>${esc(li)}</li>`).join("")}</ul>` : "";
  // Source citée (lien sortant, sans transmettre de référent ni d'accès à notre page).
  const src = source
    ? `<p class="seo-source">${esc(source.prefix)} <a href="${esc(source.url)}" rel="noopener noreferrer external">${esc(source.label)}</a></p>`
    : "";
  return `<section class="seo-section"><h2>${esc(h2)}</h2>\n${ps}${ul}${src}</section>`;
}

function tableHtml({ caption, head, rows }) {
  const th = head.map((h, i) => (i === 0 ? `<td></td>` : `<th scope="col">${esc(h)}</th>`)).join("");
  const body = rows.map(([label, ...cells]) => `<tr><th scope="row">${esc(label)}</th>${cells.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("\n");
  return `<div class="seo-table-wrap"><table class="seo-table"><caption>${esc(caption)}</caption><thead><tr>${th}</tr></thead><tbody>\n${body}\n</tbody></table></div>`;
}

function stepsHtml(title, steps) {
  const items = steps.map((s, i) => `<li id="step-${i + 1}"><h3>${esc(s.name)}</h3><p>${esc(s.text)}</p></li>`).join("\n");
  return `<section class="seo-section" aria-labelledby="steps-title"><h2 id="steps-title">${esc(title)}</h2><ol class="seo-steps">\n${items}\n</ol></section>`;
}

/** Appel à l'action ; une page peut viser l'outil avec un réglage présélectionné (`cta.query`, ex. `?bg=white`). */
function ctaHtml(chrome, toolPath, cta = null) {
  const href = cta?.query ? `${toolPath}${cta.query}` : toolPath;
  return `<p class="seo-cta"><a class="btn btn-primary" href="${esc(href)}">${esc(cta?.label ?? chrome.cta)}</a><span>${esc(chrome.ctaNote)}</span></p>`;
}

/** Logo, identique à l'en-tête de l'application. */
const BRAND_ICON = `<svg width="28" height="28" viewBox="0 0 26 26" aria-hidden="true" focusable="false"><path d="M0 6a6 6 0 0 1 6-6h20L0 26Z" fill="currentColor"/><path d="M26 4v16a6 6 0 0 1-6 6H4Z" fill="#2546eb"/></svg>`;

/**
 * Liens vers la même page dans les autres langues. `languages` = [{ href, hreflang, label, code,
 * current }] calculées par seo/build.mjs (toutes les langues publiées de la page, page courante incluse).
 */
function languageLinks(languages) {
  return languages
    .map((l) =>
      l.current
        ? `<li><a href="${esc(l.href)}" hreflang="${esc(l.hreflang)}" lang="${esc(l.hreflang)}" aria-current="page">${esc(l.label)}</a></li>`
        : `<li><a href="${esc(l.href)}" hreflang="${esc(l.hreflang)}" lang="${esc(l.hreflang)}">${esc(l.label)}</a></li>`,
    )
    .join("");
}

/** Menus de l'en-tête (Outils + langue) : même composant que l'application (src/ui/menu/dropdown.ts). */
export function headerMenusHtml({ chrome, languages = [], tools = [], labels }) {
  const current = languages.find((l) => l.current);
  const toolsMenu = tools.length
    ? dropdownHtml({
        id: "dd-tools",
        variant: "dd-nav",
        buttonText: labels.toolsMenu,
        buttonLabel: labels.toolsMenu,
        mobileIcon: MENU_ICON,
        groups: tools,
      })
    : "";
  const languageMenu =
    languages.length > 1
      ? dropdownHtml({
          id: "dd-lang",
          variant: "dd-lang",
          buttonText: current?.code ?? "",
          buttonLabel: `${chrome.footerLanguageTitle}: ${current?.label ?? ""}`,
          icon: GLOBE_ICON,
          groups: [{ links: languages.map((l) => ({ href: l.href, label: l.label, lang: l.hreflang, hreflang: l.hreflang, current: l.current })) }],
        })
      : "";
  return toolsMenu + languageMenu;
}

export function headerHtml({ lang, brand, chrome, homePath, languages = [], tools = [], labels = { toolsMenu: "" } }) {
  if (lang === "fr" || lang === "en") return siteHeaderHtml(lang, languages);
  return `<header class="site-header">
  <a class="site-logo" href="${esc(homePath)}">${BRAND_ICON}<span>${esc(brand.toLowerCase())}</span></a>
  ${themeButton({ es: "Modo oscuro", "pt-br": "Modo escuro", id: "Mode gelap" }[lang] ?? "Dark mode")}
  <nav aria-label="${esc(chrome.nav)}" class="seo-nav">
    ${headerMenusHtml({ chrome, languages, tools, labels })}
  </nav>
</header>`;
}

/**
 * Pied de page en colonnes (outils, guides, usages, aide, légal) + choix de langue.
 * `columns` = [{ title, links: [{ path, label }] }] calculées par seo/build.mjs pour chaque langue.
 */
export function footerHtml({ chrome, brand, columns, languages = [] }) {
  // Les mentions légales restent toujours visibles ; le plan du site s'ouvre d'un clic.
  const legal = columns.find((c) => c.title === chrome.footerLegal)?.links ?? [];
  const cols = columns
    .filter((c) => c.links.length && c.title !== chrome.footerLegal)
    .map(
      (c) =>
        `<div class="seo-footer-col"><h2 class="seo-footer-title">${esc(c.title)}</h2><ul class="seo-footer-links">${c.links
          .map((l) => `<li><a href="${esc(l.path)}">${esc(l.label)}</a></li>`)
          .join("")}</ul></div>`,
    )
    .join("\n  ");
  const lang =
    languages.length > 1
      ? `<div class="seo-footer-lang"><p class="seo-footer-title">${esc(chrome.footerLanguageTitle)}</p><ul class="seo-footer-lang-list">${languageLinks(languages)}</ul></div>`
      : "";
  return `<footer class="seo-footer">
  <div class="seo-footer-brand"><p class="seo-footer-name">${esc(brand)}</p><ul class="seo-footer-legal">${legal.map((l) => `<li><a href="${esc(l.path)}">${esc(l.label)}</a></li>`).join("")}</ul></div>
  <details class="seo-footer-more"><summary>${esc(chrome.footerNav)}</summary><nav class="seo-footer-cols" aria-label="${esc(chrome.footerNav)}">
  ${cols}
  ${lang}</nav></details>
</footer>`;
}

/**
 * Page statique complète (article / tutoriel). `assets` = { css: [href], js: [href] } venant du
 * manifeste Vite (même CSS que l'application : jetons, polices, boutons).
 */
export function renderArticlePage({ lang, head, brand, chrome, homePath, toolPath = homePath, page, breadcrumb, columns, languages, tools, labels, assets }) {
  const crumbs = breadcrumb
    .map((c, i) => (i < breadcrumb.length - 1 ? `<li><a href="${esc(c.path)}">${esc(c.name)}</a></li>` : `<li aria-current="page">${esc(c.name)}</li>`))
    .join("");
  const parts = [
    `<nav class="seo-breadcrumb" aria-label="${esc(chrome.breadcrumbLabel)}"><ol>${crumbs}</ol></nav>`,
    `<h1>${esc(page.h1)}</h1>`,
    page.answer ? `<p class="seo-answer"><strong>${esc(page.answer.label)}</strong> ${esc(page.answer.text)}</p>` : "",
    ...page.intro.map((p) => `<p class="seo-lead">${esc(p)}</p>`),
    page.noCta ? "" : ctaHtml(chrome, toolPath, page.cta),
    page.table ? tableHtml(page.table) : "",
    page.steps ? stepsHtml(chrome.stepsTitle, page.steps) : "",
    ...(page.sections ?? []).map(sectionHtml),
    page.faq?.length ? faqHtml(chrome.faqTitle, page.faq) : "",
    page.noCta ? "" : ctaHtml(chrome, toolPath, page.cta),
    page.trademark ? `<p class="seo-note">${esc(chrome.trademarkNote)}</p>` : "",
  ].filter(Boolean);
  return `<!doctype html>
<html lang="${esc(lang)}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <script src="/theme.js"></script>
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    ${assets.css.map((href) => `<link rel="stylesheet" href="${esc(href)}" />`).join("\n    ")}
    ${(assets.js ?? []).map((src) => `<script type="module" src="${esc(src)}"></script>`).join("\n    ")}
    ${head}
  </head>
  <body class="seo-page">
    <a class="skip-link" href="#main">${esc(chrome.skipToContent)}</a>
    ${headerHtml({ lang, brand, chrome, homePath, languages, tools, labels })}
    <main id="main" class="seo-main">
${parts.join("\n")}
    </main>
    ${footerHtml({ chrome, brand, columns, languages })}
  </body>
</html>
`;
}

/**
 * Galerie à onglets (Personnes, Produits…) : original → transparent → nouveau fond → variante.
 * HTML complet et accessible sans JavaScript (premier onglet visible) ; src/ui/home/gallery.ts ajoute
 * le changement d'onglet (clic, flèches). Images en chargement différé, dimensions fixées (pas de CLS).
 * `items` = [{ id, sizes: { original: {width,height}, ... } }].
 */
export function galleryHtml(gallery, items) {
  const stages = ["original", "cutout", "background", "variant"];
  const tabs = items
    .map(
      (it, i) =>
        `<button type="button" role="tab" class="gallery-tab" id="gallery-tab-${esc(it.id)}" aria-controls="gallery-panel-${esc(it.id)}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}">${esc(gallery.tabs[it.id])}</button>`,
    )
    .join("");
  const panels = items
    .map((it, i) => {
      const figures = stages
        .map((stage) => {
          const size = it.sizes[stage];
          const alt = gallery.alt.replace("{tab}", gallery.tabs[it.id]).replace("{stage}", gallery.stages[stage]);
          return `<figure class="gallery-step${stage === "cutout" ? " checkerboard" : ""}"><img src="/showcase/${esc(it.id)}-${stage}.webp" alt="${esc(alt)}" width="${size.width}" height="${size.height}" loading="lazy" decoding="async" /><figcaption>${esc(gallery.stages[stage])}</figcaption></figure>`;
        })
        .join("");
      return `<div role="tabpanel" class="gallery-panel" id="gallery-panel-${esc(it.id)}" aria-labelledby="gallery-tab-${esc(it.id)}" tabindex="0"${i === 0 ? "" : " hidden"}>${figures}</div>`;
    })
    .join("\n");
  return `<section class="seo-section gallery" aria-labelledby="gallery-title"><h2 id="gallery-title">${esc(gallery.title)}</h2><p class="seo-lead">${esc(gallery.intro)}</p>
<div role="tablist" class="gallery-tabs" aria-label="${esc(gallery.title)}">${tabs}</div>
${panels}
</section>`;
}

/** Sections statiques de l'accueil, sous l'application (lisibles sans JavaScript). */
export function homeSectionsHtml({ chrome, home, uses, galleryItems }) {
  const cards = (id, title, items) =>
    `<section class="seo-section" id="${id}" aria-labelledby="${id}-title"><h2 id="${id}-title">${esc(title)}</h2><div class="seo-cards">${items
      .map((it) => `<div class="seo-card"><h3>${esc(it.title)}</h3><p>${esc(it.text)}</p></div>`)
      .join("")}</div></section>`;
  const steps = `<section class="seo-section" id="how" aria-labelledby="how-title"><h2 id="how-title">${esc(home.howTitle)}</h2><ol class="seo-steps">${home.how
    .map((it, i) => `<li id="how-step-${i + 1}"><h3>${esc(it.title)}</h3><p>${esc(it.text)}</p></li>`)
    .join("")}</ol></section>`;
  const usesHtml = `<section class="seo-section" id="uses" aria-labelledby="uses-title"><h2 id="uses-title">${esc(home.usesTitle)}</h2><ul class="seo-cards seo-uses">${uses
    .map((u) => `<li class="seo-card"><h3><a href="${esc(u.path)}">${esc(u.title)}</a></h3><p>${esc(u.text)}</p></li>`)
    .join("")}</ul></section>`;
  // Chaque sous-section est une région nommée : l'enveloppe n'est qu'un conteneur de mise en page.
  return `<div class="seo-home">
${steps}
${galleryItems.length ? galleryHtml(home.gallery, galleryItems) : ""}
${cards("why", home.whyTitle, home.why)}
${usesHtml}
${faqHtml(chrome.faqTitle, home.faq)}
</div>`;
}

// --- Fichiers racine -------------------------------------------------------------------------

/** Index des sitemaps (un sitemap par langue). */
export function sitemapIndexXml(locations) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${locations.map((loc) => `  <sitemap><loc>${esc(loc)}</loc></sitemap>`).join("\n")}
</sitemapindex>
`;
}

/** sitemap.xml avec alternances hreflang (une entrée <url> par page et par langue). */
export function sitemapXml(entries) {
  const urls = entries
    .map(
      (e) => `  <url>
    <loc>${esc(e.loc)}</loc>
${e.alternates.map((a) => `    <xhtml:link rel="alternate" hreflang="${esc(a.hreflang)}" href="${esc(a.href)}" />`).join("\n")}
    <xhtml:link rel="alternate" hreflang="x-default" href="${esc(e.xDefault)}" />
  </url>`,
    )
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls}
</urlset>
`;
}

/** Robots d'IA explicitement autorisés (décision : visibilité dans les réponses des assistants). */
export const AI_CRAWLERS = [
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "Claude-User",
  "Claude-SearchBot",
  "anthropic-ai",
  "PerplexityBot",
  "Perplexity-User",
  "Google-Extended",
  "Applebot-Extended",
  "CCBot",
  "Meta-ExternalAgent",
  "Amazonbot",
  "DuckAssistBot",
  "MistralAI-User",
];

const PRIVATE = "Disallow: /stats/\nDisallow: /api/\nDisallow: /models/\n";

export function robotsTxt(siteUrl) {
  const ai = AI_CRAWLERS.map((bot) => `User-agent: ${bot}\nAllow: /\n${PRIVATE}`).join("\n");
  return `# Cutova — tout est public, sauf le tableau de bord privé et l'API. Les poids des modèles ne sont pas des pages.
User-agent: *
Allow: /
${PRIVATE}
${ai}
Sitemap: ${absoluteUrl(siteUrl, "/sitemap.xml")}
`;
}

/** llms.txt (https://llmstxt.org) : résumé du site + liens vers les pages utiles. */
export function llmsTxt({ siteUrl, summary, details, sections }) {
  const body = sections
    .map((s) => `## ${s.title}\n\n${s.links.map((l) => `- [${l.label}](${absoluteUrl(siteUrl, l.path)}): ${l.description}`).join("\n")}`)
    .join("\n\n");
  return `# Cutova\n\n> ${summary}\n\n${details.join("\n\n")}\n\n${body}\n`;
}
