/** Balisage du site (en-tête, accueil, liste, page d'outil) : fonctions pures, utilisées par seo/build.mjs et par l'application en dev. */
import { ACCOUNT, GROUPS, HOME, INDEX, STUDIO, TOOLS, toolById, toolPath, type GroupId, type Lang, type Tool } from "../../catalog.ts";
import { dropdownHtml, GLOBE_ICON, MENU_ICON, type DropdownLink } from "../menu/dropdown.ts";

export const esc = (value: string): string => value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const STR = {
  fr: {
    nav: "Principale", dark: "Mode sombre", account: "Mon compte", projects: "Mes projets", accountDesc: "Vos projets enregistrés, vos partages et votre formule.", all: "Tous les outils", menu: "Menu", language: "Langue", home: "Accueil", open: "Ouvrir un fichier",
    h1: "Créez et retouchez, gratuitement", sub: `Photos, présentations, vidéos, CV et PDF : ${TOOLS.length} outils à utiliser tout de suite, sans créer de compte.`,
    search: "Que voulez-vous faire ?", popular: "Commencer tout de suite", models: "Partir d'un modèle", more: "Voir tout",
    toolsTitle: "Tous les outils",
    faqTitle: "Questions fréquentes",
    faq: [["Cutova est-il vraiment gratuit ?", "Oui, tous les outils sont gratuits, sans filigrane et sans compte. L'abonnement Cutova Plus ajoute deux choses : modifier un projet partagé par quelqu'un d'autre, et adapter son CV à une annonce avec l'IA. Le prix est affiché avant de payer."], ["Où vont mes fichiers ?", "Ils restent sur votre appareil : le travail se fait dans votre navigateur. Il y a une exception, que vous décidez : enregistrer un projet en ligne pour le retrouver ailleurs ou le partager."], ["À quoi sert un compte ?", "À retrouver vos projets sur un autre appareil, à les partager par un lien et à choisir qui peut les lire ou les modifier. Sans compte, tout le reste fonctionne."], ["Peut-on travailler à plusieurs ?", "Oui. Vous envoyez un lien, l'autre personne lit et commente gratuitement. Pour modifier, elle a besoin de Cutova Plus, et vous voyez ses changements arriver en quelques secondes."], ["Est-ce que Cutova marche sur téléphone ?", "Oui, dans un navigateur récent. Le montage vidéo et les gros fichiers passent mieux sur un ordinateur."], ["Peut-on utiliser les créations pour vendre ?", "Oui. Les modèles, photos, musiques et illustrations fournis viennent de sources qui permettent un usage commercial. Vous restez responsable des images que vous ajoutez."]],
    indexTitle: "Tous les outils", indexDesc: "Photo, PDF, documents, design et vidéo : choisissez une tâche, elle s'ouvre tout de suite.",
    help: "Aide", steps: "Comment faire", related: "Outils proches", noResult: "Aucun outil trouvé. Essayez un autre mot.",
    safeQ: "Mes fichiers sont-ils envoyés sur un serveur ?", safeA: "Non, le travail se fait dans votre navigateur, sur votre appareil. L'outil est gratuit et sans filigrane.", safeB: "Non, sauf si vous choisissez « Enregistrer en ligne » ou « Partager ». Sinon, votre projet est gardé dans votre navigateur, sur votre appareil. L'outil est gratuit et sans filigrane.",
    crumbs: "Fil d'Ariane",
  },
  en: {
    nav: "Main", dark: "Dark mode", account: "My account", projects: "My projects", accountDesc: "Your saved projects, your shares and your plan.", all: "All tools", menu: "Menu", language: "Language", home: "Home", open: "Open a file",
    h1: "Create and edit, for free", sub: `Photos, presentations, videos, resumes and PDFs: ${TOOLS.length} tools you can use right away, with no account.`,
    search: "What do you want to do?", popular: "Start right away", models: "Start from a template", more: "See all",
    toolsTitle: "All tools",
    faqTitle: "Frequently asked questions",
    faq: [["Is Cutova really free?", "Yes, every tool is free, with no watermark and no account. The Cutova Plus plan adds two things: editing a project shared by someone else, and tailoring your resume to a job ad with AI. The price is shown before you pay."], ["Where do my files go?", "They stay on your device: the work happens in your browser. There is one exception, which you decide: saving a project online to find it elsewhere or to share it."], ["What is an account for?", "To find your projects on another device, share them with a link and choose who can read or edit them. Without an account, everything else works."], ["Can we work together?", "Yes. You send a link, the other person reads and comments for free. To edit, they need Cutova Plus, and you see their changes arrive within seconds."], ["Does Cutova work on a phone?", "Yes, in a recent browser. Video editing and large files are easier on a computer."], ["Can I sell what I make?", "Yes. The templates, photos, music and illustrations we provide come from sources that allow commercial use. You remain responsible for the pictures you add."]],
    indexTitle: "All tools", indexDesc: "Photo, PDF, documents, design and video: pick a task and it opens right away.",
    help: "Help", steps: "How it works", related: "Related tools", noResult: "No tool found. Try another word.",
    safeQ: "Are my files uploaded to a server?", safeA: "No, the work happens in your browser, on your device. The tool is free and adds no watermark.", safeB: "No, unless you choose “Save online” or “Share”. Otherwise your project is kept in your browser, on your device. The tool is free and adds no watermark.",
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
const LOGO = `<svg width="28" height="28" viewBox="0 0 26 26" aria-hidden="true" focusable="false"><path d="M0 6a6 6 0 0 1 6-6h20L0 26Z" fill="currentColor"/><path d="M26 4v16a6 6 0 0 1-6 6H4Z" fill="#2546eb"/></svg>`;
const GROUP_IDS = Object.keys(GROUPS) as GroupId[];

export const languageDropdown = (label: string, code: string, links: DropdownLink[]): string =>
  dropdownHtml({ id: "dd-lang", variant: "dd-lang", buttonText: code, buttonLabel: `${label} : ${code}`, icon: GLOBE_ICON, groups: [{ links }] });

/** Le clic est géré par public/theme.js, présent sur toutes les pages. */
export const themeButton = (label: string): string => `<button class="site-theme" type="button" aria-pressed="false" aria-label="${label}" title="${label}"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z"/><path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg></button>`;

/** `languages` : même page dans les autres langues. */
export function headerHtml(lang: Lang, languages: DropdownLink[], current?: GroupId): string {
  const s = STR[lang];
  const links = GROUP_IDS.map((id) => ({ href: `${INDEX[lang]}#${id}`, label: GROUPS[id][lang][0], id }));
  return `<header class="site-header"><a class="site-logo" href="${HOME[lang]}">${LOGO}<span>cutova</span></a>
<nav class="site-nav" aria-label="${s.nav}"><ul>${links.map((l) => `<li><a class="g-${l.id}" href="${l.href}"${l.id === current ? ' aria-current="true"' : ""}>${l.label}</a></li>`).join("")}</ul></nav>
<a class="site-all" href="${INDEX[lang]}">${s.all}</a><a class="site-all site-projects" href="${ACCOUNT[lang]}#projets">${s.projects}</a><a class="site-account" href="${ACCOUNT[lang]}">${s.account}</a>${themeButton(s.dark)}${languageDropdown(s.language, lang.toUpperCase(), languages)}
${dropdownHtml({ id: "dd-menu", variant: "dd-nav", buttonText: s.menu, buttonLabel: s.menu, mobileIcon: MENU_ICON, groups: [{ links: [...links, { href: INDEX[lang], label: s.all }, { href: `${ACCOUNT[lang]}#projets`, label: s.projects }, { href: ACCOUNT[lang], label: s.account }] }] })}</header>`;
}

export const card = (tool: Tool, lang: Lang, heading = "h3"): string =>
  `<li><a class="t-card" href="${toolPath(tool, lang)}" data-tool="${tool.id}"><img class="t-shot" src="/previews/${lang}/${tool.id}.webp?v=2" alt="" width="600" height="400" loading="lazy" decoding="async" /><${heading}>${esc(tool[lang].name)}</${heading}></a></li>`;

const faqHtml = (title: string, faq: readonly (readonly [string, string])[]): string =>
  `<section class="s-block" aria-labelledby="faq-title"><h2 id="faq-title">${title}</h2><div class="s-faq">${faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join("")}</div></section>`;

/** Explications repliées : la page reste courte, le texte reste lisible d'un clic (et par les moteurs de recherche). */
export const helpHtml = (title: string, body: string): string => `<details class="s-help"><summary>${title}</summary>${body}</details>`;

/** Modèles montrés sur l'accueil : [id du modèle, outil qui l'ouvre, nom français, nom anglais]. Images : public/templates (scripts/template-shots.mjs). */
export const HOME_TEMPLATES: [id: string, tool: string, fr: string, en: string][] = [
  ["deck-internship", "presentation", "Rapport de stage", "Internship report"], ["s-ouverture", "story", "Story d'ouverture", "Opening story"], ["s-soldes", "instagram", "Soldes", "Sale"], ["concert", "poster", "Affiche de concert", "Concert poster"], ["s-equipe", "instagram", "Présenter quelqu'un", "Meet someone"], ["thumb-reaction", "thumbnail", "Miniature YouTube", "YouTube thumbnail"], ["s-erreurs", "tiktok", "Couverture TikTok", "TikTok cover"],
  ["new-year", "instagram", "Bonne année", "Happy new year"], ["certificate-classic", "certificate", "Diplôme", "Certificate"], ["s-mariage", "invitation", "Faire-part", "Wedding invitation"], ["deck-pitch", "presentation", "Présenter un projet", "Project pitch"], ["s-recette", "pinterest", "Recette", "Recipe"], ["s-avis", "instagram", "Avis client", "Customer review"], ["market", "poster", "Affiche de brocante", "Flea market poster"],
  ["s-coiffure", "story", "Salon de coiffure", "Hair salon"], ["card-dark", "business-card", "Carte de visite", "Business card"], ["s-evenement", "instagram", "Événement", "Event"], ["deck-lesson", "presentation", "Exposé", "Class talk"],
];

export function homeHtml(lang: Lang): string {
  const s = STR[lang];
  const name = (id: string) => esc(toolById(id)[lang].name);
  const href = (id: string) => toolPath(toolById(id), lang);
  const start = ["remove-bg", "cv", "video-editor", "instagram", "document", "presentation", "pdf-sign", "poster"];
  return `<main id="main" class="home">
<section class="h-hero"><h1>${s.h1}</h1>
<form class="h-search" role="search" action="${INDEX[lang]}"><label for="q" class="sr-only">${s.search}</label><div class="h-box"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/></svg><input id="q" name="q" type="search" autocomplete="off" placeholder="${s.search}" /><label class="btn btn-primary h-open"><span>${s.open}</span><input type="file" class="sr-only" /></label></div><div class="h-results" aria-live="polite"></div></form></section>
<section aria-labelledby="start-title"><h2 id="start-title" class="sr-only">${s.popular}</h2><div class="h-start">${start.map((id, i) => `<a class="h-tile g-${toolById(id).group}" href="${href(id)}"><img src="/previews/${lang}/${id}.webp?v=2" alt="" width="600" height="400" ${i < 4 ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" /><span>${name(id)}</span></a>`).join("")}</div></section>
<section class="h-group h-models" aria-labelledby="models-title"><div class="h-group-head"><div><h2 id="models-title">${s.models}</h2></div></div><ul>${HOME_TEMPLATES.map(([id, tool, fr, en]) => `<li><a href="${href(tool)}?template=${id}" rel="nofollow"><img src="/templates/${lang}/${id}.webp" alt="" loading="lazy" decoding="async" width="${SHOT[tool][0]}" height="${SHOT[tool][1]}" /><span>${esc(lang === "fr" ? fr : en)}</span></a></li>`).join("")}</ul></section>
<section class="h-group h-shelf" aria-labelledby="all-title"><div class="h-group-head"><h2 id="all-title">${s.toolsTitle}</h2><a href="${INDEX[lang]}">${s.more} (${TOOLS.length})</a></div>
${GROUP_IDS.map((id, i) => `<input type="radio" name="shelf" id="shelf-${id}" class="sr-only"${i ? "" : " checked"} />`).join("")}<div class="h-tabs" tabindex="0" role="group" aria-labelledby="all-title">${GROUP_IDS.map((id) => `<label for="shelf-${id}" class="g-${id}">${groupIcon(id)}<strong>${GROUPS[id][lang][0]}</strong><small>${TOOLS.filter((x) => x.group === id).length}</small></label>`).join("")}</div>
${GROUP_IDS.map((id) => `<ul class="h-panel h-panel--${id} g-${id}">${TOOLS.filter((x) => x.group === id).map((x) => `<li><a href="${toolPath(x, lang)}"><img src="/previews/${lang}/${x.id}.webp?v=2" alt="" width="600" height="400" loading="lazy" decoding="async" /><span>${esc(x[lang].name)}</span></a></li>`).join("")}</ul>`).join("")}</section>
${helpHtml(s.faqTitle, faqHtml(s.faqTitle, s.faq))}</main>`;
}
/** Taille des vignettes de modèles, pour que la page ne saute pas. */
const SHOT: Record<string, [number, number]> = { tiktok: [225, 400], pinterest: [267, 400], invitation: [286, 400], certificate: [400, 283], presentation: [400, 225], poster: [283, 400], instagram: [400, 400], story: [225, 400], thumbnail: [400, 225], "business-card": [400, 259] };

export function indexHtml(lang: Lang): string {
  const s = STR[lang];
  return `<main id="main" class="home t-index"><h1>${s.indexTitle}</h1>
<form class="h-search" role="search"><label for="q" class="sr-only">${s.search}</label><div class="h-box"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/></svg><input id="q" name="q" type="search" autocomplete="off" placeholder="${s.search}" /></div><p class="h-count" role="status"></p></form>
${GROUP_IDS.map((id) => `<section class="h-group g-${id}" id="${id}" aria-labelledby="t-${id}"><div class="h-group-head">${groupIcon(id)}<h2 id="t-${id}">${GROUPS[id][lang][0]}</h2></div><ul class="t-grid">${TOOLS.filter((x) => x.group === id).map((x) => card(x, lang)).join("")}</ul></section>`).join("\n")}</main>`;
}

/** Page du compte : remplie par ui/cloud/account-page.ts, car son contenu dépend de la personne. */
export const accountHtml = (lang: Lang): string => `<main id="main"><div id="account"><p class="ac-wait">${lang === "fr" ? "Chargement…" : "Loading…"}</p></div></main>`;

/** Page d'outil : titre fixe, zone de l'application (#app), puis explications et outils proches. */
export function toolPageHtml(tool: Tool, lang: Lang, extra = ""): string {
  const s = STR[lang];
  const x = tool[lang];
  const related = [...TOOLS.filter((o) => o.group === tool.group && o !== tool), ...TOOLS.filter((o) => o.group !== tool.group && o.popular)].slice(0, 4);
  return `<main id="main" class="tool g-${tool.group}${STUDIO.includes(tool.app) ? " tool--studio" : ""}">
<div class="tool-head"><nav aria-label="${s.crumbs}"><ol><li><a href="${HOME[lang]}">${s.home}</a></li><li><a href="${INDEX[lang]}#${tool.group}">${GROUPS[tool.group][lang][0]}</a></li><li aria-current="page">${esc(x.name)}</li></ol></nav><h1>${esc(x.name)}</h1><p>${esc(x.desc)}</p></div>
<div id="app" class="tool-app"></div>
<div class="tool-more">${helpHtml(s.help, `<section class="s-block" aria-labelledby="steps-title"><h2 id="steps-title">${s.steps}</h2><ol class="s-steps">${x.steps.map((step, i) => `<li id="step-${i + 1}">${esc(step)}</li>`).join("")}</ol></section>
${extra}${faqHtml(s.faqTitle, toolFaq(tool, lang))}`)}
<section class="s-block" aria-labelledby="related-title"><h2 id="related-title">${s.related}</h2><ul class="t-grid">${related.map((o) => card(o, lang)).join("")}</ul></section></div></main>`;
}

export const toolFaq = (tool: Tool, lang: Lang): [string, string][] => [...tool[lang].faq, [STR[lang].safeQ, ONLINE.includes(tool.app) ? STR[lang].safeB : STR[lang].safeA]];
/** Éditeurs dont les projets peuvent être enregistrés en ligne. */
const ONLINE = ["design", "cv", "document"];
