/** Briques des modèles de design : tout est proportionnel au format (W × H), `u` = 1 % du petit côté. */
import * as C from '../core.js';
const P = '/app/samples/';
export const pic = n => P + n + '.webp';
/** Graisse par défaut : la plus forte de la police. */
const HEAVY = { Schibsted: 900, Poppins: 700, Playfair: 700, Lora: 700, Anton: 400, Pacifico: 400 };
const heavy = f => HEAVY[f] ??= Math.max(...(C.FONTS_PLUS[f] || ['400']).filter(w => !w.endsWith('i')).map(Number));
export const pts = (n, R, r) => Array.from({ length: n * 2 }, (_, i) => { const a = i * Math.PI / n - Math.PI / 2, q = i % 2 ? r : R; return { x: Math.cos(a) * q, y: Math.sin(a) * q } });
/** Trait fin, de la même épaisseur partout, dessiné dans un carré de 24. */
export const LINE = { tel: 'M6 3h3l2 5-2.500 1.500a11 11 0 0 0 5 5L15 12l5 2v3a3 3 0 0 1-3 3A14 14 0 0 1 3 6a3 3 0 0 1 3-3Z', mail: 'M3 6h18v12H3ZM3 7l9 7 9-7', pin: 'M12 21c5-5.500 7-8.500 7-11.500a7 7 0 1 0-14 0C5 12.500 7 15.500 12 21ZM12 12a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5Z', web: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18', arrow: 'M4 12h16M13 5l7 7-7 7', ne: 'M6 18 18 6M8 6h10v10', check: 'M5 12.500l4.500 4.500L19 7.500', clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7v5l3.500 2', cal: 'M4 6h16v14H4ZM4 10h16M8 3v4M16 3v4', heart: 'M12 20C5 15 3 12 3 8.500A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 9 1.500C21 12 19 15 12 20Z' };

export function kit(W, H) {
  const f = fabric, o = [], u = Math.min(W, H) / 100, add = x => (o.push(x), x);
  const K = {
    W, H, u, o, jobs: [], fonts: new Set(),
    /** Format large, en hauteur (story) ou à peu près carré. */
    wide: W / H > 1.25, tall: H / W > 1.6, sq: H / W < 1.12,
    rect: (x, y, w, h, fill, e = {}) => { const { r, ...q } = e; return add(new f.Rect({ left: x, top: y, width: w, height: h, fill, strokeWidth: 0, ...(r ? { rx: Math.min(r, w / 2, h / 2), ry: Math.min(r, w / 2, h / 2) } : {}), ...q })) },
    circ: (x, y, r, fill, e = {}) => add(new f.Circle({ left: x - r, top: y - r, radius: r, fill, strokeWidth: 0, ...e })),
    /** Cercle en trait. */
    ring: (x, y, r, stroke, w, e = {}) => add(new f.Circle({ left: x - r - w / 2, top: y - r - w / 2, radius: r, fill: 'transparent', stroke, strokeWidth: w, ...e })),
    line: (x1, y1, x2, y2, stroke, w = u * .2, e = {}) => { const h = Math.abs(y2 - y1) < .01, v = Math.abs(x2 - x1) < .01; return h || v ? K.rect(Math.min(x1, x2) - (v ? w / 2 : 0), Math.min(y1, y2) - (h ? w / 2 : 0), h ? Math.abs(x2 - x1) : w, h ? w : Math.abs(y2 - y1), stroke, e) : add(new f.Path(`M${x1} ${y1}L${x2} ${y2}`, { stroke, strokeWidth: w, fill: 'transparent', strokeLineCap: 'round', ...e })) },
    /** Tracé en coordonnées du format. */
    draw: (d, fill, e = {}) => add(new f.Path(d, { fill: fill || 'transparent', strokeWidth: 0, ...e })),
    /** Tracé dessiné dans un petit carré, posé en x, y et agrandi à la taille s. */
    path: (d, x, y, s, fill, e = {}) => { const p = new f.Path(d, { left: x, top: y, fill, strokeWidth: 0, ...e }); p.scale(s / Math.max(p.width, p.height)); return add(p) },
    icon: (n, x, y, s, color, w = 1.7) => { const p = new f.Path(LINE[n], { fill: 'transparent', stroke: color, strokeWidth: w, strokeLineCap: 'round', strokeLineJoin: 'round' }); p.scale(s / 24); p.set({ left: x + (p.pathOffset.x - p.width / 2 - w / 2) * s / 24, top: y + (p.pathOffset.y - p.height / 2 - w / 2) * s / 24 }); return add(p) },
    poly: (p, x, y, fill, e = {}) => add(new f.Polygon(p, { left: x, top: y, fill, strokeWidth: 0, ...e })),
    star: (x, y, n, R, r, fill, e = {}) => { const s = new f.Polygon(pts(n, R, r), { fill, strokeWidth: 0, ...e }); s.setPositionByOrigin(new f.Point(x, y), 'center', 'center'); return add(s) },
    /**
     * Texte ajusté : la taille baisse jusqu'à tenir dans la largeur `w` et la hauteur `max`.
     * ff police, b graisse, i italique, sp espacement, fill1 : la taille monte aussi pour remplir la largeur (une ligne), one : jamais de retour à la ligne en plus, at : 'b' ou 'm' quand y est le bas ou le milieu, em : mots en italique (ou autre style `ems`).
     */
    txt(s, x, y, w, size, e = {}) {
      const { max, ff = 'Schibsted', b, i, sp, fill1, one, at, em, ems, ...q } = e, nl = one && s.split('\n').length; K.fonts.add(ff);
      const base = { left: x, top: y, width: w, fontFamily: 'Cu' + ff, fontWeight: b || heavy(ff), fontStyle: i ? 'italic' : 'normal', lineHeight: 1.02, fill: '#131113', ...(sp ? { charSpacing: sp } : {}), ...q };
      if (em) { const st = {}; s.split('\n').forEach((l, n) => { for (const m of [].concat(em)) { const a = l.indexOf(m); if (a >= 0) for (let k = 0; k < m.length; k++) (st[n] ||= {})[a + k] = { ...(ems || { fontStyle: 'italic' }) } } }); base.styles = st }
      const mk = z => new f.Textbox(s, { ...base, styles: base.styles ? JSON.parse(JSON.stringify(base.styles)) : {}, fontSize: z }), wd = T => Math.max(...T.textLines.map((_, n) => T.getLineWidth(n)));
      if (fill1) { const T = new f.Textbox(s, { ...base, width: 1e5, fontSize: 100 }); size = Math.min(size || 1e5, 100 * w / wd(T) * .995); base.width = w + 2 }
      let z = size, T = mk(z); for (let n = 0; n < 60 && (T.width > base.width + 1 || max && T.height > max || one && T.textLines.length > nl); n++) { z *= .96; T = mk(z) }
      if (at) T.set('top', y - T.height * (at === 'm' ? .5 : 1)); return add(T)
    },
    /** Image recadrée dans un cadre. fx, fy : point gardé (0 à 1). contain : entière, posée en bas du cadre (ou `fy`). clip : 'round', 'arch', rayon, ou fonction (w, h) => objet. fl : filtres. */
    img(src, x, y, w, h, e = {}) {
      const slot = o.length; o.push(null); const { clip, contain, fx = .5, fy = contain ? 1 : .3, fl, ...q } = e, url = src.startsWith('/') ? src : pic(src);
      K.jobs.push(() => f.FabricImage.fromURL(url).then(im => {
        const k = contain ? Math.min(w / im.width, h / im.height) : Math.max(w / im.width, h / im.height), cw = Math.min(im.width, w / k), ch = Math.min(im.height, h / k);
        const iw = im.width, ih = im.height; if (!contain) im.set({ cropX: (iw - cw) * fx, cropY: (ih - ch) * fy, width: cw, height: ch });
        im.set({ scaleX: k, scaleY: k, left: x + (contain ? (w - iw * k) * fx : 0), top: y + (contain ? (h - ih * k) * fy : 0), strokeWidth: 0 });
        if (q.angle) { const c = im.getCenterPoint(); im.set('angle', q.angle); im.setPositionByOrigin(c, 'center', 'center'); delete q.angle } im.set(q);
        const at = { originX: 'center', originY: 'center' }, A = im.width, B = im.height;
        if (clip === 'round') im.clipPath = new f.Circle({ radius: Math.min(A, B) / 2, ...at });
        else if (clip === 'arch') im.clipPath = new f.Path(`M0 ${B}V${A / 2}A${A / 2} ${A / 2} 0 0 1 ${A} ${A / 2}V${B}Z`, { left: -A / 2, top: -B / 2 });
        else if (typeof clip === 'string') { const p = new f.Path(clip, at); p.set({ scaleX: A / p.width, scaleY: B / p.height, left: 0, top: 0 }); im.clipPath = p }
        else if (clip > 0) im.clipPath = new f.Rect({ width: A, height: B, rx: clip / k, ry: clip / k, ...at });
        if (fl) { im.filters = fl(f.filters); im.applyFilters() } o[slot] = im
      }))
    },
    grad: (stops, x1 = 0, y1 = 0, x2 = 0, y2 = 1) => new f.Gradient({ type: 'linear', gradientUnits: 'percentage', coords: { x1, y1, x2, y2 }, colorStops: stops.map((c, n) => Array.isArray(c) ? { offset: c[0], color: c[1] } : { offset: n / (stops.length - 1), color: c }) }),
    glow: (stops, x = .5, y = .5, r = .5) => new f.Gradient({ type: 'radial', gradientUnits: 'percentage', coords: { x1: x, y1: y, r1: 0, x2: x, y2: y, r2: r }, colorStops: stops.map((c, n) => ({ offset: n / (stops.length - 1), color: c })) }),
    shade: (blur, y, color = '#00000055') => new f.Shadow({ color, blur: u * blur, offsetY: u * y }),
    /** Pastille : fond arrondi et texte centré ; renvoie sa largeur. right : x est le bord droit. */
    pill(s, x, y, h, bg, ink, e = {}) { const { ff = 'DMSans', b, pad = .5, right, r = h / 2, stroke, sp } = e; K.fonts.add(ff); const m = new f.FabricText(s, { fontFamily: 'Cu' + ff, fontWeight: b || heavy(ff), fontSize: h * (e.k || .44), charSpacing: sp || 0 }), w = m.width + h * pad * 2, X = right ? x - w : x; K.rect(X, y, w, h, bg, { r, ...(stroke ? { stroke, strokeWidth: u * .22 } : {}) }); K.txt(s, X - h, y + h / 2, w + h * 2, h * (e.k || .44), { ff, b, fill: ink, textAlign: 'center', at: 'm', sp }); return w }
  };
  return K
}
/** Construit un modèle. Deux passages si une police manque : la mesure du texte en dépend. */
export async function build(fn, W, H) {
  let K = kit(W, H); fn(K); const miss = [...K.fonts].filter(n => !C.hasFont(n));
  if (miss.length) { await C.needFonts(miss); K = kit(W, H); fn(K) }
  await Promise.all(K.jobs.map(j => j())); return K.o.filter(Boolean)
}
