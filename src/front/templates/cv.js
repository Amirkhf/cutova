/** Modèles de CV : chacun décrit une page A4 pour pdfmake. Le texte reste du vrai texte, sélectionnable et lisible par les logiciels de tri. */
import * as C from '../core.js';
import { t } from '../core.js';
import { LINE } from './kit.js';
const A4 = [595.28, 841.89], W = A4[0], PH = A4[1];
export const lines = s => String(s || '').split(/\n/).map(x => x.trim()).filter(Boolean), list = s => String(s || '').split(/[,;\n]+/).map(x => x.trim()).filter(Boolean);
export const mix = (c, k, to = 255) => '#' + [1, 3, 5].map(i => Math.round(parseInt(c.slice(i, i + 2), 16) * (1 - k) + to * k).toString(16).padStart(2, '0')).join('');
const lum = c => { const [r, g, b] = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)); return (r * .299 + g * .587 + b * .114) / 255 };
/** Encre lisible sur une couleur. */
const on = c => lum(c) > .62 ? '#171717' : '#ffffff';
/** Couleur assez foncée pour du texte sur blanc. */
const deep = c => { let k = 0; while (lum(mix(c, k, 0)) > .42 && k < .8) k += .08; return mix(c, k, 0) };
let mx; const measure = (s, f, size, b, sp = 0) => { mx ||= C.canvas(4, 4).getContext('2d'); mx.font = `${b ? 700 : 400} 100px "Cu${f}"`; return mx.measureText(s).width * size / 100 + sp * [...s].length };
/** Plus grande taille qui tient sur une ligne. */
const fit = (s, f, w, max, b = true, sp = 0) => Math.min(max, max * w / Math.max(1, measure(s || ' ', f, max, b, sp)) * .985);
const svg = (w, h, body, o = {}) => ({ svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`, width: w, ...o });
const rect = (x, y, w, h, c, e = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" ${e}/>`, circ = (x, y, r, c, e = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" ${e}/>`, pa = (d, c, e = '') => `<path d="${d}" fill="${c}" ${e}/>`;
const none = { hLineWidth: () => 0, vLineWidth: () => 0, paddingLeft: () => 0, paddingRight: () => 0, paddingTop: () => 0, paddingBottom: () => 0 };
const at = (x, y, n) => ({ ...n, absolutePosition: { x, y } });

/* ---- photo : une forme, faite une fois ---- */
const SHAPES = {
  arch: [420, 540, x => { x.moveTo(0, 540); x.lineTo(0, 210); x.arc(210, 210, 210, Math.PI, 0); x.lineTo(420, 540); x.closePath() }],
  sq: [500, 500, x => x.rect(0, 0, 500, 500)], soft: [500, 500, x => x.roundRect(0, 0, 500, 500, 70)], tall: [420, 520, x => x.rect(0, 0, 420, 520)],
  hex: [480, 540, x => { [[240, 0], [480, 135], [480, 405], [240, 540], [0, 405], [0, 135]].forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.closePath() }],
  leaf: [480, 480, x => x.roundRect(0, 0, 480, 480, [240, 40, 240, 40])], blob: [500, 500, x => { x.moveTo(240, 10); x.bezierCurveTo(350, -20, 480, 70, 490, 210); x.bezierCurveTo(500, 350, 420, 490, 270, 490); x.bezierCurveTo(120, 490, 0, 400, 10, 250); x.bezierCurveTo(20, 120, 130, 40, 240, 10) }]
};
const made = new Map();
async function shaped(d, kind, gray) {
  const key = kind + (gray ? 'g' : '') + d.photo.length + d.photo.slice(-60); if (made.has(key)) return made.get(key);
  const [w, h, path] = SHAPES[kind], im = new Image(); im.src = d.photo; await im.decode(); const o = C.canvas(w, h), x = o.getContext('2d'); x.beginPath(); path(x); x.clip(); if (gray) x.filter = 'grayscale(1) contrast(1.08)'; const k = Math.max(w / im.width, h / im.height); x.drawImage(im, (w - im.width * k) / 2, (h - im.height * k) * .2, im.width * k, im.height * k);
  const u = kind === 'sq' || kind === 'tall' ? o.toDataURL('image/jpeg', .92) : o.toDataURL('image/png'); if (made.size > 40) made.clear(); made.set(key, u); return u
}

/* ---- pièces communes ---- */
function parts(d, s, m) {
  const col = s.col || m.col, k = s.scale || 1, z = v => +(v * k).toFixed(2), F = m.f, HF = m.hf || F, T = { profile: t('Profil', 'Profile'), exp: t('Expériences', 'Experience'), edu: t('Formation', 'Education'), skills: t('Compétences', 'Skills'), langs: t('Langues', 'Languages'), hobbies: t('Centres d’intérêt', 'Interests'), certs: t('Certifications', 'Certifications'), contact: 'Contact' };
  const con = [['mail', d.email, d.email && 'mailto:' + d.email], ['tel', d.phone, d.phone && 'tel:' + d.phone.replace(/[^\d+]/g, '')], ['pin', d.city], ['web', d.link && d.link.replace(/^https?:\/\//, ''), d.link && (/^https?:/.test(d.link) ? d.link : 'https://' + d.link)]].filter(c => c[1]);
  const P = {
    d, s, col, dk: deep(col), z, F, HF, T, con, name: d.name || t('Prénom Nom', 'First Last'), title: d.title || '', photo: d._p,
    /** Titre de rubrique : reçoit le texte, rend un bloc qui ne reste jamais seul en bas de page. */
    H: (x, o = {}) => ({ text: o.caps ? x.toUpperCase() : x, font: HF, bold: true, fontSize: z(13), color: P.dk, margin: [0, z(15), 0, z(5)], headlineLevel: 1, ...o }),
    /** Titre et filet dessous. */
    rule: (w, o = {}) => x => ({ stack: [{ text: o.caps ? x.toUpperCase() : x, font: HF, bold: true, fontSize: z(o.fs || 12.5), color: o.c || P.dk, characterSpacing: o.sp || 0, alignment: o.al || 'left' }, { canvas: [{ type: 'line', x1: 0, y1: 0, x2: w, y2: 0, lineWidth: o.lw || .8, lineColor: o.lc || o.c || P.dk }], margin: [0, z(3), 0, 0] }], margin: [0, z(o.top ?? 14), 0, z(6)], headlineLevel: 1 }),
    /** Titre dans une pastille ou un bloc de couleur. */
    tag: (o = {}) => x => { const q = o.caps ? x.toUpperCase() : x, fz = z(o.fs || 11), w = measure(q, HF, fz, 1, o.sp || 0) + z(o.px || 20), h = z(o.h || 20); return { stack: [{ canvas: [{ type: 'rect', x: 0, y: 0, w, h, r: o.r ?? h / 2, color: o.bg || col }] }, { text: q, font: HF, bold: true, fontSize: fz, color: o.c || on(o.bg || col), characterSpacing: o.sp || 0, relativePosition: { x: z(o.px || 20) / 2, y: -h + (h - fz * 1.22) / 2 } }], margin: [0, z(o.top ?? 14), 0, z(7)], headlineLevel: 1 } },
    bl: (tx, o = {}) => lines(tx).length ? { ul: lines(tx).map(x => x.replace(/^[•\-–*]\s*/, '')), margin: [0, z(3), 0, 0], markerColor: o.mk || col, lineHeight: 1.18, ...(o.type ? { type: o.type } : {}) } : '',
    /** Une expérience. o.d : 'r' dates à droite, 'l' dans une colonne à gauche, 'top' au-dessus, 'dots' points de conduite. */
    job: (o = {}) => e => {
      const ink = o.ink || '#222222', sub = o.sub || '#5c5c5c', role = { text: e.role || '', bold: true, fontSize: z(o.fs || 11), color: ink, ...(o.rf ? { font: o.rf } : {}) }, place = e.place ? { text: e.place, color: o.pc || sub, italics: !!o.it, margin: [0, z(1), 0, 0] } : '', dt = { text: e.dates || '', fontSize: z(9.300), color: o.dc || sub, ...(o.db ? { bold: true } : {}), ...(o.df ? { font: o.df } : {}) }, un = lines(e.text).length < 8, mg = [0, 0, 0, z(o.gap || 10)], bl = P.bl(e.text, o);
      if (o.d === 'l') return { columns: [{ ...dt, width: z(o.w || 84), margin: [0, z(1.300), 0, 0] }, { width: '*', stack: [role, place, bl].filter(Boolean) }], columnGap: 12, margin: mg };
      if (o.d === 'top') return { stack: [{ ...dt, margin: [0, 0, 0, z(1)] }, role, place, bl].filter(Boolean), margin: mg, unbreakable: un };
      if (o.d === 'dots') { const fz = z(o.fs || 11), w = o.w0 - measure(role.text, o.rf || F, fz, 1) - measure(dt.text, o.df || F, dt.fontSize, o.db) - 24; return { stack: [w > 20 ? { columns: [{ ...role, width: 'auto', noWrap: true }, { width: '*', canvas: [{ type: 'line', x1: 0, y1: fz * .86, x2: Math.max(4, w), y2: fz * .86, lineWidth: 1, dash: { length: .1, space: 4 }, lineCap: 'round', lineColor: o.lc || sub }] }, { ...dt, width: 'auto', noWrap: true, margin: [0, z(1), 0, 0] }], columnGap: 6 } : { stack: [role, dt] }, place, bl].filter(Boolean), margin: mg, unbreakable: un } }
      return { stack: [{ columns: [{ ...role, width: '*' }, { ...dt, width: 'auto', margin: [0, z(1), 0, 0] }], columnGap: 10 }, place, bl].filter(Boolean), margin: mg, unbreakable: un }
    },
    /** Frise : trait vertical et repères. */
    tl: (o = {}) => es => { const lw = z(o.lw || 1.4), lc = o.lc || col; return { table: { widths: [z(o.w || 78), lw, '*'], body: es.map((e, i) => [{ text: e.dates || '', fontSize: z(9.300), bold: true, color: o.dc || P.dk, margin: [0, z(1.300), 0, 0] }, { ...(i < es.length - 1 ? { fillColor: lc } : {}), stack: [{ canvas: [...(i ? [] : [{ type: 'rect', x: -1, y: 0, w: lw + 2, h: z(6), color: o.paper || '#ffffff' }]), ...(i && i === es.length - 1 ? [{ type: 'rect', x: 0, y: 0, w: lw, h: z(6), color: lc }] : []), o.sq ? { type: 'rect', x: lw / 2 - z(4), y: z(2.500), w: z(8), h: z(8), color: lc } : { type: 'ellipse', x: lw / 2, y: z(6.500), r1: z(4.2), r2: z(4.2), color: o.hole || lc, ...(o.hole ? { lineWidth: 2.4, lineColor: lc } : {}) }] }] }, { stack: [{ text: e.role || '', bold: true, fontSize: z(11) }, e.place ? { text: e.place, color: '#5c5c5c', margin: [0, z(1), 0, 0] } : '', P.bl(e.text)].filter(Boolean), margin: [z(14), 0, 0, i === es.length - 1 ? z(6) : z(10)] }]) }, layout: none } },
    /** Étiquettes : rangées de pastilles, mesurées pour ne jamais couper un mot. */
    chips: (l, w, o = {}) => { const fz = z(o.fs || 9), h = z(o.h || 17), px = z(7), rows = [[]]; let x = 0; for (const q of l) { const cw = Math.min(w, measure(q, F, fz, 0) + px * 2 + 1); if (x && x + cw > w) { rows.push([]); x = 0 } rows.at(-1).push([q, cw]); x += cw + z(5) } return { stack: rows.map(r => ({ columns: r.map(([q, cw]) => ({ width: cw, stack: [{ canvas: [{ type: 'rect', x: .4, y: .4, w: cw - .8, h: h - .8, r: o.r ?? h / 2, ...(o.line ? { lineWidth: .8, lineColor: o.line } : {}), ...(o.bg ? { color: o.bg } : {}) }] }, { text: q, fontSize: fz, color: o.c || '#222222', alignment: 'center', margin: [0, -h + (h - fz * 1.22) / 2, 0, (h - fz * 1.22) / 2] }] })), columnGap: z(5), margin: [0, 0, 0, z(5)] })) } },
    col1: (l, o = {}) => ({ stack: l.map(y => ({ text: (o.pre || '') + y, margin: [0, 0, 0, z(o.gap || 3.500)], ...(o.c ? { color: o.c } : {}) })) }),
    inline: (l, sep = '  ·  ') => ({ text: l.join(sep), lineHeight: 1.3 }),
    icon: (n, c, q = 10) => svg(24, 24, `<path d="${LINE[n]}" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`, { width: z(q) }),
    contact: (o = {}) => ({ stack: con.map(([n, x, l]) => ({ columns: [...(o.noIcon ? [] : [{ width: z(10), stack: [P.icon(n, o.ic || o.c || P.dk)], margin: [0, z(.600), 0, 0] }]), { width: '*', text: x, link: l, color: o.c || '#222222', fontSize: z(o.fs || 9.500) }], columnGap: z(6), margin: [0, 0, 0, z(o.gap || 5)] })) }),
    conline: (o = {}) => ({ text: con.flatMap(([, x, l], i) => [...(i ? [{ text: o.sep || '   |   ', color: o.sc || o.c || '#8a8a8a' }] : []), { text: x, link: l }]), fontSize: z(o.fs || 9.500), alignment: o.al || 'left', color: o.c || '#333333', lineHeight: 1.3 }),
    has: x => x === 'exp' || x === 'edu' ? (d[x] || []).some(e => e.role || e.place || e.text) : x === 'profile' ? !!d.profile : list(d[x]).length > 0,
    jobs: x => (d[x] || []).filter(e => e.role || e.place || e.text),
    /** Rubriques nommées, dans l'ordre. H : titre, J : expérience (ou tl : frise), S : liste courte. */
    sec: (keys, { H, J, tl, S, pt = {} }) => keys.split(' ').filter(P.has).flatMap(x => [H(T[x], x), x === 'profile' ? { text: d.profile, lineHeight: 1.28, ...pt } : x === 'exp' || x === 'edu' ? (tl ? [tl(P.jobs(x))] : P.jobs(x).map((e, i, a) => { const n = (J || P.job())(e); return i === a.length - 1 ? { ...n, margin: [0, 0, 0, z(2)] } : n })) : S(list(d[x]), x)]).flat(),
    img: (w, o = {}) => P.photo ? { image: P.photo, width: w, ...o } : null,
    /** Page : marges, fond, contenu. bg reçoit le numéro de page. */
    page: (mg, content, bg, o = {}) => ({ pageSize: 'A4', pageMargins: mg, info: { title: `CV ${d.name || ''}`, author: d.name || '' }, defaultStyle: { font: F, fontSize: z(10), color: '#222222', lineHeight: 1.13, ...o }, background: bg, content, pageBreakBefore: (n, q) => n.headlineLevel === 1 && (q.getFollowingNodesOnPage ? q.getFollowingNodesOnPage() : q).length === 0 })
  };
  return P
}
const one = f => p => p === 1 ? f() : null;

/* ---- les modèles ----
   id : [nom fr, nom en, styles, couleur, police du texte, police des titres, forme de photo, exemple, dessin] */
const L = {
  /* Affiche : le nom en très grand, photo en noir et blanc à fond perdu */
  affiche: P => {
    const { z, col, name } = P, w = name.toUpperCase().split(/\s+/), a = w[0], b = w.slice(1).join(' ') || ' ', pw = P.photo ? 176 : 0, nw = W - 40 - 34 - pw, sz = Math.min(fit(a, 'Anton', nw, 92, 0), 92), sb = fit(b, 'Anton', nw, 92, 0), hh = Math.max(P.photo ? 218 : 0, 30 + (sz + sb) * 1.16 + 34), k = on(col);
    return P.page([40, 36, 34, 34], [at(40, 22, { text: a, font: 'Anton', fontSize: sz, color: k, lineHeight: 1 }), at(40, 22 + sz * 1.16, { text: b, font: 'Anton', fontSize: sb, color: k, lineHeight: 1 }), at(42, hh - 32, { text: P.title, bold: true, fontSize: fit(P.title, P.F, nw - 6, 13), color: k }),
    { columns: [{ width: 142, stack: [P.contact({ gap: 6 }), ...P.sec('skills langs certs hobbies', { H: x => P.H(x, { font: 'Oswald', caps: 1, fontSize: z(13), margin: [0, z(16), 0, z(5)] }), S: l => P.col1(l, { gap: 4 }) })] }, { width: '*', stack: P.sec('profile exp edu', { H: (x, k) => P.H(x, { font: 'Oswald', caps: 1, fontSize: z(17), margin: [0, k === 'profile' ? 0 : z(14), 0, z(6)] }), J: P.job({ d: 'r', dc: P.dk, db: 1 }) }) }], columnGap: 30, margin: [0, hh - 36 + 26, 0, 0] }],
      one(() => ({ stack: [svg(W, hh, rect(0, 0, W, hh, col)), P.photo ? at(W - pw, 0, { image: P.photo, width: pw, height: hh, cover: { width: pw, height: hh, align: 'center', valign: 'top' } }) : ''] })))
  },
  /* Galerie : grand portrait, titre de magazine */
  galerie: P => {
    const { z, col, name } = P, w = name.split(/\s+/), a = w[0], b = w.slice(1).join(' '), ph = P.photo ? 214 : 0, x = P.photo ? 250 : 46, nw = W - x - 40, s1 = Math.min(fit(a, 'Instrument', nw, 70, 0), b ? fit(b, 'Instrument', nw, 70, 0) : 99), top = P.photo ? 268 : 190;
    return P.page([46, 40, 42, 36], [at(x, 44, { text: a, font: 'Instrument', fontSize: s1, lineHeight: 1, color: '#1b1613' }), at(x, 44 + s1 * .92, { text: b, font: 'Instrument', italics: true, fontSize: s1, lineHeight: 1, color: P.dk }), at(x + 2, 44 + s1 * 2.16, { text: P.title, fontSize: 13, color: '#1b1613' }), P.photo ? at(x + 2, 44 + s1 * 2.16 + 27, { columns: [{ width: nw, ...P.contact({ gap: 3 }) }] }) : at(x + 2, 44 + s1 * 2.16 + 22, P.conline()),
    { columns: [{ width: '*', stack: P.sec('profile exp edu', { H: (x, k) => P.H(x, { font: 'Instrument', bold: false, fontSize: z(21), margin: [0, k === 'profile' ? 0 : z(14), 0, z(5)] }), J: P.job({ d: 'top', dc: P.dk }) }) }, { width: 148, stack: P.sec('skills langs certs hobbies', { H: (x, k) => P.H(x, { font: 'Instrument', bold: false, fontSize: z(17), margin: [0, k === 'skills' ? z(2) : z(16), 0, z(6)] }), S: (l, k) => k === 'skills' ? P.chips(l, 148, { line: P.dk, c: P.dk }) : P.col1(l) }) }], columnGap: 34, margin: [0, top - 40, 0, 0] }],
      one(() => ({ stack: [svg(W, PH, rect(0, 0, W, PH, '#fffdf9') + (P.photo ? rect(28, 0, 14, 238, col) : rect(0, 0, W, 12, col))), P.photo ? at(42, 0, { image: P.photo, width: 184 }) : ''] })))
  },
  /* Terminal : en-tête sombre, rubriques en commentaires de code */
  terminal: P => {
    const { z, col, name } = P, pw = P.photo ? 92 : 0, ns = fit(name, 'DMMono', W - 84 - pw - 20, 30), g = mix(col, .55), hh = 146;
    return P.page([42, 38, 42, 34], [at(42, 30, { text: ['$ ', { text: 'whoami', color: g }], font: 'DMMono', fontSize: 10.500, color: '#8b949e' }), at(42, 47, { text: name, font: 'DMMono', bold: true, fontSize: ns, color: '#ffffff' }), at(42, 47 + ns * 1.4, { text: P.title, font: 'DMMono', fontSize: 11.500, color: g }), at(42, 116, P.conline({ c: '#c9d1d9', sep: '   ', fs: 9 / (P.s.scale || 1) })),
    { columns: [{ width: '*', stack: P.sec('profile exp edu', { H: (x, k) => ({ text: [{ text: '// ', color: '#9aa4ae' }, x.toLowerCase()], font: 'DMMono', bold: true, fontSize: z(13), color: P.dk, margin: [0, k === 'profile' ? 0 : z(14), 0, z(6)], headlineLevel: 1 }), J: P.job({ d: 'r', df: 'DMMono', pc: P.dk }) }) }, { width: 146, stack: P.sec('skills langs certs hobbies', { H: (x, k) => ({ text: [{ text: '# ', color: '#9aa4ae' }, x.toLowerCase()], font: 'DMMono', bold: true, fontSize: z(11.500), color: P.dk, margin: [0, k === 'skills' ? z(2) : z(14), 0, z(7)], headlineLevel: 1 }), S: (l, k) => k === 'skills' ? P.chips(l, 146, { line: '#b9c2cb', r: 3 }) : P.col1(l) }) }], columnGap: 30, margin: [0, hh - 38 + 26, 0, 0] }],
      one(() => ({ stack: [svg(W, hh, rect(0, 0, W, hh, '#0d1117') + rect(0, hh - 4, W, 4, col) + ['#ff5f57', '#febc2e', '#28c840'].map((c, i) => circ(47 + i * 13, 17, 4, c)).join('')), P.photo ? at(W - 42 - pw, 26, { image: P.photo, width: pw }) : ''] })))
  },
  /* Gazette : la une d'un journal */
  gazette: P => {
    const { z, name } = P, ns = fit(name, 'DMSerif', W - 84, 62, 0), k = '#141210', r = (y, h) => rect(42, y, W - 84, h, k), y1 = 40, y2 = y1 + ns * 1.34 + 6, day = new Date().toLocaleDateString(C.lang() ? 'en-GB' : 'fr', { month: 'long', year: 'numeric' }), top = y2 + 30, cw = (W - 84 - 36) / 3;
    const H = (x, q) => ({ stack: [{ text: x, font: 'DMSerif', fontSize: z(17), color: k }], margin: [0, q === 'exp' || q === 'skills' ? 0 : z(13), 0, z(5)], headlineLevel: 1 });
    return P.page([42, 40, 42, 34], [at(42, y1 - 6, { text: name, font: 'DMSerif', fontSize: ns, alignment: 'center', color: k, lineHeight: 1 }), at(42, y2 + 5, { columns: [{ width: '*', text: P.title, italics: true, font: 'SourceSerif', fontSize: 10 }, { width: 'auto', text: day, italics: true, font: 'SourceSerif', fontSize: 10 }] }),
    P.d.profile ? { text: P.d.profile, font: 'DMSerif', italics: true, fontSize: z(14.500), lineHeight: 1.22, margin: [0, top - 40 + 12, 0, z(12)] } : { text: '', margin: [0, top - 40, 0, 0] }, { canvas: [{ type: 'line', x1: 0, y1: 0, x2: W - 84, y2: 0, lineWidth: .6 }], margin: [0, 0, 0, z(12)] },
    { columns: [{ width: cw * 2 + 18, stack: [...P.sec('exp edu', { H, J: P.job({ d: 'top', it: 1, dc: P.dk, db: 1 }) })] }, { width: cw, stack: [P.img(cw, { margin: [0, 0, 0, z(8)] }) || '', P.contact({ fs: 9 }), { text: '', margin: [0, z(6), 0, 0] }, ...P.sec('skills langs certs hobbies', { H: x => H(x, 'x'), S: l => P.inline(l, ', ') })] }], columnGap: 18 }],
      one(() => svg(W, PH, rect(0, 0, W, PH, '#fcfaf5') + r(30, 3) + r(34.500, .8) + r(y2, .8) + r(y2 + 21, .8) + r(y2 + 23.500, 2.200))))
  },
  /* Arche : photo sous une arche, au centre */
  arche: P => {
    const { z, col, name } = P, w = name.split(/\s+/), a = w[0], b = w.slice(1).join(' '), pw = P.photo ? 132 : 0, sw = (W - 84 - pw - 48) / 2, ns = Math.min(fit(a, 'Cormorant', P.photo ? sw : W - 84, 50, 0), fit(b || ' ', 'Cormorant', P.photo ? sw : W - 84, 50, 0)), hh = 226, bg = mix(col, .84);
    const S = (l, k) => k === 'skills' ? P.chips(l, 150, { bg, c: '#3a2a2a' }) : P.col1(l), H = (x, k) => P.H(x, { font: 'Cormorant', fontSize: z(17), bold: true, margin: [0, k === 'profile' || k === 'skills' ? 0 : z(13), 0, z(5)] });
    return P.page([42, 40, 42, 34], [at(42, 74, { columns: [{ width: P.photo ? sw : '*', stack: [{ text: a, font: 'Cormorant', fontSize: ns, lineHeight: .84, color: '#2b1c1e' }, { text: b, font: 'Cormorant', fontSize: ns, italics: true, lineHeight: .9, color: P.dk }, { text: P.title, fontSize: 10.500, margin: [0, 8, 0, 0], lineHeight: 1.2 }] }, ...(P.photo ? [{ width: pw + 48, text: '' }] : []), { width: P.photo ? sw : 190, stack: [P.contact({ gap: 7 })], margin: [0, 8, 0, 0] }] }),
    { columns: [{ width: '*', stack: P.sec('profile exp edu', { H, J: P.job({ d: 'r', it: 1 }) }) }, { width: 150, stack: P.sec('skills langs certs hobbies', { H, S }) }], columnGap: 32, margin: [0, hh - 40 + 28, 0, 0] }],
      one(() => ({ stack: [svg(W, hh + 6, rect(0, 0, W, hh, bg) + (P.photo ? pa(`M${W / 2 - 76} ${hh}V${116}A76 76 0 0 1 ${W / 2 + 76} 116V${hh}Z`, col) : '')), P.photo ? at(W / 2 - 66, 50, { image: P.photo, width: 132, height: 176, cover: { width: 132, height: 176, valign: 'top', align: 'center' } }) : ''] })))
  },
  /* Métro : le parcours comme une ligne, avec ses stations */
  metro: P => {
    const { z, col, name } = P, c2 = '#1c1c28', ns = fit(name, P.HF, W - 92 - (P.photo ? 110 : 0), 34), H = (x, k) => { const n = { profile: 'P', exp: '1', edu: '2', skills: 'A', langs: 'B', certs: 'C', hobbies: 'D' }[k], bg = k === 'edu' ? c2 : col, q = z(19); return { columns: [{ width: q, stack: [{ canvas: [{ type: 'ellipse', x: q / 2, y: q / 2, r1: q / 2, r2: q / 2, color: bg }] }, { text: n, font: P.HF, bold: true, fontSize: z(11.500), color: on(bg), alignment: 'center', margin: [0, -q + z(2.600), 0, 0] }] }, { width: '*', text: x, font: P.HF, bold: true, fontSize: z(14), color: c2, margin: [0, z(.800), 0, 0] }], columnGap: 8, margin: [0, z(13), 0, z(8)], headlineLevel: 1 } };
    const tl = (lc) => P.tl({ lc, hole: '#ffffff', lw: 4.500, dc: c2, w: 80 });
    return P.page([46, 40, 46, 34], [{ columns: [{ width: '*', stack: [{ text: name, font: P.HF, bold: true, fontSize: ns, color: c2, lineHeight: 1 }, P.title ? { text: P.title, fontSize: 13, color: P.dk, bold: true, margin: [0, 5, 0, 10] } : '', P.conline({ sep: '     ' })] }, P.img(86) ? { ...P.img(86), width: 86 } : ''], columnGap: 20 }, { canvas: [{ type: 'line', x1: 0, y1: 0, x2: W - 92, y2: 0, lineWidth: 4.500, lineColor: col, lineCap: 'round' }, ...[0, 1, 2, 3].map(i => ({ type: 'ellipse', x: 6 + (W - 104) * i / 3, y: 0, r1: 5.500, r2: 5.500, color: '#ffffff', lineWidth: 2.600, lineColor: c2 }))], margin: [0, 16, 0, z(4)] },
    ...P.sec('profile', { H }), ...P.sec('exp', { H, tl: tl(col) }), ...P.sec('edu', { H, tl: tl(c2) }), { columns: ['skills', 'langs certs hobbies'].map(k => ({ width: '*', stack: P.sec(k, { H, S: (l, q) => q === 'skills' ? P.chips(l, (W - 92 - 24) / 2, { bg: mix(col, .86) }) : P.inline(l) }) })), columnGap: 24 }])
  },
  /* Bistro : le parcours présenté comme une carte de restaurant */
  bistro: P => {
    const { z, col, name } = P, w0 = W - 116, ns = fit(name, 'Shrikhand', w0, 42, 0), dk = P.dk, cr = '#fdf6e8', H = x => ({ stack: [{ text: x, font: 'Shrikhand', bold: false, fontSize: z(18), alignment: 'center', color: dk }], margin: [0, z(11), 0, z(6)], headlineLevel: 1 });
    return P.page([58, 46, 58, 44], [P.img(74) ? { ...P.img(74), alignment: 'center', margin: [0, 0, 0, 4] } : '', { text: name, font: 'Shrikhand', fontSize: ns, alignment: 'center', color: dk, lineHeight: 1 }, { text: P.title.toUpperCase(), font: 'Oswald', characterSpacing: 2, fontSize: fit(P.title.toUpperCase(), 'Oswald', w0 - 20, 11, 0, 2), alignment: 'center', margin: [0, 6, 0, 8] }, P.conline({ al: 'center', sep: '    •    ', sc: col }),
    ...P.sec('profile', { H: () => ({ text: '', margin: [0, z(8), 0, 0] }), pt: { italics: true, alignment: 'center', fontSize: z(11) } }), ...P.sec('exp edu', { H, J: P.job({ d: 'dots', w0, rf: 'Lora', db: 1, dc: dk, it: 1, lc: dk }) }), { columns: ['skills', 'langs certs', 'hobbies'].filter(k => k.split(' ').some(P.has)).map(k => ({ width: '*', stack: P.sec(k, { H: x => ({ ...H(x), margin: [0, z(12), 0, z(5)], stack: [{ ...H(x).stack[0], fontSize: z(14) }] }), S: l => ({ ...P.col1(l), alignment: 'center' }) }) })), columnGap: 12 }],
      () => svg(W, PH, rect(0, 0, W, PH, cr) + rect(20, 20, W - 40, PH - 40, 'none', `stroke="${dk}" stroke-width="2.500"`) + rect(27, 27, W - 54, PH - 54, 'none', `stroke="${dk}" stroke-width=".8"`) + [[27, 27, 0], [W - 27, 27, 90], [W - 27, PH - 27, 180], [27, PH - 27, 270]].map(([x, y, a]) => `<g transform="translate(${x} ${y}) rotate(${a})">${pa('M0 0H30A30 30 0 0 1 0 30Z', dk)}${circ(9, 9, 3.400, cr)}</g>`).join('')))
  },
  /* Horizon : collines en couches */
  horizon: P => {
    const { z, col, name } = P, hh = 200, pw = P.photo ? 104 : 0, ns = fit(name, P.HF, W - 92 - pw - 20, 38), dk = P.dk, c = [mix(col, .82), mix(col, .62), mix(col, .38), mix(col, .1), deep(mix(col, .15, 0))];
    return P.page([46, 40, 46, 34], [at(46, 38, { text: name, font: P.HF, bold: true, fontSize: ns, color: dk, lineHeight: 1 }), at(47, 44 + ns * 1.16, { text: P.title, fontSize: 13.500, color: dk }), at(46, hh - 23, P.conline({ c: '#ffffff', sep: '      ', fs: 9.500 / (P.s.scale || 1) })),
    { columns: [{ width: '*', stack: P.sec('profile exp edu', { H: (x, k) => P.H(x, { fontSize: z(15), margin: [0, k === 'profile' ? 0 : z(14), 0, z(5)] }), J: P.job({ d: 'r', dc: dk }) }) }, { width: 148, stack: P.sec('skills langs certs hobbies', { H: (x, k) => P.H(x, { fontSize: z(13), margin: [0, k === 'skills' ? z(1) : z(14), 0, z(6)] }), S: (l, k) => k === 'skills' ? P.chips(l, 148, { bg: c[0], c: '#1d2b2a' }) : P.col1(l) }) }], columnGap: 32, margin: [0, hh - 40 + 26, 0, 0] }],
      one(() => ({ stack: [svg(W, hh, rect(0, 0, W, hh, mix(col, .93)) + circ(W - 205, 92, 26, '#ffffff') + pa(`M0 ${hh}V144L70 118L140 140L236 106L330 142L420 116L500 140L${W} 112V${hh}Z`, c[1]) + pa(`M0 ${hh}V156C90 130 170 158 260 144S440 126 ${W} 150V${hh}Z`, c[2]) + pa(`M0 ${hh}V172C120 150 240 180 360 164S520 156 ${W} 170V${hh}Z`, c[4])), P.photo ? at(W - 46 - pw, 26, { image: P.photo, width: pw }) : ''] })))
  }
};

/** Liste des nouveaux modèles : nom, styles, couleur, polices, photo, exemple. */
export const NEW = {
  affiche: { n: ['Affiche', 'Poster'], col: '#e0391f', f: 'DMSans', hf: 'Oswald', x: ['Anton'], ph: ['tall', 1], who: 'design' },
  galerie: { n: ['Galerie', 'Gallery'], col: '#b4532a', f: 'DMSans', hf: 'Instrument', ph: ['tall'], who: 'mode' },
  terminal: { n: ['Terminal', 'Terminal'], col: '#2ea36b', f: 'DMSans', hf: 'DMMono', ph: ['soft'], who: 'tech' },
  gazette: { n: ['Gazette', 'Gazette'], col: '#141210', f: 'SourceSerif', hf: 'DMSerif', ph: ['sq', 1], who: 'presse' },
  arche: { n: ['Arche', 'Arch'], col: '#b4606a', f: 'DMSans', hf: 'Cormorant', ph: ['arch'], who: 'sante' },
  metro: { n: ['Métro', 'Metro'], col: '#e8447a', f: 'Manrope', hf: 'Bricolage', ph: ['round'], who: 'vente' },
  bistro: { n: ['Bistro', 'Bistro'], col: '#a8321e', f: 'Lora', hf: 'Shrikhand', x: ['Oswald'], ph: ['round'], who: 'cuisine' },
  horizon: { n: ['Horizon', 'Horizon'], col: '#1f6f6b', f: 'DMSans', hf: 'Fraunces', ph: ['round'], who: 'voyage' }
};
export const cvFonts = id => { const m = NEW[id]; return [...new Set([m.f, m.hf, ...(m.x || [])])] };
/** À appeler avant cvNew : forme de la photo. */
export async function cvReady(id, d, s) { const m = NEW[id]; await C.needFonts(cvFonts(id)); const [k, g] = m.ph || []; return !s.photo || !d.photo || !k ? null : k === 'round' ? d.round : shaped(d, k, g) }
export const cvNew = (id, d, s, photo) => L[id](parts({ ...d, _p: photo }, s, NEW[id]));
