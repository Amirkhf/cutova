/**
 * Page « Mes candidatures » : un menu, une liste, et l'offre entière à côté avec le CV et la lettre envoyés. Tout reste sur l'appareil.
 * Les offres viennent de `offres.js`, seulement si le serveur les a.
 */
import * as C from './core.js';
import { ACCOUNT, tool, url } from './views.js';
import { adresse, aRelancer, auj, bilan, choisir, choix, csv, dit, ecart, ETATS, neuve, passe, vueDe, VUES } from './suivi.js';
import { accepter, bouton, champ, champs, changer, deja, fenetre, ico, L, lire } from './suivi-base.js';
const { h, t, toast } = C, NOMS = { preparer: ['En préparation', 'To send'], envoyees: ['Envoyées', 'Sent'], entretiens: ['Entretiens', 'Interviews'], refus: ['Refus', 'Declined'] };
const SOUS = { preparer: ['Il ne reste qu’à les envoyer', 'Ready for you to send'], envoyees: ['En attente d’une réponse', 'Waiting for an answer'], entretiens: ['Ils veulent vous rencontrer', 'They want to meet you'], refus: ['Vos lettres restent ici', 'Your letters stay here'] };
const hh = x => x ? L() ? x : x.replace(':', '\u00a0h\u00a0') : '', plur = (n, fr, en) => `${n} ${t(fr, en)}${n > 1 ? 's' : ''}`, qui = c => [c.poste, c.boite].filter(Boolean).join(', ');
const docUrl = (k, d) => `${url(tool(k), L())}?open=${encodeURIComponent(d.id)}`, cvPour = c => `${url(tool('resume-builder'), L())}?offre=${encodeURIComponent(c.id)}`;
/** Les initiales de l'entreprise : aucun logo n'est cherché ailleurs. */
export const sigle = nom => h('i.su-sg', { 'aria-hidden': 'true' }, (nom || '?').split(/[\s-]+/).filter(x => /^[\p{L}\d]/u.test(x)).slice(0, 2).map(x => x[0].toUpperCase()).join('') || '?');
export const element = (x, note, on, f) => h('button.su-it', { type: 'button', 'data-id': x.id, 'aria-pressed': String(on), onclick: f }, sigle(x.boite), h('span', h('b', x.poste), h('span', [x.boite, x.ville].filter(Boolean).join(', ')), h('small', note)));
export const texte = v => h('div.su-tx', String(v).split(/\n{2,}/).map(p => h('p', p)));

export async function candidatures(root) {
  let l = await lire(), vue = location.hash.slice(1), sel = null, lu = false, per = 'semaine', fen = null, moi = {}, O = null;
  if (choix() || choix() === null && l.length) await accepter(); // pastille à jour, et tableau commencé avant ce parcours
  const tout = () => { if (choix()) dessiner(); else porte() };
  const sur = async (id, f) => { l = await changer(l => { const c = l.find(x => x.id === id); if (c) f(c) }); dessiner() };
  /** Montre une candidature dans sa rubrique. */
  const vers = c => { vue = vueDe(c); sel = c.id; lu = true; dessiner(); root.querySelector('.su-de h2')?.focus({ preventScroll: true }) };
  // le CV vient peut-être d'être téléchargé dans un autre onglet
  const revoir = async () => { if (document.visibilityState !== 'visible' || document.querySelector('dialog[open]')) return; const n = await lire(); if (JSON.stringify(n) === JSON.stringify(l)) return; l = n; tout() };
  document.addEventListener('visibilitychange', revoir); addEventListener('focus', revoir);
  addEventListener('hashchange', () => { vue = location.hash.slice(1); sel = null; lu = false; tout() });
  /** Le dernier CV de la personne : son prénom, ses coordonnées, ses compétences. */
  async function identite() { const d = (await C.lab.all()).find(x => x.k === 'resume-builder' && x.state?.d?.name)?.state.d; if (d) moi = { nom: d.name, prenom: d.name.trim().split(/\s+/)[0], mail: d.email, tel: d.phone, titre: d.title, ville: d.city, photo: d.round || d.photo, cv: [d.skills, d.certs, d.langs].filter(Boolean).join(',').split(/[,;\n]+/).map(x => x.trim()).filter(Boolean) } }
  const virgule = () => moi.prenom ? ' ' + moi.prenom : '', adresseA = mot => moi.prenom ? `${moi.prenom}, ${mot}` : mot[0].toUpperCase() + mot.slice(1);

  /** Arrivée directe, sans avoir accepté : la page dit seulement par où passer. */
  function porte() {
    const a = choix() === false;
    root.replaceChildren(h('div.w.su-porte', h('h1', t('Mes candidatures', 'My applications')), h('div.su-vide', h('p', a ? t('Vous ne suivez pas vos candidatures.', 'You are not tracking your applications.') : t('Le suivi commence avec votre CV. Quand vous le téléchargez, on vous propose de suivre vos candidatures.', 'Tracking starts with your resume. When you download it, you can choose to track your applications.')),
      a ? bouton(t('Suivre mes candidatures', 'Track my applications'), async () => { await accepter(); tout() }) : h('a.su-b', { href: url(tool('resume-builder'), L()) }, t('Créer mon CV', 'Create my resume')))));
  }

  /* ---------- le cadre ---------- */
  const dans = k => l.filter(c => VUES[k].includes(c.etat));
  function menu() {
    const lien = (k, nom, n) => h('button', { type: 'button', 'data-v': k, 'aria-current': vue === k ? 'page' : null, onclick: () => { vue = k; sel = null; lu = false; history.replaceState(null, '', '#' + k); dessiner(); root.querySelector(`[data-v="${k}"]`)?.focus() } }, h('span', nom), n === undefined ? null : h('span', String(n)));
    return h('nav.su-me', { 'aria-label': t('Mes candidatures', 'My applications') }, moi.prenom ? h('div.su-moi', moi.photo ? h('img', { src: moi.photo, alt: '' }) : sigle(moi.nom), h('div', h('b', moi.prenom), h('span', moi.titre || ''))) : null,
      O ? [lien('offres', t('Offres pour vous', 'Jobs for you'), O.nb()), h('hr')] : null, Object.keys(VUES).map(k => lien(k, NOMS[k][L()], dans(k).length)), h('hr'), lien('resultats', t('Résultats', 'Results')),
      h('button.su-b', { type: 'button', onclick: () => ajouter().catch(C.fail) }, ico('plus'), t('Ajouter une candidature', 'Add an application')));
  }
  function dessiner() {
    if (!VUES[vue] && vue !== 'resultats' && !(vue === 'offres' && O)) vue = O && !l.length ? 'offres' : dans('preparer').length || !l.length ? 'preparer' : 'envoyees';
    const cote = root.querySelector('.su-li')?.scrollTop, corps = vue === 'resultats' ? resultats() : vue === 'offres' ? O.vue() : liste();
    root.replaceChildren(h('h1.su-h1', t('Mes candidatures', 'My applications')), menu(), corps); if (cote) root.querySelector('.su-li')?.scrollTo(0, cote);
    root.querySelector('.su-me [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }
  /** Une liste et, à côté, ce qui est choisi. Au téléphone, l'un puis l'autre. */
  const deux = (tete, items, detail) => h('div.su-2c' + (lu && detail ? '.lu' : ''), h('section.su-li', { 'aria-label': t('Liste', 'List') }, tete, items), h('section.su-de', { 'aria-label': t('Détail', 'Details') }, detail && [h('button.su-l.su-re', { type: 'button', onclick: () => { lu = false; dessiner(); root.querySelector('.su-it[aria-pressed=true]')?.focus() } }, t('Retour à la liste', 'Back to the list')), detail]));
  const prend = id => { sel = id; lu = true; dessiner(); root.querySelector('.su-de').scrollTop = 0; root.querySelector(matchMedia('(max-width:980px)').matches ? '.su-de h2' : `.su-it[data-id="${CSS.escape(id)}"]`)?.focus({ preventScroll: true }); if (matchMedia('(max-width:980px)').matches) scrollTo(0, 0) };

  /* ---------- candidatures ---------- */
  function note(c) {
    const now = auj(); return c.etat === 'envoyer' ? c.cv && c.lettre ? t('CV et lettre prêts', 'Resume and letter ready') : c.cv ? t('CV prêt', 'Resume ready') : t('CV à faire', 'Resume to make')
      : c.etat === 'entretien' ? c.rdv ? [dit(c.rdv, L(), { weekday: 'long', day: 'numeric', month: 'long' }), hh(c.rh)].filter(Boolean).join(', ') : t('Date à noter', 'Date to add')
      : aRelancer(c, now) ? t(`Sans réponse depuis ${ecart(c.d, now)} jours`, `No answer for ${ecart(c.d, now)} days`) : c.etat === 'attente' ? t('Envoyée le ', 'Sent on ') + [dit(c.d, L()), hh(c.h)].filter(Boolean).join(', ') : ETATS[c.etat][L()] + (c.rdate ? t(' le ', ' on ') + dit(c.rdate, L()) : '');
  }
  function liste() {
    const now = auj(), v = dans(vue).sort((a, b) => aRelancer(b, now) - aRelancer(a, now) || (b.d + b.h).localeCompare(a.d + a.h)), c = v.find(x => x.id === sel) || v[0];
    return deux(h('div.su-lt', h('h2', NOMS[vue][L()]), h('p', SOUS[vue][L()])), v.length ? [v.map(x => element(x, note(x), x === c, () => prend(x.id))), pied()] : [h('p.su-rien', t('Rien ici pour le moment.', 'Nothing here for now.')), pied()], c && detail(c));
  }
  const pied = () => h('div.su-bas', h('p', t('Votre suivi reste sur cet appareil.', 'Your applications stay on this device.')), l.length ? h('button.su-l', { type: 'button', onclick: () => C.save(new Blob([csv(l, L())], { type: 'text/csv' }), t('Mes candidatures.csv', 'My applications.csv')).catch(C.fail) }, t('Télécharger le tableau', 'Download the table')) : null, h('button.su-l', { type: 'button', onclick: arreter }, t('Ne plus suivre mes candidatures', 'Stop tracking my applications')));
  /** La phrase qui parle à la personne. Elle ne dit que ce que l'on sait. */
  const phrase = c => c.etat === 'envoyer' ? c.cv ? adresseA(t(`votre candidature pour ${c.boite || c.poste} est prête. Relisez-la, puis envoyez‑la.`, `your application for ${c.boite || c.poste} is ready. Read it once more, then send it.`)) : adresseA(t('il reste à faire le CV pour cette offre.', 'you still need a resume for this job.'))
    : c.etat === 'entretien' ? t(`Bravo${virgule()}. Relisez l’annonce et votre lettre la veille : on partira de là.`, `Well done${virgule()}. Read the ad and your letter again the day before.`)
    : c.etat === 'accepte' ? t(`Félicitations${virgule()} !`, `Congratulations${virgule()}!`) : c.etat === 'refus' ? t('Ce n’était pas celle-ci. Votre lettre reste ici, elle peut resservir.', 'Not this one. Your letter stays here, it can be used again.')
    : aRelancer(c) ? adresseA(t('une courte relance peut faire remonter votre candidature.', 'a short follow-up can bring your application back up.')) : c.etat === 'attente' ? t('C’est parti. On vous dira quand relancer.', 'It is on its way. We will tell you when to follow up.') : t('Pas de réponse, cela arrive souvent. La suivante peut être la bonne.', 'No answer, it happens a lot. The next one may be it.');
  function actions(c) {
    const rep = (cls = '') => bouton(t('J’ai une réponse', 'I have an answer'), () => repondre(c), cls);
    if (c.etat === 'envoyer') return [c.cv ? bouton(t('Aller postuler', 'Go and apply'), () => postuler(c).catch(C.fail)) : h('a.su-b', { href: cvPour(c) }, t('Créer le CV et la lettre', 'Make the resume and letter')), bouton(t('C’est déjà envoyé', 'Already sent'), () => envoye(c), '.alt')];
    if (aRelancer(c)) return [bouton(t('Voir le message de relance', 'See the follow-up message'), () => message(c)), rep('.alt'), bouton(t('C’est fait', 'Done'), () => sur(c.id, c => { c.relance = auj() }).then(() => toast(t('Noté. On vous le redit dans 10 jours.', 'Noted. We will remind you in 10 days.'))), '.alt')];
    return [rep(['refus', 'accepte', 'sans'].includes(c.etat) ? '.alt' : '')];
  }
  const envoye = c => { const x = { ...c }; return sur(c.id, c => passe(c, 'attente')).then(() => { vers(l.find(y => y.id === x.id)); toast(t(`Bien joué${virgule()}. C’est rangé dans Envoyées.`, `Well done${virgule()}. Filed under Sent.`)) }) };
  function detail(c) {
    const garde = (k, v) => changer(l => { const x = l.find(y => y.id === c.id); if (x) x[k] = v }).then(n => { l = n; c[k] = v }), lien = adresse(c.lien);
    const rdv = c.etat === 'entretien' && h('div.su-2', ['rdv', 'rh'].map(k => { const f = champ(k === 'rdv' ? t('Jour', 'Day') : t('Heure', 'Time'), c[k], { type: k === 'rdv' ? 'date' : 'time' }); f.input.onchange = () => garde(k, f.input.value).then(() => { const m = root.querySelector(`.su-it[data-id="${CSS.escape(c.id)}"] small`); if (m) m.textContent = note(c) }); return f }));
    const no = h('textarea', { rows: 3, maxLength: 4000, value: c.note, 'aria-label': t('Notes', 'Notes'), placeholder: t('Nom du recruteur, salaire, questions à poser', 'Recruiter name, salary, questions to ask') }); no.onchange = () => garde('note', no.value);
    return [h('div.su-dt', sigle(c.boite), h('div', h('h2', { tabIndex: -1 }, c.poste), h('p', [c.boite, c.ville].filter(Boolean).join(', '), lien ? [' · ', h('a', { href: lien, target: '_blank', rel: 'noopener noreferrer' }, t('Voir l’annonce', 'See the ad'))] : null))),
      h('div.su-ac', actions(c), h('span', note(c))), h('p.su-ph', phrase(c)), rdv,
      c.ad ? [h('h3', t('L’annonce', 'The ad')), h('details.su-ad', { open: c.ad.length < 500 }, h('summary', c.ad.length < 500 ? t('Texte de l’annonce', 'Text of the ad') : c.ad.slice(0, 180).trim() + '…'), texte(c.ad))] : null,
      h('div.su-pp', page('resume-builder', c.cv, t('Votre CV', 'Your resume'), t('Pas encore de CV pour cette offre.', 'No resume for this job yet.')), page('cover-letter', c.lettre, t('Votre lettre', 'Your letter'), t('Pas encore de lettre.', 'No letter yet.'))),
      h('h3', t('Notes', 'Notes')), h('div.su-f', no),
      h('div.su-fin', h('button.su-l', { type: 'button', onclick: () => ajouter(c).catch(C.fail) }, t('Modifier', 'Edit')), h('button.su-l', { type: 'button', onclick: async () => { l = await changer(l => l.splice(l.findIndex(x => x.id === c.id), 1)); lu = false; dessiner(); annule(t('Candidature supprimée.', 'Application deleted.'), async () => { l = await changer(l => l.push(c)); vers(c) }) } }, t('Supprimer du suivi', 'Delete from my list')))];
  }
  /* la vraie première page du document, dessinée une seule fois */
  const vues = new Map();
  const dessin = id => vues.get(id) || vues.set(id, (async () => {
    const d = await C.lab.get(id); if (!d) return null; if (d.type !== 'application/pdf') return d.thumb ? { img: d.thumb, d } : { d };
    const p = await C.openPdf(await d.blob.arrayBuffer()), c = await C.pageCanvas(await p.getPage(1), 1500); p.destroy(); const b = await C.toBlob(c, 'image/webp', .9); return { img: URL.createObjectURL(b), d };
  })().catch(() => null)).get(id);
  function page(outil, d, titre, rien) {
    const cadre = h('div.su-pa', h('p', d ? t('Ouverture…', 'Opening…') : rien)), bloc = h('div', h('h3', titre), cadre);
    if (d) dessin(d.id).then(x => {
      if (!x) return cadre.replaceChildren(h('p', t(`${d.nom} a été supprimé de cet appareil.`, `${d.nom} was deleted from this device.`)));
      cadre.replaceChildren(x.img ? h('button', { type: 'button', 'aria-label': t(`Agrandir : ${titre}`, `Enlarge: ${titre}`), onclick: () => ouvre(d.nom, h('img.su-gr', { src: x.img, alt: titre }), '.su-la') }, h('img', { src: x.img, alt: '' })) : h('p', d.nom));
      bloc.append(h('a.su-l', { href: docUrl(outil, d), target: '_blank' }, t('Ouvrir et modifier', 'Open and edit')));
    });
    return bloc;
  }

  /* ---------- postuler sur le site de l'entreprise ---------- */
  async function postuler(c) {
    const pieces = (await Promise.all([c.cv, c.lettre].filter(Boolean).map(d => C.lab.get(d.id).catch(() => null)))).filter(d => d?.blob), d = pieces.find(x => x.state?.d?.email || x.state?.d?.phone)?.state.d || {}, lien = adresse(c.lien), nom = d.name || moi.nom;
    const mess = t(`Bonjour,\n\nVotre offre de ${c.poste} m’intéresse. Vous trouverez mon CV${c.lettre ? ' et ma lettre' : ''} en pièce jointe.\n\nBien à vous,\n${nom || ''}`, `Hello,\n\nI am interested in your ${c.poste} position. Please find my resume${c.lettre ? ' and letter' : ''} attached.\n\nKind regards,\n${nom || ''}`).trimEnd();
    /* jamais les coordonnées du CV d'exemple */ const copie = (k, v) => v && !/@ex[ae]mple\.|^06( ?00){4}$/.test(v.trim()) && h('button', { type: 'button', onclick: async e => { const b = e.currentTarget; try { await navigator.clipboard.writeText(v) } catch { const z = h('textarea', { value: v }); b.after(z); z.select(); document.execCommand('copy'); z.remove() } b.lastChild.textContent = t('Copié', 'Copied') } }, h('span', h('small', k), v), h('b', t('Copier', 'Copy')));
    const corps = h('div.su-po'), dl = bouton(c.lettre ? t('Télécharger le CV et la lettre', 'Download the resume and letter') : t('Télécharger le CV', 'Download the resume'), async () => { for (const x of pieces) { await C.save(x.blob, x.name); await new Promise(ok => setTimeout(ok, 400)) } dl.textContent = t('Téléchargé', 'Downloaded') }, '.alt');
    const avant = () => { titre(adresseA(t('tout est prêt', 'everything is ready'))); corps.replaceChildren(...[h('p.su-s', lien ? t('Le site de l’entreprise demande souvent ces informations. Un clic suffit pour les copier.', 'The company’s site often asks for these. One click copies each of them.') : t('Voici de quoi remplir le formulaire ou écrire l’e-mail.', 'Here is what you need for the form or the email.')), pieces.length ? dl : null, h('div.su-co', copie(t('Nom', 'Name'), nom), copie(t('E-mail', 'Email'), d.email || moi.mail), copie(t('Téléphone', 'Phone'), d.phone || moi.tel), copie(t('Message', 'Message'), mess)),
      h('div.su-pile', lien ? h('a.su-b', { href: lien, target: '_blank', rel: 'noopener noreferrer', onclick: () => setTimeout(apres, 300) }, t('Ouvrir l’annonce', 'Open the ad')) : null, bouton(t('C’est envoyé', 'It is sent'), oui, lien ? '.alt' : ''))].filter(Boolean)) };
    const oui = () => { fen.close(); envoye(c) }, titre = m => { fen.querySelector('h2').textContent = m; fen.setAttribute('aria-label', m) };
    const apres = () => { titre(moi.prenom ? t(`Alors ${moi.prenom}, c’est envoyé ?`, `So ${moi.prenom}, is it sent?`) : t('Alors, c’est envoyé ?', 'So, is it sent?')); corps.replaceChildren(h('p.su-s', qui(c)), h('div.su-pile', bouton(t('Oui, c’est envoyé', 'Yes, it is sent'), oui), bouton(t('Pas encore', 'Not yet'), avant, '.alt'))) };
    ouvre('…', corps); avant();
  }

  /* ---------- résultats ---------- */
  function resultats() {
    const P = { jour: [t('Jour', 'Day'), t('aujourd’hui', 'today'), t('qu’hier', 'than yesterday')], semaine: [t('Semaine', 'Week'), t('cette semaine', 'this week'), t('que la semaine dernière', 'than last week')], mois: [t('Mois', 'Month'), t('ce mois-ci', 'this month'), t('que le mois dernier', 'than last month')], annee: [t('Année', 'Year'), t('cette année', 'this year'), t('que l’année dernière', 'than last year')] };
    const b = bilan(l, per), plus = b.envoyees - b.avant, max = Math.max(1, ...b.barres.map(x => x[1])), v = virgule();
    const bravo = b.envoyees ? { jour: t(`Bien joué${v}`, `Well done${v}`), semaine: t(`Belle semaine${v}`, `Great week${v}`), mois: t(`Beau mois${v}`, `Great month${v}`), annee: adresseA(t('regardez le chemin parcouru', 'look how far you have come')) }[per] : adresseA(t('une candidature et c’est lancé', 'one application and you are off'));
    const suite = b.envoyees ? `${plur(b.envoyees, 'candidature', 'application')} ${P[per][1]}${b.entretiens ? t(', déjà ', ', and ') + plur(b.entretiens, 'entretien', 'interview') : ''}. ${plus > 0 && b.avant ? t(`C’est ${plus} de plus ${P[per][2]}.`, `That is ${plus} more ${P[per][2]}.`) : t('Chaque envoi compte.', 'Every one counts.')}` : t('Chaque envoi compte, même un seul.', 'Every one counts, even a single one.');
    const repere = k => per === 'jour' ? t(`${k} h`, `${k}:00`) : per === 'semaine' ? dit(k, L(), { weekday: 'short' }) : per === 'mois' ? k.replace('-', t(' au ', ' to ')) : dit(`2026-${String(k + 1).padStart(2, '0')}-01`, L(), { month: 'narrow' }), long = k => per === 'annee' ? dit(`2026-${String(k + 1).padStart(2, '0')}-01`, L(), { month: 'long' }) : repere(k);
    const MOTS = { envoyee: t('candidature envoyée', 'application sent'), relance: t('relance envoyée', 'follow-up sent'), entretien: t('entretien obtenu', 'interview obtained'), refus: t('réponse négative', 'declined'), accepte: t('candidature acceptée', 'application accepted') };
    return h('section.su-rs', h('div.su-rt', h('h2', bravo), h('div.su-pe', { role: 'group', 'aria-label': t('Période', 'Period') }, Object.keys(P).map(k => h('button', { type: 'button', 'data-p': k, 'aria-pressed': String(per === k), onclick: () => { per = k; dessiner(); root.querySelector(`[data-p="${k}"]`)?.focus() } }, P[k][0])))), h('p.su-ph', suite),
      h('div.su-rg', h('ul.su-ba', b.barres.map(([k, n]) => h('li', { 'aria-label': `${long(k)} : ${n}` }, h('b', n ? String(n) : ''), h('i', { style: { '--v': String(Math.round(130 * n / max)) } }), h('span', repere(k))))),
        h('dl', [[t('Envoyées', 'Sent'), b.envoyees], [t('Entretiens', 'Interviews'), b.entretiens], [t('Refus', 'Declined'), b.refus], [t('En attente', 'Waiting'), b.attente]].map(([a, x]) => h('div', h('dt', a), h('dd', String(x)))))),
      b.journal.length ? [h('h3', t('Ce qui s’est passé', 'What happened')), h('ul.su-jo', b.journal.slice(0, 30).map(e => h('li', h('span', dit(e.d, L(), { weekday: 'short', day: 'numeric', month: 'short' })), h('button', { type: 'button', onclick: () => { const c = l.find(x => x.id === e.id); if (c) vers(c) } }, h('b', e.qui), ', ' + MOTS[e.quoi]))))] : null, pied());
  }

  /* ---------- fenêtres ---------- */
  const ouvre = (...a) => { fen?.close(); return fen = fenetre(...a) }, annule = (mot, f) => { const b = h('button.pill', { type: 'button', onclick: () => { document.querySelector('.toast')?.remove(); f() } }, t('Annuler', 'Undo')); toast(mot, false, h('div.next', b)) };
  function arreter() { choisir(false); location.assign(ACCOUNT[L()]) }
  const docs = async () => { const a = await C.lab.all(); return { cv: a.filter(d => d.k === 'resume-builder' && !/entretien|interview/i.test(d.name)), lettre: a.filter(d => d.k === 'cover-letter') } };
  /** Ajouter ou corriger à la main : l'offre, et les documents envoyés. */
  async function ajouter(c) {
    const g = await docs(), f = champs(c), ann = champ(t('Texte de l’annonce', 'Text of the ad'), c?.ad, { rows: 5, max: 12000, libre: 1, ex: t('Collez-le ici : votre CV et votre lettre seront faits pour cette offre.', 'Paste it here: your resume and letter will be made for this job.') }), dj = c ? null : deja(), pieces = [['cv', t('CV', 'Resume')], ['lettre', t('Lettre', 'Letter')]].filter(([k]) => g[k].length).map(([k, n]) => { const cur = c?.[k]?.id || '', s = h('select', { id: 'su-' + k }, h('option', { value: '' }, t('Aucun document', 'No document')), g[k].map(d => h('option', { value: d.id }, `${d.name.replace(/\.\w+$/, '')}, ${dit(auj(new Date(d.date)), L())}`)), cur && !g[k].some(d => d.id === cur) ? h('option', { value: cur }, c[k].nom) : null); s.value = cur; return [k, h('div.su-f', h('label', { htmlFor: 'su-' + k }, n), s), s] });
    const ok = async () => { const v = f.lire(); if (!v) return; v.ad = ann.input.value.trim(); for (const [k, , s] of pieces) { const d = g[k].find(x => x.id === s.value); v[k] = d ? { id: d.id, nom: d.name.replace(/\.\w+$/, '') } : s.value ? c[k] : null }
      fen.close(); if (c) { await sur(c.id, x => Object.assign(x, v)) } else { const n = neuve({ id: crypto.randomUUID(), ...v, etat: dj.oui ? 'attente' : 'envoyer' }); await changer(l => l.push(n)).then(n => { l = n }); vers(n) } };
    ouvre(c ? t('Modifier', 'Edit') : t('Ajouter une candidature', 'Add an application'), h('form', { noValidate: true, onsubmit: e => { e.preventDefault(); ok().catch(C.fail) } }, f, ann, pieces.map(p => p[1]), dj, h('div.su-pile', h('button.su-b', { type: 'submit' }, c ? t('Enregistrer', 'Save') : t('Ajouter', 'Add')))));
  }
  function repondre(c) {
    const pris = async k => { fen.close(); await changer(l => { const x = l.find(x => x.id === c.id); if (x) passe(x, k) }).then(n => { l = n }); vers(l.find(x => x.id === c.id) || c); if (k === 'entretien') toast(t(`Bravo${virgule()} !`, `Well done${virgule()}!`)) };
    ouvre(t('Où en est cette candidature ?', 'Where does this one stand?'), [h('p.su-s', qui(c)), h('div.su-choix', ['envoyer', 'attente', 'entretien', 'accepte', 'refus', 'sans'].map(k => h('button', { type: 'button', 'aria-pressed': String(c.etat === k), onclick: () => pris(k) }, ico(k), ETATS[k][L()])))]);
  }
  async function message(c) {
    const st = c.cv && (await C.lab.get(c.cv.id).catch(() => null))?.state, nom = st?.d?.name || '', z = h('textarea', { rows: 9, 'aria-label': t('Message de relance', 'Follow-up message'), value: t(`Bonjour,\n\nJe vous ai envoyé ma candidature au poste de ${c.poste} le ${dit(c.d, 0)}. Ce poste m’intéresse toujours, et je reste disponible pour un entretien.\n\nBien à vous,\n${nom}`, `Hello,\n\nI sent you my application for the ${c.poste} position on ${dit(c.d, 1)}. I am still interested in this job and available for an interview.\n\nKind regards,\n${nom}`).trimEnd() });
    ouvre(t(`Relancer ${c.boite || c.poste}`, `Follow up with ${c.boite || c.poste}`), [h('div.su-f', z), h('div.su-pile', bouton(t('Copier le message', 'Copy the message'), async e => { const b = e.currentTarget; try { await navigator.clipboard.writeText(z.value) } catch { z.select(); document.execCommand('copy') } b.textContent = t('Copié', 'Copied') }), bouton(t('C’est envoyé', 'It is sent'), async () => { fen.close(); await sur(c.id, x => { x.relance = auj() }) }, '.alt'))]);
  }

  /* ---------- offres ---------- */
  /** Postuler à une offre : elle va dans « En préparation », et l'éditeur de CV s'ouvre avec l'annonce déjà collée. */
  const prendre = async o => { const c = neuve({ id: crypto.randomUUID(), poste: o.poste, boite: o.boite, ville: o.ville, lien: adresse(o.lien), ad: o.ad.trim(), oid: o.id }); l = await changer(l => l.push(c)); location.assign(cvPour(c)) };
  const offres = async () => { const m = await import('./offres.js'); O = await m.offres({ moi, deux, prendre, annule, prises: () => l.map(c => c.oid).filter(Boolean), adresseA, prend, sel: () => sel, lache: () => { sel = null; lu = false }, dessiner: () => { if (choix()) dessiner() } }) };
  await identite(); tout(); if (choix()) offres().then(() => { if (O && !document.querySelector('dialog[open]')) { if (location.hash === '#offres') vue = 'offres'; tout() } }).catch(e => console.warn('offres', e));
}
