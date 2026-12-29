/** À part de pack.js : léger, chargé dès l'ouverture d'un éditeur. */
import { h, lang, t } from '../core.js';
import { PASS, prixPass } from '../views.js';
import './pack.css';

/** Ligne payante posée à côté du téléchargement gratuit : même place, le symbole du Pass et le prix. */
export const option = (nom, texte, act) => h('button.pk-o', { type: 'button', onclick: act }, h('span.pk-s', { html: PASS }), h('span', h('b', nom), texte, h('small', t(`Pass Cutova : ${prixPass(lang())}, une seule fois`, `Cutova Pass: ${prixPass(lang())}, paid once`))));
