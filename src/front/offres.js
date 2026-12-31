/** « Offres pour vous » : le serveur cherche chez France Travail, l'appareil classe les offres selon le CV. Le CV ne part jamais. */
import * as C from './core.js';
import { api } from '../core/cloud/api.ts';
import { auj, classer, dit, ecart } from './suivi.js';
import { bouton, champ, L } from './suivi-base.js';
import { element, sigle, texte } from './candidatures.js';
const { h, t, kv } = C;

/** Rend null quand le serveur n'a pas d'offres : la rubrique n'existe alors pas. */
export async function offres(E) {
  const s = await api('/offres').catch(() => null); if (!s?.ouvert) return null;
  let r = { metier: E.moi.titre || '', ville: E.moi.ville || '', contrat: '', ...await kv.get('recherche') }, non = await kv.get('offres-non') || [], brut = [], etat = '', regle = !r.metier;
  const CONTRATS = [['', t('Tous les contrats', 'All contracts')], ['alternance', t('Alternance', 'Work-study')], ['cdi', 'CDI'], ['cdd', 'CDD']], voir = () => classer(brut, E.moi.cv || [], [...non, ...E.prises()]);
  async function chercher() {
    if (!r.metier.trim()) return; etat = 'attend'; E.dessiner();
    try { brut = (await api(`/offres?${new URLSearchParams(r)}`)).offres; etat = '' } catch (e) { brut = []; etat = e.code === 'ville_inconnue' ? 'ville' : 'panne' } E.dessiner();
  }
  function reglages() {
    const m = champ(t('Métier', 'Job'), r.metier, { ex: t('Conseiller de vente', 'Sales assistant'), max: 60 }), v = champ(t('Ville', 'City'), r.ville, { ex: 'Lyon', max: 60 }), c = h('select', { 'aria-label': t('Contrat', 'Contract') }, CONTRATS.map(([k, n]) => h('option', { value: k }, n))); c.value = r.contrat;
    if (etat === 'ville') queueMicrotask(() => v.faux(t('Ville introuvable. Vérifiez son nom.', 'City not found. Check its name.')));
    return h('form.su-rc', { noValidate: true, onsubmit: e => { e.preventDefault(); if (m.input.value.trim().length < 2) return m.faux(t('Écrivez le métier.', 'Write the job.')); r = { metier: m.input.value.trim(), ville: v.input.value.trim(), contrat: c.value }; kv.put('recherche', r); regle = false; E.lache(); chercher() } }, m, v, h('div.su-f', c), h('button.su-b', { type: 'submit' }, t('Chercher', 'Search')));
  }
  const jour = d => { const n = ecart(d, auj()); return n <= 0 ? t('Publiée aujourd’hui', 'Posted today') : n === 1 ? t('Publiée hier', 'Posted yesterday') : t('Publiée le ', 'Posted on ') + dit(d, L()) }, et = a => a.length > 1 ? `${a.slice(0, -1).join(', ')} ${t('et', 'and')} ${a.at(-1)}` : a[0];
  /** Pourquoi cette offre : seulement des mots que l'offre et le CV ont en commun. */
  const raison = o => { const a = o.c.oui.slice(0, 4), manque = o.c.demandes.filter(x => !x.ok); return a.length ? E.adresseA(t(`cette offre vous correspond : elle parle de ${et(a)}, et c’est dans votre CV.`, `this job suits you: it mentions ${et(a)}, and your resume does too.`)) : manque.length ? E.adresseA(t('celle-ci est plus loin de votre CV. Regardez ce qu’ils demandent avant de postuler.', 'this one is further from your resume. Check what they ask for before you apply.')) : E.adresseA(t('elle correspond au métier que vous cherchez.', 'it matches the job you are looking for.')) };
  function detail(o) {
    const faits = [[t('Contrat', 'Contract'), o.contrat], [t('Temps de travail', 'Hours'), o.duree], [t('Salaire', 'Pay'), o.salaire]].filter(x => x[1]), go = bouton(t('Postuler', 'Apply'), () => { go.disabled = true; E.prendre(o).catch(C.fail) });
    return [h('div.su-dt', sigle(o.boite), h('div', h('h2', { tabIndex: -1 }, o.poste), h('p', [o.boite || t('Entreprise non indiquée', 'Company not given'), o.ville].filter(Boolean).join(', '), ' · ', h('a', { href: o.lien, target: '_blank', rel: 'noopener noreferrer' }, t('Voir l’annonce', 'See the ad'))))),
      h('div.su-ac', go, bouton(t('Pas pour moi', 'Not for me'), () => { non = [...non, o.id].slice(-500); kv.put('offres-non', non); E.lache(); E.dessiner(); E.annule(t('Offre retirée.', 'Job removed.'), () => { non = non.filter(x => x !== o.id); kv.put('offres-non', non); E.dessiner() }) }, '.alt'), h('span', jour(o.date))), h('p.su-ph', raison(o)),
      faits.length ? h('dl.su-fa', faits.map(([a, b]) => h('div', h('dt', a), h('dd', b)))) : null, h('h3', t('Le poste', 'The job')), texte(o.ad),
      o.c.demandes.length ? [h('h3', t('Ce qu’ils demandent', 'What they ask for')), h('ul.su-dm', o.c.demandes.map(x => h('li' + (x.ok ? '.ok' : ''), h('span', x.k), h('span', x.ok ? t('Dans votre CV', 'In your resume') : t('Pas dans votre CV', 'Not in your resume')))))] : null];
  }
  chercher();
  return {
    nb: () => etat === 'attend' ? undefined : voir().length,
    vue() {
      const v = voir(), o = v.find(x => x.id === E.sel()) || v[0], titre = v.length ? `${v.length} ${v.length > 1 ? t('offres pour vous', 'jobs for you') : t('offre pour vous', 'job for you')}${E.moi.prenom ? ', ' + E.moi.prenom : ''}` : t('Offres pour vous', 'Jobs for you');
      return E.deux(h('div.su-lt', h('h2', titre), regle || etat === 'ville' ? reglages() : h('p', [r.metier, r.ville, CONTRATS.find(x => x[0] === r.contrat)?.[1]].filter(Boolean).join(', '), ' ', h('button.su-l', { type: 'button', onclick: () => { regle = true; E.dessiner() } }, t('Changer', 'Change')))),
        [etat === 'attend' ? h('p.su-rien', { role: 'status' }, t('On cherche…', 'Searching…')) : etat === 'panne' ? h('p.su-rien', t('Les offres ne répondent pas pour le moment. ', 'Jobs are not answering right now. '), h('button.su-l', { type: 'button', onclick: chercher }, t('Réessayer', 'Try again'))) : v.length ? v.map(x => element(x, jour(x.date), x === o, () => E.prend(x.id))) : regle ? null : h('p.su-rien', t('Aucune nouvelle offre. Essayez un autre métier ou une ville plus grande.', 'No new jobs. Try another job title or a larger city.')),
          h('div.su-bas', h('p', s.exemple ? t('Offres d’exemple : ces entreprises n’existent pas.', 'Sample jobs: these companies do not exist.') : t('Offres de France Travail. Seuls le métier et la ville sont envoyés, votre CV reste sur cet appareil.', 'Jobs from France Travail. Only the job and the city are sent, your resume stays on this device.')))], o && detail(o));
    },
  };
}
