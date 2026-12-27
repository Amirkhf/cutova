/** Balisage de la page espagnole et des archives, et textes des pages : fonctions pures, utilisées par seo/build.mjs et par src/app.ts. */
import { ACCOUNT, GROUPS, HOME, INDEX, STUDIO, type GroupId, type Lang, type Tool } from "../../catalog.ts";
import { dropdownHtml, GLOBE_ICON, MENU_ICON, type DropdownLink } from "../menu/dropdown.ts";

export const esc = (value: string): string => value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const STR = {
  fr: {
    nav: "Principale", dark: "Mode sombre", account: "Mon compte", projects: "Mes projets", accountDesc: "Vos projets enregistrés, vos partages et votre formule.", all: "Tous les outils", menu: "Menu", language: "Langue", home: "Accueil", open: "Ouvrir un fichier",
    faqTitle: "Questions fréquentes",
    faq: [["Cutova est-il vraiment gratuit ?", "Oui, tous les outils sont gratuits, sans filigrane et sans compte."], ["Où vont mes fichiers ?", "Ils restent sur votre appareil : le travail se fait dans votre navigateur. Vos créations récentes y sont gardées aussi, et vous pouvez les effacer quand vous voulez."], ["Est-ce que Cutova marche sur téléphone ?", "Oui, dans un navigateur récent. Le montage vidéo et les gros fichiers passent mieux sur un ordinateur."]],
    indexTitle: "Tous les outils", indexDesc: "Photo, PDF, documents, design et vidéo : choisissez une tâche, elle s'ouvre tout de suite.",
    help: "Aide", steps: "Comment faire", related: "Outils proches", noResult: "Aucun outil trouvé. Essayez un autre mot.",
    safeQ: "Mes fichiers sont-ils envoyés sur un serveur ?", safeA: "Non, le travail se fait dans votre navigateur, sur votre appareil. L'outil est gratuit et sans filigrane.",
    crumbs: "Fil d'Ariane",
  },
  en: {
    nav: "Main", dark: "Dark mode", account: "My account", projects: "My projects", accountDesc: "Your saved projects, your shares and your plan.", all: "All tools", menu: "Menu", language: "Language", home: "Home", open: "Open a file",
    faqTitle: "Frequently asked questions",
    faq: [["Is Cutova really free?", "Yes, every tool is free, with no watermark and no account."], ["Where do my files go?", "They stay on your device: the work happens in your browser. Your recent creations are kept there too, and you can erase them whenever you like."], ["Does Cutova work on a phone?", "Yes, in a recent browser. Video editing and large files are easier on a computer."]],
    indexTitle: "All tools", indexDesc: "Photo, PDF, documents, design and video: pick a task and it opens right away.",
    help: "Help", steps: "How it works", related: "Related tools", noResult: "No tool found. Try another word.",
    safeQ: "Are my files uploaded to a server?", safeA: "No, the work happens in your browser, on your device. The tool is free and adds no watermark.",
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
const LOGO = `<svg width="28" height="28" viewBox="0 0 26 26" aria-hidden="true" focusable="false"><path d="M0 6a6 6 0 0 1 6-6h20L0 26Z" fill="currentColor"/><path d="M26 4v16a6 6 0 0 1-6 6H4Z" fill="#8f9b7e"/></svg>`;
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

/** Explications repliées : la page reste courte, le texte reste lisible d'un clic (et par les moteurs de recherche). */
export const helpHtml = (title: string, body: string): string => `<details class="s-help"><summary>${title}</summary>${body}</details>`;

/** Page d'un ancien éditeur (/classic/…) : titre et zone de l'application, rien d'autre. */
export function toolPageHtml(tool: Tool, lang: Lang): string {
  const x = tool[lang];
  return `<main id="main" class="tool g-${tool.group}${STUDIO.includes(tool.app) ? " tool--studio" : ""}"><div class="tool-head"><h1>${esc(x.name)}</h1></div><div id="app" class="tool-app"></div></main>`;
}

export const toolFaq = (tool: Tool, lang: Lang): [string, string][] => [...tool[lang].faq, [STR[lang].safeQ, STR[lang].safeA]];
