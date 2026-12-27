/** Choix d'un modèle dans un outil : miniatures déjà prêtes, tri par style, lien vers la page de tous les modèles. */
import { h, lang, select, t } from '../core.js';
import { PAGE } from './page-url.js';
import { ofType, STYLES, thumb, TYPES } from './list.js';
/** `set` : dossier de miniatures (« carre » pour les posts carrés). `cur()` : modèle en place. `on(id)` : modèle choisi. */
export function picker(type, { set = type, ratio, cur = () => null, on }) {
  const L = lang(), all = ofType(type), used = Object.keys(STYLES).filter(s => all.filter(m => m.st.includes(s)).length > 1), T = TYPES[type];
  const grid = h('div.tpls', ...all.map(m => h('button', { type: 'button', title: m.n[L], 'data-m': m.id, onclick: () => { Promise.resolve(on(m.id)).finally(mark); mark() } }, h('img', { src: thumb(set, m.id, L), alt: m.n[L], loading: 'lazy', decoding: 'async', style: { aspectRatio: ratio || `${T.w}/${T.h}` } }))));
  const mark = () => [...grid.children].forEach(b => b.setAttribute('aria-pressed', b.dataset.m === String(cur()))); mark();
  const style = all.length > 9 && select(t('Style', 'Style'), [['', t(`Tous les styles (${all.length})`, `All styles (${all.length})`)], ...used.map(s => [s, STYLES[s][L]])], '', s => { [...grid.children].forEach((b, i) => { b.hidden = !!s && !all[i].st.includes(s) }); grid.scrollTo(0, 0) });
  return [style, grid, h('a.mini', { href: `${PAGE[L]}?type=${type}` }, t('Voir tous les modèles', 'See all templates'))].filter(Boolean);
}
