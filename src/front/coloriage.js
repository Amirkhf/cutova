/** Outil « Photo à colorier » : une page gratuite par photo, et le cahier entier avec le Pass. Tout se fait sur l'appareil. */
import * as C from './core.js';
import { again, one } from './photo.js';
import { mark, packCard } from './packs/pack.js';
import { traits } from './traits.js';
const { h, t, seg, range, text, group, work, btn, canvas, fit, toCanvas, toBlob, save, base, layout, debounce } = C, MAX = 12, COTE = 1400;
const SIGMA = { fin: 1.5, moyen: 2.4, gros: 4 };

function dessine(src, o) {
  const s = C.flat(fit(src, COTE)), x = s.getContext('2d'), im = x.getImageData(0, 0, s.width, s.height), d = im.data, g = new Float32Array(d.length / 4);
  for (let i = 0; i < g.length; i++) g[i] = d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11;
  const r = traits(g, s.width, s.height, { sigma: SIGMA[o.trait] * Math.max(s.width, s.height) / COTE, force: o.force / 100 });
  for (let i = 0; i < r.length; i++) d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = r[i]; x.putImageData(im, 0, 0); return s;
}
/** « Le cahier de Zoé », « d’Amir ». */
export const titre = n => { n = n.trim(); return C.lang() ? (n ? `${n}’s coloring book` : 'My coloring book') : n ? `Le cahier ${/^[aeiouyâàéèêëîïôöûü]/i.test(n) ? 'd’' : 'de '}${n}` : 'Mon cahier à colorier' };
async function couverture(img, nom) {
  await C.loadFaces(); const c = canvas(1240, 1754), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 1240, 1754); x.strokeStyle = '#131113'; x.lineJoin = 'round'; x.textAlign = 'center';
  const mots = titre(nom).split(' '), l = ['']; let z = 150; x.font = `700 ${z}px CuPoppins`; for (const m of mots) { const q = `${l.at(-1)} ${m}`.trim(); if (l.at(-1) && x.measureText(q).width > 1000) l.push(m); else l[l.length - 1] = q }
  while (Math.max(...l.map(q => x.measureText(q).width)) > 1040 && z > 40) x.font = `700 ${z -= 6}px CuPoppins`;
  // des lettres vides : elles se colorient aussi
  x.lineWidth = 6; l.forEach((q, i) => x.strokeText(q, 620, 250 + i * z * 1.15)); const y = 250 + (l.length - 1) * z * 1.15 + 90, H = 1644 - y; x.lineWidth = 8; x.beginPath(); x.roundRect(100, y, 1040, H, 48); x.stroke(); x.save(); x.clip();
  const k = Math.max(1040 / img.width, H / img.height); x.drawImage(img, 620 - img.width * k / 2, y + H / 2 - img.height * k / 2, img.width * k, img.height * k); x.restore(); x.stroke(); return c;
}
const pdf = async pages => { const { fromImages } = await import('./pdf.js'), fs = []; for (const c of pages) fs.push(Object.assign(new File([await toBlob(c, 'image/jpeg', .92)], 'page.jpg', { type: 'image/jpeg' }), { c })); return new Blob([await fromImages(fs, { size: 'a4', margin: 10 })], { type: 'application/pdf' }) };

export function coloriage(root, { k, doc }) {
  const start = () => one(root, { multiple: true, title: t('Déposez une ou plusieurs photos', 'Drop one or more photos'), sample: C.sample('chien.webp'), doc }, async fs => { doc = null; await edit(fs) });
  async function edit(fs) {
    const lire = async l => { const r = []; for (const f of l.slice(0, MAX - P.length - r.length)) r.push({ f, src: await toCanvas(f, 2200) }); return r }, P = []; P.push(...await lire(fs));
    const { stage, side, ws } = layout(root), pv = canvas(1, 1), rang = h('div.seg'), o = { trait: 'moyen', force: 60, nom: '' }; let ici = 0, moi = 0;
    stage.append(h('div', { style: { display: 'grid', gap: '14px', justifyItems: 'center' } }, h('div.view', pv), rang));
    const page = q => q.o === cle() ? q.c : (q.o = cle(), q.c = dessine(q.src, o)), cle = () => `${o.trait}${o.force}`;
    const peint = () => { ici = Math.min(ici, P.length - 1); const c = page(P[ici]); pv.width = c.width; pv.height = c.height; pv.getContext('2d').drawImage(c, 0, 0); rang.hidden = P.length < 2; rang.replaceChildren(...P.map((_, i) => h('button', { type: 'button', 'aria-pressed': String(i === ici), 'aria-label': `Page ${i + 1}`, onclick: () => { ici = i; peint() } }, String(i + 1)))) };
    const ajoute = async l => { if (P.length >= MAX) return C.toast(t(`Un cahier a ${MAX} pages au plus.`, `A book has ${MAX} pages at most.`)); const n = await lire(l); P.push(...n); peint(); await cahier() }; ws.take = l => ajoute(l).catch(C.fail);
    const carte = packCard({ pack: 'photo', title: '', text: '', have: 0, total: 0, go: t('Faire le cahier', 'Make the book'), reason: t('Le cahier entier, couverture comprise, prêt à imprimer.', 'The whole book, cover included, ready to print.'), pic: () => couverture(page(P[0]), o.nom),
      onOpen: async () => { const b = C.busy(stage, t('Création du cahier', 'Making the book')); try { const l = [await couverture(page(P[0]), o.nom)]; for (const q of P) { b.check(); l.push(page(q)); b.set(l.length / (P.length + 1)); await C.sleep(0) } await save(await pdf(l), `${titre(o.nom)}.pdf`, { tool: k, thumb: l[0] }) } finally { b.done() } } });
    const cahier = async () => { const n = ++moi, c = mark(C.scaled(await couverture(page(P[0]), o.nom), 496, 702)); if (n !== moi) return; c.style.cssText = 'display:block;width:min(180px,60%);height:auto;margin-inline:auto;border-radius:8px;box-shadow:0 4px 18px #13111326'; c.setAttribute('role', 'img'); c.setAttribute('aria-label', titre(o.nom)); carte.set({ title: titre(o.nom), text: P.length > 1 ? t(`La couverture et vos ${P.length} pages, dans un seul PDF.`, `The cover and your ${P.length} pages, in one PDF.`) : t(`La couverture et jusqu’à ${MAX} pages, dans un seul PDF.`, `The cover and up to ${MAX} pages, in one PDF.`), have: P.length, total: MAX, body: [c, text(t('Prénom sur la couverture', 'Name on the cover'), o.nom, nomme, { ph: 'Zoé' }), btn(t('Ajouter des photos', 'Add photos'), async () => { const l = await C.pick('image/*', true); if (l.length) await ajoute(l).catch(C.fail) }, '.alt')] }) };
    const nomme = debounce(v => { o.nom = v.slice(0, 24); const i = carte.querySelector('input'), a = i.selectionStart; cahier().then(() => { const j = carte.querySelector('input'); j.focus(); j.setSelectionRange(a, a) }).catch(C.fail) }, 500), refait = debounce(() => { peint(); cahier().catch(C.fail) }, 60);
    side.append(group(t('Dessin', 'Drawing'), seg(t('Traits', 'Lines'), [['fin', t('Fins', 'Thin')], ['moyen', t('Moyens', 'Medium')], ['gros', t('Gros, 3 à 5 ans', 'Thick, ages 3 to 5')]], o.trait, v => { o.trait = v; refait() }), range(t('Détails', 'Detail'), { min: 0, max: 100, value: o.force, unit: ' %' }, v => { o.force = v; refait() })), group(null, again(start)), work(t('Télécharger cette page', 'Download this page'), async () => { const c = page(P[ici]); await save(await pdf([c]), `${base(P[ici].f.name)} ${t('à colorier', 'coloring page')}.pdf`, { tool: k, thumb: c }) }, '.main'), carte);
    peint(); cahier().catch(C.fail);
  }
  start();
}
