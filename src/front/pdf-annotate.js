/**
 * Ce qu'on pose sur les pages d'un PDF : textes, marques, caches, images, signature. Partagé par « Signer un PDF » (pdf.js)
 * et « Écrire sur un PDF » (pdf-edit.js), qui n'ont pas la même présentation.
 */
import * as C from './core.js';
import { pad, inkFrom } from './photo.js';
import { L, kit, edit, out } from './pdf.js';
const { h, t, I, btn, ibtn, seg, group, toCanvas, toBlob, fail, toast, pageCanvas } = C;

const hex = c => [1, 3, 5].map(j => parseInt(c.slice(j, j + 2), 16) / 255);
/** Marques, dessinées à l'identique à l'écran et dans le fichier. Unité : la taille du texte ; traits [x, y], point {x, y, r}. */
const MARQUES = { '✓': [[[.12, .66], [.34, .9], [.74, .34]]], '✗': [[[.14, .36], [.68, .9]], [[.68, .36], [.14, .9]]], '●': { x: .38, y: .64, r: .24 } };
export const marque = m => { const f = MARQUES[m]; return `<svg viewBox="0 0 .86 1.2" aria-hidden="true">${f.r ? `<circle cx="${f.x}" cy="${f.y}" r="${f.r}" fill="currentColor"/>` : f.map(l => `<polyline points="${l.join(' ')}" fill="none" stroke="currentColor" stroke-width=".1" stroke-linecap="round" stroke-linejoin="round"/>`).join('')}</svg>` };
/** Caches : couleur, opacité, largeur et hauteur de départ (part de la page). */
export const CACHES = { mark: ['#ffd23f', .6, .3, .022], white: ['#ffffff', 1, .3, .03], black: ['#131113', 1, .3, .03] };

/**
 * Pose les pages de `s` dans `host`. `onselect(b)` : élément choisi, ou null. `onchange()` : un geste est fini.
 * `ontap(i, x, y)` : la page `i` est touchée hors d'un élément. `champs` : rend les cases du formulaire remplissables.
 */
export async function feuilles(host, s, { racine = host, onselect = () => { }, onchange = () => { }, ontap = () => { }, champs } = {}) {
  await C.loadFaces(); const P = []; let act = null, muet = false;
  const fini = () => { if (!muet) onchange() }, vide = b => b.kind === 'text' && !b.el.innerText.trim(), pageDe = b => P.findIndex(p => p.B.items.includes(b));
  /** Les textes laissés vides disparaissent dès qu'on passe à autre chose. */
  const menage = () => { for (const p of P) for (const b of [...p.B.items]) if (b !== act && vide(b)) p.B.remove(b) };
  const choisi = (B, b) => { if (muet) return; if (b) { act = b; for (const q of P) if (q.B !== B && q.B.sel) q.B.select(null) } else { if (act && pageDe(act) >= 0 && P[pageDe(act)].B !== B) return; act = null } menage(); onselect(act) };
  for (let i = 0; i < s.js.numPages; i++) {
    const p = await s.js.getPage(i + 1), v = p.getViewport({ scale: 1 }), sf = h('div.feuille', { style: { aspectRatio: `${v.width}/${v.height}`, width: `min(100%,${Math.round(v.width * 1.35)}px)` } }); host.append(sf);
    const B = new C.Boxes(sf, { onselect: b => choisi(B, b), onchange: (b, end) => { if (end) fini() } }); P.push({ p, v, sf, B });
    // au clic, pas à l'appui : sur téléphone, le doigt posé sur une page sert d'abord à la faire défiler
    sf.addEventListener('click', e => { if (e.target.closest('.box,.ff')) return; const R = sf.getBoundingClientRect(); ontap(i, (e.clientX - R.left) / R.width, (e.clientY - R.top) / R.height) });
    if (champs) await cases(p, v, sf);
    const io = new IntersectionObserver(async ([e]) => { if (!e.isIntersecting) return; io.disconnect(); const c = await pageCanvas(p, 1700); c.className = 'fond'; sf.prepend(c) }, { root: racine, rootMargin: '400px' }); io.observe(sf);
  }

  /* cases d'un formulaire : de vrais champs, posés à leur place */
  const ff = () => [...host.querySelectorAll('.ff')];
  async function cases(p, v, sf) {
    for (const a of await p.getAnnotations().catch(() => [])) {
      const box = a.checkBox, pick = a.combo && a.options?.length; if (a.subtype !== 'Widget' || a.readOnly || !a.fieldName || !(a.fieldType === 'Tx' || box || pick)) continue;
      const [x1, y1, x2, y2] = v.convertToViewportRectangle(a.rect), hh = Math.abs(y2 - y1), init = Array.isArray(a.fieldValue) ? a.fieldValue[0] : a.fieldValue, e = pick ? h('select', { value: init }, h('option', { value: '' }), ...a.options.map(o => h('option', { value: o.exportValue, selected: o.exportValue === init }, o.displayValue))) : h(a.multiLine ? 'textarea' : 'input', box ? { type: 'checkbox', checked: init && init !== 'Off' } : { value: init || '', maxLength: a.maxLen > 0 ? a.maxLen : 1e4 });
      e.className = 'ff'; e.setAttribute('aria-label', a.alternativeText || a.fieldName); Object.assign(e.style, { left: Math.min(x1, x2) / v.width * 100 + '%', top: Math.min(y1, y2) / v.height * 100 + '%', width: Math.abs(x2 - x1) / v.width * 100 + '%', height: hh / v.height * 100 + '%', fontSize: Math.min(12, hh * .68) / v.width * 100 + 'cqw' }); e.oninput = () => { e.edited = true }; e.onchange = () => { e.edited = true; fini() }; e.field = a; sf.append(e);
    }
  }

  /* éléments : `o` se recopie et se garde tel quel ; l'élément posé y ajoute son nœud */
  const CLES = ['kind', 'txt', 'm', 'k', 'c', 'x', 'y', 'w', 'h', 'ratio', 'size', 'col', 'op', 'font', 'bold'];
  const copie = b => { const o = {}; for (const c of CLES) if (b[c] !== undefined) o[c] = b[c]; if (b.kind === 'text') o.txt = b.el.innerText.replace(/\n$/, ''); return o };
  const style = b => {
    const e = b.el.style, z = () => b.size / P[pageDe(b)].v.width * 100 + 'cqw';
    if (b.kind === 'text') { e.font = `${b.bold ? 700 : 400} ${z()}/1.2 Cu${b.font}`; e.color = b.col } else if (b.kind === 'mark') { e.fontSize = z(); e.color = b.col } else if (b.kind === 'rect') { e.background = b.col; e.opacity = b.op }
  };
  function poser(i, o) {
    const { B } = P[i]; let el, plus = {};
    if (o.kind === 'text') {
      el = h('div.ecrit', { contentEditable: 'plaintext-only', spellcheck: false }, o.txt); if (el.contentEditable !== 'plaintext-only') el.contentEditable = 'true';
      el.onblur = fini; el.onpointerdown = e => { if (document.activeElement === el) e.stopPropagation() }; plus = { auto: true, w: .2, h: .03, edit: () => el.focus() };
    } else if (o.kind === 'mark') { el = h('div.marque', { html: marque(o.m) }); plus = { auto: true, w: .03, h: .03 } }
    else if (o.kind === 'rect') el = h('div.cache');
    else el = h('img', { src: o.c.toDataURL('image/png'), alt: '', draggable: false });
    const b = { ...o, ...plus, el }, avant = muet; muet = true; B.add(b); b.node.classList.add('b-' + o.kind); if (o.k === 'mark') b.node.classList.add('fluo'); style(b); muet = avant; choisi(B, b); fini(); return b;
  }
  const texte = (i, txt, x, y, o) => { const b = poser(i, { kind: 'text', txt, x, y: y - o.size * .6 / P[i].v.height, ...o }); if (!txt) { b.el.focus(); getSelection().selectAllChildren(b.el) } return b };
  const coche = (i, m, x, y, { size, col }) => { const { v } = P[i], z = size * 1.5; return poser(i, { kind: 'mark', m, x: x - z * .4 / v.width, y: y - z * .62 / v.height, size: z, col }) };
  const cache = (i, k, x, y, w, hh, col) => { const [c, op, w0, h0] = CACHES[k]; return poser(i, { kind: 'rect', k, col: col || c, op, x, y: y - (w ? 0 : h0 / 2), w: w || w0, h: hh || h0 }) };
  const image = (i, c, x, y, w = .3) => { const { v } = P[i], r = c.width / c.height; return poser(i, { kind: 'img', c, x, y, w, h: w * v.width / r / v.height, ratio: r }) };
  /** Recopie l'élément choisi au même endroit sur les autres pages (paraphe, tampon). */
  const partout = () => {
    const b = act, de = b ? pageDe(b) : -1; if (de < 0) return toast(t('Choisissez d’abord un élément posé sur la page.', 'Select something on the page first.'));
    const o = copie(b); muet = true; for (const [i, p] of P.entries()) if (i !== de) poser(i, o.kind === 'img' ? { ...o, h: o.w * p.v.width / o.ratio / p.v.height } : o); muet = false;
    P[de].B.select(b); fini(); toast(t(`Posé sur les ${P.length} pages.`, `Placed on all ${P.length} pages.`));
  };
  const deselect = () => { for (const p of P) if (p.B.sel) p.B.select(null) };
  /** Page au milieu de la partie visible, et le point visé dessus : là où se pose ce qu'on ajoute depuis le panneau. */
  const centre = () => {
    const R = racine.getBoundingClientRect(), my = (Math.max(R.top, 0) + Math.min(R.bottom, innerHeight)) / 2; let i = 0, d = 1 / 0;
    for (const [n, p] of P.entries()) { const r = p.sf.getBoundingClientRect(), e = Math.max(r.top - my, my - r.bottom, 0); if (e < d) { d = e; i = n } }
    const r = P[i].sf.getBoundingClientRect(); return { i, y: C.clamp((my - r.top) / r.height, .05, .9) };
  };

  /** Tout ce qui est posé et rempli, à garder pour « Annuler ». */
  const etat = () => ({ pages: P.map(p => p.B.items.filter(b => !vide(b)).map(copie)), champs: ff().map(e => e.type === 'checkbox' ? e.checked : e.value) });
  const remettre = e => { muet = true; for (const [i, p] of P.entries()) { p.B.clear(); for (const o of e.pages[i]) poser(i, o); p.B.select(null) } ff().forEach((x, i) => { if (x.type === 'checkbox') { if (x.checked !== e.champs[i]) x.edited = true; x.checked = e.champs[i] } else { if (x.value !== e.champs[i]) x.edited = true; x.value = e.champs[i] } }); act = null; muet = false; onselect(null) };

  const remplir = async (d, F, figer) => {
    const form = d.getForm(), { PDFTextField, PDFCheckBox, PDFDropdown } = PDFLib; for (const e of ff()) { if (!e.edited) continue; try { const f = form.getField(e.field.fieldName); if (f instanceof PDFTextField) f.setText(e.value); else if (f instanceof PDFCheckBox) e.checked ? f.check() : f.uncheck(); else if (f instanceof PDFDropdown) e.value ? f.select(e.value) : f.clear() } catch (x) { console.warn(x) } } form.updateFieldAppearances(F); if (figer) form.flatten();
  };
  /** Le PDF avec tout ce qui est posé dessus, ou null s'il n'y a rien. */
  async function pdf({ figer } = {}) {
    const rempli = ff().some(e => e.edited); if (!rempli && !P.some(p => p.B.items.some(b => !vide(b)))) return null;
    const { rgb, degrees } = await L(), d = await edit(s); await kit(d); const F = {}, police = async (f, b) => { const n = C.fontFile(f, b); return F[n] ||= await d.embedFont(await C.fontBytes(n), { subset: false }) }, pg = d.getPages(); if (rempli) await remplir(d, await police('Schibsted'), figer);
    for (const [i, { v, B }] of P.entries()) for (const b of B.items) {
      if (vide(b)) continue; const R = ((pg[i].getRotation().angle % 360) + 360) % 360, W = v.width, H = v.height, rotate = degrees(R), pt = (X, Y) => { const [x, y] = v.convertToPdfPoint(X, Y); return { x, y } }, color = b.col && rgb(...hex(b.col)), X = b.x * W, Y = b.y * H;
      if (b.kind === 'img') pg[i].drawImage(await d.embedPng(await (await toBlob(b.c)).arrayBuffer()), { ...pt(X, Y + b.h * H), width: b.w * W, height: b.h * H, rotate });
      else if (b.kind === 'rect') pg[i].drawRectangle({ ...pt(X, Y + b.h * H), width: b.w * W, height: b.h * H, color, opacity: b.op, rotate, ...(b.k === 'mark' && { blendMode: 'Multiply' }) });
      else if (b.kind === 'mark') { const m = MARQUES[b.m], q = ([x, y]) => pt(X + x * b.size, Y + y * b.size); if (m.r) pg[i].drawCircle({ ...q([m.x, m.y]), size: b.size * m.r, color }); else for (const l of m) for (let j = 1; j < l.length; j++) pg[i].drawLine({ start: q(l[j - 1]), end: q(l[j]), thickness: b.size * .1, color, lineCap: 1 }) }
      else { const font = await police(b.font, b.bold), k = font.embedder.font, a = k.ascent / k.unitsPerEm, ds = -k.descent / k.unitsPerEm; copie(b).txt.split('\n').forEach((ln, j) => pg[i].drawText(ln, { ...pt(X, Y + ((1.2 - a - ds) / 2 + a + j * 1.2) * b.size), size: b.size, font, color, rotate })) }
    }
    return out(await d.save());
  }
  return { P, poser, texte, coche, cache, image, partout, copie, style, deselect, centre, pageDe, etat, remettre, pdf, fini, formulaire: !!ff().length, get act() { return act } };
}

/** Dessiner, écrire ou importer sa signature. `poser(canvas)` la met sur la page. Les signatures faites restent proposées. */
export async function signature(poser) {
  let sigs = []; const row = h('div.files'), list = () => row.replaceChildren(...sigs.map(c => h('button.card2', { type: 'button', style: { background: '#fefefb', border: '2px solid var(--line)' }, title: t('Poser sur la page', 'Place on the page'), onclick: () => poser(c) }, h('img', { src: c.toDataURL(), alt: t('Votre signature', 'Your signature'), style: { maxHeight: '70px', maxWidth: '100%', margin: 'auto' } })))), have = c => { sigs = [c, ...sigs].slice(0, 3); list(); try { localStorage.setItem('cutova-sig', C.fit(c, 700).toDataURL()) } catch { } poser(c) };
  const p = pad(), box = h('div.card2', p.el, h('div.row', ibtn(I.undo, t('Annuler', 'Undo'), () => p.undo()), btn(t('Effacer', 'Clear'), () => p.clear(), '.alt'), btn(t('Poser', 'Place'), () => { if (p.empty()) return toast(t('Dessinez d’abord votre signature.', 'Draw your signature first.')); have(p.get()); p.clear() })));
  try { const u = localStorage.getItem('cutova-sig'); if (u) { sigs = [await toCanvas(C.unData(u))]; list() } } catch { }
  let word; const ty = C.typed(c => word = c), tbox = h('div.card2', ...ty.nodes, btn(t('Poser', 'Place'), () => word ? have(word) : toast(t('Écrivez d’abord votre nom.', 'Type your name first.')))); tbox.hidden = true;
  return group(t('Votre signature', 'Your signature'), seg(t('Façon', 'How'), [['draw', t('Dessiner', 'Draw')], ['type', t('Écrire', 'Type')]], 'draw', v => { box.hidden = v !== 'draw'; tbox.hidden = v === 'draw' }), box, tbox, row, btn(t('Importer une photo', 'Use a photo'), async () => { const [f] = await C.pick('image/*'); if (f) try { have(inkFrom(await toCanvas(f), { th: 40 })) } catch (e) { fail(e) } }, '.alt'));
}
export const aujourdhui = () => new Date().toLocaleDateString(C.lang() ? 'en-GB' : 'fr');
