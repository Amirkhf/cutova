/** Pack « courrier » : un problème raconté en une phrase devient trois lettres. Se pose dans le panneau « Courrier » de l'éditeur de lettre (E : cv/editeur.js). */
import * as C from '../core.js';
import { h, t } from '../core.js';
import { ui } from '../cv/formes.js';
import { redact } from '../../core/redact.ts';
import { access, askAi, packCard } from './pack.js';
import { attente, neufId, ouvrirLettre, ranger } from './lettres.js';

const CLE = 'pk-courrier', TROU = /\[([^\]\n]{2,60})\]/g;
const NOMS = () => [[t('La lettre', 'The letter'), t('À envoyer maintenant', 'Send it now')], [t('La relance', 'The reminder'), t('Sans réponse après 15 jours', 'No answer after 15 days')], [t('Le dernier rappel', 'The final notice'), t('Toujours sans réponse', 'Still no answer')]];
export default function packCourrier(E) {
  const el = h('div.pks'); let mot = '', debut = null, r = null, attend = 0, refus = false, champs = [], lu = false;
  const pied = () => h('p.note', t('Ces lettres vous aident à écrire. Ce n’est pas un conseil juridique.', 'These letters help you write. This is not legal advice.'));
  async function lancer() {
    mot = mot.trim(); if (mot.length < 15) { E.toast(t('Racontez votre problème en une phrase.', 'Describe your problem in one sentence.')); return el.querySelector('textarea')?.focus() }
    attend = 1; refus = false; dessiner();
    try {
      const a = await askAi('courrier', { probleme: redact(mot, E.S.own ? [E.S.d.name] : [], !!C.lang()), debut: debut?.debut });
      if (a?.result.refus) { refus = true; debut = null } else if (a?.full) await poser(a.result); else if (a) debut = a.result;
      await E.compte();
    } finally { attend = 0; dessiner() }
  }
  /** Les trois lettres vont dans « Mes lettres ». Ce que l'on ne sait pas reste un champ entre crochets. */
  async function poser(x) {
    const d = E.S.own ? E.S.d : {}, ids = [neufId() + 'a', neufId() + 'b', neufId() + 'c'], tetes = ['', t('Relance : ', 'Reminder: '), t('Dernier rappel : ', 'Final notice: ')];
    const moi = { name: d.name || t('[Votre nom]', '[Your name]'), title: t('[Votre adresse]', '[Your address]'), email: d.email || '', phone: d.phone || '', city: d.city || t('[Votre ville]', '[Your city]') };
    await ranger(x.lettres.map((l, i) => ({ own: true, id: ids[i], nom: tetes[i] + x.objet, tpl: 'line', col: '#5f6b51', font: 'Schibsted', hf: 'Schibsted', off: '', zoom: 1, one: true, sig: null, ...moi, to: t('[Nom de l’entreprise ou de la personne]\n[Adresse du destinataire]', '[Name of the company or person]\n[Recipient’s address]'), date: '', subj: tetes[i] + x.objet, body: [t('Madame, Monsieur,', 'Dear Sir or Madam,'), ...l, t('Je vous prie d’agréer, Madame, Monsieur, l’expression de mes salutations distinguées.', 'Yours faithfully,')].join('\n\n'), sign: '' })));
    r = { ids, preuves: x.preuves, law: x.law, unsure: x.unsure }; debut = null; await C.kv.put(CLE, r); await relire(); await voir(ids[0]);
  }
  const lettres = async () => (await Promise.all(r.ids.map(id => C.kv.get('lettre:' + id)))).filter(Boolean);
  /** Champs encore vides dans les trois lettres, une fois chacun, dans l'ordre de lecture. */
  async function relire() { champs = [...new Set((await lettres()).flatMap(st => [...[st.name, st.title, st.city, st.to, st.subj, st.body].join('\n').matchAll(TROU)].map(m => m[1])))] }
  /* un projet ouvert en ligne ne doit pas être remplacé : la lettre s'ouvre alors sur une page neuve */
  const voir = async id => { if (C.live.remote) return ouvrirLettre(id); await E.ouvrir(id); dessiner() };
  async function remplir(f) {
    const v = Object.fromEntries([...new FormData(f)].map(([k, x]) => [k, x.trim().replace(/[[\]]/g, '')]).filter(x => x[1])), change = x => typeof x === 'string' ? x.replace(TROU, (m, k) => v[k] ?? m) : Array.isArray(x) ? x.map(change) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, y]) => [k, change(y)])) : x;
    const n = Object.keys(v).length; if (!n) return f.querySelector('input').focus();
    E.garder(); for (const st of await lettres()) if (st.id !== E.S.id || C.live.remote) await C.kv.put('lettre:' + st.id, { ...change({ ...st, sig: null, els: null }), sig: st.sig, els: st.els });
    if (r.ids.includes(E.S.id) && !C.live.remote) { E.S.d = change(E.S.d); E.chg() }
    await relire(); dessiner(); E.toast(t('Vos trois lettres sont à jour.', 'Your three letters are up to date.'));
  }
  const autre = () => h('button.alt.full', { type: 'button', onclick: () => { r = debut = null; mot = ''; lu = false; C.kv.del(CLE); dessiner() } }, t('Écrire pour un autre problème', 'Write about another problem'));
  function dessiner() {
    if (attend) return el.replaceChildren(attente(t('Écriture de votre courrier', 'Writing your letter')));
    if (r) return el.replaceChildren(...[
      h('section.pkb', h('h3', t('Vos trois lettres', 'Your three letters')), ...NOMS().map(([a, b], i) => h('button.pk-l', { type: 'button', 'aria-current': String(E.S.id === r.ids[i]), onclick: () => voir(r.ids[i]).catch(C.fail) }, h('span', h('b', a), h('small', b)), h('i', { html: ui('chevron-right') }))), h('p.note', t('Touchez une lettre pour la modifier, puis téléchargez-la en haut. Elles sont gardées dans « Mes lettres ».', 'Tap a letter to edit it, then download it at the top. They are kept in “My letters”.'))),
      champs.length ? h('form.pkb', { onsubmit: e => { e.preventDefault(); e.stopPropagation(); remplir(e.currentTarget).catch(C.fail) } }, h('h3', t('À compléter', 'To fill in')), h('p.note', t('Remplissez une fois, les trois lettres suivent. Tout reste sur votre appareil.', 'Fill in once, all three letters follow. Everything stays on your device.')), ...champs.map(c => h('label.f', h('span', c[0].toUpperCase() + c.slice(1)), h('input', { name: c, autocomplete: 'off', maxLength: 200 }))), h('button.cta.full', t('Mettre dans mes lettres', 'Put in my letters'))) : null,
      r.unsure?.length ? h('p.note', `${t('À vérifier, absent de votre texte :', 'Check, not in your text:')} ${r.unsure.join(', ')}`) : null,
      r.preuves.length ? h('section.pkb', h('h3', t('À joindre à votre lettre', 'To attach to your letter')), h('ul.pk-li', ...r.preuves.map(p => h('li', { html: ui('check') }, h('span', p)))), h('p.note', t('Envoyez des copies et gardez les originaux.', 'Send copies and keep the originals.'))) : null,
      r.law ? h('p.note', t('L’IA avait cité une règle de droit. Nous l’avons retirée, faute de pouvoir la vérifier.', 'The AI had quoted a legal rule. We removed it, as we cannot check it.')) : null, pied(), autre()].filter(Boolean));
    if (debut) return el.replaceChildren(packCard({ pack: 'courrier', title: t('Votre lettre est commencée', 'Your letter has begun'), text: t('Voici le début. Cutova écrit la suite, et les courriers d’après.', 'This is the beginning. Cutova writes the rest, and the letters that follow.'), have: 0, total: 4,
      body: [h('div.pk-ad', h('b', debut.objet), h('div.pk-fade', debut.debut + '\n\n')), h('ul.pk-li', ...[t('La lettre entière, prête à compléter', 'The full letter, ready to fill in'), t('La relance, 15 jours après', 'The reminder, 15 days later'), t('Le dernier rappel', 'The final notice'), t('La liste des preuves à joindre', 'The list of documents to attach')].map(x => h('li', { html: ui('plus') }, x)))],
      go: t('Avoir mes 3 lettres', 'Get my 3 letters'), pic: E.image, reason: t('Le Pass ouvre vos trois lettres.', 'The Pass opens your three letters.'), onOpen: lancer }), pied(), autre());
    const zone = h('textarea', { rows: 5, maxLength: 1500, value: mot, placeholder: t('Ma salle de sport refuse de me rembourser.', 'My gym refuses to refund me.'), oninput: e => { mot = e.target.value } });
    el.replaceChildren(...[h('label.f', h('span', t('Votre problème, en une ou deux phrases', 'Your problem, in one or two sentences')), zone),
      refus ? h('p.ort', { role: 'alert' }, t('Nous n’écrivons pas de lettre qui menace ou fait pression. Racontez plutôt ce qui s’est passé et ce que vous demandez.', 'We do not write letters that threaten or pressure someone. Tell us what happened and what you are asking for instead.')) : null,
      h('button.cta.full', { type: 'button', onclick: () => lancer().catch(C.fail) }, h('span', { html: ui('wand-sparkles') }), t('Écrire mon courrier', 'Write my letter')), h('p.note', t('Ce texte est envoyé à l’IA de DeepSeek, en Chine. Votre nom et votre adresse se remplissent ensuite, sur votre appareil.', 'This text is sent to DeepSeek’s AI, in China. You fill in your name and address afterwards, on your device.')), pied()].filter(Boolean));
  }
  /** Le texte déjà écrit sur la page sert de point de départ, une fois que l'on sait qu'aucune série n'est en cours. */
  const reprendre = () => { if (lu && !mot && !r && !debut && !attend && !el.contains(document.activeElement)) { mot = E.brouillon(); if (mot) dessiner() } };
  el.montrer = () => { reprendre(); if (r && !attend) for (const [i, b] of [...el.querySelectorAll('.pk-l')].entries()) b.setAttribute('aria-current', String(E.S.id === r.ids[i])) };
  dessiner(); C.kv.get(CLE).then(async x => { lu = true; if (!x?.ids || r || attend || mot) return reprendre(); r = x; if ((await lettres()).length < 3) { r = null; return reprendre() } await relire(); dessiner() });
  return el;
}
