/**
 * Catalogue unique des outils : adresses, textes et catégories, en français et en anglais.
 * Lu par l'application (routes, recherche, accueil) et par seo/build.mjs (une page statique par outil, sitemap, llms.txt).
 * Aucun import du DOM ici : ce fichier s'exécute aussi dans Node.
 */
export type Lang = "fr" | "en";
export type GroupId = "image" | "pdf" | "doc" | "design" | "video";
type App = "remove-bg" | "image" | "convert" | "pdf" | "pdf-lock" | "cv" | "letter" | "invoice" | "design" | "document" | "qr" | "chart" | "video" | "montage";

export interface ToolText {
  slug: string;
  name: string;
  /** Balise title, sans le nom du site. */
  title: string;
  /** Une phrase : carte, haut de page et meta description. */
  desc: string;
  /** Mots supplémentaires pour la recherche interne. */
  keys: string;
  steps: [string, string, string];
  faq: [string, string][];
}

export interface Tool {
  id: string;
  group: GroupId;
  app: App;
  /** Réglage de départ de l'application (outil image, action PDF, format de design…). */
  mode?: string;
  /** Types de fichiers acceptés depuis l'accueil. */
  accepts?: "image" | "pdf" | "video";
  popular?: boolean;
  fr: ToolText;
  en: ToolText;
}

export const GROUPS: Record<GroupId, Record<Lang, [name: string, desc: string]>> = {
  image: { fr: ["Photo", "Détourer, agrandir, alléger et retoucher vos images."], en: ["Photo", "Cut out, enlarge, lighten and retouch your images."] },
  pdf: { fr: ["PDF", "Fusionner, signer, compresser et convertir vos PDF."], en: ["PDF", "Merge, sign, compress and convert your PDFs."] },
  doc: { fr: ["Documents", "CV, lettres et factures, prêts à envoyer."], en: ["Documents", "Resumes, letters and invoices, ready to send."] },
  design: { fr: ["Design", "Présentations, affiches, publications et cartes de visite."], en: ["Design", "Presentations, posters, social posts and business cards."] },
  video: { fr: ["Vidéo", "Couper, recadrer et sous-titrer vos vidéos."], en: ["Video", "Trim, crop and caption your videos."] },
};

const t = (slug: string, name: string, title: string, desc: string, keys: string, steps: [string, string, string], ...faq: [string, string][]): ToolText => ({ slug, name, title, desc, keys, steps, faq });

export const TOOLS: Tool[] = [
  // ── Photo ────────────────────────────────────────────────────────────────
  { id: "remove-bg", group: "image", app: "remove-bg", accepts: "image", popular: true,
    fr: t("supprimer-fond-image", "Supprimer le fond", "Supprimer le fond d'une image gratuitement", "Enlevez l'arrière-plan d'une photo en quelques secondes et téléchargez un PNG transparent en pleine résolution.", "détourer détourage arrière-plan background transparent png vinted produit",
      ["Déposez une photo, collez-la ou prenez l'exemple.", "L'IA trouve le sujet et retire le fond. Corrigez au pinceau avec « Effacer » ou « Restaurer ».", "Laissez le fond transparent ou mettez une couleur, un flou ou une photo, puis téléchargez."],
      ["Comment enlever le fond d'une image gratuitement ?", "Déposez l'image sur cette page : le fond est retiré dans votre navigateur, puis vous téléchargez un PNG transparent à la taille d'origine. Il n'y a ni compte, ni filigrane."],
      ["Peut-on mettre un autre fond ?", "Oui. Choisissez une couleur, floutez le fond d'origine ou posez une de vos photos derrière le sujet. Une ombre peut être ajoutée."]),
    en: t("remove-background", "Remove background", "Remove Image Background for Free", "Remove the background from a photo in seconds and download a transparent PNG at full resolution.", "cutout background remover transparent png product eraser",
      ["Drop a photo, paste it or use the example.", "AI finds the subject and removes the background. Fix edges with the “Erase” or “Restore” brush.", "Keep it transparent or add a colour, a blur or a photo, then download."],
      ["How do I remove an image background for free?", "Drop the image on this page: the background is removed in your browser and you download a transparent PNG at the original size. No account, no watermark."],
      ["Can I put another background?", "Yes. Pick a colour, blur the original background or place one of your photos behind the subject. You can also add a shadow."]) },
  { id: "upscale", group: "image", app: "image", mode: "upscale", accepts: "image", popular: true,
    fr: t("agrandir-image", "Agrandir une image", "Agrandir une image par IA sans la rendre floue", "Agrandissez une petite photo jusqu'à 4 fois avec l'IA, en gardant des bords et des détails nets.", "upscale hd qualité résolution agrandissement pixel flou",
      ["Choisissez une image trop petite ou un peu floue.", "Lancez l'agrandissement et suivez l'avancement.", "Comparez avant et après, puis téléchargez le résultat."],
      ["Quelle différence avec un simple redimensionnement ?", "Un redimensionnement étire les pixels et donne une image floue. L'IA redessine les contours et les textures probables, ce qui donne une image plus nette."],
      ["L'IA peut-elle retrouver un visage illisible ?", "Non. Elle améliore ce qui est visible, mais elle invente les détails absents. Ne vous en servez pas pour identifier une personne ou une plaque."]),
    en: t("upscale-image", "Upscale an image", "AI Image Upscaler: Enlarge Photos Without Blur", "Enlarge a small photo up to 4 times with AI while keeping edges and details sharp.", "enlarge hd quality resolution enhance pixel blurry",
      ["Choose an image that is too small or slightly soft.", "Start the upscale and follow its progress.", "Compare before and after, then download the result."],
      ["How is this different from resizing?", "Resizing stretches pixels and looks blurry. AI redraws likely edges and textures, which gives a sharper picture."],
      ["Can AI recover an unreadable face?", "No. It improves what is visible but invents missing detail. Do not use it to identify a person or a licence plate."]) },
  { id: "compress-image", group: "image", app: "image", mode: "compress", accepts: "image", popular: true,
    fr: t("compresser-image", "Compresser une image", "Compresser une photo à 200 Ko, 100 Ko ou 50 Ko", "Choisissez un poids maximum en Ko : la photo passe juste en dessous, prête pour un formulaire.", "réduire taille poids ko mo alléger jpg png webp",
      ["Déposez une ou plusieurs images.", "Choisissez 50, 100, 200 ou 500 Ko, tapez votre propre limite ou réglez la qualité.", "Comparez avant et après, puis téléchargez."],
      ["Comment passer une photo sous 200 Ko ?", "Ajoutez la photo et cliquez sur « 200 Ko ». La qualité s'ajuste toute seule, puis les dimensions si cela ne suffit pas. Le poids obtenu s'affiche avant le téléchargement."],
      ["Quel format est le plus léger ?", "Pour une photo, WebP est en général plus léger que JPG à qualité égale. PNG reste utile pour les logos et la transparence."]),
    en: t("compress-image", "Compress an image", "Compress a Photo to 200 KB, 100 KB or 50 KB", "Pick a maximum size in KB: the photo fits just under it, ready for an online form.", "reduce size kb mb lighter jpg png webp",
      ["Drop one or more images.", "Pick 50, 100, 200 or 500 KB, type your own limit or set the quality.", "Compare before and after, then download."],
      ["How do I get a photo under 200 KB?", "Add the photo and click “200 KB”. Quality adjusts by itself, then the dimensions if that is not enough. The final size is shown before you download."],
      ["Which format is the lightest?", "For photos, WebP is usually lighter than JPG at the same quality. PNG remains useful for logos and transparency."]) },
  { id: "convert-image", group: "image", app: "convert", accepts: "image",
    fr: t("convertir-image", "Convertir et redimensionner", "Convertir et redimensionner des images par lot", "Convertissez plusieurs images en JPG, PNG ou WebP et mettez-les toutes à la même taille, en une fois.", "jpg png webp heic avif lot redimensionner taille carré produit boutique",
      ["Ajoutez une ou plusieurs images.", "Choisissez le format et la taille, par exemple un carré sur fond blanc.", "Téléchargez l'image, ou un ZIP s'il y en a plusieurs."],
      ["Comment mettre toutes mes photos produit à la même taille ?", "Choisissez « Taille exacte » puis « Tout garder » : chaque photo est centrée sans être coupée, à la largeur et à la hauteur que vous tapez."],
      ["Les informations cachées de la photo sont-elles gardées ?", "Non. Le lieu, la date et l'appareil enregistrés dans le fichier d'origine sont retirés pendant la conversion."]),
    en: t("convert-image", "Convert and resize", "Convert and Resize Images in Bulk", "Convert several images to JPG, PNG or WebP and bring them all to the same size in one go.", "jpg png webp heic avif bulk batch resize square product shop",
      ["Add one or more images.", "Choose the format and size, for example a square on white.", "Download the image, or a ZIP when there are several."],
      ["How do I give all my product photos the same size?", "Choose “Exact size” then “Keep all”: each photo is centred without being cropped, at the width and height you type."],
      ["Is hidden photo information kept?", "No. The location, date and device stored in the original file are removed during conversion."]) },
  { id: "blur", group: "image", app: "image", mode: "blur", accepts: "image",
    fr: t("flouter-photo", "Flouter une zone", "Flouter une plaque d'immatriculation ou un visage", "Cachez une plaque, un visage ou une adresse sur votre photo avant de publier une annonce.", "cacher visage plaque anonyme censurer pixeliser",
      ["Choisissez votre photo.", "Tracez un cadre, rectangle ou ovale, sur ce qu'il faut cacher.", "Choisissez flou, pixels ou noir, puis téléchargez."],
      ["Comment flouter une plaque d'immatriculation ?", "Ajoutez la photo de la voiture, placez le cadre sur la plaque, puis téléchargez. Pour qu'elle soit vraiment illisible, choisissez le noir ou une force élevée."],
      ["Peut-on retrouver ce qui est flouté ?", "L'image téléchargée ne contient plus les pixels d'origine. Pour un texte ou un code, choisissez le noir ou une force élevée : un flou léger peut parfois se deviner."],
      ["Peut-on flouter plusieurs zones ?", "Oui, autant que nécessaire. Chaque zone se déplace, se redimensionne et se supprime."]),
    en: t("blur-photo", "Blur an area", "Blur a License Plate or a Face in a Photo", "Hide a license plate, a face or an address in your photo before you post it.", "hide face plate anonymize censor pixelate",
      ["Choose your photo.", "Draw a frame, rectangle or oval, over what must be hidden.", "Pick blur, pixels or black, then download."],
      ["How do I blur a license plate?", "Add the photo of the car, place the frame over the plate, then download. Use black or a high strength so it is truly unreadable."],
      ["Can someone undo the blur?", "The downloaded image no longer contains the original pixels. For text or codes, use black or a high strength: light blur can sometimes be guessed."],
      ["Can I blur several areas?", "Yes, as many as you need. Each area can be moved, resized and removed."]) },
  { id: "enhance", group: "image", app: "image", mode: "enhance", accepts: "image",
    fr: t("ameliorer-photo", "Améliorer une photo", "Améliorer une photo : lumière, couleurs, netteté", "Corrigez la lumière, le contraste, les couleurs et la netteté d'une photo, à la main ou en un clic.", "retouche luminosité contraste saturation netteté éclaircir",
      ["Choisissez votre photo.", "Cliquez sur « Automatique » ou réglez lumière, contraste, couleurs et netteté.", "Téléchargez la photo corrigée."],
      ["Comment éclaircir une photo trop sombre ?", "Augmentez d'abord la luminosité, puis un peu le contraste pour garder du relief."]),
    en: t("enhance-photo", "Enhance a photo", "Enhance a Photo: Light, Colour and Sharpness", "Fix the light, contrast, colours and sharpness of a photo, by hand or in one click.", "retouch brightness contrast saturation sharpen lighten",
      ["Choose your photo.", "Click “Automatic” or set light, contrast, colours and sharpness.", "Download the corrected photo."],
      ["How do I lighten a dark photo?", "Raise the brightness first, then add a little contrast to keep depth."]) },
  { id: "photo-text", group: "image", app: "image", mode: "text", accepts: "image",
    fr: t("ajouter-texte-photo", "Texte et prix sur photo", "Ajouter un texte ou un prix sur une photo", "Ajoutez un prix, une taille ou un badge de réduction sur une photo produit.", "écrire promotion badge étiquette annonce vinted leboncoin",
      ["Choisissez votre photo.", "Ajoutez une étiquette ou un texte, changez les couleurs et placez-le où vous voulez.", "Téléchargez l'image, prête à publier."],
      ["Peut-on placer le texte où l'on veut ?", "Oui. Glissez-le n'importe où sur la photo, agrandissez-le ou tournez-le avec les poignées."]),
    en: t("add-text-to-photo", "Text and price on photo", "Add Text or a Price to a Photo", "Add a price, a size or a discount badge to a product photo.", "write sale badge label listing ebay",
      ["Choose your photo.", "Add a label or text, change the colours and place it where you like.", "Download the image, ready to publish."],
      ["Can I place the text anywhere?", "Yes. Drag it anywhere on the photo, and resize or rotate it with the handles."]) },
  { id: "logo", group: "image", app: "image", mode: "logo", accepts: "image",
    fr: t("logo-transparent", "Logo transparent", "Rendre le fond d'un logo transparent", "Retirez le fond uni d'un logo et recadrez-le au plus près, en PNG transparent.", "png fond blanc enlever détourer entreprise",
      ["Choisissez votre logo sur fond uni.", "La couleur du fond est détectée. Réglez la tolérance si besoin.", "Téléchargez le logo en PNG transparent."],
      ["Quand utiliser cet outil plutôt que « Supprimer le fond » ?", "Celui-ci retire une couleur unie avec précision : il est fait pour les logos et les dessins. Pour une photo, l'autre outil est bien meilleur."]),
    en: t("transparent-logo", "Transparent logo", "Make a Logo Background Transparent", "Remove the plain background of a logo and crop it closely, as a transparent PNG.", "png white background remove cutout company",
      ["Choose your logo on a plain background.", "The background colour is detected. Adjust the tolerance if needed.", "Download the logo as a transparent PNG."],
      ["When should I use this instead of “Remove background”?", "This tool removes one plain colour precisely: it is made for logos and drawings. For photos, the other tool is much better."]) },

  // ── PDF ──────────────────────────────────────────────────────────────────
  { id: "pdf-merge", group: "pdf", app: "pdf", mode: "merge", accepts: "pdf", popular: true,
    fr: t("fusionner-pdf", "Fusionner des PDF", "Fusionner des PDF en ligne, sans limite", "Réunissez plusieurs PDF et images en un seul fichier, dans l'ordre que vous voulez.", "réunir assembler combiner joindre pdf",
      ["Ajoutez vos PDF et vos images.", "Glissez les lignes pour les mettre dans l'ordre.", "Téléchargez un seul PDF."],
      ["Combien de fichiers peut-on fusionner ?", "Il n'y a pas de limite fixée. La seule limite est la mémoire de votre appareil."],
      ["La qualité baisse-t-elle ?", "Non. Les pages sont copiées telles quelles, le texte reste sélectionnable."]),
    en: t("merge-pdf", "Merge PDFs", "Merge PDF Files Online, No Limits", "Combine several PDFs and images into one file, in the order you want.", "combine join assemble pdf",
      ["Add your PDFs and images.", "Drag the rows into order.", "Download a single PDF."],
      ["How many files can I merge?", "There is no set limit. The only limit is your device's memory."],
      ["Does quality drop?", "No. Pages are copied as they are and text stays selectable."]) },
  { id: "pdf-sign", group: "pdf", app: "pdf", mode: "sign", accepts: "pdf", popular: true,
    fr: t("signer-pdf", "Signer un PDF", "Signer un PDF gratuit, sans inscription ni envoi", "Dessinez votre signature et placez-la sur le PDF, avec la date et « Lu et approuvé ». Le fichier reste sur votre appareil.", "signature contrat devis bail dessiner",
      ["Ouvrez le PDF à signer.", "Dessinez votre signature à la souris ou au doigt.", "Placez-la au bon endroit et téléchargez."],
      ["Cette signature a-t-elle une valeur légale ?", "C'est une image de votre signature. Elle suffit souvent pour un usage courant, mais ce n'est pas une signature électronique certifiée. Pour un acte important, demandez au destinataire ce qu'il exige."],
      ["Ma signature est-elle conservée ?", "Seulement sur cet appareil, pour la retrouver la prochaine fois. Elle n'est envoyée nulle part, et « Effacer » permet d'en faire une autre."]),
    en: t("sign-pdf", "Sign a PDF", "Sign a PDF Free, No Sign-Up and No Upload", "Draw your signature and place it on the PDF, along with a date or any text. The file stays on your device.", "signature contract agreement lease draw",
      ["Open the PDF to sign.", "Draw your signature with a mouse or finger.", "Place it where it belongs and download."],
      ["Is this signature legally binding?", "It is an image of your signature. It is often enough for everyday use, but it is not a certified electronic signature. For important documents, ask the recipient what they require."],
      ["Is my signature stored?", "Only on this device, so you find it next time. It is never sent anywhere, and “Clear” lets you make a new one."]) },
  { id: "pdf-protect", group: "pdf", app: "pdf-lock", mode: "lock", accepts: "pdf", popular: true,
    fr: t("proteger-pdf", "Protéger un PDF", "Protéger un PDF par mot de passe gratuitement", "Mettez un mot de passe sur un PDF ou une photo de document : sans lui, le fichier ne s'ouvre pas.", "verrouiller mot de passe chiffrer sécuriser confidentiel crypter cadenas identité carte privé",
      ["Déposez un PDF, ou la photo d'un document.", "Tapez un mot de passe, deux fois. Choisissez si l'impression et la copie restent permises.", "Téléchargez le fichier protégé, puis donnez le mot de passe par un autre moyen."],
      ["Comment la personne ouvre-t-elle le fichier ?", "Elle l'ouvre comme n'importe quel PDF, sur ordinateur ou sur téléphone. Son lecteur lui demande le mot de passe. Un très vieux lecteur peut demander une mise à jour."],
      ["Est-ce vraiment sûr ?", "Le contenu est chiffré en AES-256 : sans le mot de passe, il est illisible. La solidité dépend donc de votre mot de passe. Une date de naissance se devine vite, un mot de passe long et au hasard résiste."],
      ["Et si j'oublie le mot de passe ?", "Personne ne peut rouvrir le fichier, même pas nous : nous ne le voyons jamais. Gardez l'original et notez le mot de passe."],
      ["Mon ami peut-il ensuite partager le fichier ?", "Oui. Le mot de passe protège contre ceux qui ne l'ont pas. Une personne qui le connaît peut ouvrir le fichier, le copier ou transmettre le mot de passe."]),
    en: t("protect-pdf", "Protect a PDF", "Password Protect a PDF for Free", "Put a password on a PDF or a photo of a document: without it, the file does not open.", "lock password encrypt secure confidential padlock id card private",
      ["Drop a PDF, or a photo of a document.", "Type a password, twice. Choose whether printing and copying stay allowed.", "Download the protected file, and give the password some other way."],
      ["How does the other person open the file?", "Like any PDF, on a computer or a phone. Their reader asks for the password. A very old reader may need an update."],
      ["Is it really safe?", "The content is encrypted with AES-256: without the password it is unreadable. So the strength depends on your password. A date of birth is quickly guessed, a long random password holds."],
      ["What if I forget the password?", "Nobody can open the file again, not even us: we never see it. Keep the original and write the password down."],
      ["Can my friend share the file afterwards?", "Yes. The password protects against people who do not have it. Someone who knows it can open the file, copy it or pass the password on."]) },
  { id: "pdf-unlock", group: "pdf", app: "pdf-lock", mode: "unlock", accepts: "pdf",
    fr: t("deverrouiller-pdf", "Déverrouiller un PDF", "Retirer le mot de passe d'un PDF que vous connaissez", "Entrez le mot de passe une dernière fois et gardez une copie qui s'ouvre directement.", "enlever supprimer mot de passe ouvrir décrypter débloquer",
      ["Déposez le PDF protégé.", "Entrez son mot de passe.", "Téléchargez une copie sans mot de passe."],
      ["Peut-on ouvrir un PDF sans connaître son mot de passe ?", "Non. Cet outil ne devine pas les mots de passe. Demandez-le à la personne qui vous a envoyé le fichier."]),
    en: t("unlock-pdf", "Unlock a PDF", "Remove a Password You Know From a PDF", "Enter the password one last time and keep a copy that opens directly.", "remove password open decrypt",
      ["Drop the protected PDF.", "Enter its password.", "Download a copy with no password."],
      ["Can I open a PDF without knowing its password?", "No. This tool does not guess passwords. Ask the person who sent you the file."]) },
  { id: "pdf-compress", group: "pdf", app: "pdf", mode: "compress", accepts: "pdf", popular: true,
    fr: t("compresser-pdf", "Compresser un PDF", "Compresser un PDF sans perdre le texte", "Réduisez le poids d'un PDF en allégeant ses photos, sans toucher au texte.", "réduire taille poids mo ko alléger mail",
      ["Ouvrez votre PDF.", "Choisissez le niveau : léger, équilibré ou fort.", "Comparez le poids avant et après, puis téléchargez."],
      ["Pourquoi mon PDF ne devient-il pas plus petit ?", "Seules les photos sont allégées. Un PDF qui ne contient que du texte est déjà léger, on ne peut presque rien gagner."],
      ["Le texte reste-t-il net ?", "Oui. Le texte et les dessins ne sont pas transformés en image, ils restent nets et sélectionnables."]),
    en: t("compress-pdf", "Compress a PDF", "Compress a PDF Without Losing Text", "Make a PDF smaller by lightening its photos, without touching the text.", "reduce size mb kb lighter email",
      ["Open your PDF.", "Choose a level: light, balanced or strong.", "Compare the size before and after, then download."],
      ["Why doesn't my PDF get smaller?", "Only photos are lightened. A PDF that contains only text is already small, so there is almost nothing to gain."],
      ["Does text stay sharp?", "Yes. Text and drawings are not turned into images, so they stay sharp and selectable."]) },
  { id: "pdf-edit", group: "pdf", app: "pdf", mode: "edit", accepts: "pdf",
    fr: t("ecrire-sur-pdf", "Écrire sur un PDF", "Écrire sur un PDF et remplir un formulaire", "Ajoutez du texte n'importe où sur un PDF pour remplir un formulaire ou l'annoter.", "modifier remplir annoter formulaire texte éditer",
      ["Ouvrez le PDF.", "Cliquez sur la page à l'endroit voulu et écrivez.", "Réglez la taille et la couleur, puis téléchargez."],
      ["Peut-on changer le texte déjà présent ?", "Non. Cet outil ajoute du texte par-dessus la page. Pour changer le texte d'origine, il faut le document de départ, par exemple le fichier Word."]),
    en: t("edit-pdf", "Write on a PDF", "Write on a PDF and Fill in Forms", "Add text anywhere on a PDF to fill in a form or annotate it.", "edit fill annotate form text",
      ["Open the PDF.", "Click the page where you want to write, and type.", "Set the size and colour, then download."],
      ["Can I change the existing text?", "No. This tool adds text on top of the page. To change the original text you need the source document, such as the Word file."]) },
  { id: "pdf-split", group: "pdf", app: "pdf", mode: "split", accepts: "pdf",
    fr: t("diviser-pdf", "Diviser un PDF", "Diviser un PDF et extraire des pages", "Gardez seulement les pages utiles, ou séparez chaque page dans son propre PDF.", "découper séparer extraire pages supprimer",
      ["Ouvrez votre PDF.", "Choisissez les pages, puis ce qu'il faut garder : elles, ou tout sauf elles.", "Téléchargez le PDF, ou un fichier par page dans un ZIP."],
      ["Comment extraire une seule page ?", "Choisissez-la, gardez « Les pages choisies » et téléchargez. Pour avoir chaque page à part, prenez « Une page par fichier »."]),
    en: t("split-pdf", "Split a PDF", "Split a PDF and Extract Pages", "Keep only the pages you need, or save each page as its own PDF.", "separate extract pages delete cut",
      ["Open your PDF.", "Choose pages, then what to keep: those, or everything else.", "Download the PDF, or one file per page in a ZIP."],
      ["How do I extract a single page?", "Select it, keep “Selected pages” and download. To get every page separately, choose “One page per file”."]) },
  { id: "pdf-organize", group: "pdf", app: "pdf", mode: "organize", accepts: "pdf",
    fr: t("organiser-pdf", "Tourner et trier un PDF", "Tourner, trier et supprimer des pages PDF", "Remettez à l'endroit des pages scannées, changez leur ordre et supprimez celles en trop.", "rotation pivoter ordre réorganiser supprimer page scan",
      ["Ouvrez votre PDF.", "Tournez, déplacez ou supprimez les pages.", "Téléchargez le PDF remis en ordre."],
      ["La rotation est-elle enregistrée ?", "Oui. La page s'ouvrira dans le bon sens dans tous les lecteurs de PDF."]),
    en: t("organize-pdf", "Rotate and sort a PDF", "Rotate, Reorder and Delete PDF Pages", "Turn scanned pages the right way up, change their order and delete the extra ones.", "rotation order reorganize delete page scan",
      ["Open your PDF.", "Rotate, move or delete pages.", "Download the tidy PDF."],
      ["Is the rotation saved?", "Yes. The page opens the right way up in every PDF reader."]) },
  { id: "pdf-to-word", group: "pdf", app: "pdf", mode: "word", accepts: "pdf",
    fr: t("pdf-en-word", "PDF en Word", "Convertir un PDF en Word modifiable", "Récupérez le texte, les titres, les tableaux et les images d'un PDF dans un document Word que vous pouvez modifier.", "convertir docx modifier texte éditable extraire copier",
      ["Ouvrez votre PDF.", "Vérifiez le texte repris. Choisissez les pages, et gardez ou non les images.", "Téléchargez le fichier Word, ou le texte seul."],
      ["La mise en page est-elle identique ?", "Presque, pas toujours. Le texte, les titres, les listes, les tableaux simples et les images sont repris ; une page très graphique peut bouger. « Copie en images » garde l'apparence exacte, mais le texte n'est plus modifiable."],
      ["Peut-on convertir un document scanné ?", "Les pages passent dans Word comme des images. Un scan ne contient pas de texte, et cet outil ne le devine pas."]),
    en: t("pdf-to-word", "PDF to Word", "Convert a PDF to Editable Word", "Get the text, headings, tables and pictures of a PDF into a Word document you can edit.", "convert docx edit text editable extract copy",
      ["Open your PDF.", "Check the extracted text. Choose the pages, and whether to keep pictures.", "Download the Word file, or just the text."],
      ["Is the layout identical?", "Almost, not always. Text, headings, lists, simple tables and pictures are carried over; a very graphic page may shift. “Picture copy” keeps the exact look, but the text can no longer be edited."],
      ["Can I convert a scanned document?", "Pages go into Word as pictures. A scan contains no text, and this tool does not guess it."]) },
  { id: "pdf-to-jpg", group: "pdf", app: "pdf", mode: "jpg", accepts: "pdf",
    fr: t("pdf-en-jpg", "PDF en JPG", "Convertir un PDF en images JPG", "Transformez chaque page d'un PDF en image JPG de bonne qualité.", "convertir image photo page",
      ["Ouvrez votre PDF.", "Cliquez sur une page pour la retirer. Choisissez JPG ou PNG et la qualité.", "Téléchargez l'image, ou un ZIP s'il y en a plusieurs."],
      ["Quelle est la taille des images ?", "Une page A4 donne environ 1240 × 1754 pixels en « Bonne » qualité, et 2480 × 3508 en « Impression »."]),
    en: t("pdf-to-jpg", "PDF to JPG", "Convert a PDF to JPG Images", "Turn each page of a PDF into a good-quality JPG image.", "convert image photo page",
      ["Open your PDF.", "Click a page to leave it out. Choose JPG or PNG and the quality.", "Download the image, or a ZIP when there are several."],
      ["How large are the images?", "An A4 page gives about 1240 × 1754 pixels in “Good” quality, and 2480 × 3508 in “Print”."]) },
  { id: "jpg-to-pdf", group: "pdf", app: "pdf", mode: "images", accepts: "image",
    fr: t("jpg-en-pdf", "JPG en PDF", "Convertir des images JPG en PDF", "Réunissez des photos ou des captures d'écran dans un seul PDF, une image par page.", "convertir photo image png scan justificatif",
      ["Ajoutez vos images.", "Mettez-les dans l'ordre et tournez-les si besoin.", "Téléchargez un seul PDF."],
      ["Peut-on mélanger images et PDF ?", "Oui, avec l'outil « Fusionner des PDF » : il accepte les deux et les réunit dans un seul fichier."]),
    en: t("jpg-to-pdf", "JPG to PDF", "Convert JPG Images to PDF", "Gather photos or screenshots into a single PDF, one image per page.", "convert photo picture png scan",
      ["Add your images.", "Put them in order and rotate them if needed.", "Download a single PDF."],
      ["Can I mix images and PDFs?", "Yes, with the “Merge PDF” tool: it accepts both and puts everything in a single file."]) },
  { id: "pdf-watermark", group: "pdf", app: "pdf", mode: "watermark", accepts: "pdf",
    fr: t("filigrane-pdf", "Filigrane et numéros", "Ajouter un filigrane ou des numéros à un PDF", "Écrivez « Copie » ou « Brouillon » en travers de chaque page, et numérotez-les.", "watermark confidentiel copie dossier location numéroter pagination",
      ["Ouvrez votre PDF.", "Écrivez le filigrane ou cochez les numéros de page.", "Téléchargez le PDF marqué."],
      ["Pourquoi mettre un filigrane sur une pièce d'identité ?", "Écrire « Dossier de location, janvier » limite la réutilisation de la copie par quelqu'un d'autre. Le filigrane ne rend pas l'usage impossible, mais il le complique."]),
    en: t("watermark-pdf", "Watermark and numbers", "Add a Watermark or Page Numbers to a PDF", "Write “Copy” or “Draft” across every page, and number them.", "confidential copy stamp numbering pagination",
      ["Open your PDF.", "Type the watermark or tick page numbers.", "Download the marked PDF."],
      ["Why watermark a copy of an ID?", "Writing “Rental application, January” makes the copy harder to reuse. A watermark does not make misuse impossible, but it complicates it."]) },

  // ── Documents ────────────────────────────────────────────────────────────
  { id: "document", group: "doc", app: "document", popular: true,
    fr: t("rapport-document", "Rapport de stage et document", "Rapport de stage : modèle gratuit Word et PDF", "Écrivez un rapport, un mémoire ou un compte rendu en vraies pages A4, avec sommaire automatique, puis téléchargez en PDF ou Word.", "word traitement texte écrire rapport stage mémoire dissertation sommaire compte rendu cahier charges docx google docs",
      ["Partez d'un plan : rapport de stage, compte rendu ou page blanche.", "Écrivez. Page de garde, sommaire et numéros se placent tout seuls.", "Regardez les pages, puis téléchargez en PDF ou en Word."],
      ["Comment faire un sommaire automatique ?", "Mettez vos titres en « Titre 1 » ou « Titre 2 » et cochez « Sommaire automatique ». Il se remplit avec les bons numéros de page."],
      ["Comment avoir le modèle de rapport de stage en Word ?", "Le modèle s'ouvre tout seul : introduction, entreprise, missions et bilan. Cliquez sur « Télécharger en Word » pour l'emporter tel quel, ou remplissez-le ici."],
      ["Mon tuteur peut-il relire mon rapport ?", "Oui. Téléchargez-le en Word et envoyez-le : il pourra corriger et commenter dans son logiciel."],
      ["Mon texte est-il enregistré ?", "Oui, sur cet appareil, dans ce navigateur, au fur et à mesure. Téléchargez une copie avant de changer d'ordinateur."]),
    en: t("write-document", "Report and document", "Write a Report Online: Free PDF and Word", "Write a report, dissertation or meeting minutes on real A4 pages, with automatic contents, then download as PDF or Word.", "word processor writing report internship dissertation essay minutes docx google docs",
      ["Start from an outline: internship report, minutes or a blank page.", "Write. The cover page, contents and page numbers take care of themselves.", "See the pages, then download as PDF or Word."],
      ["How do I make an automatic table of contents?", "Set your headings to “Heading 1” or “Heading 2” and tick “Automatic outline”. It fills in with the right page numbers."],
      ["Can my supervisor proofread my report?", "Yes. Download it as Word and send it: they can correct and comment in their own software."],
      ["Is my text saved?", "Yes, on this device, in this browser, as you go. Download a copy before you change computers."]) },
  { id: "cv", group: "doc", app: "cv", popular: true,
    fr: t("creer-cv", "Créer un CV", "Créer un CV gratuit : 15 modèles, photo et PDF", "Choisissez un modèle parmi 15, écrivez votre CV, ajoutez votre photo et téléchargez un vrai PDF, gratuitement.", "curriculum vitae modèle emploi alternance stage étudiant ats photo annonce",
      ["Choisissez un modèle parmi 15.", "Écrivez votre texte, ajoutez votre photo, réglez la couleur.", "Collez l'annonce pour voir les mots qui manquent, puis téléchargez en PDF."],
      ["Le téléchargement est-il vraiment gratuit ?", "Oui. Il n'y a ni paiement, ni compte, ni filigrane au moment de télécharger."],
      ["Les logiciels de recrutement peuvent-ils lire le CV ?", "Le PDF contient du vrai texte dans un ordre logique, que ces logiciels savent lire. Le modèle « Texte pur » est le plus simple à lire pour eux. Aucun outil ne peut garantir qu'un CV sera retenu."],
      ["Comment adapter mon CV à une annonce ?", "Ouvrez « Annonce » et collez le texte : Cutova compare ses mots avec votre CV, sur votre appareil, et montre ceux qui manquent. Ajoutez seulement ce que vous savez vraiment faire."],
      ["Où est enregistré mon CV ?", "Sur cet appareil, dans ce navigateur. Il n'est pas envoyé en ligne. Téléchargez le PDF pour en garder une copie."]),
    en: t("resume-builder", "Create a resume", "Free Resume Builder: 15 Templates, Photo and PDF", "Pick one of 15 templates, write your resume, add your photo and download a real PDF, for free.", "cv curriculum vitae template job internship student ats photo",
      ["Pick one of 15 templates.", "Write your text, add your photo, set the colour.", "Paste the job ad to see which words are missing, then download the PDF."],
      ["Is the download really free?", "Yes. There is no payment, account or watermark when you download."],
      ["Can applicant tracking systems read it?", "The PDF contains real text in a logical order, which those systems can read. The plain text template is the easiest for them. No tool can guarantee that a resume will be selected."],
      ["How do I match my resume to a job ad?", "Open “Job ad” and paste the text: Cutova compares its words with your resume, on your device, and shows what is missing. Only add what you can really do."],
      ["Where is my resume saved?", "On this device, in this browser. It is not sent online. Download the PDF to keep a copy."]) },
  { id: "letter", group: "doc", app: "letter", popular: true,
    fr: t("lettre-de-motivation", "Lettre de motivation", "Lettre de motivation à remplir, en PDF", "Écrivez une lettre bien présentée, assortie à votre CV, et téléchargez-la en PDF ou en Word.", "candidature emploi alternance stage courrier modèle",
      ["Vos coordonnées viennent de votre CV si vous l'avez rempli.", "Complétez le destinataire, l'objet et le texte. Ajoutez votre signature si besoin.", "Téléchargez la lettre en PDF ou en Word."],
      ["Quelle longueur doit faire une lettre ?", "Une page. Trois paragraphes suffisent : pourquoi cette entreprise, ce que vous apportez, puis une proposition de rendez-vous."]),
    en: t("cover-letter", "Cover letter", "Cover Letter Maker With PDF Download", "Write a well-presented letter that matches your resume and download it as PDF or Word.", "application job internship template",
      ["Your details are taken from your resume if you filled it in.", "Complete the recipient, subject and text. Add your signature if needed.", "Download the letter as PDF or Word."],
      ["How long should a cover letter be?", "One page. Three paragraphs are enough: why this company, what you bring, then a proposal to meet."]) },
  { id: "invoice", group: "doc", app: "invoice", popular: true,
    fr: t("facture-devis", "Facture et devis", "Facture et devis gratuits, avec ou sans TVA", "Remplissez votre facture ou votre devis, avec ou sans TVA : les totaux se calculent, puis vous téléchargez le PDF.", "auto-entrepreneur micro-entreprise tva total siret facturation",
      ["Choisissez facture ou devis et remplissez vos informations.", "Ajoutez les lignes : quantité, prix, TVA. Les totaux se calculent.", "Téléchargez le PDF."],
      ["Et si je ne facture pas la TVA ?", "Décochez « Appliquer la TVA » : la colonne disparaît et la mention « TVA non applicable, art. 293 B du CGI » est ajoutée."],
      ["Est-ce une facture électronique ?", "Non, c'est un PDF simple. En France, la facturation électronique entre entreprises se met en place par étapes : vérifiez sur impots.gouv.fr si elle vous concerne."]),
    en: t("invoice-generator", "Invoice and quote", "Free Invoice and Quote Maker, With or Without Tax", "Fill in your invoice or quote, with or without tax: totals are worked out for you, then download the PDF.", "freelance vat tax total billing estimate",
      ["Choose invoice or quote and fill in your details.", "Add lines: quantity, price, tax. Totals are calculated.", "Download the PDF."],
      ["Does it work without tax?", "Yes. Untick “Charge VAT” and the tax column disappears."],
      ["Is it valid in my country?", "Required details differ from one country to another. Check your local rules, then use the notes field for any extra wording."]) },
  { id: "signature", group: "doc", app: "image", mode: "signature", accepts: "image",
    fr: t("signature-transparente", "Signature transparente", "Transformer une signature papier en PNG transparent", "Photographiez votre signature sur papier et obtenez une image sans fond, à coller dans vos documents.", "scanner signature png word fond blanc",
      ["Signez sur une feuille blanche et prenez-la en photo, ou dessinez directement ici.", "Réglez le nettoyage du papier et la couleur de l'encre.", "Téléchargez la signature en PNG transparent."],
      ["Comment réussir la photo ?", "Utilisez un stylo foncé, une feuille blanche et une lumière égale, sans ombre."]),
    en: t("transparent-signature", "Transparent signature", "Turn a Paper Signature Into a Transparent PNG", "Photograph your signature on paper and get an image without background to paste into documents.", "scan signature png word white background",
      ["Sign on white paper and take a photo, or draw directly here.", "Adjust the paper cleaning and the ink colour.", "Download the signature as a transparent PNG."],
      ["How do I take a good photo?", "Use a dark pen, white paper and even light with no shadow."]) },
  { id: "profile-photo", group: "doc", app: "image", mode: "id", accepts: "image",
    fr: t("photo-cv-linkedin", "Photo de CV ou LinkedIn", "Recadrer une photo pour un CV ou LinkedIn", "Cadrez votre visage au bon format pour un CV, LinkedIn ou une planche à imprimer.", "portrait identité profil carré planche",
      ["Choisissez votre portrait.", "Choisissez le format et placez votre visage.", "Téléchargez la photo ou une planche à imprimer."],
      ["Est-ce valable pour une carte d'identité ?", "Non. Cet outil sert aux CV et aux réseaux. Une photo d'identité officielle doit respecter des règles précises : passez par un service agréé."]),
    en: t("profile-photo", "Resume or LinkedIn photo", "Crop a Photo for a Resume or LinkedIn", "Frame your face at the right size for a resume, LinkedIn or a printable sheet.", "portrait profile square headshot",
      ["Choose your portrait.", "Pick a format and position your face.", "Download the photo or a printable sheet."],
      ["Can I use it for a passport?", "No. This tool is for resumes and social profiles. Official ID photos follow strict rules: use an approved service."]) },

  // ── Design ───────────────────────────────────────────────────────────────
  { id: "poster", group: "design", app: "design", mode: "poster", popular: true,
    fr: t("creer-affiche", "Créer une affiche", "Créer une affiche gratuite en ligne", "Partez d'un modèle, changez le texte et les images, puis téléchargez votre affiche A4 en PDF ou en PNG.", "flyer événement a4 imprimer modèle éditeur design",
      ["Choisissez un modèle ou une page vide.", "Changez les textes, les couleurs et les photos, déplacez tout librement.", "Téléchargez en PDF pour imprimer, ou en PNG pour partager."],
      ["Peut-on imprimer l'affiche ?", "Oui. Le PDF est au format A4 exact, prêt pour une imprimante de maison ou de bureau. Pour un imprimeur, demandez s'il lui faut un fond perdu."],
      ["Peut-on détourer une photo dans l'éditeur ?", "Oui. Sélectionnez la photo puis « Détourer » : l'IA la découpe sans quitter votre affiche."]),
    en: t("poster-maker", "Create a poster", "Free Online Poster Maker", "Start from a template, change text and images, then download your A4 poster as a PDF or PNG.", "flyer event a4 print template editor design",
      ["Pick a template or a blank page.", "Change text, colours and photos, and move everything freely.", "Download a PDF to print or a PNG to share."],
      ["Can I print the poster?", "Yes. The PDF is exact A4, ready for a home or office printer. For a print shop, ask whether bleed is needed."],
      ["Can I remove a photo's background in the editor?", "Yes. Select the photo then “Cut out”: AI cuts it out without leaving your poster."]) },
  { id: "presentation", group: "design", app: "design", mode: "presentation", popular: true,
    fr: t("creer-presentation", "Présentation", "Créer une présentation gratuite en ligne", "Partez d'un modèle de plusieurs pages, ajoutez textes, photos et formes, puis présentez en plein écran ou téléchargez un PDF.", "diaporama slides powerpoint exposé soutenance rapport stage pitch diapositives",
      ["Choisissez un modèle.", "Double-cliquez sur un texte pour le changer, puis ajoutez des pages et des photos.", "Présentez en plein écran, ou téléchargez toutes les pages en PDF."],
      ["Peut-on présenter sans télécharger ?", "Oui. Le bouton « Présenter » affiche vos pages en plein écran. Avancez avec les flèches du clavier ou un clic."],
      ["Peut-on projeter depuis un autre ordinateur ?", "Oui. Téléchargez le PDF : il s'ouvre partout, avec une page par diapositive."]),
    en: t("presentation-maker", "Presentation", "Free Online Presentation Maker", "Start from a multi-page template, add text, photos and shapes, then present full screen or download a PDF.", "slides slideshow powerpoint talk deck pitch internship report",
      ["Pick a template.", "Double-click text to change it, then add pages and photos.", "Present full screen, or download every page as a PDF."],
      ["Can I present without downloading?", "Yes. The “Present” button shows your pages full screen. Move with the arrow keys or a click."],
      ["Can I present from another computer?", "Yes. Download the PDF: it opens anywhere, with one page per slide."]) },
  { id: "instagram", group: "design", app: "design", mode: "square", popular: true,
    fr: t("publication-instagram", "Publication Instagram", "Créer une publication Instagram gratuite", "Partez d'un modèle carré ou portrait, puis ajoutez vos photos, vos textes et vos couleurs.", "post réseau social carré facebook visuel annonce",
      ["Choisissez un modèle.", "Changez la photo et le texte.", "Téléchargez l'image en 1080 × 1080 pixels, ou en portrait 1080 × 1350."],
      ["Quel format choisir ?", "Le portrait prend plus de place dans le fil. Le carré reste utile pour une grille régulière. Le format se change dans « Modèles »."]),
    en: t("instagram-post-maker", "Instagram post", "Free Instagram Post Maker", "Start from a square or portrait template, then add your photos, text and colours.", "social media square facebook visual ad",
      ["Pick a template.", "Change the photo and text.", "Download the image at 1080 × 1080 pixels, or portrait at 1080 × 1350."],
      ["Which format should I choose?", "Portrait takes more room in the feed. Square is still useful for a regular grid. Change the format in “Templates”."]) },
  { id: "story", group: "design", app: "design", mode: "story",
    fr: t("creer-story", "Story et format vertical", "Créer une story verticale gratuite", "Créez une story de 1080 × 1920 pixels pour Instagram, TikTok, Facebook ou WhatsApp.", "tiktok whatsapp facebook vertical reel statut",
      ["Choisissez un modèle vertical.", "Ajoutez votre photo et un message court.", "Téléchargez l'image et publiez-la."],
      ["Où placer le texte ?", "Gardez le haut et le bas de l'image libres : les applications y affichent le nom du compte et les boutons."]),
    en: t("story-maker", "Vertical story", "Free Vertical Story Maker", "Create a 1080 × 1920 pixel story for Instagram, TikTok, Facebook or WhatsApp.", "tiktok whatsapp facebook vertical reel status",
      ["Pick a vertical template.", "Add your photo and a short message.", "Download the image and publish it."],
      ["Where should text go?", "Keep the top and bottom clear: apps show the account name and buttons there."]) },
  { id: "thumbnail", group: "design", app: "design", mode: "thumbnail",
    fr: t("miniature-youtube", "Miniature YouTube", "Créer une miniature YouTube gratuite", "Créez une miniature de 1280 × 720 pixels avec un gros titre et votre photo détourée.", "vignette vidéo chaîne thumbnail",
      ["Choisissez un modèle.", "Ajoutez votre photo, cliquez sur « Détourer » et écrivez un titre court.", "Téléchargez l'image et ajoutez-la à votre vidéo."],
      ["Comment rendre une miniature lisible ?", "Trois ou quatre mots très gros, un fort contraste et un seul sujet. Regardez-la en tout petit avant de publier."]),
    en: t("youtube-thumbnail-maker", "YouTube thumbnail", "Free YouTube Thumbnail Maker", "Create a 1280 × 720 pixel thumbnail with a big title and your cut-out photo.", "video channel cover",
      ["Pick a template.", "Add your photo, click “Cut out” and write a short title.", "Download the image and add it to your video."],
      ["What makes a thumbnail readable?", "Three or four very large words, strong contrast and one subject. Look at it very small before publishing."]) },
  { id: "tiktok", group: "design", app: "design", mode: "tiktok",
    fr: t("couverture-tiktok", "Couverture TikTok", "Créer une couverture ou une image TikTok gratuite", "Créez une image de 1080 × 1920 pixels pour TikTok, avec un titre qui reste lisible entre les boutons.", "tik tok vertical video cover miniature photo carrousel",
      ["Choisissez un modèle vertical.", "Écrivez un titre court et mettez votre photo.", "Téléchargez l'image et choisissez-la comme couverture dans TikTok."],
      ["Quelle partie de l'image TikTok cache-t-il ?", "Le bas et le côté droit portent la légende et les boutons. Gardez votre titre au centre."],
      ["Quelle taille faut-il ?", "1080 × 1920 pixels, le format d'une vidéo verticale. L'image téléchargée a déjà cette taille."]),
    en: t("tiktok-cover-maker", "TikTok cover", "Free TikTok Cover Maker", "Make a 1080 × 1920 pixel image for TikTok, with a title that stays clear of the buttons.", "tik tok vertical video thumbnail photo carousel",
      ["Pick a vertical template.", "Write a short title and add your photo.", "Download the image and choose it as the cover in TikTok."],
      ["Which part of the picture does TikTok hide?", "The bottom and right side hold the caption and buttons. Keep your title in the centre."],
      ["What size should it be?", "1080 × 1920 pixels, the size of a vertical video. The downloaded image already has it."]) },
  { id: "snapchat", group: "design", app: "design", mode: "snapchat",
    fr: t("story-snapchat", "Story Snapchat", "Créer une story Snapchat gratuite", "Préparez une image verticale de 1080 × 1920 pixels pour votre story Snapchat, avec photo, texte et formes.", "snap story vertical image filtre",
      ["Partez d'un modèle.", "Ajoutez une photo, du texte et des formes.", "Enregistrez l'image, puis ajoutez-la depuis Memories dans Snapchat."],
      ["Comment mettre cette image dans Snapchat ?", "Enregistrez-la sur votre téléphone. Dans Snapchat, ouvrez Mémories, choisissez la pellicule, puis envoyez l'image dans votre story."]),
    en: t("snapchat-story-maker", "Snapchat story", "Free Snapchat Story Maker", "Prepare a 1080 × 1920 pixel vertical picture for your Snapchat story, with photo, text and shapes.", "snap story vertical image",
      ["Start from a template.", "Add a photo, some text and shapes.", "Save the picture, then add it from Memories in Snapchat."],
      ["How do I put this picture on Snapchat?", "Save it on your phone. In Snapchat, open Memories, choose the camera roll, then send the picture to your story."]) },
  { id: "pinterest", group: "design", app: "design", mode: "pinterest",
    fr: t("epingle-pinterest", "Épingle Pinterest", "Créer une épingle Pinterest gratuite", "Créez une épingle verticale de 1000 × 1500 pixels pour une recette, un tutoriel ou un produit.", "pin tableau image verticale recette deco",
      ["Choisissez un modèle vertical.", "Mettez votre photo et un titre qui dit ce que l'on va apprendre.", "Téléchargez l'épingle en PNG."],
      ["Quelle taille pour une épingle ?", "1000 × 1500 pixels, soit deux de large pour trois de haut. Une image plus haute risque d'être coupée dans le fil."]),
    en: t("pinterest-pin-maker", "Pinterest pin", "Free Pinterest Pin Maker", "Make a 1000 × 1500 pixel vertical pin for a recipe, a tutorial or a product.", "board vertical image recipe decor",
      ["Pick a vertical template.", "Add your photo and a title that says what people will learn.", "Download the pin as a PNG."],
      ["What size should a pin be?", "1000 × 1500 pixels, two wide by three high. A taller picture may be cropped in the feed."]) },
  { id: "facebook-post", group: "design", app: "design", mode: "facebook",
    fr: t("publication-facebook", "Publication Facebook", "Créer une publication Facebook gratuite", "Préparez une image pour annoncer un événement, une promotion ou une nouvelle sur Facebook.", "post page groupe annonce evenement",
      ["Choisissez un modèle : concert, offre, recrutement…", "Changez le texte et la photo.", "Téléchargez l'image et publiez-la sur votre page ou dans un groupe."],
      ["Quelle taille a l'image ?", "1200 × 1200 pixels, un carré net sur téléphone comme sur ordinateur."]),
    en: t("facebook-post-maker", "Facebook post", "Free Facebook Post Maker", "Prepare a picture to announce an event, an offer or some news on Facebook.", "page group announcement event",
      ["Pick a template: concert, offer, hiring…", "Change the text and the photo.", "Download the picture and post it on your page or in a group."],
      ["What size is the picture?", "1200 × 1200 pixels, a square that looks sharp on phones and computers."]) },
  { id: "linkedin-banner", group: "design", app: "design", mode: "linkedin-banner",
    fr: t("banniere-linkedin", "Bannière LinkedIn", "Créer une bannière LinkedIn gratuite", "Créez l'image de fond de votre profil LinkedIn, 1584 × 396 pixels, avec le texte à droite de votre photo.", "couverture profil emploi stage recherche photo fond",
      ["Choisissez une bannière.", "Écrivez votre métier ou ce que vous cherchez.", "Téléchargez l'image et ajoutez-la en haut de votre profil."],
      ["Pourquoi le texte est-il à droite ?", "Votre photo de profil couvre le bas gauche de la bannière. À droite, le texte reste visible sur ordinateur comme sur téléphone."]),
    en: t("linkedin-banner-maker", "LinkedIn banner", "Free LinkedIn Banner Maker", "Make your LinkedIn profile background, 1584 × 396 pixels, with text placed right of your photo.", "cover profile job internship background",
      ["Pick a banner.", "Write your job or what you are looking for.", "Download the picture and add it at the top of your profile."],
      ["Why is the text on the right?", "Your profile photo covers the bottom left of the banner. On the right, text stays visible on computers and phones."]) },
  { id: "youtube-banner", group: "design", app: "design", mode: "youtube-banner",
    fr: t("banniere-youtube", "Bannière YouTube", "Créer une bannière YouTube gratuite", "Créez la bannière de votre chaîne, 2560 × 1440 pixels, avec le texte au centre pour tous les écrans.", "chaine couverture video youtubeur",
      ["Choisissez une bannière à texte centré.", "Écrivez le nom de la chaîne et vos jours de publication.", "Téléchargez l'image et ajoutez-la dans la personnalisation de votre chaîne."],
      ["Pourquoi une si grande image ?", "La télévision affiche l'image entière, l'ordinateur une bande et le téléphone seulement le centre. Gardez donc les textes dans les 1546 × 423 pixels du milieu."]),
    en: t("youtube-banner-maker", "YouTube banner", "Free YouTube Banner Maker", "Make your channel banner, 2560 × 1440 pixels, with text in the centre for every screen.", "channel art cover video",
      ["Pick a banner with centred text.", "Write the channel name and your upload days.", "Download the picture and add it in your channel customisation."],
      ["Why is the picture so big?", "A TV shows the whole picture, a computer shows a strip and a phone only the centre. Keep text inside the middle 1546 × 423 pixels."]) },
  { id: "flyer", group: "design", app: "design", mode: "flyer",
    fr: t("creer-flyer", "Flyer A5", "Créer un flyer A5 gratuit à imprimer", "Préparez un flyer A5 pour un événement, une ouverture ou une promotion, et téléchargez-le en PDF.", "tract prospectus depliant imprimer evenement a5",
      ["Choisissez un modèle.", "Écrivez qui, quoi, où et quand. Ajoutez une photo.", "Téléchargez le PDF à la taille réelle."],
      ["Peut-on ajouter un code QR au flyer ?", "Oui. Créez-le avec l'outil « Code QR », puis ajoutez l'image téléchargée dans « Photos »."],
      ["Comment en imprimer deux par feuille ?", "Une feuille A4 contient deux flyers A5. Dans la fenêtre d'impression, choisissez « 2 pages par feuille »."]),
    en: t("flyer-maker", "A5 flyer", "Free A5 Flyer Maker to Print", "Prepare an A5 flyer for an event, an opening or an offer, and download it as a PDF.", "leaflet handout print event a5",
      ["Pick a template.", "Write who, what, where and when. Add a photo.", "Download the PDF at real size."],
      ["Can I add a QR code to the flyer?", "Yes. Make it with the QR code tool, then add the downloaded image in “Photos”."],
      ["How do I print two per sheet?", "One A4 sheet holds two A5 flyers. In the print window, choose “2 pages per sheet”."]) },
  { id: "invitation", group: "design", app: "design", mode: "invitation",
    fr: t("creer-invitation", "Invitation", "Créer une invitation gratuite", "Créez une invitation d'anniversaire, de mariage ou de fête, à imprimer ou à envoyer par message.", "anniversaire mariage fete faire-part bapteme carte",
      ["Choisissez l'occasion et un modèle.", "Écrivez les noms, la date et l'adresse.", "Téléchargez en PDF pour imprimer ou en PNG pour l'envoyer."],
      ["Quelle taille a l'invitation ?", "105 × 148 mm, le format A6. Elle entre dans une enveloppe C6 courante."]),
    en: t("invitation-maker", "Invitation", "Free Invitation Maker", "Create a birthday, wedding or party invitation to print or send by message.", "birthday wedding party baby shower card",
      ["Choose the occasion and a template.", "Write the names, date and address.", "Download a PDF to print or a PNG to send."],
      ["What size is the invitation?", "105 × 148 mm, the A6 format. It fits a common C6 envelope."]) },
  { id: "certificate", group: "design", app: "design", mode: "certificate",
    fr: t("creer-diplome", "Diplôme et attestation", "Créer un diplôme ou une attestation à imprimer", "Créez un diplôme A4 pour une formation, un club ou un enfant, seul ou en série à partir d'une liste de noms.", "certificat attestation formation ecole bravo recompense",
      ["Choisissez un modèle classique, sobre ou pour enfant.", "Écrivez le nom, le motif et la date.", "Téléchargez le PDF A4 et signez-le."],
      ["Comment faire trente diplômes d'un coup ?", "Gardez « Prénom Nom » sur le modèle, puis collez votre liste dans « En série ». Vous obtenez un PDF de trente pages."]),
    en: t("certificate-maker", "Certificate", "Free Certificate Maker to Print", "Create an A4 certificate for a course, a club or a child, one at a time or in bulk from a list of names.", "diploma award training school reward",
      ["Pick a classic, modern or kids' template.", "Write the name, the reason and the date.", "Download the A4 PDF and sign it."],
      ["How do I make thirty certificates at once?", "Keep “First Last” on the template, then paste your list in “In bulk”. You get a thirty-page PDF."]) },
  { id: "business-card", group: "design", app: "design", mode: "card",
    fr: t("carte-de-visite", "Carte de visite", "Créer une carte de visite gratuite", "Créez une carte de visite au format 85 × 55 mm et téléchargez-la en PDF pour l'imprimer.", "professionnel entreprise imprimer contact",
      ["Choisissez un modèle de carte.", "Écrivez votre nom, votre métier et vos coordonnées, ajoutez votre logo.", "Téléchargez le PDF à la bonne taille."],
      ["Le PDF est-il à la taille réelle ?", "Oui, 85 × 55 mm, le format courant en Europe. Gardez les textes à 5 mm du bord au moins."]),
    en: t("business-card-maker", "Business card", "Free Business Card Maker", "Create an 85 × 55 mm business card and download it as a PDF to print.", "professional company print contact",
      ["Pick a card template.", "Write your name, job and contact details, add your logo.", "Download the PDF at the right size."],
      ["Is the PDF at real size?", "Yes, 85 × 55 mm, the common European size. Keep text at least 5 mm from the edge."]) },
  { id: "qr", group: "design", app: "qr", popular: true,
    fr: t("code-qr", "Code QR", "Code QR gratuit, sans inscription ni expiration", "Créez un code QR pour un site, un texte, le Wi-Fi ou un contact, en PNG ou en SVG. Il n'expire jamais.", "qrcode qr code wifi menu lien contact vcard",
      ["Choisissez le type : lien, texte, Wi-Fi ou contact.", "Remplissez le contenu et choisissez les couleurs.", "Téléchargez le code en PNG ou en SVG."],
      ["Le code peut-il expirer ?", "Non. L'information est écrite dans le dessin lui-même et ne passe par aucun service. Il marche tant que votre lien existe."],
      ["Peut-on changer le lien après impression ?", "Non, il faut créer un nouveau code. Testez-le avec votre téléphone avant d'imprimer."]),
    en: t("qr-code-generator", "QR code", "Free QR Code Generator, No Sign-Up, Never Expires", "Create a QR code for a website, text, Wi-Fi or contact, as PNG or SVG. It never expires.", "qrcode wifi menu link contact vcard",
      ["Choose the type: link, text, Wi-Fi or contact.", "Fill in the content and pick colours.", "Download the code as PNG or SVG."],
      ["Can the code expire?", "No. The information is written in the drawing itself and goes through no service. It works as long as your link exists."],
      ["Can I change the link after printing?", "No, you need a new code. Test it with your phone before printing."]) },
  { id: "chart", group: "design", app: "chart",
    fr: t("creer-graphique", "Créer un graphique", "Créer un graphique en ligne gratuitement", "Collez vos chiffres et obtenez un graphique clair : barres, courbe ou anneau.", "camembert barres courbe histogramme excel csv données tableau",
      ["Collez vos données depuis Excel ou Google Sheets.", "Choisissez le type de graphique, le titre et les couleurs.", "Téléchargez l'image en PNG ou en SVG."],
      ["Quel graphique choisir ?", "Des barres pour comparer, une courbe pour montrer une évolution, un anneau pour les parts d'un tout, avec cinq parts au plus."]),
    en: t("chart-maker", "Create a chart", "Free Online Chart Maker", "Paste your numbers and get a clear bar, line or donut chart.", "pie bar line histogram excel csv data table graph",
      ["Paste your data from Excel or Google Sheets.", "Choose the chart type, title and colours.", "Download the image as PNG or SVG."],
      ["Which chart should I choose?", "Bars to compare, a line to show change over time, a donut for shares of a whole, with five slices at most."]) },

  // ── Vidéo ────────────────────────────────────────────────────────────────
  { id: "video-editor", group: "video", app: "montage", accepts: "video", popular: true,
    fr: t("montage-video", "Montage vidéo", "Montage vidéo gratuit en ligne, sans filigrane", "Assemblez vidéos et photos, ajoutez titres, musique et voix, puis exportez un MP4 sans filigrane.", "monter éditeur vidéo capcut tiktok reel short clips musique texte assembler vitesse fondu",
      ["Déposez vos vidéos et vos photos.", "Coupez, changez l'ordre, ajoutez des titres, votre musique ou votre voix.", "Exportez un MP4 vertical, carré ou paysage."],
      ["Mes vidéos sont-elles envoyées en ligne ?", "Non. Le montage et l'export se font dans votre navigateur. Aucune limite de temps n'est imposée, mais une longue vidéo demande un ordinateur récent."],
      ["Peut-on ajouter sa musique ?", "Oui, avec un fichier audio qui vous appartient. Son volume se règle, et la vidéo peut garder son propre son."],
      ["Peut-on ajouter des sous-titres ?", "Ajoutez des titres ici, ou passez la vidéo terminée dans l'outil « Ajouter des sous-titres », qui ouvre aussi un fichier SRT."]),
    en: t("video-editor", "Video editor", "Free Online Video Editor, No Watermark", "Put videos and photos together, add titles, music and voice, then export an MP4 with no watermark.", "edit capcut tiktok reel short clips music text merge speed crossfade",
      ["Drop your videos and photos.", "Trim, reorder, add titles, your music or your voice.", "Export an MP4 in vertical, square or landscape."],
      ["Are my videos uploaded?", "No. Editing and export happen in your browser. There is no set time limit, but a long video needs a recent computer."],
      ["Can I add my own music?", "Yes, with an audio file you own. You can set its volume, and the video can keep its own sound."],
      ["Can I add subtitles?", "Add titles here, or take the finished video to the “Add subtitles” tool, which also opens an SRT file."]) },
  { id: "video-trim", group: "video", app: "video", mode: "trim", accepts: "video", popular: true,
    fr: t("couper-video", "Couper une vidéo", "Couper une vidéo en ligne sans filigrane", "Gardez le bon passage d'une vidéo et exportez-le en MP4, sans filigrane.", "raccourcir trim découper mp4 mov",
      ["Ouvrez votre vidéo.", "Réglez le début et la fin.", "Exportez le passage en MP4."],
      ["Y a-t-il un filigrane ?", "Non, jamais."],
      ["Quels navigateurs conviennent ?", "Une version récente de Chrome, Edge ou Safari. L'export utilise l'encodeur vidéo du navigateur."]),
    en: t("trim-video", "Trim a video", "Trim a Video Online, No Watermark", "Keep the right part of a video and export it as MP4, with no watermark.", "cut shorten mp4 mov",
      ["Open your video.", "Set the start and end.", "Export the clip as MP4."],
      ["Is there a watermark?", "No, never."],
      ["Which browsers work?", "A recent version of Chrome, Edge or Safari. Export uses the browser's own video encoder."]) },
  { id: "video-vertical", group: "video", app: "video", mode: "vertical", accepts: "video",
    fr: t("video-verticale", "Vidéo verticale", "Mettre une vidéo en vertical 9:16", "Recadrez une vidéo en vertical ou en carré pour TikTok, Reels et Shorts.", "tiktok reels shorts recadrer carré format 9:16",
      ["Ouvrez votre vidéo.", "Choisissez vertical ou carré et vérifiez le cadrage.", "Exportez en MP4."],
      ["La vidéo est-elle déformée ?", "Non. Vous choisissez : les côtés sont coupés, ou l'image entière est gardée sur un fond flou ou noir."]),
    en: t("vertical-video", "Vertical video", "Convert a Video to Vertical 9:16", "Crop a video to vertical or square for TikTok, Reels and Shorts.", "tiktok reels shorts crop square format 9:16",
      ["Open your video.", "Choose vertical or square and check the framing.", "Export as MP4."],
      ["Is the video distorted?", "No. You choose: the sides are cropped, or the whole picture is kept on a blurred or black background."]) },
  { id: "video-subtitles", group: "video", app: "video", mode: "subtitles", accepts: "video",
    fr: t("sous-titrer-video", "Sous-titrer une vidéo", "Ajouter des sous-titres à une vidéo", "Écrivez vos sous-titres au bon moment, ils sont incrustés dans la vidéo exportée.", "sous-titres texte incruster légende",
      ["Ouvrez la vidéo et placez-vous au bon instant.", "Ajoutez un sous-titre et écrivez le texte.", "Exportez la vidéo avec les sous-titres visibles."],
      ["Les sous-titres sont-ils automatiques ?", "Pas encore : vous écrivez le texte, ou vous ouvrez un fichier SRT. Il est ensuite dessiné dans l'image, donc visible partout."]),
    en: t("add-subtitles", "Add subtitles", "Add Subtitles to a Video", "Write captions at the right moment and burn them into the exported video.", "captions text burn overlay",
      ["Open the video and go to the right moment.", "Add a subtitle and type the text.", "Export the video with visible subtitles."],
      ["Are subtitles automatic?", "Not yet: you type the text or open an SRT file. It is then drawn into the picture, so it shows everywhere."]) },
  { id: "video-compress", group: "video", app: "video", mode: "compress", accepts: "video",
    fr: t("compresser-video", "Compresser une vidéo", "Compresser une vidéo MP4 en ligne", "Réduisez le poids d'une vidéo pour l'envoyer par message ou par mail.", "réduire taille mo alléger whatsapp mail mp4",
      ["Ouvrez votre vidéo.", "Choisissez une compression légère, moyenne ou forte, ou tapez une taille maximale en Mo.", "Téléchargez et vérifiez le nouveau poids."],
      ["Comment passer sous 25 Mo ?", "Choisissez « Taille précise » et tapez 25. La qualité s'ajuste toute seule. Si l'image devient floue, coupez d'abord les passages inutiles."]),
    en: t("compress-video", "Compress a video", "Compress an MP4 Video Online", "Make a video smaller so you can send it by message or email.", "reduce size mb lighter whatsapp email mp4",
      ["Open your video.", "Choose light, medium or strong compression, or type a maximum size in MB.", "Download and check the new size."],
      ["How do I get under 25 MB?", "Choose “Exact size” and type 25. Quality adjusts by itself. If the picture gets blurry, trim the parts you don't need first."]) },
  { id: "video-gif", group: "video", app: "video", mode: "gif", accepts: "video",
    fr: t("video-en-gif", "Vidéo en GIF", "Convertir une vidéo en GIF animé", "Transformez quelques secondes de vidéo en GIF animé, sans filigrane.", "mp4 gif animé convertir boucle",
      ["Ouvrez votre vidéo.", "Gardez un passage court, 20 secondes au plus.", "Téléchargez le GIF."],
      ["Pourquoi mon GIF est-il lourd ?", "Ce format ancien compresse mal. Un passage de 2 à 4 secondes donne un bien meilleur résultat."]),
    en: t("video-to-gif", "Video to GIF", "Convert a Video to an Animated GIF", "Turn a few seconds of video into an animated GIF, with no watermark.", "mp4 gif animated convert loop",
      ["Open your video.", "Keep a short part, 20 seconds at most.", "Download the GIF."],
      ["Why is my GIF heavy?", "This old format compresses poorly. A 2 to 4 second clip gives a much better result."]) },
  { id: "video-audio", group: "video", app: "video", mode: "audio", accepts: "video",
    fr: t("extraire-audio-video", "Extraire le son", "Extraire l'audio d'une vidéo", "Récupérez seulement le son d'une vidéo, en entier ou sur un passage.", "mp3 m4a musique voix audio convertir",
      ["Ouvrez votre vidéo.", "Réglez le début et la fin si besoin.", "Téléchargez le son en MP3, M4A ou WAV."],
      ["MP3, M4A ou WAV ?", "Le MP3 se lit partout. Le M4A est plus léger à qualité égale. Le WAV garde tout, mais il est beaucoup plus lourd."]),
    en: t("extract-audio", "Extract audio", "Extract Audio From a Video", "Get only the sound of a video, in full or for a selected part.", "mp3 m4a music voice audio convert",
      ["Open your video.", "Set the start and end if needed.", "Download the sound as MP3, M4A or WAV."],
      ["MP3, M4A or WAV?", "MP3 plays everywhere. M4A is lighter at the same quality. WAV keeps everything but is much heavier."]) },
];

export const HOME: Record<Lang, string> = { fr: "/fr/", en: "/" };
export const INDEX: Record<Lang, string> = { fr: "/fr/outils/", en: "/tools/" };
/** Page « Mon compte ». */
export const ACCOUNT: Record<Lang, string> = { fr: "/fr/compte/", en: "/account/" };
/** Outils plein écran : leur barre remplace l'en-tête du site. */
export const STUDIO: App[] = ["design", "montage", "cv", "document"];
export const toolPath = (tool: Tool, lang: Lang): string => `${INDEX[lang]}${tool[lang].slug}/`;
export const toolById = (id: string): Tool => TOOLS.find((tool) => tool.id === id)!;

export interface Route {
  lang: Lang;
  /** Outil affiché ; null = accueil ou page « Tous les outils ». */
  tool: Tool | null;
  index?: boolean;
  account?: boolean;
  /** Archive de l'ancien éditeur (projets et liens de partage déjà créés). */
  classic?: boolean;
  /** Accueil espagnol : l'outil de détourage. */
  locale?: "es";
}

/** Ancien éditeur, gardé hors des menus et des moteurs de recherche pour ouvrir les projets existants. */
export const classicPath = (tool: Tool, lang: Lang): string => `/classic${toolPath(tool, lang)}`;

export function resolveRoute(address: string): Route {
  const classic = address.startsWith("/classic/");
  const pathname = classic ? address.slice(8) : address;
  const other = /^\/(es)\/?$/.exec(pathname)?.[1] as Route["locale"];
  if (other) return { lang: "en", tool: toolById("remove-bg"), locale: other };
  const lang: Lang = pathname.startsWith("/fr") ? "fr" : "en";
  const tool = TOOLS.find((item) => pathname.replace(/\/?$/, "/") === toolPath(item, lang)) ?? null;
  const page = pathname.replace(/\/?$/, "/");
  return { lang, tool, classic, index: !tool && page === INDEX[lang], account: page === ACCOUNT[lang] };
}

const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Recherche : chaque mot doit se trouver dans l'outil ; le nom compte plus que la description. */
export function searchTools(query: string, lang: Lang): Tool[] {
  const words = plain(query).split(/[^\p{L}\d]+/u).filter((w) => w.length > 1 && !["un", "une", "des", "de", "le", "la", "les", "en", "du", "the", "an", "to", "of", "mon", "ma", "my"].includes(w));
  if (!words.length) return [];
  const ranked = TOOLS.map((tool) => {
    const name = plain(tool[lang].name);
    const rest = plain(`${tool[lang].title} ${tool[lang].keys} ${GROUPS[tool.group][lang][0]}`);
    const desc = plain(tool[lang].desc);
    // Les pluriels et accords ne doivent rien bloquer : on compare aussi sans la dernière lettre.
    const scores = words.map((w) => { const s = w.length > 4 ? w.slice(0, -1) : w; return name.includes(s) ? 5 : rest.includes(s) ? 3 : desc.includes(s) ? 1 : 0; });
    return { tool, all: !scores.includes(0), score: scores.reduce((a: number, b) => a + b, 0) + (tool.popular ? 0.5 : 0) };
  }).filter((r) => r.score > 0.5).sort((a, b) => b.score - a.score);
  // Tous les mots trouvés de préférence ; sinon les outils qui s'en approchent.
  const exact = ranked.filter((r) => r.all);
  return (exact.length ? exact : ranked).map((r) => r.tool);
}
