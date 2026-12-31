/**
 * Après le téléchargement d'un CV ou d'une lettre (cv/editeur.js). La première fois, une page propose de suivre les candidatures.
 * Oui : le CV est classé, et le Pass est présenté à qui ne l'a pas. Non : le document reste dans «\u00a0Mes projets\u00a0», et on ne redemande plus.
 */
import * as C from './core.js';
import { track } from '../core/analytics/analytics.ts';
import { pageOf } from '../core/analytics/schema.ts';
import { ACCOUNT, PASS, prixPass, SUIVI } from './views.js';
import { choisir, choix, cvId, neuve } from './suivi.js';
import { accepter, bouton, champs, changer, deja, fenetre, ico, L, lire } from './suivi-base.js';
const { h, t, kv, toast } = C, vus = new Set();
const sans = n => n.replace(/\.\w+$/, ''), voir = () => h('div.next', h('a', { href: SUIVI[L()] }, t('Voir', 'See')));
/** Ce que l'on sait déjà de l'offre : l'annonce collée, et ce que l'IA y a lu. */
async function connu(S) { const ad = (S.ad || '').trim(), r = ad.length < 60 ? null : await kv.get('pk-cv:' + S.id); return { ad: ad.length < 60 ? '' : ad, poste: ad.length < 60 ? '' : S.d.title || '', boite: r?.entreprise || '', lid: r?.id || '' } }
/** Le document est rangé un instant après son téléchargement : sans attendre, « Voir » ouvrirait une page qui le croit supprimé. */
const range = async doc => { for (let i = 0; i < 40 && !await C.lab.get(doc.id).catch(() => null); i++) await new Promise(ok => setTimeout(ok, 200)) };
const ajoute = x => changer(l => l.push(neuve({ id: crypto.randomUUID(), ...x })));

/** Une lettre téléchargée rejoint la candidature du CV dont elle vient. */
export async function lettre(S, doc) {
  if (!choix()) return; let c = null;
  for (const x of await lire()) if (x.lid === S.id || x.src && x.ad && (await kv.get('pk-cv:' + x.src))?.id === S.id) c = x.id;
  if (c) { await changer(l => Object.assign(l.find(x => x.id === c), { lid: S.id, lettre: { id: doc.id, nom: sans(doc.name) } })); toast(t('Lettre ajoutée à votre candidature.', 'Letter added to your application.'), false, voir()) }
}
/** `doc` : { id, name } dans la mémoire des créations. `pass` : appelé quand la personne vient de prendre le Pass. Rend vrai si une page ou une fenêtre s'est ouverte. */
export async function cv(S, doc, { pass } = {}) {
  const c = choix(); if (c === false) return false;
  const su = await connu(S), piece = { cv: { id: doc.id, nom: sans(doc.name) }, src: S.id };
  if (c === null) { proposer(su, piece, doc, pass); return true }
  // CV fait depuis une candidature : il la rejoint, avec son annonce
  const pour = (await lire()).find(x => cvId(x.id) === S.id);
  if (pour) { if (pour.etat === 'envoyer') await changer(l => { const x = l.find(x => x.id === pour.id); Object.assign(x, { cv: piece.cv, src: S.id, ad: x.ad || su.ad }) }); await range(doc); toast(t('Rangé avec votre candidature.', 'Filed with your application.'), false, voir()); return false }
  // même CV pour la même annonce : la candidature existe déjà, son CV est remplacé tant qu'il n'est pas parti
  if (su.ad) { const l = await lire(), deja = l.find(x => x.src === S.id && x.ad === su.ad); if (deja) { if (deja.etat === 'envoyer') await changer(l => { l.find(x => x.id === deja.id).cv = piece.cv }); return false } }
  if (su.ad && su.poste && su.boite) { await ajoute({ ...su, ...piece }); await range(doc); toast(t('Ajoutée à vos candidatures.', 'Added to your applications.'), false, voir()); return false }
  if (vus.has(S.id + su.ad)) return false; vus.add(S.id + su.ad);
  const f = champs(su), dj = deja(), d = fenetre(t('C’est pour quelle offre ?', 'Which job is it for?'), h('form', { noValidate: true, onsubmit: async e => { e.preventDefault(); const v = f.lire(); if (!v) return; d.close(); await ajoute({ ...su, ...v, ...piece, etat: dj.oui ? 'attente' : 'envoyer' }); toast(t('Ajoutée à vos candidatures.', 'Added to your applications.'), false, voir()) } }, h('p.su-s', t('Votre CV est téléchargé. On l’ajoute à vos candidatures.', 'Your resume is downloaded. Add it to your applications.')), f, dj, h('div.su-pile', h('button.su-b', { type: 'submit' }, t('Ajouter', 'Add')), bouton(t('Pas cette fois', 'Not this time'), () => d.close(), '.alt'))));
  return true;
}

const logo = () => h('a.su-logo', { href: ACCOUNT[L()], 'aria-label': t('Cutova, mes projets', 'Cutova, my projects'), html: '<svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><path d="M7 0h21L0 28V7a7 7 0 0 1 7-7Z" fill="var(--ink)"/><path d="M30 4v19a7 7 0 0 1-7 7H4Z" fill="var(--cut)"/></svg>cutova' });
/** Montrée une seule fois, en plein écran. Fermée sans répondre : c'est un refus. */
function proposer(su, piece, doc, pass) {
  let repondu = false; const sait = su.poste && su.boite, f = sait ? null : champs(su), dj = deja(), mini = h('img', { alt: '', hidden: true }), titre = h('b', su.poste || t('Votre candidature', 'Your application')), sous = h('span', su.boite || t('avec le CV que vous venez de faire', 'with the resume you just made'));
  if (f) { f.poste.addEventListener('input', () => { titre.textContent = f.poste.value.trim() || t('Votre candidature', 'Your application') }); f.boite.addEventListener('input', () => { sous.textContent = f.boite.value.trim() || t('avec le CV que vous venez de faire', 'with the resume you just made') }) }
  const image = () => C.lab.get(doc.id).then(x => { if (x?.thumb) { mini.src = x.thumb; mini.hidden = false; removeEventListener('lab', image) } }, () => { }); addEventListener('lab', image); image();
  const page = h('div.su-page'), h2 = h('h2', { tabIndex: -1 }, t('On suit vos candidatures pour vous ?', 'Shall we track your applications for you?'));
  const non = () => { repondu = true; choisir(false); d.close(); toast(t('C’est noté. Votre CV est rangé dans «\u00a0Mes projets\u00a0».', 'Noted. Your resume is filed in “My projects”.'), false, h('div.next', h('a', { href: ACCOUNT[L()] }, t('Voir', 'See')))) };
  const oui = async e => {
    e.preventDefault(); const v = f ? f.lire() : {}; if (!v) return; repondu = true; const x = { ...su, ...v, ...piece, etat: dj.oui ? 'attente' : 'envoyer' };
    await ajoute(x); await accepter(); await range(doc); const { access } = await import('./packs/pack.js'); await classe(x, await access('cv').catch(() => 'pay') === 'open');
  };
  const d = h('dialog.su-d.su-v', { 'aria-label': h2.textContent, onclose: () => { removeEventListener('lab', image); d.remove(); if (!repondu) { choisir(false) } } }, h('header', logo(), h('p.su-ok', ico('ok'), t('CV téléchargé', 'Resume downloaded'))), page);
  page.append(h('div.su-deux', h('form', { noValidate: true, onsubmit: e => { oui(e).catch(C.fail) } }, h2, h('p.su-s', t('L’annonce, votre CV et votre lettre restent ensemble. Vous savez où vous en êtes et qui relancer. C’est gratuit.', 'The ad, your resume and your letter stay together. You know where you stand and who to follow up with. It is free.')),
    f || h('div.su-res', h('b', su.poste), su.boite), dj, h('div.su-pile', h('button.su-b', { type: 'submit' }, t('Oui, suivre mes candidatures', 'Yes, track my applications')), bouton(t('Non merci', 'No thanks'), non, '.alt'))),
  h('aside.su-fil', { 'aria-label': t('Ce qui se passe ensuite', 'What happens next') }, h('div', h('h3', t('Aujourd’hui', 'Today')), h('div.su-lig', mini, h('p', titre, sous))), h('div', h('h3', t('Dans 10 jours', 'In 10 days')), h('p', t('Pas de réponse ? Votre suivi vous dit de relancer, avec un message déjà écrit.', 'No answer? Your list tells you to follow up, with a message ready to send.'))), h('div', h('h3', t('Chaque semaine', 'Every week')), h('p', t('Votre bilan : candidatures envoyées, réponses, entretiens.', 'Your report: applications sent, answers, interviews.'))))));
  /** Juste après l'accord. */
  async function classe(x, ouvert) {
    const fini = h('h2', { tabIndex: -1 }, t('C’est classé', 'It is filed')), suivi = h('a.su-b' + (ouvert ? '' : '.alt'), { href: SUIVI[L()] }, t('Voir mes candidatures', 'See my applications'));
    const go = bouton(t('Prendre le Pass', 'Get the Pass'), async () => { go.disabled = true; try { const { unlock } = await import('./packs/pack.js'); if (await unlock('cv', t('Le Pass crée le CV et la lettre à partir de l’annonce.', 'The Pass creates the resume and the letter from the ad.'))) { d.close(); toast(t('Votre Pass est ouvert. Collez une annonce pour commencer.', 'Your Pass is open. Paste a job ad to start.')); pass?.() } } catch (e) { C.fail(e) } go.disabled = false });
    const li = m => h('li', ico('ok'), m);
    page.replaceChildren(h('div.su-un', fini, h('p.su-s', t(`${x.poste}, ${x.boite}. Vous retrouvez tout dans «\u00a0Mes candidatures\u00a0».`, `${x.poste}, ${x.boite}. Find everything in “My applications”.`)),
      ouvert ? null : h('div.su-offre', h('h3', h('span', { html: PASS }), t('Allez plus vite pour la prochaine', 'Go faster for the next one')), h('p', t('Collez l’annonce : le CV et la lettre sont créés pour vous, puis classés ici.', 'Paste the ad: the resume and the letter are created for you, then filed here.')), h('ul', li(t('Un CV adapté à chaque offre', 'A resume tailored to each job')), li(t('La lettre de motivation avec', 'The cover letter with it')), li(t(`${prixPass(0)} une fois, pour 30 jours, sans abonnement`, `${prixPass(1)} once, for 30 days, no subscription`))), go),
      h('div.su-pile', suivi, h('button.su-l', { type: 'button', onclick: () => d.close() }, t('Revenir à mon CV', 'Back to my resume')))));
    d.setAttribute('aria-label', fini.textContent); page.scrollTop = 0; fini.focus({ preventScroll: true }); if (!ouvert) track({ type: 'offer_view', page: pageOf(location.pathname), tool: 'cv' });
  }
  document.querySelector('.toast')?.remove(); document.body.append(d); d.showModal(); h2.focus({ preventScroll: true });
}
