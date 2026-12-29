/** Page « Tous les modèles » : HTML complet (seo/build.mjs et développement). gallery.js branche la recherche et les filtres. */
import { esc, INDEX, PASS, prixPass, svg, tool, url } from '../views.js';
import { NB_PREMIUM, premium } from '../premium.js';
import { LIST, STYLES, thumb, TYPES } from './list.js';
import { FAMILY } from './page-url.js';
export { PAGE } from './page-url.js';
const tt = (L, fr, en) => L ? en : fr;
/** Lien vers l'outil, avec le modèle à poser. */
export const useUrl = (type, id, L) => `${url(tool(TYPES[type].tool), L)}?modele=${id}`;
/** Types mélangés régulièrement : la page ne commence pas par quarante CV. */
export const MIXED = (() => { const n = {}, all = {}; for (const m of LIST) all[m.type] = (all[m.type] || 0) + 1; return LIST.map(m => [((n[m.type] = (n[m.type] || 0) + 1) - .5) / all[m.type], m]).sort((a, b) => a[0] - b[0]).map(x => x[1]) })();
/** Texte de l'image : le type d'abord, car beaucoup de modèles s'appellent « Affiche » ou « Smash ». */
export const altOf = (k, m, L) => L ? `${TYPES[k].n[1]} template: ${m.n[1]}` : `Modèle ${TYPES[k].n[0]} : ${m.n[0]}`;
export const hasTemplates = slug => Object.values(TYPES).some(t => t.tool === slug);
/** Modèles téléchargeables sans rien payer. */
export const GRATUITS = LIST.length - NB_PREMIUM.cv;
export const HEAD = [
  { h1: 'Tous les modèles', title: 'Modèles gratuits : CV, affiches, cartes de visite | Cutova', desc: `${LIST.length} modèles à personnaliser en ligne, dont ${GRATUITS} gratuits : CV, cartes de visite, posts Instagram, stories, affiches, flyers, invitations, diplômes. Sans compte.` },
  { h1: 'All templates', title: 'Free Templates: Resumes, Posters, Business Cards | Cutova', desc: `${LIST.length} templates to customise online, ${GRATUITS} of them free: resumes, business cards, Instagram posts, stories, posters, flyers, invitations, certificates. No account.` }
];
export const count = (n, L) => L ? `${n} template${n > 1 ? 's' : ''}` : `${n} modèle${n > 1 ? 's' : ''}`;
const card = (m, L, i) => `<a href="${esc(useUrl(m.type, m.id, L))}" data-m="${m.type}/${m.id}"><span class="g-im"><img src="${thumb(m.type, m.id, L)}" width="${TYPES[m.type].w}" height="${TYPES[m.type].h}" alt="${esc(altOf(m.type, m, L))}"${i > 7 ? ' loading="lazy"' : ''} decoding="async"></span>${premium(m.type, m.id) ? `<em class="g-pass">${PASS}<span>${tt(L, 'Pass', 'Pass')}</span></em>` : ''}<b>${esc(m.n[L])}</b><small>${TYPES[m.type].n[L]}</small></a>`;
const chips = (id, label, all, opts, L) => `<div class="g-row"><p id="l-${id}">${label}</p><div class="g-chips" id="${id}" role="group" aria-labelledby="l-${id}"><button type="button" data-v="" aria-pressed="true">${all}</button>${opts.map(([v, n]) => `<button type="button" data-v="${v}" aria-pressed="false">${n[L]}</button>`).join('')}</div></div>`;
/** Questions repliées en bas de page. */
export const FAQ = [
  [['Les modèles sont-ils gratuits ?', `${GRATUITS} modèles sur ${LIST.length} sont gratuits, sans compte ni filigrane. ${NB_PREMIUM.cv} modèles de CV font partie du Pass Cutova, à ${prixPass(0)} une seule fois : vous les essayez librement avant de payer.`],
    ['Puis-je m’en servir pour mon entreprise ?', 'Oui. Les photos viennent de Pexels et les polices sont libres : l’usage professionnel est permis. Remplacez les noms, adresses et prix, qui sont inventés.'],
    ['Qu’est-ce que je peux changer ?', 'Les textes, les couleurs, les photos, les polices et la place de chaque élément. Pour un CV, vous remplissez vos informations et vous pouvez changer de modèle sans rien réécrire.'],
    ['Quels fichiers puis-je télécharger ?', 'PDF, PNG ou JPG pour les designs, PDF et Word pour les CV, PowerPoint pour les présentations.']],
  [['Are the templates free?', `${GRATUITS} of the ${LIST.length} templates are free, with no account and no watermark. ${NB_PREMIUM.cv} resume templates are part of the Cutova Pass, ${prixPass(1)} once: you can try them freely before paying.`],
    ['Can I use them for my business?', 'Yes. Photos come from Pexels and fonts are open source: professional use is allowed. Replace the names, addresses and prices, which are made up.'],
    ['What can I change?', 'Text, colours, photos, fonts and the position of every element. For a resume, you fill in your details and can switch template without retyping anything.'],
    ['Which files can I download?', 'PDF, PNG or JPG for designs, PDF and Word for resumes, PowerPoint for presentations.']]
];
export const templatesHtml = (L, extra = '') => `<main id="main" class="gal w"><div class="g-head"><h1>${HEAD[L].h1}</h1><label class="g-q">${svg('<circle cx="11" cy="11" r="7"/><path d="m16.500 16.500 4.500 4.500"/>')}<input id="q" type="search" autocomplete="off" enterkeyhint="search" placeholder="${tt(L, 'Restaurant, mariage, étudiant…', 'Restaurant, wedding, student…')}" aria-label="${tt(L, 'Chercher un modèle', 'Search templates')}"></label></div>
${chips('types', tt(L, 'Type', 'Type'), tt(L, 'Tous', 'All'), Object.entries(TYPES).map(([k, t]) => [k, t.n]), L)}
${chips('styles', tt(L, 'Style', 'Style'), tt(L, 'Tous', 'All'), Object.entries(STYLES), L)}
<p class="g-n" id="n" role="status">${count(LIST.length, L)}</p>
<div class="g-grid" id="grid">${MIXED.map((m, i) => card(m, L, i)).join('')}</div>
<div class="g-none" id="none" hidden><p>${tt(L, 'Aucun modèle ne correspond.', 'No template matches.')}</p><button type="button" class="pill" id="reset">${tt(L, 'Tout afficher', 'Show all')}</button></div>
<p class="g-more">${Object.entries(FAMILY).map(([k, p]) => `<a href="${p[L]}">${tt(L, `Modèles ${{ cv: 'de CV', carte: 'de cartes de visite' }[k]}`, `${TYPES[k].n[1]} templates`)}</a> `).join('')}<a href="${INDEX[L]}">${tt(L, 'Voir tous les outils', 'See all tools')}</a></p>${extra}</main>`;
