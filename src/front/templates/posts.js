/** Modèles pour les réseaux et l'impression : affiches, posts, stories, flyers. Une fonction par modèle, qui s'adapte à tous les formats de sa liste (list.js). */
import { t } from '../core.js';
const c = { textAlign: 'center' }, r = { textAlign: 'right' };
/** Rayons partant d'un point. */
const rays = (cx, cy, R, n, off = 0) => { let d = ''; for (let i = 0; i < n; i++) { const a = off + i / n * Math.PI * 2, b = a + Math.PI / n; d += `M${cx} ${cy}L${cx + Math.cos(a) * R} ${cy + Math.sin(a) * R}L${cx + Math.cos(b) * R} ${cy + Math.sin(b) * R}Z` } return d };
/** Découpe tout ce qui dépasse du format. */
const inside = (W, H) => ({ clipPath: new fabric.Rect({ left: 0, top: 0, width: W, height: H, absolutePositioned: true }) });

export const POSTS = {
  smash: ({ W, H, u, tall, wide, rect, draw, txt, img, star, shade }) => {
    rect(0, 0, W, H, '#e4311d'); const cy = H * (tall ? .56 : .58); draw(rays(W / 2, cy, H, 18), '#d3230f', inside(W, H));
    const T = txt('SMASH', W * .05, H * (tall ? .1 : .035), W * .9, 0, { ff: 'Bowlby', fill: '#ffeccb', ...c, fill1: 1, lineHeight: .9 }), y = T.top + T.height;
    const bh = H * .985 - y - u * 14, bs = Math.min(W * .8, bh * 1.02); img('burger-cut', (W - bs) / 2, y - u * 9, bs, bh + u * 10, { contain: 1, fy: .6, shadow: shade(5, 3, '#5a0a0088') });
    star(W * .83, y + bh * .16, 14, u * 13, u * 11, '#ffc928', { angle: 10 }); txt(t('9,90 €', '£9.90'), W * .83 - u * 12, y + bh * .16, u * 24, u * 5.2, { ff: 'Bowlby', fill: '#7c1408', ...c, at: 'm' });
    rect(0, H - u * 15, W, u * 15, '#ffeccb'); txt(t('Double steak, cheddar fondu, pickles maison', 'Double patty, melted cheddar, house pickles'), W * .06, H - u * 10.200, W * .88, u * 4.1, { ff: 'DMSans', b: 700, fill: '#7c1408', ...c, at: 'm', one: 1 }); txt(t('Vendredi dès 18 h 30, 4 rue des Halles', 'Friday from 6.30 pm, 4 Market Street'), W * .06, H - u * 4.900, W * .88, u * 3.4, { ff: 'DMSans', b: 400, fill: '#7c1408', ...c, at: 'm' })
  },
  latte: ({ W, H, u, tall, rect, circ, txt, img, shade }) => {
    rect(0, 0, W, H, '#efe4d2'); const R = Math.min(W * .47, H * .33), cx = W * .72, cy = H * (tall ? .62 : .63);
    circ(cx, cy, R * 1.14, '#d98f4e'); circ(cx, cy, R * .93, '#7a3f1c'); img('latte-cut', cx - R * .84, cy - R * .84, R * 1.68, R * 1.68, { contain: 1, fy: .5, shadow: shade(5, 3, '#2a100088') });
    txt(t('Doucement\nle matin.', 'Slow\nmornings.'), W * .07, H * (tall ? .12 : .055), W * .88, Math.min(W * .185, H * .15), { ff: 'Fraunces', b: 900, fill: '#3b1c0c', lineHeight: .92, em: t('le matin.', 'mornings.'), ems: { fontStyle: 'italic', fontWeight: 400 } });
    const y = H - u * 7; txt(t('Café torréfié ici\n7 h 30 à 18 h\n12 rue des Carmes', 'Roasted in house\n7.30 am to 6 pm\n12 Mill Lane'), W * .07, y, W * .4, u * 3.5, { ff: 'DMSans', b: 700, fill: '#3b1c0c', lineHeight: 1.3, at: 'b' })
  },
  soleil: ({ W, H, u, rect, txt, img, grad }) => {
    img('lunettes', 0, 0, W, H, { fx: .42, fy: .35 }); rect(0, 0, W, H, grad([[0, '#7a1c0a99'], [.3, '#7a1c0a00'], [.55, '#7a1c0a00'], [1, '#4a0d05e6']]));
    const m = W * .06; txt(t('N° 12', 'No. 12'), m, H * .045, W * .3, u * 3.4, { ff: 'DMSans', b: 700, fill: '#fff4e4' }); txt(t('Édition d’été', 'Summer issue'), W * .5, H * .045, W * .44, u * 3.4, { ff: 'DMSans', b: 700, fill: '#fff4e4', ...r });
    const T = txt(t('Plein soleil', 'Full sun'), m, H * (.955) - u * 11, W - 2 * m, 0, { ff: 'Instrument', i: 1, fill: '#fff4e4', fill1: 1, at: 'b', lineHeight: .8, max: H * .26 });
    rect(m, H * .955 - u * 9, W - 2 * m, u * .25, '#fff4e4'); txt(t('Lunettes, maillots, sandales : la sélection qui tient dans une valise cabine.', 'Shades, swimwear, sandals: the edit that fits in a cabin bag.'), m, H * .955 - u * 6.500, W * .7, u * 3.5, { ff: 'DMSans', b: 400, fill: '#fff4e4', lineHeight: 1.25 }); return T
  },
  jazz: ({ W, H, u, rect, circ, txt, img }) => {
    rect(0, 0, W, H, '#e2231a'); const iw = Math.min(W * .78, H * .72), y = Math.max(H * .3, H - iw / .956), tw = W * .9, big = y - W * .3 - H * .07 > u * 16; circ(W * .68, H - iw * .45, iw * .62, '#ffc21a', inside(W, H)); rect(0, 0, W, y, '#fff3dc');
    txt('JAZZ', W * .05, y - H * .012, tw, 0, { ff: 'Archivo', fill: '#171210', fill1: 1, lineHeight: .82, at: 'b', max: y * .92 }); const F = t('Festival\ndu port', 'Harbour\nfestival');
    img('trompette-cut', W - iw * .985, y, iw, iw / .956, { contain: 1, fy: 0 });
    big ? txt(F, W * .055, H * .07, W * .8, u * 11, { ff: 'Archivo', fill: '#e2231a', lineHeight: .98, max: y - W * .3 - H * .07 }) : txt(F, W * .055, y + H * .03, W * .4, u * 6.4, { ff: 'Archivo', fill: '#fff3dc', lineHeight: .98 });
    txt('11\n12\n13', W * .055, H * .95 - u * 8, W * .3, Math.min(u * 10.5, H * .084), { ff: 'Archivo', fill: '#171210', lineHeight: .84, at: 'b' }); txt(t('juillet, 20 h', 'July, 8 pm'), W * .055, H * .95, W * .3, u * 3.7, { ff: 'Archivo', fill: '#171210', at: 'b' })
  },
  drop: ({ W, H, u, tall, sq, rect, line, ring, txt, img, shade, pill }) => {
    rect(0, 0, W, H, '#e9e5dc'); for (let i = 1; i < 6; i++) line(W * i / 6, 0, W * i / 6, H, '#d4cfc3', u * .15); const n = Math.round(6 * H / W); for (let i = 1; i < n; i++) line(0, H * i / n, W, H * i / n, '#d4cfc3', u * .15);
    const ink = '#17318f', m = W * .055; txt('DROP', m, H * (tall ? .1 : .04), W - 2 * m, 0, { ff: 'Archivo', fill: ink, fill1: 1, lineHeight: .84 }); const T = txt('01', m, H * .955, W * .55, Math.min(W * .36, H * .26), { ff: 'Archivo', fill: ink, lineHeight: .8, at: 'b' });
    ring(W * .5, H * (sq ? .44 : .46), W * (sq ? .27 : .33), '#ff5b2e', u * .5); const s = W * (sq ? .74 : .94); img('toile-cut', (W - s) / 2, H * (sq ? .44 : .47) - s * .34, s, s * .66, { contain: 1, fy: .5, angle: -14, shadow: shade(6, 5, '#0b153a77') });
    const lx = W * .62, z = u * 2.9, o = { ff: 'DMMono', b: 700, fill: ink, lineHeight: 1.5 }; txt(t('Toile coton 340 g\nSemelle gomme\nDu 36 au 46\n120 paires', '340 g cotton canvas\nGum sole\nSizes 3 to 11\n120 pairs'), lx, H * .955 - u * 8.500, W - m - lx, z, { ...o, at: 'b' });
    pill(t('Samedi, 10 h', 'Saturday, 10 am'), lx, H * .955 - u * 7, u * 7, '#ff5b2e', '#fff', { ff: 'Archivo', k: .4 }); return T
  },
  cactus: ({ W, H, u, tall, rect, circ, txt, img, star, shade }) => {
    rect(0, 0, W, H, '#f9b9c8'); const g = H * (tall ? .84 : .87), h = H * (tall ? .4 : .5);
    circ(W * .5, g - h * .48, Math.min(W * .42, h * .62), '#ffd7de'); rect(0, g, W, H - g, '#ef7f9b');
    img('cactus-cut', W * .05, g - h * .56 + h * .02, W * .28, h * .56, { contain: 1, shadow: shade(2, 1, '#8a274455') }); img('cactus-cut', W * .72, g - h * .68 + h * .02, W * .26, h * .68, { contain: 1, flipX: true, shadow: shade(2, 1, '#8a274455') }); img('cactus-cut', W * .28, g - h * .94, W * .44, h, { contain: 1, shadow: shade(3, 1, '#8a274466') });
    txt(t('Des prix qui piquent moins', 'Sharp plants, soft prices'), W * .06, H * (tall ? .1 : .045), W * .88, Math.min(W * .15, H * .125), { ff: 'Fraunces', b: 900, fill: '#14492a', ...c, lineHeight: .95, max: H * .32 });
    star(W * .8, g - h * .9, 20, u * 13, u * 11.600, '#14492a', { angle: 8 }); txt('−40 %', W * .8 - u * 12, g - h * .9, u * 24, u * 7, { ff: 'Fraunces', b: 900, fill: '#ffd7de', ...c, at: 'm' });
    txt(t('Toute la jardinerie, jusqu’au 30 avril', 'The whole garden shop, until 30 April'), W * .06, (g + H) / 2, W * .88, u * 4.200, { ff: 'DMSans', fill: '#4a0f22', ...c, at: 'm' })
  },
  lecture: ({ W, H, u, tall, rect, line, txt, circ }) => {
    rect(0, 0, W, H, '#f4ecdc'); const base = H * .93, S = H * (tall ? .4 : .46), ink = '#1c1a17';
    txt(t('Club de\nlecture', 'Book\nclub'), W * .06, H * (tall ? .09 : .045), W * .88, Math.min(W * .24, H * .17), { ff: 'Instrument', fill: ink, lineHeight: .84, em: t('lecture', 'club') });
    txt(t('Le premier jeudi du mois, 19 h\nLibrairie des Quais', 'First Thursday of the month, 7 pm\nQuayside Books'), W * .06, H * (tall ? .09 : .045) + Math.min(W * .24, H * .17) * 1.98, W * .6, u * 3.700, { ff: 'DMSans', b: 400, fill: ink, lineHeight: 1.35 });
    const B = [[.12, .8, '#c8351f', '#f8e3c4', t('Romans', 'Novels'), 'Instrument'], [.085, .94, '#1f3b2d', '#e7eacb', t('Poésie', 'Poetry'), 'Fraunces'], [.15, .7, '#e9b03b', '#1c1a17', t('Polars', 'Crime'), 'Anton'], [.075, .86, '#2b3f8c', '#f4ecdc', t('Voyages', 'Travel'), 'DMSans'], [.13, 1, '#e88aa0', '#5a1230', t('Nouvelles', 'Stories'), 'Instrument'], [.095, .76, '#1c1a17', '#e9b03b', t('Théâtre', 'Drama'), 'Limelight']]; let x = W * .06;
    for (const [w, h, bg, fg, s, ff] of B) { const bw = W * w, bh = S * h; rect(x, base - bh, bw, bh, bg); rect(x, base - bh * .93, bw, u * .5, fg); rect(x, base - bh * .07 - u * .5, bw, u * .5, fg); const T = txt(s, 0, 0, bh * .74, bw * .62, { ff, fill: fg, ...c, max: bw * .9 }); T.set({ angle: -90 }); T.setPositionByOrigin(new fabric.Point(x + bw / 2, base - bh / 2), 'center', 'center'); x += bw + u * .5 }
    const bw = W * .105, bh = S * .84, L = rect(0, 0, bw, bh, '#8fa37a', { angle: -11 }); L.setPositionByOrigin(new fabric.Point(x + bw * .5 + bh * .1, base - bh / 2 - bw * .02), 'center', 'center'); const T = txt(t('Essais', 'Essays'), 0, 0, bh * .74, bw * .6, { ff: 'Fraunces', b: 700, fill: '#1c1a17', ...c }); T.set({ angle: -101 }); T.setPositionByOrigin(L.getCenterPoint(), 'center', 'center');
    rect(0, base, W, H - base, ink); circ(W * .87, H * (tall ? .16 : .13), Math.min(W, H) * .075, '#c8351f')
  },
  marche: ({ W, H, u, tall, wide, rect, draw, circ, txt }) => {
    const P = ['#f5ecd7', '#e8432e', '#f6a91b', '#1f6b45', '#f29cb1', '#1e2a4a'], n = 4, s = W / n, rows = Math.max(2, Math.round((H * .66) / s)), top = 0; rect(0, 0, W, H, P[0]);
    const q = (x, y, r, a, f) => { const [p1, p2] = [[x, y + s], [x + s, y]]; const d = [`M${x} ${y}H${x + s}A${s} ${s} 0 0 1 ${x} ${y + s}Z`, `M${x + s} ${y}V${y + s}A${s} ${s} 0 0 1 ${x} ${y}Z`, `M${x + s} ${y + s}H${x}A${s} ${s} 0 0 1 ${x + s} ${y}Z`, `M${x} ${y + s}V${y}A${s} ${s} 0 0 1 ${x + s} ${y + s}Z`][a]; draw(d, f) };
    const G = [ // orange, pastèque, feuille, oignon, tomate, citron, quart, aubergine
      (x, y) => { rect(x, y, s, s, P[2]); circ(x + s / 2, y + s / 2, s * .42, '#ffcf6b'); draw(Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4 + .06, b = a + Math.PI / 4 - .12, R = s * .36, c1 = x + s / 2 + Math.cos((a + b) / 2) * s * .05, c2 = y + s / 2 + Math.sin((a + b) / 2) * s * .05; return `M${c1} ${c2}L${c1 + Math.cos(a) * R} ${c2 + Math.sin(a) * R}A${R} ${R} 0 0 1 ${c1 + Math.cos(b) * R} ${c2 + Math.sin(b) * R}Z` }).join(''), '#f07f12') },
      (x, y) => { rect(x, y, s, s, P[3]); draw(`M${x} ${y + s * .24}H${x + s}A${s / 2} ${s / 2} 0 0 1 ${x} ${y + s * .24}Z`, '#cfe3b0'); draw(`M${x + s * .07} ${y + s * .24}H${x + s * .93}A${s * .43} ${s * .43} 0 0 1 ${x + s * .07} ${y + s * .24}Z`, P[1]); [[.3, .34], [.5, .34], [.7, .34], [.4, .48], [.6, .48]].forEach(([a, b]) => draw(`M${x + s * a} ${y + s * b}q${s * .035} ${s * .06} 0 ${s * .085}q${-s * .035} ${-s * .025} 0 ${-s * .085}Z`, P[5])) },
      (x, y) => { rect(x, y, s, s, P[4]); draw(`M${x} ${y + s}V${y + s * .5}A${s / 2} ${s / 2} 0 0 1 ${x + s / 2} ${y}H${x + s}V${y + s / 2}A${s / 2} ${s / 2} 0 0 1 ${x + s / 2} ${y + s}Z`, P[3]); draw(`M${x} ${y + s}L${x + s} ${y}`, '', { stroke: P[4], strokeWidth: s * .025 }) },
      (x, y) => { rect(x, y, s, s, P[5]); [[.94, '#f5ecd7'], [.74, P[4]], [.54, '#f5ecd7'], [.34, P[4]], [.15, P[1]]].forEach(([k, f]) => draw(`M${x + s / 2 - s * k / 2} ${y + s}A${s * k / 2} ${s * k * .95} 0 0 1 ${x + s / 2 + s * k / 2} ${y + s}Z`, f)) },
      (x, y) => { rect(x, y, s, s, P[0]); circ(x + s / 2, y + s * .54, s * .41, P[1]); draw(`M${x + s * .5} ${y + s * .24}l${s * .05} ${-s * .16}l${s * .05} ${s * .12}l${s * .2} ${-s * .04}l${-s * .14} ${s * .13}l${s * .08} ${s * .14}l${-s * .24} ${-s * .08}l${-s * .24} ${s * .08}l${s * .08} ${-s * .14}l${-s * .14} ${-s * .13}l${s * .2} ${s * .04}Z`, P[3]) },
      (x, y) => { rect(x, y, s, s, P[1]); draw(`M${x + s * .06} ${y + s * .94}C${x + s * .02} ${y + s * .4} ${x + s * .4} ${y + s * .02} ${x + s * .94} ${y + s * .06}C${x + s * .98} ${y + s * .6} ${x + s * .6} ${y + s * .98} ${x + s * .06} ${y + s * .94}Z`, '#ffd84d') },
      (x, y) => { rect(x, y, s, s, P[2]); q(x, y, s, 0, P[1]) }, (x, y) => { rect(x, y, s, s, P[0]); q(x, y, s, 2, P[5]); draw(`M${x} ${y}h${s * .5}a${s * .5} ${s * .5} 0 0 1 ${-s * .5} ${s * .5}Z`, P[3]) }, (x, y) => { rect(x, y, s, s, P[3]); q(x, y, s, 3, P[4]) }];
    const M = [0, 1, 2, 3, 5, 4, 8, 0, 7, 3, 6, 1, 2, 5, 0, 4, 1, 8, 3, 6, 4, 0, 7, 2, 3, 5, 1, 0]; for (let i = 0; i < rows * n; i++) G[M[i % M.length]]((i % n) * s, top + Math.floor(i / n) * s);
    const y = rows * s, h = H - y; const T = txt(t('Marché des producteurs', 'Farmers’ market'), W * .05, y + h * .1, W * .9, Math.min(W * .15, h * .4), { ff: 'Bricolage', b: 800, fill: P[5], lineHeight: .9, max: h * .62 });
    txt(t('Tous les samedis, 8 h à 13 h', 'Every Saturday, 8 am to 1 pm'), W * .05, H - h * .1, W * .55, u * 3.500, { ff: 'Bricolage', b: 700, fill: P[5], at: 'b' }); txt(t('Place des Tilleuls', 'Lime Square'), W * .55, H - h * .1, W * .4, u * 3.500, { ff: 'Bricolage', b: 700, fill: P[1], ...r, at: 'b' }); return T
  }
};
