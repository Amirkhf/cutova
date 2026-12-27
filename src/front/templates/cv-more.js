/** Suite des modèles de CV (voir cv.js). */
import { t } from '../core.js';
import { W, PH, mix, on, deep, fit, measure, svg, rect, circ, pa, at, one, lines } from './cv-parts.js';

const split = n => { const w = n.split(/\s+/); return [w[0], w.slice(1).join(' ')] }, UP = s => s.toUpperCase();
/** Photo ou rien, posée à un endroit fixe. */
const pic = (P, x, y, w) => P.photo ? at(x, y, { image: P.photo, width: w }) : '';
const cover = (P, x, y, w, h) => P.photo ? at(x, y, { image: P.photo, width: w, height: h, cover: { width: w, height: h, align: 'center', valign: 'top' } }) : '';
const stroke = (d, c, w = 1, e = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" ${e}/>`;

export const MORE = {
  /* Cartes : chaque rubrique dans son carton blanc */
  cartes: P => {
    const { z, col, name } = P, ns = fit(name, P.HF, W - 72 - 60 - (P.photo ? 106 : 0), 32), k = on(col), box = (n, o = {}) => ({ table: { widths: ['*'], body: [[{ stack: n, fillColor: o.bg || '#ffffff', margin: [z(16), z(14), z(16), z(12)] }]] }, layout: 'noBorders', margin: [0, 0, 0, z(11)] });
    const H = P.h1(13.5), S = (l, q) => q === 'skills' ? P.chips(l, 146, { bg: mix(col, .87), c: P.dk }) : P.col1(l), one2 = (q, o) => P.has(q) ? [box(P.sec(q, { H, S, J: P.job({ d: 'r', dc: P.dk, db: 1 }), ...o }))] : [];
    return P.page([36, 32, 36, 26], [at(66, 46, { text: name, font: P.HF, bold: true, fontSize: ns, color: k, lineHeight: 1 }), at(67, 52 + ns * 1.25, { text: P.title, fontSize: fit(P.title, P.F, W - 72 - 60 - (P.photo ? 106 : 0), 13), color: k }), at(67, 116, { columns: [{ width: W - 134 - (P.photo ? 98 : 0), ...P.conline({ w: W - 134 - (P.photo ? 98 : 0), c: k, sep: '      ', fs: 9 }) }] }), { columns: [{ width: '*', stack: ['profile', 'exp', 'edu'].flatMap(q => one2(q)) }, { width: 178, stack: ['skills', 'langs', 'certs', 'hobbies'].flatMap(q => one2(q)) }], columnGap: 11, margin: [0, 134, 0, 0] }],
      p => ({ stack: [svg(W, PH, rect(0, 0, W, PH, mix(col, .91)) + (p === 1 ? rect(36, 32, W - 72, 122, col, 'rx="14"') + circ(W - 60, 40, 60, mix(col, .14), 'opacity=".0"') : '')), p === 1 ? pic(P, W - 36 - 20 - 82, 52, 82) : ''] }))
  },
  /* Ruban : un marque-page et des titres en rubans qui partent du bord */
  ruban: P => {
    const { z, col, name } = P, x0 = 54, bw = 96, x1 = P.photo ? x0 + bw + 28 : x0, ns = fit(name, P.HF, W - x1 - 44, 40), dk = deep(mix(col, .25, 0));
    const H = x => { const fz = z(12), w = x0 + measure(x, P.HF, fz, 1) + z(22), h = z(23); return { stack: [{ ...svg(w, h + 6, pa(`M0 0H${w}L${w - 9} ${h / 2}L${w} ${h}H0Z`, col)), margin: [-x0, 0, 0, 0] }, { text: x, font: P.HF, bold: true, fontSize: fz, color: on(col), relativePosition: { x: 0, y: -h - 6 + (h - fz * 1.24) / 2 } }], margin: [0, z(13), 0, z(4)], headlineLevel: 1 } };
    return P.page([x0, 40, 44, 34], [at(x1, 46, { text: name, font: P.HF, bold: true, fontSize: ns, color: '#1d1d1f', lineHeight: 1 }), at(x1 + 1, 52 + ns * 1.22, { text: P.title, fontSize: fit(P.title, P.F, W - x1 - 44, 14), color: P.dk }), at(x1 + 1, 122, { columns: [{ width: W - x1 - 44, ...P.conline({ w: W - x1 - 44, sep: '     ' }) }] }), { text: '', margin: [0, P.photo ? 124 : 104, 0, 0] },
    ...P.sec('profile exp edu', { H, J: P.job({ d: 'l', w: 92, dc: P.dk, db: 1 }) }), { columns: ['skills', 'langs certs', 'hobbies'].filter(k => k.split(' ').some(P.has)).map((k, i) => ({ width: '*', stack: P.sec(k, { H: i ? x => ({ text: x, font: P.HF, bold: true, fontSize: z(12), color: P.dk, margin: [0, z(17), 0, z(9)], headlineLevel: 1 }) : H, S: l => P.col1(l) }) })), columnGap: 20 }],
      one(() => ({ stack: [P.photo ? svg(W, 190, pa(`M${x0} 0H${x0 + bw}V172L${x0 + bw / 2} 150L${x0} 172Z`, col) + rect(x0 + 6, 0, 1, 150, dk, 'opacity=".5"') + rect(x0 + bw - 7, 0, 1, 150, dk, 'opacity=".5"')) : svg(W, 12, rect(0, 0, W, 12, col)), pic(P, x0 + 12, 44, bw - 24)] })))
  },
  /* Médaillon : portrait dans une couronne de laurier */
  medaillon: P => {
    const { z, col, name } = P, cx = W / 2, ns = fit(name, P.HF, 420, 38, 0), y = P.photo ? 172 : 66, leaves = [...Array(9)].map((_, i) => [-1, 1].map(s => { const a = (100 + i * 15.5) * Math.PI / 180, r = 62; return `<g transform="translate(${cx + s * Math.abs(Math.cos(a)) * r * (a > Math.PI / 2 ? 1 : 1)} ${92 + Math.sin(a) * r}) rotate(${s * (s > 0 ? 1 : 1) * (-(100 + i * 15.5) + 215)})">${pa('M0 -7C5 -3 5 4 0 8C-5 4 -5 -3 0 -7Z', i % 2 ? col : mix(col, .35))}</g>` }).join('')).join('');
    const H = x => ({ stack: [{ text: x, font: P.HF, fontSize: z(18), alignment: 'center', color: P.dk }, { ...svg(90, 8, rect(0, 3.6, 36, .8, col) + rect(54, 3.6, 36, .8, col) + pa('M45 0L49 4L45 8L41 4Z', col)), alignment: 'center', margin: [0, z(3), 0, 0] }], margin: [0, z(13), 0, z(7)], headlineLevel: 1 });
    return P.page([58, 40, 58, 34], [at(58, y, { text: name, font: P.HF, fontSize: ns, alignment: 'center', color: '#2a2418', lineHeight: 1 }), at(58, y + ns * 1.3, { text: P.title, alignment: 'center', fontSize: fit(P.title, P.F, 440, 12.5), color: P.dk, italics: true }), at(58, y + ns * 1.3 + 22, P.conline({ al: 'center', sep: '   ·   ' })), { text: '', margin: [0, y + ns * 1.3 + 8, 0, 0] },
    ...P.sec('profile', { H: () => ({ text: '', margin: [0, z(4), 0, 0] }), pt: { alignment: 'center' } }), ...P.sec('exp edu', { H, J: P.job({ d: 'r', it: 1, dc: P.dk }) }), { columns: ['skills', 'langs certs', 'hobbies'].filter(k => k.split(' ').some(P.has)).map(k => ({ width: '*', stack: P.sec(k, { H, S: l => ({ ...P.col1(l), alignment: 'center' }) }) })), columnGap: 14 }],
      one(() => ({ stack: [svg(W, PH, rect(0, 0, W, PH, '#fffefb') + (P.photo ? rect(0, 0, W, 78, mix(col, .82)) + circ(cx, 92, 72, '#fffefb') + leaves : rect(0, 0, W, 26, mix(col, .82)))), pic(P, cx - 48, 44, 96)] })))
  },
  /* Trio : pied de page en trois colonnes */
  trio: P => {
    const { z, col, name } = P, fh = 158, bg = deep(mix(col, .3, 0)), ns = fit(name, P.HF, W - 92 - (P.photo ? 122 : 0), 40), low = mix(col, .55), cols = ['skills', 'langs hobbies', 'certs'].filter(k => k.split(' ').some(P.has));
    const doc = P.page([46, 42, 46, fh + 20], [{ columns: [...(P.photo ? [{ width: 100, ...P.img(100) }] : []), { width: '*', stack: [{ text: name, font: P.HF, bold: true, fontSize: ns, lineHeight: 1, color: bg }, { text: P.title, fontSize: fit(P.title, P.F, W - 92 - (P.photo ? 122 : 0), 14), color: P.dk, margin: [0, 5, 0, 10] }, P.conline({ sep: '     ' })], margin: [0, P.photo ? 14 : 0, 0, 0] }], columnGap: 22, margin: [0, 0, 0, z(16)] }, ...P.sec('profile exp edu', { H: P.rule(W - 92, { fs: 14, lc: mix(col, .6), lw: 1.2, top: 11 }), J: P.job({ d: 'l', w: 88, dc: P.dk, db: 1 }) })],
      p => svg(W, PH, rect(0, PH - (p === 1 ? fh : 26), W, fh, bg) + (p === 1 ? rect(0, PH - fh, W, 5, col) : '')));
    doc.footer = p => p === 1 && cols.length ? { margin: [46, 40, 46, 0], fontSize: z(9.6), columns: cols.map(k => ({ width: '*', stack: P.sec(k, { H: (x, q, i) => ({ text: x, font: P.HF, bold: true, fontSize: z(12.5), color: low, margin: [0, i ? z(8) : 0, 0, z(5)] }), S: l => P.col1(l, { c: '#ffffff', gap: 2.5 }) }) })), columnGap: 24 } : '';
    return doc
  },
  /* Cadre : filets ornés et monogramme */
  cadre: P => {
    const { z, col, name } = P, [a, b] = split(name), mono = [a[0], b?.[0]].filter(Boolean).join(''), ns = fit(UP(name), P.HF, 400, 30, 0, 3), y = P.photo ? 166 : 118, orn = (x, y, a) => `<g transform="translate(${x} ${y}) rotate(${a})">${stroke('M0 46C0 20 20 0 46 0M0 30C14 30 30 14 30 0M8 8C16 8 22 14 22 22C14 22 8 16 8 8Z', col, 1)}${circ(38, 9, 1.6, col)}${circ(9, 38, 1.6, col)}</g>`;
    const H = (x, k, i) => ({ text: UP(x), font: P.HF, bold: true, fontSize: z(12.5), characterSpacing: 1, color: P.dk, margin: [0, i ? z(14) : 0, 0, z(6)], headlineLevel: 1 });
    return P.page([62, 52, 62, 66], [P.photo ? '' : at(62, 56, { text: mono, font: P.HF, fontSize: 40, alignment: 'center', color: P.dk, lineHeight: 1 }), at(62, y, { text: UP(name), font: P.HF, fontSize: ns, characterSpacing: 3, alignment: 'center', color: '#241a1c', lineHeight: 1 }), at(62, y + ns * 1.35, { text: P.title, italics: true, font: P.HF, alignment: 'center', fontSize: fit(P.title, P.F, 400, 15), color: P.dk }), at(62, y + ns * 1.35 + 24, P.conline({ al: 'center', sep: '    ·    ' })), P.duo({ mt: y + ns * 1.35 + 6, w: 132, gap: 34, H, J: P.job({ d: 'top', it: 1, dc: P.dk }), S: l => P.col1(l) })],
      p => ({ stack: [svg(W, PH, rect(0, 0, W, PH, '#fffdfa') + rect(22, 22, W - 44, PH - 44, 'none', `stroke="${col}" stroke-width="1.4"`) + rect(29, 29, W - 58, PH - 58, 'none', `stroke="${col}" stroke-width=".5"`) + orn(36, 36, 0) + orn(W - 36, 36, 90) + orn(W - 36, PH - 36, 180) + orn(36, PH - 36, 270) + (p === 1 && !P.photo ? circ(W / 2, 80, 36, 'none', `stroke="${col}" stroke-width=".8"`) : '')), p === 1 ? pic(P, W / 2 - 41, 50, 82) : ''] }))
  },
  /* Campus : colonne pleine au grand arrondi */
  campus: P => {
    const { z, col, name } = P, k = on(col), sw = 178, [a, b] = split(name), ns = Math.min(fit(a, P.HF, W - sw - 80, 44), fit(b || 'a', P.HF, W - sw - 80, 44)), yel = '#ffd166';
    const H = P.tag({ bg: '#ffffff', c: P.dk, fs: 11.5, h: 22 }), M = (x, q, i) => ({ stack: [{ text: x, font: P.HF, bold: true, fontSize: z(16), color: '#1c1c22' }, { canvas: [{ type: 'rect', x: 0, y: 0, w: z(26), h: z(4), r: 2, color: col }], margin: [0, z(2), 0, 0] }], margin: [0, i ? z(14) : 0, 0, z(7)], headlineLevel: 1 });
    return P.page([30, 40, 40, 34], [at(sw + 36, 48, { text: a, font: P.HF, bold: true, fontSize: ns, color: '#1c1c22', lineHeight: 1 }), at(sw + 36, 48 + ns * 1.02, { text: b, font: P.HF, bold: true, fontSize: ns, color: P.dk, lineHeight: 1 }), at(sw + 37, 56 + ns * 2.2, { text: P.title, fontSize: fit(P.title, P.F, W - sw - 80, 12.5) }),
    { columns: [{ width: sw - 54, stack: [{ text: '', margin: [0, P.photo ? 172 : 16, 0, 0] }, P.contact({ c: k }), ...P.sec('skills langs certs hobbies', { H, S: l => P.col1(l, { c: k }) })] }, { width: '*', stack: [{ text: '', margin: [0, 38 + ns * 2.2, 0, 0] }, ...P.sec('profile edu exp', { H: M, J: P.job({ d: 'top', dc: P.dk, db: 1 }) })] }], columnGap: 60 }],
      p => ({ stack: [svg(W, PH, pa(`M0 0H${sw}V${PH - 120}A120 120 0 0 1 ${sw - 120} ${PH}H0Z`, col) + circ(sw - 10, PH - 26, 15, yel) + (p === 1 ? circ(W - 14, 14, 44, yel) : '')), p === 1 ? pic(P, 28, 48, 122) : ''] }))
  },
  /* Premier emploi : une page qui dit bonjour */
  premier: P => {
    const { z, col, name } = P, [a] = split(name), hi = t('Bonjour, moi c’est', 'Hello, my name is'), ns = fit(name, P.HF, W - 96 - (P.photo ? 150 : 0), 46), hw = measure(name, P.HF, ns, 1);
    const H = (x, k, i) => { const fz = z(16), w = measure(x, P.HF, fz, 1); return { stack: [{ canvas: [{ type: 'rect', x: -z(3), y: 0, w: w + z(8), h: z(8), color: mix(col, .62) }] }, { text: x, font: P.HF, bold: true, fontSize: fz, color: '#1d1f1e', relativePosition: { x: 0, y: -z(18.5) } }], margin: [0, i ? z(27) : z(12), 0, z(8)], headlineLevel: 1 } };
    return P.page([48, 40, 48, 34], [at(50, 44, { text: hi, font: 'Caveat', bold: true, fontSize: 24, color: P.dk, lineHeight: 1 }), at(48, 72, { text: name, font: P.HF, bold: true, fontSize: ns, lineHeight: 1 }), at(50, 84 + ns * 1.2, { columns: [{ width: W - 96 - (P.photo ? 150 : 0), text: P.title, fontSize: fit(P.title, P.F, W - 96 - (P.photo ? 150 : 0), 13) }] }), P.duo({ mt: 146, w: 150, H, J: P.job({ d: 'r', dc: P.dk, db: 1 }), S: (l, k) => k === 'skills' ? P.chips(l, 150, { bg: mix(col, .85) }) : P.col1(l), main: 'profile edu exp', pre: [P.contact({ gap: 6 }), { text: '', margin: [0, z(14), 0, 0] }] })],
      one(() => ({ stack: [svg(W, 190, stroke(`M50 ${78 + ns * 1.18}C${50 + hw * .3} ${70 + ns * 1.18} ${50 + hw * .6} ${84 + ns * 1.18} ${48 + hw} ${74 + ns * 1.18}`, col, 4, 'stroke-linecap="round"') + (P.photo ? circ(W - 106, 98, 66, mix(col, .75)) + stroke(`M${W - 186} 44L${W - 176} 54M${W - 192} 66L${W - 180} 70M${W - 170} 30L${W - 165} 42`, col, 3, 'stroke-linecap="round"') : '')), pic(P, W - 166, 42, 114)] })))
  },
  /* Nordique : beaucoup d'air, titres dans la marge */
  nordique: P => {
    const { z, col, name } = P, lw = 116, ns = fit(name, P.HF, W - 104 - (P.photo ? 100 : 0), 36, 0), rows = 'profile exp edu skills langs certs hobbies'.split(' ').filter(P.has);
    return P.page([52, 50, 52, 36], [{ columns: [{ width: '*', stack: [{ text: name, font: P.HF, fontSize: ns, color: '#20262e', lineHeight: 1 }, { text: P.title, fontSize: fit(P.title, P.F, W - 104 - (P.photo ? 100 : 0), 13), color: P.dk, margin: [1, 6, 0, 12] }, P.conline({ sep: '      ' })] }, ...(P.photo ? [{ width: 84, ...P.img(84) }] : [])], columnGap: 20, margin: [0, 0, 0, z(20)] },
    { table: { widths: [lw, '*'], body: rows.map(k => [{ text: P.T[k], bold: true, fontSize: z(10.5), color: P.dk, margin: [0, z(10), 8, 0] }, { stack: P.sec(k, { H: () => null, J: P.job({ d: 'r' }), S: l => P.inline(l, '    ') }), margin: [0, z(10), 0, z(9)] }]) }, layout: { hLineWidth: i => i < rows.length ? .7 : 0, vLineWidth: () => 0, hLineColor: () => mix(col, .7), paddingLeft: () => 0, paddingRight: () => 0, paddingTop: () => 0, paddingBottom: () => 0 } }])
  },
  /* Atelier : papier kraft, couture et tampon */
  atelier: P => {
    const { z, col, name } = P, kr = '#ead9bd', ink = '#2b2118', ns = fit(UP(name), P.HF, W - 130 - (P.photo ? 130 : 0), 40), H = (x, k, i) => ({ stack: [{ text: UP(x), font: P.HF, bold: true, fontSize: z(13.5), color: ink, characterSpacing: 1 }, { canvas: [{ type: 'line', x1: 0, y1: 0, x2: k === 'profile' || k === 'exp' || k === 'edu' ? 312 : 134, y2: 0, lineWidth: 1.4, dash: { length: 6, space: 4 }, lineColor: col }], margin: [0, z(3), 0, 0] }], margin: [0, i ? z(14) : 0, 0, z(7)], headlineLevel: 1 });
    return P.page([54, 48, 54, 46], [at(P.photo ? 176 : 58, 62, { text: UP(name), font: P.HF, bold: true, fontSize: ns, color: ink, lineHeight: 1, characterSpacing: .5 }), at(P.photo ? 177 : 59, 64 + ns * 1.3, { text: P.title, fontSize: fit(P.title, P.F, W - 130 - (P.photo ? 130 : 0), 13.5), bold: true, color: P.dk }), at(P.photo ? 177 : 59, 89 + ns * 1.3, { columns: [{ width: W - 54 - (P.photo ? 190 : 70), ...P.conline({ w: W - 54 - (P.photo ? 190 : 70), sep: '     ', c: ink }) }] }), P.duo({ mt: 140, w: 134, gap: 38, H, J: P.job({ d: 'top', dc: P.dk, db: 1, sub: '#5d4c3a' }), S: l => P.col1(l, { c: ink }) })],
      p => ({ stack: [svg(W, PH, rect(0, 0, W, PH, kr) + rect(26, 26, W - 52, PH - 52, '#fbf5e9', 'rx="10"') + rect(33, 33, W - 66, PH - 66, 'none', `rx="6" stroke="${col}" stroke-width="1.5" stroke-dasharray="7 5"`) + [[14, 14], [W - 14, 14], [14, PH - 14], [W - 14, PH - 14]].map(([x, y]) => circ(x, y, 5, '#b79b6d') + circ(x, y, 2, kr)).join('')), p === 1 ? pic(P, 56, 52, 100) : ''] }))
  },
  /* Lavande : dégradé doux et grandes courbes */
  lavande: P => {
    const { z, col, name } = P, hh = 206, c2 = '#f4b6d2', ns = fit(name, P.HF, W - 96 - (P.photo ? 150 : 0), 42, 0), ink = deep(mix(col, .35, 0)), H = P.h1(17, { bold: false, italics: true });
    return P.page([48, 40, 46, 34], [at(48, 58, { text: name, font: P.HF, fontSize: ns, color: ink, lineHeight: 1 }), at(49, 66 + ns * 1.24, { text: P.title, fontSize: fit(P.title, P.F, W - 96 - (P.photo ? 150 : 0), 13.5), color: ink }), at(49, 141, { columns: [{ width: W - 98 - (P.photo ? 150 : 0), ...P.conline({ w: W - 98 - (P.photo ? 150 : 0), c: ink, sep: '     ' }) }] }), P.duo({ mt: hh - 28, H, J: P.job({ d: 'r', dc: P.dk }), S: (l, k) => k === 'skills' ? P.chips(l, 148, { bg: mix(col, .85), c: ink }) : P.col1(l) })],
      one(() => ({ stack: [svg(W, hh + 10, `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${mix(col, .62)}"/><stop offset="1" stop-color="${mix(c2, .35)}"/></linearGradient></defs>` + pa(`M0 0H${W}V150C480 230 380 140 250 176S70 214 0 184Z`, 'url(#g)') + (P.photo ? circ(W - 116, 100, 70, '#ffffff', 'opacity=".55"') : '') + circ(W - 40, 26, 34, '#ffffff', 'opacity=".28"')), pic(P, W - 178, 38, 124)] })))
  },
  /* Signature : le nom comme écrit à la plume */
  signature: P => {
    const { z, col, name } = P, ns = fit(name, 'GreatVibes', W - 120, 66, 0), H = (x, k, i) => ({ text: x, font: P.HF, italics: true, fontSize: z(15.5), color: P.dk, margin: [0, i ? z(13) : 0, 0, z(5)], headlineLevel: 1 });
    return P.page([60, 44, 60, 36], [at(60, 44, { text: name, font: 'GreatVibes', fontSize: ns, color: P.dk, lineHeight: 1, alignment: P.photo ? 'left' : 'center' }), at(60, 52 + ns * 1.16, { text: P.title, fontSize: fit(P.title, P.F, W - 120, 13), alignment: P.photo ? 'left' : 'center' }),
    { columns: [{ width: '*', stack: [{ canvas: [{ type: 'line', x1: 0, y1: 0, x2: W - 120, y2: 0, lineWidth: .7, lineColor: col }] }], margin: [0, 0, 0, z(16)] }], margin: [0, 36 + ns * 1.16, 0, 0] },
    { columns: [{ width: 134, stack: [P.photo ? { ...P.img(134), margin: [0, 0, 0, z(12)] } : '', P.contact({ noIcon: 1, gap: 3.5 }), { text: '', margin: [0, z(10), 0, 0] }, ...P.sec('skills langs certs hobbies', { H, S: l => P.col1(l) })] }, { width: '*', stack: P.sec('profile exp edu', { H, J: P.job({ d: 'top', it: 1, dc: '#6d6d6d' }) }) }], columnGap: 34 }])
  },
  /* Chantier : bandes de sécurité */
  chantier: P => {
    const { z, col, name } = P, bk = '#17171a', ns = fit(UP(name), 'Barlow', W - 92 - (P.photo ? 126 : 0), 50, 1), stripes = (y, h) => `<g>${rect(0, y, W, h, col)}${[...Array(24)].map((_, i) => pa(`M${i * 28 - 14} ${y + h}L${i * 28 - 14 + h} ${y}H${i * 28 + h}L${i * 28} ${y + h}Z`, bk)).join('')}</g>`, H = P.tag({ bg: bk, c: col, r: 0, fs: 12.5, h: 22, caps: 1 });
    return P.page([46, 40, 46, 40], [at(46, 44, { text: UP(name), font: 'Barlow', bold: true, italics: true, fontSize: ns, color: '#ffffff', lineHeight: 1 }), at(47, 48 + ns * 1.2, { text: P.title, fontSize: fit(P.title, P.F, W - 92 - (P.photo ? 126 : 0), 15), bold: true, color: col }), at(47, 131, { columns: [{ width: W - 94 - (P.photo ? 126 : 0), ...P.conline({ w: W - 94 - (P.photo ? 126 : 0), c: '#e8e8e8', sep: '     ' }) }] }), P.duo({ mt: 138, H, w: 150, J: P.job({ d: 'r', db: 1, mk: bk, dc: '#444444' }), S: l => P.col1(l.map(x => x), { pre: '' }) })],
      p => ({ stack: [svg(W, PH, (p === 1 ? rect(0, 0, W, 158, bk) + stripes(158, 14) : '') + stripes(PH - 14, 14)), p === 1 ? cover(P, W - 46 - 104, 26, 104, 112) : ''] }))
  },
  /* Code : un fichier ouvert dans l'éditeur, lignes numérotées */
  code: P => {
    const { z, col, name } = P, ns = fit('# ' + name, 'DMMono', W - 130 - (P.photo ? 100 : 0), 27), g = '#a3aab5', H = (x, k, i) => ({ text: [{ text: '## ', color: g }, x], font: 'DMMono', bold: true, fontSize: z(14), color: P.dk, margin: [0, z(i || k !== 'skills' ? 14 : 0), 0, z(6)], headlineLevel: 1 }), step = 15.4;
    return P.page([74, 56, 42, 30], [{ columns: [{ width: '*', stack: [{ text: [{ text: '# ', color: g }, name], font: 'DMMono', bold: true, fontSize: ns, lineHeight: 1 }, { text: [{ text: '> ', color: g }, P.title], fontSize: 12.5, color: P.dk, margin: [0, 6, 0, 10] }, ...P.con.map(([n, x, l]) => ({ text: [{ text: '- ', color: g }, { text: x, link: l }], fontSize: z(9.6), margin: [0, 0, 0, z(1.5)] }))] }, ...(P.photo ? [{ width: 88, ...P.img(88) }] : [])] }, ...P.sec('profile exp edu', { H, J: P.job({ d: 'r', pc: P.dk, mk: g }) }), { columns: [['skills', '*'], ['langs certs hobbies', '*']].map(([k, w]) => ({ width: w, stack: P.sec(k, { H: (x, q) => H(x, q, 1), S: l => q2(P, l, g) }) })), columnGap: 20 }],
      p => svg(W, PH, rect(0, 0, W, PH, '#fbfcfd') + rect(0, 0, W, 34, '#eceff3') + rect(56, 6, 116, 28, '#fbfcfd') + rect(56, 6, 116, 2.4, col) + rect(0, 34, 56, PH, '#f3f5f8') + `<text x="70" y="25" font-family="DMMono" font-size="10" fill="#4a5260">cv.md</text>` + [...Array(51)].map((_, i) => `<text x="44" y="${58 + i * step}" text-anchor="end" font-family="DMMono" font-size="7.5" fill="#b6bdc8">${(p - 1) * 51 + i + 1}</text>`).join('')), { font: P.F })
  },
  /* Jardin : feuillage dans les coins */
  jardin: P => {
    const { z, col, name } = P, ns = fit(name, P.HF, 330, 40, 0), leaf = (x, y, a, s, c) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})">${pa('M0 0C16 -14 20 -40 0 -64C-20 -40 -16 -14 0 0Z', c)}${stroke('M0 0V-52', '#fffef9', 1, 'opacity=".6"')}</g>`, branch = (x, y, a, s = 1) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})">${stroke('M0 0C10 -50 6 -110 30 -160', deep(col), 1.6)}${[[2, -22, -58, .6], [6, -34, 48, .7], [7, -62, -52, .72], [9, -76, 50, .66], [12, -100, -40, .6], [17, -118, 58, .52], [24, -142, -26, .46], [30, -160, 18, .5]].map(([p, q, r, k], i) => leaf(p, q, r, k, [col, mix(col, .35), mix(col, .18), mix(col, .55)][i % 4])).join('')}</g>`;
    const H = P.h1(18, { bold: false }), y = P.photo ? 164 : 66;
    return P.page([54, 44, 54, 38], [at(54, y, { text: name, font: P.HF, fontSize: ns, alignment: 'center', lineHeight: 1, color: '#23301c' }), at(54, y + ns * 1.28, { text: P.title, alignment: 'center', fontSize: fit(P.title, P.F, 330, 13), color: P.dk }), at(54, y + ns * 1.28 + 22, P.conline({ al: 'center', sep: '     ' })), P.duo({ mt: y + ns * 1.28 + 12, H, w: 144, J: P.job({ d: 'r', it: 1, dc: P.dk }), S: (l, k) => k === 'skills' ? P.chips(l, 144, { line: col, c: '#23301c' }) : P.col1(l) })],
      p => ({ stack: [svg(W, PH, rect(0, 0, W, PH, '#fffef9') + (p === 1 ? branch(-4, 176, 10, 1.05) + branch(60, -8, 118, .9) + branch(W + 4, 6, 232, 1) + branch(W - 60, -10, 250, .7) : '') + branch(W + 6, PH + 6, -34, .8)), p === 1 ? pic(P, W / 2 - 48, 34, 96) : ''] }))
  },
  /* Soleil : grand disque et rayons */
  soleil: P => {
    const { z, col, name } = P, [a, b] = split(name), R = 158, ink = '#23201a', nw = P.photo ? 300 : 420, ns = Math.min(fit(a, P.HF, nw, 56), fit(b || 'a', P.HF, nw, 56)), H = P.h1(17, { color: ink }), acc = '#e2562b';
    const rays = [...Array(15)].map((_, i) => { const q = (92 + i * 13) * Math.PI / 180, x = W - 40, y = 40; return `<path d="M${x + Math.cos(q) * (R + 12)} ${y + Math.sin(q) * (R + 12)}L${x + Math.cos(q) * (R + 34)} ${y + Math.sin(q) * (R + 34)}" stroke="${col}" stroke-width="7" stroke-linecap="round"/>` }).join('');
    return P.page([46, 40, 46, 34], [at(46, 42, { text: a, font: P.HF, bold: true, fontSize: ns, lineHeight: 1, color: ink }), at(46, 42 + ns * 1.02, { text: b, font: P.HF, bold: true, fontSize: ns, lineHeight: 1, color: ink }), at(47, 54 + ns * 2.1, { columns: [{ width: 270, text: P.title, fontSize: fit(P.title, P.F, 260, 14), color: acc, bold: true, lineHeight: 1.1 }] }), P.duo({ mt: 204, H, w: 150, J: P.job({ d: 'r', dc: acc, db: 1, mk: acc }), pre: [P.contact({ ic: acc, gap: 6 }), { text: '', margin: [0, z(16), 0, 0] }], S: (l, k) => k === 'skills' ? P.chips(l, 150, { bg: mix(col, .55), c: ink }) : P.col1(l) })],
      one(() => ({ stack: [svg(W, 270, circ(W - 40, 40, R, col) + rays), pic(P, W - 170, 22, 134)] })))
  },
  /* Clinique : tracé cardiaque et croix */
  clinique: P => {
    const { z, col, name } = P, ns = fit(name, P.HF, W - 92 - (P.photo ? 118 : 0), 36), H = (x, k, i) => ({ columns: [{ width: z(12), svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 12 12"><path d="M4 0H8V4H12V8H8V12H4V8H0V4H4Z" fill="${col}"/></svg>`, margin: [0, z(2.6), 0, 0] }, { width: '*', text: x, font: P.HF, bold: true, fontSize: z(14), color: '#16303f' }], columnGap: z(7), margin: [0, i ? z(14) : 0, 0, z(6)], headlineLevel: 1 }), y = 158;
    return P.page([46, 40, 46, 34], [at(46, 42, { text: name, font: P.HF, bold: true, fontSize: ns, lineHeight: 1, color: '#16303f' }), at(47, 50 + ns * 1.22, { text: P.title, fontSize: fit(P.title, P.F, W - 92 - (P.photo ? 118 : 0), 14), color: P.dk }), at(47, 70 + ns * 1.22, { columns: [{ width: W - 94 - (P.photo ? 118 : 0), ...P.conline({ w: W - 94 - (P.photo ? 118 : 0), sep: '     ' }) }] }), P.duo({ mt: 156, H, J: P.job({ d: 'l', w: 76, dc: P.dk, db: 1 }), S: l => P.col1(l) })],
      one(() => ({ stack: [svg(W, 200, rect(0, 0, W, 8, col) + stroke(`M0 ${y}H150L160 ${y - 8}L170 ${y}H196L206 ${y + 10}L220 ${y - 28}L236 ${y + 22}L246 ${y}H274L286 ${y - 10}L298 ${y}H${P.photo ? W - 152 : W}`, col, 1.8, 'stroke-linejoin="round" stroke-linecap="round"') + (P.photo ? circ(W - 100, 88, 57, 'none', `stroke="${col}" stroke-width="1.800"`) + stroke(`M${W - 43} 88H${W}`, col, 1.8) : '')), pic(P, W - 151, 37, 102)] })))
  }
};
const q2 = (P, l, g) => ({ stack: l.map(x => ({ text: [{ text: '- ', color: g }, x], margin: [0, 0, 0, P.z(2.5)] })) });

export const META = {
  cartes: { n: ['Cartes', 'Cards'], col: '#4f46e5', f: 'Manrope', hf: 'Manrope', ph: ['soft'], who: 'tech' },
  ruban: { n: ['Ruban', 'Ribbon'], col: '#be123c', f: 'Lato', hf: 'Lato', ph: ['round'], who: 'vente' },
  medaillon: { n: ['Médaillon', 'Medallion'], col: '#a07c3c', f: 'Lato', hf: 'Marcellus', ph: ['round'], who: 'mode' },
  trio: { n: ['Trio', 'Trio'], col: '#0e8fa8', f: 'Jost', hf: 'Jost', ph: ['soft'], who: 'metier' },
  cadre: { n: ['Cadre', 'Frame'], col: '#7a2b43', f: 'Garamond', hf: 'Cormorant', ph: ['round'], who: 'cadre' },
  campus: { n: ['Campus', 'Campus'], col: '#e8590c', f: 'DMSans', hf: 'Bricolage', ph: ['round'], who: 'stage' },
  premier: { n: ['Premier emploi', 'First job'], col: '#12a474', f: 'DMSans', hf: 'Bricolage', x: ['Caveat'], ph: ['round'], who: 'stage' },
  nordique: { n: ['Nordique', 'Nordic'], col: '#4a6076', f: 'Jost', hf: 'Jost', ph: ['sq', 1], who: 'design' },
  atelier: { n: ['Atelier', 'Atelier'], col: '#c2410c', f: 'Barlow', hf: 'Oswald', ph: ['hex'], who: 'metier' },
  lavande: { n: ['Lavande', 'Lavender'], col: '#7461d8', f: 'DMSans', hf: 'Fraunces', ph: ['round'], who: 'sante' },
  signature: { n: ['Signature', 'Signature'], col: '#8c2f39', f: 'Garamond', hf: 'Garamond', x: ['GreatVibes'], ph: ['tall'], who: 'presse' },
  chantier: { n: ['Chantier', 'Workshop'], col: '#ffc400', f: 'Barlow', hf: 'Barlow', ph: ['tall'], who: 'metier' },
  code: { n: ['Code', 'Code'], col: '#1d5fd1', f: 'DMSans', hf: 'DMMono', ph: ['soft'], who: 'tech' },
  jardin: { n: ['Jardin', 'Garden'], col: '#5b7f3a', f: 'Lato', hf: 'Cormorant', ph: ['round'], who: 'voyage' },
  soleil: { n: ['Soleil', 'Sunshine'], col: '#ffc021', f: 'DMSans', hf: 'Bricolage', ph: ['blob'], who: 'stage' },
  clinique: { n: ['Clinique', 'Clinic'], col: '#0b87c9', f: 'Lato', hf: 'Montserrat', ph: ['round'], who: 'sante' }
};
