# Licences — Cutova

Vérification effectuée le 2026-10-31 (ré-vérifiée le 2026-10-31 pour le moteur d'inférence). Source
pour chaque ligne : registre npm (`npm view <pkg> license`) ou métadonnées de la fiche modèle sur
Hugging Face.

| Dépendance / Modèle | Version | Licence | Source | Vérifié le |
|---|---|---|---|---|
| onnx-community/BiRefNet_lite-ONNX (`onnx/model.onnx`, fp32) | — (poids, pas de version semver) | MIT | https://huggingface.co/onnx-community/BiRefNet_lite-ONNX (page modèle : "License: mit") | 2026-10-31 |
| onnx-community/BiRefNet_lite-ONNX (`onnx/model_fp16.onnx`) | — (poids, pas de version semver) | MIT | https://huggingface.co/onnx-community/BiRefNet_lite-ONNX (page modèle : "License: mit") | 2026-10-31 |
| onnx-community/ormbg-ONNX (`onnx/model.onnx`, fp32) — **modèle du moteur WASM** (révision `034e2d88`) | — (poids, pas de version semver) | Apache-2.0 | https://huggingface.co/onnx-community/ormbg-ONNX (en-tête de fiche `license: apache-2.0`) ; modèle d'origine https://huggingface.co/schirrmacher/ormbg (`license: apache-2.0`) | 2026-10-31 |
| BritishWerewolf/IS-Net (`onnx/model.onnx`, fp32) — alternative WASM listée dans `models.json`, **non utilisée** (révision `9783722d`) | — (poids, pas de version semver) | Apache-2.0 | https://huggingface.co/BritishWerewolf/IS-Net (fiche : "This model is licensed under the Apache License 2.0 to match the original IS-Net model") | 2026-10-31 |
| Xenova/whisper-small (`onnx/encoder_model_quantized.onnx`, `onnx/decoder_model_merged_quantized.onnx`) : sous-titres du pack Vidéo, ordinateur (révision `2d67713f`) | poids, sans version | Apache-2.0 | en-tête de fiche `license: apache-2.0` ; modèle d'origine https://huggingface.co/openai/whisper-small (`license: apache-2.0`) | 2026-12-29 |
| Xenova/whisper-base (mêmes fichiers) : sous-titres du pack Vidéo, téléphone (révision `64da5728`) | poids, sans version | Apache-2.0 | en-tête de fiche `license: apache-2.0` ; modèle d'origine https://huggingface.co/openai/whisper-base (`license: apache-2.0`) | 2026-12-29 |
| MODNet — poids ONNX (ex. `Xenova/modnet`) | — (poids, pas de version semver) | Apache-2.0 | https://huggingface.co/Xenova/modnet (metadata `license: apache-2.0`) ; dépôt original https://github.com/ZHKKKe/MODNet | 2026-10-31 |
| @huggingface/transformers | 4.3.2 | Apache-2.0 | npm registry (`npm view`) ; https://www.npmjs.com/package/@huggingface/transformers | 2026-10-31 |
| onnxruntime-web (dépendance directe depuis l'étape 4 : `worker.ts` importe ses binaires wasm) | 1.31.0-dev.20260914-8d85527a0 | MIT | npm registry (`npm view`) | 2026-10-31 |
| vite | 8.3.5 | MIT | npm registry (`npm view`) | 2026-10-31 |
| typescript | 7.0.2 | Apache-2.0 | npm registry (`npm view`) | 2026-10-31 |
| vitest | 5.0.5 | MIT | npm registry (`npm view`) | 2026-10-31 |
| onnxruntime-node (scripts de référence/banc uniquement, dépendance transitive de @huggingface/transformers, jamais servie au navigateur) | 1.30.0 | MIT | npm registry | 2026-10-31 |
| sharp (scripts et tests uniquement, transitif) | voir package-lock | Apache-2.0 | npm registry | 2026-10-31 |
| @playwright/test | 1.64.1 | Apache-2.0 | npm registry (`npm view`) | 2026-10-31 |
| mediabunny | 1.66.8 | MPL-2.0 (utilisée sans modification) | npm registry (`npm view`) | 2026-12-26 |
| pdf-lib | 1.17.1 | MIT | npm registry (`npm view`) | 2026-12-26 |
| @pdf-lib/fontkit | 1.1.1 | MIT | npm registry (`npm view`) | 2026-12-26 |
| pdfjs-dist | 6.5.438 | Apache-2.0 | npm registry (`npm view`) | 2026-12-26 |
| uqr (codes QR) | 0.1.3 | MIT | npm registry (`npm view`) | 2026-12-27 |
| gifenc (GIF) | 1.0.3 | MIT | npm registry (`npm view`) | 2026-12-27 |
| @fontsource/anton, @fontsource/playfair-display (polices de l'éditeur de design) | voir package-lock | OFL-1.1 | npm registry (`npm view`) | 2026-12-27 |
| @fontsource/poppins, bebas-neue, pacifico, lora, oswald, dancing-script, abril-fatface, space-grotesk (polices de l'éditeur de design) | voir package-lock | OFL-1.1 | champ `license` de chaque paquet | 2026-12-27 |
| pptxgenjs (export PowerPoint, chargé seulement à l'export) ; inclut jszip | 4.0.1 | MIT ; jszip sous double licence, MIT retenue | champ `license` des paquets | 2026-12-27 |
| Phosphor Icons (icônes de l'éditeur : `icons.ts` et `public/elements/library.json`) | via @iconify-json/ph, non installé | MIT | `info.json` du paquet, github.com/phosphor-icons/core | 2026-12-27 |
| Fluent Emoji Flat, Microsoft (illustrations : `public/elements/library.json`) | via @iconify-json/fluent-emoji-flat, non installé | MIT | `info.json` du paquet, github.com/microsoft/fluentui-emoji | 2026-12-27 |
| @neslinesli93/qpdf-wasm (chiffrement des PDF) ; contient qpdf 12.2 | 0.3.1 | ISC ; qpdf sous Apache-2.0 | fichier LICENSE du paquet, github.com/qpdf/qpdf | 2026-12-27 |
| mammoth (lecture de Word) | ^1.13 | BSD-2-Clause | champ `license` du paquet | 2026-12-27 |
| docx (écriture de Word) | ^9.21 | MIT | champ `license` du paquet | 2026-12-27 |
| @tiptap/core, pm, starter-kit, extension-image, extension-table, extension-placeholder (éditeur de documents ; ProseMirror) | ^3.35 | MIT | champ `license` des paquets | 2026-12-27 |
| @fontsource : lato, merriweather, montserrat, raleway, roboto-condensed, source-serif-4, schibsted-grotesk, caveat, amatic-sc, archivo-black, bangers, cinzel, comfortaa, dm-serif-display, fredoka, great-vibes, josefin-sans, lobster, press-start-2p, righteous, rubik-mono-one, shadows-into-light, syne, unbounded | voir package-lock | OFL-1.1 | champ `license` de chaque paquet | 2026-12-27 |
| @fontsource : satisfy, permanent-marker | voir package-lock | Apache-2.0 | champ `license` de chaque paquet | 2026-12-27 |
| Openverse (recherche de photos, API) | service en ligne | seules les photos CC0 et domaine public sont proposées | `edge/photos.ts` | 2026-12-27 |
| Photos `public/photos/`, sons et musiques `public/sounds/` | sans version | licence Pexels ; bruitages CC0 ; musiques composées pour Cutova avec des sons CC0 | `SOURCES.md` de chaque dossier | 2026-12-27 |
| Éditeur de CV : Fluent Emoji Flat, Microsoft (`src/front/cv/dessins.js`) | via @iconify-json, non installé | MIT | github.com/microsoft/fluentui-emoji | 2026-12-28 |
| Éditeur de CV : Lucide (`src/front/cv/dessins.js`) | via @iconify-json, non installé | ISC | github.com/lucide-icons/lucide | 2026-12-28 |
| Éditeur de CV : logos des services (`src/front/cv/logos.js`), marques de leurs propriétaires | sans version | CC0-1.0 (gilbarbara/logos, Simple Icons) ; MIT (vscode-icons, devicon) | dépôts GitHub | 2026-12-28 |
| Éditeur de CV : `public/app/editeur/mots-fr.txt`, liste de mots tirée des Dictionnaires orthographiques français 7.5 (Olivier R., grammalecte.net) | dictionary-fr 3.0.0, non installé | MPL-2.0 (le fichier reste sous MPL-2.0) | fichier `license` du paquet | 2026-12-28 |
| Éditeur de CV : `public/app/editeur/mots-en.txt`, liste de mots tirée de SCOWL (Kevin Atkinson et autres) | dictionary-en 4.0.0 et dictionary-en-gb 3.0.0, non installés | MIT et BSD | fichier `license` des paquets | 2026-12-28 |
| Bibliothèques du nouveau front, servies telles quelles dans `public/app/lib/` : fabric, fflate, @pdf-lib/fontkit, pdfmake 0.3.16, qrcode-generator, docx, gifenc, pdf-lib (dérivée avec mot de passe, version non indiquée dans le fichier) | voir l'en-tête de chaque fichier | MIT | npm registry (`npm view`) et en-tête des fichiers | 2026-12-27 |
| pdf.js (`public/app/lib/pdf.min.js`, `pdf.worker.min.js`) ; `isEvalSupported: false` obligatoire (CVE-2024-4367) | 3.11.174 | Apache-2.0 | en-tête des fichiers | 2026-12-27 |
| mediabunny et @mediabunny/mp3-encoder (`public/app/lib/`), utilisées sans modification ; l'encodeur MP3 contient LAME (LGPL-2.0) | 1.x | MPL-2.0 ; LAME sous LGPL | npm registry (`npm view`) et en-tête des fichiers | 2026-12-27 |
| Polices des modèles `public/app/fonts/` : Archivo, Barlow Condensed, Bebas Neue, Bowlby One, Bricolage Grotesque, Caveat, Cormorant Garamond, DM Mono, DM Sans, DM Serif Display, EB Garamond, Fraunces, Great Vibes, Instrument Serif, Jost, Lato, Limelight, Manrope, Marcellus, Monoton, Montserrat, Oswald, Poiret One, Shrikhand, Source Serif 4, Space Grotesk, Syne, Unbounded (caractères latins seulement) | — | OFL-1.1 | licence écrite dans chaque fichier ; Monoton : `OFL.txt` de google/fonts | 2026-12-27 |
| Polices `public/app/fonts/` (Anton, Lora, Pacifico, Playfair Display, Poppins, Schibsted Grotesk) et @fontsource-variable/schibsted-grotesk | — | OFL-1.1 | Google Fonts, champ `license` du paquet | 2026-12-27 |
| Catalogue de polices `public/app/fonts/g/` : 1 328 familles de Google Fonts, fichiers latins publiés par Fontsource, servis sans modification (liste, auteurs et textes complets : `public/app/fonts/LICENCES.txt`) | versions du 2026-12-28 | OFL-1.1 (1 295), Apache-2.0 (33) | champ `license` de l'API Fontsource et fichier `LICENSE` de chaque paquet ; refait par `scripts/fonts/build.py`, qui refuse toute autre licence | 2026-12-28 |
| Photos et vidéo `public/app/img/`, `public/app/samples/` | — | licence Pexels ; **NON VÉRIFIÉE** pour le son de `samples/video.mp4` | `public/app/SOURCES.md` | 2026-12-27 |
| @axe-core/playwright (tests d'accessibilité, dev uniquement) | 4.14.0 | MPL-2.0 | npm registry (`npm view`) | 2026-10-31 |

## Données de test (non distribuées sur le site)
| Contenu | Licence | Source | Vérifié le |
|---|---|---|---|
| 17 photos `tests/images/*.jpg` | Licence Pexels (usage gratuit, commercial inclus, sans attribution) | Pexels, via le miroir HF `ujin-song/pexels-image-60k` (rév. `714c2603`) ; détail par photo et réserve de revérification : `tests/images/SOURCES.md` | 2026-10-31 |

## Interdits
- **BRIA RMBG-1.4 / RMBG-2.0** — licence non commerciale (usage commercial soumis à accord payant avec BRIA AI). Interdit sans accord écrit.
- **@imgly/background-removal** — licence commerciale IMG.LY, à ne pas intégrer.
- Tout poids de modèle dont la licence n'est pas écrite noir sur blanc sur la page source (fiche modèle, dépôt, ou fichier LICENSE).
- Toute dépendance **GPL ou AGPL** sans accord écrit préalable, quelle que soit la version.

## Règle
Aucune dépendance GPL/AGPL n'entre dans le projet sans accord écrit explicite. En l'absence de mention de
licence écrite noir sur blanc pour un modèle ou une dépendance, elle doit être marquée **NON VÉRIFIÉE** ici
et signalée avant toute utilisation en production.

## Note
`onnxruntime-web` était une dépendance transitive de `@huggingface/transformers` ; elle est maintenant
déclarée directement dans `package.json` (version figée, sans `^`) car `src/core/inference/worker.ts`
importe ses binaires `.wasm`/`.mjs` par leur chemin exact (`onnxruntime-web/ort-wasm-simd-threaded*`).
Sa version résolue actuelle est une version de développement (`-dev`) ; à surveiller lors du passage à une
version stable avant la mise en production.
