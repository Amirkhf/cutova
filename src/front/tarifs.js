/** Page « Tarifs », en français (0) et en anglais (1). Fonctions pures, lues aussi par seo/build.mjs. Les prix viennent de core/cloud/prix.ts, nulle part ailleurs. */
import { euros, PLANS } from '../core/cloud/prix.ts';
import { ACCOUNT, INDEX, PASS, tool, TOOLS, url } from './views.js';
import { TOTAL } from './templates/page-url.js';
import { NB_PREMIUM } from './premium.js';
const LIBRES = TOTAL - NB_PREMIUM.cv;

const M = euros(PLANS['30'].cents, false), A = euros(PLANS['365'].cents, false), m = euros(PLANS['30'].cents, true), a = euros(PLANS['365'].cents, true);
export const HEAD = [
  { h1: 'Tarifs', title: `Tarifs : outils gratuits, Pass à ${M} | Cutova`, description: `Les ${TOOLS.length} outils sont gratuits. Le Pass Cutova prépare la suite à votre place : ${M} pour 30 jours, payé une seule fois, sans abonnement.` },
  { h1: 'Pricing', title: `Pricing: Free Tools, Pass at ${m} | Cutova`, description: `All ${TOOLS.length} tools are free. The Cutova Pass does the rest for you: ${m} for 30 days, paid once, no subscription.` },
];
/* [image, outil, ce que l'on fait gratuitement, ce que le Pass ajoute, onglet ouvert] */
const SUITE = [
  ['photo', 'remove-background', ['Le fond d’une photo enlevé', 'A photo without its background'], ['L’objet dans 5 décors, et l’annonce écrite.', 'The item in 5 scenes, and its listing written.']],
  ['fete', 'invitation-maker', ['Une invitation', 'An invitation'], ['Le menu, les étiquettes, les marque-places et les remerciements assortis.', 'The matching menu, labels, place cards and thank-you cards.'], 'fete'],
  ['cv', 'resume-builder', ['Un CV', 'A resume'], ['Le CV adapté à l’offre, la lettre, la relance et les questions d’entretien.', 'The resume tailored to the ad, the letter, the follow-up and the interview questions.'], 'outils'],
  ['courrier', 'cover-letter', ['Une lettre', 'A letter'], ['Une réclamation complète, sa relance et le dernier rappel.', 'A full complaint letter, its reminder and the final notice.'], 'outils'],
  ['video', 'video-editor', ['Un montage vidéo', 'A video edit'], ['Les sous-titres, 3 formats, 3 débuts et les couvertures.', 'Captions, 3 formats, 3 openings and the covers.']],
  ['pdf', 'merge-pdf', ['Des PDF réunis', 'Merged PDFs'], ['Un dossier complet, avec page de garde, sommaire et pièces manquantes signalées.', 'A complete dossier, with a cover, contents and missing documents flagged.']],
];
export const FAQ = [[
  ['Est-ce un abonnement ?', `Non. Vous payez ${M} une seule fois pour 30 jours, ou ${A} pour un an. Rien ne se renouvelle tout seul.`],
  ['Est-ce que je vois avant de payer ?', 'Oui. Cutova prépare le résultat avec votre photo, votre CV ou votre invitation, et vous le montre avec un filigrane. Pour une lettre ou une annonce, vous lisez le début.'],
  ['Que se passe-t-il à la fin du Pass ?', 'Les outils restent gratuits et vous gardez tous les fichiers téléchargés.'],
  ['Et si le Pass ne me sert pas ?', 'Écrivez à contact@cutova.app dans les 14 jours après le paiement : vous êtes remboursé en entier.'],
], [
  ['Is it a subscription?', `No. You pay ${m} once for 30 days, or ${a} for a year. Nothing renews by itself.`],
  ['Do I see it before paying?', 'Yes. Cutova prepares the result with your photo, your resume or your invitation, and shows it with a watermark. For a letter or a listing, you read the beginning.'],
  ['What happens when the Pass ends?', 'The tools stay free and you keep every file you downloaded.'],
  ['What if the Pass is not useful to me?', 'Write to contact@cutova.app within 14 days of paying and you get a full refund.'],
]];
const liste = l => `<ul>${l.map(x => `<li>${x}</li>`).join('')}</ul>`;
const tuile = ([im, slug, un, reste, onglet], L) => `<a class="ta-s" href="${url(tool(slug), L)}${onglet ? `?onglet=${onglet}` : ''}"><img src="/app/tarifs/${im}.webp" width="1092" height="720" alt="" loading="lazy" decoding="async"><small>${L ? 'Free' : 'Gratuit'}</small><b>${un[L]}</b><small>${PASS}${L ? 'With the Pass' : 'Avec le Pass'}</small><span>${reste[L]}</span></a>`;
export const pricingHtml = (L, extra = '') => `<main id="main" class="ta w">
<h1>${L ? 'The tools are free.<br>The Pass does the rest for you.' : 'Les outils sont gratuits.<br>Le Pass fait la suite à votre place.'}</h1>
<div class="ta-p">
 <section><h2>${L ? 'Free' : 'Gratuit'}</h2><p class="ta-e">${euros(0, !!L).replace(/[.,]00/, '')}</p>${liste(L ? [`All ${TOOLS.length} tools and ${LIBRES} templates`, 'Full quality, no watermark', 'No account needed'] : [`Les ${TOOLS.length} outils et ${LIBRES} modèles`, 'En pleine qualité, sans filigrane', 'Sans compte'])}<a class="pill alt" href="${INDEX[L]}">${L ? 'Choose a tool' : 'Choisir un outil'}</a></section>
 <section class="ta-on"><h2>${PASS}${L ? 'Cutova Pass' : 'Pass Cutova'}</h2><p class="ta-e">${L ? m : M} <span>${L ? 'once, for 30 days' : 'une fois, pour 30 jours'}</span></p>${liste(L ? ['5 selling photos, with the listing written', 'The whole party to match your invitation', 'The resume tailored to the ad, the letter and interview prep', '3 complaint letters, up to the final notice', '3 video formats, 3 openings and captions', 'The PDF dossier in order, missing documents flagged', '5 GB instead of 100 MB, and editing of shared projects', `Or ${a} for a whole year`] : ['5 photos de vente, avec l’annonce écrite', 'Toute la fête assortie à votre invitation', 'Le CV adapté à l’offre, la lettre et l’entretien', '3 courriers de réclamation, jusqu’au dernier rappel', '3 formats vidéo, 3 débuts et les sous-titres', 'Le dossier PDF rangé, pièces manquantes signalées', '5 Go au lieu de 100 Mo, et la modification des projets partagés', `Ou ${A} pour un an entier`])}<a class="pill" href="${ACCOUNT[L]}?vue=pass">${L ? 'Get the Pass' : 'Prendre le Pass'}</a><p class="ta-n">${L ? 'Paid once. No subscription. Refunded within 14 days.' : 'Payé une seule fois. Pas d’abonnement. Remboursé sous 14 jours.'}</p></section>
</div>
<h2 class="ta-h">${L ? 'You make one. Cutova makes the rest.' : 'Vous en faites un. Cutova fait le reste.'}</h2>
<div class="ta-g">${SUITE.map(s => tuile(s, L)).join('')}</div>${extra}</main>`;
