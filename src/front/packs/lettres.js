/** Ce que partagent les packs « cv » et « courrier » : des lettres posées dans l'éditeur de lettre, et leurs champs à compléter. */
import * as C from '../core.js';
import { h, t } from '../core.js';
import { tool, url } from '../views.js';
import './lettres.css';

export const neufId = () => Date.now().toString(36) + (Math.random() * 1e4 | 0);
/** Range des lettres dans « Mes lettres », la première en tête. */
export async function ranger(l) { for (const st of l) await C.kv.put('lettre:' + st.id, st); const vus = l.map(x => x.id), avant = await C.kv.get('lettres') || []; await C.kv.put('lettres', [...l.map(({ id, nom, tpl }) => ({ id, nom, tpl })), ...avant.filter(x => !vus.includes(x.id))].slice(0, 40)) }
/** Ouvre une lettre rangée depuis une autre page. Le brouillon en cours est d'abord mis dans « Mes lettres ». */
export async function ouvrirLettre(id) {
  const k = 'cutova-draft-cover-letter', st = await C.kv.get('lettre:' + id); let avant; try { avant = JSON.parse(localStorage.getItem(k)) } catch { }
  if (avant?.own && avant.id !== id && !(await C.kv.get('lettres') || []).some(x => x.id === avant.id)) { avant.id ||= neufId(); avant.nom ||= `${t('Lettre', 'Letter')} ${avant.name || ''}`.trim(); await C.kv.put('lettre:' + avant.id, avant); await C.kv.put('lettres', [...await C.kv.get('lettres') || [], { id: avant.id, nom: avant.nom, tpl: avant.tpl }]) }
  localStorage.removeItem(k); await C.kv.put('draft-cover-letter', st); location.assign(url(tool('cover-letter'), C.lang()));
}
/** Texte simple, avec les champs entre crochets bien visibles. */
export const texte = s => h('p.pk-tx', ...s.split(/(\[[^\]\n]{2,60}\])/).map((x, i) => i % 2 ? h('mark', x) : x));
/** Bouton qui copie, avec un message. */
export const copier = (dit, f) => h('button.alt', { type: 'button', onclick: async () => { try { await navigator.clipboard.writeText(f()); dit(t('Copié.', 'Copied.')) } catch { dit(t('La copie est bloquée ici. Sélectionnez le texte.', 'Copying is blocked here. Select the text.')) } } }, t('Copier', 'Copy'));
export const attente = m => h('div.att', { role: 'status' }, h('i'), m);
