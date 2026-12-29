/**
 * Pages de modèles par type (« Modèles de CV », « Modèles de cartes de visite ») : HTML complet, lu par seo/build.mjs et en développement.
 * Chaque modèle est rangé une seule fois, selon le métier ou le besoin. Vérifié par tests/unit/templates.test.ts.
 */
import { esc, tool, url } from '../views.js';
import { LIST, thumb, TYPES } from './list.js';
import { HEAD, useUrl } from './page.js';
import { FAMILY, PAGE } from './page-url.js';
const N = k => LIST.filter(m => m.type === k).length;

/** `groups` : [identifiant de la section, [titre fr, en], modèles]. `alt` : début du texte des images. Les autres textes sont en [fr, en]. */
export const FAMILIES = {
  cv: {
    h1: ['Modèles de CV gratuits', 'Free resume templates'],
    lead: ['Choisissez, remplissez, téléchargez en PDF ou en Word. Sans compte.', 'Pick one, fill it in, download as PDF or Word. No account.'],
    title: [`${N('cv')} modèles de CV gratuits, à remplir, en PDF ou Word`, `${N('cv')} Free Resume Templates, PDF and Word`],
    desc: ['Modèles de CV simples, étudiants, sans expérience ou originaux, avec ou sans photo. Remplissez en ligne, puis téléchargez en PDF ou Word, sans compte.', 'Simple, student, no-experience or creative resume templates, with or without a photo. Fill in online, then download as PDF or Word. No account.'],
    cta: ['Commencer mon CV', 'Start my resume'], alt: ['Modèle de CV', 'Resume template'],
    groups: [
      ['simple', ['CV simple', 'Simple'], ['14', '1', 'nordique', '0', '4', '6', '3', 'equilibre']],
      ['etudiant', ['CV étudiant, stage et sans expérience', 'Student, internship and no experience'], ['premier', 'stagiaire', 'campus', 'alternance', 'soleil']],
      ['vente', ['CV vente, accueil et restauration', 'Sales, customer service and restaurants'], ['boutique', 'ruban', 'metro', 'bistro', 'galerie', 'medaillon']],
      ['sante', ['CV santé, beauté et petite enfance', 'Health, beauty and childcare'], ['clinique', 'arche', 'lavande', 'rose', '5']],
      ['technique', ['CV bâtiment, technique et transport', 'Construction, technical and transport'], ['chantier', 'atelier', 'ingenieur', 'trio', 'express']],
      ['informatique', ['CV informatique', 'Tech'], ['terminal', 'code', 'cartes', 'diagonale', 'pixel']],
      ['cadre', ['CV cadre, droit et enseignement', 'Management, law and teaching'], ['direction', 'cadre', 'lettres', 'signature']],
      ['original', ['CV original et créatif', 'Creative'], ['affiche', 'bloc', 'festival', 'vinyle', 'gazette', 'horizon', 'jardin', 'papier']]
    ],
    faq: [
      [['Quel modèle de CV choisir ?', 'Un modèle simple convient presque partout. Prenez un modèle original si votre métier est créatif. Dans tous les cas, vous pouvez changer de modèle plus tard : votre texte reste en place.'],
        ['Quel CV faire quand on n’a pas d’expérience ?', 'Partez de « Premier emploi » ou de « Cahier ». Mettez la formation en premier, puis ce que vous avez vraiment fait : stage, bénévolat, club, garde d’enfants, projet scolaire.'],
        ['Peut-on télécharger le CV en Word ?', 'Oui. Cliquez sur « Télécharger », puis « Word » pour continuer dans votre logiciel. Les formes ajoutées n’y sont pas : pour envoyer le CV, le PDF est plus sûr.'],
        ['Comment faire un CV sans photo ?', 'Dans « Mes infos », décochez « Photo sur le CV ». Le modèle « Texte pur » n’en a pas du tout. La photo n’est pas obligatoire.'],
        ['Quel modèle passe le mieux dans les logiciels de tri ?', 'Le plus simple : « Texte pur ». Tous les PDF contiennent du vrai texte, mais aucun outil ne peut garantir qu’un CV sera retenu.']],
      [['Which resume template should I choose?', 'A simple one suits almost any job. Pick a creative one if your work is creative. You can switch later: your text stays in place.'],
        ['What if I have no experience?', 'Start from “First job” or “Notebook”. Put your education first, then what you have really done: internship, volunteering, clubs, babysitting, school projects.'],
        ['Can I download the resume as Word?', 'Yes. Click “Download”, then “Word” to carry on in your own software. Added shapes are not included: to send your resume, the PDF is safer.'],
        ['How do I make a resume without a photo?', 'Under “My details”, untick the photo. The “Plain text” template has none at all.'],
        ['Which template is easiest for applicant tracking systems?', 'The simplest: “Plain text”. Every PDF contains real text, but no tool can guarantee that a resume will be selected.']]
    ]
  },
  carte: {
    h1: ['Modèles de cartes de visite gratuits', 'Free business card templates'],
    lead: ['Recto et verso, à vos couleurs. PDF à imprimer, sans compte.', 'Front and back, in your colours. Print-ready PDF, no account.'],
    title: ['Modèles de cartes de visite gratuits à imprimer', `${N('carte')} Free Business Card Templates to Print`],
    desc: ['Modèles de cartes de visite recto verso à modifier en ligne : coiffeur, artisan, restaurant, avocat, photographe. PDF de 85 × 55 mm, sans compte.', 'Two-sided business card templates to edit online: barber, electrician, restaurant, lawyer, photographer. 85 × 55 mm PDF, no account.'],
    cta: ['Commencer ma carte', 'Start my card'], alt: ['Modèle de carte de visite', 'Business card template'],
    groups: [
      ['artisan', ['Artisan, bâtiment et immobilier', 'Trades, building and real estate'], ['eclair', 'plan', 'parvis']],
      ['beaute', ['Coiffeur, beauté et bien-être', 'Hair, beauty and wellness'], ['barbier', 'ondine', 'souffle', 'axe', 'coach']],
      ['restaurant', ['Restaurant, café et boulangerie', 'Restaurant, café and bakery'], ['nappe', 'cafe', 'fournil', 'gatsby']],
      ['fleuriste', ['Fleuriste, jardin et boutique', 'Florist, garden and shop'], ['orchidee', 'cartesombre', 'sauge']],
      ['bureau', ['Avocat, conseil et informatique', 'Law, consulting and tech'], ['carteclaire', 'maitre', 'code']],
      ['creatif', ['Photographe, musique et création', 'Photography, music and design'], ['focale', 'formes', 'sillon', 'geant']]
    ],
    faq: [
      [['Quelle est la taille d’une carte de visite ?', 'Le format courant en France est de 85 × 55 mm, soit 8,5 × 5,5 cm. Tous ces modèles l’ont déjà.'],
        ['Que mettre sur une carte de visite ?', 'Votre nom, votre métier, un téléphone et une adresse e-mail ou un site. Ajoutez votre ville si vous recevez des clients. Moins il y a de texte, mieux la carte se lit.'],
        ['Comment ajouter un code QR ?', 'Dans l’outil, ouvrez « Éléments », puis « Code QR ». Tapez votre site ou votre page Instagram et placez-le au verso. Essayez-le avec votre téléphone avant d’imprimer.'],
        ['Comment imprimer mes cartes ?', 'Téléchargez le PDF : la première page est le recto, la deuxième le verso. Chez vous, imprimez en « taille réelle » sur un papier épais. Pour un grand nombre, un imprimeur est plus pratique : le PDF est au format fini, sans marge de coupe, dites-le-lui.']],
      [['What size is a business card?', 'These templates are 85 × 55 mm, the common European size. US cards are usually 3.5 × 2 inches, slightly wider and less tall.'],
        ['What should a business card say?', 'Your name, your job, a phone number and an email address or website. Add your town if clients come to you. The less text, the easier it is to read.'],
        ['How do I add a QR code?', 'In the tool, open “Elements”, then “QR code”. Type your website or Instagram page and place it on the back. Try it with your phone before printing.'],
        ['How do I print my cards?', 'Download the PDF: page one is the front, page two the back. At home, print at “actual size” on thick paper. For large numbers a print shop is easier: the PDF is at final size with no bleed, so let them know.']]
    ]
  }
};
const byId = (k, id) => LIST.find(m => m.type === k && m.id === id);
export const familyName = (k, L) => FAMILIES[k].h1[L];
export const familyHtml = (k, L, extra = '') => {
  const f = FAMILIES[k], t = TYPES[k]; let n = 0;
  return `<main id="main" class="gal fam w"><div class="g-head"><div><h1>${f.h1[L]}</h1><p class="g-lead">${f.lead[L]}</p></div><a class="pill" href="${url(tool(t.tool), L)}">${f.cta[L]}</a></div>
<nav class="g-chips" aria-label="${L ? 'Categories' : 'Catégories'}">${f.groups.map(([id, h]) => `<a href="#${id}">${h[L].replace(/^CV (?!simple|original)/, '').replace(/^./, c => c.toUpperCase())}</a>`).join('')}</nav>
${f.groups.map(([id, h, ids]) => `<section id="${id}"><h2>${h[L]}</h2><div class="g-grid" data-t="${k}">${ids.map(x => { const m = byId(k, x); return `<a href="${esc(useUrl(k, x, L))}"><span class="g-im"><img src="${thumb(k, x, L)}" width="${t.w}" height="${t.h}" alt="${esc(`${f.alt[L]} ${m.n[L]}`)}"${n++ > 7 ? ' loading="lazy"' : ''} decoding="async"></span><b>${esc(m.n[L])}</b></a>` }).join('')}</div></section>`).join('\n')}
<p class="g-more"><a href="${PAGE[L]}">${HEAD[L].h1}</a>${Object.keys(FAMILY).filter(x => x !== k).map(x => ` <a href="${FAMILY[x][L]}">${familyName(x, L)}</a>`).join('')}</p>${extra}</main>`;
};
