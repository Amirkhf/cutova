/** Pages du site : accueil, liste et outils. Le HTML est déjà dans la page (seo/build.mjs) ; en développement, il est créé ici. */
import './chrome.css';
import './tools.css';
import './home.css';
import './templates/gallery.css';
import { track } from '../core/analytics/analytics.ts';
import { footerHtml, headerHtml, homeHtml, INDEX, indexHtml, LEGACY, TOOLS, url } from './views.js';
import { initChrome, L } from './chrome.js';
import { FAMILY, PAGE } from './templates/page-url.js';

const q = new URLSearchParams(location.search), k = TOOLS.find(t => url(t, L) === location.pathname)?.[3], index = location.pathname === INDEX[L], models = location.pathname === PAGE[L], family = Object.keys(FAMILY).find(f => FAMILY[f][L] === location.pathname), home = !k && !index && !models && !family;
if (!document.getElementById('head')) {
  const { templatesHtml } = models ? await import('./templates/page.js') : {}, { familyHtml } = family ? await import('./templates/family.js') : {};
  document.documentElement.lang = L ? 'en' : 'fr';
  document.body.innerHTML = headerHtml(L, { home }) + (k ? '<main id="tool"></main>' : index ? indexHtml(L, L ? 'All tools' : 'Tous les outils') : models ? templatesHtml(L) : family ? familyHtml(family, L) : homeHtml(L)) + footerHtml(L);
  document.body.classList.toggle('in-tool', !!k);
}
const chrome = initChrome();
if (models) import('./templates/gallery.js').then(m => m.initGallery());
if (k) {
  // Projets et liens de partage créés avec les anciens éditeurs : ils s'ouvrent toujours, à leur adresse d'archive.
  if (['p', 'doc', 'cv'].some(x => q.has(x)) || location.hash.startsWith('#s=')) location.replace('/classic' + location.pathname + location.search + location.hash);
  else import('./app.js').then(a => a.open(k, q.get('open'), q.has('online') || location.hash.startsWith('#n=')));
} else if (home && (LEGACY[q.get('tool') ?? q.get('editor')] || q.has('bg'))) {
  // Très anciennes adresses : /?tool=…, /?editor=… et /?bg=…
  location.replace(url(TOOLS.find(t => t[3] === (LEGACY[q.get('tool') ?? q.get('editor')] ?? 'remove-background')), L) + (q.has('bg') ? `?bg=${encodeURIComponent(q.get('bg'))}` : ''));
} else if (home) import('./home.js').then(h => h.initHome(chrome));
track({ type: 'page_view' });
// Une fois comptée, la provenance quitte l'adresse : un lien recopié ne serait plus de TikTok.
if (q.has('utm_source')) { q.delete('utm_source'); history.replaceState(history.state, '', location.pathname + (q.size ? `?${q}` : '') + location.hash) }
