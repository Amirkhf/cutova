/** PDF en Word : relit le texte, les titres, les listes, les tableaux et les images d'un PDF, et en refait un document modifiable. */
import * as C from './core.js';
import { begin, count, other, parse } from './pdf.js';
const { h, t, btn, work, seg, check, text, group, layout, canvas, toBlob, save, busy, base, lib, pageCanvas } = C;

const mid = a => [...a].sort((x, y) => x - y)[a.length >> 1] || 0;
const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
const hex = c => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) ? c.slice(1).toUpperCase() : null;
const BULLET = /^\s*([•●▪■◦‣∙·–\-*])\s+/;

/** Polices et images d'une page, lues dans ses instructions de dessin. */
async function drawn(page, v) {
  const ops = await page.getOperatorList(), O = pdfjsLib.OPS, stack = [], imgs = [], colors = []; let m = v.transform, col = null;
  for (const [i, fn] of ops.fnArray.entries()) {
    const a = ops.argsArray[i];
    if (fn === O.save) stack.push([m, col]); else if (fn === O.restore) [m, col] = stack.pop() || [m, col]; else if (fn === O.transform) m = mul(m, a);
    else if (fn === O.paintFormXObjectBegin) { stack.push([m, col]); if (a[0]) m = mul(m, a[0]) } else if (fn === O.paintFormXObjectEnd) [m, col] = stack.pop() || [m, col];
    else if (fn === O.setFillRGBColor) col = hex(a[0]) || (a.length > 2 ? [...a].slice(0, 3).map(x => Math.round(x).toString(16).padStart(2, '0')).join('').toUpperCase() : null);
    else if (fn === O.showText) for (const g of a[0]) { for (const ch of (g?.unicode || '').replace(/\s/g, '')) colors.push([ch, col]) }
    else if (fn === O.paintImageXObject || fn === O.paintInlineImageXObject) imgs.push({ ref: fn === O.paintImageXObject ? a[0] : null, data: fn === O.paintImageXObject ? null : a[0], x: Math.min(m[4], m[4] + m[0] + m[2]), y: Math.min(m[5], m[5] + m[1] + m[3]), w: Math.hypot(m[0], m[1]), h: Math.hypot(m[2], m[3]) });
  }
  return { imgs, colors };
}
async function picture(page, im) {
  const o = im.data || await new Promise(r => { const s = setTimeout(() => r(null), 5000), store = im.ref.startsWith('g_') ? page.commonObjs : page.objs; store.get(im.ref, x => { clearTimeout(s); r(x) }) }); if (!o) return null;
  const c = canvas(o.width, o.height), x = c.getContext('2d'); if (o.bitmap) x.drawImage(o.bitmap, 0, 0); else if (o.data) { const n = o.width * o.height, d = new ImageData(o.width, o.height), k = o.data.length / n; if (k !== 3 && k !== 4) return null; for (let i = 0; i < n; i++) { for (let j = 0; j < 3; j++) d.data[i * 4 + j] = o.data[i * k + j]; d.data[i * 4 + 3] = k === 4 ? o.data[i * 4 + 3] : 255 } x.putImageData(d, 0, 0) } else return null;
  const s = C.fit(c, 1800), clear = (() => { const p = C.fit(c, 80), q = p.getContext('2d').getImageData(0, 0, p.width, p.height).data; for (let i = 3; i < q.length; i += 4) if (q[i] < 250) return true })(); const b = await toBlob(s, clear ? 'image/png' : 'image/jpeg', .9); return { type: clear ? 'png' : 'jpg', data: new Uint8Array(await b.arrayBuffer()) };
}
/** Morceaux de texte placés : {s, x, y (ligne de base), w, z (taille), b, i, f, c}. */
async function pieces(page, v, colors) {
  const tc = await page.getTextContent(), name = {}, out = []; let n = 0; // les lettres dessinées portent leur couleur : on les suit dans le même ordre
  for (const it of tc.items) {
    if (it.str === undefined) continue; const word = it.str.replace(/\s/g, ''); if (!word) continue; let c = null; for (let j = n; j < Math.min(colors.length, n + 40); j++) if (colors[j][0] === word[0]) { c = colors[j][1]; n = j + word.length; break }
    if (!(it.fontName in name)) { try { name[it.fontName] = page.commonObjs.get(it.fontName)?.name || '' } catch { name[it.fontName] = '' } }
    const m = mul(v.transform, it.transform), z = Math.hypot(m[2], m[3]) || it.height || 10, F = name[it.fontName].replace(/^[A-Z]{6}\+/, ''); if (Math.abs(m[1]) > Math.abs(m[0])) continue; // texte vertical
    out.push({ s: it.str, x: m[4], y: m[5], w: it.width * v.scale, z, b: /bold|black|heavy|semibold|demi|-7\d\d|-8\d\d|-9\d\d/i.test(F), i: /italic|oblique/i.test(F), f: F.split(/[-,]/)[0].replace(/(MT|PS)+$/, '').replace(/([a-z])([A-Z])/g, '$1 $2') || (/serif/.test(tc.styles[it.fontName]?.fontFamily) && !/sans/.test(tc.styles[it.fontName]?.fontFamily) ? 'Times New Roman' : 'Calibri'), c });
  }
  return out;
}
/** Regroupe les morceaux en segments : même ligne, sans grand blanc entre eux. */
function segments(P) {
  const rows = []; for (const p of [...P].sort((a, b) => a.y - b.y || a.x - b.x)) { const r = rows.findLast(r => Math.abs(r.y - p.y) < Math.min(r.z, p.z) * .35); if (r) { r.p.push(p); r.z = Math.max(r.z, p.z) } else rows.push({ y: p.y, z: p.z, p: [p] }) }
  const S = []; for (const r of rows) { r.p.sort((a, b) => a.x - b.x); let s = null; for (const p of r.p) { const gap = s ? p.x - (s.x + s.w) : 0; if (s && gap < Math.max(p.z, s.z) * 1.35) { if (gap > p.z * .14 && !/\s$/.test(s.r.at(-1).s) && !/^\s/.test(p.s)) s.r.at(-1).s += ' '; s.r.push({ ...p }); s.w = p.x + p.w - s.x; s.z = Math.max(s.z, p.z) } else S.push(s = { x: p.x, y: r.y, w: p.w, z: p.z, r: [{ ...p }] }) } } return S;
}
/** Une gouttière verticale vide sépare deux colonnes de texte ; rend sa position, ou null. */
function gutter(S) {
  if (S.length < 8) return null; const x0 = Math.min(...S.map(s => s.x)), x1 = Math.max(...S.map(s => s.x + s.w)); let best = null;
  const ev = S.map(s => [s.x, s.x + s.w]).sort((a, b) => a[0] - b[0]); let end = ev[0][1]; for (const [a, b] of ev) { if (a - end > 11 && a > x0 + (x1 - x0) * .16 && end < x1 - (x1 - x0) * .16 && (!best || a - end > best[1] - best[0])) best = [end, a]; end = Math.max(end, b) }
  if (!best) return null; const g = (best[0] + best[1]) / 2, L = S.filter(s => s.x < g), R = S.filter(s => s.x >= g); if (L.length < 4 || R.length < 4) return null;
  const small = L.length < R.length ? L : R, big = small === L ? R : L, same = small.filter(a => big.some(b => Math.abs(a.y - b.y) < 2)).length / small.length; return same > .75 && Math.abs(L.length - R.length) < Math.max(L.length, R.length) * .5 ? null : g; // lignes en face à face : c'est un tableau
}
/** Suite de blocs d'une zone : paragraphes, titres, listes et tableaux, dans l'ordre de lecture. */
function flow(S, imgs, body) {
  const rows = []; for (const s of [...S].sort((a, b) => a.y - b.y || a.x - b.x)) { const r = rows.at(-1); if (r && Math.abs(r.y - s.y) < 3) r.c.push(s); else rows.push({ y: s.y, z: s.z, c: [s] }) } rows.forEach(r => { r.c.sort((a, b) => a.x - b.x); r.z = Math.max(...r.c.map(s => s.z)) });
  const X0 = Math.min(...S.map(s => s.x)), X1 = Math.max(...S.map(s => s.x + s.w)), B = [], pics = [...imgs].sort((a, b) => a.y - b.y); const flush = y => { while (pics.length && pics[0].y < y) { const im = pics.shift(); B.push({ t: 'img', im, y: im.y }) } };
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i]; flush(r.y - r.z * .5);
    // tableau : au moins deux lignes de suite avec plusieurs cases alignées
    if (r.c.length > 1) { let j = i, cols = []; const near = s => cols.find(c => Math.abs(c.x - s.x) < 8 || Math.abs(c.e - (s.x + s.w)) < 8 || s.x < c.e && s.x + s.w > c.x); while (j < rows.length && (rows[j].c.length > 1 || j > i && j + 1 < rows.length && rows[j + 1].c.length > 1 && near(rows[j].c[0])) && (j === i || rows[j].y - rows[j - 1].y < Math.max(rows[j].z, rows[j - 1].z) * 3.6)) { for (const s of rows[j].c) { const c = near(s); if (c) { c.x = Math.min(c.x, s.x); c.e = Math.max(c.e, s.x + s.w) } else cols.push({ x: s.x, e: s.x + s.w }) } j++ }
      cols.sort((a, b) => a.x - b.x); if (j - i > 1 && cols.length < 13) { const T = []; for (const q of rows.slice(i, j)) { const cells = cols.map(() => []); for (const s of q.c) { let k = cols.findIndex(c => s.x < c.e && s.x + s.w > c.x); if (k < 0) k = 0; cells[k].push(s) } if (T.length && !cells[0].length && cells.filter(c => c.length).length === 1) { const k = cells.findIndex(c => c.length); T.at(-1)[k].push(...cells[k]) } else T.push(cells) } B.push({ t: 'table', rows: T, cols, y: r.y }); i = j - 1; continue } }
    const s = { ...r.c[0], r: r.c.flatMap((c, k) => k ? [{ ...c.r[0], s: '\t' }, ...c.r] : c.r), w: r.c.at(-1).x + r.c.at(-1).w - r.c[0].x, tabs: r.c.slice(1).map((c, k) => k === r.c.length - 2 && Math.abs(c.x + c.w - X1) < 6 ? [c.x + c.w - X0, 1] : [c.x - X0, 0]) }, first = s.r[0]?.s || '', li = BULLET.test(first + (first.length < 2 ? ' ' : '')), num = /^\s*\d{1,2}[.)]\s/.test(s.r.map(q => q.s).join('')), prev = B.at(-1), P = prev?.t === 'p' && prev, bold = s.r.every(q => q.b || !q.s.trim()), mx = (s.x + s.x + s.w) / 2, center = Math.abs(mx - (X0 + X1) / 2) < 4 && s.x > X0 + 14 && s.w < (X1 - X0) * .9, right = !center && s.x > X0 + (X1 - X0) * .45 && Math.abs(s.x + s.w - X1) < 3;
    const joins = P && r.c.length < 2 && !P.tabs?.length && !li && !num && Math.abs(P.z - s.z) < .8 && P.bold === bold && P.center === center && P.right === right && s.y - P.last < P.z * 1.75 && (center || right || (P.li ? s.x > P.x + 3 : Math.abs(s.x - P.x) < 3 || P.n === 1 && s.x < P.x && P.x - s.x < 40) && P.end > X1 - Math.max(70, (X1 - X0) * .2));
    if (joins) { const l = P.r.at(-1); if (/[a-zà-ÿ]-$/i.test(l.s) && !/\s-$/.test(l.s)) l.s = l.s.slice(0, -1); else if (!/\s$/.test(l.s)) l.s += ' '; P.r.push(...s.r); P.last = s.y; P.end = s.x + s.w; P.n++; continue }
    if (li) { const q = { ...s.r[0], s: s.r[0].s.replace(/^\s*[•●▪■◦‣∙·–\-*]\s*/, '') }; s.r = [q, ...s.r.slice(1)].filter((x, k) => k || x.s) }
    B.push({ t: 'p', tabs: s.tabs, r: s.r.map(q => ({ ...q })), x: s.x, y: s.y, last: s.y, end: s.x + s.w, z: s.z, bold, center, right, li, n: 1, left: s.x - X0, gap: prev ? s.y - (prev.last ?? prev.y) : 0, head: !li && s.z > body * 1.55 ? 1 : !li && s.z > body * 1.18 ? 2 : !li && !num && bold && s.w < (X1 - X0) * .7 && s.z >= body * .98 ? 3 : 0 });
  } flush(1e9); return B;
}
/** Lit une page. Sans texte (scan), `scan` est vrai. */
async function readPage(js, n) {
  const page = await js.getPage(n), v = page.getViewport({ scale: 1 }), { imgs, colors } = await drawn(page, v), P = await pieces(page, v, colors), S = segments(P), body = mid(P.flatMap(p => Array(Math.min(40, p.s.length)).fill(p.z))) || 11, big = imgs.filter(i => i.w > 14 && i.h > 14);
  const scan = P.reduce((a, p) => a + p.s.trim().length, 0) < 12, g = scan ? null : gutter(S), all = big.filter(i => i.w * i.h < v.width * v.height * .85), blocks = []; for (const im of all) im.pic = await picture(page, im).catch(() => null); const ok = all.filter(i => i.pic);
  if (g) { const top = S.filter(s => s.x < g && s.x + s.w > g); blocks.push({ t: 'cols', g, y: Math.min(...S.map(s => s.y)), a: flow(S.filter(s => s.x < g), ok.filter(i => i.x + i.w / 2 < g), body), b: flow(S.filter(s => s.x >= g), ok.filter(i => i.x + i.w / 2 >= g), body), top }) } else if (S.length || ok.length) blocks.push(...(S.length ? flow(S, ok, body) : ok.map(im => ({ t: 'img', im }))));
  const xs = S.map(s => s.x), x1 = S.map(s => s.x + s.w); return { n, page, scan, blocks, body, size: [v.width, v.height], left: xs.length ? Math.min(...xs) : 50, right: x1.length ? v.width - Math.max(...x1) : 50, top: S.length ? Math.min(...S.map(s => s.y - s.z)) : 50 };
}
const plain = bs => bs.map(b => b.t === 'cols' ? plain(b.a) + '\n' + plain(b.b) : b.t === 'table' ? b.rows.map(r => r.map(c => c.flatMap(s => s.r.map(q => q.s)).join('').trim()).join('\t')).join('\n') : b.t === 'p' ? (b.li ? '• ' : '') + b.r.map(q => q.s).join('') : '').filter(Boolean).join('\n');

async function build(pages, { pics, exact }) {
  await lib('docx.js'); const D = docx, tw = v => Math.max(0, Math.round(v * 20)), none = { style: D.BorderStyle.NONE, size: 0, color: 'auto' }, line = { style: D.BorderStyle.SINGLE, size: 4, color: 'BFC4B2' }, all = b => ({ top: b, bottom: b, left: b, right: b, insideHorizontal: b, insideVertical: b });
  const runs = r => { const out = []; for (const q of r) { const l = out.at(-1), k = [q.b, q.i, q.f, Math.round(q.z * 2), q.c].join(); if (l?.k === k) l.s += q.s; else out.push({ k, ...q }) } return out.flatMap(q => q.s.split('\t').map((s, i) => new D.TextRun({ children: i ? [new D.Tab(), s] : [s], bold: q.b, italics: q.i, font: q.f, size: Math.max(12, Math.round(q.z * 2)), color: q.c && q.c !== 'FFFFFF' ? q.c : undefined }))) };
  const pic = (b, room) => { const k = Math.min(1, room / b.im.w) * 96 / 72; return new D.Paragraph({ spacing: { after: 120 }, children: [new D.ImageRun({ type: b.im.pic.type, data: b.im.pic.data, transformation: { width: Math.round(b.im.w * k), height: Math.round(b.im.h * k) } })] }) };
  const para = b => new D.Paragraph({ children: runs(b.r), ...(b.head ? { heading: [, D.HeadingLevel.HEADING_1, D.HeadingLevel.HEADING_2, D.HeadingLevel.HEADING_3][b.head], keepNext: true } : {}), ...(b.li ? { bullet: { level: b.left > 40 ? 1 : 0 } } : {}), tabStops: b.tabs.map(([p, e]) => ({ type: e ? D.TabStopType.RIGHT : D.TabStopType.LEFT, position: tw(p) })), alignment: b.center ? 'center' : b.right ? 'right' : 'left', indent: !b.li && !b.center && !b.right && b.left > 8 ? { left: tw(b.left) } : undefined, spacing: { before: tw(Math.min(30, Math.max(0, b.gap - b.z * 1.5))), after: 40, line: 264 } });
  const make = (bs, room) => bs.flatMap(b => {
    if (b.t === 'img') return pics ? [pic(b, room)] : []; if (b.t === 'p') return [para(b)];
    if (b.t === 'table') { const w = b.cols.map((c, i) => Math.max(24, (b.cols[i + 1]?.x ?? Math.max(c.e, b.cols[0].x + room)) - c.x)), S = w.reduce((a, x) => a + x, 0), spread = f => b.cols.map((_, i) => { const v = b.rows.slice(b.rows.length > 2 ? 1 : 0).map(r => r[i]).filter(c => c.length).map(f); return v.length > 1 ? Math.max(...v) - Math.min(...v) : 0 }), le = spread(c => c[0].x), ri = spread(c => c.at(-1).x + c.at(-1).w), end = b.cols.map((_, i) => ri[i] + 1 < le[i]); return [new D.Table({ width: { size: tw(Math.min(room, S)), type: D.WidthType.DXA }, columnWidths: w.map(x => tw(x * Math.min(1, room / S))), borders: all(line), rows: b.rows.map(r => new D.TableRow({ cantSplit: true, children: r.map((c, i) => new D.TableCell({ width: { size: tw(w[i] * Math.min(1, room / S)), type: D.WidthType.DXA }, margins: { top: 50, bottom: 50, left: 80, right: 80 }, children: [new D.Paragraph({ children: runs(c.flatMap((s, k) => k ? [{ ...s.r[0], s: ' ' }, ...s.r] : s.r)), alignment: end[i] ? 'right' : 'left' })] })) })) }), new D.Paragraph({ spacing: { after: 60 }, children: [] })] }
    const cell = (l, w) => new D.TableCell({ width: { size: tw(w), type: D.WidthType.DXA }, margins: { right: 160 }, children: l.length ? l : [new D.Paragraph('')] }), W = room, a = Math.max(60, b.g - b.x0); return [new D.Table({ width: { size: tw(W), type: D.WidthType.DXA }, columnWidths: [tw(a), tw(W - a)], borders: all(none), rows: [new D.TableRow({ children: [cell(make(b.a, a - 10), a), cell(make(b.b, W - a - 6), W - a)] })] })];
  });
  const sections = []; for (const p of pages) {
    const [w, H] = p.size; p.edge = Math.max(24, Math.min(p.right, p.left)); const whole = exact || p.scan, m = whole ? 0 : 1; let children; if (whole) { const c = await pageCanvas(p.page, Math.max(w, H) * 2.1), b = await toBlob(c, 'image/jpeg', .85); children = [new D.Paragraph({ children: [new D.ImageRun({ type: 'jpg', data: new Uint8Array(await b.arrayBuffer()), transformation: { width: Math.round(w * 96 / 72), height: Math.round(H * 96 / 72 - 4) }, floating: { horizontalPosition: { relative: D.HorizontalPositionRelativeFrom.PAGE, offset: 0 }, verticalPosition: { relative: D.VerticalPositionRelativeFrom.PAGE, offset: 0 } } })] })] } else { p.blocks.forEach(b => b.x0 = p.left); children = make(p.blocks, w - p.left - p.edge); if (children.at(-1) instanceof D.Table) children.push(new D.Paragraph('')) }
    sections.push({ properties: { type: D.SectionType.NEXT_PAGE, page: { size: { width: tw(w), height: tw(H) }, margin: { left: tw(m * p.left), right: tw(m * p.edge), top: tw(m * Math.min(90, Math.max(24, p.top))), bottom: tw(m * 36), header: 0, footer: 0 } } }, children });
  }
  const f = mid(pages.map(p => p.body)) || 11; return D.Packer.toBlob(new D.Document({ creator: 'Cutova', styles: { default: { document: { run: { font: 'Calibri', size: Math.round(f * 2) } }, ...Object.fromEntries([1, 2, 3].map(n => [`heading${n}`, { run: { color: '000000' }, paragraph: {} }])) } }, sections }));
}

export default function pdfToWord(root, { k, doc }) {
  const go = begin(root, { doc }, ([s]) => {
    const { stage, side } = layout(root), view = h('div.view.txt'), o = { pics: true, exact: false, only: '' }, n = h('p.hint'); let got = null; stage.append(view);
    const chosen = () => { const set = o.only.trim() && parse(o.only, s.js.numPages); return set?.size ? got.filter(p => set.has(p.n - 1)) : got }, show = () => { const l = chosen(), scans = l.filter(p => p.scan).length, words = plain(l.flatMap(p => p.blocks)); view.replaceChildren(...l.slice(0, 30).map(p => h('section', p.scan || o.exact ? h('p.hint', t(`Page ${p.n} : gardée en image`, `Page ${p.n}: kept as a picture`)) : draw(p.blocks)))); n.textContent = `${count(l.length)}, ${t(`${words.split(/\s+/).filter(Boolean).length} mots`, `${words.split(/\s+/).filter(Boolean).length} words`)}`; warn.hidden = !scans || o.exact; warn.textContent = t(scans === l.length ? 'Ce PDF est un scan : il n’y a pas de texte à reprendre. Les pages iront dans Word comme des images.' : `${scans} page${scans > 1 ? 's sont des scans' : ' est un scan'}, gardée${scans > 1 ? 's' : ''} en image.`, scans === l.length ? 'This PDF is a scan: there is no text to extract. Pages go into Word as pictures.' : `${scans} page${scans > 1 ? 's are scans' : ' is a scan'}, kept as pictures.`); tx.disabled = !words.trim(); dl.disabled = !l.length };
    const draw = bs => bs.map(b => b.t === 'cols' ? h('div.two', h('div', draw(b.a)), h('div', draw(b.b))) : b.t === 'table' ? h('table', b.rows.map(r => h('tr', r.map(c => h('td', c.flatMap(q => q.r.map(x => x.s)).join('')))))) : b.t === 'img' ? h('p.hint', '▨ ' + t('Image', 'Picture')) : h(b.head ? `h${b.head + 2}` : 'p', { style: { textAlign: b.center ? 'center' : b.right ? 'right' : '' } }, (b.li ? '• ' : '') + b.r.map(q => q.s).join('')));
    const warn = h('p.hint'), tx = btn(t('Texte seul (.txt)', 'Plain text (.txt)'), () => save(new Blob([plain(chosen().flatMap(p => p.blocks))], { type: 'text/plain;charset=utf-8' }), base(s.name) + '.txt', { tool: k }), '.alt'), dl = work(t('Télécharger en Word', 'Download Word'), async () => save(await build(chosen(), o), base(s.name) + '.docx', { tool: k, thumb: await pageCanvas(await s.js.getPage(chosen()[0].n), 500) }), '.main'); dl.disabled = tx.disabled = true;
    side.append(group(t('Votre document', 'Your document'), seg(t('Résultat', 'Result'), [['', t('Texte modifiable', 'Editable text')], ['1', t('Copie en images', 'Picture copy')]], '', v => { o.exact = !!v; pc.hidden = !!v; show() }), s.js.numPages > 1 && text(t('Pages', 'Pages'), '', v => { o.only = v; show() }, { ph: t('Toutes, ou 1-3, 5', 'All, or 1-3, 5') }), n, warn), group(null, tx, other(() => go())), dl);
    const pc = check(t('Garder les images', 'Keep pictures'), true, v => o.pics = v); n.before(pc);
    (async () => { const b = busy(stage, t('Lecture du PDF', 'Reading the PDF')); try { const l = []; for (let i = 1; i <= s.js.numPages; i++) { b.check(); b.set(i / s.js.numPages); l.push(await readPage(s.js, i)) } got = l; show() } catch (e) { C.fail(e); if (b.signal.aborted) go() } finally { b.done() } })();
  });
}
