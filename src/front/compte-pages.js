/** Pages de réglages, sous « Mon compte ». Lu aussi par seo/build.mjs : aucun accès au DOM. [clé, adresse fr, adresse en, nom fr, nom en, dessin] */
export const GROUPS = [
  { n: ['Mon compte', 'My account'], pages: [
    ['profile', 'profil', 'profile', 'Mon profil', 'My profile', '<circle cx="12" cy="8" r="4"/><path d="M4.500 20.500c1-4 4-6 7.500-6s6.500 2 7.500 6"/>'],
    ['security', 'securite', 'security', 'Connexion et sécurité', 'Sign-in and security', '<path d="M12 3 5 6v5c0 5 3 8 7 10 4-2 7-5 7-10V6Z"/><path d="m9 12 2 2 4-4"/>'],
    ['access', 'accessibilite', 'accessibility', 'Accessibilité', 'Accessibility', '<circle cx="12" cy="5" r="2"/><path d="M4 9h16M12 9v6M8 21l4-6 4 6"/>'],
  ] },
  { n: ['Paramètres', 'Settings'], pages: [
    ['plan', 'pass', 'pass', 'Mon Pass', 'My Pass', '<path d="M4 6h16v4a2 2 0 0 0 0 4v4H4v-4a2 2 0 0 0 0-4Z"/><path d="m14 6-4 12"/>'],
  ] },
];
const ROOT = ['/fr/compte/', '/account/'];
export const PAGES = GROUPS.flatMap(g => g.pages);
export const pageUrl = (key, L) => `${ROOT[L]}${PAGES.find(p => p[0] === key)[1 + L]}/`;
/** Page affichée à cette adresse, ou undefined pour « Mes créations ». */
export const pageAt = path => PAGES.find(p => [0, 1].some(L => pageUrl(p[0], L) === path.replace(/\/?$/, '/')))?.[0];
