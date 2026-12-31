/** La liste des candidatures dans la base de l'appareil, et les pièces partagées par la page et par l'écran d'après le téléchargement. */
import * as C from './core.js';
import { adresse, choisir, choix, echeances, migre } from './suivi.js';
import { svg } from './views.js';
import './candidatures.css';
const { h, t, kv } = C, KEY = 'candidatures';
export const D = {
  docs: '<path d="M6 2.500h8L19 8v11.500a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-15a2 2 0 0 1 2-2M8.500 12.500h7M8.500 16.500h5"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', g: '<path d="M15 5l-7 7 7 7"/>', d: '<path d="M9 5l7 7-7 7"/>', bas: '<path d="M6 9l6 6 6-6"/>', ok: '<path d="M4.500 12.500l5 5 10-11"/>', plus: '<path d="M12 5v14M5 12h14"/>',
  envoyer: '<path d="M12 5v14M5 12h14"/>', attente: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', entretien: '<rect x="3.500" y="5" width="17" height="15.500" rx="2.500"/><path d="M3.500 10h17M8 2.500V7M16 2.500V7"/>', accepte: '<path d="M4.500 12.500l5 5 10-11"/>', refus: '<circle cx="12" cy="12" r="9"/><path d="M8.500 12h7"/>', sans: '<path d="M4 5h16v11H11l-5 4v-4H4zM9 10.500h6"/>',
};
export const ico = k => h('span.su-i', { html: svg(D[k]) });
export const L = () => C.lang() ? 1 : 0;
export async function lire() { const l = await kv.get(KEY); return Array.isArray(l) ? l.map(c => migre(c)) : [] }
/** Relit la liste avant d'y toucher : l'éditeur de CV peut être ouvert dans un autre onglet. `f` change la liste sur place. */
export async function changer(f) { const l = await lire(); f(l); await kv.put(KEY, l); if (choix()) choisir(echeances(l)); return l }
export const accepter = async () => choisir(echeances(await lire()));

export const bouton = (mot, f, cls = '') => h('button.su-b' + cls, { type: 'button', onclick: f }, mot);
export const rond = (d, nom, f) => h('button.su-r', { type: 'button', 'aria-label': nom, title: nom, onclick: f }, ico(d));
let uid = 0;
export function champ(nom, value, o = {}) {
  const id = 'su' + ++uid, input = h(o.rows ? 'textarea' : 'input', { id, value: value || '', placeholder: o.ex || '', maxLength: o.max || 200, ...(o.rows ? { rows: o.rows } : { type: o.type || 'text' }), ...(o.type === 'url' ? { inputMode: 'url' } : {}), ...(o.type ? {} : { autocomplete: 'off' }) });
  const dit = h('small', { id: id + 'e' }), e = h('div.su-f', h('label', { htmlFor: id }, nom, o.libre && h('em', t('facultatif', 'optional'))), input, dit); input.setAttribute('aria-describedby', id + 'e');
  e.input = input; e.faux = m => { dit.textContent = m; input.setAttribute('aria-invalid', 'true'); input.focus(); return null }; input.addEventListener('input', () => { dit.textContent = ''; input.removeAttribute('aria-invalid') }); return e;
}
/** Poste, entreprise, lien. `.lire()` rend les valeurs, ou null après avoir dit ce qui manque. */
export function champs(c = {}) {
  const poste = champ(t('Poste', 'Job'), c.poste, { ex: t('Conseiller de vente', 'Sales assistant') }), boite = champ(t('Entreprise', 'Company'), c.boite, { ex: 'Maison Alba' }), lien = champ(t('Lien de l’annonce', 'Link to the ad'), c.lien, { type: 'url', ex: 'https://', max: 500, libre: 1 }), e = h('div', poste, boite, lien);
  e.lire = () => { const v = f => f.input.value.trim(); if (!v(poste)) return poste.faux(t('Écrivez le poste.', 'Write the job.')); if (!v(boite)) return boite.faux(t('Écrivez l’entreprise.', 'Write the company.')); if (v(lien) && !adresse(v(lien))) return lien.faux(t('Cette adresse n’est pas valable.', 'This address is not valid.')); return { poste: v(poste), boite: v(boite), lien: adresse(v(lien)) } };
  e.poste = poste.input; e.boite = boite.input; return e;
}
/** « Avez-vous déjà postulé ? ». `.oui` : vrai si c'est envoyé. */
export function deja() {
  const e = h('div.su-f', { role: 'group', 'aria-label': t('Avez-vous déjà postulé ?', 'Have you already applied?') }), bs = [[false, t('Pas encore', 'Not yet')], [true, t('Oui, c’est envoyé', 'Yes, it is sent')]].map(([v, n]) => h('button', { type: 'button', 'aria-pressed': String(!v), onclick: () => { e.oui = v; bs.forEach((b, i) => b.setAttribute('aria-pressed', String(!!i === v))) } }, n));
  e.oui = false; e.append(h('b', t('Avez-vous déjà postulé ?', 'Have you already applied?')), h('div.su-seg', bs)); return e;
}
/** Fenêtre. `cls` : `.su-t` tiroir à droite, `.su-v` plein écran. */
export function fenetre(titre, corps, cls = '', fini) {
  const h2 = h('h2', { tabIndex: -1 }, titre), d = h('dialog.su-d' + cls, { 'aria-label': titre, onclose: () => { d.remove(); fini?.() }, onclick: e => { if (e.target === d) d.close() } }, h('div', h('div.su-dh', h2, rond('x', t('Fermer', 'Close'), () => d.close())), corps));
  document.body.append(d); d.showModal(); h2.focus({ preventScroll: true }); return d;
}
