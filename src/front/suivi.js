/** Suivi des candidatures : où en est chacune, et laquelle relancer. Aucun accès au DOM : testé par tests/unit/suivi.test.ts. */
export const RELANCE = 10; // jours sans réponse
export const ETAPES = [['À envoyer', 'To send'], ['Envoyées', 'Sent'], ['Entretien', 'Interview'], ['Réponse', 'Answer']];
const JOUR = 864e5, jour = iso => { const [a, m, j] = iso.split('-').map(Number); return Date.UTC(a, m - 1, j) };
/** Date du jour sur l'appareil, AAAA-MM-JJ. */
export const auj = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const ecart = (de, a) => Math.round((jour(a) - jour(de)) / JOUR);
/** { mot: [fr, en], fort } ou null. `c` : { etape, date (envoi), rdv, suite ('oui', 'non' ou ''), relance }. */
export function statut(c, now = auj()) {
  if (c.etape === 1 && c.date) {
    const j = RELANCE - ecart(c.relance || c.date, now);
    return j <= 0 ? { mot: ['À relancer', 'Follow up'], fort: true } : { mot: [`Relance dans ${j} ${j > 1 ? 'jours' : 'jour'}`, `Follow up in ${j} ${j > 1 ? 'days' : 'day'}`] };
  }
  if (c.etape === 2 && c.rdv) { const j = ecart(now, c.rdv); return j < 0 ? { mot: ['Entretien passé', 'Interview done'] } : j === 0 ? { mot: ['Aujourd’hui', 'Today'], fort: true } : j === 1 ? { mot: ['Demain', 'Tomorrow'], fort: true } : { mot: [`Dans ${j} jours`, `In ${j} days`] } }
  if (c.etape === 3) return c.suite === 'oui' ? { mot: ['Acceptée', 'Accepted'], fort: true } : c.suite === 'non' ? { mot: ['Refusée', 'Declined'] } : null;
  return null;
}
/** Tableau pour Excel : point-virgule, guillemets doublés, et rien qui puisse être pris pour une formule. */
export function csv(l, L = 0) {
  const q = v => { v = String(v ?? ''); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return `"${v.replace(/"/g, '""')}"` }, s = L ? ',' : ';';
  return '\ufeff' + [[['Poste', 'Job'], ['Entreprise', 'Company'], ['Étape', 'Step'], ['Envoyée le', 'Sent on'], ['Entretien le', 'Interview on'], ['Lien', 'Link'], ['Notes', 'Notes']].map(x => x[L]), ...l.map(c => [c.poste, c.boite, ETAPES[c.etape][L], c.date, c.rdv, c.lien, c.note])].map(r => r.map(q).join(s)).join('\r\n');
}
