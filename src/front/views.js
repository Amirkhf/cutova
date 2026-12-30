/** Balisage du site, repris de la maquette « Cutova (1).zip ». Fonctions pures : lues par seo/build.mjs (HTML complet des pages) et par le navigateur. L : 0 = français, 1 = anglais. */
export const HOME=['/fr/','/'], CONTACT=['/fr/contact/','/contact/'], INDEX=['/fr/outils/','/tools/'], ACCOUNT=['/fr/compte/','/account/'], PRICING=['/fr/tarifs/','/pricing/'], ASSISTANT=['/fr/assistant/','/assistant/'], LEGAL=[['/fr/mentions-legales/','/fr/confidentialite/','/fr/conditions/'],['/legal/','/privacy/','/terms/']];
import { euros, PLANS } from '../core/cloud/prix.ts';
import { PAGE, TOTAL } from './templates/page-url.js';
const tt=(L,fr,en)=>L?en:fr;
export const esc=s=>String(s).replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';');
/** Vignettes qui contiennent du texte : une version anglaise existe (scripts/home-thumbs.mjs pour le carrousel, english-thumbs.mjs pour les autres). `?2` : à augmenter quand elles changent, sinon les navigateurs gardent les anciennes 4 heures. */
export const EN_IMG=['poster-maker','flyer-maker','invitation-maker','pinterest-pin-maker','story-maker','tiktok-cover-maker','snapchat-story-maker','instagram-post-maker','facebook-post-maker','youtube-banner-maker','youtube-thumbnail-maker','linkedin-banner-maker','business-card-maker','certificate-maker','presentation-maker','chart-maker','resume-builder','cover-letter','invoice-generator','write-document','sign-pdf','edit-pdf','watermark-pdf','blur-photo','merge-pdf','split-pdf','organize-pdf','pdf-to-jpg','pdf-to-word','compress-image','compress-pdf','compress-video','add-subtitles','add-text-to-photo','video-editor'];
export const imgSrc=(slug,L)=>`/app/img/${L&&EN_IMG.includes(slug)?'en/':''}${slug}.webp?2`;
export const img=(slug,L,lazy=1)=>`<img src="${imgSrc(slug,L)}" width="546" height="360" alt=""${lazy?' loading="lazy"':''} decoding="async">`;

/* ---------- outils : [fr, slug fr, en, slug en] ---------- */
export const C=[
{cols:5,n:['Photo','Photo'],best:[0,0],g:[
 [['Retoucher','Edit'],['Supprimer le fond','supprimer-fond-image','Remove background','remove-background'],['Améliorer une photo','ameliorer-photo','Enhance a photo','enhance-photo'],['Flouter une zone','flouter-photo','Blur an area','blur-photo'],['Photo à colorier','photo-a-colorier','Coloring page from photo','coloring-page']],
 [['Redimensionner','Resize'],['Agrandir une image','agrandir-image','Upscale an image','upscale-image'],['Compresser une image','compresser-image','Compress an image','compress-image'],['Convertir et redimensionner','convertir-image','Convert and resize','convert-image']],
 [['Vendre','Sell'],['Texte et prix sur photo','ajouter-texte-photo','Text and price on photo','add-text-to-photo'],['Photo avec mesures','photo-avec-mesures','Photo with measurements','photo-measurements'],['Logo transparent','logo-transparent','Transparent logo','transparent-logo']]]},
{cols:6,n:['PDF','PDF'],best:[1,0],g:[
 [['Assembler','Arrange'],['Fusionner des PDF','fusionner-pdf','Merge PDFs','merge-pdf'],['Diviser un PDF','diviser-pdf','Split a PDF','split-pdf'],['Tourner et trier un PDF','organiser-pdf','Rotate and sort a PDF','organize-pdf'],['Filigrane et numéros','filigrane-pdf','Watermark and numbers','watermark-pdf']],
 [['Compléter','Complete'],['Signer un PDF','signer-pdf','Sign a PDF','sign-pdf'],['Écrire sur un PDF','ecrire-sur-pdf','Write on a PDF','edit-pdf'],['Protéger un PDF','proteger-pdf','Protect a PDF','protect-pdf'],['Déverrouiller un PDF','deverrouiller-pdf','Unlock a PDF','unlock-pdf']],
 [['Convertir','Convert'],['Compresser un PDF','compresser-pdf','Compress a PDF','compress-pdf'],['PDF en Word','pdf-en-word','PDF to Word','pdf-to-word'],['PDF en JPG','pdf-en-jpg','PDF to JPG','pdf-to-jpg'],['JPG en PDF','jpg-en-pdf','JPG to PDF','jpg-to-pdf']]]},
{cols:4,n:['Documents','Documents'],best:[0,0],g:[
 [['Candidater','Apply'],['Créer un CV','creer-cv','Create a resume','resume-builder'],['Lettre de motivation','lettre-de-motivation','Cover letter','cover-letter'],['Mes candidatures','suivi-candidatures','Job tracker','job-tracker'],['Photo de CV ou LinkedIn','photo-cv-linkedin','Resume or LinkedIn photo','profile-photo']],
 [['Travailler','Work'],['Rapport de stage et document','rapport-document','Report and document','write-document'],['Facture et devis','facture-devis','Invoice and quote','invoice-generator'],['Signature transparente','signature-transparente','Transparent signature','transparent-signature']]]},
{cols:6,n:['Design','Design'],best:[1,0],g:[
 [['Réseaux','Social'],['Publication Instagram','publication-instagram','Instagram post','instagram-post-maker'],['Story verticale','creer-story','Vertical story','story-maker'],['Couverture TikTok','couverture-tiktok','TikTok cover','tiktok-cover-maker'],['Story Snapchat','story-snapchat','Snapchat story','snapchat-story-maker'],['Épingle Pinterest','epingle-pinterest','Pinterest pin','pinterest-pin-maker'],['Publication Facebook','publication-facebook','Facebook post','facebook-post-maker']],
 [['Imprimer','Print'],['Créer une affiche','creer-affiche','Create a poster','poster-maker'],['Flyer A5','creer-flyer','A5 flyer','flyer-maker'],['Invitation','creer-invitation','Invitation','invitation-maker'],['Diplôme et attestation','creer-diplome','Certificate','certificate-maker'],['Carte de visite','carte-de-visite','Business card','business-card-maker']],
 [['Présenter','Present'],['Présentation','creer-presentation','Presentation','presentation-maker'],['Créer un graphique','creer-graphique','Create a chart','chart-maker'],['Code QR','code-qr','QR code','qr-code-generator'],['Miniature YouTube','miniature-youtube','YouTube thumbnail','youtube-thumbnail-maker'],['Bannière YouTube','banniere-youtube','YouTube banner','youtube-banner-maker'],['Bannière LinkedIn','banniere-linkedin','LinkedIn banner','linkedin-banner-maker']]]},
{cols:5,n:['Vidéo','Video'],best:[0,0],g:[
 [['Monter','Edit'],['Montage vidéo','montage-video','Video editor','video-editor'],['Couper une vidéo','couper-video','Trim a video','trim-video'],['Téléprompteur','teleprompteur','Teleprompter','teleprompter'],['Couper les silences','couper-silences','Remove silences','remove-silences'],['Vidéo verticale','video-verticale','Vertical video','vertical-video'],['Sous-titrer une vidéo','sous-titrer-video','Add subtitles','add-subtitles']],
 [['Exporter','Export'],['Compresser une vidéo','compresser-video','Compress a video','compress-video'],['Vidéo en GIF','video-en-gif','Video to GIF','video-to-gif'],['Extraire le son','extraire-audio-video','Extract audio','extract-audio']]]}];
export const TOOLS=C.flatMap(c=>c.g.flatMap(g=>g.slice(1)));
export const url=(t,L)=>`${INDEX[L]}${t[L*2+1]}/`, nm=(t,L)=>t[L*2], tool=slug=>TOOLS.find(t=>t[3]===slug);
export const tiles=(c,L)=>`<div class="tiles" data-n="${c.cols}">${c.g.flatMap(g=>g.slice(1)).map(t=>`<a href="${url(t,L)}"><span class="im">${img(t[3],L)}</span>${nm(t,L)}</a>`).join('')}</div>`;
export const svg=d=>`<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const FIND=svg('<circle cx="11" cy="11" r="7"/><path d="m16.500 16.500 4.500 4.500"/>'), USER=svg('<circle cx="12" cy="8" r="4"/><path d="M4.500 20.500c1-4 4-6 7.500-6s6.500 2 7.500 6"/>');

/** Exemple dans l'aide de l'outil ; légende : `example` dans src/catalog.ts. */
export const shotHtml=(slug,L,alt)=>`<figure><img src="/examples/tools/${['fr','en'][L]}/${slug}.webp" width="1200" height="500" alt="${esc(alt)}" loading="lazy" decoding="async"><figcaption>${esc(alt)}</figcaption></figure>`;

/* ---------- carrousel ---------- */
export const S=[['remove-background',360],['resume-builder',280],['youtube-thumbnail-maker',340],['sign-pdf',280],['video-editor',360],['poster-maker',300],['compress-image',340],['story-maker',280],['add-subtitles',340],['upscale-image',300],['business-card-maker',340],['jpg-to-pdf',280],['convert-image',360],['chart-maker',300]];

// Trois tours, pour que la boucle ne se voie pas ; seul le premier est lu par les lecteurs d'écran.
const rail=L=>[0,1,1].map(h=>S.map(([k,w])=>{const t=tool(k);return `<a href="${url(t,L)}" data-w="${w}" ${h?'aria-hidden="true" tabindex="-1"':''}><span class="im">${img(k,L,0)}</span>${nm(t,L)}</a>`}).join('')).join('');
const ico=['<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.500" cy="8.500" r="1.600"/><path d="m21 15-4.500-4.500L6 21"/>','<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z"/><path d="M14 3v5h5"/>','<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z"/><path d="M9 9h2M9 13h6M9 17h6"/>','<path d="m14.500 5.500 4 4L8 20l-5 1 1-5Z"/><path d="m12.500 7.500 4 4"/>','<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m10 9 5 3-5 3Z"/>'];
const cats=L=>C.map((c,k)=>`<button class="cat" data-k="${k}" aria-expanded="false" aria-controls="f${k}"><i>${svg(ico[k])}</i>${c.n[L]}<b>${c.g.reduce((a,g)=>a+g.length-1,0)}</b></button><div class="fold" id="f${k}" data-k="${k}" data-p="${k}"><div>${tiles(c,L)}</div></div>`).join('');

/* ---------- labo : exemples floutés derrière la porte ---------- */
export const DEMO=[['resume-builder','CV Lina Benali.pdf','Resume Lina Benali.pdf',0],['poster-maker','Affiche Nuit Soul.png','Nuit Soul poster.png',0],['add-subtitles','Moka sous-titré.mp4','Moka subtitled.mp4',1],['invoice-generator','Facture 2026-001.pdf','Invoice 2026-001.pdf',1],['remove-background','Portrait détouré.png','Portrait cutout.png',3],['merge-pdf','Dossier complet.pdf','Full file.pdf',4],['youtube-thumbnail-maker','Miniature 30 jours.png','30 days thumbnail.png',6],['cover-letter','Lettre Librairie.pdf','Bookshop letter.pdf',8],['business-card-maker','Carte Lison.pdf','Lison card.pdf',11],['compress-image','Portrait 60 Ko.jpg','Portrait 60 KB.jpg',15],['chart-maker','Ventes par mois.png','Monthly sales.png',19],['video-to-gif','Moka.gif','Moka.gif',23]].map((d,id)=>({id,k:d[0],n:[d[1],d[2]],ago:d[3]}));

/* ---------- Pass ---------- */
/** Symbole du Pass Cutova : un billet coupé comme le logo. Le même partout où quelque chose est payant, et seulement là. */
export const PASS='<svg class="pass" viewBox="0 0 24 18" aria-hidden="true"><path fill="currentColor" d="M3 1h11.6l-3.4 16H3a2 2 0 0 1-2-2v-4a2 2 0 0 0 0-4V3a2 2 0 0 1 2-2Z"/><path fill="#8f9b7e" d="M16.6 1H21a2 2 0 0 1 2 2v4a2 2 0 0 0 0 4v4a2 2 0 0 1-2 2h-7.8Z"/></svg>';
/** Prix du Pass, écrit dans la langue. */
export const prixPass=L=>euros(PLANS['30'].cents,!!L);
/** Lien vers le Pass dans la barre d'un éditeur ; nouvel onglet, pour ne pas quitter sa création. */
export const passLink=L=>`<a class="t-pass" href="${PRICING[L]}" target="_blank" title="${tt(L,"Pass Cutova","Cutova Pass")}" aria-label="${tt(L,"Pass Cutova","Cutova Pass")}">${PASS}<span>${tt(L,"Pass Cutova","Cutova Pass")}</span></a>`;

/* ---------- pages ---------- */
/** `home` : page d'accueil. Le mode sombre et la langue se règlent dans « Mon compte ». */
export const headerHtml=(L,{home=false}={})=>`<header id="head">
 <div class="w bar">
  <a class="logo" href="${home?"#top":HOME[L]}" aria-label="Cutova"><svg width="30" height="30" viewBox="0 0 30 30"><path d="M7 0h21L0 28V7a7 7 0 0 1 7-7Z" fill="var(--ink)"/><path d="M30 4v19a7 7 0 0 1-7 7H4Z" fill="var(--cut)"/></svg>cutova</a>
  <nav id="lieux" aria-label="${tt(L,"Navigation","Navigation")}">${[[HOME[L],"Accueil","Home",'<path d="m3 11 9-8 9 8"/><path d="M5 10v10h14V10"/>'],[ACCOUNT[L],"Projets","Projects",'<path d="M3 7a2 2 0 0 1 2-2h4l2 3h8a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>'],[PAGE[L],"Modèles","Templates",'<rect x="3" y="3" width="8" height="11" rx="2"/><rect x="13" y="3" width="8" height="6" rx="2"/><rect x="13" y="12" width="8" height="9" rx="2"/><rect x="3" y="17" width="8" height="4" rx="1.500"/>'],[ASSISTANT[L],"Assistant","Assistant",'<path d="m12 3 1.900 5.100L19 10l-5.100 1.900L12 17l-1.900-5.100L5 10l5.100-1.900Z"/><path d="M19 15v5M16.500 17.500h5"/>']].map(([u,f,e,d],i)=>`<a href="${u}"${home&&!i?' aria-current="page"':""}><i>${svg(d)}</i>${tt(L,f,e)}</a>`).join("")}</nav>
  <nav id="nav" aria-label="${tt(L,"Outils","Tools")}">${C.map((c,k)=>`<button aria-expanded="false" aria-controls="mega"><i>${svg(ico[k])}</i>${c.n[L]}</button>`).join("")}</nav>
  <div class="end"><a id="prix" href="${PRICING[L]}" aria-label="${tt(L,"Pass Cutova et tarifs","Cutova Pass and pricing")}"><i>${PASS}</i><span>Pass</span><b>${prixPass(L)}</b></a><button id="find" aria-expanded="false" aria-controls="mega" title="${tt(L,"Chercher un outil","Search tools")} (Ctrl K)">${FIND}<span>${tt(L,"Chercher","Search")}</span></button><a id="me" href="${ACCOUNT[L]}?mode=login" aria-label="${tt(L,"Se connecter","Log in")}">${USER}</a><button class="cta" aria-expanded="false" aria-controls="mega"><i>${svg('<path d="M12 5v14M5 12h14"/>')}</i>${tt(L,"Créer","Create")}</button><button id="burger" aria-label="Menu" aria-expanded="false" aria-controls="mega"><i></i><i></i></button></div>
 </div>
 <div id="mega"><div><div id="megain"></div></div></div>
</header>
<div id="scrim"></div>`;
export const footerHtml=L=>`<footer class="foot"><div class="w">
 <a class="logo" href="${HOME[L]}" aria-label="Cutova"><svg width="30" height="30" viewBox="0 0 30 30"><path d="M7 0h21L0 28V7a7 7 0 0 1 7-7Z" fill="#fefefb"/><path d="M30 4v19a7 7 0 0 1-7 7H4Z" fill="#8f9b7e"/></svg>cutova</a>
 <a href="${LEGAL[L][0]}">${tt(L,"Mentions légales","Legal notice")}</a><a href="${LEGAL[L][1]}">${tt(L,"Confidentialité","Privacy")}</a><a href="${LEGAL[L][2]}">${tt(L,"Conditions","Terms")}</a><a href="${CONTACT[L]}">${tt(L,"Nous contacter","Contact us")}</a>
</div></footer>`;
export const homeHtml=L=>`<main id="top">
<section class="hero w">
 <div class="mark" aria-hidden="true"><span>Cutova</span><span>Cutova</span></div>
 <h1><b>${tt(L,"Tout pour créer et retoucher, gratuitement.","Everything to create and edit, for free.")}</b> <span>${tt(L,`${TOOLS.length} outils photo, PDF, documents, design et vidéo. Sans compte.`,`${TOOLS.length} photo, PDF, document, design and video tools. No account.`)}</span></h1>
</section>

<section class="stage" aria-label="${tt(L,"Aperçu des outils","Tool preview")}"><div id="rail">${rail(L)}</div>
 <div class="arr"><button id="prev" aria-label="${tt(L,"Précédent","Previous")}"><svg width="20" height="20" fill="none" stroke="#fefefb" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12.500 4 6.500 10l6 6"/></svg></button><button id="next" aria-label="${tt(L,"Suivant","Next")}"><svg width="20" height="20" fill="none" stroke="#fefefb" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m7.500 4 6 6-6 6"/></svg></button></div>
</section>

<section id="outils" class="w" aria-label="${tt(L,"Tous les outils","All tools")}">${cats(L)}<a class="cat all" href="${PAGE[L]}"><i>${svg('<rect x="3" y="3" width="8" height="11" rx="2"/><rect x="13" y="3" width="8" height="6" rx="2"/><rect x="13" y="12" width="8" height="9" rx="2"/><rect x="3" y="17" width="8" height="4" rx="1.500"/>')}</i>${tt(L,"Tous les modèles","All templates")}<b>${TOTAL}</b></a></section>

<section class="ho-a w"><h2>${tt(L,"Dites ce qu’il vous faut.","Say what you need.")}</h2><form id="demander" data-vers="${ASSISTANT[L]}"><input name="demande" maxlength="600" autocomplete="off" aria-label="${tt(L,"Votre demande","Your request")}" placeholder="${tt(L,"Un rapport de stage en boulangerie…","A bakery internship report…")}"><button class="pill">${tt(L,"Créer","Create")}</button></form><p>${PASS}${tt(L,"L’assistant IA fait partie du Pass Cutova.","The AI assistant is part of the Cutova Pass.")}</p></section>

<section class="ho-p w"><div><h2>${tt(L,"Vous en faites un. Cutova fait le reste.","You make one. Cutova makes the rest.")}</h2><p>${tt(L,"Les outils sont gratuits. Le Pass Cutova prépare la suite à votre place. Vous payez une fois, sans abonnement.","The tools are free. The Cutova Pass does the rest for you. You pay once, no subscription.")}</p><p class="ho-e"><b>${euros(PLANS['30'].cents,!!L)}</b> ${tt(L,"pour 30 jours","for 30 days")}</p><a class="pill" href="${PRICING[L]}">${tt(L,"Voir tout ce qu’il ajoute","See everything it adds")}</a></div><ul>${[['candidature',"Un CV et une lettre par offre","A resume and letter per job"],['portrait',"Un portrait pro","A professional portrait"],['fete',"Toute la fête assortie","The whole party to match"],['modeles',"Les plus beaux modèles","The best templates"]].map(([x,fr,en])=>`<li><img src="/app/assistant/${L?'en-':''}${x}.webp" width="960" height="720" alt="" loading="lazy" decoding="async"><span>${tt(L,fr,en)}</span></li>`).join('')}</ul></section>

<section id="lab" class="off" aria-label="${tt(L,"Labo","Lab")}"><div class="w">
 <div class="top"><a id="acc" href="${ACCOUNT[L]}">${tt(L,"Mon compte","My account")}</a><button id="out">${tt(L,"Se déconnecter","Log out")}</button></div>
 <div class="bench">
  <div class="in" id="in"><div id="view"></div><div><div class="rack" id="rack"></div><div id="slides"></div><p class="note" id="note" role="status"></p></div></div>
  <div class="gate"><div class="card">
   <svg width="62" height="74" viewBox="0 0 62 74" fill="none" aria-hidden="true"><path d="M23 6v22L7 58a9 9 0 0 0 8 13h32a9 9 0 0 0 8-13L39 28V6" fill="#e7eacb"/><path d="M14 46h34l7 12a9 9 0 0 1-8 13H15a9 9 0 0 1-8-13Z" fill="#8f9b7e"/><path d="M23 6v22L7 58a9 9 0 0 0 8 13h32a9 9 0 0 0 8-13L39 28V6M18 5h26" stroke="#131113" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="25" cy="57" r="4" fill="#fefefb"/><circle cx="37" cy="53" r="3" fill="#fefefb"/></svg>
   <h3 aria-level="2">${tt(L,"Retrouvez tout ce que vous avez créé.","Find everything you’ve made.")}</h3>
   <p>${tt(L,"Un compte garde vos documents, prêts à être repris.","An account keeps your documents, ready to pick up again.")}</p>
   <div><a class="pill" href="${ACCOUNT[L]}?mode=signup">${tt(L,"Créer un compte","Create account")}</a><a class="pill alt" href="${ACCOUNT[L]}?mode=login">${tt(L,"Se connecter","Log in")}</a></div>
  </div></div>
 </div>
</div></section>
</main>`;
export const toolHead=(name,lead)=>`<h1>${esc(name)}</h1><p>${esc(lead)}</p>`;
/** Page « Tous les outils ». `extra` : guides et questions, ajoutés à la publication. */
export const indexHtml=(L,title,extra='')=>`<main id="main" class="idx w"><h1>${title}</h1>${C.map((c,k)=>`<section id="${['image','pdf','doc','design','video'][k]}"><h2>${c.n[L]}</h2>${tiles(c,L)}</section>`).join('')}${extra}</main>`;
/** Page d'outil publiée : titre et aide repliée ; l'outil lui-même est dessiné par app.js. */
export const toolHtml=(name,lead,more='')=>`<main id="tool"><div class="w"><div class="t-head"><div>${toolHead(name,lead)}</div></div><div class="tl"></div></div>${more}</main>`;
/** Texte replié : court à l'écran, complet pour les moteurs de recherche. */
export const moreHtml=(title,body)=>`<details class="t-more w"><summary>${title}</summary>${body}</details>`;
export const accountHtml=L=>`<main id="main"><div id="account"><p class="ac-wait">${tt(L,'Chargement…','Loading…')}</p></div></main>`;
/** Outils nommés dans les très anciennes adresses (/?tool=…). */
export const LEGACY={upscale:'upscale-image',compress:'compress-image',blur:'blur-photo',text:'add-text-to-photo',enhance:'enhance-photo',logo:'transparent-logo',signature:'transparent-signature',id:'profile-photo',cv:'resume-builder',pdf:'merge-pdf',video:'trim-video',chart:'chart-maker',design:'poster-maker'};
