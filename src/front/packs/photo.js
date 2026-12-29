/** Pack Photo : l'objet détouré dans cinq décors, et le texte de l'annonce. Tout se dessine sur l'appareil ; seule l'annonce passe par l'IA, après un clic. */
import { me } from '../../core/cloud/api.ts';
import { btn, canvas, crop, debounce, fail, fit, flat, h, I, ibtn, icon, save, seg, select, t, text, toast, toBlob, work, zip } from '../core.js';
import { access, askAi, avecPrix, copie, ENLEVER, mark, nudge, option, packCard } from './pack.js';
import { DECORS, measure, personne, ready, render } from './photo-decors.js';
import './photo.css';

const names = () => ({ studio: t('Studio blanc', 'White studio'), sauge: t('Vert sauge', 'Sage green'), soleil: t('Soleil', 'Sunlight'), parquet: t('Parquet', 'Wood floor'), ville: t('Soir en ville', 'City evening') });
const SIZES = { v: [1600, 2000], l: [2000, 1500] };
const show = (c, s) => { c.width = s.width; c.height = s.height; c.getContext('2d').drawImage(s, 0, 0); s.width = 0 };

/** o : { root, side, stage, name, photo, cut }. `photo` : la toile de départ. `cut()` rend l'objet détouré, retouches comprises, à la taille de la photo. Rend { refresh, show } : `refresh` quand l'objet a pu changer, `show` après le premier téléchargement gratuit. */
export function photoPack({ root, side, stage, name, photo, cut }) {
  const N = names(), thumbs = DECORS.map(() => canvas(320, 400)), text0 = () => t('Le voici dans 5 décors. Touchez-les pour les voir en grand.', 'Here it is in 5 scenes. Tap one to see it larger.');
  let last, m, peek, ad, ai = true, page, vu = false, force = false, vus = 0;

  /* carte */
  const grid = h('div.ph-th', thumbs.map((c, i) => h('button', { type: 'button', 'aria-label': t('Voir en grand : ', 'See larger: ') + N[DECORS[i]], onclick: () => big(i).catch(fail) }, c)));
  const said = () => h('p.hint', t('Pour écrire le texte, votre photo sans son fond, en petit, est envoyée à une IA. Les décors se font sur votre appareil.', 'To write the text, a small copy of your photo without its background is sent to an AI. The scenes are made on your device.'));
  const card = packCard({ pack: 'photo', title: '', text: '', have: 0, total: 5, reason: t('Vos 5 photos en pleine qualité et le texte de votre annonce.', 'Your 5 photos in full quality and the text of your listing.'), go: ENLEVER, pic: () => copie(thumbs[vus]), onOpen: open }); card.hidden = true;
  const draw = () => {
    const seen = ad || peek;
    card.set({ have: seen ? 6 : 5, total: ai ? 6 : 5, title: seen ? t('Votre annonce est prête', 'Your listing is ready') : t('C’est un objet à vendre\u00a0?', 'Is it something to sell?'), text: seen ? t('5 photos, le titre et la description.', '5 photos, the title and the description.') : text0(),
      body: [grid, seen ? h('div.pk-ad', h('b', seen.titre), h('div.pk-fade', (seen.debut ?? seen.description) + (seen.debut ? '…' : ''))) : ai && [work(t('Écrire aussi mon annonce', 'Write my listing too'), write, '.alt'), said()]].flat() });
  };
  // repère sous la photo : la carte est plus bas, après les réglages
  const pile = [0, 2, 4].map(i => canvas(80, 100)), hint = h('button.ph-go', { type: 'button', hidden: true, onclick: () => card.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth', block: 'nearest' }) }, h('span', pile), t('À vendre ? Voyez-le dans 5 décors, avec son annonce.', 'Selling it? See it in 5 scenes, with its listing.'), h('i', { html: icon(I.d) }));
  // un portrait n'est pas à vendre : une simple ligne, à toucher si l'on s'est trompé
  const doubt = btn(t('C’est un objet à vendre\u00a0?', 'Is it something to sell?'), () => { force = true; doubt.hidden = true; last = null; refresh().catch(fail) }, '.alt.ph-q'); doubt.hidden = true;
  // à côté du téléchargement gratuit, dès que l'objet est reconnu
  const avec = option(t('Avec les 5 décors', 'With the 5 scenes'), t('Votre objet en situation, et le texte de l’annonce.', 'Your item in real settings, and the listing text.'), () => { vu = true; last = null; refresh(true).then(() => hint.click()).catch(fail) }); avec.hidden = true;
  side.append(avec, card, doubt); stage.append(hint); draw(); me().then(a => { if (a?.ai === false) { ai = false; draw() } });

  const refresh = async direct => {
    const c = cut(); if (c === last) return; last = c; m = measure(c, photo); const non = !!m && !force && personne(m.cut); avec.hidden = vu || !m || non; if (!vu) return; doubt.hidden = !non; card.hidden = hint.hidden = !m || non; if (!m || non) return;
    for (let i = 0; i < DECORS.length; i++) { const s = await render(m, DECORS[i], 320, 400); if (c !== last) return; if (i % 2 === 0) pile[i / 2].getContext('2d').drawImage(s, 0, 0, 80, 100); show(thumbs[i], page ? s : mark(s)) }
    await page?.paint(); if (!page && !direct) nudge({ id: 'photo', pack: 'photo', card, title: t('C’est un objet à vendre\u00a0?', 'Is it something to sell?'), text: ai ? t('Le voici dans 5 décors, avec le titre et la description de l’annonce.', 'Here it is in 5 scenes, with a title and description for the listing.') : text0(), pics: pile.map(copie), go: t('Voir les 5 décors', 'See the 5 scenes'), act: () => hint.click() });
  }, later = debounce(() => refresh().catch(e => { last = null; console.warn('pack', e) }), 400);

  /** Un décor en grand, avec la marque « Aperçu ». */
  async function big(i) {
    const libre = await access('photo') === 'open';
    const c = canvas(1000, 1250), cap = h('b', { 'aria-live': 'polite' }), go = async d => { i = (i + d + DECORS.length) % DECORS.length; const n = i, r = await render(m, DECORS[n], 1000, 1250), s = libre ? r : mark(r); vus = n; if (n === i) { show(c, s); cap.textContent = N[DECORS[n]] } };
    const move = d => go(d).catch(fail), d = h('dialog.ph-big', { 'aria-label': t('Décor en grand', 'Larger view'), onclose: () => d.remove(), onclick: e => { if (e.target === d) d.close() }, onkeydown: e => { const s = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (s) move(s) } }, c, h('div.row', ibtn(I.left, t('Décor précédent', 'Previous scene'), () => move(-1)), ibtn(I.right, t('Décor suivant', 'Next scene'), () => move(1)), cap, ibtn(I.x, t('Fermer', 'Close'), () => d.close())), btn(libre ? t('Ouvrir mes fichiers', 'Open my files') : avecPrix(ENLEVER), () => { d.close(); card.ouvrir() }, '.main'));
    await go(0); document.body.append(d); d.showModal();
  }

  /** Demande le texte : objet seul, sur blanc, 768 px au plus. Une toile réencodée ne garde aucune donnée de la photo d'origine. */
  async function write() {
    await refresh(); const e = Math.max(m.w, m.h) * .04, small = fit(flat(crop(m.cut, { x: Math.max(0, m.x - e), y: Math.max(0, m.y - e), w: m.w + 2 * e, h: m.h + 2 * e })), 768);
    const r = await askAi('photo', { image: small.toDataURL('image/jpeg', .85).split(',')[1], ...peek }); if (!r) return;
    if (r.full) { ad = r.result; page?.words() } else peek = r.result; draw();
  }

  /* pack ouvert : photos en pleine qualité et texte à finir */
  async function open() { if (!page) root.append((page = opened()).el); page.el.focus({ preventScroll: true }); page.el.scrollIntoView({ block: 'start' }); await page.paint(); if (!ad && peek) await page.ask.run() }
  function opened() {
    let shape = 'v'; const views = DECORS.map(() => canvas(4, 5)), file = i => `${name} ${N[DECORS[i]]}.jpg`, jpg = async i => { await refresh(); const c = await render(m, DECORS[i], ...SIZES[shape]), b = await toBlob(c, 'image/jpeg', .93); c.width = 0; return b };
    const paint = async () => { const s = shape, now = m; for (let i = 0; i < DECORS.length; i++) { const c = await render(m, DECORS[i], ...SIZES[s].map(v => v * .4)); if (s !== shape || now !== m) return; show(views[i], c) } };
    const all = work(t('Télécharger les 5 photos', 'Download all 5 photos'), async () => { const l = []; for (let i = 0; i < DECORS.length; i++) l.push([file(i), await jpg(i)]); await save(await zip(l), `${name} ${t('5 photos', '5 photos')}.zip`) }, '.wide');
    const ask = work(t('Écrire mon annonce', 'Write my listing'), write, '.wide'), right = h('div'), head = h('h2');
    const words = () => { head.textContent = ad ? t('Votre annonce, prête à relire', 'Your listing, ready to check') : t('Vos 5 photos sont prêtes', 'Your 5 photos are ready'); right.replaceChildren(...ad ? editor(ad) : ai ? [h('h3', t('Le texte', 'The text')), ask, said()] : []) };
    const el = h('section.ph', { tabIndex: -1, 'aria-label': t('Vos photos et votre annonce', 'Your photos and listing') }, head,
      h('div', seg(t('Format des photos', 'Photo format'), [['v', 'Vinted (4:5)'], ['l', 'Leboncoin (4:3)']], shape, v => { shape = v; paint().catch(fail) }), h('div.ph-im', views.map((c, i) => { c.setAttribute('role', 'img'); c.setAttribute('aria-label', N[DECORS[i]]); return h('figure', c, h('figcaption', N[DECORS[i]], ibtn(I.down, t('Télécharger : ', 'Download: ') + N[DECORS[i]], () => jpg(i).then(b => save(b, file(i))).catch(fail)))) })), all), right);
    words(); return { el, paint, words, ask };
  }
  later();
  return { refresh: later, show() { if (!vu) { vu = true; last = null; later() } } };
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
