/** Pack Fête : prénoms, date, heure et lieu repérés dans les textes d'une invitation, en français et en anglais. Sans accès au DOM. */
const MOIS = 'janvier|février|fevrier|mars|avril|mai|juin|juillet|août|aout|septembre|octobre|novembre|décembre|decembre|january|february|march|april|may|june|july|august|september|october|november|december', JOUR = 'lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|monday|tuesday|wednesday|thursday|friday|saturday|sunday';
const DATE = new RegExp(`(?:(?:${JOUR}),?\\s+)?(?:\\d{1,2}(?:er|st|nd|rd|th)?\\s+(?:${MOIS})(?![\\p{L}])|(?:${MOIS})\\s+\\d{1,2}(?:st|nd|rd|th)?(?!\\d)|\\d{1,2}[/.]\\d{1,2}[/.]\\d{2,4})(?:,?\\s+\\d{4})?`, 'giu');
const H = '\\d{1,2}\\s?h(?![\\p{L}])(?:\\s?\\d{2})?|\\d{1,2}:\\d{2}(?:\\s?[ap]m(?![\\p{L}]))?|\\d{1,2}(?:\\.\\d{2})?\\s?[ap]m(?![\\p{L}])', TIME = new RegExp(`\\d{1,2}(?:\\.\\d{2})?\\s?(?:to|-)\\s?\\d{1,2}(?:\\.\\d{2})?\\s?[ap]m(?![\\p{L}])|(?:${H})(?:\\s?(?:à|to|-|–)\\s?(?:${H}))?|(?<=(?:^|\\s)(?:à|at)\\s)(?:midi|minuit|noon|midnight)(?![\\p{L}])`, 'iu');
const RSVP = /(?:avant|before|by|réponse|reply|rsvp)\s+(?:le\s+)?$/i;
const RUE = /(?:^|\s)\d{1,4}(?:\s?(?:bis|ter))?,?\s+(?:rue|avenue|av\.|allée|place|chemin|boulevard|bd|impasse|quai|route|square|cours|passage)\s|^\d{1,4}\s.*\b(?:street|road|lane|walk|avenue|square|drive|close|court|way|st|rd)\b/i;
const LIEU = /^(?:au |à la |à l[’']|the )?(?:domaine|château|chateau|salle|restaurant|chez|mairie|église|villa|hôtel|ferme|parc|jardin|grange|manoir|moulin|mas|café|bar|plage|gîte|auberge|chapelle|espace|town hall|church|hotel|farm|park|garden|castle)(?![\p{L}])|\b(?:barn|hall|house|hotel|manor|farm|church|gardens?|inn|castle)\b(?:,|$)/iu;
const MOT = '\\p{Lu}[\\p{L}’\'-]*', NOM = `${MOT}(?:(?:\\s*,\\s*|\\s*&\\s*|\\s+et\\s+|\\s+and\\s+|\\s+)${MOT})*`, SEUL = new RegExp(`^${NOM}$`, 'u'), INVITE = new RegExp(`^(${NOM})\\s+(?:t[’']|vous\\s|nous\\s|you\\s|invit|fête|expect|request|are\\s|ont\\s|have\\s|se marient)`, 'u');
const PAS = /^(?:le|la|les|un|une|ils|elles|on|nous|vous|the|we|they|you|to|of|our|save|happy|joyeux|joyeuse|bon|bonne|mariage|anniversaire|baptême|naissance|fête|fêtes|invitation|bienvenue|merci|noël|soirée|venez|cocktail|dîner|brunch|wedding|birthday|party|christmas|welcome|baby|shower|christening|réveillon|crémaillère|communion|retraite|minuit|midnight|housewarming|gala|apéro|barbecue|rsvp)$/iu;
const net = s => s.replace(/[\s\u00a0]+/g, ' ').trim();
/** Prénoms seuls : « Louise », « Inès et Tom ». Chaque mot a sa majuscule et aucun n'est un mot de fête. */
export const estNom = s => { s = net(s); return s.length < 60 && SEUL.test(s) && !s.split(/[\s,&]+/).some(m => PAS.test(m)) };
/**
 * `heros` : grands textes, dans l'ordre de lecture. `infos` : les autres. Rend les morceaux exactement comme ils sont écrits, ou ''.
 * `noms` : les prénoms ; `titre` : le grand texte quand ce n'est pas un prénom ; `seuls` : le grand texte n'est fait que de prénoms.
 */
export function reperer(heros, infos, et = ' et ') {
  const lignes = [...infos, ...heros].flatMap(s => s.split('\n')).map(net).filter(Boolean), grand = heros.map(net).filter(Boolean), seuls = grand.length > 0 && grand.every(estNom), r = { noms: '', titre: '', seuls, date: '', heure: '', lieu: '' };
  if (seuls) r.noms = grand.join(et); else { r.titre = grand.join(' '); for (const l of [...grand, ...lignes, ...infos.map(net)]) { const m = INVITE.exec(l); if (m && estNom(m[1])) { r.noms = m[1]; if (grand.includes(l)) r.titre = ''; break } } }
  for (const l of lignes) for (const m of l.matchAll(DATE)) if (!r.date && !RSVP.test(l.slice(0, m.index))) { r.date = m[0]; const a = /^[\s,]*(?:à|in|at|,)\s*(\p{Lu}[^,.]*)$/u.exec(l.slice(m.index + m[0].length)); if (a && !/\d/.test(a[1])) r.lieu = net(a[1]) }
  for (const l of lignes) { const m = !r.heure && TIME.exec(l); if (m) r.heure = net(m[0]) }
  if (!r.lieu) r.lieu = lignes.find(l => RUE.test(l) || LIEU.test(l) && l.length < 70 && !l.includes(r.date || '\n')) || ''; return r;
}
/** Remplace un morceau repéré par sa correction. Les espaces peuvent différer d'un retour à la ligne. */
export const corriger = (s, paires) => { for (const [de, vers] of paires) if (de && de !== vers) s = s.replace(new RegExp(de.split(/\s+/).map(m => m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+'), 'u'), () => vers); return s };
/** « Louise et Gabriel » → deux prénoms, pour les remettre chacun à sa place. */
export const separer = s => s.split(/\s*(?:&|,|(?<=\s)(?:et|and)(?=\s))\s*/u).map(net).filter(Boolean);
/** Une ligne par élément, sans ligne vide, au plus `max`. */
export const lignes = (s, max = 60) => String(s || '').split('\n').map(net).filter(Boolean).slice(0, max);
