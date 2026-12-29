/** Pack Dossier : listes de pièces d'exemple, et reconnaissance d'un fichier par son nom puis par son texte. Tout est du calcul local, sans IA. */

/** Exemples à modifier : chaque organisme a sa propre liste. [clé, nom fr, nom en, titre fr, titre en, pièces fr, pièces en] */
export const TYPES = [
  ['ecole', 'Inscription dans une école', 'School enrolment', 'Dossier d’inscription', 'Enrolment file',
    'Fiche d’inscription\nPièce d’identité ou livret de famille\nJustificatif de domicile\nBulletins scolaires de l’année\nCertificat de scolarité\nCarnet de vaccination\nAttestation d’assurance scolaire\nPhoto d’identité (facultatif)',
    'Enrolment form\nPassport or birth certificate\nProof of address\nSchool reports\nVaccination record\nPassport photo (optional)'],
  ['pret', 'Demande de prêt', 'Loan application', 'Demande de prêt', 'Loan application',
    'Pièce d’identité\nJustificatif de domicile\n3 derniers bulletins de salaire\nDernier avis d’imposition\n3 derniers relevés de compte\nContrat de travail ou attestation employeur\nRIB\nTableau d’amortissement des prêts en cours (facultatif)',
    'Proof of identity\nProof of address\n3 latest payslips\nLatest tax return\n3 latest bank statements\nEmployment contract\nCurrent loan statements (optional)'],
  ['emploi', 'Emploi', 'Job application', 'Dossier de candidature', 'Job application',
    'CV\nLettre de motivation\nDiplômes\nCertificats de travail (facultatif)\nLettre de recommandation (facultatif)\nPermis de conduire (facultatif)',
    'CV\nCover letter\nDegrees and diplomas\nReference letter (optional)\nDriving licence (optional)'],
  ['asso', 'Association, demande d’aide', 'Non-profit, funding request', 'Demande de subvention', 'Funding request',
    'Lettre de demande\nStatuts de l’association\nListe des dirigeants\nBudget prévisionnel\nComptes de l’année passée\nRapport d’activité\nProcès-verbal de la dernière assemblée générale\nRIB de l’association',
    'Request letter\nArticles of association\nList of officers\nBudget\nAnnual accounts\nActivity report\nMinutes of the last general meeting\nBank details'],
  ['club', 'Club ou association, adhésion', 'Club membership', 'Dossier d’adhésion', 'Membership file',
    'Fiche d’inscription\nCertificat médical ou questionnaire de santé\nAttestation d’assurance\nAutorisation parentale (facultatif)\nPhoto d’identité (facultatif)',
    'Registration form\nMedical certificate\nProof of insurance\nParental consent (optional)\nPassport photo (optional)'],
  ['autre', 'Autre : je colle ma liste', 'Other: I paste my list', 'Dossier', 'Documents', '', ''],
];

export const norm = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/œ/g, 'oe').replace(/[^a-z0-9]+/g, ' ').trim();

/** Familles de pièces, sur du texte sans accent ni ponctuation. `n` : dans la liste ou le nom du fichier. `x` : en plus, dans le texte lu. */
const KINDS = {
  identite: { n: /\b(cni|((carte|piece)( nationale)?( d)? identite)|passeports?|passport|titre de sejour|proof of identity|id card|identity card)\b/, x: /\b(carte nationale d identite|residence permit)\b/ },
  famille: { n: /\b(livret de famille|acte de naissance|extrait de naissance|birth certificate)\b/ },
  domicile: { n: /\b(justificatif( de)? domicile|(justif|preuve)( de)? (domicile|adresse)|quittance|facture( d)? (edf|engie|eau|electricite|gaz|internet|energie)|edf|engie|attestation d hebergement|proof of address|utility bill|taxe d habitation)\b/, x: /\b(quittance de loyer|facture d (electricite|eau|energie)|facture de gaz|attestation (d hebergement|de domicile|de contrat)|point de livraison|electricity bill)\b/ },
  bulletin: { n: /\b(bulletins?( (scolaires?|du|de l|trimestriels?|semestriels?|notes?|\d))+|releves? de notes|school reports?|transcripts?|(bulletin|releve) (t|s|trimestre|semestre) ?\d)\b/, x: /\b(bulletin (scolaire|trimestriel|semestriel|du \d)|conseil de classe|moyenne (generale|de la classe|de l eleve)|releve de notes)\b/ },
  scolarite: { n: /\b(certificat( de)? scolarite|attestation( de)? scolarite|exeat|certificat de radiation|proof of enrolment)\b/ },
  vaccin: { n: /\b(vaccins?|vaccinations?|carnet de sante|vaccination record)\b/, x: /\b(vaccinations? (obligatoires?|effectuees?)|carnet de vaccination)\b/ },
  assurance: { n: /\b(assurances?|responsabilite civile|proof of insurance|insurance)\b/, x: /\b(attestation d assurance|responsabilite civile|assurance scolaire|certificate of insurance)\b/ },
  photo: { n: /\b(photos? (d )?identite|passport photo|portrait)\b/ },
  inscription: { n: /\b((fiche|formulaire|bulletin|dossier) d? ?(inscription|adhesion)|(enrolment|registration) form)\b/ },
  salaire: { n: /\b((bulletins?|fiches?)( de)? (paie|paye|salaires?)|payslips?|pay ?slips?)\b/, x: /\b(net a payer|bulletin de (paie|salaire)|salaire (brut|de base)|cotisations salariales|net pay)\b/ },
  impots: { n: /\b(avis( d)? (impot|imposition|impots)|impots?|imposition|tax returns?|tax assessment)\b/, x: /\b(avis d (impot|imposition)|revenu fiscal de reference|direction generale des finances publiques)\b/ },
  compte: { n: /\b(releves?( de| du)? comptes?|releves? (bancaires?|de banque)|extraits? de compte|bank statements?)\b/, x: /\b(releve de compte|ancien solde|nouveau solde|solde (crediteur|debiteur)|bank statement)\b/ },
  rib: { n: /\b(rib|releves? d identite bancaire|iban|bank details)\b/, x: /\b(releve d identite bancaire)\b/ },
  contrat: { n: /\b(contrat( de)? travail|cdi|cdd|attestation( de l)? ?employeur|employment contract)\b/, x: /\b(contrat de travail|attestation (de l )?employeur|employment contract|attestation de travail)\b/ },
  amortissement: { n: /\b(amortissement|echeancier|loan statements?)\b/, x: /\b(tableau d amortissement|capital restant du)\b/ },
  cv: { n: /\b(cv|curriculum( vitae)?|resume)\b/, x: /\b(curriculum vitae|experiences? professionnelles?|work experience|centres d interet)\b/ },
  motivation: { n: /\b(lettre( de)? motivation|lm|motivation|cover letter)\b/, x: /\b(lettre de motivation|objet candidature|cover letter)\b/ },
  diplome: { n: /\b(diplomes?|baccalaureat|licence|master|bts|brevet|degrees?|diplomas?)\b/, x: /\b(diplome (de|du|national)|le grade de|est (decerne|delivre) a|bachelor of|master of)\b/ },
  travail: { n: /\b(certificats?( de)? travail)\b/ },
  reference: { n: /\b(recommandations?|reference letter)\b/, x: /\b(lettre de recommandation|to whom it may concern)\b/ },
  permis: { n: /\b(permis( de conduire)?|driving licen[cs]e)\b/, x: /\bpermis de conduire\b/ },
  medical: { n: /\b(certificat medical|questionnaire( de)? sante|medical certificate)\b/, x: /\b(certificat medical|ne presente (pas|aucune) (de )?contre indication)\b/ },
  parentale: { n: /\b(autorisation parentale|parental consent)\b/ },
  statuts: { n: /\b(statuts?|articles of association)\b/, x: /\b(statuts de l association|il est fonde entre les adherents|loi du 1er juillet 1901)\b/ },
  dirigeants: { n: /\b(liste des (dirigeants|membres( du bureau)?|administrateurs)|list of officers)\b/ },
  budget: { n: /\b(budgets?( previsionnel)?)\b/, x: /\bbudget previsionnel\b/ },
  comptes: { n: /\b(comptes (annuels|de (l annee|resultat)|\d{4})|bilan( (financier|comptable))?|compte de resultat|annual accounts)\b/, x: /\b(compte de resultat|comptes annuels|bilan (financier|comptable))\b/ },
  activite: { n: /\b(rapport( d)? activites?|activity report)\b/ },
  pv: { n: /\b(pv|proces verbal|compte rendu (de l )?(ag|assemblee)|minutes)\b/, x: /\bproces verbal\b/ },
  demande: { n: /\b(lettre( de)? demande|request letter)\b/, x: /\bobjet demande de subvention\b/ },
};
const STOP = new Set('les des une un du de la le et ou en au aux vos votre mon mes son ses avec pour par sur dernier derniers derniere dernieres annee copie document documents fichier facultatif demande the and for with latest last your copy optional proof'.split(' '));
const words = s => [...new Set(norm(s).split(' ').filter(w => w.length > 2 && !STOP.has(w) && !/^\d+$/.test(w)).map(w => w.replace(/s$/, '')))];
const kindsOf = s => { const n = norm(s); return Object.keys(KINDS).filter(k => KINDS[k].n.test(n)) };

/** Une pièce par ligne. Accepte une liste collée depuis un e-mail ou un site : puces, numéros et titres sont retirés. */
export function lines(txt) {
  let l = String(txt).split(/\r?\n/); if (l.filter(x => x.trim()).length === 1) { const one = l.join(' ').replace(/^[^:;,]{0,80}:\s+/, ''), by = one.includes(';') ? /;/ : /,/; l = one.split(by) }
  const seen = new Set(); return l.map(x => x.normalize('NFC').replace(/^[\s\-–—•·●▪◦‣*✓✔☐□>]+/, '').replace(/^\(?\d{1,2}\s?[.)°/]\s*[-–]?\s*/, '').replace(/^[a-z]\)\s*/i, '').replace(/[\s;.,]+$/, '').replace(/\s+/g, ' ').trim()).filter(x => x.length > 1 && !/:$/.test(x)).map(x => x.length > 120 ? x.slice(0, 119).trimEnd() + '…' : x).filter(x => !seen.has(norm(x)) && seen.add(norm(x))).slice(0, 40);
}
export const optional = l => /\b(facultati(f|ve)s?|optionnel(le)?s?|le cas echeant|si (besoin|necessaire|concerne|vous|l eleve|possible)|eventuel(le)?(ment|s)?|optional|if (applicable|any|needed))\b/.test(norm(l));
const NUMS = { deux: 2, trois: 3, quatre: 4, six: 6, douze: 12, two: 2, three: 3 };
/** « 3 derniers bulletins » : 3. Sinon 1. */
export const wanted = l => { const m = norm(l).match(/^(?:(?:les|vos|mes|the) )?(\d{1,2}|deux|trois|quatre|six|douze|two|three) (?!e |eme |rue )/), n = m ? NUMS[m[1]] || +m[1] : 1; return n > 1 && n <= 12 ? n : 1 };

/**
 * Place d'un fichier dans la liste. f : { name, title, text } (title : gros caractères de la première page).
 * Rend { i, by } (by : 'name' ou 'text'), ou { i: -1, why } : 'many' (plusieurs places se valent), 'none' (rien trouvé), 'blank' (aucun texte à lire).
 */
export function place(f, list) {
  const name = norm(f.name.replace(/\.[a-z0-9]{2,5}$/i, '').replace(/([a-zà-ÿ])([A-Z\d])/g, '$1 $2')), title = norm(f.title || ''), text = norm(f.text || '');
  const cache = {}, kind = k => cache[k] ||= (() => { const { n, x } = KINDS[k], hit = (r, s) => r ? s.search(r) : -1; let v = 0; if (hit(n, title) >= 0 || hit(x, title) >= 0) v = 6; else { const p = [hit(x || n, text)].filter(p => p >= 0)[0] ?? -1; if (p >= 0) v = p < 250 ? 5 : p < 1200 ? 3 : 2 } return [KINDS[k].n.test(name) ? 5 : 0, v] })();
  const all = list.map((l, i) => {
    const w = words(l), share = s => { const h = new Set(words(s)); return w.length ? w.filter(x => h.has(x)).length / w.length : 0 }, ks = kindsOf(l); let a = 0, b = 0;
    for (const k of ks) { const [p, q] = kind(k); if (p + q > a + b) [a, b] = [p, q] }
    const sn = share(name), st = share(title); a += sn * (ks.length ? 3.5 : 5); b += ks.length ? st : Math.max(st * 5, share(text) === 1 && w.length > 1 ? 3 : 0);
    const y = norm(l).match(/\b20\d\d\b/)?.[0]; if (y && a + b) (name + ' ' + title + ' ' + text).includes(y) ? a += 2 : a -= 1; return { i, a, b, v: a + b };
  }).sort((p, q) => q.v - p.v), [p, q] = all;
  if (!p || p.v < 3) return { i: -1, why: name && (title || text) ? 'none' : 'blank' };
  // deux places qui se valent, ou un titre qui contredit le nom du fichier
  if (q && p.v - q.v < 1 || p.b < 3 && all.some(o => o !== p && o.b >= 6)) return { i: -1, why: 'many' };
  return { i: p.i, by: p.a >= p.b ? 'name' : 'text' };
}
