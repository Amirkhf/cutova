/** Page « Assistant », en français (0) et en anglais (1). Fonctions pures, lues aussi par seo/build.mjs. assistant.js la rend vivante. */
import { ASSISTANT, PASS, prixPass, svg } from '../views.js';
const tt = (L, fr, en) => L ? en : fr;
export { ASSISTANT };
export const HEAD = [
  { h1: 'Que voulez-vous créer ?', title: 'Assistant IA : rapport, CV, carte de visite, photo | Cutova', description: 'Dites ce qu’il vous faut en une phrase. L’assistant de Cutova prépare un rapport de stage, un CV, une carte de visite, une affiche ou une photo sans fond.' },
  { h1: 'What do you want to make?', title: 'AI Assistant: Reports, Resumes, Cards, Photos | Cutova', description: 'Say what you need in one sentence. The Cutova assistant prepares an internship report, a resume, a business card, a poster or a cut-out photo.' },
];
/** [image, nom, début de phrase posé dans la zone, exemple de demande] */
export const SORTES = [
  ['photo', ['Photo', 'Photo'], ['Enlève le fond de ma photo et mets-la sur ', 'Remove the background and put my photo on '], ['Mets mes baskets sur du marbre.', 'Put my trainers on marble.']],
  ['rapport', ['Rapport de stage', 'Report'], ['Un rapport de stage de ', 'An internship report for '], ['Mon rapport de stage de 3e dans une boulangerie.', 'My work experience report from a bakery.']],
  ['cv', ['CV', 'Resume'], ['Mon CV : je suis ', 'My resume: I am '], ['Mon CV : je suis serveuse à Lille depuis quatre ans.', 'My resume: I have been a waitress in Leeds for four years.']],
  ['carte', ['Carte de visite', 'Business card'], ['Une carte de visite pour ', 'A business card for '], ['Une carte de visite pour Léa, fleuriste à Nantes.', 'A business card for Lea, a florist in Bristol.']],
  ['affiche', ['Affiche', 'Poster'], ['Une affiche pour ', 'A poster for '], ['Une affiche pour le vide-grenier de l’école, le 14 juin.', 'A poster for the school sale on 14 June.']],
  ['lettre', ['Lettre', 'Letter'], ['Une lettre pour ', 'A letter to '], ['Une lettre pour un stage chez un vétérinaire.', 'A letter asking for a placement with a vet.']],
];
export const FAQ = [[
  ['L’assistant est-il gratuit ?', `Il fait partie du Pass Cutova : ${prixPass(0)} une seule fois pour 30 jours, sans abonnement. Les exemples se regardent librement, et tous les outils du site restent gratuits.`],
  ['Combien de demandes puis-je faire ?', 'Jusqu’à 200 textes écrits par l’IA par mois, tous outils réunis. Les photos ne comptent pas.'],
  ['Mes photos sont-elles envoyées ?', 'Non. Le fond est enlevé sur votre appareil. Seul le texte de votre demande est envoyé à l’IA, sans votre téléphone, votre e-mail ni votre adresse.'],
  ['Puis-je modifier le résultat ?', 'Oui, tout. Chaque document s’ouvre dans l’éditeur de Cutova : textes, couleurs, polices et photos.'],
  ['L’IA peut-elle se tromper ?', 'Oui. Relisez avant d’envoyer ou d’imprimer. Ce qu’elle ne sait pas est laissé entre crochets, à remplir par vous.'],
], [
  ['Is the assistant free?', `It is part of the Cutova Pass: ${prixPass(1)} once for 30 days, no subscription. The examples are free to look at, and every tool on the site stays free.`],
  ['How many requests can I make?', 'Up to 200 AI-written texts a month, across all tools. Photos do not count.'],
  ['Are my photos sent anywhere?', 'No. The background is removed on your device. Only the text of your request is sent to the AI, without your phone number, email or address.'],
  ['Can I edit the result?', 'Yes, all of it. Each document opens in the Cutova editor: text, colours, fonts and photos.'],
  ['Can the AI be wrong?', 'Yes. Read it before you send or print. What it does not know is left in brackets for you to fill in.'],
]];
export const assistantHtml = (L, extra = '') => `<main id="main" class="as w">
<p class="as-p">${PASS}${tt(L, 'Assistant du Pass Cutova', 'Cutova Pass assistant')}</p><h1>${HEAD[L].h1.replace("voulez-vous", "<span>voulez-vous</span>")}</h1>
<div class="as-t" role="group" aria-label="${tt(L, 'Commencer par', 'Start with')}">${SORTES.map(([k, n]) => `<button type="button" data-k="${k}"><img src="/app/assistant/${L ? 'en-' : ''}${k}.webp" width="480" height="360" alt="" decoding="async"><b>${n[L]}</b></button>`).join('')}</div>
<form class="as-q" id="demande"><textarea id="dq" rows="2" maxlength="1500" aria-label="${tt(L, 'Votre demande', 'Your request')}" placeholder="${tt(L, 'Dites-le avec vos mots : « une carte de visite pour… »', 'Say it in your own words: “a business card for…”')}"></textarea><div><button type="button" id="joindre" class="as-b">${svg('<path d="M12 5v14M5 12h14"/>')}<span>${tt(L, 'Ajouter une photo', 'Add a photo')}</span></button><span id="jointe" hidden></span><button class="as-go" id="envoyer">${tt(L, 'Créer', 'Create')}${svg('<path d="M5 12h14M13 6l6 6-6 6"/>')}</button></div></form>
<div id="rendu" aria-live="polite"></div>
<section id="passe" hidden><h2>${tt(L, 'Vos dernières demandes', 'Your latest requests')}</h2><div></div></section>
<h2 class="as-h">${tt(L, 'Demandé en une phrase', 'Asked for in one sentence')}</h2>
<div class="as-e">${SORTES.map(([k, n, , ex]) => `<button type="button" data-ex="${k}"><img src="/app/assistant/${L ? 'en-' : ''}${k}.webp" width="960" height="720" alt="${n[L]}" loading="lazy" decoding="async"><q>${ex[L]}</q></button>`).join('')}</div>${extra}</main>`;
