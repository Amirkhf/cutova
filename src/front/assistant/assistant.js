/** Assistant du Pass, côté page : la demande, le résultat et les demandes gardées sur l'appareil. */
import { masquer } from '../../core/redact.ts';
import { me } from '../../core/cloud/api.ts';
import * as C from '../core.js';
import { btn, canvas, fail, fit, h, I, ibtn, save, t, toCanvas, work } from '../core.js';
import { nm, TOOLS, tool, url } from '../views.js';
import { access, askAi, avecPrix, copie, ENLEVER, mark, unlock } from '../packs/pack.js';
import { champs, DESIGNS, faire, modeles, NOMS, ouvrir, photo, pourPhoto, remplir, styles, textes } from './faire.js';
import { REPONSES } from './exemples.js';
import { SORTES } from './page.js';

const L = C.lang() ? 1 : 0, CLE = 'cutova-assistant', RAISON = t('L’assistant fait partie du Pass, avec tout le reste.', 'The assistant is part of the Pass, with everything else.');
const calme = () => matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth';
export function initAssistant() {
  const $ = i => document.getElementById(i), zone = $('dq'), rendu = $('rendu'), jointe = $('jointe'), envoyer = $('envoyer');
  let image = null, tour = 0, passe = [], ia = true;
  const grandir = () => { zone.style.height = 'auto'; zone.style.height = Math.min(260, zone.scrollHeight) + 'px' }, dit = m => rendu.replaceChildren(h('p.as-m', m)); zone.oninput = grandir;

  /* photo jointe */
  const poserImage = c => { image = c; jointe.hidden = !c; if (c) { const v = fit(c, 120); v.setAttribute('role', 'img'); v.setAttribute('aria-label', t('Photo jointe', 'Attached photo')); jointe.replaceChildren(v, ibtn(I.x, t('Retirer la photo', 'Remove the photo'), () => poserImage(null))) } };
  const prendre = async f => { if (!f) return; try { poserImage(await toCanvas(f, 3000)) } catch (e) { fail(e) } };
  $('joindre').onclick = async () => prendre((await C.pick('image/*,.heic,.heif'))[0]);
  const forme = $('demande'); forme.ondragover = e => e.preventDefault(); forme.ondrop = e => { e.preventDefault(); prendre([...e.dataTransfer.files].find(f => /^image/.test(f.type) || /\.hei[cf]$/i.test(f.name))) };

  const attendre = m => { rendu.replaceChildren(h('div.as-w', h('i'), h('p', { role: 'status' }, m))); rendu.scrollIntoView({ behavior: calme(), block: 'center' }) };
  /** Une demande nouvelle, ou une correction (`suite` : la création à reprendre ; `autre` : seulement un autre modèle). */
  async function demander(demande, suite, autre) {
    demande = demande.trim(); if (demande.length < 6 && !(image && demande)) { zone.focus(); return C.toast(t('Dites en quelques mots ce que vous voulez.', 'Say in a few words what you want.')) }
    const moi = ++tour, cliche = image; envoyer.disabled = true;
    try {
      if (pourPhoto(demande)) { if (!cliche) { const [f] = await C.pick('image/*,.heic,.heif'); if (!f) return; await prendre(f); if (!image) return } return await montrerPhoto(demande, image, moi) }
      if (!ia) return dit(t('L’écriture par IA ouvre bientôt. En attendant, essayez une photo ou un exemple ci-dessous.', 'AI writing opens soon. Meanwhile, try a photo or an example below.'));
      if (await access('assistant') !== 'open' && !await unlock('assistant', RAISON, exemplePic)) return;
      attendre(t('Je prépare votre document…', 'Preparing your document…'));
      const cache = masquer(demande, !!L), n = autre ? (suite.n || 0) + 1 : suite?.n || 0, tout = [...suite?.avant || [], suite?.demande].filter(Boolean).join(' ') + ' ' + demande, choisi = {}, M = {};
      await Promise.all(DESIGNS.map(async k => { const l = modeles(k, tout); choisi[k] = l[n % l.length]; M[k] = await textes(k, choisi[k]) }));
      const a = await askAi('assistant', { demande: cache.texte, avant: suite ? [...suite.avant || [], masquer(suite.demande, !!L).texte].slice(-5) : [], photo: !!cliche, modeles: M, outils: TOOLS.map(x => x[3]) }); if (moi !== tour) return; if (!a?.full) return dit(''); const b = a.result;
      if (b.type === 'refus') return dit(t('Je ne peux pas faire cette demande. Essayez autre chose.', 'I can’t do this one. Try something else.'));
      if (b.type === 'question') { dit(b.message); zone.value = demande + ' '; return zone.focus() }
      if (b.type === 'outil') { const o = tool(b.outil); return rendu.replaceChildren(h('div.as-m', h('p', b.message), h('a.pill', { href: url(o, L) }, `${t('Ouvrir :', 'Open:')} ${nm(o, L)}`))) }
      if (b.type === 'photo') { if (!cliche) { dit(t('Ajoutez d’abord votre photo, puis envoyez.', 'Add your photo first, then send.')); zone.value = demande; return } return await montrerPhoto(demande, cliche, moi, b.fond) }
      const x = { id: String(Date.now()), demande, avant: suite ? [...suite.avant || [], suite.demande] : [], n, brut: b, modele: choisi[b.type], valeurs: { ...suite?.valeurs, ...cache.valeurs }, photo: cliche }; await montrer(x, moi); garder(x); zone.value = ''; grandir();
    } catch (e) { rendu.replaceChildren(); fail(e) } finally { envoyer.disabled = false }
  }

  /** Image d'un exemple, pour la fenêtre du Pass. */
  const exemplePic = async () => { const i = new Image(); i.src = `/app/assistant/${L ? 'en-' : ''}rapport.webp`; await i.decode(); return i };
  const pile = (vues, libre, damier) => h('div.as-v' + (damier ? '.chk' : ''), { 'data-n': vues.length }, vues.map((c, i) => { const v = libre ? copie(c) : mark(copie(c)); v.setAttribute('role', 'img'); v.setAttribute('aria-label', `${t('Page', 'Page')} ${i + 1}`); return v }));
  const telecharger = r => r.fichiers.map(([n, f], i) => work(`${i ? '' : t('Télécharger en ', 'Download as ')}${n}`, async () => { const [b, nom] = await f(); await save(b, nom, { tool: r.outil, state: r.etat || null, thumb: r.vues[0], quiet: true }) }, i ? '.alt' : ''));

  async function montrerPhoto(demande, toile, moi, fond) {
    attendre(t('Je prépare votre photo. Elle reste sur votre appareil.', 'Preparing your photo. It stays on your device.')); const r = await photo(toile, demande, fond); if (moi !== tour) return;
    const dessin = async () => { const libre = r.damier || await access('photo') === 'open' || await access('assistant') === 'open'; rendu.replaceChildren(h('article.as-r', pile(r.vues, libre, r.damier), h('div', h('p.as-d', demande), h('h2', { tabIndex: -1 }, t('Votre photo est prête', 'Your photo is ready')), h('div.as-a', libre ? telecharger(r) : [work(avecPrix(ENLEVER), async () => { if (await unlock('assistant', RAISON, () => copie(mark(copie(r.vues[0]))))) await dessin() })]), h('p.hint', t('Un autre fond ? Écrivez-le au-dessus : « sur du bois », « portrait pour LinkedIn ».', 'Another background? Type it above: “on wood”, “portrait for LinkedIn”.'))))) };
    await dessin(); voir();
  }
  const voir = () => { rendu.scrollIntoView({ behavior: calme(), block: 'start' }); rendu.querySelector('h2')?.focus({ preventScroll: true }) };

  /** Le document, ses champs à compléter, et de quoi le corriger. `x.exemple` : montré à tous, avec filigrane sans le Pass. */
  async function montrer(x, moi) {
    const libre = await access('assistant') === 'open', b = remplir(x.brut, x.valeurs || {}); const r = await faire(b, x); if (moi !== tour) return;
    const trous = champs([x.brut, r.plus]).filter(c => !(c in (x.valeurs || {}))).slice(0, 12), nb = DESIGNS.includes(b.type) ? modeles(b.type, [...x.avant || [], x.demande].join(' ')).length : styles(b, x.demande);
    const refaire = async () => { const m = ++tour; await montrer(x, m); if (!x.exemple) garder(x) }, acheter = work(avecPrix(ENLEVER), async () => { if (await unlock('assistant', RAISON, () => mark(copie(r.vues[0])))) await refaire() });
    const form = trous.length > 0 && libre && h('form.as-c', { onsubmit: e => { e.preventDefault(); const v = Object.fromEntries([...new FormData(e.currentTarget)].map(([k, s]) => [k, s.trim().replace(/[[\]]/g, '')]).filter(s => s[1])); if (!Object.keys(v).length) return; x.valeurs = { ...x.valeurs, ...v }; refaire().catch(fail) } }, h('h3', t('À compléter', 'To fill in')), trous.map(c => h('label', h('span', c[0].toUpperCase() + c.slice(1)), h('input', { name: c, maxLength: 160, autocomplete: 'off' }))), h('button.pill.alt', t('Mettre dans le document', 'Put in the document')));
    const corr = h('input', { 'aria-label': t('Demander un changement', 'Ask for a change'), placeholder: t('« Plus court », « ajoute mon prix »…', '“Shorter”, “add my price”…'), maxLength: 600 });
    const suite = libre && !x.exemple && h('form.as-s', { onsubmit: e => { e.preventDefault(); if (corr.value.trim()) demander(corr.value, x) } }, corr, h('button.pill.alt', t('Changer', 'Change')));
    const style = libre && nb > 1 && !(x.exemple && DESIGNS.includes(b.type)) && work(t('Essayer un autre style', 'Try another style'), async () => { if (DESIGNS.includes(b.type)) return demander(x.demande, { ...x, demande: '', avant: x.avant }, true); x.n = (x.n || 0) + 1; await refaire() }, '.alt');
    rendu.replaceChildren(h('article.as-r', pile(r.vues, libre), h('div', h('p.as-d', x.demande), h('h2', { tabIndex: -1 }, r.nom), h('p', b.message), h('div.as-a', libre ? [...telecharger(r), work(t('Modifier', 'Edit'), () => ouvrir(r), '.alt'), style] : acheter), form, suite,
      h('p.hint', libre ? t('L’IA peut se tromper. Relisez avant d’envoyer ou d’imprimer.', 'AI can be wrong. Read it before you send or print.') : t('Exemple. Avec le Pass, l’assistant écrit le vôtre. Payé une seule fois, sans abonnement.', 'Example. With the Pass, the assistant writes yours. Paid once, no subscription.')))));
    voir();
  }

  /* demandes gardées sur l'appareil */
  const garder = ({ photo: p, ...x }) => { passe = [x, ...passe.filter(y => y.id !== x.id)].slice(0, 12); C.kv.put(CLE, passe); dessinerPasse() };
  const dessinerPasse = () => { $('passe').hidden = !passe.length; const N = NOMS(); $('passe').lastElementChild.replaceChildren(...passe.map(x => h('span', h('button', { type: 'button', onclick: () => { attendre(t('J’ouvre votre document…', 'Opening your document…')); montrer(x, ++tour).catch(fail) } }, h('small', N[x.brut.type]), x.demande), ibtn(I.x, t('Oublier : ', 'Forget: ') + x.demande, () => { passe = passe.filter(y => y !== x); C.kv.put(CLE, passe); dessinerPasse() })))) };
  C.kv.get(CLE).then(l => { if (Array.isArray(l)) { passe = l; dessinerPasse() } });

  /* départs tout prêts et exemples */
  for (const b of document.querySelectorAll('[data-k]')) b.onclick = () => { const s = SORTES.find(x => x[0] === b.dataset.k); zone.value = s[2][L]; grandir(); zone.focus(); zone.setSelectionRange(zone.value.length, zone.value.length); if (s[0] === 'photo' && !image) $('joindre').click() };
  for (const b of document.querySelectorAll('[data-ex]')) b.onclick = async () => {
    const k = b.dataset.ex, s = SORTES.find(x => x[0] === k), moi = ++tour; try { if (k === 'photo') { const [f] = await C.sample('product.webp')(); return await montrerPhoto(s[3][L], await toCanvas(f), moi) } attendre(t('J’ouvre l’exemple…', 'Opening the example…')); const r = REPONSES()[k]; await montrer({ exemple: true, demande: s[3][L], brut: r, modele: r.modele, valeurs: {} }, moi) } catch (e) { rendu.replaceChildren(); fail(e) }
  };
  forme.onsubmit = e => { e.preventDefault(); demander(zone.value) }; zone.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); demander(zone.value) } };
  const q = new URLSearchParams(location.search).get('demande'); if (q) { zone.value = q.slice(0, 1500); grandir(); zone.focus() } else if (matchMedia('(pointer:fine)').matches) zone.focus({ preventScroll: true });
  me().then(a => { ia = a?.ai !== false; if (!ia) forme.after(h('p.as-n', t('L’écriture par IA ouvre bientôt. Les photos et les exemples marchent déjà.', 'AI writing opens soon. Photos and examples already work.'))) });
}
