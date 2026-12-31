# Cutova : mémoire technique

Limite : 150 lignes. L'ancien historique, les captures et les vieux rapports ont été retirés du dépôt le 27/12/2026 ; ils restent dans Git (`git show f0c7cee:docs/history/context-jusquau-2026-12-27.md`).

## État actuel (27/12/2026)
- En ligne sur https://cutova.app : commit `5816617` (27/12/2026), branche `claude/project-thread-0xms87` (PR 11) : 148 modèles et page « Tous les modèles ». Retour arrière : déploiement `b4057da9` (`837e15f`). Contient `837e15f`, branche `claude/project-thread-7ffi2y` (PR 10, vers `claude/project-thread-f9d8d2`, PR 9) : tous les outils améliorés, PDF en Word, enregistrement en ligne. Retour arrière : déploiement `1f4891ac` (`f9900bd`, avant ces options). Contient aussi `f9900bd` (PR 9, vers `claude/project-thread-tlhwfw`, PR 8, vers `claude/project-thread-2rup4s`, PR 7) : espagnol supprimé, images du carrousel, nouveau front, référencement (PR 4), sécurité (PR 5). Plus anciens : déploiement `1c82036e` (`809f8e3`, avec l'espagnol), `15e01c7f` (`572502b`, anciennes images), `9e2011b1` (icône bleue) ou `d800b2e6` (ancien design). `feat/site-blanc` (`67d5243`) est ancienne : ne pas l'envoyer depuis le Mac (`mettre-en-ligne.command`).
- 54 outils en français et en anglais (une page par outil), guides et usages dans les mêmes langues. 137 pages publiées.
- Comptes, projets en ligne, partage, abonnement et IA pour CV : codés et testés en local, clés à fournir (DEPLOY.md, section 5).
- Tests : `npx vitest run`, `npx playwright test --project=chromium`, puis avec le vrai serveur local `npx playwright test --config playwright.auth.config.ts`.
- Connu : sans carte graphique, les tests d'IA dépassent parfois leur délai (`inference.spec.ts`, `webgpu.spec.ts`).

## Modules
- Branche de réunion (30/12/2026) : espace compte (`b7896y-etape-1`) et Pass (`b39e2m`) dans le même code. Pas en ligne.
- Trois outils du 30/12/2026 : `src/front/mesures.js` (cotes sur une photo, gratuit), `coloriage.js` + `traits.js` (page gratuite, cahier de 12 pages avec le Pass, pack `photo`), `video/silences.js` + `video/blancs.js` (gratuit si le résultat fait une minute au plus, sinon pack `video`). Sans IA, tout sur l'appareil. Tests : `blancs.test.ts`, `traits.test.ts`, `nouveaux-outils.spec.ts`. Un outil né après l'ancien éditeur n'a pas d'archive `/classic/` (liste dans `seo/build.mjs`).
- Menu de gauche (30/12/2026) : `menu.js` (`card` = volet de 272 px, `avec` = outils pour un fichier), `volet.js` (déposer d'abord, `lab.hand` puis `?open=`), `chrome.js` (survol 250 ms, tolérance vers la droite, volet gardé ouvert : `data-volet` sur `<html>`, clé `cutova-volet`, dès 1200 px, jamais dans un outil). Enlever la zone de dépôt : vider `DEPOT`. Tests : `menu.spec.ts`.
- « Mes candidatures » (31/12/2026) : proposé une seule fois après le premier CV téléchargé (`suivi-apres.js`, appelé par `sortie` de `cv/editeur.js`). Page `/fr/outils/suivi-candidatures/` (`candidatures.js`, hors menu et moteurs) : menu (rubriques `VUES` de `suivi.js`, `#envoyees` dans l'adresse), liste, et à côté l'annonce avec la vraie première page du CV et de la lettre. Présentation choisie par le propriétaire : des lignes, pas de cartes. Elle appelle la personne par le prénom de son dernier CV et ne dit que ce que l'on sait. « Aller postuler » : fenêtre avec les fichiers et les coordonnées à copier, jamais celles du CV d'exemple ; personne ne postule à la place de la personne. Résultats : `bilan()` (jour, semaine, mois, année ; un entretien obtenu reste compté après un refus). `?offre=<id>` dans l'éditeur de CV : copie du dernier CV, annonce déjà collée ; `cvId()` range son téléchargement avec la candidature. Choix et échéances : `cutova-suivi` (localStorage) ; liste : `candidatures` (`kv`). Tests : `candidatures.spec.ts`, `suivi.test.ts`. Le téléprompteur a été retiré (30/12/2026) : ne pas le refaire.
- « Offres pour vous » (31/12/2026) : `offres.js`, `edge/offres.ts` (France Travail, `GET /api/offres`). Rubrique absente sans identifiants ; exemples annoncés comme tels sur l'adresse d'essai (`offres-exemples.ts`). Le serveur ne reçoit que le métier, la ville et le contrat ; `classer()` compare au CV sur l'appareil, sans IA. Recherche et offres écartées : `recherche`, `offres-non` (`kv`). Tests : `offres.test.ts`.
- Modifier un projet partagé est gratuit : le lien et un compte suffisent (`edge/projects.ts`).
- `src/catalog.ts` : liste unique des outils (adresses, textes, recherche). Lue aussi par Node : aucun accès au DOM.
- `src/main.ts` : aiguillage selon l'adresse. `src/front/` : **nouveau front**, repris du zip du propriétaire (27/12/2026) : `views.js` (HTML des pages), `home.js`, `core.js` (socle, Labo), `photo.js`, `pdf.js`, `docs.js`, `design.js`, `video.js`, `charts.js`, `pages.js` (textes, compte, 404), `engines.ts` (relie nos modèles d'IA). Fichiers servis : `public/app/`.
- Recherche de l'en-tête : `src/front/search.js` (Ctrl K, bouton `#find` sur téléphone et tablette), chargée sur toutes les pages. Réponses : outils (`src/catalog.ts` et mots du quotidien `PLUS`) et modèles, dans la carte du menu. Pas dans l'éditeur de CV, qui recouvre l'en-tête.
- `src/front/templates/` : les 148 modèles. `list.js` = liste (noms, styles, mots cherchés), `index.js` et `cv.js` = dessins, `kit.js` = briques, `picker.js` = choix dans les outils, `page.js` + `gallery.js` = page `/fr/modeles/` et `/templates/`, `?modele=<id>` pose un modèle dans l'outil. Après un ajout ou un changement : `node scripts/template-thumbs.mjs [type] [id]` (miniatures `public/app/modeles/`), mettre à jour `TOTAL` dans `page-url.js`. Polices en plus : `FONTS_PLUS` (core.js), chargées à la demande par `needFonts`.
- Polices : 1 362, dans `src/front/fonts-list.js` (liste), `public/app/fonts/g/` (fichiers) et `noms/` (nom de chaque police en tracé, pour la liste). Tout est écrit par `scripts/fonts/build.py`. Un outil propose une police avec `C.fontField` (`core.js`), qui ouvre `font-picker.js` ; option `full` pour un document (signes français complets). Rien n'est chargé avant l'ouverture de la liste. Les clés (`CuLora`) sont dans les créations enregistrées : ne jamais en changer une ni en retirer.
- **Archives `/classic/tools/{slug}/` et `/classic/fr/outils/{slug}/`** : anciens studios, non indexés, sans lien. Ils rouvrent les projets déjà enregistrés et les partages (`?p= ?doc= ?cv= #s=`). Ne pas les retirer : `src/app.ts`, `src/ui/tools/`, `editors/`, `home/`, `cloud/`, `src/ui/site/views.ts`.
- Dégradés : `gradient.js`, un seul réglage (couleurs, droit ou rond, direction) pour l'éditeur de design et le fond d'une photo détourée. Le fond de page passe par `gradientTransform` : fabric ne sait pas le mesurer en pourcentage. `paint` (`design-more.js`) colore un élément ou les formes d'un groupe.
- « Continuer avec ce fichier » : `suite-list.js` (quels outils proposer, selon l'outil quitté, le poids et le nombre de pages), `suite.js` (fenêtre), `carry` et `relay` (`core.js` : `save` donne le fichier à la fenêtre au lieu de le télécharger). Le fichier passe par le Labo (`lab.hand`, `?open=`), plusieurs à la fois avec `plus`. Le bouton est posé par `layout` sous `.side > .pill.main` ; `data-step` l'enlève quand ce bouton ne donne pas encore de fichier.
- Suites d'outils : `design-more.js` (réglages, calques, PPTX, vidéo, GIF, photos), `docs-more.js` (`clean()`, CV Word, lettres), `pdf-word.js`, `video-more.js` (vitesse, fondus, rendu).
- Éditeur vidéo : `src/front/video/` : `studio.js` (écran, deux pistes vidéo, panneaux, reprise), `dessin.js` (une seule image, à l'écran comme à l'export), `sortie.js` (MP4, GIF, son), `capture.js` (voix, caméra, écran), `contenu.js` (modèles, textes, éléments), `studio.css` (tout sous `#vided`). Sous-titres automatiques : dans le pack Vidéo seulement.
- Safari et iPhone : pas de `ctx.filter` (flous, effets) : toujours `drawWith` (`canvas-filter.js`). Pas d'écriture WebP : `canWebp()`. Base locale : passer par `ask` (`core.js`), une écriture laissée ouverte bloque la page suivante. TikTok, Instagram et autres applis ignorent les téléchargements : `inapp.js` montre le fichier. Tests : `tests/e2e/phone.spec.ts`, et `playwright.browsers.config.ts` pour WebKit et Firefox.
- Éditeurs de design et « Texte et prix sur photo » : même présentation que le CV. `cv/coque.js` et `cv/coque.css` (barres, panneau, fenêtres, `#dsed`), `design.js` les remplit ; l'habillage commun avec le CV est dans `cv/editeur.css` sous `:is(#cved,#dsed)`. Une création peut avoir un nom (`nom`).
- Espace compte : `src/front/compte-pages.js` (liste des pages et adresses), `compte-menu.js` (menu de l'avatar), `src/ui/cloud/settings.ts` (pages Profil, Sécurité, Accessibilité, Mon Pass), `account-page.ts` (créations). Réglages : `src/core/prefs.ts` (appareil d'abord, copiés sur le compte), liste permise côté serveur dans `edge/prefs.ts`. Une ligne n'apparaît que si la fonction existe.
- Compte : `online.js` branche `projectBar` sur les outils qui posent `C.live` (documents, QR, graphiques, designs). Type serveur `app:<outil>`, adresses `?online=` et `#n=`. Tout contenu reçu passe par `safe-state.js` : y ajouter chaque nouveau champ qui est une liste ou un objet. Labo : créations de l'appareil (IndexedDB `cutova`) et projets en ligne.
- `seo/build.mjs` : écrit toutes les pages, sitemaps, robots.txt, llms.txt. Textes : `content/*.json`.
- `src/ui/dom.ts` : `h()`. `src/i18n/tr.ts` : `tr(fr, en)`.
- `src/ui/editors/` : pièces communes des studios. `studio.ts/.css` (boutons, menus, panneaux), `icons.ts`, `sheet-stage.ts` (feuille A4, zoom, PDF), `sheet-editor.ts` (lettre, facture), `photo-search.ts`.
- `src/ui/tools/design-maker/` : `scene.ts` (modèle et dessin, même code écran / export), `formats.ts` (27 formats), `templates.ts` + `social.ts` (modèles ; `social.ts` écrit une mise en page une fois pour toutes les hauteurs), `panels.ts`, `toolbar.ts`, `output.ts` (PNG, JPG, PDF, PPTX, GIF, MP4), `online.ts` (projet en ligne).
- `src/ui/tools/design-maker/apps/` : galerie d'applis (`apps.ts`), dessin (`make.ts`), `barcode.ts`, `photo-effects.ts`, `series.ts`.
- `src/ui/tools/cv-builder/` : `cv-model.ts`, `cv-templates.ts` (50), `cv-sheet.ts`, `cv-store.ts` (« Mes CV », IndexedDB `cutova-cv`), `cv-match.ts` (annonce), `cv-ad.ts` (IA).
- `src/ui/tools/document/` : Tiptap, vraies pages A4 (`pages.ts`), 13 modèles, export Word (`docx.ts`).
- `src/ui/tools/montage/` : `model.ts`, `paint.ts` (image finale), `subtitles.ts`, `store.ts` (reprise automatique), `voice.ts` (micro), `video-templates.ts` (10), `export-video.ts`.
- `src/ui/cloud/` : `local-projects.ts` (« Mes projets » de l'appareil : CV et designs, page compte et accueil), compte, barre de projet, partage, page « Mon compte ».
- `src/core/` : `inference/` (détourage), `export/` (PDF avec vrai texte : `dom-to-pdf.ts`, `pdf-fonts.ts`), `pdf/` (`lock.ts` : mot de passe AES-256 par qpdf), `cloud/api.ts`.
- `edge/` : logique serveur (testée avec une vraie base SQLite dans `tests/unit/edge-kit.ts`). `functions/api/` : points d'entrée.
- Musiques : `scripts/music/compose.py`.

## Packs du Pass Cutova
- Page « Mon Pass » : `/fr/compte/pass/`, `/account/pass/` (`plan()` dans `settings.ts`). Rétractation : `POST /api/billing/withdraw`, 14 jours, remboursement Stripe, e-mail si Resend est configuré. À essayer avec les clés de test Stripe.
- Compteurs anonymes : `offer_view`, `offer_click`, `pay_open` (navigateur), `pass_paid`, `pass_refunded` (serveur seulement). Lus dans `/stats`.
- Règles tirées de Canva (propriétaire, 29/12/2026, 16 h 15) : un symbole, `PASS` dans `views.js` (billet coupé), sur tout ce qui est payant et nulle part ailleurs ; « Pass Cutova » dans la barre du haut (`#prix`, `passLink` dans les éditeurs) ; aperçu entier avec filigrane et bouton « Enlever le filigrane · prix » ; fenêtre de paiement avec l'image de la personne (`pic` de `needPlus`) ; ligne payante à côté du téléchargement gratuit (`option` dans `packs/option.js`) ; « Payé une seule fois. Pas d'abonnement. Remboursé sous 14 jours. » partout.
- **Plus de première suite offerte** : elle ferait tout prendre puis partir. L'aperçu et le début du texte restent gratuits. La table `gifts` ne sert plus qu'aux accès posés à la main. 30 jours est l'offre cochée, jamais la plus chère.
- Mots à l'écran : un seul nom, « Pass Cutova ». Jamais « pack », « Cutova Plus » ni « abonnement Cutova » (vérifié par `tests/e2e/tarifs.spec.ts`). Prix : `src/core/cloud/prix.ts`, nulle part ailleurs. Page `/fr/tarifs/` et `/pricing/` : `src/front/tarifs.js` ; lien dans l'en-tête et le menu du téléphone, pas dans le pied de page.
- Moment de chaque proposition (demandé le 29/12/2026) : le fichier gratuit d'abord, puis un vrai aperçu et le prix. Photo : après le téléchargement, seulement pour un objet (`personne()`, simple compte de couleurs de peau). CV : sous les fichiers gratuits de la fenêtre « Télécharger ». Invitation : dès que le grand texte change. Lettre : après 40 frappes, selon le sujet. `nudge()` dans `packs/pack.js` : une seule par visite, toutes offres confondues. `?onglet=outils` ou `?onglet=fete` ouvre le bon panneau.
- « Vous en faites un, Cutova fait le reste » : le gratuit garde tous ses outils, le pack ajoute la suite toute faite. Socle : `src/front/packs/pack.js` (`packCard`, `access`, `unlock`, `askAi`, `mark`), un fichier par pack à côté. Serveur : `edge/packs.ts` (ouverture, avec un Pass), `edge/billing.ts` (Pass, paiement unique, prix dans `PLANS`), `edge/ai/run.ts` + une tâche par fichier. Table 0007 `passes`, `gifts`.
- Modèles réservés : `src/front/premium.js` (16 CV, 8 lettres), remplis librement, Pass demandé au téléchargement, retour possible vers un modèle gratuit. Photo : `packs/photo-decors.js` (9) et `packs/photo-portraits.js` (8).
- Assistant (`/fr/assistant/`, `src/front/assistant/`, `edge/ai/assistant.ts`) : une phrase devient un document. `faire.js` met en page, `exemples.js` sert les 6 exemples sans IA. `masquer()` (`core/redact.ts`) garde téléphone et e-mail sur l'appareil. Sans clé IA (`me().ai`), la demande n'est pas vendue. Mis de côté le 30/12/2026 (`ASSISTANT_ON` dans `views.js`) : aucun lien, noindex ; il reviendra parmi les outils, jamais dans la barre.
- Bienvenue : `src/ui/cloud/welcome.ts`, une fois après la création d'un compte (Google : `?bienvenue=1`), jamais au milieu d'un achat. Images : `scripts/pass-scenes.mjs` (vrais résultats, `public/app/assistant/`).
- Adresse d'essai : `ESSAI=1` + adresse `*.cutova.pages.dev` ouvre le Pass sans payer, dans un cookie (`essaiUntil`), jamais en base : l'essai partage la base du vrai site. Ne jamais poser `ESSAI` en production.
- La carte du pack vient après le téléchargement gratuit, montre le vrai résultat avec le contenu de la personne, et ne promet que ce qui est prêt. Ni faux compte à rebours, ni case précochée. Toute donnée envoyée à l'IA est annoncée avant.
- Pack « cv » (`packs/cv.js`, `edge/ai/cv.ts`) : panneau « Outils » du CV ; la note de correspondance reste gratuite, la lettre s'ouvre dans l'éditeur de lettre avec le style du CV. Pack « courrier » (`packs/courrier.js`, `edge/ai/courrier.ts`) : panneau « Courrier » de l'éditeur de lettre ; le serveur retire toute mention de loi et remet en champ `[entre crochets]` tout chiffre que la personne n'a pas donné. Le début montré avant l'ouverture est renvoyé avec la demande complète, pour que la lettre continue celle que la personne a lue. Les champs entre crochets sont surlignés à l'écran seulement.
- Parcours « Créer mon CV avec l'IA » (onglet Candidature, montré seulement après l'annonce et « Préparer ma candidature », une seule fois : réponses gardées sur l'appareil) : `cv/guide.js` (une question par écran), `cv/ats.js` (style, ordre et contrôle du PDF, sans IA), `edge/ai/guide.ts` (lecture, questions, écriture par Sonnet 5.6). Modèles proposés : 1, 4 et 14, les mieux relus. Prix décidé le 30/12/2026 : compris dans le Pass à 4,99 €, 30 CV écrits par mois (`mois`). Sans clé d'IA, le CV se fait avec les mots de la personne.
- Pack Vidéo : `packs/video.js` (écran posé sur l'éditeur, ouvert après le premier téléchargement), `packs/video-montage.js` (formats, débuts, couvertures : des projets ordinaires dérivés du montage). Limite : 10 minutes, 3 sur téléphone. État gardé dans `vid-k-<projet>`.
- Voix : `src/core/speech/` (Whisper en WASM dans un worker, fermé à la fin). La langue doit être nette (plus de 50 %), sinon « aucune parole » : sans cela, Whisper invente du texte sur de la musique.

- Pack Fête : `packs/fete.js` (écran, fichiers), `fete-pieces.js` (lecture de l'invitation, dessin), `fete-textes.js` (textes repérés). Pack Dossier : `packs/pdf.js`, `pdf-lists.js` (listes d'exemple), tout sur l'appareil. Pack Photo : `packs/photo.js`, `photo-decors.js`.

## Modèle & licences
- WebGPU : BiRefNet_lite (MIT). WASM : ormbg (Apache-2.0). Voix : Whisper small, base sur téléphone (Apache-2.0). Source unique : `src/core/model/models.json` (révision et SHA-256 figés).
- Interdits : BRIA RMBG 1.4 / 2.0, `@imgly/background-removal`, GPL / AGPL sans accord écrit. Détail : `LICENSES.md`. Contrôle : `npm run check:licenses`.
- Photos, sons, musiques : `public/photos/SOURCES.md`, `public/sounds/SOURCES.md`, `public/backgrounds/SOURCES.md`.

## Sécurité
- En-têtes : `security-headers.mjs` seulement (COOP, COEP, CSP stricte, micro et caméra permis uniquement sur le montage vidéo). Pas de style ni de script en ligne, aucun script tiers.
- Toute écriture `/api/` exige la même origine et l'en-tête `X-Cutova: 1`. Contrôlé pour toutes les routes par `functions/api/_middleware.ts` (exceptions : webhook Stripe signé ; `event` et `verify`, origine seule). Session : cookie `__Host-session`, jeton haché en base.
- Jeton de partage dans le fragment d'adresse (`#s=`), jamais envoyé dans l'URL au serveur ni aux journaux. Haché en base.
- Droits, quotas, abonnement : décidés par le serveur (`edge/projects.ts`, `edge/billing.ts`). Webhook Stripe : signature vérifiée.
- PDF protégés : chiffrés dans le navigateur, relus pour vérification ; ni le fichier ni le mot de passe ne partent.
- Limites par adresse : toujours `clientKey()` (`edge/ratelimit.ts`, IPv6 par bloc /64). Connexion : 10 essais ratés par quart d'heure pour une adresse e-mail depuis un réseau, 30 en tout.
- Anciennes versions d'un projet : propriétaire et personnes qui peuvent modifier, jamais en lecture seule. Place : revérifiée dans l'écriture SQL.
- Nouveau mot de passe (`shutOut`) : ferme les appareils, l'adresse en attente et tout Google d'une autre adresse. Sans nom choisi, les autres ne voient que deux lettres (`displayName`), jamais le début de l'adresse. La place en ligne vient du Pass payé seulement, jamais du Pass d'essai.
- IA : nom, coordonnées et photo ne partent jamais ; `check()` retire les compétences inventées.

## Pages SEO
- Anglais à la racine, `/fr/`. Deux langues seulement : pt-br, id et es retirés (27/12/2026, à la demande du propriétaire pour l'espagnol), leurs adresses sont redirigées par `seo/redirects.txt`. Outils : `/tools/{slug}/` et `/fr/outils/{slug}/`. Guides, segments, fonds, alternative remove.bg : `content/`.
- `/account/` et `/fr/compte/` : noindex.
- Vignettes anglaises : `public/app/img/en/`, liste `EN_IMG` (`src/front/views.js`), refaites par `scripts/english-thumbs.mjs`. Les 14 du carrousel, en français et en anglais : `scripts/home-thumbs.mjs`, une photo différente par outil, sans cartes penchées ni couleurs vives. Après un changement, augmenter `?2` dans `imgSrc`.
- Titre visible plus précis que le nom du menu : `h1` et `lead` dans la fiche de l'outil (`src/catalog.ts`), avec `related` (4 outils proches choisis à la main), `guides`, `example` (image par `scripts/tool-examples.mjs`) et `queries` (recherches visées, jamais affichées). Six pages prioritaires ont aussi `uses` et `limits` (usages et « bon à savoir », dans l'aide). Règles vérifiées par `tests/unit/tool-records.test.ts`. Les phrases du menu restent dans `src/front/menu.js`. Comparatif remove.bg : pages officielles lues le 27/12/2026, à revérifier de temps en temps.
- Facture sans TVA : la mention suit la date de la facture (`src/front/mentions.js`) : 293 B du CGI jusqu'au 31/12/2026, L. 233-3 du CIBS ensuite ; l'ancienne reste admise jusqu'au 30/06/2028.
- Pages de modèles par type (`/fr/modeles/cv/`, `/fr/modeles/carte-de-visite/`) : `src/front/templates/family.js`, adresses dans `page-url.js`. Un nouveau CV ou une nouvelle carte doit être rangé dans une section, sinon le test échoue. Pas de bouton « ? » dans les éditeurs plein écran : retiré à la demande du propriétaire (31/12), l'aide reste dans le HTML pour Google.

## Tables SQLite (D1 `cutova-stats`, liaison `DB`)
- 0001-0002 `daily_events` (totaux anonymes par jour). 0003 `users`, `sessions`, `magic_tokens`.
- 0005 mot de passe (empreintes salées), `verified_at`, `login_failures`. 0004 projets, versions, partages, accès, commentaires, abonnements, usages IA. Le contenu des projets est dans R2 (liaison `FILES`, bucket privé `cutova-projects`).
- 0008 réglages du compte : `users.prefs`, `photo`, `google_off` ; tables `linked_accounts`, `email_changes`. 0007 et 0008 sont appliquées à la vraie base (29/12/2026).

## Endpoints
- `/api/event`, `/api/stats` (Cloudflare Access). Le nouveau front compte aussi les téléchargements (`save()` de `core.js` : outil et format). Provenance : référent, `utm_source` ou navigateur intégré de TikTok / Instagram.
- `/api/auth/password` : créer un compte, se connecter, changer de mot de passe, code de secours, lien d'oubli par e-mail. `/api/auth/confirm` : prouver son adresse, en étant connecté. Sans `RESEND_API_KEY`, la page propose le code de secours et ne parle pas d'e-mail. `/api/auth/*` : lien par e-mail et Google (fermés sans clés), session, export et suppression du compte.
- `/api/auth/me` (réglages par PATCH), `/api/auth/photo` (JPG de 400 Ko au plus, R2 `photos/`), `/api/auth/email` (changer d'adresse, confirmé par lien), `/api/auth/link` (retirer Google).
- `/api/projects/*` : créer, lire, enregistrer (409 si version dépassée, 423 si une autre personne modifie), versions, partages, commentaires. `/api/shared/*` : accès par lien.
- `/api/billing/*` (Stripe), `/api/ai/*` (Anthropic, 200 par mois), `/api/photos/*` (Openverse, secours Wikimedia Commons CC0 ; refus fréquents sans clé Openverse, la page réessaie).

## remove.bg vs nous
| Fonction | Statut |
|---|---|
| Détourage, lot + ZIP, pleine taille, gomme et restauration | Fait, gratuit |
| Fonds couleur, photo, flou ; ombre, contour, recadrage, formats | Fait |
| Agrandir, compresser, convertir, flouter | Fait |
| API pour développeurs | À faire |
| Extension Chrome, PWA hors ligne | À faire |

## Décisions
- Navigation : sur ordinateur (au-delà de 980 px), barre à gauche réduite à l'essentiel (demandé le 30/12/2026) : logo (accueil), cinq catégories, « Mes projets », compte. Ni Créer, ni Modèles, ni Chercher, ni Pass : modèles et Pass depuis l'accueil et le menu du compte, recherche par Ctrl K. Téléphone et tablette gardent la barre du haut (`chrome.js`, `chrome.css`). Avant la barre : commit `b92c1c9`, déploiement `6be23722`.
- Pied de page : le nom, les 3 pages légales et « Nous contacter » (en bas seulement, jamais dans le menu du haut : demandé le 28/12/2026), rien d'autre. Formulaire : `edge/contact.ts`, puis le programme `mailer/` (Worker `cutova-mailer`, secret `OWNER_EMAIL`) écrit à la boîte du propriétaire. Rien n'est enregistré. Guides et usages : repliés en bas de « Tous les outils » (`guidesHtml`, `seo/build.mjs`).
- Texte au strict minimum : explications, questions repliées (`helpHtml`), toujours présents dans le HTML pour Google et les IA.
- Import d'un ancien CV : le bouton d'import direct reste retiré (27/12/2026). Depuis le 30/12/2026, à la demande du propriétaire, un ancien CV peut seulement remplir les réponses du parcours « Créer mon CV avec l'IA », que la personne vérifie une à une.
- Comptes : e-mail + mot de passe, sans service extérieur. Le navigateur calcule une clé (PBKDF2, `src/core/password.ts`), le mot de passe ne part jamais. Adresse non prouvée : les liens réservés à une adresse restent fermés tant que Resend ou Google n'est pas configuré.
- Couleurs du nouveau front : crème, encre et vert sauge ; icône d'onglet et du téléphone aux mêmes couleurs que le logo (`public/cutova-icon*`, nouveaux noms pour vider le cache des navigateurs). CV sans import, même si le zip en avait un.
- Langue : à la racine, un appareil en français passe sur `/fr/` (`public/theme.js`, avant l'affichage). Le bouton FR / EN est retenu et l'emporte ; les autres pages anglaises ne redirigent pas.
- Téléphone : `.side > .pill.main` reste fixé en bas de l'écran (`tools.css`).
- Mode et langue : page Accessibilité du compte et menu du compte (« Apparence », `compte-menu.js`), jamais ailleurs. Choix gardés sur l'appareil : `cutova-mode`, `cutova-langue`. `/` mène à `/fr/` pour tous, sauf anglais choisi ou arrivée depuis une page du site ; les autres pages anglaises ne redirigent pas.
- Mode sombre : `public/theme.js` (chargé avant l'affichage) pose `data-theme` sur `<html>` ; toujours clair à l'arrivée, sans suivre le navigateur (demandé le 29/12/2026), sauf « Automatique » choisi par la personne. Couleurs dans `tokens.css` ; les feuilles exportées gardent les couleurs claires. Texte blanc partout ; fond des boutons : `--color-fill` (jamais `--color-accent`, trop pâle pour du texte blanc).
- Gratuit : tout, sauf modifier le projet d'une autre personne et les suites du Pass Cutova. Lire et commenter : gratuit.
- Une seule personne modifie à la fois (verrou de 20 s), les autres voient les changements toutes les 4 s. Pas de curseurs simultanés.
- Polices des feuilles PDF : paquets @fontsource v5 (fichiers `.woff`) ; la v6 n'a que du woff2, que fontkit ne sait pas réduire.
- Les photos cherchées en ligne passent par notre serveur : la CSP reste fermée et l'adresse IP du visiteur n'est pas transmise.
- Pas de faux connecteurs : Drive, Dropbox et iCloud passent par le sélecteur de fichiers du téléphone ou de l'ordinateur.
- Pas de voix de synthèse : aucun modèle sous licence claire n'est encore choisi.

## Mesures
- À refaire avant la mise en ligne : Lighthouse et temps de détourage sur du matériel réel (anciennes mesures dans l'historique).

## Prochaine étape
1. L'éditeur : clés et services (DEPLOY.md), statut d'entreprise avant de vendre, relecture juridique.
2. Essais dans Safari, Firefox et sur un vrai téléphone.
3. Déploiement de test, puis Search Console et Bing.
