/** Pack Photo : l'objet détouré dans neuf décors, avec le texte de l'annonce, ou la personne en portrait de photographe. Tout se dessine sur l'appareil ; seule l'annonce passe par l'IA, après un clic. */
import { me } from '../../core/cloud/api.ts';
import { btn, canvas, crop, debounce, fail, fit, flat, h, I, ibtn, save, seg, select, t, text, toast, toBlob, work, zip } from '../core.js';
import { PASS } from '../views.js';
import { access, askAi, avecPrix, copie, cout, ENLEVER, mark, nudge, packCard } from './pack.js';
import { DECORS, measure, personne, render } from './photo-decors.js';
import { portrait, PORTRAITS, rond } from './photo-portraits.js';
import './photo.css';

const show = (c, s) => { c.width = s.width; c.height = s.height; c.getContext('2d').drawImage(s, 0, 0); s.width = 0 };
/** Les deux sortes de photos. `v` : les décors ; `dessin` : comment ils se dessinent ; `tailles` : [nom, largeur, hauteur, en rond]. */
const SORTES = () => ({
  objet: { l: DECORS, dessin: render, n: { studio: t('Studio blanc', 'White studio'), sauge: t('Vert sauge', 'Sage green'), soleil: t('Soleil', 'Sunlight'), parquet: t('Parquet', 'Wood floor'), marbre: t('Marbre', 'Marble'), rose: t('Rose poudré', 'Dusty pink'), feuillage: t('Feuillage', 'Foliage'), beton: t('Béton', 'Concrete'), ville: t('Soir en ville', 'City evening') },
    tailles: { v: ['Vinted (4:5)', 1600, 2000], l: ['Leboncoin (4:3)', 2000, 1500], c: [t('Carré', 'Square'), 1600, 1600] }, mot: t('Vos photos de vente sont prêtes', 'Your selling photos are ready'), dit: t('9 décors en pleine qualité, aux formats Vinted et Leboncoin.', '9 scenes in full quality, sized for Vinted and other marketplaces.') },
  portrait: { l: PORTRAITS, dessin: portrait, n: { studio: t('Studio gris', 'Grey studio'), bureau: t('Bureau', 'Office'), bleu: t('Bleu nuit', 'Night blue'), creme: t('Crème', 'Cream'), jardin: t('Jardin', 'Garden'), noir: t('Noir et blanc', 'Black and white'), corail: t('Corail', 'Coral'), soir: t('Lumières du soir', 'Evening lights') },
    tailles: { c: ['LinkedIn', 1600, 1600], v: [t('CV (4:5)', 'Resume (4:5)'), 1600, 2000], r: [t('Profil rond', 'Round profile'), 1200, 1200, 1] }, mot: t('Vos portraits pro sont prêts', 'Your pro portraits are ready'), dit: t('8 fonds de photographe, pour LinkedIn, votre CV et vos profils.', '8 photographer backdrops, for LinkedIn, your resume and your profiles.') },
});

/** o : { root, side, stage, view, name, photo, cut }. `photo` : la toile de départ ; `view` : la photo gratuite à l'écran. `cut()` rend le sujet détouré, retouches comprises, à la taille de la photo. Rend { refresh, show } : `refresh` quand le sujet a pu changer, `show` après le premier téléchargement gratuit. */
export function photoPack({ root, side, stage, view, name, photo, cut }) {
  const T = SORTES(), vig = {}; let quoi = 'objet', sur = false, last, m, peek, ad, ai = true, page, ici = -1, ouvert = false, offert = false, tour = 0;
  const K = () => T[quoi], nb = () => K().l.length, nomDe = i => K().n[K().l[i]];

  /* bande sous la photo : le résultat gratuit, puis chaque décor */
  const petit = canvas(160, 200), gratuit = h('button.ph-c', { type: 'button', 'aria-pressed': 'true', onclick: () => choisir(-1) }, h('span.chk', petit), t('Sans fond', 'No background')), rang = h('div.ph-r'), choix = h('div.ph-s');
  const grande = canvas(4, 5), titre = h('b', { 'aria-live': 'polite' }), agir = h('button.pill.main', { type: 'button', onclick: () => (ouvert ? telecharger() : card.ouvrir()).catch?.(fail) }), sous = h('small'), vue = h('div.ph-v', { hidden: true }, grande, h('div.ph-a', h('div', titre, sous), agir)), bande = h('section.ph-b', { hidden: true, 'aria-label': t('Décors', 'Scenes') }, choix, rang);
  stage.append(vue, bande);
  const dessinerBande = () => {
    choix.replaceChildren(h('b', h('span.pk-s', { html: PASS }), quoi === 'portrait' ? t('Portrait pro', 'Pro portrait') : t('Photo de vente', 'Selling photo')), h('button.ph-q', { type: 'button', onclick: () => { sur = true; quoi = quoi === 'objet' ? 'portrait' : 'objet'; last = null; choisir(-1); refresh().catch(fail) } }, quoi === 'portrait' ? t('C’est un objet à vendre\u00a0?', 'Is it something to sell?') : t('C’est une personne\u00a0?', 'Is it a person?')));
    vig[quoi] ||= K().l.map(() => canvas(160, 200)); rang.replaceChildren(gratuit, ...vig[quoi].map((c, i) => h('button.ph-c', { type: 'button', 'aria-label': t('Voir en grand : ', 'See larger: ') + nomDe(i), 'aria-pressed': 'false', onclick: () => choisir(i).catch(fail) }, h('span', c), nomDe(i))));
  };
  /** Montre un décor à la place de la photo gratuite ; -1 y revient. */
  async function choisir(i) {
    const moi = ++tour; [...rang.children].forEach((b, n) => b.setAttribute('aria-pressed', String(n === i + 1))); if (i < 0) { ici = -1; vue.hidden = true; view.hidden = false; return }
    ouvert = await access('photo') === 'open'; const r = await K().dessin(m, K().l[i], 1000, 1250); if (moi !== tour) return;
    ici = i; titre.textContent = nomDe(i); agir.textContent = ouvert ? t('Télécharger cette photo', 'Download this photo') : avecPrix(ENLEVER); sous.textContent = ouvert ? K().dit : cout(); show(grande, ouvert ? r : mark(r)); view.hidden = true; vue.hidden = false; rang.children[i + 1].scrollIntoView({ block: 'nearest', inline: 'nearest' }); formats();
  }
  // toucher un réglage ramène à la photo que l'on règle
  side.addEventListener('pointerdown', e => { if (ici >= 0 && !e.target.closest('.pk')) choisir(-1) });
  const telecharger = async () => { const [, W, H] = Object.values(K().tailles)[0]; await save(await toBlob(await K().dessin(m, K().l[ici], W, H), 'image/jpeg', .93), `${name} ${nomDe(ici)}.jpg`) };

  /* carte */
  const said = () => h('p.hint', t('Pour écrire le texte, votre photo sans son fond, en petit, est envoyée à l’IA de DeepSeek, en Chine. Les décors se font sur votre appareil.', 'To write the text, a small copy of your photo without its background is sent to DeepSeek’s AI, in China. The scenes are made on your device.'));
  const card = packCard({ pack: 'photo', title: '', text: '', have: 0, total: 9, reason: t('Vos photos en pleine qualité, sans filigrane.', 'Your photos in full quality, with no watermark.'), go: ENLEVER, pic: () => copie(ici < 0 ? vig[quoi][1] : grande), onOpen: open }); card.hidden = true;
  const trois = h('div.ph-f', { 'aria-hidden': 'true' });
  /** Les trois formats d'un portrait, comme ils seront vus. */
  async function formats() { if (quoi !== 'portrait' || !m) return; const id = K().l[Math.max(ici, 0)], a = rond(await portrait(m, id, 200, 200)), b = await portrait(m, id, 200, 200), c = await portrait(m, id, 176, 220); trois.replaceChildren(...[[a, t('Profil', 'Profile')], [b, 'LinkedIn'], [c, 'CV']].map(([x, n]) => h('figure', ouvert ? x : mark(x), h('figcaption', n)))) }
  const draw = () => {
    const seen = quoi === 'objet' && (ad || peek), plus = quoi === 'objet' && ai ? 1 : 0;
    card.set({ have: nb() + (seen ? 1 : 0), total: nb() + plus, title: seen ? t('Votre annonce est prête', 'Your listing is ready') : K().mot, text: seen ? t('9 photos, le titre et la description.', '9 photos, the title and the description.') : K().dit,
      body: [quoi === 'portrait' ? trois : seen ? h('div.pk-ad', h('b', seen.titre), h('div.pk-fade', (seen.debut ?? seen.description) + (seen.debut ? '…' : ''))) : ai && [work(t('Écrire aussi mon annonce', 'Write my listing too'), write, '.alt'), said()]].flat() });
  };
  side.append(card); me().then(a => { if (a?.ai === false) { ai = false; if (m) draw() } });

  const refresh = async () => {
    const c = cut(); if (c === last) return; last = c; m = measure(c, photo); card.hidden = bande.hidden = !m; if (!m) return choisir(-1);
    if (!sur) quoi = personne(m.cut) ? 'portrait' : 'objet'; dessinerBande(); draw(); const s = fit(m.cut, 200), k = Math.min(160 / s.width, 200 / s.height), x = petit.getContext('2d'); x.clearRect(0, 0, 160, 200); x.drawImage(s, (160 - s.width * k) / 2, (200 - s.height * k) / 2, s.width * k, s.height * k);
    ouvert = await access('photo') === 'open'; const V = vig[quoi]; for (let i = 0; i < nb(); i++) { const s = await K().dessin(m, K().l[i], 320, 400); if (c !== last || V !== vig[quoi]) return; show(V[i], s) }
    if (ici >= 0) await choisir(ici); else await formats(); await page?.paint(); if (offert && !page) proposer();
  }, later = debounce(() => refresh().catch(e => { last = null; console.warn('pack', e) }), 400);
  const proposer = () => nudge({ id: 'photo', pack: 'photo', card: [card, vue], title: quoi === 'portrait' ? t('Et en portrait pro\u00a0?', 'How about a pro portrait?') : t('C’est un objet à vendre\u00a0?', 'Is it something to sell?'), text: K().dit, pics: vig[quoi].slice(1, 4).map(c => mark(copie(c))), go: t('Voir en grand', 'See it larger'), act: () => { choisir(1).then(() => vue.scrollIntoView({ block: 'center' })).catch(fail) } });

  /** Demande le texte : objet seul, sur blanc, 768 px au plus. Une toile réencodée ne garde aucune donnée de la photo d'origine. */
  async function write() {
    await refresh(); const e = Math.max(m.w, m.h) * .04, small = fit(flat(crop(m.cut, { x: Math.max(0, m.x - e), y: Math.max(0, m.y - e), w: m.w + 2 * e, h: m.h + 2 * e })), 768);
    const r = await askAi('photo', { image: small.toDataURL('image/jpeg', .85).split(',')[1], ...peek }); if (!r) return;
    if (r.full) { ad = r.result; page?.words() } else peek = r.result; draw();
  }

  /* pack ouvert : photos en pleine qualité et texte à finir */
  async function open() { ouvert = true; if (page && page.q !== quoi) { page.el.remove(); page = null } if (!page) root.append((page = opened()).el); if (ici >= 0) await choisir(ici); await formats(); page.el.focus({ preventScroll: true }); page.el.scrollIntoView({ block: 'start' }); await page.paint(); if (!ad && peek && quoi === 'objet') await page.ask.run() }
  function opened() {
    const q = quoi, D = T[q]; let shape = Object.keys(D.tailles)[0]; const taille = () => D.tailles[shape], views = D.l.map(() => canvas(4, 5)), n = i => D.n[D.l[i]], file = i => `${name} ${n(i)}.${taille()[3] ? 'png' : 'jpg'}`;
    const faire = async (i, z = 1) => { const [, W, H, r] = taille(), c = await D.dessin(m, D.l[i], Math.round(W * z), Math.round(H * z)); return r ? rond(c) : c }, fichier = async i => { const c = await faire(i), b = await toBlob(c, taille()[3] ? 'image/png' : 'image/jpeg', .93); c.width = 0; return b };
    const paint = async () => { const s = shape, now = m; for (let i = 0; i < D.l.length; i++) { const c = await faire(i, .4); if (s !== shape || now !== m) return; show(views[i], c) } };
    const nb = D.l.length, all = work(t(`Télécharger les ${nb} photos`, `Download all ${nb} photos`), async () => { const l = []; for (let i = 0; i < nb; i++) l.push([file(i), await fichier(i)]); await save(await zip(l), `${name} ${nb} photos.zip`) }, '.wide');
    const ask = work(t('Écrire mon annonce', 'Write my listing'), write, '.wide'), right = h('div'), head = h('h2');
    const words = () => { head.textContent = ad ? t('Votre annonce, prête à relire', 'Your listing, ready to check') : D.mot; right.replaceChildren(...q === 'portrait' ? [] : ad ? editor(ad) : ai ? [h('h3', t('Le texte', 'The text')), ask, said()] : []) };
    const el = h('section.ph' + (q === 'portrait' ? '.seul' : ''), { tabIndex: -1, 'aria-label': t('Vos photos', 'Your photos') }, head,
      h('div', seg(t('Format des photos', 'Photo format'), Object.entries(D.tailles).map(([k, v]) => [k, v[0]]), shape, v => { shape = v; paint().catch(fail) }), h('div.ph-im', views.map((c, i) => { c.setAttribute('role', 'img'); c.setAttribute('aria-label', n(i)); return h('figure', c, h('figcaption', n(i), ibtn(I.down, t('Télécharger : ', 'Download: ') + n(i), () => fichier(i).then(b => save(b, file(i))).catch(fail)))) })), all), right);
    words(); return { el, paint, words, ask, q };
  }
  later();
  return { refresh: () => { if (ici >= 0 && cut() === last) choisir(-1); else later() }, show() { if (!offert) { offert = true; if (last) proposer() } } };
}

/** Titre et description à relire. Ce que la photo ne dit pas (taille, état, marque ou matière incertaine) est demandé, jamais deviné. */
function editor(ad) {
  const title = text(t('Titre', 'Title'), ad.titre), body = text(t('Description', 'Description'), ad.description, null, { rows: 11 }), area = body.input, mine = [];
  // chaque réponse tient sur une ligne « Nom : valeur », mise à jour sans toucher au reste
  const line = label => { mine.push(label); return v => { const rx = new RegExp(`\\n*^${label} ?: .*$`, 'm'), now = v.trim() && `${label}${t(' : ', ': ')}${v.trim()}`, at = area.value.match(rx); if (at) area.value = now ? area.value.replace(new RegExp(`^${label} ?: .*$`, 'm'), () => now) : area.value.replace(rx, ''); else if (now) { const s = area.value.trimEnd(), tail = s.split('\n').pop(); area.value = s + (mine.some(l => tail.startsWith(l)) ? '\n' : '\n\n') + now } } };
  const [size, ph] = { chaussures: [t('Pointure', 'Shoe size'), '40'], vetement: [t('Taille', 'Size'), 'M'] }[ad.categorie] || ['Dimensions', '30 × 20 cm'], state = t('État', 'Condition');
  const doubts = ad.incertain.map(({ quoi, peut_etre: p }) => { const l = { marque: t('Marque', 'Brand'), matiere: t('Matière', 'Material') }[quoi]; return text(l, '', line(l), { ph: p ? `${p} ?` : '' }) });
  const copy = (f, label) => btn(label, async () => { try { await navigator.clipboard.writeText(f.input.value); toast(t('Copié.', 'Copied.')) } catch { f.input.select(); toast(t('Texte sélectionné : copiez-le.', 'Text selected: copy it.')) } }, '.alt');
  return [h('h3', t('Le texte', 'The text')), h('div.ph-two', text(size, '', line(size), { ph }), select(state, [['', t('À choisir', 'Choose')], ...[t('Neuf avec étiquette', 'New with tag'), t('Neuf sans étiquette', 'New without tag'), t('Très bon état', 'Very good'), t('Bon état', 'Good'), t('Satisfaisant', 'Fair')].map(x => [x.toLowerCase(), x])], '', line(state)), doubts),
    doubts.length > 0 && h('p.hint', t('À vérifier par vous : la photo ne suffit pas pour en être sûr. Laissez vide si vous ne savez pas.', 'Please check: the photo is not enough to be sure. Leave it empty if you don’t know.')), title, copy(title, t('Copier le titre', 'Copy the title')), body, copy(body, t('Copier la description', 'Copy the description')), h('p.hint', t('Relisez avant de publier : l’IA peut se tromper.', 'Read it before posting: AI can make mistakes.'))].filter(Boolean);
}
