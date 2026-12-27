import * as C from './core.js';
import { pad, inkFrom } from './photo.js';
const { h, t, I, btn, ibtn, work, range, select, seg, color, check, text, group, layout, dropzone, toCanvas, canvas, toBlob, save, busy, base, size, zip, clamp, fail, toast, lib, openPdf, pageCanvas, sortable, move, fontBytes } = C;
const PT = 'application/pdf,.pdf', MIX = PT + ',image/*';
const L = async () => { await lib('pdf-lib.min.js'); return PDFLib };
const kit = async d => { await lib('fontkit.min.js'); d.registerFontkit(fontkit) };
const out = b => new Blob([b], { type: 'application/pdf' });
const isPdf = f => f.type === 'application/pdf' || /\.pdf$/i.test(f.name);

/* fichier d'exemple fabriqué sur place */
async function demo(name, n, col = '#8f9b7e') {
  const { PDFDocument, rgb } = await L(), d = await PDFDocument.create(); await kit(d); const B = await d.embedFont(await fontBytes('Schibsted-900'), { subset: false }), R = await d.embedFont(await fontBytes('Schibsted-400'), { subset: false }), c = [1, 3, 5].map(i => parseInt(col.slice(i, i + 2), 16) / 255), im = await d.embedJpg(await (await toBlob(await toCanvas((await C.sample('car.webp')())[0]), 'image/jpeg', .95)).arrayBuffer());
  for (let i = 0; i < n; i++) { const p = d.addPage([595.28, 841.89]); p.drawRectangle({ x: 0, y: 700, width: 595, height: 142, color: rgb(...c) }); p.drawText(name, { x: 48, y: 750, size: 34, font: B, color: rgb(.07, .07, .07) }); if (i === 0) p.drawImage(im, { x: 48, y: 330, width: 499, height: 333 }); for (let k = 0; k < (i ? 22 : 8); k++)p.drawText(t('Texte d’exemple pour essayer l’outil avant d’y mettre vos propres documents.', 'Sample text so you can try the tool before using your own documents.'), { x: 48, y: (i ? 650 : 290) - k * 24, size: 13, font: R }) }
  return new File([await d.save()], name + '.pdf', { type: 'application/pdf' });
}
/* demande du mot de passe, dans la page */
const askPw = (host, name, again) => new Promise(r => { const f = text(again ? t('Mot de passe incorrect, réessayez', 'Wrong password, try again') : t('Mot de passe du fichier', 'File password'), '', null, { type: 'password' }), e = h('div.busy', h('form', { onsubmit: ev => { ev.preventDefault(); e.remove(); r(f.input.value) }, style: { display: 'grid', gap: '14px', width: 'min(340px,88%)' } }, h('b', name), f, h('div.row', h('button.pill', { type: 'submit' }, t('Ouvrir', 'Open')), btn(t('Annuler', 'Cancel'), () => { e.remove(); r(null) }, '.alt')))); host.append(e); f.input.focus() });
/* ouvre un PDF (ou une image, posée sur une page) : {name, bytes, js, pw} */
async function source(f, host) {
  if (!isPdf(f)) { const b = await fromImages([f], { size: 'fit' }); return { name: f.name, bytes: b, js: await openPdf(b), img: true } }
  const bytes = await f.arrayBuffer(); let pw, n = 0; for (; ;) try { return { name: f.name, bytes, js: await openPdf(bytes, pw), pw, size: f.size } } catch (e) { if (e?.name !== 'PasswordException') throw Error(t(`« ${f.name} » n’est pas un PDF lisible.`, `“${f.name}” is not a readable PDF.`)); pw = await askPw(host, f.name, n++ > 0); if (pw == null) throw new DOMException('', 'AbortError') }
}
async function edit(s) { const { PDFDocument } = await L(); try { return await PDFDocument.load(s.bytes, s.pw != null ? { password: s.pw } : {}) } catch (e) { throw Error(t(`« ${s.name} » est abîmé ou protégé, il ne peut pas être modifié.`, `“${s.name}” is damaged or locked and cannot be edited.`)) } }
async function assemble(pages) { // [{s,i,rot}] vers un nouveau PDF
  const { PDFDocument, degrees } = await L(), d = await PDFDocument.create(), m = new Map(); for (const s of new Set(pages.map(p => p.s))) { const e = await edit(s); try { const f = e.getForm(); if (f.getFields().length) f.flatten() } catch { } m.set(s, e) }
  const got = new Map(); for (const [s, e] of m) { const idx = pages.filter(p => p.s === s).map(p => p.i), cs = await d.copyPages(e, idx); got.set(s, cs) }
  for (const p of pages) { const c = got.get(p.s).shift(); if (p.rot) c.setRotation(degrees((c.getRotation().angle + p.rot + 360) % 360)); d.addPage(c) } return d.save();
}
async function fromImages(files, o) {
  const { PDFDocument } = await L(), d = await PDFDocument.create(), mm = 72 / 25.4;
  for (const f of files) {
    let b, im; const c = f.c || await toCanvas(f, 5000), jpg = f.type === 'image/jpeg' && !f.rot; if (jpg && c.width <= 5000) { try { const raw = await f.arrayBuffer(); if (!exifRot(raw)) im = await d.embedJpg(raw) } catch { } }
    if (!im) { let s = c; if (f.rot) { const q = f.rot % 180; s = canvas(q ? c.height : c.width, q ? c.width : c.height); const x = s.getContext('2d'); x.translate(s.width / 2, s.height / 2); x.rotate(f.rot * Math.PI / 180); x.drawImage(c, -c.width / 2, -c.height / 2) } b = await (await toBlob(s, 'image/jpeg', .92)).arrayBuffer(); im = await d.embedJpg(b) }
    if (o.size === 'fit') { const k = Math.min(1, 842 / Math.max(im.width, im.height)), p = d.addPage([im.width * k, im.height * k]); p.drawImage(im, { x: 0, y: 0, width: im.width * k, height: im.height * k }); continue }
    let [W, H] = [595.28, 841.89]; if (o.orient === 'l' || o.orient !== 'p' && im.width > im.height) [W, H] = [H, W]; const g = (o.margin || 0) * mm, k = Math.min((W - 2 * g) / im.width, (H - 2 * g) / im.height), p = d.addPage([W, H]); p.drawImage(im, { x: (W - im.width * k) / 2, y: (H - im.height * k) / 2, width: im.width * k, height: im.height * k })
  } return d.save();
}
const exifRot = b => { const v = new DataView(b); let o = 2; while (o < v.byteLength - 12) { const m = v.getUint16(o), l = v.getUint16(o + 2); if (m === 0xffe1 && v.getUint32(o + 4) === 0x45786966) { const T = o + 10, le = v.getUint16(T) === 0x4949, I0 = T + v.getUint32(T + 4, le), n = v.getUint16(I0, le); for (let i = 0; i < n; i++) { const e = I0 + 2 + i * 12; if (v.getUint16(e, le) === 0x112) return v.getUint16(e + 8, le) > 1 } return false } if ((m & 0xff00) !== 0xff00) break; o += 2 + l } return false };
const pagesOf = s => Array.from({ length: s.js.numPages }, (_, i) => ({ s, i, rot: 0 }));
const thumb = async (p, side = 300) => p.c ||= await pageCanvas(await p.s.js.getPage(p.i + 1), side);
const count = n => t(`${n} page${n > 1 ? 's' : ''}`, `${n} page${n > 1 ? 's' : ''}`);
/* écran de dépôt puis ouverture */
function begin(root, o, on) {
  const go = () => { const z = dropzone({ accept: PT, title: t('Déposez un PDF', 'Drop a PDF'), sample: async () => [await demo(t('Dossier', 'File'), 4)], ...o }, async fs => { try { const s = []; for (const f of fs) s.push(await source(f, z)); await on(s, fs) } catch (e) { fail(e) } }); z.style.position = 'relative'; root.replaceChildren(z); const d = o.doc; if (d?.blob && C.okType(new File([d.blob], d.name, { type: d.blob.type }), o.accept || PT)) { o.doc = null; z.take([new File([d.blob], d.name, { type: d.blob.type })]) } };
  go(); return go;
}
const other = go => btn(t('Autre fichier', 'Another file'), go, '.alt');
/* grille de pages */
function grid(stage, get, { acts, onmove, onpick }) {
  const g = h('div.pages'); stage.style.placeItems = 'start stretch'; stage.append(g); if (onmove) sortable(g, onmove); let run = 0;
  const draw = async () => { const me = ++run, ps = get(); g.replaceChildren(...ps.map((p, i) => { const s = h('span.p'); if (p.c) { s.append(p.c); p.c.style.transform = rotT(p) } const e = h('div.pg' + (p.off ? '.off' : ''), { 'data-i': i, tabIndex: 0, role: onpick ? 'button' : null }, onmove ? h('i.hdl', { style: { position: 'absolute', left: '6px', top: '6px', height: '26px' } }) : null, s, h('span', String(i + 1)), acts ? h('div.row', acts(p, i)) : null); if (onpick) { e.setAttribute('aria-pressed', !!p.on); e.style.cursor = 'pointer'; e.onclick = m => onpick(p, i, m); e.onkeydown = k => { if (k.key === ' ' || k.key === 'Enter') { k.preventDefault(); onpick(p, i, k) } } } p.slot = s; return e })); for (const p of ps) { if (me !== run) return; if (!p.c) { await thumb(p); if (me !== run) return; p.c.style.transform = rotT(p); p.slot.replaceChildren(p.c) } } };
  draw(); return draw;
}
const rotT = p => { const r = p.rot || 0; return `rotate(${r}deg)` + (r % 180 ? ' scale(.74)' : '') };

/* ---------- fusionner ---------- */
function merge(root, { k, doc }) {
  let items = []; const go = begin(root, { accept: MIX, multiple: true, title: t('Déposez vos PDF et vos images', 'Drop your PDFs and images'), sample: async () => [await demo(t('Contrat', 'Contract'), 2), await demo(t('Annexe', 'Appendix'), 1, '#e7eacb'), ...await C.sample('product.webp')()], doc }, s => { items = s; open() });
  function open() {
    const { stage, side } = layout(root), list = h('div.files'); stage.style.placeItems = 'start stretch'; stage.append(list); const info = h('p.hint');
    const draw = async () => { list.replaceChildren(...items.map((s, i) => { const im = h('span.im'); (s.th ||= pageCanvas0(s)).then(c => im.replaceChildren(c)); return h('div.file', { 'data-i': i }, h('i.hdl'), im, h('div', h('b', s.name), h('small', s.img ? t('Image', 'Image') : count(s.js.numPages))), h('div.row', { style: { flexWrap: 'nowrap', gap: '5px' } }, ibtn(I.u, t('Monter', 'Move up'), () => { move(items, i, i - 1); draw() }), ibtn(I.d, t('Descendre', 'Move down'), () => { move(items, i, i + 1); draw() }), ibtn(I.x, t('Retirer', 'Remove'), () => { items.splice(i, 1); items.length ? draw() : go() }))) })); info.textContent = count(items.reduce((a, s) => a + s.js.numPages, 0)) }; draw(); sortable(list, (a, b) => { move(items, a, b); draw() });
    const nm = text(t('Nom du fichier', 'File name'), t('Dossier complet', 'Complete file')); side.append(group(t('Votre PDF', 'Your PDF'), nm, info, h('p.hint', t('Glissez les lignes pour changer l’ordre.', 'Drag rows to change the order.')), h('div.row', btn(t('Ajouter', 'Add'), async () => { try { for (const f of await C.pick(MIX, true)) items.push(await source(f, stage)); draw() } catch (e) { fail(e) } }, '.alt'), btn(t('Vider', 'Clear'), go, '.alt'))), work(t('Fusionner', 'Merge'), async () => save(out(await assemble(items.flatMap(pagesOf))), (nm.input.value || 'document') + '.pdf', { tool: k }), '.main'));
  }
}
const pageCanvas0 = async s => pageCanvas(await s.js.getPage(1), 160);

/* ---------- diviser ---------- */
function split(root, { k, doc }) {
  const go = begin(root, { doc }, ([s]) => {
    const { stage, side } = layout(root), ps = pagesOf(s); ps[0].on = true; let mode = 'keep', last = 0; const n = h('p.hint'), upd = () => { const c = ps.filter(p => p.on).length; n.textContent = mode === 'each' ? t(`${ps.length} fichiers`, `${ps.length} files`) : t(`${c} page${c > 1 ? 's' : ''} choisie${c > 1 ? 's' : ''}`, `${c} page${c === 1 ? '' : 's'} selected`); go2.disabled = mode !== 'each' && !c };
    const draw = grid(stage, () => ps, { onpick(p, i, e) { if (e.shiftKey) { const [a, b] = [Math.min(last, i), Math.max(last, i)]; for (let j = a; j <= b; j++)ps[j].on = true } else p.on = !p.on; last = i; sync() } });
    const R = text(t('Pages', 'Pages'), '1', v => { const set = parse(v, ps.length); ps.forEach((p, i) => p.on = set.has(i)); paint(); upd() }, { ph: '1-3, 5' }), paint = () => stage.querySelectorAll('.pg').forEach((e, i) => e.setAttribute('aria-pressed', !!ps[i].on)), sync = () => { R.input.value = str(ps); paint(); upd() };
    const go2 = work(t('Télécharger', 'Download'), async () => { const b = base(s.name); if (mode === 'each') { const fs = []; for (const p of ps) fs.push([`${b} ${p.i + 1}.pdf`, out(await assemble([p]))]); return save(await zip(fs), b + '.zip', { tool: k, thumb: ps[0].c }) } await save(out(await assemble(ps.filter(p => mode === 'drop' ? !p.on : p.on))), `${b} ${t('extrait', 'extract')}.pdf`, { tool: k }) }, '.main');
    side.append(group(t('Que garder ?', 'What to keep?'), seg(t('Action', 'Action'), [['keep', t('Les pages choisies', 'Selected pages')], ['drop', t('Tout sauf elles', 'Everything else')], ['each', t('Une page par fichier', 'One page per file')]], mode, v => { mode = v; R.hidden = v === 'each'; upd() }), R, n, h('div.row', btn(t('Tout', 'All'), () => { ps.forEach(p => p.on = true); sync() }, '.alt'), btn(t('Aucune', 'None'), () => { ps.forEach(p => p.on = false); sync() }, '.alt'))), group(null, other(() => go())), go2); upd();
  });
}
const parse = (v, n) => { const s = new Set; for (const p of v.split(/[,; ]+/)) { const m = p.match(/^(\d+)(?:-(\d*))?$/); if (!m) continue; const a = +m[1], b = p.includes('-') ? +(m[2] || n) : a; for (let i = Math.min(a, b); i <= Math.max(a, b) && i <= n; i++)if (i > 0) s.add(i - 1) } return s };
const str = ps => { const r = []; for (let i = 0; i < ps.length; i++)if (ps[i].on) { let j = i; while (ps[j + 1]?.on) j++; r.push(j > i ? `${i + 1}-${j + 1}` : i + 1); i = j } return r.join(', ') };

/* ---------- tourner et trier ---------- */
function organize(root, { k, doc }) {
  const go = begin(root, { doc }, ([s]) => {
    const { stage, side } = layout(root); let ps = pagesOf(s), un = []; const snap = () => { un.push(ps.map(p => ({ ...p }))); if (un.length > 40) un.shift(); ub.disabled = false }, upd = () => { draw(); n.textContent = count(ps.length); dl.disabled = !ps.length }, n = h('p.hint', count(ps.length));
    const dl = work(t('Télécharger', 'Download'), async () => save(out(await assemble(ps)), `${base(s.name)} ${t('trié', 'sorted')}.pdf`, { tool: k }), '.main'), ub = ibtn(I.undo, t('Annuler', 'Undo'), () => { ps = un.pop() || ps; ub.disabled = !un.length; upd() }); ub.disabled = true;
    const draw = grid(stage, () => ps, { onmove(a, b) { snap(); move(ps, a, b); upd() }, acts: (p, i) => [ibtn(I.left, t('Avancer', 'Move earlier'), () => { snap(); move(ps, i, i - 1); upd() }), ibtn(I.rot, t('Tourner', 'Rotate'), () => { snap(); p.rot = (p.rot + 90) % 360; if (p.c) p.c.style.transform = rotT(p) }), ibtn(I.trash, t('Supprimer', 'Delete'), () => { snap(); ps.splice(i, 1); upd() })] });
    side.append(group(t('Pages', 'Pages'), n, h('p.hint', t('Glissez une page pour la déplacer.', 'Drag a page to move it.')), h('div.row', ub, btn(t('Tout tourner', 'Rotate all'), () => { snap(); ps.forEach(p => p.rot = (p.rot + 90) % 360); upd() }, '.alt'), btn(t('Inverser', 'Reverse'), () => { snap(); ps.reverse(); upd() }, '.alt')), btn(t('Ajouter un PDF', 'Add a PDF'), async () => { try { for (const f of await C.pick(MIX, true)) { const q = await source(f, stage); snap(); ps.push(...pagesOf(q)) } upd() } catch (e) { fail(e) } }, '.alt')), group(null, other(() => go())), dl);
  });
}

/* ---------- filigrane et numéros ---------- */
function watermark(root, { k, doc }) {
  const go = begin(root, { doc }, async ([s]) => {
    const { stage, side } = layout(root), o = { on: true, txt: t('BROUILLON', 'DRAFT'), op: 30, sz: 90, ang: 35, col: '#c8261b', num: true, pos: 'bc', fmt: 'n', from: 1 }; const view = h('div.view'); stage.append(view); let run = 0, pg = 1;
    const make = async only => {
      const { rgb, degrees } = await L(); let d = await edit(s), all = d.getPageCount(); if (only) { const q = await PDFLib.PDFDocument.create(); q.addPage((await q.copyPages(d, [only - 1]))[0]); d = q } await kit(d); const F = await d.embedFont(await fontBytes('Schibsted-900'), { subset: false }), G = await d.embedFont(await fontBytes('Schibsted-700'), { subset: false }), c = rgb(...[1, 3, 5].map(i => parseInt(o.col.slice(i, i + 2), 16) / 255));
      d.getPages().forEach((p, i) => {
        const R = ((p.getRotation().angle % 360) + 360) % 360, b = p.getCropBox(), [W, H] = R % 180 ? [b.height, b.width] : [b.width, b.height], P = (x, y) => R === 0 ? [b.x + x, b.y + y] : R === 90 ? [b.x + b.width - y, b.y + x] : R === 180 ? [b.x + b.width - x, b.y + b.height - y] : [b.x + y, b.y + b.height - x];
        if (o.on && o.txt.trim()) { let z = o.sz * W / 595; const w0 = F.widthOfTextAtSize(o.txt, z), max = Math.hypot(W, H) * .86; if (w0 > max) z *= max / w0; const w = F.widthOfTextAtSize(o.txt, z), a = o.ang * Math.PI / 180, x = W / 2 - Math.cos(a) * w / 2 + Math.sin(a) * z * .35, y = H / 2 - Math.sin(a) * w / 2 - Math.cos(a) * z * .35, [X, Y] = P(x, y); p.drawText(o.txt, { x: X, y: Y, size: z, font: F, color: c, opacity: o.op / 100, rotate: degrees(o.ang + R) }) }
        if (o.num) { const N = i + +o.from + (only ? only - 1 : 0), T = o.fmt === 'n' ? String(N) : o.fmt === 'nt' ? `${N} / ${all + +o.from - 1}` : `Page ${N}`, w = G.widthOfTextAtSize(T, 11), x = o.pos[1] === 'l' ? 40 : o.pos[1] === 'r' ? W - 40 - w : (W - w) / 2, [X, Y] = P(x, o.pos[0] === 't' ? H - 36 : 26); p.drawText(T, { x: X, y: Y, size: 11, font: G, rotate: degrees(R) }) }
      }); return d.save()
    };
    const paint = C.debounce(async () => { const me = ++run; try { const b = await make(pg), j = await openPdf(b), c = await pageCanvas(await j.getPage(1), 1100); j.destroy(); if (me === run) view.replaceChildren(c) } catch (e) { fail(e) } }, 120); paint(); const set = a => v => { o[a] = v; paint() };
    const A = h('div.grp', text(t('Texte', 'Text'), o.txt, set('txt')), h('div.seg', ...[t('COPIE', 'COPY'), t('BROUILLON', 'DRAFT'), t('CONFIDENTIEL', 'CONFIDENTIAL')].map(w => h('button', { type: 'button', onclick: () => { A.querySelector('input').value = w; set('txt')(w) } }, w))), color(t('Couleur', 'Colour'), o.col, set('col'), ['#c8261b', '#131113', '#8f9b7e', '#2545f0']), range(t('Opacité', 'Opacity'), { min: 5, max: 100, value: o.op, unit: ' %' }, set('op')), range(t('Taille', 'Size'), { min: 20, max: 180, value: o.sz }, set('sz')), range(t('Angle', 'Angle'), { min: -90, max: 90, value: o.ang, unit: '°' }, set('ang')));
    const B = h('div.grp', select(t('Position', 'Position'), [['bc', t('Bas, centre', 'Bottom centre')], ['br', t('Bas, droite', 'Bottom right')], ['bl', t('Bas, gauche', 'Bottom left')], ['tc', t('Haut, centre', 'Top centre')], ['tr', t('Haut, droite', 'Top right')], ['tl', t('Haut, gauche', 'Top left')]], o.pos, set('pos')), select(t('Style', 'Style'), [['n', '1'], ['nt', '1 / 12'], ['p', 'Page 1']], o.fmt, set('fmt')), text(t('Commencer à', 'Start at'), 1, v => { o.from = v || 1; paint() }, { type: 'number', min: 0 }));
    side.append(group(null, check(t('Filigrane', 'Watermark'), true, v => { A.hidden = !v; set('on')(v) }), A), group(null, check(t('Numéros de page', 'Page numbers'), true, v => { B.hidden = !v; set('num')(v) }), B), group(null, s.js.numPages > 1 && range(t('Page affichée', 'Page shown'), { min: 1, max: s.js.numPages, value: 1 }, v => { pg = v; paint() }), other(() => go())), work(t('Télécharger', 'Download'), async () => save(out(await make()), `${base(s.name)} ${t('marqué', 'marked')}.pdf`, { tool: k }), '.main'));
  });
}

/* ---------- signer / écrire : éléments posés sur les pages ---------- */
function annotate(mode) {
  return (root, { k, doc }) => {
    const go = begin(root, { doc, sample: async () => [await demo(mode === 'sign' ? t('Contrat', 'Contract') : t('Formulaire', 'Form'), 2)] }, async ([s]) => {
      await C.loadFaces(); const { stage, side } = layout(root); stage.style.placeItems = 'start center'; stage.style.alignContent = 'start'; stage.style.gap = '22px'; stage.style.maxHeight = '82vh'; stage.style.overflow = 'auto'; const P = []; let cur = 0, act = null, tool = mode === 'sign' ? 'sig' : 'text', st = { size: 13, col: '#1b2a8a', font: 'Schibsted' }, sigs = [];
      for (let i = 0; i < s.js.numPages; i++) {
        const p = await s.js.getPage(i + 1), v = p.getViewport({ scale: 1 }), sf = h('div', { style: { aspectRatio: `${v.width}/${v.height}`, width: `min(100%,${Math.round(v.width * 1.35)}px)`, background: '#fff', containerType: 'inline-size', boxShadow: '0 4px 26px #13111324' } }); stage.append(sf); const B = new C.Boxes(sf, { onselect: b => { if (b) { for (const q of P) if (q.B !== B && q.B.sel) q.B.select(null); cur = P.findIndex(q => q.B === B); act = b; sync(b) } else if (act && !B.items.includes(act)) act = null } }); P.push({ v, sf, B });
        sf.addEventListener('pointerdown', e => { if (e.target.closest('.box') || e.button) return; const R = sf.getBoundingClientRect(), x = (e.clientX - R.left) / R.width, y = (e.clientY - R.top) / R.height; cur = i; if (B.sel) { B.select(null); document.activeElement?.blur?.(); if (mode === 'sign') return } if (mode === 'edit') { e.preventDefault(); tool === 'text' ? addText('', i, x, y) : addText(tool, i, x, y, true) } });
        const io = new IntersectionObserver(async ([e]) => { if (!e.isIntersecting) return; io.disconnect(); const c = await pageCanvas(p, 1700); c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none'; sf.prepend(c) }, { root: stage, rootMargin: '400px' }); io.observe(sf)
      }
      const addImg = (c, i = cur, w = .3) => { const { v, B } = P[i], r = c.width / c.height, el = h('img', { src: c.toDataURL('image/png'), draggable: false, style: { width: '100%', height: '100%', display: 'block', pointerEvents: 'none' } }); B.add({ kind: 'img', c, x: .58, y: .8, w, h: w * v.width / r / v.height, ratio: r, el }); P[i].sf.scrollIntoView({ block: 'nearest', behavior: 'smooth' }) };
      function addText(txt, i = cur, x = .12, y = .74 + P[i].B.items.length % 5 * .045, mark) {
        const { v, B } = P[i], z = mark ? st.size * 1.5 : st.size, el = h('div', { contentEditable: 'plaintext-only', spellcheck: false, style: { font: `400 ${z / v.width * 100}cqw/1.2 Cu${st.font}`, color: st.col, whiteSpace: 'pre', minWidth: '.6em', outline: 'none', cursor: 'text' } }, txt); if (el.contentEditable !== 'plaintext-only') el.contentEditable = 'true';
        const b = B.add({ kind: 'text', el, x: mark ? x - z * .35 / v.width : x, y: y - z * .6 / v.height, w: .2, h: .03, auto: true, size: z, col: st.col, font: st.font, edit: () => el.focus() }); el.onblur = () => { if (!el.innerText.trim()) B.remove(b) }; el.onpointerdown = e => { if (document.activeElement === el) e.stopPropagation() }; if (!txt) setTimeout(() => { el.focus(); getSelection().selectAllChildren(el) }); return b
      }
      const style = b => { const v = P.find(p => p.B.items.includes(b)).v; b.el.style.font = `400 ${b.size / v.width * 100}cqw/1.2 Cu${b.font}`; b.el.style.color = b.col }, szr = range(t('Taille du texte', 'Text size'), { min: 6, max: 60, value: st.size }, v => { st.size = v; if (act?.kind === 'text') { act.size = v; style(act) } }), cr = color(t('Couleur', 'Colour'), st.col, v => { st.col = v; if (act?.kind === 'text') { act.col = v; style(act) } }, ['#131113', '#1b2a8a', '#c8261b', '#0b6b4f']), sync = b => { if (b.kind === 'text') { szr.set(Math.round(b.size)); cr.set(b.col) } };
      if (mode === 'sign') {
        const row = h('div.files'), list = () => row.replaceChildren(...sigs.map((c, i) => h('button.card2', { type: 'button', style: { background: '#fefefb', border: '2px solid var(--line)' }, title: t('Poser sur la page', 'Place on the page'), onclick: () => addImg(c) }, h('img', { src: c.toDataURL(), style: { maxHeight: '70px', maxWidth: '100%', margin: 'auto' } })))), have = c => { sigs = [c, ...sigs].slice(0, 3); list(); try { localStorage.setItem('cutova-sig', C.fit(c, 700).toDataURL()) } catch { } addImg(c) };
        const p = pad(), box = h('div.card2', p.el, h('div.row', ibtn(I.undo, t('Annuler', 'Undo'), () => p.undo()), btn(t('Effacer', 'Clear'), () => p.clear(), '.alt'), btn(t('Poser', 'Place'), () => { if (p.empty()) return toast(t('Dessinez d’abord votre signature.', 'Draw your signature first.')); have(p.get()); p.clear() })));
        try { const u = localStorage.getItem('cutova-sig'); if (u) { sigs = [await toCanvas(C.unData(u))]; list() } } catch { }
        side.append(group(t('Votre signature', 'Your signature'), box, row, btn(t('Importer une photo', 'Use a photo'), async () => { const [f] = await C.pick('image/*'); if (f) try { have(inkFrom(await toCanvas(f), { th: 40 })) } catch (e) { fail(e) } }, '.alt')), group(t('Ajouter', 'Add'), h('div.seg', ...[[t('Date', 'Date'), () => new Date().toLocaleDateString(C.lang() ? 'en-GB' : 'fr')], [t('Lu et approuvé', 'Read and approved'), () => t('Lu et approuvé', 'Read and approved')], [t('Texte', 'Text'), () => '']].map(([l, f]) => h('button', { type: 'button', onclick: () => addText(f()) }, l))), szr, cr));
      } else side.append(group(t('Outil', 'Tool'), h('p.hint', t('Cliquez sur la page à l’endroit voulu.', 'Click on the page where you want it.')), seg(t('Poser', 'Place'), [['text', t('Texte', 'Text')], ['✓', '✓'], ['✗', '✗'], ['●', '●']], tool, v => tool = v), select(t('Police', 'Font'), [['Schibsted', 'Schibsted'], ['Poppins', 'Poppins'], ['Lora', 'Lora']], st.font, v => { st.font = v; if (act?.kind === 'text') { act.font = v; style(act) } }), szr, cr));
      side.append(group(null, other(() => go())), work(t('Télécharger', 'Download'), async () => {
        const n = P.reduce((a, p) => a + p.B.items.length, 0); if (!n) throw Error(mode === 'sign' ? t('Posez d’abord votre signature.', 'Place your signature first.') : t('Écrivez d’abord quelque chose.', 'Write something first.'));
        const { rgb, degrees } = await L(), d = await edit(s); await kit(d); const F = {}, pg = d.getPages();
        for (const [i, p] of P.entries()) for (const b of p.B.items) {
          const R = ((pg[i].getRotation().angle % 360) + 360) % 360, { v, sf } = p, W = v.width, H = v.height;
          if (b.kind === 'img') { const [x, y] = v.convertToPdfPoint(b.x * W, (b.y + b.h) * H), im = await d.embedPng(await (await toBlob(b.c)).arrayBuffer()); pg[i].drawImage(im, { x, y, width: b.w * W, height: b.h * H, rotate: degrees(R) }) }
          else { const f = F[b.font] ||= await d.embedFont(await fontBytes(b.font + '-400'), { subset: false }), k0 = f.embedder.font, a = k0.ascent / k0.unitsPerEm, ds = -k0.descent / k0.unitsPerEm, c = rgb(...[1, 3, 5].map(j => parseInt(b.col.slice(j, j + 2), 16) / 255)); b.el.innerText.replace(/\n$/, '').split('\n').forEach((ln, j) => { const base = ((1.2 - a - ds) / 2 + a + j * 1.2) * b.size, X = b.x * W, Y = b.y * H + base, [x, y] = v.convertToPdfPoint(X, Y); if (/^[✓✗●]$/.test(ln.trim())) return markDraw(pg[i], ln.trim(), v, X, b.y * H, b.size, c, R); pg[i].drawText(ln, { x, y, size: b.size, font: f, color: c, rotate: degrees(R) }) }) }
        } await save(out(await d.save()), `${base(s.name)} ${mode === 'sign' ? t('signé', 'signed') : t('complété', 'filled')}.pdf`, { tool: k })
      }, '.main'));
    });
  };
}
function markDraw(p, m, v, X, Y, z, c) { const q = (a, b) => { const [x, y] = v.convertToPdfPoint(X + a * z, Y + b * z); return { x, y } }, l = (a, b) => p.drawLine({ start: q(...a), end: q(...b), thickness: z * .1, color: c, lineCap: 1 }); if (m === '✓') { l([.12, .66], [.34, .9]); l([.34, .9], [.74, .34]) } else if (m === '✗') { l([.14, .36], [.68, .9]); l([.68, .36], [.14, .9]) } else p.drawCircle({ ...q(.38, .64), size: z * .24, color: c }) }

/* ---------- protéger / déverrouiller ---------- */
function protect(root, { k, doc }) {
  const go = begin(root, { accept: MIX, doc, title: t('Déposez le document à protéger', 'Drop the document to protect') }, ([s]) => {
    const { stage, side } = layout(root); pageCanvas0(s).then(async () => stage.append(h('div.view', await pageCanvas(await s.js.getPage(1), 900)))); const a = text(t('Mot de passe', 'Password'), '', () => chk(), { type: 'password' }), b = text(t('Encore une fois', 'Once more'), '', () => chk(), { type: 'password' }), n = h('p.hint'), q = { print: true, copy: true };
    const chk = () => { const x = a.input.value, y = b.input.value; n.textContent = !x ? t('Notez-le bien : personne ne pourra le retrouver.', 'Write it down: nobody can recover it.') : x.length < 6 ? t('Un peu court, visez au moins 8 caractères.', 'A bit short, aim for 8 characters or more.') : y && x !== y ? t('Les deux mots de passe sont différents.', 'The two passwords differ.') : t('Notez-le bien : personne ne pourra le retrouver.', 'Write it down: nobody can recover it.'); dl.disabled = !x || x !== y };
    const dl = work(t('Protéger et télécharger', 'Protect and download'), async () => { const d = await edit(s), p = a.input.value; await d.encrypt({ userPassword: p, ownerPassword: q.print && q.copy ? p : p + crypto.randomUUID(), permissions: { printing: q.print ? 'highResolution' : false, copying: q.copy, modifying: false, annotating: q.copy, contentAccessibility: true } }); const o = await d.save(); let ok = false; try { await openPdf(o) } catch (e) { ok = e?.name === 'PasswordException' } if (!ok) throw Error(t('Le verrouillage a échoué, rien n’a été enregistré.', 'Locking failed, nothing was saved.')); await save(out(o), `${base(s.name)} ${t('protégé', 'protected')}.pdf`, { tool: k, thumb: stage.querySelector('canvas') }) }, '.main');
    side.append(group(t('Mot de passe', 'Password'), a, b, n), group(t('Une fois ouvert', 'Once open'), check(t('Autoriser l’impression', 'Allow printing'), true, v => q.print = v), check(t('Autoriser la copie du texte', 'Allow copying text'), true, v => q.copy = v)), group(null, other(() => go())), dl); chk();
  });
}
function unlock(root, { k, doc }) {
  const go = begin(root, { doc, title: t('Déposez le PDF protégé', 'Drop the protected PDF'), sample: null }, async ([s]) => {
    const { stage, side } = layout(root); stage.append(h('div.view', await pageCanvas(await s.js.getPage(1), 1000))); side.append(group(t('Ouvert', 'Open'), h('p.hint', s.pw != null ? t('Le mot de passe est bon. La copie téléchargée s’ouvrira directement.', 'The password is right. The downloaded copy will open straight away.') : t('Ce PDF n’a pas de mot de passe d’ouverture. La copie sera aussi sans restriction d’impression ou de copie.', 'This PDF has no opening password. The copy will also have no print or copy limits.'))), group(null, other(() => go())), work(t('Télécharger sans mot de passe', 'Download without password'), async () => { const o = await assemble(pagesOf(s)); await openPdf(o); await save(out(o), `${base(s.name)} ${t('déverrouillé', 'unlocked')}.pdf`, { tool: k }) }, '.main'));
  });
}

/* ---------- compresser ---------- */
async function squeeze(s, max, q, prog) {
  const { PDFName: N, PDFRawStream, PDFArray, decodePDFRawStream, PDFNumber } = await L(), d = await edit(s), X = d.context, all = X.enumerateIndirectObjects().filter(([, o]) => o instanceof PDFRawStream && o.dict.get(N.of('Subtype')) === N.of('Image')); let i = 0; const smask = new Set(); for (const [, o] of all) { const m = o.dict.get(N.of('SMask')); if (m) smask.add(m.toString()) }
  for (const [ref, o] of all) {
    prog(i++ / all.length); if (smask.has(ref.toString())) continue; const D = o.dict, get = a => D.lookup(N.of(a)), w = get('Width')?.asNumber?.(), H = get('Height')?.asNumber?.(); if (!w || w * H < 12000 || get('ImageMask')?.toString() === 'true' || get('Mask') || get('Decode')) continue; let f = get('Filter'); if (f instanceof PDFArray) { if (f.size() > 1) continue; f = f.lookup(0) } f = f?.toString(); let cs = get('ColorSpace'), n = 0; if (cs instanceof PDFArray) { if (cs.lookup(0).toString() === '/ICCBased') n = cs.lookup(1).dict.lookup(N.of('N')).asNumber() } else n = { '/DeviceRGB': 3, '/DeviceGray': 1 }[cs?.toString()] || 0; if (n !== 3 && n !== 1) continue;
    try {
      let c; if (f === '/DCTDecode') c = await toCanvas(new Blob([o.contents], { type: 'image/jpeg' })); else if (f === '/FlateDecode' && get('BitsPerComponent')?.asNumber() === 8 && !get('DecodeParms')) { const r = decodePDFRawStream(o).decode(); if (r.length < w * H * n) continue; c = canvas(w, H); const im = new ImageData(w, H), a = im.data; for (let p = 0, j = 0; p < w * H; p++, j += n) { a[p * 4] = r[j]; a[p * 4 + 1] = r[n === 3 ? j + 1 : j]; a[p * 4 + 2] = r[n === 3 ? j + 2 : j]; a[p * 4 + 3] = 255 } c.getContext('2d').putImageData(im, 0, 0) } else continue;
      const z = C.fit(c, max), b = new Uint8Array(await (await toBlob(z, 'image/jpeg', q)).arrayBuffer()); if (b.length >= o.contents.length * .95) continue; const nd = D.clone(X); nd.set(N.of('Width'), PDFNumber.of(z.width)); nd.set(N.of('Height'), PDFNumber.of(z.height)); nd.set(N.of('ColorSpace'), N.of('DeviceRGB')); nd.set(N.of('BitsPerComponent'), PDFNumber.of(8)); nd.set(N.of('Filter'), N.of('DCTDecode')); nd.delete(N.of('DecodeParms')); nd.set(N.of('Length'), PDFNumber.of(b.length)); X.assign(ref, PDFRawStream.of(nd, b))
    } catch (e) { console.warn('image ignorée', e) }
  } return d.save({ useObjectStreams: true });
}
async function flatten(s, dpi, q, prog) { const { PDFDocument } = await L(), d = await PDFDocument.create(); for (let i = 1; i <= s.js.numPages; i++) { prog(i / s.js.numPages); const p = await s.js.getPage(i), v = p.getViewport({ scale: 1 }), c = await pageCanvas(p, Math.max(v.width, v.height) * dpi / 72), im = await d.embedJpg(await (await toBlob(c, 'image/jpeg', q)).arrayBuffer()); d.addPage([v.width, v.height]).drawImage(im, { x: 0, y: 0, width: v.width, height: v.height }) } return d.save() }
function compress(root, { k, doc }) {
  const go = begin(root, { doc }, async ([s]) => {
    const { stage, side } = layout(root); stage.append(h('div.view', await pageCanvas(await s.js.getPage(1), 900))); let lv = 'm', fl = false, res = null, run = 0; const n = h('p.hint'), orig = s.size || s.bytes.byteLength;
    const make = async () => { const me = ++run; res = null; dl.disabled = true; stage.querySelector('.busy')?.remove(); const b = busy(stage, t('Compression', 'Compressing')); b.signal.onabort = () => { run++; go() }; const p = v => { if (me !== run) throw new DOMException('', 'AbortError'); b.set(v) }; try { const o = fl ? await flatten(s, { l: 150, m: 110, h: 80 }[lv], { l: .75, m: .6, h: .45 }[lv], p) : await squeeze(s, { l: 2200, m: 1400, h: 900 }[lv], { l: .8, m: .66, h: .48 }[lv], p); if (me !== run) return; res = o.length < orig ? o : new Uint8Array(s.bytes); const g = Math.round(100 - res.length / orig * 100); n.replaceChildren(h('b', `${size(orig)} → ${size(res.length)}`), g > 1 ? ` −${g} %` : ' ' + t('Ce PDF est déjà au plus léger ainsi.', 'This PDF is already as light as it gets this way.')); dl.disabled = false } catch (e) { fail(e) } b.done() };
    const dl = work(t('Télécharger', 'Download'), async () => save(out(res), `${base(s.name)} ${t('léger', 'light')}.pdf`, { tool: k }), '.main');
    side.append(group(t('Compression', 'Compression'), seg(t('Niveau', 'Level'), [['l', t('Légère', 'Light')], ['m', t('Moyenne', 'Medium')], ['h', t('Forte', 'Strong')]], lv, v => { lv = v; make() }), check(t('Transformer les pages en images', 'Turn pages into images'), false, v => { fl = v; make() }), h('p.hint', t('Utile pour les scans. Le texte ne pourra plus être sélectionné.', 'Good for scans. Text can no longer be selected.')), n), group(null, other(() => go())), dl); make();
  });
}

/* ---------- PDF vers JPG et retour ---------- */
function toJpg(root, { k, doc }) {
  const go = begin(root, { doc }, ([s]) => {
    const { stage, side } = layout(root), ps = pagesOf(s); ps.forEach(p => p.on = true); let dpi = 150, ty = 'image/jpeg'; const upd = () => { const c = ps.filter(p => p.on).length; dl.disabled = !c; dl.textContent = c > 1 ? t(`Télécharger ${c} images`, `Download ${c} images`) : t('Télécharger', 'Download') };
    grid(stage, () => ps, { onpick(p) { p.on = !p.on; stage.querySelectorAll('.pg').forEach((e, i) => e.setAttribute('aria-pressed', !!ps[i].on)); upd() } });
    const dl = work('', async () => { const b = busy(stage, t('Conversion', 'Converting')), sel = ps.filter(p => p.on), fs = []; try { for (const [i, p] of sel.entries()) { b.check(); b.set(i / sel.length); const g = await s.js.getPage(p.i + 1), v = g.getViewport({ scale: 1 }); fs.push([`${base(s.name)} ${p.i + 1}.${C.EXT[ty]}`, await toBlob(await pageCanvas(g, Math.max(v.width, v.height) * dpi / 72), ty, .92)]) } } finally { b.done() } fs.length === 1 ? await save(fs[0][1], fs[0][0], { tool: k }) : await save(await zip(fs), base(s.name) + ' images.zip', { tool: k, thumb: sel[0].c }) }, '.main'); upd();
    side.append(group(t('Images', 'Images'), seg(t('Format', 'Format'), [['image/jpeg', 'JPG'], ['image/png', 'PNG']], ty, v => ty = v), seg(t('Qualité', 'Quality'), [[96, t('Écran', 'Screen')], [150, t('Bonne', 'Good')], [300, t('Impression', 'Print')]], dpi, v => dpi = +v), h('p.hint', t('Cliquez sur une page pour la retirer.', 'Click a page to leave it out.'))), group(null, other(() => go())), dl);
  });
}
function fromJpg(root, { k, doc }) {
  let it = []; const load = async fs => { for (const f of fs) { try { const c = await toCanvas(f, 5000); f.c = c; f.rot = 0; it.push({ f, c: C.fit(c, 300), rot: 0 }) } catch (e) { toast(`${f.name} : ${e.message}`, true) } } }, start = () => { it = []; const z = dropzone({ accept: 'image/*', multiple: true, title: t('Déposez vos images', 'Drop your images'), sample: async () => [...await C.sample('person.webp')(), ...await C.sample('car.webp')()] }, async fs => { await load(fs); it.length ? open() : 0 }); root.replaceChildren(z); if (doc?.blob?.type.startsWith('image/')) { const d = doc; doc = null; z.take([new File([d.blob], d.name, { type: d.blob.type })]) } };
  function open() {
    const { stage, side } = layout(root), o = { size: 'a4', orient: 'auto', margin: 10 }, upd = () => { if (!it.length) return start(); draw() }, draw = grid(stage, () => it, { onmove(a, b) { move(it, a, b); draw() }, acts: (p, i) => [ibtn(I.left, t('Avancer', 'Move earlier'), () => { move(it, i, i - 1); draw() }), ibtn(I.rot, t('Tourner', 'Rotate'), () => { p.rot = p.f.rot = (p.rot + 90) % 360; p.c.style.transform = rotT(p) }), ibtn(I.x, t('Retirer', 'Remove'), () => { it.splice(i, 1); upd() })] });
    const A = seg(t('Sens', 'Direction'), [['auto', 'Auto'], ['p', t('Portrait', 'Portrait')], ['l', t('Paysage', 'Landscape')]], 'auto', v => o.orient = v), M = range(t('Marge', 'Margin'), { min: 0, max: 40, value: 10, unit: ' mm' }, v => o.margin = v), nm = text(t('Nom du fichier', 'File name'), 'images');
    side.append(group(t('Pages', 'Pages'), seg(t('Taille', 'Size'), [['a4', 'A4'], ['fit', t('Celle de l’image', 'Image size')]], 'a4', v => { o.size = v; A.hidden = M.hidden = v === 'fit' }), A, M, nm), group(null, h('div.row', btn(t('Ajouter', 'Add'), async () => { await load(await C.pick('image/*', true)); draw() }, '.alt'), btn(t('Vider', 'Clear'), start, '.alt'))), work(t('Créer le PDF', 'Create PDF'), async () => save(out(await fromImages(it.map(i => i.f), o)), (nm.input.value || 'images') + '.pdf', { tool: k }), '.main'));
  } start();
}
export default { 'merge-pdf': merge, 'split-pdf': split, 'organize-pdf': organize, 'watermark-pdf': watermark, 'sign-pdf': annotate('sign'), 'edit-pdf': annotate('edit'), 'protect-pdf': protect, 'unlock-pdf': unlock, 'compress-pdf': compress, 'pdf-to-jpg': toJpg, 'jpg-to-pdf': fromJpg };
