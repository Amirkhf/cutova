/** Pièces des modèles de CV : une page A4 pour pdfmake. Le texte reste du vrai texte, sélectionnable et lisible par les logiciels de tri. */
import * as C from '../core.js';
import { t } from '../core.js';
import { drawWith } from '../canvas-filter.js';
import { LINE } from './kit.js';
export const W = 595.28, PH = 841.89;
export const lines = s => String(s || '').split(/\n/).map(x => x.trim()).filter(Boolean), list = s => String(s || '').split(/[,;\n]+/).map(x => x.trim()).filter(Boolean);
export const mix = (c, k, to = 255) => '#' + [1, 3, 5].map(i => Math.round(parseInt(c.slice(i, i + 2), 16) * (1 - k) + to * k).toString(16).padStart(2, '0')).join('');
const lum = c => { const [r, g, b] = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)); return (r * .299 + g * .587 + b * .114) / 255 };
/** Encre lisible sur une couleur. */
export const on = c => lum(c) > .62 ? '#171717' : '#ffffff';
/** Couleur assez foncée pour du texte sur blanc. */
export const deep = c => { let k = 0; while (lum(mix(c, k, 0)) > .42 && k < .8) k += .08; return mix(c, k, 0) };
/** Signes invisibles posés par l'éditeur (cv/rendu.js) pour savoir d'où vient chaque texte : ils ne comptent pas dans une largeur. */
export const MARK = /[\ue000-\uf8ff]/g;
let mx, swap = f => f;
/** Police qui remplace celle du modèle, le temps d'un dessin : les titres sont mesurés avec elle. */
export const fontSwap = f => { swap = f || (x => x) };
export const measure = (s, f, size, b, sp = 0) => { mx ||= C.canvas(4, 4).getContext('2d'); mx.font = `${b ? 700 : 400} 100px "Cu${swap(f)}"`; s = String(s).replace(MARK, ''); return mx.measureText(s).width * size / 100 + sp * [...s].length };
/** Plus grande taille qui tient sur une ligne. */
export const fit = (s, f, w, max, b = true, sp = 0) => Math.min(max, max * w / Math.max(1, measure(s || ' ', f, max, b, sp)) * .985);
export const svg = (w, h, body, o = {}) => ({ svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`, width: w, ...o });
export const rect = (x, y, w, h, c, e = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" ${e}/>`, circ = (x, y, r, c, e = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" ${e}/>`, pa = (d, c, e = '') => `<path d="${d}" fill="${c}" ${e}/>`;
export const none = { hLineWidth: () => 0, vLineWidth: () => 0, paddingLeft: () => 0, paddingRight: () => 0, paddingTop: () => 0, paddingBottom: () => 0 };
export const at = (x, y, n) => ({ ...n, absolutePosition: { x, y } });

/* ---- photo : une forme, faite une fois ---- */
const SHAPES = {
  arch: [420, 540, x => { x.moveTo(0, 540); x.lineTo(0, 210); x.arc(210, 210, 210, Math.PI, 0); x.lineTo(420, 540); x.closePath() }],
  sq: [500, 500, x => x.rect(0, 0, 500, 500)], soft: [500, 500, x => x.roundRect(0, 0, 500, 500, 70)], tall: [420, 520, x => x.rect(0, 0, 420, 520)],
  hex: [480, 540, x => { [[240, 0], [480, 135], [480, 405], [240, 540], [0, 405], [0, 135]].forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.closePath() }],
  leaf: [480, 480, x => x.roundRect(0, 0, 480, 480, [240, 40, 240, 40])], blob: [500, 500, x => { x.moveTo(240, 10); x.bezierCurveTo(350, -20, 480, 70, 490, 210); x.bezierCurveTo(500, 350, 420, 490, 270, 490); x.bezierCurveTo(120, 490, 0, 400, 10, 250); x.bezierCurveTo(20, 120, 130, 40, 240, 10) }],
  polaroid: [520, 600, x => x.rect(52, 50, 416, 416), x => { x.translate(26, -6); x.rotate(.055); x.shadowColor = 'rgba(60,40,20,.35)'; x.shadowBlur = 22; x.shadowOffsetY = 8; x.fillStyle = '#ffffff'; x.fillRect(26, 26, 468, 530); x.shadowColor = 'transparent' }]
};
const made = new Map();
export async function shaped(d, kind, gray) {
  const key = kind + (gray ? 'g' : '') + d.photo.length + d.photo.slice(-60); if (made.has(key)) return made.get(key);
  const [w, h, path, first] = SHAPES[kind], im = new Image(); im.src = d.photo; await im.decode(); const o = C.canvas(w, h), x = o.getContext('2d'); first?.(x); x.beginPath(); path(x); x.clip(); const k = Math.max(w / im.width, h / im.height), at = [(w - im.width * k) / 2, (h - im.height * k) * .2, im.width * k, im.height * k]; if (gray) drawWith(x, 'grayscale(1) contrast(1.08)', im, ...at); else x.drawImage(im, ...at);
  const u = kind === 'sq' || kind === 'tall' ? o.toDataURL('image/jpeg', .92) : o.toDataURL('image/png'); if (made.size > 40) made.clear(); made.set(key, u); return u
}

/* ---- pièces communes ---- */
/** Rubriques choisies par la personne : `s.off` les cachées, `s.ord` l'ordre, deux listes séparées par des espaces. */
export const hidden = (s, x) => !!s.off && s.off.split(' ').includes(x);
export const sorted = (keys, s) => { if (!s.ord) return keys; const o = s.ord.split(' '), n = k => { const i = o.indexOf(k); return i < 0 ? 99 : i }; return [...keys].sort((a, b) => n(a) - n(b)) };
export function parts(d, s, m) {
  const col = s.col || m.col, k = s.scale || 1, z = v => +(v * k).toFixed(2), F = m.f, HF = m.hf || F, T = { profile: t('Profil', 'Profile'), exp: t('Expériences', 'Experience'), edu: t('Formation', 'Education'), skills: t('Compétences', 'Skills'), langs: t('Langues', 'Languages'), hobbies: t('Centres d’intérêt', 'Interests'), certs: t('Certifications', 'Certifications'), contact: 'Contact' };
  if (s.mark) for (const x in T) T[x] = s.mark('h:' + x, T[x]);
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
      const ink = o.ink || '#222222', sub = o.sub || '#5c5c5c', role = { text: e.role || '', bold: true, fontSize: z(o.fs || 11), color: ink, ...(o.rf ? { font: o.rf } : {}) }, place = e.place ? { text: e.place, color: o.pc || sub, italics: !!o.it, margin: [0, z(1), 0, 0] } : '', dt = { text: e.dates || '', fontSize: z(9.300), color: o.dc || sub, ...(o.db ? { bold: true } : {}), ...(o.df ? { font: o.df } : {}) }, un = lines(e.text).length < 8, nw = (e.dates || '').length < 26, mg = [0, 0, 0, z(o.gap || 10)], bl = P.bl(e.text, o);
      if (o.d === 'l') return { columns: [{ ...dt, width: z(o.w || 84), margin: [0, z(1.300), 0, 0] }, { width: '*', stack: [role, place, bl].filter(Boolean) }], columnGap: 12, margin: mg };
      if (o.d === 'top') return { stack: [{ ...dt, margin: [0, 0, 0, z(1)] }, role, place, bl].filter(Boolean), margin: mg, unbreakable: un };
      if (o.d === 'dots') { const fz = z(o.fs || 11), w = o.w0 - measure(role.text, o.rf || F, fz, 1) - measure(dt.text, o.df || F, dt.fontSize, o.db) - 24; return { stack: [w > 20 ? { columns: [{ ...role, width: 'auto', noWrap: true }, { width: '*', canvas: [{ type: 'line', x1: 0, y1: fz * .86, x2: Math.max(4, w), y2: fz * .86, lineWidth: 1, dash: { length: .1, space: 4 }, lineCap: 'round', lineColor: o.lc || sub }] }, { ...dt, width: 'auto', noWrap: true, margin: [0, z(1), 0, 0] }], columnGap: 6 } : { stack: [role, dt] }, place, bl].filter(Boolean), margin: mg, unbreakable: un } }
      return { stack: [{ columns: [{ ...role, width: '*' }, { ...dt, width: 'auto', noWrap: nw, margin: [0, z(1), 0, 0] }], columnGap: 10 }, place, bl].filter(Boolean), margin: mg, unbreakable: un }
    },
    /** Frise : trait vertical et repères. */
    tl: (o = {}) => es => { const lw = z(o.lw || 1.4), lc = o.lc || col; return { table: { widths: [z(o.w || 78), lw, '*'], body: es.map((e, i) => [{ text: e.dates || '', fontSize: z(9.300), bold: true, color: o.dc || P.dk, margin: [0, z(1.300), 0, 0] }, { ...(i < es.length - 1 ? { fillColor: lc } : {}), stack: [{ canvas: [...(i ? [] : [{ type: 'rect', x: -1, y: 0, w: lw + 2, h: z(6), color: o.paper || '#ffffff' }]), ...(i && i === es.length - 1 ? [{ type: 'rect', x: 0, y: 0, w: lw, h: z(6), color: lc }] : []), o.sq ? { type: 'rect', x: lw / 2 - z(4), y: z(2.500), w: z(8), h: z(8), color: lc } : { type: 'ellipse', x: lw / 2, y: z(6.500), r1: z(4.2), r2: z(4.2), color: o.hole || lc, ...(o.hole ? { lineWidth: 2.4, lineColor: lc } : {}) }] }] }, { stack: [{ text: e.role || '', bold: true, fontSize: z(11) }, e.place ? { text: e.place, color: '#5c5c5c', margin: [0, z(1), 0, 0] } : '', P.bl(e.text)].filter(Boolean), margin: [z(14), 0, 0, i === es.length - 1 ? z(6) : z(10)] }]) }, layout: none } },
    /** Étiquettes : rangées de pastilles, mesurées pour ne jamais couper un mot. */
    chips: (l, w, o = {}) => { const fz = z(o.fs || 9), h = z(o.h || 17), px = z(7), rows = [[]]; let x = 0; for (const q of l) { const cw = Math.min(w, measure(q, F, fz, 0) + px * 2 + 1); if (x && x + cw > w) { rows.push([]); x = 0 } rows.at(-1).push([q, cw]); x += cw + z(5) } return { stack: rows.map(r => ({ columns: r.map(([q, cw]) => ({ width: cw, stack: [{ canvas: [{ type: 'rect', x: .4, y: .4, w: cw - .8, h: h - .8, r: o.r ?? h / 2, ...(o.line ? { lineWidth: .8, lineColor: o.line } : {}), ...(o.bg ? { color: o.bg } : {}) }] }, { text: q, fontSize: fz, color: o.c || '#222222', alignment: 'center', margin: [0, -h + (h - fz * 1.22) / 2, 0, (h - fz * 1.22) / 2] }] })), columnGap: z(5), margin: [0, 0, 0, z(5)] })) } },
    col1: (l, o = {}) => ({ stack: l.map(y => ({ text: (o.pre || '') + y, margin: [0, 0, 0, z(o.gap || 3.500)], ...(o.c ? { color: o.c } : {}) })) }),
    inline: (l, sep = '  ·  ') => ({ text: l.join(sep), lineHeight: 1.3 }),
    icon: (n, c, q = 10) => svg(24, 24, `<path d="${LINE[n]}" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`, { width: z(q) }),
    contact: (o = {}) => ({ stack: con.map(([n, x, l]) => ({ columns: [...(o.noIcon ? [] : [{ width: z(10), stack: [P.icon(n, o.ic || o.c || P.dk)], margin: [0, z(.600), 0, 0] }]), { width: '*', text: x, link: l, color: o.c || '#222222', fontSize: Math.max(6.4, fit(x, F, o.w || 126, z(o.fs || 9.500), 0)) }], columnGap: z(6), margin: [0, 0, 0, z(o.gap || 5)] })) }),
    /** Coordonnées sur une ligne. o.w : largeur libre, le texte se réduit pour y tenir. */
    conline: (o = {}) => ({ text: con.flatMap(([, x, l], i) => [...(i ? [{ text: o.sep || '   |   ', color: o.sc || o.c || '#8a8a8a' }] : []), { text: x, link: l }]), fontSize: o.w ? Math.max(7, fit(con.map(c => c[1]).join(o.sep || '   |   '), F, o.w, Math.min(z(o.fs || 9.500), o.fs || 9.500), 0)) : z(o.fs || 9.500), alignment: o.al || 'left', color: o.c || '#333333', lineHeight: 1.3 }),
    has: x => hidden(s, x) ? false : x === 'exp' || x === 'edu' ? (d[x] || []).some(e => e.role || e.place || e.text) : x === 'profile' ? !!d.profile : list(d[x]).length > 0,
    jobs: x => (d[x] || []).filter(e => e.role || e.place || e.text),
    /** Rubriques nommées, dans l'ordre. H : titre, J : expérience (ou tl : frise), S : liste courte. */
    sec: (keys, { H, J, tl, S, pt = {} }) => sorted(keys.split(' '), s).filter(P.has).flatMap((x, i) => [H(T[x], x, i), x === 'profile' ? { text: d.profile, lineHeight: 1.28, ...pt } : x === 'exp' || x === 'edu' ? (tl ? [tl(P.jobs(x))] : P.jobs(x).map((e, i, a) => { const n = (J || P.job())(e); return i === a.length - 1 ? { ...n, margin: [0, 0, 0, z(2)] } : n })) : S(list(d[x]), x)]).flat().filter(Boolean),
    /** Titre simple, sans marge pour le premier d'une colonne. */
    h1: (fs, o = {}) => (x, k, i) => P.H(x, { fontSize: z(fs), margin: [0, i ? z(o.top ?? 14) : 0, 0, z(5.5)], ...o }),
    /** Corps en deux colonnes. o.left : colonne étroite à gauche. */
    duo: (o = {}) => { const w = o.w || 148, main = { width: '*', stack: P.sec(o.main || 'profile exp edu', o) }, side = { width: w, stack: [...(o.pre || []), ...P.sec(o.side || 'skills langs certs hobbies', { ...o, H: o.Hs || o.H, tl: null })] }; return { columns: o.left ? [side, main] : [main, side], columnGap: o.gap || 32, margin: [0, o.mt || 0, 0, 0] } },
    img: (w, o = {}) => P.photo ? { image: P.photo, width: w, ...o } : null,
    /** Page : marges, fond, contenu. bg reçoit le numéro de page. */
    page: (mg, content, bg, o = {}) => ({ pageSize: 'A4', pageMargins: mg, info: { title: `CV ${d.name || ''}`, author: d.name || '' }, defaultStyle: { font: F, fontSize: z(10), color: '#222222', lineHeight: 1.13, ...o }, background: bg, content, pageBreakBefore: (n, q) => n.headlineLevel === 1 && (q.getFollowingNodesOnPage ? q.getFollowingNodesOnPage() : q).length === 0 })
  };
  return P
}
export const one = f => p => p === 1 ? f() : null;
