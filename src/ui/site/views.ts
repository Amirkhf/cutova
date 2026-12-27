/** Balisage du site (en-tête, accueil, liste, page d'outil) : fonctions pures, utilisées par seo/build.mjs et par l'application en dev. */
import { GROUPS, HOME, INDEX, TOOLS, toolById, toolPath, type GroupId, type Lang, type Tool } from "../../catalog.ts";
import { dropdownHtml, GLOBE_ICON, MENU_ICON, type DropdownLink } from "../menu/dropdown.ts";

export const esc = (value: string): string => value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const STR = {
  fr: {
    nav: "Principale", all: "Tous les outils", menu: "Menu", language: "Langue", home: "Accueil", open: "Ouvrir un fichier",
    h1: "Tout pour créer et retoucher, gratuitement", sub: "Photos, présentations, vidéos, CV et PDF : 37 outils sans compte, et vos fichiers restent sur votre appareil.",
    search: "Que voulez-vous faire ?", searchHint: "Exemple : signer un PDF", popular: "Commencer tout de suite", models: "Partir d'un modèle", modelsSub: "Cliquez, changez le texte, téléchargez.", need: "Vous êtes ici pour…", more: "Voir tout",
    drop: "Ou déposez un fichier n'importe où : on vous propose les outils qui conviennent.",
    whyTitle: "Pourquoi Cutova",
    why: [["Rien n'est envoyé", "Vos fichiers sont traités par votre navigateur. Ils ne passent par aucun serveur."], ["Gratuit jusqu'au téléchargement", "Pas de paiement surprise à la fin, pas de filigrane, pas de compte à créer."], ["Fait pour aller vite", "Une page par tâche. Vous arrivez, vous déposez le fichier, vous repartez avec le résultat."]],
    faqTitle: "Questions fréquentes",
    faq: [["Cutova est-il vraiment gratuit ?", "Oui. Tous les outils du site sont gratuits, sans filigrane et sans compte."], ["Où vont mes fichiers ?", "Nulle part. Le traitement se fait dans votre navigateur, sur votre appareil. Les outils d'IA téléchargent leur modèle une fois, puis travaillent chez vous."], ["Est-ce que Cutova marche sur téléphone ?", "Oui, dans un navigateur récent. Les gros fichiers et les vidéos passent mieux sur un ordinateur."], ["Quelle différence avec une suite de design en ligne ?", "Cutova va droit à la tâche : une page, un outil, un fichier prêt. Il propose moins de modèles que les grandes suites, mais ne demande ni compte, ni envoi de fichier."]],
    indexTitle: "Tous les outils", indexDesc: "Photo, PDF, documents, design et vidéo : choisissez une tâche, elle s'ouvre tout de suite.",
    steps: "Comment faire", related: "Outils proches", trust: "Gratuit, sans compte. Votre fichier reste sur votre appareil.", noResult: "Aucun outil trouvé. Essayez un autre mot.",
    safeQ: "Mes fichiers sont-ils envoyés sur un serveur ?", safeA: "Non. Tout se passe dans votre navigateur, sur votre appareil. L'outil est gratuit et sans filigrane.",
    crumbs: "Fil d'Ariane",
  },
  en: {
    nav: "Main", all: "All tools", menu: "Menu", language: "Language", home: "Home", open: "Open a file",
    h1: "Everything to create and edit, for free", sub: "Photos, presentations, videos, resumes and PDFs: 37 tools with no account, and your files stay on your device.",
    search: "What do you want to do?", searchHint: "Example: sign a PDF", popular: "Start right away", models: "Start from a template", modelsSub: "Click, change the text, download.", need: "You are here to…", more: "See all",
    drop: "Or drop a file anywhere: we suggest the tools that fit.",
    whyTitle: "Why Cutova",
    why: [["Nothing is uploaded", "Your files are processed by your browser. They never go through a server."], ["Free up to the download", "No surprise payment at the end, no watermark, no account to create."], ["Made to be quick", "One page per task. Arrive, drop your file, leave with the result."]],
    faqTitle: "Frequently asked questions",
    faq: [["Is Cutova really free?", "Yes. Every tool on the site is free, with no watermark and no account."], ["Where do my files go?", "Nowhere. Processing happens in your browser, on your device. AI tools download their model once, then work locally."], ["Does Cutova work on a phone?", "Yes, in a recent browser. Large files and videos are easier on a computer."], ["How is it different from an online design suite?", "Cutova goes straight to the task: one page, one tool, one finished file. It offers fewer templates than the big suites, but needs no account and no upload."]],
    indexTitle: "All tools", indexDesc: "Photo, PDF, documents, design and video: pick a task and it opens right away.",
    steps: "How it works", related: "Related tools", trust: "Free, no account. Your file stays on your device.", noResult: "No tool found. Try another word.",
    safeQ: "Are my files uploaded to a server?", safeA: "No. Everything happens in your browser, on your device. The tool is free and adds no watermark.",
    crumbs: "Breadcrumb",
  },
} as const;
export const siteText = (lang: Lang) => STR[lang];

const ICON_PATHS: Record<GroupId, string> = {
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="m21 16-5-5L6 20"/>',
  pdf: '<path d="M6 3h8l5 5v13H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/>',
  doc: '<rect x="4" y="3" width="16" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="M13 8h4M13 11h4M7 15h10M7 18h7"/>',
  design: '<path d="M4 20 15 9M13 4v4M11 6h4M19 11v4M17 13h4"/>',
  video: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m10 9 5 3-5 3z"/>',
};
export const groupIcon = (group: GroupId): string => `<span class="g-icon g-${group}" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICON_PATHS[group]}</svg></span>`;
const LOGO = `<svg width="28" height="28" viewBox="0 0 26 26" aria-hidden="true" focusable="false"><path d="M0 6a6 6 0 0 1 6-6h20L0 26Z" fill="#131a33"/><path d="M26 4v16a6 6 0 0 1-6 6H4Z" fill="#2546eb"/></svg>`;
const GROUP_IDS = Object.keys(GROUPS) as GroupId[];

export const languageDropdown = (label: string, code: string, links: DropdownLink[]): string =>
  dropdownHtml({ id: "dd-lang", variant: "dd-lang", buttonText: code, buttonLabel: `${label} : ${code}`, icon: GLOBE_ICON, groups: [{ links }] });

/** `languages` : même page dans les autres langues. */
export function headerHtml(lang: Lang, languages: DropdownLink[], current?: GroupId): string {
  const s = STR[lang];
  const links = GROUP_IDS.map((id) => ({ href: `${INDEX[lang]}#${id}`, label: GROUPS[id][lang][0], id }));
  return `<header class="site-header"><a class="site-logo" href="${HOME[lang]}">${LOGO}<span>cutova</span></a>
<nav class="site-nav" aria-label="${s.nav}"><ul>${links.map((l) => `<li><a class="g-${l.id}" href="${l.href}"${l.id === current ? ' aria-current="true"' : ""}>${l.label}</a></li>`).join("")}</ul></nav>
<a class="site-all" href="${INDEX[lang]}">${s.all}</a>${languageDropdown(s.language, lang.toUpperCase(), languages)}
${dropdownHtml({ id: "dd-menu", variant: "dd-nav", buttonText: s.menu, buttonLabel: s.menu, mobileIcon: MENU_ICON, groups: [{ links: [...links, { href: INDEX[lang], label: s.all }] }] })}</header>`;
}

export const card = (tool: Tool, lang: Lang, heading = "h3"): string =>
  `<li><a class="t-card" href="${toolPath(tool, lang)}" data-tool="${tool.id}"><img class="t-shot" src="/previews/${lang}/${tool.id}.webp" alt="" width="600" height="400" loading="lazy" decoding="async" /><${heading}>${esc(tool[lang].name)}</${heading}><p>${esc(tool[lang].desc)}</p></a></li>`;

const faqHtml = (title: string, faq: readonly (readonly [string, string])[]): string =>
  `<section class="s-block" aria-labelledby="faq-title"><h2 id="faq-title">${title}</h2><div class="s-faq">${faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join("")}</div></section>`;

/** Modèles montrés sur l'accueil : [id du modèle, outil qui l'ouvre, nom français, nom anglais]. Images : public/templates (scripts/template-shots.mjs). */
export const HOME_TEMPLATES: [id: string, tool: string, fr: string, en: string][] = [
  ["deck-internship", "presentation", "Rapport de stage", "Internship report"], ["concert", "poster", "Affiche de concert", "Concert poster"], ["new-year", "instagram", "Bonne année", "Happy new year"], ["story-open", "story", "Story d'ouverture", "Opening story"], ["deck-pitch", "presentation", "Présenter un projet", "Project pitch"], ["market", "poster", "Affiche de brocante", "Flea market poster"],
  ["sale", "instagram", "Promotion", "Sale post"], ["thumb-reaction", "thumbnail", "Miniature YouTube", "YouTube thumbnail"], ["card-dark", "business-card", "Carte de visite", "Business card"], ["quote", "instagram", "Citation", "Quote"], ["class", "poster", "Affiche de cours", "Class poster"], ["deck-lesson", "presentation", "Exposé", "Class talk"],
];
/** Les besoins les plus courants, dans les mots des gens. */
const NEEDS: { group: GroupId; fr: string; en: string; tools: string[] }[] = [
  { group: "doc", fr: "Trouver un travail", en: "Find a job", tools: ["cv", "letter", "profile-photo", "pdf-merge"] },
  { group: "design", fr: "Réussir un exposé", en: "Ace a presentation", tools: ["presentation", "chart", "pdf-compress", "photo-text"] },
  { group: "image", fr: "Vendre en ligne", en: "Sell online", tools: ["remove-bg", "upscale", "invoice", "qr"] },
  { group: "video", fr: "Publier sur les réseaux", en: "Post on social media", tools: ["video-editor", "instagram", "story", "video-subtitles"] },
];

export function homeHtml(lang: Lang): string {
  const s = STR[lang];
  const name = (id: string) => esc(toolById(id)[lang].name);
  const href = (id: string) => toolPath(toolById(id), lang);
  const start = ["remove-bg", "cv", "presentation", "video-editor", "poster", "pdf-sign", "instagram", "invoice"];
  return `<main id="main" class="home">
<section class="h-hero"><h1>${s.h1}</h1><p class="h-sub">${s.sub}</p>
<form class="h-search" role="search" action="${INDEX[lang]}"><label for="q">${s.search}</label><div class="h-box"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/></svg><input id="q" name="q" type="search" autocomplete="off" placeholder="${s.searchHint}" /><label class="btn btn-primary h-open"><span>${s.open}</span><input type="file" class="sr-only" /></label></div><div class="h-results" aria-live="polite"></div><p class="h-drop">${s.drop}</p></form></section>
<section aria-labelledby="start-title"><h2 id="start-title" class="sr-only">${s.popular}</h2><div class="h-start">${start.map((id, i) => `<a class="h-tile g-${toolById(id).group}" href="${href(id)}"><img src="/previews/${lang}/${id}.webp" alt="" width="600" height="400" ${i < 4 ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" /><span>${name(id)}</span></a>`).join("")}</div></section>
<section class="h-group h-models" aria-labelledby="models-title"><div class="h-group-head"><div><h2 id="models-title">${s.models}</h2><p>${s.modelsSub}</p></div></div><ul>${HOME_TEMPLATES.map(([id, tool, fr, en]) => `<li><a href="${href(tool)}?template=${id}" rel="nofollow"><img src="/templates/${lang}/${id}.webp" alt="" loading="lazy" decoding="async" width="${SHOT[tool][0]}" height="${SHOT[tool][1]}" /><span>${esc(lang === "fr" ? fr : en)}</span></a></li>`).join("")}</ul></section>
<section class="h-group" aria-labelledby="need-title"><h2 id="need-title" class="h-title">${s.need}</h2><div class="h-needs">${NEEDS.map((n) => `<div class="g-${n.group}">${groupIcon(n.group)}<h3>${n[lang]}</h3><ul>${n.tools.map((id) => `<li><a href="${href(id)}">${name(id)}</a></li>`).join("")}</ul></div>`).join("")}</div></section>
<section class="h-group" aria-labelledby="all-title"><div class="h-group-head"><h2 id="all-title">${s.all}</h2><a href="${INDEX[lang]}">${s.more} (${TOOLS.length})</a></div><div class="h-all">${GROUP_IDS.map((id) => `<div class="g-${id}"><h3>${GROUPS[id][lang][0]}</h3><ul>${TOOLS.filter((x) => x.group === id).map((x) => `<li><a href="${toolPath(x, lang)}">${esc(x[lang].name)}</a></li>`).join("")}</ul></div>`).join("")}</div></section>
<section class="s-block" aria-labelledby="why-title"><h2 id="why-title">${s.whyTitle}</h2><div class="h-why">${s.why.map(([a, b]) => `<div><h3>${a}</h3><p>${b}</p></div>`).join("")}</div></section>
${faqHtml(s.faqTitle, s.faq)}</main>`;
}
/** Taille des vignettes de modèles, pour que la page ne saute pas. */
const SHOT: Record<string, [number, number]> = { presentation: [400, 225], poster: [283, 400], instagram: [400, 400], story: [225, 400], thumbnail: [400, 225], "business-card": [400, 259] };

export function indexHtml(lang: Lang): string {
  const s = STR[lang];
  return `<main id="main" class="home t-index"><h1>${s.indexTitle}</h1><p class="h-sub">${s.indexDesc}</p>
<form class="h-search" role="search"><label for="q">${s.search}</label><div class="h-box"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/></svg><input id="q" name="q" type="search" autocomplete="off" placeholder="${s.searchHint}" /></div><p class="h-count" role="status"></p></form>
${GROUP_IDS.map((id) => `<section class="h-group g-${id}" id="${id}" aria-labelledby="t-${id}"><div class="h-group-head">${groupIcon(id)}<div><h2 id="t-${id}">${GROUPS[id][lang][0]}</h2><p>${GROUPS[id][lang][1]}</p></div></div><ul class="t-grid">${TOOLS.filter((x) => x.group === id).map((x) => card(x, lang)).join("")}</ul></section>`).join("\n")}</main>`;
}

/** Page d'outil : titre fixe, zone de l'application (#app), puis explications et outils proches. */
export function toolPageHtml(tool: Tool, lang: Lang, extra = ""): string {
  const s = STR[lang];
  const x = tool[lang];
  const related = [...TOOLS.filter((o) => o.group === tool.group && o !== tool), ...TOOLS.filter((o) => o.group !== tool.group && o.popular)].slice(0, 4);
  return `<main id="main" class="tool g-${tool.group}${tool.app === "design" || tool.app === "montage" ? " tool--studio" : ""}">
<div class="tool-head"><nav aria-label="${s.crumbs}"><ol><li><a href="${HOME[lang]}">${s.home}</a></li><li><a href="${INDEX[lang]}#${tool.group}">${GROUPS[tool.group][lang][0]}</a></li><li aria-current="page">${esc(x.name)}</li></ol></nav><h1>${esc(x.name)}</h1><p>${esc(x.desc)}</p></div>
<div id="app" class="tool-app"></div>
<div class="tool-more"><p class="tool-trust">${s.trust}</p>
<section class="s-block" aria-labelledby="steps-title"><h2 id="steps-title">${s.steps}</h2><ol class="s-steps">${x.steps.map((step, i) => `<li id="step-${i + 1}">${esc(step)}</li>`).join("")}</ol></section>
${extra}${faqHtml(s.faqTitle, toolFaq(tool, lang))}
<section class="s-block" aria-labelledby="related-title"><h2 id="related-title">${s.related}</h2><ul class="t-grid">${related.map((o) => card(o, lang)).join("")}</ul></section></div></main>`;
}

export const toolFaq = (tool: Tool, lang: Lang): [string, string][] => [...tool[lang].faq, [STR[lang].safeQ, STR[lang].safeA]];
