/**
 * Gabarit unique des pages statiques SEO (fonctions pures, testées : tests/unit/seo-render.test.ts).
 * Chaînes HTML échappées à la main. Utilisé par seo/build.mjs.
 */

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
export function headTags({ title, description, canonical, alternates, xDefault, ogLocale, ogType = "website", siteName, jsonLd = [], image }) {
  // Sans image propre à la page : l'aperçu aux couleurs de Cutova (scripts/share-image.mjs).
  const [width, height] = image ? [1092, 720] : [1200, 630];
  image ??= `/app/img/share-${ogLocale.startsWith("fr") ? "fr" : "en"}.jpg`;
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
    `<meta property="og:image:width" content="${width}" />`,
    `<meta property="og:image:height" content="${height}" />`,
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

/** Pied de page : le nom et les pages légales, rien d'autre. `legal` = [{ path, label }]. */
export function footerHtml({ brand, legal }) {
  return `<footer class="seo-footer"><p class="seo-footer-name">${esc(brand)}</p>${linkListHtml(legal, "seo-footer-legal")}</footer>`;
}

export const linkListHtml = (links, className) =>
  `<ul class="${className}">${links.map((l) => `<li><a href="${esc(l.path)}">${esc(l.label)}</a></li>`).join("")}</ul>`;

/** Formulaire de la page « Nous contacter », envoyé par src/front/pages.js. `website` : piège à robots. `email_off` : Cloudflare n'y remplace pas l'adresse par un code à déchiffrer. */
function contactHtml({ email, form: f }) {
  return `<!--email_off--><form class="contact" method="post" action="/api/contact" data-sent="${esc(f.sent)}" data-too-many="${esc(f.tooMany)}" data-failed="${esc(f.failed)}">
<label>${esc(f.email)}<input type="email" name="email" autocomplete="email" maxlength="254" required /></label>
<label>${esc(f.subject)}<input name="subject" maxlength="150" required /></label>
<label>${esc(f.message)}<textarea name="message" rows="7" maxlength="5000" required></textarea></label>
<input class="trap" name="website" tabindex="-1" autocomplete="off" aria-hidden="true" />
<button class="btn btn-primary">${esc(f.send)}</button>
<p class="contact-status" role="status"></p>
<p>${esc(f.or)} <a href="mailto:${esc(email)}">${esc(email)}</a></p>
</form><!--/email_off-->`;
}

/**
 * Page statique complète (article / tutoriel). `assets` = { css: [href], js: [href] } venant du
 * manifeste Vite (même CSS que l'application : jetons, polices, boutons).
 */
export function renderArticlePage({ lang, head, chrome, homePath, toolPath = homePath, page, breadcrumb, header, footer, assets }) {
  const crumbs = breadcrumb
    .map((c, i) => (i < breadcrumb.length - 1 ? `<li><a href="${esc(c.path)}">${esc(c.name)}</a></li>` : `<li aria-current="page">${esc(c.name)}</li>`))
    .join("");
  const parts = [
    `<nav class="seo-breadcrumb" aria-label="${esc(chrome.breadcrumbLabel)}"><ol>${crumbs}</ol></nav>`,
    `<h1>${esc(page.h1)}</h1>`,
    page.answer ? `<p class="seo-answer"><strong>${esc(page.answer.label)}</strong> ${esc(page.answer.text)}</p>` : "",
    ...page.intro.map((p) => `<p class="seo-lead">${esc(p)}</p>`),
    page.email ? contactHtml(page) : "",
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
    <link rel="icon" href="/cutova-icon.ico" sizes="32x32" />
    <link rel="icon" type="image/svg+xml" href="/cutova-icon.svg" />
    <link rel="apple-touch-icon" href="/cutova-icon-180.png" />
    <link rel="manifest" href="/app.webmanifest" />
    ${assets.css.map((href) => `<link rel="stylesheet" href="${esc(href)}" />`).join("\n    ")}
    ${(assets.js ?? []).map((src) => `<script type="module" src="${esc(src)}"></script>`).join("\n    ")}
    ${head}
  </head>
  <body class="seo-page">
    <a class="skip-link" href="#main">${esc(chrome.skipToContent)}</a>
    ${header}
    <main id="main" class="seo-main">
${parts.join("\n")}
    </main>
    ${footer}
  </body>
</html>
`;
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
