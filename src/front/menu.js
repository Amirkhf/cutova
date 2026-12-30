/** Contenu du menu de l'en-tête : une carte par famille d'outils, avec un nom court, une vignette et une phrase d'aperçu. */
import { euros, PLANS } from '../core/cloud/prix.ts';
import { ASSISTANT, C, imgSrc, INDEX, nm, PRICING, PASS, svg, tool, url } from './views.js';

// slug anglais : [nom court fr, phrase fr, nom court en, phrase en]
export const INFO = {
  'remove-background': ['Supprimer le fond', 'Un PNG transparent en quelques secondes.', 'Remove background', 'A transparent PNG in a few seconds.'],
  'enhance-photo': ['Améliorer', 'Lumière, couleurs et netteté, à la main ou en un clic.', 'Enhance', 'Light, color and sharpness, by hand or in one click.'],
  'blur-photo': ['Flouter une zone', 'Cachez une plaque, un visage ou une adresse.', 'Blur an area', 'Hide a license plate, a face or an address.'],
  'upscale-image': ['Agrandir', 'Jusqu’à 4 fois plus grand, avec des bords nets.', 'Upscale', 'Up to 4 times larger, with crisp edges.'],
  'compress-image': ['Compresser', 'Choisissez un poids en Ko, la photo passe juste en dessous.', 'Compress', 'Pick a size in KB, the photo lands just under it.'],
  'convert-image': ['Convertir', 'JPG, PNG ou WebP, plusieurs images à la fois.', 'Convert', 'JPG, PNG or WebP, several images at once.'],
  'add-text-to-photo': ['Texte et prix', 'Un prix, une taille ou un badge sur votre produit.', 'Text and price', 'A price, a size or a badge on your product.'],
  'photo-measurements': ['Photo avec mesures', 'La longueur et la hauteur, écrites sur la photo.', 'Measurements', 'Length and height, written on the photo.'],
  'coloring-page': ['Photo à colorier', 'Votre photo devient un dessin à imprimer.', 'Coloring page', 'Your photo becomes a drawing to print.'],
  'transparent-logo': ['Logo transparent', 'Retirez le fond d’un logo, recadré au plus près.', 'Transparent logo', 'Remove a logo’s background, tightly cropped.'],
  'merge-pdf': ['Fusionner', 'Plusieurs PDF et images dans un seul fichier.', 'Merge', 'Several PDFs and images in a single file.'],
  'split-pdf': ['Diviser', 'Gardez les pages utiles ou séparez-les toutes.', 'Split', 'Keep the pages you need or separate them all.'],
  'organize-pdf': ['Tourner et trier', 'Remettez les pages à l’endroit et dans l’ordre.', 'Rotate and sort', 'Turn pages upright and put them in order.'],
  'watermark-pdf': ['Filigrane', '« Copie » en travers des pages, et leur numéro.', 'Watermark', '“Copy” across the pages, and page numbers.'],
  'sign-pdf': ['Signer', 'Dessinez votre signature et placez-la sur la page.', 'Sign', 'Draw your signature and place it on the page.'],
  'edit-pdf': ['Écrire dessus', 'Remplissez un formulaire ou ajoutez une note.', 'Write on it', 'Fill in a form or add a note.'],
  'protect-pdf': ['Protéger', 'Sans le mot de passe, le fichier ne s’ouvre pas.', 'Protect', 'Without the password, the file won’t open.'],
  'unlock-pdf': ['Déverrouiller', 'Gardez une copie qui s’ouvre sans mot de passe.', 'Unlock', 'Keep a copy that opens without a password.'],
  'compress-pdf': ['Compresser', 'Un fichier plus léger, sans toucher au texte.', 'Compress', 'A lighter file, with the text left untouched.'],
  'pdf-to-word': ['PDF en Word', 'Texte, titres et tableaux dans un document modifiable.', 'PDF to Word', 'Text, headings and tables in an editable document.'],
  'pdf-to-jpg': ['PDF en JPG', 'Chaque page devient une image.', 'PDF to JPG', 'Every page becomes an image.'],
  'jpg-to-pdf': ['JPG en PDF', 'Vos photos dans un seul PDF, une par page.', 'JPG to PDF', 'Your photos in a single PDF, one per page.'],
  'resume-builder': ['CV', 'Choisissez un modèle, écrivez, ajoutez votre photo.', 'Resume', 'Pick a template, write, add your photo.'],
  'cover-letter': ['Lettre de motivation', 'Bien présentée et assortie à votre CV.', 'Cover letter', 'Well laid out and matching your resume.'],
  'profile-photo': ['Photo de profil', 'Votre visage au bon format, CV ou LinkedIn.', 'Profile photo', 'Your face at the right size, resume or LinkedIn.'],
  'write-document': ['Rapport', 'De vraies pages A4 avec un sommaire automatique.', 'Report', 'Real A4 pages with an automatic table of contents.'],
  'invoice-generator': ['Facture et devis', 'Avec ou sans TVA, les totaux se calculent.', 'Invoice and quote', 'With or without VAT, totals add themselves up.'],
  'transparent-signature': ['Signature sans fond', 'Photographiez-la, collez-la dans vos documents.', 'Clear signature', 'Take a photo of it, paste it into your documents.'],
  'instagram-post-maker': ['Post Instagram', 'Un modèle carré ou portrait, avec vos photos.', 'Instagram post', 'A square or portrait template, with your photos.'],
  'story-maker': ['Story', 'Pour Instagram, TikTok, Facebook ou WhatsApp.', 'Story', 'For Instagram, TikTok, Facebook or WhatsApp.'],
  'tiktok-cover-maker': ['Couverture TikTok', 'Un titre lisible entre les boutons.', 'TikTok cover', 'A title that stays readable between the buttons.'],
  'snapchat-story-maker': ['Story Snapchat', 'Une image verticale avec photo, texte et formes.', 'Snapchat story', 'A vertical image with photo, text and shapes.'],
  'pinterest-pin-maker': ['Épingle Pinterest', 'Pour une recette, un tutoriel ou un produit.', 'Pinterest pin', 'For a recipe, a tutorial or a product.'],
  'facebook-post-maker': ['Post Facebook', 'Un événement, une promotion ou une nouvelle.', 'Facebook post', 'An event, a promotion or some news.'],
  'poster-maker': ['Affiche', 'Un modèle A4 à changer, en PDF ou en PNG.', 'Poster', 'An A4 template to edit, as PDF or PNG.'],
  'flyer-maker': ['Flyer', 'Un format A5 pour un événement ou une ouverture.', 'Flyer', 'A5 size, for an event or an opening.'],
  'invitation-maker': ['Invitation', 'Anniversaire, mariage ou fête.', 'Invitation', 'Birthday, wedding or party.'],
  'certificate-maker': ['Diplôme', 'Seul ou en série, à partir d’une liste de noms.', 'Certificate', 'One, or a whole series from a list of names.'],
  'business-card-maker': ['Carte de visite', 'Au format 85 × 55 mm, prête à imprimer.', 'Business card', '85 × 55 mm, ready to print.'],
  'presentation-maker': ['Présentation', 'En plein écran, en PDF ou en PowerPoint.', 'Presentation', 'Full screen, as PDF or PowerPoint.'],
  'chart-maker': ['Graphique', 'Collez vos chiffres, obtenez un graphique clair.', 'Chart', 'Paste your numbers, get a clear chart.'],
  'qr-code-generator': ['Code QR', 'Site, Wi-Fi, contact : il n’expire jamais.', 'QR code', 'Website, Wi-Fi, contact: it never expires.'],
  'youtube-thumbnail-maker': ['Miniature YouTube', 'Un gros titre et votre photo détourée.', 'YouTube thumbnail', 'A big title and your cut-out photo.'],
  'youtube-banner-maker': ['Bannière YouTube', 'Le texte reste visible sur tous les écrans.', 'YouTube banner', 'The text stays visible on every screen.'],
  'linkedin-banner-maker': ['Bannière LinkedIn', 'L’image de fond de votre profil.', 'LinkedIn banner', 'The background image of your profile.'],
  'video-editor': ['Montage', 'Vidéos, photos, titres, musique et voix.', 'Editor', 'Videos, photos, titles, music and voice.'],
  'trim-video': ['Couper', 'Gardez ou enlevez un passage, changez la vitesse.', 'Trim', 'Keep or remove a part, change the speed.'],
  'teleprompter': ['Téléprompteur', 'Lisez votre texte en regardant la caméra.', 'Teleprompter', 'Read your script while looking at the camera.'],
  'job-tracker': ['Mes candidatures', 'Ce qui est envoyé, et qui relancer.', 'Job tracker', 'What you sent, and who to follow up with.'],
  'remove-silences': ['Couper les silences', 'Les blancs sont trouvés et coupés tout seuls.', 'Remove silences', 'Silences are found and cut for you.'],
  'vertical-video': ['Vidéo verticale', 'Le bon cadre pour TikTok, Reels et Shorts.', 'Vertical video', 'The right frame for TikTok, Reels and Shorts.'],
  'add-subtitles': ['Sous-titres', 'Écrits au bon moment, incrustés dans la vidéo.', 'Subtitles', 'Timed right, burned into the video.'],
  'compress-video': ['Compresser', 'Assez légère pour un message ou un mail.', 'Compress', 'Light enough for a message or an email.'],
  'video-to-gif': ['Vidéo en GIF', 'Quelques secondes en image animée.', 'Video to GIF', 'A few seconds as an animated image.'],
  'extract-audio': ['Extraire le son', 'En entier ou sur un passage.', 'Extract audio', 'The whole track or just a part.'],
};
const IDS = ['image', 'pdf', 'doc', 'design', 'video'];
const best = c => c.g[c.best[0]][1 + c.best[1]][3];
const thumb = (s, L) => `<img class="m-ic" src="${imgSrc(s, L)}" width="54" height="38" alt="" decoding="async">`;
const groups = (c, L) => c.g.map(([h, ...t]) => `<div class="g"><p>${h[L]}</p>${t.map(x => `<a href="${url(x, L)}" data-s="${x[3]}">${thumb(x[3], L)}<span>${INFO[x[3]][L * 2]}</span></a>`).join('')}</div>`).join('');

/** Aperçu de l'outil survolé, en bas du volet. */
export const preview = (s, L) => `<img src="${imgSrc(s, L)}" width="546" height="330" alt=""><span>${INFO[s][L * 2 + 1]}</span>`;
/** Familles où l'on arrive avec un fichier : [types, « Déposez… » fr, en]. */
export const DEPOT = { 0: ['image/*', 'Déposez une photo', 'Drop a photo'], 1: ['application/pdf,image/*', 'Déposez un PDF', 'Drop a PDF'], 4: ['video/*', 'Déposez une vidéo', 'Drop a video'] };
const PIN = svg('<path d="M9 4h6l-1 6 3 3H7l3-3-1-6ZM12 13v7"/>');
/** Grand écran : le volet d'une famille. `pin` : reste ouvert, ou null quand la page ne laisse pas la place. */
export const card = (k, L, pin) => {
  const c = C[k], n = c.g.reduce((a, g) => a + g.length - 1, 0), d = DEPOT[k];
  return `<div class="vo"><div class="vo-t"><h2>${c.n[L]}</h2>${pin === null ? '' : `<button type="button" id="pin" aria-pressed="${pin}" title="${L ? 'Keep open' : 'Garder ouvert'}" aria-label="${L ? 'Keep open' : 'Garder ouvert'}">${PIN}</button>`}</div>`
    + (d ? `<div class="vo-d"><b>${d[1 + L]}</b><button type="button">${L ? 'Choose' : 'Choisir'}</button></div>` : '')
    + `<div class="vo-l">${c.g.map(([h, ...t]) => `<p>${h[L]}</p>${t.map(x => `<a href="${url(x, L)}" data-s="${x[3]}">${INFO[x[3]][L * 2]}</a>`).join('')}`).join('')}</div>`
    + `<a class="vo-a" href="${INDEX[L]}#${IDS[k]}">${L ? `See all ${n} tools` : `Voir les ${n} outils`}</a><div class="vo-p" aria-hidden="true">${preview(best(c), L)}</div></div>`;
};
/** Un fichier est là : les outils qui le prennent. */
export const avec = (k, L, nom, slugs) => `<div class="vo"><div class="vo-t"><h2>${L ? 'What next?' : 'Que voulez-vous faire ?'}</h2></div><p class="vo-f"></p><div class="vo-l">${slugs.map(s => `<button type="button" data-s="${s}">${INFO[s][L * 2]}</button>`).join('')}</div><button type="button" class="vo-a" data-non>${L ? 'Use another file' : 'Prendre un autre fichier'}</button><div class="vo-p" aria-hidden="true">${preview(slugs[0], L)}</div></div>`;
/** Téléphone : toutes les familles, à déplier. */
export const list = L => `<div class="w">${C.map(c => `<details name="m"><summary>${thumb(best(c), L)}${c.n[L]}${svg('<path d="m9 5 7 7-7 7"/>')}</summary>${groups(c, L)}</details>`).join('')}<a class="m-prix" href="${ASSISTANT[L]}"><em>${L ? 'AI assistant' : 'Assistant IA'}</em></a><a class="m-prix" href="${PRICING[L]}"><em>${PASS}${L ? 'Cutova Pass' : 'Pass Cutova'}</em><span>${euros(PLANS['30'].cents, !!L)} ${L ? 'once' : 'une fois'}</span></a></div>`;
