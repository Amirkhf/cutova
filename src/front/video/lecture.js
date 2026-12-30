/** Temps de lecture d'un texte dit à voix haute. Aucun accès au DOM : testé par tests/unit/lecture.test.ts. */
const PAR_MINUTE = 140;
export const mots = s => (s.match(/[\p{L}\p{N}]+(?:[’'-][\p{L}\p{N}]+)*/gu) || []).length;
/** En secondes. `vitesse` : 1 = rythme normal. */
export const duree = (s, vitesse = 1) => mots(s) / PAR_MINUTE * 60 / vitesse;
