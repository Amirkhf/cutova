/** Menu Outils des langues sans catalogue complet (pt-br, es, id) : détourage, pages outils et guides. */
/** Groupes du menu Outils pour une langue : outils (accueil + pages outils) puis guides how-to. */
export function toolsGroups({ site, pages }, locale) {
  const chrome = site.locales[locale];
  const linkOf = (p) => ({ href: p.locales[locale].path, label: p.locales[locale].navLabel ?? p.locales[locale].h1 });
  const tools = pages.filter((p) => p.tool && p.locales[locale]).map(linkOf);
  const guides = pages.filter((p) => p.type === "howto" && !p.tool && p.locales[locale]).map(linkOf);
  return [
    { title: chrome.footerTools, links: [{ href: chrome.home, label: chrome.footerToolRemove }, ...tools] },
    { title: chrome.footerGuides, links: guides },
  ];
}
