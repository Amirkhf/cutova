/** Page « Mes candidatures » : classées par jour, avec le bilan de la semaine et ce qui est à faire. Tout reste sur l'appareil. */
import * as C from './core.js';
import { ACCOUNT, tool, url } from './views.js';
import { adresse, aFaire, aRelancer, auj, choisir, choix, csv, dit, ecart, ETATS, lundi, neuve, passe, plus, semaine } from './suivi.js';
import { accepter, bouton, champ, champs, changer, deja, fenetre, ico, L, lire, rond } from './suivi-base.js';
const { h, t, toast } = C, ORDRE = ['attente', 'entretien', 'refus', 'sans', 'envoyer', 'accepte'];
const PLURIEL = { attente: ['En attente', 'Waiting'], entretien: ['Entretiens', 'Interviews'], refus: ['Refus', 'Declined'], sans: ['Pas de réponse', 'No answer'], envoyer: ['À envoyer', 'To send'], accepte: ['Acceptées', 'Accepted'] };
const maj = x => x[0].toUpperCase() + x.slice(1), long = i => dit(i, L(), { weekday: 'long', day: 'numeric', month: 'long' }), hh = x => x ? L() ? x : x.replace(":", "\u00a0h\u00a0") : '', nb = n => `${n} ${n > 1 ? t('candidatures', 'applications') : t('candidature', 'application')}`, qui = c => [c.poste, c.boite].filter(Boolean).join(', ');
const docUrl = (k, d) => `${url(tool(k), L())}?open=${encodeURIComponent(d.id)}`;

export async function candidatures(root) {
  let l = await lire(), sem = 0, filtre = 'tout', fen = null;
  if (choix() || choix() === null && l.length) await accepter(); // pastille à jour, et tableau commencé avant ce parcours
  const tout = () => { if (choix()) dessiner(); else porte() };
  const fait = async f => { l = await changer(f); dessiner() }, sur = (id, f) => fait(l => { const c = l.find(x => x.id === id); if (c) f(c) });
  // le CV vient peut-être d'être téléchargé dans un autre onglet
  const revoir = async () => { if (document.visibilityState !== 'visible' || document.querySelector('dialog[open]')) return; const n = await lire(); if (JSON.stringify(n) === JSON.stringify(l)) return; l = n; tout() };
  document.addEventListener('visibilitychange', revoir); addEventListener('focus', revoir);

  /** Arrivée directe, sans avoir accepté : la page dit seulement par où passer. */
  function porte() {
    const a = choix() === false;
    root.replaceChildren(h('h1', t('Mes candidatures', 'My applications')), h('div.su-vide', h('p', a ? t('Vous ne suivez pas vos candidatures.', 'You are not tracking your applications.') : t('Le suivi commence avec votre CV. Quand vous le téléchargez, on vous propose de classer vos candidatures par jour.', 'Tracking starts with your resume. When you download it, you can choose to sort your applications by day.')),
      a ? bouton(t('Suivre mes candidatures', 'Track my applications'), async () => { await accepter(); tout() }) : h('a.su-b', { href: url(tool('resume-builder'), L()) }, t('Créer mon CV', 'Create my resume'))));
  }

  function bilan() {
    const now = auj(), l0 = plus(lundi(now), sem * 7), b = semaine(l, l0, now), dif = b.envoyees - b.avant, max = Math.max(3, ...b.jours.map(x => x.n)), va = n => { sem += n; dessiner(); root.querySelector(`.su-bt .su-r:nth-of-type(${n < 0 ? 1 : 2})`)?.focus() };
    const av = rond('g', t('Semaine précédente', 'Previous week'), () => va(-1)), ap = rond('d', t('Semaine suivante', 'Next week'), () => va(1)); av.disabled = b.premiere; ap.disabled = !sem;
    const kp = [...(sem ? [] : [[t('Hier', 'Yesterday'), b.hier]]), [t('Réponses', 'Answers'), b.reponses], [t('Entretiens', 'Interviews'), b.entretiens], [t('Refus', 'Declined'), b.refus]];
    return h('section.su-bilan', { 'aria-labelledby': 'su-s' }, h('div.su-bt', h('h2', { id: 'su-s' }, sem ? t('Bilan de la semaine', 'Week report') : t('Ma semaine', 'My week'), h('span', t(`du ${dit(l0, 0)} au ${dit(plus(l0, 6), 0)}`, `${dit(l0, 1)} to ${dit(plus(l0, 6), 1)}`))), av, ap),
      h('div.su-bc', h('div', h('p.su-gros', String(b.envoyees)), h('p', b.envoyees > 1 ? t('candidatures envoyées', 'applications sent') : t('candidature envoyée', b.envoyees ? 'application sent' : 'applications sent')), !b.premiere && h('p', dif ? t(`${Math.abs(dif)} de ${dif > 0 ? 'plus' : 'moins'} que la semaine d’avant`, `${Math.abs(dif)} ${dif > 0 ? 'more' : 'fewer'} than the week before`) : t('Autant que la semaine d’avant', 'Same as the week before'))),
        h('div.su-barres', b.jours.map(({ d, n }) => h('button' + (n ? '' : '.nul') + (d === now ? '.now' : ''), { type: 'button', disabled: !n, title: `${long(d)} : ${nb(n)}`, 'aria-label': `${long(d)}, ${nb(n)}`, onclick: () => { filtre = 'tout'; dessiner(); const s = document.getElementById('j-' + d); s?.scrollIntoView({ block: 'start' }); s?.querySelector('h2').focus({ preventScroll: true }) } }, n ? h('b', String(n)) : null, h('i', { style: { '--v': String(Math.round(82 * n / max)) } }), h('span', dit(d, L(), { weekday: 'short' }).replace('.', '')))))),
      h('dl.su-kp', kp.map(([a, x]) => h('div', h('dt', a), h('dd', String(x))))),
      b.entretiens && b.avecLettre === b.entretiens ? h('p.su-con', b.entretiens > 1 ? t(`Vos ${b.entretiens} entretiens viennent de candidatures avec une lettre.`, `Your ${b.entretiens} interviews come from applications with a letter.`) : t('Votre entretien vient d’une candidature avec une lettre.', 'Your interview comes from an application with a letter.')) : null);
  }
  function jourdhui() {
    const now = auj(), f = aFaire(l, now), li = (titre, mot, ...b) => h('li', h('b', titre), h('span', mot), h('div', b));
    return h('section.su-auj', h('h2', t('À faire aujourd’hui', 'To do today')), f.length ? [h('ul', f.slice(0, 4).map(c => c.etat === 'entretien' ? li(c.rh ? t(`Entretien à ${hh(c.rh)}`, `Interview at ${c.rh}`) : t('Entretien aujourd’hui', 'Interview today'), qui(c), bouton(t('Relire l’annonce et le CV', 'Read the ad and the resume again'), () => detail(c.id), '.pt'))
      : c.etat === 'envoyer' ? li(t('Envoyer votre CV', 'Send your resume'), qui(c), bouton(t('J’ai postulé', 'I have applied'), () => sur(c.id, c => passe(c, 'attente')).then(() => toast(t('Classée à aujourd’hui.', 'Filed under today.'))), '.pt'))
      : li(t(`Relancer ${c.boite || c.poste}`, `Follow up with ${c.boite || c.poste}`), t(`${c.boite ? c.poste + ', s' : 'S'}ans réponse depuis ${ecart(c.d, now)} jours`, `${c.boite ? c.poste + ', n' : 'N'}o answer for ${ecart(c.d, now)} days`), bouton(t('Voir le message', 'See the message'), () => message(c), '.pt'), bouton(t('C’est fait', 'Done'), () => sur(c.id, c => { c.relance = auj() }).then(() => toast(t('Noté. On vous le redit dans 10 jours.', 'Noted. We will remind you in 10 days.'))), '.pt.bord')))), f.length > 4 && h('p', t(`Et ${f.length - 4} de plus dans la liste.`, `And ${f.length - 4} more in the list.`))]
      : h('p', t('Rien pour l’instant. Une candidature sans réponse s’affiche ici après 10 jours, pour la relancer.', 'Nothing for now. An application with no answer shows up here after 10 days, so you can follow up.')));
  }
  const etat = c => h('button.su-et.' + c.etat, { type: 'button', 'aria-label': `${ETATS[c.etat][L()]}, ${t('changer la réponse pour', 'change the answer for')} ${qui(c)}`, onclick: () => repondre(c) }, ico(c.etat), ETATS[c.etat][L()], ico('bas'));
  function ligne(c) {
    const now = auj(), bref = c.etat === 'entretien' && c.rdv ? h('span', ico('entretien'), [c.rdv === now ? t('aujourd’hui', 'today') : dit(c.rdv, L()), hh(c.rh)].filter(Boolean).join(', ')) : aRelancer(c, now) ? h('span', ico('attente'), t('à relancer', 'to follow up')) : null;
    return h('article.su-c', { 'data-id': c.id }, h('time', hh(c.h)), h('button.su-o', { type: 'button', onclick: () => detail(c.id) }, h('b', c.poste), h('span', c.boite)), h('div.su-p', c.cv || c.lettre ? h('span', ico('docs'), c.cv && c.lettre ? t('CV et lettre', 'Resume and letter') : c.cv ? t('CV', 'Resume') : t('Lettre', 'Letter')) : null, bref), etat(c));
  }
  function dessiner() {
    const now = auj(), F = [['tout', t('Toutes', 'All'), l.length], ...ORDRE.map(k => [k, PLURIEL[k][L()], l.filter(c => c.etat === k).length])].filter(x => x[2] || x[0] === filtre || x[0] === 'tout');
    const v = l.filter(c => filtre === 'tout' || c.etat === filtre).sort((a, b) => (b.d + b.h).localeCompare(a.d + a.h)), jours = [...new Set(v.map(c => c.d))];
    root.replaceChildren(h('div.su-tete', h('h1', t('Mes candidatures', 'My applications')), h('button.su-b', { type: 'button', onclick: () => ajouter() }, ico('plus'), t('Ajouter une candidature', 'Add an application'))),
      h('div.su-haut', bilan(), jourdhui()),
      h('div.su-filtres', { role: 'group', 'aria-label': t('Filtrer', 'Filter') }, F.map(([k, n, x]) => h('button', { type: 'button', 'aria-pressed': String(filtre === k), 'data-f': k, onclick: () => { filtre = k; dessiner(); root.querySelector(`[data-f="${k}"]`)?.focus() } }, n, h('span', String(x))))),
      ...jours.map(d => { const ici = v.filter(c => c.d === d), n = ecart(d, now), nom = n === 0 ? t('Aujourd’hui', 'Today') : n === 1 ? t('Hier', 'Yesterday') : maj(long(d)); return h('section.su-jour', { id: 'j-' + d }, h('h2', { tabIndex: -1 }, nom, h('span', (n === 0 || n === 1 ? long(d) + ', ' : '') + nb(ici.length))), ici.map(ligne)) }),
      jours.length ? '' : h('p.su-rien', l.length ? t('Rien ici pour l’instant.', 'Nothing here for now.') : t('Votre prochaine candidature sera classée ici, au jour de son envoi.', 'Your next application will be filed here, under the day you send it.')),
      h('div.su-bas', h('p', t('Votre suivi reste sur cet appareil, dans ce navigateur.', 'Your applications stay on this device, in this browser.')), l.length ? h('button.su-l', { type: 'button', onclick: () => C.save(new Blob([csv(l, L())], { type: 'text/csv' }), t('Mes candidatures.csv', 'My applications.csv')).catch(C.fail) }, t('Télécharger le tableau', 'Download the table')) : null, h('button.su-l', { type: 'button', onclick: arreter }, t('Ne plus suivre mes candidatures', 'Stop tracking my applications'))));
  }

  /* ---------- fenêtres ---------- */
  const ouvre = (...a) => { fen?.close(); return fen = fenetre(...a) }, annule = (mot, f) => { const b = h('button.pill', { type: 'button', onclick: () => { document.querySelector('.toast')?.remove(); f() } }, t('Annuler', 'Undo')); toast(mot, false, h('div.next', b)) };
  function arreter() { choisir(false); location.assign(ACCOUNT[L()]) }
  const docs = async () => { const a = await C.lab.all(); return { cv: a.filter(d => d.k === 'resume-builder' && !/entretien|interview/i.test(d.name)), lettre: a.filter(d => d.k === 'cover-letter') } };
  /** Ajouter ou corriger à la main : l'offre, et les documents envoyés. */
  async function ajouter(c) {
    const g = await docs(), f = champs(c), dj = c ? null : deja(), pieces = [['cv', t('CV', 'Resume')], ['lettre', t('Lettre', 'Letter')]].filter(([k]) => g[k].length).map(([k, n]) => { const cur = c?.[k]?.id || '', s = h('select', { id: 'su-' + k }, h('option', { value: '' }, t('Aucun document', 'No document')), g[k].map(d => h('option', { value: d.id }, `${d.name.replace(/\.\w+$/, '')}, ${dit(auj(new Date(d.date)), L())}`)), cur && !g[k].some(d => d.id === cur) ? h('option', { value: cur }, c[k].nom) : null); s.value = cur; return [k, h('div.su-f', h('label', { htmlFor: 'su-' + k }, n), s), s] });
    const ok = async () => { const v = f.lire(); if (!v) return; for (const [k, , s] of pieces) { const d = g[k].find(x => x.id === s.value); v[k] = d ? { id: d.id, nom: d.name.replace(/\.\w+$/, '') } : s.value ? c[k] : null }
      fen.close(); if (c) { await sur(c.id, x => Object.assign(x, v)); detail(c.id) } else { await fait(l => l.push(neuve({ id: crypto.randomUUID(), ...v, etat: dj.oui ? 'attente' : 'envoyer' }))); toast(t('Ajoutée à aujourd’hui.', 'Added to today.')) } };
    ouvre(c ? t('Modifier', 'Edit') : t('Ajouter une candidature', 'Add an application'), h('form', { noValidate: true, onsubmit: e => { e.preventDefault(); ok().catch(C.fail) } }, f, pieces.map(p => p[1]), dj, h('div.su-pile', h('button.su-b', { type: 'submit' }, c ? t('Enregistrer', 'Save') : t('Ajouter', 'Add')))));
  }
  function repondre(c) {
    const dans = !!document.querySelector('dialog.su-t[open]'), pris = async k => { fen.close(); await sur(c.id, x => passe(x, k)); if (k === 'entretien' || dans) detail(c.id); else root.querySelector(`[data-id="${c.id}"] .su-et`)?.focus() };
    ouvre(t('Où en est cette candidature ?', 'Where does this one stand?'), [h('p.su-s', qui(c)), h('div.su-choix', ['envoyer', 'attente', 'entretien', 'accepte', 'refus', 'sans'].map(k => h('button', { type: 'button', 'aria-pressed': String(c.etat === k), onclick: () => pris(k) }, ico(k), ETATS[k][L()])))]);
  }
  async function message(c) {
    const st = c.cv && (await C.lab.get(c.cv.id).catch(() => null))?.state, nom = st?.d?.name || '', z = h('textarea', { rows: 9, 'aria-label': t('Message de relance', 'Follow-up message'), value: t(`Bonjour,\n\nJe vous ai envoyé ma candidature au poste de ${c.poste} le ${dit(c.d, 0)}. Ce poste m’intéresse toujours, et je reste disponible pour un entretien.\n\nBien à vous,\n${nom}`, `Hello,\n\nI sent you my application for the ${c.poste} position on ${dit(c.d, 1)}. I am still interested in this job and available for an interview.\n\nKind regards,\n${nom}`).trimEnd() });
    ouvre(t(`Relancer ${c.boite || c.poste}`, `Follow up with ${c.boite || c.poste}`), [h('div.su-f', z), h('div.su-pile', bouton(t('Copier le message', 'Copy the message'), async e => { const b = e.currentTarget; try { await navigator.clipboard.writeText(z.value) } catch { z.select(); document.execCommand('copy') } b.textContent = t('Copié', 'Copied') }), bouton(t('C’est envoyé', 'It is sent'), async () => { fen.close(); await sur(c.id, x => { x.relance = auj() }) }, '.alt'))]);
  }
  async function detail(id) {
    const c = l.find(x => x.id === id); if (!c) return; const ids = new Set((await C.lab.all()).map(d => d.id)), garde = (k, v) => changer(l => { const x = l.find(y => y.id === id); if (x) x[k] = v }).then(n => { l = n });
    const piece = (k, d, rien) => d && ids.has(d.id) ? h('a', { href: docUrl(k, d), target: '_blank' }, ico('docs'), d.nom) : h('span', ico('docs'), d ? t(`${d.nom} (supprimé)`, `${d.nom} (deleted)`) : rien);
    const suite = [[c.cree + c.ch, [dit(c.cree, L()), hh(c.ch)], c.cv ? t('CV ajouté', 'Resume added') : t('Ajoutée au suivi', 'Added')], c.etat !== 'envoyer' && [c.d + c.h + '~', [dit(c.d, L()), hh(c.h)], t('Candidature envoyée', 'Application sent')], c.relance && [c.relance + '~~', [dit(c.relance, L())], t('Relance envoyée', 'Follow-up sent')], c.rdate && [c.rdate + '~~~', [dit(c.rdate, L())], ETATS[c.etat][L()]]].filter(Boolean).sort((a, b) => a[0].localeCompare(b[0]));
    const rdv = c.etat === 'entretien' && ['rdv', 'rh'].map(k => { const f = champ(k === 'rdv' ? t('Jour', 'Day') : t('Heure', 'Time'), c[k], { type: k === 'rdv' ? 'date' : 'time' }); f.input.onchange = () => garde(k, f.input.value); return f });
    const note = h('textarea', { rows: 3, maxLength: 4000, value: c.note, 'aria-label': t('Notes', 'Notes'), placeholder: t('Nom du recruteur, salaire, questions à poser', 'Recruiter name, salary, questions to ask') }); note.onchange = () => garde('note', note.value);
    const lien = adresse(c.lien);
    ouvre(c.poste, [h('p.su-s', c.boite), h('div.su-lg', etat(c), h('button.su-l', { type: 'button', onclick: () => ajouter(c).catch(C.fail) }, t('Modifier', 'Edit'))),
      rdv && [h('h3', t('Entretien', 'Interview')), h('div.su-2', rdv)],
      h('h3', t('Vos documents', 'Your documents')), h('div.su-2.su-docs', piece('resume-builder', c.cv, t('Pas de CV', 'No resume')), piece('cover-letter', c.lettre, t('Pas de lettre', 'No letter'))),
      h('h3', t('Suivi', 'History')), h('ul.su-h', suite.map(x => h('li', h('span', x[1].filter(Boolean).join(', ')), x[2]))),
      h('h3', t('Notes', 'Notes')), h('div.su-f', note),
      c.ad || lien ? h('details', { open: true }, h('summary', t('L’annonce', 'The ad'), ico('bas')), c.ad ? h('p', c.ad) : null, lien ? h('a.su-l', { href: lien, target: '_blank', rel: 'noopener noreferrer' }, t('Ouvrir le lien de l’annonce', 'Open the ad')) : null) : null,
      h('button.su-l', { type: 'button', onclick: async () => { fen.close(); await fait(l => l.splice(l.findIndex(x => x.id === id), 1)); annule(t('Candidature supprimée.', 'Application deleted.'), () => fait(l => l.push(c))) } }, t('Supprimer du suivi', 'Delete from my list'))], '.su-t', () => { if (choix()) dessiner() });
  }
  tout();
}
