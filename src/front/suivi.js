/** Suivi des candidatures : dates, états, rubriques, résultats. Aucun accès au DOM : testé par tests/unit/suivi.test.ts. */
export const RELANCE = 10; // jours sans réponse
export const ETATS = { envoyer: ['À envoyer', 'To send'], attente: ['En attente', 'Waiting'], entretien: ['Entretien', 'Interview'], accepte: ['Acceptée', 'Accepted'], refus: ['Refus', 'Declined'], sans: ['Pas de réponse', 'No answer'] };
/** Les rubriques du menu de la page, et les états que chacune montre. */
export const VUES = { preparer: ['envoyer'], envoyees: ['attente', 'sans'], entretiens: ['entretien', 'accepte'], refus: ['refus'] };
/** Le CV fait pour une candidature a toujours le même identifiant : son téléchargement le range avec elle. */
export const cvId = id => 'o' + id.replace(/-/g, '').slice(0, 14);
export const vueDe = c => Object.keys(VUES).find(k => VUES[k].includes(c.etat));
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
  return { poste: '', boite: '', lien: '', ad: '', note: '', etat: 'envoyer', d, h, cree: d, ch: h, rdate: '', rdv: '', rh: '', relance: '', cv: null, lettre: null, src: '', lid: '', ville: '', oid: '', ent: '', ...x };
}
/** Ancien tableau en quatre colonnes (étapes 0 à 3) vers le suivi par jour. */
export function migre(c, now = new Date()) {
  if (c.etat) return c;
  const { etape = 0, suite = '', date = '', ...r } = c, etat = etape === 0 ? 'envoyer' : etape === 2 ? 'entretien' : etape === 3 && suite ? suite === 'oui' ? 'accepte' : 'refus' : 'attente', d = date || auj(now);
  return neuve({ ...r, etat, d, h: '', cree: d, ch: '', rdate: ['entretien', 'accepte', 'refus'].includes(etat) ? d : '' }, now);
}
/** Change la réponse : sa date compte dans les résultats, et l'envoi prend la date du jour. `ent` : un entretien obtenu reste compté, même après un refus. */
export function passe(c, etat, now = new Date()) {
  if (c.etat === etat) return c;
  if (etat !== 'envoyer' && c.etat === 'envoyer') Object.assign(c, { d: auj(now), h: heure(now) });
  c.rdate = ['entretien', 'accepte', 'refus'].includes(etat) ? auj(now) : ''; if (etat === 'entretien') c.ent = auj(now); else if (etat === 'envoyer' || etat === 'attente') c.ent = ''; c.etat = etat; return c;
}
export const aRelancer = (c, now = auj()) => c.etat === 'attente' && ecart(c.relance || c.d, now) >= RELANCE;
/** Dates à venir, sans aucun nom : la barre en tire sa pastille sans ouvrir la base. `r` : à partir de ce jour. `e` : ce jour-là. */
export const echeances = l => l.flatMap(c => c.etat === 'envoyer' ? ['r' + c.d] : c.etat === 'attente' ? ['r' + plus(c.relance || c.d, RELANCE)] : c.etat === 'entretien' && c.rdv ? ['e' + c.rdv] : []);
export const compte = (l, now = auj()) => l.filter(x => typeof x === 'string' && (x[0] === 'e' ? x.slice(1) === now : x.slice(1) <= now)).length;

const entretien = c => c.ent || (c.etat === 'entretien' ? c.rdate || c.d : '');
/** Premier jour de la période en cours, puis de celle d'avant. */
const debuts = (per, now) => { const [a, m] = now.split('-').map(Number); return per === 'jour' ? [now, plus(now, -1)] : per === 'semaine' ? [lundi(now), plus(lundi(now), -7)] : per === 'mois' ? [now.slice(0, 8) + '01', m === 1 ? `${a - 1}-12-01` : `${a}-${deux(m - 1)}-01`] : [`${a}-01-01`, `${a - 1}-01-01`] };
/** Résultats d'une période : jour, semaine, mois ou annee. `barres` : [repère, nombre]. `journal` : ce qui s'est passé, le plus récent d'abord. */
export function bilan(l, per, now = auj()) {
  const [d0, d1] = debuts(per, now), dans = i => i >= d0 && i <= now, parti = l.filter(c => c.etat !== 'envoyer'), env = parti.filter(c => dans(c.d)), nb = f => env.filter(f).length;
  const hs = env.map(c => +c.h.slice(0, 2)).filter((x, i) => env[i].h), suite = (n, f) => Array.from({ length: n }, (_, i) => f(i)), fin = +plus(plus(now.slice(0, 8) + '01', 31).slice(0, 8) + '01', -1).slice(8);
  const barres = per === 'jour' ? suite(Math.max(19, ...hs) - Math.min(8, ...hs) + 1, i => { const x = Math.min(8, ...hs) + i; return [x, hs.filter(y => y === x).length] })
    : per === 'semaine' ? suite(7, i => { const d = plus(d0, i); return [d, nb(c => c.d === d)] })
    : per === 'mois' ? suite(5, i => [`${i * 7 + 1}-${Math.min(fin, i * 7 + 7)}`, nb(c => Math.min(4, Math.floor((+c.d.slice(8) - 1) / 7)) === i)]).filter((x, i) => i < 4 || fin > 28).map((x, i) => i === 4 ? [`29-${fin}`, x[1]] : x)
    : suite(12, i => [i, nb(c => +c.d.slice(5, 7) === i + 1)]);
  const journal = l.flatMap(c => [c.etat !== 'envoyer' && [c.d, c.h, c, 'envoyee'], c.relance && [c.relance, '', c, 'relance'], entretien(c) && [entretien(c), 'y', c, 'entretien'], ['refus', 'accepte'].includes(c.etat) && [c.rdate || c.d, 'z', c, c.etat]].filter(Boolean)).filter(e => dans(e[0])).sort((a, b) => (b[0] + b[1]).localeCompare(a[0] + a[1])).map(([d, , c, quoi]) => ({ d, id: c.id, qui: c.boite || c.poste, quoi }));
  return { envoyees: env.length, entretiens: l.filter(c => dans(entretien(c))).length, refus: l.filter(c => c.etat === 'refus' && dans(c.rdate)).length, attente: nb(c => c.etat === 'attente'), avant: parti.filter(c => c.d >= d1 && c.d < d0).length, barres, journal };
}

/* ---------- offres ---------- */
const nu = s => ` ${String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9+#]+/g, ' ')} `;
/** Ce que l'offre et le CV ont vraiment en commun. `cv` : les compétences écrites par la personne. Aucune IA, rien d'inventé. */
export function commun(o, cv) {
  const ad = nu(`${o.poste} ${o.ad} ${(o.comp || []).join(' ')}`), a = cv.filter(x => nu(x).trim().length > 1 && ad.includes(nu(x))), moi = nu(cv.join(' , '));
  return { oui: [...new Set(a)], demandes: (o.comp || []).map(k => ({ k, ok: moi.includes(nu(k)) || a.some(x => nu(k).includes(nu(x))) })) };
}
/** Les offres qui parlent le plus du CV d'abord ; à égalité, les plus récentes. */
export const classer = (l, cv, non = []) => l.filter(o => !non.includes(o.id)).map(o => ({ ...o, c: commun(o, cv) })).sort((a, b) => b.c.oui.length - a.c.oui.length || b.date.localeCompare(a.date));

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
