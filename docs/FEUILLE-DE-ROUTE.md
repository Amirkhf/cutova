# Cutova : feuille de route face aux concurrents

Relevé du 26/12/2026. Méthode : une tâche, un test dans un vrai navigateur, un enregistrement Git, puis la suivante.
Règle : on reprend des idées de fonctions, jamais le code, les modèles, les images ou l'apparence d'un concurrent.

## Où on peut gagner
- **Rien n'est envoyé** : tout tourne dans le navigateur. iLovePDF et Smallpdf envoient les fichiers sur leurs serveurs.
- **Pas de mur payant au téléchargement** : reproche fréquent fait aux sites de CV et à Canva gratuit.
- **Pas de limite de tâches** : Smallpdf gratuit est très limité, Adobe Express gratuit compte ses actions PDF.
- **Vitesse** : les avis sur Canva parlent de lenteurs sur les gros projets.

## Où on ne peut pas gagner tout de suite
Millions de modèles et de photos, travail à plusieurs en direct, images et vidéos créées par IA : il faut un serveur,
des licences et un budget. À décider quand le site aura des visiteurs.

## Fonctions
| Fonction | Chez qui | Nous | Ordre |
|---|---|---|---|
| Supprimer le fond, lot, HD | remove.bg, Photoroom, Canva Pro | Fait | |
| Agrandir, compresser, flouter, texte, réglages | Adobe Express, iLoveIMG | Codé, à retester un par un | 2 |
| CV : 4 modèles, photo, vrai PDF, sauvegarde locale | Canva, FlowCV, Zety | **Fait** | |
| PDF : réunir, trier, tourner, supprimer, découper | iLovePDF, Smallpdf | **Fait** | |
| PDF : écrire, signer, numéroter, filigrane, vers JPG, depuis image | iLovePDF, Smallpdf | **Fait** | |
| Vidéo : couper, vertical / carré, sous-titres, sans son, MP4 | CapCut, Adobe Express | **Fait** | |
| **Éditeur de design** : éléments libres (texte, image, formes), calques, annuler, export PNG / JPG / PDF | Canva, Adobe Express, VistaCreate | Très basique | **1** |
| Modèles de design originaux (affiche, post, story, carte, invitation) | Tous | Rien | 3 |
| Redimensionner un design en un clic | Canva Pro, Adobe Premium | Rien | 4 |
| Graphiques : données CSV, plus de types, export SVG | Visme, Canva | 3 types, à retester | 5 |
| Lettre de motivation assortie au CV | Zety, FlowCV | Rien (moteur PDF prêt) | 6 |
| Kit de marque (logo, couleurs, polices) | Canva, Adobe | Rien | 7 |
| Code QR, GIF, conversions d'images | Adobe Express | Rien | 8 |
| Musique et voix sur une vidéo, plusieurs clips | CapCut | Rien | 9 |
| Sous-titres automatiques dans le navigateur | CapCut | Rien, à étudier | 10 |
| PDF : compresser, protéger, reconnaissance de texte | iLovePDF | Rien | 11 |
| Présentations | Canva, Visme | Rien (après l'éditeur de design) | 12 |
| Projets retrouvés sur tous ses appareils | Tous | Compte codé, pas en ligne | 13 |
| Partage, commentaires, travail à plusieurs | Canva, Figma | Rien, demande un serveur | plus tard |
| Images et textes créés par IA | Canva, Adobe, Picsart | Rien, coûte à chaque usage | plus tard |

## À régler avant la mise en ligne
- L'accueil et les éditeurs sont en français dans les 5 langues.
- « Sans compte » / compte obligatoire pour les CV : choisir, puis accorder les textes.
- Photo « après » de l'accueil retouchée à la main : la remplacer par un vrai résultat.
- `tests/e2e/home.spec.ts` et les tests qui ouvrent `/` visent l'ancien accueil : à mettre à jour.
