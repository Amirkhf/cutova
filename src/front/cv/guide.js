/**
 * « Créer mon CV avec l'IA », dans l'onglet Candidature : une question par écran, puis le CV écrit, ses choix expliqués, un autre style et la lettre.
 * E : ce que l'éditeur prête (editeur.js). Les demandes à l'IA sont dans edge/ai/guide.ts. Le nom et les coordonnées ne partent jamais.
 */
import * as C from '../core.js';
import { h, t } from '../core.js';
import { redact } from '../../core/redact.ts';
import { matchAd } from '../../ui/tools/cv-builder/cv-match.ts';
import { access, askAi, avecPrix, cout, unlock } from '../packs/pack.js';
import { attente } from '../packs/lettres.js';
import { thumb } from '../templates/list.js';
import { allure, ATS, controler, identite, ordre, sansPrive } from './ats.js';
import { ui } from './formes.js';
import './guide.css';

const CLE = 'cv-guide', lignes = s => String(s || '').split('\n').map(x => x.replace(/^[•\-–*]\s*/, '').trim()).filter(Boolean), coupe = s => String(s || '').split(/[,;\n]+/).map(x => x.trim()).filter(Boolean);
const neuf = () => ({ pas: 0, prenom: '', nom: '', email: '', tel: '', ville: '', lien: '', situation: '', metier: '', ad: '', exp: [], edu: [], skills: [], langs: [], certs: '', loisirs: '', fier: '', texte: '', fait: false });
const job = () => ({ poste: '', ent: '', dates: '', faits: '' }), ecole = () => ({ dip: '', ecole: '', dates: '' });
const STYLES = { 1: ['Clair', 'Light'], 4: ['Orsay', 'Orsay'], 14: ['Texte pur', 'Plain text'] }, COULEURS = [['#131113', 'Noir', 'Black'], ['#1b4b9c', 'Bleu', 'Blue'], ['#1f6b66', 'Vert canard', 'Teal'], ['#5f6b51', 'Sauge', 'Sage'], ['#a32a1d', 'Brique', 'Brick']];

export default function guide(E) {
  const el = h('div.gd'); let R = neuf(), bilan = null, idVu, voile = null, tour = 0, vue = '';
  const garder = () => C.kv.put(CLE, R), cleB = () => CLE + ':' + E.S.id, garderBilan = () => C.kv.put(cleB(), bilan);
  const icone = n => h('span', { html: ui(n) }), bouton = (cls, mot, f, i) => h('button.' + cls, { type: 'button', onclick: async e => { const b = e.currentTarget; b.disabled = true; try { await f() } catch (x) { C.fail(x) } b.disabled = false } }, i ? icone(i) : null, mot);

  /* ================= questions ================= */
  const champ = (o, k, nom, x = {}) => { const long = x.lignes, i = h(long ? 'textarea' : 'input', { id: 'gd-' + (x.id || k), value: o[k], placeholder: x.ex || '', rows: long, type: long ? undefined : x.type || 'text', autocomplete: x.auto || 'off', inputMode: x.mode || '', oninput: e => { o[k] = e.target.value; e.target.removeAttribute('aria-invalid'); garder() } }); return h('label.f', h('span', nom, x.libre ? h('em', t('facultatif', 'optional')) : null), i) };
  const choix = (l, actif, f) => h('div.gd-ch', ...l.map(([v, mot, aide]) => h('button', { type: 'button', 'aria-pressed': String(actif(v)), onclick: () => f(v) }, h('b', mot), aide ? h('small', aide) : null)));
  const manque = (k, mot) => { const i = voile?.querySelector('#gd-' + k); i?.setAttribute('aria-invalid', 'true'); i?.focus(); return mot };
  /** Liste de fiches : la dernière est ouverte, les autres se replient. */
  const fiches = (l, nouveau, titre, dedans, plus) => h('div.gd-l', ...l.map((o, i) => h('details', { open: i === l.length - 1 }, h('summary', h('b', titre(o) || t('À remplir', 'To fill in')), icone('chevron-down')), ...dedans(o, i), h('button.gd-x', { type: 'button', onclick: () => { l.splice(i, 1); garder(); ecran() } }, t('Supprimer', 'Delete')))), h('button.alt', { type: 'button', onclick: () => { l.push(nouveau()); garder(); ecran(); voile.querySelector('details:last-of-type input')?.focus() } }, icone('plus'), plus));
  const etudiant = () => R.situation === 'etudes' || R.situation === 'premier';
  const mots = () => R.ad.trim().length < 60 ? [] : matchAd(R.ad, { fields: {}, exp: [], edu: [] }, 16).map(m => m.term);
  const PAS = [
    { id: 'nom', q: () => t('Comment vous appelez-vous ?', 'What is your name?'), aide: () => t('Votre nom sera écrit en haut du CV. Il n’est jamais envoyé à l’IA.', 'Your name goes at the top of the resume. It is never sent to the AI.'),
      corps: () => [champ(R, 'prenom', t('Prénom', 'First name'), { ex: 'Camille', auto: 'given-name' }), champ(R, 'nom', t('Nom', 'Last name'), { ex: 'Martin', auto: 'family-name' })], ok: () => !R.prenom.trim() ? manque('prenom', t('Écrivez votre prénom.', 'Enter your first name.')) : !R.nom.trim() ? manque('nom', t('Écrivez votre nom.', 'Enter your last name.')) : '' },
    { id: 'contact', q: () => t('Comment un recruteur peut-il vous joindre ?', 'How can a recruiter reach you?'), aide: () => t('Prenez une adresse e-mail simple, avec votre nom. Rien de ceci n’est envoyé à l’IA.', 'Use a simple email address with your name. None of this is sent to the AI.'),
      corps: () => [champ(R, 'email', 'E-mail', { ex: t('camille.martin@exemple.fr', 'camille.martin@example.com'), type: 'email', auto: 'email' }), champ(R, 'tel', t('Téléphone', 'Phone'), { ex: '06 00 00 00 00', type: 'tel', auto: 'tel' })], ok: () => !/^\S+@\S+\.\S+$/.test(R.email.trim()) ? manque('email', t('Vérifiez votre adresse e-mail.', 'Check your email address.')) : R.tel.replace(/\D/g, '').length < 8 ? manque('tel', t('Vérifiez votre numéro.', 'Check your phone number.')) : '' },
    { id: 'ville', q: () => t('Dans quelle ville habitez-vous ?', 'Which city do you live in?'), aide: () => t('La ville suffit. N’écrivez pas votre rue : le recruteur n’en a pas besoin.', 'The city is enough. Leave out your street: the recruiter does not need it.'),
      corps: () => [champ(R, 'ville', t('Ville', 'City'), { ex: 'Lyon', auto: 'address-level2' }), champ(R, 'lien', t('Lien LinkedIn ou site', 'LinkedIn or website'), { ex: 'linkedin.com/in/camille-martin', libre: 1 })], ok: () => R.ville.trim() ? '' : manque('ville', t('Écrivez votre ville.', 'Enter your city.')) },
    { id: 'situation', q: () => t('Où en êtes-vous ?', 'Where are you now?'), aide: () => t('Votre réponse décide de ce que l’on montre en premier sur le CV.', 'Your answer decides what comes first on the resume.'),
      corps: () => [choix([['etudes', t('Je suis en études', 'I am studying'), t('Stage, alternance, job étudiant', 'Internship, apprenticeship, student job')], ['premier', t('Je cherche mon premier emploi', 'I want my first job')], ['poste', t('Je travaille et je veux changer', 'I have a job and want a new one')], ['recherche', t('Je cherche du travail', 'I am looking for work')], ['reconversion', t('Je change de métier', 'I am changing careers')]], v => R.situation === v, v => { R.situation = v; garder(); suite(1) })], ok: () => R.situation ? '' : t('Choisissez une réponse.', 'Pick an answer.') },
    { id: 'metier', q: () => t('Quel métier cherchez-vous ?', 'What job are you looking for?'), aide: () => t('Un seul métier par CV. Écrivez-le comme dans les annonces.', 'One job per resume. Write it the way job ads do.'),
      corps: () => [champ(R, 'metier', t('Métier recherché', 'Job title'), { ex: etudiant() ? t('Alternance en vente', 'Sales internship') : t('Conseiller clientèle', 'Customer advisor') })], ok: () => R.metier.trim().length > 2 ? '' : manque('metier', t('Écrivez le métier recherché.', 'Enter the job title.')) },
    { id: 'ad', q: () => t('Avez-vous une offre d’emploi ?', 'Do you have a job ad?'), aide: () => t('Collez tout son texte. Les logiciels de tri comparent votre CV à l’offre : c’est ce qui aide le plus.', 'Paste its full text. Screening software compares your resume with the ad: this helps the most.'), passer: () => t('Je n’ai pas d’offre', 'I have no ad'), vider: () => { R.ad = '' },
      corps: () => [champ(R, 'ad', t('Texte de l’offre', 'Text of the ad'), { lignes: 9, ex: t('Nous recherchons une personne pour…', 'We are looking for someone to…') })], ok: () => R.ad.trim().length >= 60 ? '' : manque('ad', t('Collez le texte entier de l’offre, ou passez cette question.', 'Paste the whole ad, or skip this question.')) },
    { id: 'exp', q: () => t('Qu’avez-vous déjà fait comme travail ?', 'What work have you done?'), aide: () => etudiant() ? t('Stages, jobs d’été, bénévolat et projets comptent aussi. Commencez par le plus récent.', 'Internships, summer jobs, volunteering and projects count too. Start with the latest.') : t('Commencez par le plus récent. Écrivez comme vous parlez, l’IA mettra en forme.', 'Start with the latest. Write the way you speak, the AI will tidy it up.'), passer: () => t('Je n’ai pas encore d’expérience', 'I have no experience yet'), vider: () => { R.exp = [] },
      corps: () => { if (!R.exp.length) R.exp.push(job()); return [fiches(R.exp, job, o => [o.poste, o.ent].filter(Boolean).join(', '), (o, i) => [champ(o, 'poste', t('Poste', 'Job title'), { id: 'poste' + i, ex: t('Vendeuse', 'Sales assistant') }), champ(o, 'ent', t('Entreprise et ville', 'Company and city'), { id: 'ent' + i, ex: t('Maison Alba, Lyon', 'Alba House, Leeds') }), champ(o, 'dates', 'Dates', { id: 'dates' + i, ex: t('Mars 2023 à aujourd’hui', 'March 2023 to today') }), champ(o, 'faits', t('Ce que vous faisiez, avec des chiffres si possible', 'What you did, with numbers if you can'), { id: 'faits' + i, lignes: 4, ex: t('Je conseillais environ 40 clients par jour, je tenais la caisse et je formais les nouveaux.', 'I advised about 40 customers a day, ran the till and trained new staff.') })], t('Ajouter une expérience', 'Add another job'))] },
      ok: () => { R.exp = R.exp.filter(o => Object.values(o).some(x => x.trim())); if (!R.exp.length) { ecran(); return t('Remplissez une expérience, ou passez cette question.', 'Fill in one job, or skip this question.') } for (const [i, o] of R.exp.entries()) for (const [k, m] of [['poste', t('Il manque un poste.', 'A job title is missing.')], ['dates', t('Il manque des dates : les logiciels de tri les cherchent.', 'Dates are missing: screening software looks for them.')], ['faits', t('Dites en une phrase ce que vous faisiez.', 'Say in one sentence what you did.')]]) if (!o[k].trim()) { voile.querySelectorAll('details')[i].open = true; return manque(k + i, m) } return '' } },
    { id: 'edu', q: () => t('Quelles études avez-vous faites ?', 'What have you studied?'), aide: () => t('Le plus récent d’abord. Un diplôme en cours compte aussi.', 'Latest first. A course in progress counts too.'), passer: () => t('Passer cette question', 'Skip this question'), vider: () => { R.edu = [] },
      corps: () => { if (!R.edu.length) R.edu.push(ecole()); return [fiches(R.edu, ecole, o => o.dip, (o, i) => [champ(o, 'dip', t('Diplôme ou formation', 'Degree or course'), { id: 'dip' + i, ex: t('BTS Négociation et relation client', 'HND Business') }), champ(o, 'ecole', t('École et ville', 'School and city'), { id: 'ecole' + i, ex: t('Lycée Lamartine, Lyon', 'Leeds City College') }), champ(o, 'dates', t('Année', 'Year'), { id: 'an' + i, ex: '2021' })], t('Ajouter une formation', 'Add another course'))] },
      ok: () => { R.edu = R.edu.filter(o => Object.values(o).some(x => x.trim())); if (!R.edu.length) { ecran(); return t('Remplissez une formation, ou passez cette question.', 'Fill in one course, or skip this question.') } for (const [i, o] of R.edu.entries()) for (const [k, c, m] of [['dip', 'dip', t('Il manque le nom du diplôme.', 'The degree is missing.')], ['dates', 'an', t('Il manque l’année.', 'The year is missing.')]]) if (!o[k].trim()) { voile.querySelectorAll('details')[i].open = true; return manque(c + i, m) } return '' } },
    { id: 'skills', q: () => t('Que savez-vous faire ?', 'What can you do?'), aide: () => mots().length ? t('Ces mots viennent de l’offre. Touchez seulement ce que vous savez vraiment faire, puis ajoutez le reste.', 'These words come from the ad. Tap only what you can really do, then add the rest.') : t('Gestes du métier, logiciels, machines. Écrivez-les séparés par des virgules.', 'Job skills, software, machines. Separate them with commas.'),
      corps: () => { const l = mots(), maj = s => s[0].toUpperCase() + s.slice(1), a = x => R.skills.some(s => s.toLowerCase() === x.toLowerCase()), reste = { v: R.skills.filter(s => !l.some(x => x.toLowerCase() === s.toLowerCase())).join(', ') }, lire = () => { R.skills = [...l.filter(a).map(maj), ...coupe(reste.v)]; garder() };
        const i = champ(reste, 'v', l.length ? t('Autres compétences', 'Other skills') : t('Vos compétences', 'Your skills'), { id: 'skills', lignes: 3, ex: t('Excel, caisse, accueil, gestion des stocks', 'Excel, till, customer welcome, stock control') }); i.addEventListener('input', lire);
        return [l.length ? h('div.gd-m', ...l.map(x => h('button', { type: 'button', 'aria-pressed': String(a(x)), onclick: e => { const on = !a(x); R.skills = on ? [...R.skills, maj(x)] : R.skills.filter(s => s.toLowerCase() !== x.toLowerCase()); e.currentTarget.setAttribute('aria-pressed', on); garder() } }, maj(x)))) : null, i] }, ok: () => R.skills.length ? '' : manque('skills', t('Donnez au moins une compétence.', 'Give at least one skill.')) },
    { id: 'langs', q: () => t('Quelles langues parlez-vous ?', 'Which languages do you speak?'), aide: () => t('Ajoutez le niveau. Mettez aussi vos permis et certificats.', 'Add the level. Include licences and certificates too.'),
      corps: () => { const o = { v: R.langs.join(', ') }, i = champ(o, 'v', t('Langues', 'Languages'), { id: 'langs', ex: t('Français (langue maternelle), Anglais (B2)', 'English (native), French (B2)') }); i.addEventListener('input', () => { R.langs = coupe(o.v); garder() }); return [i, champ(R, 'certs', t('Permis et certificats', 'Licences and certificates'), { ex: t('Permis B, CACES 1, PSC1', 'Driving licence, First aid'), libre: 1 })] }, ok: () => R.langs.length ? '' : manque('langs', t('Donnez au moins une langue.', 'Give at least one language.')) },
    { id: 'fier', q: () => t('Qu’est-ce qui vous distingue ?', 'What sets you apart?'), aide: () => t('Une réussite, un compliment reçu, ce que les autres vous demandent. C’est ce qui rend votre CV différent des autres.', 'A success, a compliment, what people ask you for. This is what makes your resume different.'), passer: () => t('Passer cette question', 'Skip this question'), vider: () => { R.fier = ''; R.loisirs = '' },
      corps: () => [champ(R, 'fier', t('En une ou deux phrases', 'In one or two sentences'), { lignes: 4, ex: t('On me confiait les clients mécontents, et la plupart revenaient.', 'I was given the unhappy customers, and most of them came back.') }), champ(R, 'loisirs', t('Centres d’intérêt', 'Interests'), { ex: t('Handball en club, cuisine', 'Club handball, cooking'), libre: 1 })], ok: () => '' }
  ];

  const pret = () => voile?.isConnected, dire = m => { const e = voile.querySelector('.gd-er'); e.textContent = m || '' };
  /** Une page du parcours : titre, contenu, bas de page. `n` : avancement de 0 à 1. */
  function page({ q, aide, corps, bas, n, retour }) {
    voile.replaceChildren(h('header', retour ? h('button.gd-i', { type: 'button', 'aria-label': t('Question précédente', 'Previous question'), onclick: retour, html: ui('arrow-left') }) : h('i'), h('div.gd-av', { role: 'progressbar', 'aria-label': t('Avancement', 'Progress'), 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(n * 100) }, h('i', { style: { width: n * 100 + '%' } })), h('button.gd-i', { type: 'button', 'aria-label': t('Fermer', 'Close'), onclick: fermer, html: ui('x') })),
      h('div.gd-p', h('form', { noValidate: true, onsubmit: e => { e.preventDefault(); bas?.[0]?.click() } }, h('h2', { tabIndex: -1 }, q), aide ? h('p.gd-a', aide) : null, ...corps.filter(Boolean), h('p.gd-er', { role: 'alert' }), bas?.length ? h('footer', ...bas) : null)));
    (matchMedia('(pointer:fine)').matches && voile.querySelector('form input,form textarea') || voile.querySelector('h2')).focus({ preventScroll: true })
  }
  function ecran() {
    if (!pret()) return; const p = PAS[R.pas]; if (!p) return fin();
    page({ q: p.q(), aide: p.aide(), corps: p.corps(), n: (R.pas + 1) / (PAS.length + 1), retour: () => R.pas ? suite(-1) : accueil(),
      bas: [h('button.cta', { type: 'button', onclick: () => { const m = p.ok(); if (m) return dire(m); suite(1) } }, t('Continuer', 'Continue')), p.passer ? h('button.lien', { type: 'button', onclick: () => { p.vider(); suite(1) } }, p.passer()) : null].filter(Boolean) })
  }
  function suite(n) { const id = PAS[R.pas]?.id; R.pas += n; if (id !== 'ad' && PAS[R.pas]?.id === 'ad') R.pas += n; garder(); if (n > 0 && PAS[R.pas - 1]?.id === 'ville' && R.texte) return remplir(); ecran() }
  function accueil() {
    const repris = R.prenom || R.pas > 0;
    page({ q: t('Avez-vous déjà un CV ?', 'Do you already have a resume?'), aide: t('Même ancien ou mal présenté. L’IA le lit et remplit les réponses à votre place, vous n’aurez qu’à vérifier.', 'Even if it is old or badly laid out. The AI reads it and fills in the answers for you, you only have to check.'), n: .02,
      corps: [h('button.drop', { type: 'button', onclick: () => televerser().catch(e => dire(e.message)) }, icone('cloud-upload'), h('b', t('Téléverser mon CV', 'Upload my resume')), h('span', t('PDF ou Word', 'PDF or Word'))), h('p.note', t('Le texte est envoyé à l’IA de DeepSeek, en Chine, sans votre nom, vos coordonnées ni votre photo.', 'The text is sent to DeepSeek’s AI, in China, without your name, contact details or photo.'))],
      bas: [h('button.cta', { type: 'button', onclick: () => { if (!repris) R.pas = 0; ecran() } }, repris ? t('Reprendre où j’en étais', 'Pick up where I left off') : t('Je n’en ai pas, commencer', 'I have none, start')), repris ? h('button.lien', { type: 'button', onclick: () => { R = { ...neuf(), ad: R.ad, fait: R.fait }; garder(); ecran() } }, t('Tout recommencer', 'Start over')) : null].filter(Boolean) })
  }

  /* ---- ancien CV ---- */
  async function lire(f) {
    if (f.size > 15e6) throw Error(t('Ce fichier est trop lourd. Essayez avec un fichier de moins de 15 Mo.', 'This file is too big. Try one under 15 MB.'));
    if (/\.docx$/i.test(f.name)) { const m = await import('mammoth/mammoth.browser.js'); return (await (m.default || m).extractRawText({ arrayBuffer: await f.arrayBuffer() })).value }
    if (!/\.pdf$/i.test(f.name) && f.type !== 'application/pdf') throw Error(t('Choisissez un PDF ou un fichier Word (.docx).', 'Pick a PDF or a Word file (.docx).'));
    return texteDe(await f.arrayBuffer())
  }
  async function texteDe(b) { const d = await C.openPdf(new Uint8Array(b)); try { let s = ''; for (let i = 1; i <= Math.min(d.numPages, 6); i++) s += (await (await d.getPage(i)).getTextContent()).items.map(x => x.str + (x.hasEOL ? '\n' : '')).join('') + '\n'; return s } finally { d.destroy() } }
  async function televerser() {
    const [f] = await C.pick('.pdf,.docx,application/pdf'); if (!f) return; dire('');
    let s; try { s = await lire(f) } catch (e) { throw e.name === 'PasswordException' ? Error(t('Ce PDF est protégé par un mot de passe.', 'This PDF is password protected.')) : e }
    if (s.replace(/\s/g, '').length < 80) throw Error(t('Ce CV est une image, son texte ne peut pas être lu. Essayez avec le fichier Word, ou répondez aux questions.', 'This resume is a picture, its text cannot be read. Try the Word file, or answer the questions.'));
    const { prenom, nom, email, tel, ville, lien } = identite(s); R = { ...neuf(), ad: R.ad, fait: R.fait, prenom, nom, email, tel, ville, lien, texte: s.slice(0, 16000) }; garder(); ecran();
    E.toast(t('CV lu. Vérifiez d’abord vos coordonnées.', 'Resume read. First check your contact details.'))
  }
  const noms = () => [`${R.prenom} ${R.nom}`, `${R.nom} ${R.prenom}`, R.nom, R.prenom].map(x => x.trim()).filter(Boolean), net = v => redact(v, noms(), !!C.lang());
  /** Le nom vient d'être vérifié : il peut être retiré du texte, qui part alors à l'IA. */
  async function remplir() {
    const moi = ++tour; page({ q: t('Lecture de votre CV', 'Reading your resume'), n: .3, corps: [attente(t('Encore quelques secondes', 'Just a few seconds'))] });
    let mot = '';
    try {
      const a = await askAi('cv-lecture', { texte: net(sansPrive(R.texte)) }); if (moi !== tour) return;
      if (a) { const r = a.result; Object.assign(R, { metier: r.metier, fier: r.profil, exp: r.experiences.map(e => ({ poste: e.poste, ent: e.entreprise, dates: e.dates, faits: e.missions.join('\n') })), edu: r.formations.map(e => ({ dip: e.diplome, ecole: e.ecole, dates: e.dates })), skills: r.competences, langs: r.langues, certs: r.certifications.join(', '), loisirs: r.loisirs.join(', ') }) }
      else mot = t('Votre CV n’a pas été envoyé. Répondez aux questions, elles sont courtes.', 'Your resume was not sent. Answer the questions, they are short.')
    } catch (e) { if (moi !== tour) return; mot = `${e.message} ${t('Vous pouvez répondre aux questions.', 'You can answer the questions.')}` }
    R.texte = ''; garder(); ecran(); if (mot && pret()) dire(mot)
  }

  /* ---- écriture ---- */
  async function fin() {
    const s = await access('cv').catch(() => 'pay'); if (!pret() || PAS[R.pas]) return; const l = [[t('Métier', 'Job'), R.metier, 'metier'], [t('Offre d’emploi', 'Job ad'), R.ad ? t('Ajoutée', 'Added') : t('Aucune', 'None'), 'ad'], [t('Expériences', 'Experience'), String(R.exp.length), 'exp'], [t('Formations', 'Education'), String(R.edu.length), 'edu'], [t('Compétences', 'Skills'), String(R.skills.length), 'skills']];
    page({ q: t(`Merci ${R.prenom}, tout est là`, `Thank you ${R.prenom}, that is everything`), aide: t('Vérifiez, puis l’IA écrit votre CV. Elle n’invente rien : elle part de vos réponses. Elles sont envoyées à DeepSeek, en Chine, sans votre nom ni vos coordonnées.', 'Have a look, then the AI writes your resume. It invents nothing: it starts from your answers. They are sent to DeepSeek, in China, without your name or contact details.'), n: 1, retour: () => suite(-1),
      corps: [h('dl.gd-r', ...l.map(([a, b, id]) => h('div', h('dt', a), h('dd', b), h('button', { type: 'button', onclick: () => { R.pas = PAS.findIndex(p => p.id === id); garder(); ecran() } }, t('Modifier', 'Edit'))))), s === 'open' ? null : h('p.note', t('Le CV écrit par l’IA et la lettre de motivation sont compris dans le Pass Cutova. ', 'The AI-written resume and the cover letter are part of the Cutova Pass. ') + cout(s))],
      bas: [bouton('cta', avecPrix(t('Écrire mon CV', 'Write my resume'), s), ecrire, 'wand-sparkles')] })
  }
  const demande = () => { const situ = R.situation; return { ad: net(R.ad.trim()).slice(0, 12000), situation: situ, cv: { titre: net(R.metier), profil: net(R.fier), skills: net(R.skills.join(', ')), langs: R.langs.join(', '), certs: net(R.certs), exp: R.exp.map(o => ({ a: net(o.poste), b: net(o.ent), c: o.dates, d: net(o.faits) })), edu: R.edu.map(o => ({ a: net(o.dip), b: net(o.ecole), c: o.dates, d: '' })) } } };
  async function ecrire() {
    if (!await unlock('cv', t('Le CV écrit par l’IA fait partie du Pass Cutova.', 'The AI-written resume is part of the Cutova Pass.'))) return; if (!pret()) return;
    const moi = ++tour, d = demande(); page({ q: t('Relecture de vos réponses', 'Going over your answers'), n: 1, corps: [attente(t('L’IA cherche ce qui peut rendre votre CV plus fort', 'The AI is looking for what could make your resume stronger'))] });
    let l = []; try { l = (await askAi('cv-precisions', d))?.result.questions || [] } catch { /* ces questions sont un plus : sans elles, le CV s'écrit quand même */ }
    if (moi !== tour || !pret()) return; if (!l.length) return rediger(d);
    const rep = l.map(q => ({ ...q, r: '' })); page({ q: l.length > 1 ? t(`${l.length} dernières questions`, `${l.length} last questions`) : t('Une dernière question', 'One last question'), aide: t('Une réponse précise pèse plus qu’une longue phrase. Laissez vide si vous ne savez pas.', 'A precise answer beats a long sentence. Leave it empty if you do not know.'), n: 1, corps: rep.map((q, i) => champ(q, 'r', q.question, { id: 'p' + i, ex: q.exemple })), bas: [h('button.cta', { type: 'button', onclick: () => {
      // la question est jointe pour le sens, sans ses chiffres : seul ce que la personne écrit peut servir de fait
      for (const q of rep) if (q.r.trim()) { const s = `\n${q.question.replace(/\d+/g, '…')} ${net(q.r.trim())}`; q.i >= 0 && d.cv.exp[q.i] ? d.cv.exp[q.i].d += s : d.cv.profil += s } rediger(d) } }, t('Terminer mon CV', 'Finish my resume'))] })
  }
  async function rediger(d) {
    const moi = ++tour; page({ q: t('Écriture de votre CV', 'Writing your resume'), n: 1, corps: [attente(t('Cela peut prendre une minute', 'This can take a minute'))] });
    try { const a = await askAi('cv-redaction', d); if (moi !== tour) return; if (!a?.full) return fin(); poser(a.result) }
    catch (e) { if (moi !== tour || !pret()) return; page({ q: t('L’IA n’a pas pu écrire', 'The AI could not write'), aide: `${e.message} ${t('Vos réponses sont gardées.', 'Your answers are saved.')}`, n: 1, corps: [], retour: ecran, bas: [bouton('cta', t('Réessayer', 'Try again'), () => rediger(d)), h('button.lien', { type: 'button', onclick: () => poser(null) }, t('Faire le CV avec mes mots, sans IA', 'Make the resume with my own words, without AI'))] }) }
  }
  /** Le CV est posé dans l'éditeur. Les faits (noms, dates, écoles) viennent toujours des réponses, jamais de l'IA. */
  function poser(r) {
    const a = allure(R.metier), o = ordre(R.situation, R.exp.length, R.edu.length), ecrit = i => r?.exp.find(e => e.i === i)?.d;
    E.poser({ ...a, ord: o.ord, ad: R.ad.trim(), une: R.exp.length < 6, d: { name: `${R.prenom} ${R.nom}`.trim(), title: r?.titre || R.metier, email: R.email.trim(), phone: R.tel.trim(), city: R.ville.trim(), web: R.lien.trim(), profile: r?.profil || R.fier, exp: R.exp.map((e, i) => ({ r: e.poste, p: e.ent, d: e.dates, l: lignes(ecrit(i) || e.faits) })), edu: R.edu.map(e => ({ r: e.dip, p: e.ecole, d: e.dates, l: [] })), skills: r?.skills.length ? r.skills : R.skills, langs: R.langs, certs: coupe(R.certs), hobbies: coupe(R.loisirs) } });
    bilan = { etape: 'style', ia: !!r, famille: a.famille, etudes: o.etudes, situation: R.situation, pourquoi: r?.pourquoi || '', doute: r?.unsure || [] }; vue = ''; R.fait = true; garder(); idVu = E.S.id; garderBilan(); fermer(); E.montrer(); verifier()
  }
  function ouvrir(direct) { if (pret()) return; voile = h('div.gd-v', { role: 'dialog', 'aria-modal': 'true', 'aria-label': t('Créer mon CV avec l’IA', 'Create my resume with AI') }); for (const n of ['submit', 'input', 'click', 'pointerdown', 'paste']) voile.addEventListener(n, e => e.stopPropagation()); voile.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); fermer() } }); E.$('#app').append(voile); direct === true ? ecran() : accueil() }
  function fermer() { tour++; voile?.remove(); voile = null; dessiner() }

  /* ================= le CV est prêt ================= */
  let essai = 0;
  /** Relit le vrai PDF, comme un logiciel de tri. */
  async function verifier() { const moi = ++essai, id = E.S.id; bilan.ats = null; dessiner(); try { const s = await texteDe(await (await E.cvPdf()).arrayBuffer()); if (moi !== essai || id !== E.S.id) return; bilan.ats = controler(s, E.S.d, E.titres(), E.S.off); garderBilan() } catch { if (moi === essai) bilan.ats = [] } dessiner() }
  const LU = { nom: ['Votre nom est lu', 'Your name is read'], contact: ['Votre e-mail et votre téléphone sont lus', 'Your email and phone are read'], titres: ['Chaque rubrique est reconnue', 'Every section is recognised'], ordre: ['Vos expériences sortent dans le bon ordre', 'Your jobs come out in the right order'], dates: ['Toutes les dates sont lues', 'All dates are read'] };
  const style = async (tpl, col) => { E.habiller(tpl, col); await verifier() };
  function vueStyle() {
    const S = E.S, m = E.mots(), n = m.filter(x => x.found).length, sty = STYLES[S.tpl], lang = C.lang(), pourquoi = [
      sty ? [t(`Le modèle ${sty[0]}`, `The ${sty[1]} template`), (bilan.famille ? t(`Sobre, il convient au domaine « ${bilan.famille[0]} ». `, `Simple, it suits ${bilan.famille[1]}. `) : t('Sobre, il convient à tous les métiers. ', 'Simple, it suits any job. ')) + t('Avec une seule colonne et des titres habituels, il fait partie de ceux que les logiciels de tri (ATS) lisent le mieux.', 'With a single column and usual headings, it is among those that screening software (ATS) reads best.')] : null,
      bilan.etudes ? [t('Vos études avant le travail', 'Your studies before work'), t('À votre stade, c’est ce qu’un recruteur regarde en premier.', 'At your stage, that is what a recruiter looks at first.')] : [t('Vos expériences en premier', 'Your experience first'), t('C’est ce qu’un recruteur cherche d’abord dans votre parcours.', 'That is what a recruiter looks for first in your background.')],
      m.length ? [t(`${n} mots-clés de l’offre sur ${m.length}`, `${n} of ${m.length} key words from the ad`), t('Seuls ceux que vos réponses justifient ont été repris.', 'Only those your answers support were used.')] : null,
      bilan.pourquoi ? [t('Ce que l’IA a mis en avant', 'What the AI put forward'), bilan.pourquoi] : null, [t('Pas de photo', 'No photo'), t('Les logiciels de tri ne la lisent pas.', 'Screening software does not read it.')]].filter(Boolean);
    return [h('p.fin', { html: ui('check') }, bilan.ia ? t('Votre CV est écrit.', 'Your resume is written.') : t('Votre CV est prêt, avec vos mots.', 'Your resume is ready, in your words.')), h('h3', t('Nos choix', 'Our choices')), h('ul.gd-w', ...pourquoi.map(([a, b]) => h('li', h('b', a), b))),
      h('h3', t('Lecture par un logiciel de tri', 'Reading by screening software')), !bilan.ats ? h('p.note', { role: 'status' }, t('Relecture du PDF…', 'Reading the PDF…')) : bilan.ats.length ? h('ul.chk', ...bilan.ats.map(([ok, k]) => h('li' + (ok ? '.ok' : ''), { html: ui(ok ? 'check' : 'minus') }, ok ? t(...LU[k]) : t('À vérifier : ', 'To check: ') + t(...LU[k]).toLowerCase()))) : h('p.note', t('Le contrôle n’a pas marché. Votre CV n’est pas touché.', 'The check did not work. Your resume is untouched.')), h('p.note', t('Chaque entreprise règle son logiciel à sa façon : aucun CV n’est accepté partout.', 'Each company sets up its own software: no resume is accepted everywhere.')),
      bilan.doute.length ? h('p.ort', h('b', t('À vérifier', 'To check')), ' ', t('Ces mots ne sont pas dans vos réponses : ', 'These words are not in your answers: ') + bilan.doute.join(', ')) : null,
      h('h3', t('Ce style vous plaît ?', 'Do you like this style?')), h('div.gd-s', ...ATS.map(id => h('button', { type: 'button', 'aria-pressed': String(id === S.tpl), onclick: () => style(id, S.col).catch(C.fail) }, h('img', { src: thumb('cv', id, lang), alt: '' }), STYLES[id][lang]))),
      h('div.gd-c', { role: 'group', 'aria-label': t('Couleur', 'Colour') }, ...COULEURS.map(([c, fr, en]) => h('button', { type: 'button', 'aria-label': t(fr, en), title: t(fr, en), 'aria-pressed': String((S.col || '#131113') === c), style: { background: c }, onclick: () => style(S.tpl, c).catch(C.fail) }))),
      bouton('cta.full', t('Oui, je garde ce CV', 'Yes, I will keep this one'), () => { bilan.etape = 'lettre'; garderBilan(); E.montrer() }), h('button.alt.full', { type: 'button', onclick: () => ouvrir() }, t('Changer mes réponses', 'Change my answers'))]
  }
  const finir = () => { bilan.etape = 'fini'; garderBilan(); E.montrer() };
  const vueLettre = () => [h('p.fin', { html: ui('check') }, t('Votre CV est validé.', 'Your resume is approved.')), h('h3', t('Voulez-vous une lettre de motivation ?', 'Would you like a cover letter?')), h('p.note', E.ad.trim().length >= 60 ? t('Elle est écrite à partir de votre CV et de l’offre, dans le même style.', 'It is written from your resume and the ad, in the same style.') : t('Elle est écrite à partir de votre CV, pour une candidature spontanée.', 'It is written from your resume, as an open application.')), h('div.gd-b', bouton('cta.full', t('Oui, écrire ma lettre', 'Yes, write my letter'), () => { finir(); return E.lettre() }, 'file-text'), h('button.alt.full', { type: 'button', onclick: finir }, t('Non merci', 'No thanks'))), h('button.lien', { type: 'button', onclick: () => { bilan.etape = 'style'; garderBilan(); E.montrer() } }, t('Revoir le style', 'Back to the style'))];
  function dessiner() {
    if (bilan?.etape === 'style') return el.replaceChildren(...vueStyle().filter(Boolean)); if (bilan?.etape === 'lettre') return el.replaceChildren(...vueLettre());
    if (vue !== 'invite') return el.replaceChildren(...(R.fait ? [h('button.lien', { type: 'button', onclick: () => ouvrir() }, t('Refaire mon CV avec l’IA', 'Redo my resume with AI'))] : []));
    const cours = R.pas > 0 || R.prenom, quitter = () => { vue = ''; E.montrer() };
    el.replaceChildren(...[E.ad.trim().length >= 60 ? h('p.fin', { html: ui('check') }, t('Votre annonce est prête.', 'Your job ad is ready.')) : null,
      h('section.gd-e', h('h3', t('Créer mon CV avec l’IA', 'Create my resume with AI')), h('p', t('Répondez à quelques questions simples, ou téléversez votre ancien CV. L’IA écrit un CV qui vous ressemble, facile à lire pour les logiciels de tri.', 'Answer a few simple questions, or upload your old resume. The AI writes a resume that sounds like you and is easy for screening software to read.')),
        h('p', h('b', t('À faire une seule fois, pas à chaque candidature.', 'You do this once, not for every application.')), ' ', t('Vos réponses sont gardées sur cet appareil : la prochaine fois, collez juste l’annonce.', 'Your answers are kept on this device: next time, just paste the ad.')),
        h('button.cta.full', { type: 'button', onclick: () => { R.ad = E.ad.trim(); garder(); ouvrir() } }, icone('wand-sparkles'), cours ? t('Reprendre mes réponses', 'Resume my answers') : t('Commencer, 5 minutes', 'Start, 5 minutes'))),
      h('p.note', t('L’écriture par l’IA fait partie du Pass Cutova.', 'Writing with AI is part of the Cutova Pass.')),
      E.S.own && E.ad.trim().length >= 60 ? bouton('alt.full', t('Utiliser le CV déjà dans l’éditeur', 'Use the resume already in the editor'), () => { quitter(); return E.partir() }) : null,
      h('button.lien', { type: 'button', onclick: quitter }, E.ad.trim() ? t('Changer l’annonce', 'Change the ad') : t('Revenir à l’annonce', 'Back to the ad'))].filter(Boolean))
  }
  const charge = C.kv.get(CLE).then(r => { if (r && !pret() && !R.pas && !R.prenom) { R = { ...neuf(), ...r }; dessiner() } }).catch(() => { });
  el.invitation = () => { vue = 'invite'; E.montrer() };
  /** Demandé par « Préparer ma candidature ». Les questions ne se posent qu'une fois : ensuite, le CV en place est adapté, ou récrit à partir des réponses gardées. Rend faux si la candidature peut partir. */
  el.inviter = async () => {
    await charge; if (!R.fait) { el.invitation(); return true } if (E.S.own && !['', t('Prénom Nom', 'First Last')].includes(E.S.d.name.trim())) return false;
    R.ad = E.ad.trim(); R.pas = PAS.length; garder(); ouvrir(true); return true
  };
  /** Vrai pendant le choix du style et de la lettre : le reste de l'onglet attend. */
  el.seul = () => vue === 'invite' || bilan?.etape === 'style' || bilan?.etape === 'lettre'; el.fait = () => !!bilan;
  el.montrer = () => { if (idVu === E.S.id) return dessiner(); idVu = E.S.id; bilan = null; dessiner(); C.kv.get(cleB()).then(b => { if (b && idVu === E.S.id && !bilan) { bilan = b; E.montrer(); if (b.etape === 'style' && !b.ats?.length) verifier() } }) };
  return el
}
