/** Pack « cv » : la candidature complète à partir du CV et d'une offre. Se pose dans le panneau « Outils » de l'éditeur de CV (E : cv/editeur.js). */
import * as C from '../core.js';
import { h, t } from '../core.js';
import { ui } from '../cv/formes.js';
import { redact } from '../../core/redact.ts';
import { access, askAi, packCard } from './pack.js';
import { attente, copier, neufId, ouvrirLettre, ranger, texte } from './lettres.js';

const STYLE = { 0: 'line', 2: 'rivage', 3: 'band', 4: 'orsay', 5: 'menthe', 7: 'brique', 8: 'encre', 9: 'corail', 10: 'notaire', 12: 'band', 13: 'marine' };
export default function packCv(E) {
  const el = h('div.pks'); let id, debut = null, r = null, attend = 0, n = 0;
  const cle = () => 'pk-cv:' + E.S.id, bloc = (titre, ...k) => h('section.pkb', h('h3', titre), ...k);
  /** Nom, coordonnées et adresses écrits dans les textes du CV : retirés ici, avant l'envoi. */
  const envoi = () => { const noms = [E.S.d.name, ...E.S.d.name.split(/\s+/)], net = v => typeof v === 'string' ? redact(v, noms, !!C.lang()) : Array.isArray(v) ? v.map(net) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, net(x)])), e = E.envoi(); return { ad: e.ad, cv: net(e.cv) } };
  async function lancer(libre) {
    const spontane = libre === true && E.ad.trim().length < 60; if (!spontane && E.ad.trim().length < 60) { E.toast(t('Collez d’abord tout le texte de l’offre.', 'Paste the whole job ad first.')); return document.querySelector('#ad')?.focus() }
    if (!libre && await E.inviter()) return;
    if (!E.S.own) return E.toast(t('Remplissez d’abord votre CV : celui-ci est un exemple.', 'Fill in your resume first: this one is an example.'));
    const moi = ++n, k = cle(), ouvert = await access('cv') === 'open'; attend = 1; if (ouvert && libre !== true) E.adapter(); dessiner();
    try {
      const a = await askAi('cv', { ...envoi(), ...(spontane ? { ad: t(`Candidature spontanée. Poste recherché : ${E.S.d.title}. Il n’y a pas d’annonce : la lettre s’adresse à une entreprise que la personne choisira.`, `Open application. Job wanted: ${E.S.d.title}. There is no ad: the letter is for a company the person will choose.`) } : {}), debut: debut?.debut }); if (moi !== n) return;
      if (a?.full) { r = a.result; r.unsure = [...new Set([...r.unsure, ...E.manque([...r.lettre, r.relance].join('\n'))])]; for (const q of r.questions) q.pistes = q.pistes.filter(p => !E.manque(p).length); C.kv.put(k, r); if (!ouvert && libre !== true) E.adapter() } else if (a) debut = a.result;
      await E.compte();
    } finally { if (moi === n) { attend = 0; dessiner() } }
  }
  const go = () => lancer().catch(C.fail);
  /** La lettre reprend la couleur, les polices et l'allure du CV. */
  async function lettre() {
    if (!r.id || !await C.kv.get('lettre:' + r.id)) {
      const d = E.S.d, s = E.style(); r.id = neufId();
      await ranger([{ own: true, id: r.id, nom: `${t('Lettre', 'Letter')} ${r.entreprise || d.name}`.trim(), tpl: STYLE[s.tpl] || 'line', col: s.col, font: s.f, hf: s.hf, off: '', zoom: 1, one: true, sig: null, name: d.name, title: d.title, email: d.email, phone: d.phone, city: d.city, to: `${r.entreprise || t('[Nom de l’entreprise]', '[Company name]')}\n${t('Service recrutement\n[Adresse de l’entreprise]', 'Recruitment\n[Company address]')}`, date: '', subj: r.objet, body: [t('Madame, Monsieur,', 'Dear Sir or Madam,'), ...r.lettre, t('Je vous prie d’agréer, Madame, Monsieur, l’expression de mes salutations distinguées.', 'Yours faithfully,')].join('\n\n'), sign: '' }]);
      C.kv.put(cle(), r);
    }
    E.garder(); await ouvrirLettre(r.id);
  }
  const relance = () => `${t('Bonjour,', 'Hello,')}\n\n${r.relance}\n\n${t('Bonne journée,', 'Kind regards,')}\n${E.S.d.name}`;
  /** Fiche d'entretien à imprimer, avec de la place pour écrire. */
  async function fiche() {
    const s = E.style(), b = await E.pdf({ pageSize: 'A4', pageMargins: [50, 48, 50, 46], info: { title: t('Préparer l’entretien', 'Interview prep') }, defaultStyle: { font: s.f, fontSize: 11, lineHeight: 1.25, color: '#222222' }, content: [
      { text: t('Préparer l’entretien', 'Interview prep'), font: s.hf, bold: true, fontSize: 24, margin: [0, 0, 0, 2] }, { text: r.objet, color: '#5a5a5a', margin: [0, 0, 0, 18] },
      ...r.questions.map((q, i) => ({ unbreakable: true, margin: [0, 0, 0, 9], stack: [{ text: `${i + 1}. ${q.question}`, bold: true, fontSize: 12, margin: [0, 0, 0, 4] }, q.pistes.length ? { ul: q.pistes } : { text: vide(), italics: true, color: '#5a5a5a' }, { canvas: [0, 1].map(k => ({ type: 'line', x1: 0, x2: 495, y1: 15 + k * 17, y2: 15 + k * 17, lineWidth: .5, lineColor: '#c3c7b4' })) }] }))] });
    await C.save(new Blob([b], { type: 'application/pdf' }), t('Préparer l’entretien.pdf', 'Interview prep.pdf'), { tool: 'resume-builder', quiet: true });
  }
  const vide = () => t('Votre CV n’en parle pas. Cherchez un exemple vécu.', 'Your resume says nothing about it. Think of a real example.');
  const bouton = (cls, icone, nom, f) => h('button.' + cls + '.full', { type: 'button', onclick: async e => { const b = e.currentTarget; b.disabled = true; try { await f() } catch (x) { C.fail(x) } b.disabled = false } }, h('span', { html: ui(icone) }), nom);
  const autre = () => h('button.alt.full', { type: 'button', onclick: () => { n++; r = debut = null; attend = 0; C.kv.del(cle()); E.autre(); dessiner() } }, t('Essayer une autre offre', 'Try another ad'));
  function dessiner() {
    const envoye = () => h('p.note', t('L’offre et le texte de votre CV sont envoyés à l’IA de DeepSeek, en Chine. Votre nom, vos coordonnées et votre photo ne partent pas.', 'The ad and the text of your resume are sent to DeepSeek’s AI, in China. Your name, contact details and photo are not.'));
    if (attend) return el.replaceChildren(attente(t('Écriture de votre candidature', 'Writing your application')));
    if (r) return el.replaceChildren(
      bloc(t('Votre lettre', 'Your letter'), h('b', r.objet), h('details', h('summary', t('Lire la lettre', 'Read the letter'), h('span', { html: ui('chevron-down') })), h('div', texte(r.lettre.join('\n\n')))), r.unsure.length ? h('p.note', `${t('À vérifier, absent de votre CV :', 'Check, not in your resume:')} ${r.unsure.join(', ')}`) : null, bouton('cta', 'file-text', t('Modifier et télécharger', 'Edit and download'), lettre), h('p.note', t('Elle s’ouvre dans l’éditeur de lettre, aux couleurs de votre CV.', 'It opens in the letter editor, in the style of your resume.'))),
      bloc(t('Votre message de relance', 'Your follow-up message'), texte(relance()), h('p.note', t('À envoyer si vous n’avez pas de réponse après une semaine.', 'Send it if you have no answer after a week.')), copier(E.toast, relance)),
      bloc(t('Votre entretien', 'Your interview'), h('p.note', t(`${r.questions.length} questions probables, avec des faits de votre CV à raconter.`, `${r.questions.length} likely questions, with facts from your resume to talk about.`)), h('div', ...r.questions.map(q => h('details', { name: 'pkq' }, h('summary', q.question, h('span', { html: ui('chevron-down') })), h('div', q.pistes.length ? h('ul', ...q.pistes.map(p => h('li', p))) : h('p.note', vide()))))), bouton('alt', 'download', t('Télécharger la fiche en PDF', 'Download the sheet as PDF'), fiche)),
      h('p.note', t('L’IA peut se tromper. Relisez tout avant d’envoyer.', 'AI can be wrong. Read everything before you send it.')), autre());
    if (debut) return el.replaceChildren(packCard({ pack: 'cv', title: t('Votre candidature est commencée', 'Your application has begun'), text: t('Votre note est là, et voici le début de votre lettre. Cutova écrit tout le reste.', 'Your score is here, and this is how your letter begins. Cutova writes all the rest.'), have: 1, total: 5,
      body: [h('div.pk-ad', h('b', debut.objet), h('div.pk-fade', debut.debut + '\n\n')), h('ul.pk-li', ...[t('CV adapté à l’offre', 'Resume tailored to the ad'), t('Lettre entière, assortie à votre CV', 'Full letter, matching your resume'), t('Message de relance', 'Follow-up message'), t('Questions d’entretien et pistes de réponse', 'Interview questions and answer ideas')].map(x => h('li', { html: ui('plus') }, x)))],
      go: t('Avoir ma candidature complète', 'Get my full application'), pic: E.image, reason: t('Le Pass ouvre votre candidature complète.', 'The Pass opens your full application.'), onOpen: () => lancer('ok') }), autre());
    el.replaceChildren(h('button.cta.full', { type: 'button', onclick: go }, h('span', { html: ui('wand-sparkles') }), t('Préparer ma candidature', 'Prepare my application')), h('button.lien', { type: 'button', onclick: () => E.invitation() }, t('Je n’ai pas d’annonce', 'I have no job ad')), envoye());
  }
  /** Demandée à la fin du parcours guidé : le CV vient d'être écrit pour l'offre, il ne faut pas le réécrire. Sans offre, candidature spontanée. */
  el.lettre = () => { id = E.S.id; return lancer(true) };
  /** Avec le CV déjà dans l'éditeur, sans passer par le parcours guidé. */
  el.partir = () => { id = E.S.id; return lancer('ok') };
  el.montrer = () => { if (id === E.S.id) return; id = E.S.id; n++; attend = 0; r = debut = null; dessiner(); C.kv.get(cle()).then(x => { if (x?.lettre && id === E.S.id && !r) { r = x; dessiner() } }) };
  return el;
}
