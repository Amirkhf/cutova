/**
 * Ce que les logiciels de tri (ATS) savent lire. Fichier pur, testé dans tests/unit/guide.test.ts.
 * Modèles retenus : une seule colonne, titres habituels seuls sur leur ligne, texte dans l'ordre. Mesuré sur le PDF des 41 modèles le 30/12/2026.
 */
export const ATS = ['1', '4', '14'];
const net = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, ''), colle = s => net(s).replace(/[^\p{L}\p{N}@+#]/gu, '');

/** Allure selon le métier : [mots du métier, modèle, couleur, famille]. La couleur ne gêne aucun logiciel. */
const FAMILLES = [
  [/droit|jurid|avocat|notair|compta|financ|banqu|audit|assistant.{0,3} de direction|\blaw|legal|account|bank/, '4', '#131113', ['droit et finance', 'law and finance']],
  [/fonction publi|administrati|mairie|prefecture|ministere|agent d.accueil|secretaire|civil servant|clerk/, '14', null, ['administration', 'administration']],
  [/infirm|soign|medec|sante|pharma|kine|creche|petite enfance|auxiliaire|aide a domicile|nurse|care|health/, '1', '#1f6b66', ['santé et soin', 'health and care']],
  [/graphi|design|artist|journal|redact|communicat|culture|photograph|architect|mode\b|editor|writer/, '4', '#5f6b51', ['création et communication', 'creative work and communication']],
  [/vend|vente|commerc|client|caiss|magasin|boutique|marketing|immobili|sales|retail|shop|customer/, '1', '#1b4b9c', ['vente et relation client', 'sales and customer service']],
  [/cuisin|serveu|hotel|restaur|barman|boulang|patiss|chef de rang|cook|waiter|bakery/, '4', '#a32a1d', ['restauration et hôtellerie', 'restaurants and hotels']],
  [/chantier|macon|electric|plomb|logisti|cariste|prepara|chauffeur|livreur|mecanic|soud|technicien|magasinier|menuis|driver|warehouse|builder|plumber/, '1', '#5f6b51', ['métiers techniques', 'technical trades']],
  [/develop|informati|ingenieur|data|logiciel|reseau|cyber|devops|engineer|software/, '1', '#131113', ['informatique et ingénierie', 'technology and engineering']]
];
export function allure(metier) { const m = net(metier), f = FAMILLES.find(([re]) => re.test(m)); return f ? { tpl: f[1], col: f[2], famille: f[3] } : { tpl: '1', col: null, famille: null } }

/** Ordre des rubriques : les études passent devant quand elles pèsent plus que le parcours. */
export function ordre(situation, exp, edu) { const etudes = edu > 0 && (situation === 'etudes' || situation === 'premier' || !exp); return { etudes, ord: etudes ? 'profile edu exp skills langs certs hobbies' : 'profile exp edu skills langs certs hobbies' } }

/**
 * Relit le texte du PDF comme le ferait un logiciel de tri. `d` : données de l'éditeur ; `titres` : nom de chaque rubrique ; `off` : rubriques cachées.
 * Rend [réussi, clé][] : nom, contact, titres, ordre, dates.
 */
export function controler(texte, d, titres, off = []) {
  const T = colle(texte), l = texte.split('\n').map(colle), a = x => T.includes(colle(x)), la = k => !off.includes(k) && d[k]?.length;
  const suivi = k => { let p = -1; return d[k].every(e => [e.r, e.p, ...e.l].filter(Boolean).every(x => { const i = T.indexOf(colle(x), p + 1); if (i < 0) return false; p = i; return true })) };
  const jobs = ['exp', 'edu'].filter(la);
  return [[!!d.name && a(d.name), 'nom'], [!!d.email && a(d.email) && !!d.phone && a(d.phone), 'contact'], [Object.keys(titres).filter(la).every(k => l.includes(colle(titres[k]))), 'titres'], [jobs.every(suivi), 'ordre'], [jobs.every(k => d[k].every(e => e.d && a(e.d))), 'dates']];
}

/* ---- lecture d'un ancien CV, sur l'appareil ---- */
const PAS_NOM = /\b(cv|curriculum|vitae|profil|contact|experiences?|formation|competences?|langues?|resume|education|skills|objectif|telephone|adresse|email|mail)\b/;
/** Nom et coordonnées repérés dans le texte : la personne les vérifie, et ils sont retirés avant l'envoi à l'IA. */
export function identite(texte) {
  const l = texte.split('\n').map(x => x.trim()).filter(Boolean), email = texte.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/)?.[0] || '', tel = texte.match(/(?:\+\d{1,3}[ .-]?(?:\(0\)[ .-]?)?\d|\b0\d)(?:[ .-]?\d{2}){4}\b/)?.[0] || '', lien = texte.match(/(?:[a-z]{2,3}\.)?linkedin\.com\/in\/[\w%-]+/i)?.[0] || '';
  const mots = x => x.split(/\s+/), bon = x => /^[\p{L}][\p{L}'’ -]+$/u.test(x) && mots(x).length >= 2 && mots(x).length <= 4 && mots(x).every(m => /^\p{Lu}/u.test(m)) && !PAS_NOM.test(net(x)), boite = colle(email.split('@')[0]).replace(/\d/g, '');
  // le nom qui ressemble à l'adresse e-mail passe avant un titre de métier écrit avec des majuscules
  const noms = l.filter(bon), nom = noms.find(x => boite && mots(x).some(m => m.length > 2 && boite.includes(colle(m)))) || l.slice(0, 6).find(bon) || '', belle = m => m.length > 1 && m === m.toUpperCase() ? m.toLowerCase().replace(/(^|[-'’])\p{L}/gu, c => c.toUpperCase()) : m, [p = '', ...n] = mots(nom).map(belle);
  return { prenom: p, nom: n.join(' '), email, tel, lien, ville: texte.match(/\b\d{5},? +(\p{Lu}[\p{L}'’-]+(?:[ -]\p{Lu}[\p{L}'’-]+)*)/u)?.[1] || '' }
}
/** Âge, nationalité et situation de famille : inutiles à un recruteur, jamais envoyés. */
export const sansPrive = texte => texte.split('\n').filter(x => !/\bn[ée]+e? le\b|nationalit|\bc[ée]libataire|\bmari[ée]e?\b|\bpacs[ée]|^\s*\d{2} ans\s*$|date de naissance|date of birth|marital/i.test(x)).join('\n');
