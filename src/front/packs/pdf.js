/** Pack Dossier, dans « Fusionner des PDF » : range les pièces dans l'ordre de la liste demandée, dit ce qui manque,
 *  puis fait un seul PDF avec garde, sommaire cliquable, numéros et taille limite. Tout se fait sur l'appareil. */
import * as C from '../core.js';
import { assemble, count, edit, flatten, kit, L, out, pagesOf, under } from '../pdf.js';
import { access, mark, packCard, copie, ENLEVER } from './pack.js';
import { lines, optional, place, TYPES, wanted } from './pdf-lists.js';
import './pdf.css';
const { h, t, I, btn, ibtn, work, select, seg, check, text, group, canvas, toCanvas, toBlob, save, busy, size, base, toast, lang, openPdf, pageCanvas, sortable, fontBytes, debounce } = C;
const A4 = [595.28, 841.89], AWAY = ' hors dossier', OTHERS = ' autres'; // une pièce de la liste ne commence jamais par une espace
const day = () => new Date().toLocaleDateString(lang() ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
const others = () => t('Autres pièces', 'Other documents');

/* ---------- lire et redresser ---------- */
/** Texte des deux premières pages, et ses gros caractères (le titre). */
async function read(s) {
  const o = { name: s.name, title: '', text: '' }; if (s.img) return o;
  for (let i = 1; i <= Math.min(2, s.js.numPages) && o.text.length < 6000; i++) try {
    const { items } = await (await s.js.getPage(i)).getTextContent(), w = items.filter(x => x.str?.trim()), H = w.map(x => Math.hypot(x.transform[2], x.transform[3])).sort((a, b) => a - b), mid = H[H.length >> 1] || 0;
    o.text += ' ' + items.map(x => x.str).join(' '); if (i === 1) o.title = w.filter(x => Math.hypot(x.transform[2], x.transform[3]) > mid * 1.25).map(x => x.str).join(' ').slice(0, 300)
  } catch (e) { console.warn('texte illisible', e) } return o;
}
/** Penchant d'une feuille photographiée, en degrés, trouvé par ses lignes de texte. 0 si rien n'est net. `side` : les lignes sont plutôt verticales. */
export function lean(c) {
  const f = C.fit(c, 700), W = f.width, H = f.height, d = C.flat(f).getContext('2d').getImageData(0, 0, W, H).data, g = new Float32Array(W * H); for (let i = 0; i < g.length; i++) g[i] = d[i * 4] * .3 + d[i * 4 + 1] * .6 + d[i * 4 + 2] * .1;
  const look = (dx, dy) => { // points où la lumière change, puis angle où ils s'alignent le mieux
    const P = []; for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (Math.abs(g[i + dx + dy * W] - g[i]) > 26) P.push(x - W / 2, y - H / 2) } const n = P.length / 2; if (n < 400) return { a: 0, k: 0 };
    const step = 2 * Math.max(1, Math.floor(n / 24e3)), M = Math.ceil(Math.hypot(W, H) / 2) + 2, of = a => { const q = a * Math.PI / 180, S = Math.sin(q), K = Math.cos(q), B = new Uint32Array(2 * M); let v = 0; for (let i = 0; i < P.length; i += step) B[Math.round(dy ? P[i + 1] * K - P[i] * S : P[i] * K + P[i + 1] * S) + M]++; for (const b of B) v += b * b; return v };
    const all = []; for (let a = -20; a <= 20; a += .5) all.push([of(a), a]); const mid = all.map(x => x[0]).sort((a, b) => a - b)[all.length >> 1]; let [v, a] = all.reduce((p, q) => q[0] > p[0] ? q : p); for (let b = a - .4; b <= a + .41; b += .1) { const w = of(b); if (w > v) [v, a] = [w, b] } return { a, k: v / mid } };
  const up = look(0, 1), side = look(1, 0); return { a: up.k > 1.5 && Math.abs(up.a) >= .6 && Math.abs(up.a) < 19.5 ? up.a : 0, side: side.k > 2 && side.k > up.k * 1.5, up, across: side };
}
const spin = (c, deg) => { if (!deg) return c; const q = deg * Math.PI / 180, S = Math.abs(Math.sin(q)), K = Math.abs(Math.cos(q)), o = canvas(c.width * K + c.height * S, c.width * S + c.height * K), x = o.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, o.width, o.height); x.imageSmoothingQuality = 'high'; x.translate(o.width / 2, o.height / 2); x.rotate(q); x.drawImage(c, -c.width / 2, -c.height / 2); return o };
const right = (s, c) => spin(spin(c, s.d.turn), s.d.flat ? -s.d.lean : 0);
/** Une photo, droite, sur une feuille A4. Une petite image n'est pas agrandie au point d'être floue. */
async function sheet(s) {
  const key = `${s.d.turn} ${s.d.flat}`; if (s.d.sheet?.key === key) return s.d.sheet;
  const { PDFDocument } = await L(), d = await PDFDocument.create(), c = right(s, await toCanvas(s.f, 2600)), im = await d.embedJpg(await (await toBlob(c, 'image/jpeg', .88)).arrayBuffer()), [W, H] = im.width > im.height ? [A4[1], A4[0]] : A4, k = Math.min((W - 56) / im.width, (H - 72) / im.height, .75), w = im.width * k, hh = im.height * k;
  d.addPage([W, H]).drawImage(im, { x: (W - w) / 2, y: (H - hh) / 2, width: w, height: hh }); return s.d.sheet = { key, name: s.name, bytes: await d.save() };
}
/** Le PDF tel qu'il sera copié. S'il est trop abîmé pour l'être, ses pages deviennent des images : aucune ne se perd. */
async function solid(s) {
  if (s.img) return sheet(s); if (s.d.solid) return s.d.solid;
  let ok = false; try { ok = (await edit(s)).getPageCount() === s.js.numPages } catch { } if (ok) return s.d.solid = s;
  try { return s.d.solid = { name: s.name, bytes: await flatten(s, 150, .8, () => { }) } } catch { throw Error(t(`Une page de « ${s.name} » est illisible. Remplacez ce fichier, ou choisissez « Ne pas mettre dans le dossier ».`, `A page of “${s.name}” cannot be read. Replace this file, or choose “Leave out of the dossier”.`)) }
}

/* ---------- garde, sommaire, numéros ---------- */
/** Pose la garde et le sommaire en tête de `d`, puis numérote. `list` : [{ label, files: [{ name, pages }] }]. Rend le nombre de pages ajoutées. */
async function dress(d, list, o) {
  const { rgb, degrees } = await L(); await kit(d); const [B, M, R] = await Promise.all(['900', '700', '400'].map(async w => d.embedFont(await fontBytes('Schibsted-' + w), { subset: false, features: { liga: false } }))), ink = rgb(.075, .067, .075), soft = rgb(.337, .369, .314), sage = rgb(.561, .608, .494), rule = rgb(.863, .875, .776), body = d.getPages();
  const known = new Set(R.getCharacterSet()), say = s => [...String(s).normalize('NFC').replace(/\s+/g, ' ')].filter(c => known.has(c.codePointAt(0))).join('').trim();
  const wrap = (s, F, z, w, max) => { const r = []; let l = ''; const cut = x => { while (x && F.widthOfTextAtSize(x + '…', z) > w) x = x.slice(0, -1); return x.trimEnd() + '…' }; for (const m of say(s).split(' ')) { const n = l ? l + ' ' + m : m; if (F.widthOfTextAtSize(n, z) <= w || !l) l = n; else { r.push(l); l = m } } if (l) r.push(l); const k = r.slice(0, max); if (r.length > max) k[max - 1] = cut(k[max - 1] + ' ' + r[max]); return k.map(x => F.widthOfTextAtSize(x, z) > w ? cut(x) : x) };
  // sommaire : lignes, puis feuilles
  const rows = list.flatMap(e => { const l = wrap(e.label, M, 13, 400, 2); return [{ l, e, H: 15 + l.length * 17 }, ...e.files.length > 1 ? e.files.map(f => ({ l: wrap(base(f.name).replace(/_+/g, ' '), R, 10.5, 380, 1), e: f, sub: true, H: 18 })) : []] });
  const tocs = [[]]; let y = 640; for (const [i, r] of rows.entries()) { if (y - r.H - (!r.sub && rows[i + 1]?.sub ? 18 : 0) < 70) { tocs.push([]); y = 716 } tocs.at(-1).push([r, y]); y -= r.H } const front = 1 + tocs.length, total = front + list.reduce((a, e) => a + e.files.reduce((b, f) => b + f.pages, 0), 0);
  let n = front + 1; for (const e of list) { e.start = n; for (const f of e.files) { f.start = n; n += f.pages } }
  // garde
  const g = d.insertPage(0, A4), [W, H] = A4; g.drawRectangle({ x: 0, y: H - 470, width: W, height: 470, color: sage }); let z = 52, T = wrap(o.title, B, z, W - 112, 9); while (T.length > 3 && z > 26) { z -= 4; T = wrap(o.title, B, z, W - 112, 9) } T = wrap(o.title, B, z, W - 112, 3); T.forEach((l, i) => g.drawText(l, { x: 56, y: H - 414 + (T.length - 1 - i) * z * 1.04, size: z, font: B, color: ink }));
  g.drawText(say(day()), { x: 56, y: H - 78, size: 13, font: M, color: ink }); y = H - 540; if (say(o.who)) for (const l of wrap(o.who, B, 26, W - 112, 2)) { g.drawText(l, { x: 56, y, size: 26, font: B, color: ink }); y -= 32 } if (say(o.to)) for (const l of wrap(t('Pour : ', 'For: ') + o.to, R, 15, W - 112, 2)) { g.drawText(l, { x: 56, y, size: 15, font: R, color: soft }); y -= 22 }
  const docs = list.reduce((a, e) => a + e.files.length, 0); g.drawRectangle({ x: 56, y: 104, width: W - 112, height: 1.5, color: rule }); g.drawText(say(`${docs} ${t(docs > 1 ? 'documents' : 'document', docs > 1 ? 'documents' : 'document')}, ${total} pages`), { x: 56, y: 76, size: 13, font: M, color: ink });
  // sommaire
  const link = (p, rect, to) => to && p.node.addAnnot(d.context.register(d.context.obj({ Type: 'Annot', Subtype: 'Link', Rect: rect, Border: [0, 0, 0], Dest: [to.ref, 'Fit'] }))), foot = (p, k) => { // tient compte des pages tournées
    const a = ((p.getRotation().angle % 360) + 360) % 360, b = p.getCropBox(), [w, hh] = a % 180 ? [b.height, b.width] : [b.width, b.height], P = (x, v) => a === 0 ? [b.x + x, b.y + v] : a === 90 ? [b.x + b.width - v, b.y + x] : a === 180 ? [b.x + b.width - x, b.y + b.height - v] : [b.x + v, b.y + b.height - x];
    if (o.copy && k > front) { const m = say(o.copy); let c = Math.min(w, hh) / 11; const max = Math.min(w, hh * 1.2) * .98; c *= Math.min(1, max / M.widthOfTextAtSize(m, c)); const l = M.widthOfTextAtSize(m, c), q = Math.PI / 6; for (const v of w > hh ? [.3, .7] : [.2, .5, .8]) { const [x, yy] = P(w / 2 - Math.cos(q) * l / 2 + Math.sin(q) * c * .35, hh * v - Math.sin(q) * l / 2 - Math.cos(q) * c * .35); p.drawText(m, { x, y: yy, size: c, font: M, color: rgb(.35, .39, .33), opacity: .2, rotate: degrees(q * 180 / Math.PI + a) }) } }
    const m = `${k} / ${total}`, l = M.widthOfTextAtSize(m, 9), [rx, ry] = P(w / 2 - l / 2 - 7, 11), [x, yy] = P(w / 2 - l / 2, 16.5); p.drawRectangle({ x: rx, y: ry, width: l + 14, height: 17, color: rgb(1, 1, 1), opacity: .86, rotate: degrees(a) }); p.drawText(m, { x, y: yy, size: 9, font: M, color: ink, rotate: degrees(a) });
    if (k > front) { const [x2, y2] = P(w / 2 + l / 2 + 7, 28); link(p, [Math.min(rx, x2), Math.min(ry, y2), Math.max(rx, x2), Math.max(ry, y2)], d.getPage(1)) }
  };
  tocs.forEach((rs, i) => {
    const p = d.insertPage(1 + i, A4); if (!i) p.drawText(say(t('Sommaire', 'Contents')), { x: 56, y: H - 122, size: 40, font: B, color: ink });
    for (const [r, top] of rs) { const F = r.sub ? R : M, s = r.sub ? 10.5 : 13, x = r.sub ? 72 : 56, no = String(r.e.start); if (!r.sub) p.drawRectangle({ x: 56, y: top, width: W - 112, height: 1, color: rule }); r.l.forEach((l, j) => p.drawText(l, { x, y: top - (r.sub ? 9 : 22) - j * 17, size: s, font: F, color: r.sub ? soft : ink })); p.drawText(no, { x: W - 56 - F.widthOfTextAtSize(no, s), y: top - (r.sub ? 9 : 22), size: s, font: F, color: r.sub ? soft : ink }); link(p, [56, top - r.H + 1, W - 56, top], body[r.e.start - front - 1]) }
  });
  d.getPages().forEach((p, i) => i && foot(p, i + 1)); d.setTitle(o.title || t('Dossier', 'File'), { showInWindowTitleBar: true }); if (o.who) d.setAuthor(o.who); return front;
}
/** Le dossier complet. `max` : octets, 0 sans limite. Relu avant d'être rendu : une page en moins et rien n'est enregistré. */
async function build(list, o, max, b) {
  const { PDFDocument } = await L(), pages = [], all = list.flatMap(e => e.files); for (const [i, f] of all.entries()) { b.check(); b.set(i / all.length * .6); const s = await solid(f.s); for (const p of f.at) pages.push({ s, i: p, rot: f.s.img ? 0 : f.s.d.turn }) }
  const inner = await assemble(pages), wear = async bytes => { const d = await PDFDocument.load(bytes), n = await dress(d, list, o); return { n, bytes: await d.save({ useObjectStreams: true }) } }, whole = await wear(inner); b.check(); let res = whole.bytes;
  if (max && res.length > max) { b.set(.6, t('Allègement des images', 'Making images lighter')); let js; res = await under({ name: o.title, bytes: whole.bytes.buffer.slice(whole.bytes.byteOffset, whole.bytes.byteOffset + whole.bytes.length) }, max, b, v => { b.check(); b.set(v) }, async (dpi, q) => (await wear(await flatten({ js: js ||= await openPdf(inner) }, dpi, q, v => { b.check(); b.set(v) }))).bytes); js?.destroy() }
  const seen = await openPdf(res.buffer.slice(res.byteOffset, res.byteOffset + res.length)), want = pages.length + whole.n, got = seen.numPages; seen.destroy(); if (got !== want) throw Error(t('Une page manque dans le résultat : rien n’a été enregistré. Réessayez.', 'A page is missing from the result: nothing was saved. Try again.')); return { bytes: res, pages: got };
}

/* ---------- écran ---------- */
/** Branche le pack sur l'écran de fusion. Rend la fonction à appeler quand la liste des fichiers change. */
export default function dossier({ stage, list, items, some, missed, free, tool }) {
  const st = { type: '', lines: [], open: false, on: false, title: '', who: '', to: '', copy: false, max: 0 }; let files = [], run = 0, uid = 0;
  const tabs = seg(t('Affichage', 'View'), [['', t('Vos fichiers', 'Your files')], ['d', t('Votre dossier', 'Your dossier')]], '', v => show(!!v)), view = h('div.do'), pics = h('div.do-pics'), told = h('p.do-sum', { role: 'status' }), rows = h('div.do-list'); tabs.classList.add('do-tabs'); tabs.hidden = view.hidden = true; const jump = btn(t('Faire le PDF complet', 'Make the complete PDF'), () => card.scrollIntoView({ block: 'center', behavior: 'smooth' }), '.do-jump'); view.append(pics, told, jump, rows); stage.prepend(tabs); stage.append(view);
  /* rangement */
  const auto = s => s.d.info ? place(s.d.info, st.lines) : { i: -1, why: 'wait' }, where = s => { const k = s.d.at; if (k === AWAY || k === OTHERS) return k; if (k && st.lines.includes(k)) return k; return s.d.auto.i < 0 ? '' : st.lines[s.d.auto.i] }, at = k => files.filter(s => where(s) === k);
  const must = () => st.lines.filter(l => !optional(l)), missing = () => must().filter(l => !at(l).length);
  const plan = () => [...st.lines.map(l => ({ label: l, ss: at(l) })), { label: others(), ss: [...at(OTHERS), ...at('')] }].filter(e => e.ss.length).map(e => ({ label: e.label.replace(/\s*\((facultatif|optional)\)$/i, ''), files: e.ss.map(s => { const p = s.img ? [0] : some(s).map(q => q.i); return { s, name: s.name, at: p, pages: p.length } }) }));
  const put = (s, k, before) => { if (s === before) return; s.d.at = k || OTHERS; files.splice(files.indexOf(s), 1); before ? files.splice(files.indexOf(before), 0, s) : files.push(s); draw() };
  /* aperçu : la vraie garde et le vrai sommaire */
  const paint = debounce(async () => {
    const me = ++run; try { const d = await (await L()).PDFDocument.create(), p = plan(); if (!p.length) return pics.replaceChildren(); await dress(d, p, st); const j = await openPdf(await d.save()), cs = []; for (let i = 1; i <= Math.min(2, j.numPages); i++) cs.push(await pageCanvas(await j.getPage(i), 1000)); j.destroy(); if (me !== run) return;
      pics.replaceChildren(...cs.map((c, i) => h('figure', st.open ? c : mark(c), h('figcaption', i ? t('Sommaire', 'Contents') : t('Page de garde', 'Cover page'))))); for (const c of cs) c.setAttribute('role', 'img'), c.setAttribute('aria-label', t('Aperçu', 'Preview')) } catch (e) { console.warn('aperçu', e) }
  }, 250);
  const picture = async s => { const key = `${s.d.turn} ${s.d.flat}`; if (s.d.key !== key) { s.d.key = key; s.d.pic = s.img ? right(s, C.fit(s.d.small ||= await toCanvas(s.f, 900), 240)) : await pageCanvas(await s.js.getPage(1), 200, s.d.turn) } return s.d.pic };
  let flat = []; // cibles du glisser-déposer : [pièce, fichier ou rien]
  function fileRow(s, k, i) {
    const im = h('span.im'); picture(s).then(c => im.replaceChildren(c)).catch(() => { }); flat.push([k, s]); const a = s.d.auto, why = s.d.at ? '' : k ? a.by === 'name' ? t('Reconnu à son nom', 'Recognised by its name') : t('Reconnu à son texte', 'Recognised by its text') : { wait: t('Lecture…', 'Reading…'), many: t('Plusieurs places possibles', 'Several possible places'), blank: s.img ? t('Photo : son texte ne se lit pas ici', 'Photo: its text cannot be read here') : t('Scan sans texte à lire', 'Scan with no readable text'), none: t('Pas reconnu', 'Not recognised') }[a.why];
    const pick = h('select', { id: 'do-' + s.d.id, 'aria-label': t('Place de ', 'Place for ') + s.name, onchange: () => put(s, pick.value) }, !k && h('option', { value: '' }, t('Choisir sa place', 'Choose its place')), ...st.lines.map(l => h('option', { value: l }, l)), h('option', { value: OTHERS }, others()), h('option', { value: AWAY }, t('Ne pas mettre dans le dossier', 'Leave out of the dossier'))); pick.value = k;
    const go = (f, id) => { f(); draw(); view.querySelector(`[id="${id}"]`)?.focus() }, act = (id, d, l, f) => { const b = ibtn(d, l, () => go(f, b.id)); b.id = `do-${id}-${s.d.id}`; return b };
    const str = s.img && s.d.lean ? act('s', '<path d="M4 20h16M6 4h12v12H6z"/>', t('Redresser la photo', 'Straighten the photo'), () => { s.d.flat = !s.d.flat }) : null; str?.setAttribute('aria-pressed', s.d.flat);
    return h('div.file.do-f', { 'data-i': flat.length - 1 }, h('i.hdl'), im, h('div', h('b', s.name), h('small', [why, s.img ? s.d.side && !s.d.turn && t('Couchée ? Tournez-la', 'Sideways? Rotate it') : count(some(s).length), s.d.bad && t('Une page est illisible', 'One page cannot be read'), s.d.lean && s.d.flat && t('Redressée', 'Straightened')].filter(Boolean).join(' · '))), pick, h('div.row', i > 0 && act('u', I.u, t('Monter', 'Move up'), () => { const l = at(k), p = files.indexOf(l[i - 1]), q = files.indexOf(s); [files[p], files[q]] = [files[q], files[p]] }), str, act('r', I.rot, t('Tourner', 'Rotate'), () => { s.d.turn = (s.d.turn + 90) % 360 })));
  }
  function slot(k, title, note, cls = '') { const ss = at(k); flat.push([k]); const e = h('section.do-s' + cls, { 'data-i': flat.length - 1 }, h('header', h('h4', title), note && h('span', note))); e.append(...ss.map((s, i) => fileRow(s, k, i))); return e }
  sortable(rows, (a, b) => { const s = flat[a][1], [k, before] = flat[b]; if (s && k !== '') put(s, k, before) });
  function draw() {
    if (!st.type) return; for (const s of files) s.d.auto = auto(s); const had = document.activeElement?.id, no = missing(), un = at(''), m = must(), ok = m.length - no.length; flat = [];
    rows.replaceChildren(...[un.length && slot('', t('À ranger', 'To place'), t('Sinon, à la fin du dossier', 'Otherwise, at the end'), '.do-un'), ...st.lines.map(l => { const n = at(l).length, w = wanted(l), op = optional(l); return slot(l, l, n ? w > 1 && n < w ? t(`${w} demandés, ${n} fichier${n > 1 ? 's' : ''} : vérifiez`, `${w} requested, ${n} file${n > 1 ? 's' : ''}: check`) : '✓' : op ? t('Si besoin', 'If needed') : t('Manque', 'Missing'), n ? w > 1 && n < w ? '.do-un' : '' : op ? '.do-op' : '.do-no') }), at(OTHERS).length && slot(OTHERS, others()), at(AWAY).length && slot(AWAY, t('Laissés de côté', 'Left out'), '', '.do-op')].filter(Boolean)); if (had?.startsWith('do-')) document.getElementById(had)?.focus({ preventScroll: true });
    const bad = missed().length, parts = [m.length ? t(`${ok} pièce${ok > 1 ? 's' : ''} sur ${m.length}.`, `${ok} of ${m.length} documents.`) : t('Collez la liste des pièces à droite.', 'Paste the list of documents.'), no.length && (no.length > 6 ? t(`Il manque ${no.length} pièces, marquées ci-dessous.`, `${no.length} documents missing, marked below.`) : t('Il manque : ', 'Missing: ') + no.join(', ') + '.'), un.length && t(`${un.length} fichier${un.length > 1 ? 's' : ''} à ranger.`, `${un.length} file${un.length > 1 ? 's' : ''} to place.`), bad && t(`${bad} fichier${bad > 1 ? 's' : ''} pas ajouté${bad > 1 ? 's' : ''}, voir plus haut.`, `${bad} file${bad > 1 ? 's' : ''} not added, see above.`)].filter(Boolean); told.replaceChildren(h('b', parts[0]), ' ' + parts.slice(1).join(' '));
    if (st.open) panel.sync(); else card.set({ title: !m.length ? t('Votre liste', 'Your list') : no.length ? t(`Il manque ${no.length} pièce${no.length > 1 ? 's' : ''}`, `${no.length} document${no.length > 1 ? 's' : ''} missing`) : t('Votre dossier est complet', 'Your dossier is complete'), text: t('Vos fichiers sont rangés dans l’ordre de la liste. Cutova en fait un seul PDF : page de garde, sommaire cliquable, pages numérotées, photos droites, sous la taille demandée.', 'Your files follow the order of the list. Cutova turns them into one PDF: cover page, clickable contents, numbered pages, straight photos, under the size you need.'), have: ok, total: m.length }); paint();
  }
  /* carte et réglages */
  const area = text(t('Pièces demandées, une par ligne', 'Requested documents, one per line'), '', debounce(v => { st.lines = lines(v); draw() }, 300), { rows: 7, ph: t('Collez ici la liste reçue', 'Paste the list you received') }), hint = h('p.hint', t('Liste d’exemple : comparez-la à celle de votre organisme et corrigez-la.', 'Example list: compare it with the one from your organisation and correct it.')), pick = select(t('Type de dossier', 'Type of dossier'), [['', t('Choisir', 'Choose')], ...TYPES.map(x => [x[0], t(x[1], x[2])])], '', choose), listing = h('details.do-ed', h('summary', t('Voir et modifier la liste', 'See and edit the list')), h('div', area)), box = h('div.do-set', pick, hint, listing); listing.hidden = hint.hidden = true;
  const card = packCard({ pack: 'pdf', title: t('Un dossier à rendre ?', 'A dossier to hand in?'), text: t('Cutova range vos fichiers dans l’ordre demandé et vous dit ce qui manque. Tout se fait sur votre appareil, sans IA : vos pièces ne partent nulle part.', 'Cutova puts your files in the requested order and tells you what is missing. Everything happens on your device, without AI: your documents go nowhere.'), have: 0, total: 0, body: box, go: ENLEVER, pic: () => { const c = pics.querySelector('canvas'); return c && copie(c) }, reason: t('Votre dossier complet en un seul PDF, et tout le reste du Pass.', 'Your complete dossier in one PDF, and everything else in the Pass.'), onOpen: () => { st.open = jump.hidden = true; card.replaceWith(panel); panel.prepend(box); show(true); draw(); panel.scrollIntoView({ block: 'nearest', behavior: 'smooth' }) } }); card.classList.add('do-wait');
  const fld = (k, l, ph) => text(l, st[k], v => { st[k] = v.slice(0, 120); paint() }, { ph }), ttl = fld('title', t('Titre', 'Title')), res = h('p.hint', { role: 'status' }), copyList = btn(t('Copier la liste des pièces manquantes', 'Copy the list of missing documents'), async () => { const l = missing(), b = missed(), m = [t('Il manque encore :', 'Still missing:'), ...l.map(x => '- ' + x), ...b.length ? ['', t('Fichiers que Cutova n’a pas pu ouvrir :', 'Files Cutova could not open:'), ...b.map(x => '- ' + x.f.name)] : []].join('\n'); try { await navigator.clipboard.writeText(m); toast(t('Liste copiée.', 'List copied.')) } catch { toast(t('Copie impossible ici. La liste reste affichée à l’écran.', 'Copying is not possible here. The list stays on screen.'), true) } }, '.alt');
  const dl = work(t('Télécharger mon dossier', 'Download my dossier'), async () => {
    const p = plan(); if (!p.length) throw Error(t('Ajoutez d’abord vos fichiers.', 'Add your files first.')); if (files.some(s => !s.d.info)) await Promise.all(files.map(s => s.d.ready)); const b = busy(stage, t('Votre dossier se prépare', 'Preparing your dossier'));
    try { const r = await build(plan(), { ...st, copy: st.copy && [t('Copie', 'Copy'), st.to.trim() && t('pour ', 'for ') + st.to.trim(), new Date().toLocaleDateString(lang() ? 'en-GB' : 'fr-FR')].filter(Boolean).join(' · ') }, st.max * 1e6, b); b.check(); const over = st.max && r.bytes.length > st.max * 1e6; res.textContent = `${count(r.pages)}, ${size(r.bytes.length)}.` + (over ? t(` Impossible de descendre sous ${st.max} Mo sans perdre des pages : voici le plus léger.`, ` Cannot go under ${st.max} MB without losing pages: this is the lightest version.`) : ''); await save(out(r.bytes), (st.title.trim() || t('Dossier', 'Dossier')) + '.pdf', { tool }); if (over) toast(res.textContent, true) } finally { b.done() }
  }, '');
  const panel = h('section.pk.do-panel', group(t('Page de garde', 'Cover page'), ttl, fld('who', t('Votre nom', 'Your name')), fld('to', t('Pour qui ?', 'Who is it for?'), t('École, banque, employeur', 'School, bank, employer'))), group(t('Le PDF', 'The PDF'), seg(t('Taille maximale', 'Maximum size'), [[0, t('Aucune', 'None')], [2, t('2 Mo', '2 MB')], [5, t('5 Mo', '5 MB')], [10, t('10 Mo', '10 MB')]], 0, v => st.max = +v), check(t('Mention « Copie » datée sur les pages', 'Dated “Copy” mark on the pages'), false, v => st.copy = v)), dl, res, copyList); panel.sync = () => { copyList.hidden = !missing().length && !missed().length };
  function choose(v) {
    const y = TYPES.find(x => x[0] === v); if (!y) return; const own = !st.type || TYPES.some(x => t(x[3], x[4]) === st.title); st.type = v; const l = t(y[5], y[6]); area.input.value = l; st.lines = lines(l); if (own) { st.title = t(y[3], y[4]); ttl.input.value = st.title }
    listing.hidden = false; hint.hidden = !l; listing.open = !l; card.classList.remove('do-wait'); show(true); draw(); if (!l) area.input.focus({ preventScroll: true }); else stage.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  function show(on) { st.on = on; tabs.hidden = !st.type; tabs.set(on ? 'd' : ''); list.hidden = on; view.hidden = !on; const own = on && st.open; free.classList.toggle('main', !own); free.classList.toggle('alt', own); dl.classList.toggle('main', own); own ? panel.after(dl) : res.before(dl) }
  free.after(card);
  const sync = () => {
    const now = items(); files = files.filter(s => now.includes(s)); for (const s of now) if (!files.includes(s)) { files.push(s); s.d ||= { id: ++uid, turn: 0, lean: 0, flat: true, auto: { i: -1, why: 'wait' } }; s.d.ready ||= (async () => { const o = await read(s); if (s.img) try { const l = lean(s.d.small = await toCanvas(s.f, 900)); s.d.lean = l.a; s.d.side = l.side } catch (e) { console.warn('photo', e) } else for (let i = 1; i <= s.js.numPages && !s.d.bad; i++) await s.js.getPage(i).catch(() => { s.d.bad = true }); s.d.info = o; draw() })() } draw();
  };
  access('pdf').catch(() => { }); sync(); return sync;
}
