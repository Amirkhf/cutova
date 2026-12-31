/** Outil « Mes candidatures » : un tableau en quatre colonnes, gardé sur l'appareil. Gratuit et sans limite. */
import * as C from './core.js';
import { PASS, tool, url } from './views.js';
import { auj, csv, ETAPES, statut } from './suivi.js';
import './candidatures.css';
const { h, t, I, btn, ibtn, text, seg, kv, toast, save } = C, KEY = 'candidatures', L = () => C.lang() ? 1 : 0;
const lien = v => { try { const u = new URL(/^[a-z]+:/i.test(v) ? v : 'https://' + v); return /^https?:$/.test(u.protocol) && u.hostname.includes('.') ? u.href : '' } catch { return '' } };

export async function candidatures(root) {
  let l = await kv.get(KEY); if (!Array.isArray(l)) l = [];
  const garder = () => kv.put(KEY, l), cv = q => url(tool('resume-builder'), L()) + '?onglet=' + q;
  const bouge = (c, etape) => { if (c.etape === etape) return; c.etape = etape; if (etape === 1 && !c.date) c.date = auj(); garder(); dessine() };
  const tete = h('div.ca-t', btn(t('Ajouter une offre', 'Add a job'), () => fiche())), sortie = btn(t('Télécharger le tableau', 'Download the table'), () => save(new Blob([csv(l, L())], { type: 'text/csv' }), t('Mes candidatures.csv', 'My applications.csv'), { tool: 'job-tracker' }).catch(C.fail), '.alt'), grille = h('div.ca'); tete.append(sortie);
  root.replaceChildren(tete, grille, h('p.hint', t('Votre tableau reste sur cet appareil.', 'Your table stays on this device.')));

  function dessine() {
    sortie.hidden = !l.length;
    grille.replaceChildren(...ETAPES.map((n, i) => {
      const ici = l.filter(c => c.etape === i), col = h('section', { 'aria-label': n[L()] }, h('h2', n[L()], h('span', String(ici.length))), ...ici.map(carte));
      if (!i && !l.length) col.append(h('p.hint', t('Ajoutez l’offre qui vous plaît.', 'Add the job you like.')));
      col.ondragover = e => { if (e.dataTransfer.types.includes('text/x-candidature')) { e.preventDefault(); col.classList.add('over') } }; col.ondragleave = e => { if (!col.contains(e.relatedTarget)) col.classList.remove('over') };
      col.ondrop = e => { const c = l.find(x => x.id === e.dataTransfer.getData('text/x-candidature')); if (c) { e.preventDefault(); bouge(c, i) } }; return col;
    }));
  }
  function carte(c) {
    const s = statut(c), vers = h('select', { 'aria-label': `${t('Étape', 'Step')}, ${c.poste}`, onchange: () => { bouge(c, +vers.value); grille.querySelector(`[data-id="${c.id}"] select`)?.focus() } }, ETAPES.map((n, i) => h('option', { value: i }, n[L()]))); vers.value = c.etape;
    // la suite logique, une seule par carte
    const suite = c.etape === 0 ? h('a', { href: cv('outils') }, t('Adapter mon CV', 'Adapt my resume')) : s?.fort && c.etape === 1 ? h('div.ca-r', h('a', { href: cv('outils') }, h('span', { html: PASS }), t('Écrire la relance', 'Write the follow-up')), h('button', { type: 'button', onclick: () => { c.relance = auj(); garder(); dessine() } }, t('C’est fait', 'Done'))) : c.etape === 2 ? h('a', { href: cv('outils') }, h('span', { html: PASS }), t('Préparer l’entretien', 'Prepare the interview')) : null;
    const e = h('article', { draggable: true, 'data-id': c.id }, h('button.ca-o', { type: 'button', onclick: () => fiche(c) }, h('b', c.poste), c.boite && h('span', c.boite)), s && h('small' + (s.fort ? '.fort' : ''), s.mot[L()]), suite, vers);
    e.ondragstart = x => { x.dataTransfer.setData('text/x-candidature', c.id); x.dataTransfer.effectAllowed = 'move'; e.classList.add('part') }; e.ondragend = () => e.classList.remove('part'); return e;
  }
  function fiche(c) {
    const n = { poste: '', boite: '', lien: '', note: '', date: '', rdv: '', suite: '', etape: 0, ...c }, f = (nom, k, o) => { const e = text(nom, n[k], v => { n[k] = v }, o); e.input.maxLength = o?.rows ? 4000 : 500; return e };
    const poste = f(t('Poste', 'Job'), 'poste'), dates = h('div.ca-d', f(t('Envoyée le', 'Sent on'), 'date', { type: 'date' }), f(t('Entretien le', 'Interview on'), 'rdv', { type: 'date' })); poste.input.required = true;
    const voir = lien(n.lien), rep = n.etape === 3 && seg(t('Réponse', 'Answer'), [['oui', t('Acceptée', 'Accepted')], ['non', t('Refusée', 'Declined')]], n.suite, v => { n.suite = v });
    const d = h('dialog.keep.ca-f', { 'aria-label': c ? n.poste : t('Ajouter une offre', 'Add a job'), onclose: () => d.remove() }, h('form.keepin', { onsubmit: e => {
      e.preventDefault(); if (!n.poste.trim()) return poste.input.focus(); n.poste = n.poste.trim(); if (n.lien && !lien(n.lien)) return toast(t('Cette adresse n’est pas valable.', 'This address is not valid.'));
      if (c) Object.assign(c, n); else l.unshift({ ...n, id: crypto.randomUUID() }); garder(); dessine(); d.close();
    } }, h('div.row', h('h2', c ? n.poste : t('Nouvelle offre', 'New job')), ibtn(I.x, t('Fermer', 'Close'), () => d.close())),
      poste, f(t('Entreprise', 'Company'), 'boite'), f(t('Lien de l’offre', 'Link to the job'), 'lien', { mode: 'url' }), voir && h('a.ca-l', { href: voir, target: '_blank', rel: 'noopener noreferrer' }, t('Ouvrir l’offre', 'Open the job')), c && dates, rep, f(t('Notes', 'Notes'), 'note', { rows: 3 }),
      h('div.row', h('button.pill', { type: 'submit' }, c ? t('Enregistrer', 'Save') : t('Ajouter', 'Add')), c && btn(t('Supprimer', 'Delete'), () => { const i = l.indexOf(c); l.splice(i, 1); garder(); dessine(); d.close(); toast(t('Candidature supprimée.', 'Application deleted.'), false, btn(t('Annuler', 'Undo'), () => { l.splice(i, 0, c); garder(); dessine(); document.querySelector('.toast')?.remove() }, '.alt')) }, '.alt'))));
    root.append(d); d.showModal(); poste.input.focus();
  }
  dessine();
}
