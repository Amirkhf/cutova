/** Suivi des candidatures : dates, états, bilan de la semaine. Aucun accès au DOM : testé par tests/unit/suivi.test.ts. */
export const RELANCE = 10; // jours sans réponse
export const ETATS = { envoyer: ['À envoyer', 'To send'], attente: ['En attente', 'Waiting'], entretien: ['Entretien', 'Interview'], accepte: ['Acceptée', 'Accepted'], refus: ['Refus', 'Declined'], sans: ['Pas de réponse', 'No answer'] };
const JOUR = 864e5, jour = iso => { const [a, m, j] = iso.split('-').map(Number); return Date.UTC(a, m - 1, j) }, deux = n => String(n).padStart(2, '0');
/** Date du jour sur l'appareil, AAAA-MM-JJ. */
export const auj = (d = new Date()) => `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`;
export const heure = (d = new Date()) => `${deux(d.getHours())}:${deux(d.getMinutes())}`;
export const ecart = (de, a) => Math.round((jour(a) - jour(de)) / JOUR);
export const plus = (iso, n) => new Date(jour(iso) + n * JOUR).toISOString().slice(0, 10);
export const lundi = iso => plus(iso, -((new Date(jour(iso)).getUTCDay() + 6) % 7));
/** Date écrite, dans la langue de la page. */
export const dit = (iso, L, o = { day: 'numeric', month: 'long' }) => new Intl.DateTimeFormat(L ? 'en-GB' : 'fr-FR', { timeZone: 'UTC', ...o }).format(jour(iso));

/** Une candidature complète. `d`, `h` : jour et heure d'envoi, ou de création tant qu'elle est à envoyer. */
export function neuve(x = {}, now = new Date()) {
  const d = auj(now), h = heure(now);
  return { poste: '', boite: '', lien: '', ad: '', note: '', etat: 'envoyer', d, h, cree: d, ch: h, rdate: '', rdv: '', rh: '', relance: '', cv: null, lettre: null, src: '', lid: '', ...x };
}
/** Ancien tableau en quatre colonnes (étapes 0 à 3) vers le suivi par jour. */
export function migre(c, now = new Date()) {
  if (c.etat) return c;
  const { etape = 0, suite = '', date = '', ...r } = c, etat = etape === 0 ? 'envoyer' : etape === 2 ? 'entretien' : etape === 3 && suite ? suite === 'oui' ? 'accepte' : 'refus' : 'attente', d = date || auj(now);
  return neuve({ ...r, etat, d, h: '', cree: d, ch: '', rdate: ['entretien', 'accepte', 'refus'].includes(etat) ? d : '' }, now);
}
/** Change la réponse : la date de la réponse compte dans le bilan de la semaine, et l'envoi prend la date du jour. */
export function passe(c, etat, now = new Date()) {
  if (c.etat === etat) return c;
  if (etat !== 'envoyer' && c.etat === 'envoyer') Object.assign(c, { d: auj(now), h: heure(now) });
  c.rdate = ['entretien', 'accepte', 'refus'].includes(etat) ? auj(now) : ''; c.etat = etat; return c;
}
export const aRelancer = (c, now = auj()) => c.etat === 'attente' && ecart(c.relance || c.d, now) >= RELANCE;
/** Ce qui est à faire aujourd'hui : l'entretien du jour, puis les relances, puis les CV à envoyer. */
export const aFaire = (l, now = auj()) => { const rang = c => c.etat === 'entretien' ? 0 : c.etat === 'attente' ? 1 : 2; return l.filter(c => aRelancer(c, now) || c.etat === 'entretien' && c.rdv === now || c.etat === 'envoyer').sort((a, b) => rang(a) - rang(b)) };
/** Dates à venir, sans aucun nom : la barre en tire sa pastille sans ouvrir la base. `r` : à partir de ce jour. `e` : ce jour-là. */
export const echeances = l => l.flatMap(c => c.etat === 'envoyer' ? ['r' + c.d] : c.etat === 'attente' ? ['r' + plus(c.relance || c.d, RELANCE)] : c.etat === 'entretien' && c.rdv ? ['e' + c.rdv] : []);
export const compte = (l, now = auj()) => l.filter(x => typeof x === 'string' && (x[0] === 'e' ? x.slice(1) === now : x.slice(1) <= now)).length;

/** Bilan de la semaine qui commence le lundi `l0`. */
export function semaine(l, l0, now = auj()) {
  const dans = (i, a) => !!i && i >= a && i <= plus(a, 6), parti = l.filter(c => c.etat !== 'envoyer'), env = parti.filter(c => dans(c.d, l0)), r = l.filter(c => ['entretien', 'accepte', 'refus'].includes(c.etat) && dans(c.rdate, l0)), ent = r.filter(c => c.etat === 'entretien');
  return { envoyees: env.length, avant: parti.filter(c => dans(c.d, plus(l0, -7))).length, premiere: l.every(c => c.d >= l0), jours: Array.from({ length: 7 }, (_, i) => { const d = plus(l0, i); return { d, n: env.filter(c => c.d === d).length } }),
    hier: parti.filter(c => c.d === plus(now, -1)).length, reponses: r.length, entretiens: ent.length, refus: r.filter(c => c.etat === 'refus').length, avecLettre: ent.filter(c => c.lettre).length };
}
/** Tableau pour Excel : point-virgule, guillemets doublés, et rien qui puisse être pris pour une formule. */
export function csv(l, L = 0) {
  const q = v => { v = String(v ?? ''); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return `"${v.replace(/"/g, '""')}"` }, s = L ? ',' : ';';
  return '\ufeff' + [[['Poste', 'Job'], ['Entreprise', 'Company'], ['Réponse', 'Answer'], ['Envoyée le', 'Sent on'], ['Entretien le', 'Interview on'], ['Lien', 'Link'], ['Notes', 'Notes']].map(x => x[L]), ...l.map(c => [c.poste, c.boite, ETATS[c.etat][L], c.etat === 'envoyer' ? '' : c.d, c.rdv, c.lien, c.note])].map(r => r.map(q).join(s)).join('\r\n');
}
/** Lien donné par la personne : une adresse web, ou ''. */
export const adresse = v => { if (!v?.trim()) return ''; try { const u = new URL(/^[a-z]+:/i.test(v.trim()) ? v.trim() : 'https://' + v.trim()); return /^https?:$/.test(u.protocol) && u.hostname.includes('.') ? u.href : '' } catch { return '' } };

/* ---------- le choix de la personne, gardé sur l'appareil ---------- */
const CLE = 'cutova-suivi';
/** null : jamais demandé. false : elle a refusé. Une liste d'échéances : elle a accepté. */
export function choix() { try { const v = JSON.parse(localStorage.getItem(CLE)); return Array.isArray(v) ? v : v === false ? false : null } catch { return null } }
export function choisir(v) { try { localStorage.setItem(CLE, JSON.stringify(v)) } catch { /* navigation privée */ } dispatchEvent(new Event('suivi')) }
