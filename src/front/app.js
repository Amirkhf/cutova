import { h, t, ibtn, I, fail, lab } from './core.js';
import { L } from './chrome.js';
import { C, HOME, head, nm, tool } from './views.js';
import { LEADS } from './leads.js';
const FAM = ['photo', 'pdf', 'docs', 'design', 'video'];
const APPS = { photo: () => import('./photo.js'), pdf: () => import('./pdf.js'), docs: () => import('./docs.js'), design: () => import('./design.js'), video: () => import('./video.js'), charts: () => import('./charts.js') };
const at = k => ({ 'add-text-to-photo': 'design', 'transparent-signature': 'photo', 'profile-photo': 'photo', 'qr-code-generator': 'charts', 'chart-maker': 'charts' })[k] || FAM[C.findIndex(c => c.g.some(g => g.slice(1).some(x => x[3] === k)))];
/** Ouvre l'outil de la page. `id` : création du Labo à reprendre ; ?modele= : modèle à poser. Titre et phrase sont déjà dans la page publiée. */
export async function open(k, id) {
  const host = document.getElementById('tool'), name = nm(tool(k), L), root = h('div.tl');
  const words = host.querySelector('.t-head>div') || h('div', h('h1', head(k, L)), h('p', LEADS(k)[L])), more = host.querySelector('.t-more');
  host.replaceChildren(...[h('div.w', h('div.t-head', ibtn(I.left, t('Retour', 'Back'), () => { location.href = HOME[L] + '#outils' }), words), root), more].filter(Boolean));
  const doc = id ? await lab.get(id).catch(() => null) : null;
  try { const m = await APPS[at(k)](); const q = new URL(location.href), tpl = q.searchParams.get('modele'); await m.default[k](root, { k, name, doc, tpl }); host.dataset.ready = k; if (tpl) { q.searchParams.delete('modele'); history.replaceState(null, '', q) } } catch (e) { fail(e); root.replaceChildren(h('p.hint', t('Cet outil n’a pas pu se charger. Rechargez la page.', 'This tool could not load. Reload the page.'))) }
}
