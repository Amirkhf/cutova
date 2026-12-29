/** « Portrait pro » : la personne détourée devant huit fonds, cadrée comme chez le photographe. Tout se dessine sur l'appareil. Mesures en `u` : 1/900 du petit côté. */
import { drawWith } from '../canvas-filter.js';
import { canvas, toCanvas } from '../core.js';

const pics = {};
/** Photo de fond, gardée après la première lecture. */
const pic = n => pics[n] ||= fetch(`/app/samples/${n}.webp`).then(r => { if (!r.ok) throw Error('fond'); return r.blob() }).then(b => toCanvas(b, 900)).catch(e => { pics[n] = null; throw e });
const halo = (x, W, H, cx, cy, r, ...c) => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); c.forEach((v, i) => g.addColorStop(i / (c.length - 1), v)); x.fillStyle = g; x.fillRect(0, 0, W, H) };
const uni = (...c) => (x, W, H) => halo(x, W, H, W * .46, H * .4, Math.hypot(W, H) * .62, ...c);
/** Une photo très floue remplit le cadre : le lieu se devine, le visage reste seul net. `z` : agrandissement, `px`, `py` : partie montrée. */
const lieu = (nom, { flou = 20, z = 1.12, px = .5, py = .5, voile } = {}) => async (x, W, H, u) => {
  const p = await pic(nom), k = Math.max(W / p.width, H / p.height) * z, w = p.width * k, h = p.height * k; drawWith(x, `blur(${flou * u}px)`, p, (W - w) * px, (H - h) * py, w, h); if (voile) { x.fillStyle = voile; x.fillRect(0, 0, W, H) }
};
/** Fond, puis lumière posée sur la personne : `ton` la réchauffe ou la refroidit, `nb` la passe en noir et blanc. */
const LOOK = {
  studio: { bg: uni('#e9eaec', '#c3c6ca', '#8f9499') },
  bureau: { bg: lieu('loft', { flou: 17, px: .72, voile: '#fff3e61f' }), ton: '#ffe9cf' },
  bleu: { bg: uni('#4d7599', '#2b4c6d', '#152a41'), ton: '#d7e6f7' },
  creme: { bg: uni('#f8f0e4', '#eadbc7', '#d2bca0'), ton: '#ffeedb' },
  jardin: { bg: lieu('feuilles', { flou: 24, z: 1.3, voile: '#f6ffdf1f' }), ton: '#f3f7dc' },
  noir: { bg: uni('#5a5a5c', '#2a2a2c', '#0e0e0f'), nb: 1 },
  corail: { bg: uni('#ff9a7c', '#f2714f', '#d9502f'), ton: '#ffe0d2' },
  soir: { bg: lieu('bg-bokeh', { flou: 9, z: 1.25, px: .3, py: .3 }), ton: '#ffe3bd' },
};
export const PORTRAITS = Object.keys(LOOK);

/** Cadre : la tête en haut, le buste coupé en bas. Une photo en pied est resserrée sur le haut du corps. */
export function cadre({ x, y, w, h, touch: { l, r, t } }, W, H) {
  const vu = Math.min(h, w * 1.25), haut = t ? 0 : .09 * H; let k = (H - haut) / vu; k = Math.min(k, W * (l || r ? 1.06 : .98) / w); if (l && r) k = Math.max(k, W / w);
  // trop petite pour toucher le bas : agrandie, quitte à couper un peu les côtés
  k = Math.max(k, Math.min((H - haut) / h, W * 1.28 / w)); const ow = w * k, X = l && !r ? Math.min(0, (W - ow) / 2) : r && !l ? Math.max(W - ow, (W - ow) / 2) : (W - ow) / 2;
  return { k, X: X - x * k, Y: Math.max(haut, H - h * k) - y * k };
}
/** La personne mesurée `m` avec le fond `id`, en W × H. */
export async function portrait(m, id, W, H) {
  const c = canvas(W, H), x = c.getContext('2d'), u = Math.min(W, H) / 900, d = LOOK[id], p = cadre(m, W, H); await d.bg(x, W, H, u);
  const g = canvas(W, H), y = g.getContext('2d'); y.imageSmoothingQuality = 'high'; const pose = (q, f) => f ? drawWith(q, f, m.cut, p.X, p.Y, m.cut.width * p.k, m.cut.height * p.k) : q.drawImage(m.cut, p.X, p.Y, m.cut.width * p.k, m.cut.height * p.k);
  // ombre douce sur le fond
  const s = canvas(W / 4, H / 4), z = s.getContext('2d'); z.scale(.25, .25); pose(z); z.setTransform(1, 0, 0, 1, 0, 0); z.globalCompositeOperation = 'source-in'; z.fillStyle = '#0a0c10'; z.fillRect(0, 0, s.width, s.height); x.save(); x.globalAlpha = .3; drawWith(x, `blur(${38 * u}px)`, s, 16 * u, 18 * u, W, H); x.restore();
  pose(y, d.nb && 'grayscale(1) contrast(1.12) brightness(1.02)');
  y.globalCompositeOperation = 'source-atop';
  if (d.ton) { y.save(); y.globalCompositeOperation = 'multiply'; const v = canvas(W, H), a = v.getContext('2d'); a.drawImage(g, 0, 0); a.globalCompositeOperation = 'source-in'; a.fillStyle = d.ton; a.fillRect(0, 0, W, H); y.globalAlpha = .45; y.drawImage(v, 0, 0); y.restore(); v.width = 0 }
  // la lumière du fond déborde un peu sur les contours : la personne est dans le lieu, pas collée dessus
  const b = canvas(W / 4, H / 4), e = b.getContext('2d'); e.drawImage(c, 0, 0, b.width, b.height); e.globalCompositeOperation = 'destination-out'; const f = canvas(b.width, b.height); drawWith(f.getContext('2d'), `blur(${5 * u}px)`, s, 0, 0, b.width, b.height); e.drawImage(f, 0, 0); e.drawImage(f, 0, 0);
  y.save(); y.globalCompositeOperation = 'source-atop'; y.globalAlpha = .5; y.drawImage(b, 0, 0, W, H); y.restore();
  x.drawImage(g, 0, 0); g.width = s.width = b.width = f.width = 0; return c;
}
/** Le même portrait en rond, pour les profils. */
export const rond = c => { const n = Math.min(c.width, c.height), o = canvas(n, n), x = o.getContext('2d'); x.beginPath(); x.arc(n / 2, n / 2, n / 2, 0, 7); x.clip(); x.drawImage(c, (c.width - n) / 2, 0, n, n, 0, 0, n, n); return o };
