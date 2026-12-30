/** Modèles réservés au Pass Cutova. On les essaie et on les remplit librement ; le Pass est demandé au téléchargement. Fichier pur : lu aussi par seo/build.mjs. */
const P = {
  cv: ['affiche', 'galerie', 'metro', 'arche', 'gazette', 'campus', 'direction', 'medaillon', 'lavande', 'bloc', 'vinyle', 'festival', 'soleil', 'jardin', 'rose', 'papier'],
  lettre: ['rivage', 'orsay', 'menthe', 'brique', 'encre', 'corail', 'lavande', 'revue'],
};
export const premium = (type, id) => !!P[type]?.includes(String(id));
export const NB_PREMIUM = Object.fromEntries(Object.entries(P).map(([k, l]) => [k, l.length]));
