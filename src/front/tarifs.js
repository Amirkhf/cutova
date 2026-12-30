/** Page « Tarifs », en français (0) et en anglais (1). Fonctions pures, lues aussi par seo/build.mjs. Les prix viennent de core/cloud/prix.ts, nulle part ailleurs. */
import { euros, PLANS } from '../core/cloud/prix.ts';
import { ACCOUNT, ASSISTANT, ASSISTANT_ON, INDEX, PASS, tool, TOOLS, url } from './views.js';
import { PAGE, TOTAL } from './templates/page-url.js';
import { NB_PREMIUM } from './premium.js';
const LIBRES = TOTAL - NB_PREMIUM.cv;

const M = euros(PLANS['30'].cents, false), A = euros(PLANS['365'].cents, false), m = euros(PLANS['30'].cents, true), a = euros(PLANS['365'].cents, true);
export const HEAD = [
  { h1: 'Tarifs', title: `Tarifs : outils gratuits, Pass à ${M} | Cutova`, description: `Les ${TOOLS.length} outils sont gratuits. Le Pass Cutova prépare la suite à votre place : ${M} pour 30 jours, payé une seule fois, sans abonnement.` },
  { h1: 'Pricing', title: `Pricing: Free Tools, Pass at ${m} | Cutova`, description: `All ${TOOLS.length} tools are free. The Cutova Pass does the rest for you: ${m} for 30 days, paid once, no subscription.` },
];
/* [image, adresse, ce que l'on fait gratuitement, ce que le Pass ajoute] ; images : scripts/pass-scenes.mjs, puis public/app/tarifs */
const outil = (slug, onglet) => L => url(tool(slug), L) + (onglet ? `?onglet=${onglet}` : '');
const SUITE = [
  ['candidature', outil('resume-builder', 'outils'), ['Un CV', 'A resume'], ['Le CV et la lettre adaptés à chaque offre, la relance et l’entretien préparé.', 'The resume and letter adapted to every job, the follow-up and interview prep.']],
  ['modeles', L => PAGE[L], [`${LIBRES} modèles`, `${LIBRES} templates`], [`${NB_PREMIUM.cv} modèles de CV et ${NB_PREMIUM.lettre} de lettre en plus.`, `${NB_PREMIUM.cv} more resume and ${NB_PREMIUM.lettre} more letter templates.`]],
  ['rapport', L => ASSISTANT[L], ['Des exemples à regarder', 'Examples to look at'], ['L’assistant IA écrit votre rapport, votre carte ou votre affiche.', 'The AI assistant writes your report, card or poster.']],
  ['portrait', outil('remove-background'), ['Un portrait sans fond', 'A portrait without its background'], ['8 portraits pro, prêts pour LinkedIn et pour le CV.', '8 professional portraits, ready for LinkedIn and your resume.']],
  ['decors', outil('remove-background'), ['Un objet sans fond', 'An item without its background'], ['9 décors, et l’annonce écrite pour vendre.', '9 scenes, and the listing written to sell it.']],
  ['fete', outil('invitation-maker', 'fete'), ['Une invitation', 'An invitation'], ['Le menu, les étiquettes, les marque-places et les remerciements assortis.', 'The matching menu, labels, place cards and thank-you cards.']],
  ['courrier', outil('cover-letter', 'outils'), ['Une lettre', 'A letter'], ['Une réclamation complète, sa relance et le dernier rappel.', 'A full complaint letter, its reminder and the final notice.']],
  ['video', outil('video-editor'), ['Un montage vidéo', 'A video edit'], ['Les sous-titres, 3 formats, 3 débuts et les couvertures.', 'Captions, 3 formats, 3 openings and the covers.']],
  ['pdf', outil('merge-pdf'), ['Des PDF réunis', 'Merged PDFs'], ['Un dossier complet, avec page de garde, sommaire et pièces manquantes signalées.', 'A complete dossier, with a cover, contents and missing documents flagged.']],
].filter(s => ASSISTANT_ON || s[0] !== 'rapport');
export const FAQ = [[
  ['Est-ce un abonnement ?', `Non. Vous payez ${M} une seule fois pour 30 jours, ou ${A} pour un an. Rien ne se renouvelle tout seul.`],
  ['Est-ce que je vois avant de payer ?', 'Oui. Cutova prépare le résultat avec votre photo, votre CV ou votre invitation, et vous le montre avec un filigrane. Pour une lettre ou une annonce, vous lisez le début.'],
  ['Y a-t-il une limite ?', 'L’IA écrit jusqu’à 200 textes par mois. Le reste est sans limite.'],
  ['Que se passe-t-il à la fin du Pass ?', 'Les outils restent gratuits et vous gardez tous les fichiers téléchargés.'],
  ['Et si le Pass ne me sert pas ?', 'Écrivez à contact@cutova.app dans les 14 jours après le paiement : vous êtes remboursé en entier.'],
], [
  ['Is it a subscription?', `No. You pay ${m} once for 30 days, or ${a} for a year. Nothing renews by itself.`],
  ['Do I see it before paying?', 'Yes. Cutova prepares the result with your photo, your resume or your invitation, and shows it with a watermark. For a letter or a listing, you read the beginning.'],
  ['Is there a limit?', 'The AI writes up to 200 texts a month. Everything else is unlimited.'],
  ['What happens when the Pass ends?', 'The tools stay free and you keep every file you downloaded.'],
  ['What if the Pass is not useful to me?', 'Write to contact@cutova.app within 14 days of paying and you get a full refund.'],
]];
const liste = l => `<ul>${l.map(x => `<li>${x}</li>`).join('')}</ul>`;
/** Image d'une suite : une scène dans la langue de la page, ou une capture. */
export const scene = (im, L) => ['courrier', 'video', 'pdf'].includes(im) ? `/app/tarifs/${im}.webp` : `/app/assistant/${L ? 'en-' : ''}${im}.webp`;
const tuile = ([im, vers, un, reste], L) => `<a class="ta-s" href="${vers(L)}"><img src="${scene(im, L)}" width="960" height="633" alt="" loading="lazy" decoding="async"><small>${L ? 'Free' : 'Gratuit'}</small><b>${un[L]}</b><small>${PASS}${L ? 'With the Pass' : 'Avec le Pass'}</small><span>${reste[L]}</span></a>`;
export const pricingHtml = (L, extra = '') => `<main id="main" class="ta w">
<h1>${L ? 'The tools are free.<br>The Pass does the rest for you.' : 'Les outils sont gratuits.<br>Le Pass fait la suite à votre place.'}</h1>
<div class="ta-p">
 <section><h2>${L ? 'Free' : 'Gratuit'}</h2><p class="ta-e">${euros(0, !!L).replace(/[.,]00/, '')}</p>${liste(L ? [`All ${TOOLS.length} tools and ${LIBRES} templates`, 'Full quality, no watermark', 'No account needed'] : [`Les ${TOOLS.length} outils et ${LIBRES} modèles`, 'En pleine qualité, sans filigrane', 'Sans compte'])}<a class="pill alt" href="${INDEX[L]}">${L ? 'Choose a tool' : 'Choisir un outil'}</a></section>
 <section class="ta-on"><h2>${PASS}${L ? 'Cutova Pass' : 'Pass Cutova'}</h2><p class="ta-e">${L ? m : M} <span>${L ? 'once, for 30 days' : 'une fois, pour 30 jours'}</span></p>${liste(L ? ['The resume and letter adapted to every job, and interview prep', `${NB_PREMIUM.cv} resume and ${NB_PREMIUM.lettre} letter templates only with the Pass`, ...(ASSISTANT_ON ? ['The AI assistant: report, business card, poster'] : []), '9 scenes to sell, 8 professional portraits', 'The whole party to match your invitation', '3 complaint letters, up to the final notice', '3 video formats, 3 openings and captions', 'The PDF dossier in order, missing documents flagged', '5 GB instead of 100 MB, and editing of shared projects', `Or ${a} for a whole year`] : ['Le CV et la lettre adaptés à chaque offre, et l’entretien', `${NB_PREMIUM.cv} modèles de CV et ${NB_PREMIUM.lettre} de lettre réservés`, ...(ASSISTANT_ON ? ['L’assistant IA : rapport, carte de visite, affiche'] : []), '9 décors pour vendre, 8 portraits pro', 'Toute la fête assortie à votre invitation', '3 courriers de réclamation, jusqu’au dernier rappel', '3 formats vidéo, 3 débuts et les sous-titres', 'Le dossier PDF rangé, pièces manquantes signalées', '5 Go au lieu de 100 Mo, et la modification des projets partagés', `Ou ${A} pour un an entier`])}<a class="pill" href="${ACCOUNT[L]}?vue=pass">${L ? 'Get the Pass' : 'Prendre le Pass'}</a><p class="ta-n">${L ? 'Paid once. No subscription. Refunded within 14 days.' : 'Payé une seule fois. Pas d’abonnement. Remboursé sous 14 jours.'}</p></section>
</div>
<h2 class="ta-h">${L ? 'You make one. Cutova makes the rest.' : 'Vous en faites un. Cutova fait le reste.'}</h2>
<div class="ta-g">${SUITE.map(s => tuile(s, L)).join('')}</div>${extra}</main>`;
