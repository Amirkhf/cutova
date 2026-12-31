/** Pack Vidéo : à partir du montage de la personne, les autres formats, les débuts et les couvertures. Des projets ordinaires, dessinés par `video/dessin.js`. */
import { FORMATS, len, lettres, STYLES, total, unit } from '../video/dessin.js';
import { id, texte } from '../video/contenu.js';

export const TROIS = ['9:16', '1:1', '16:9'], DEBUTS = ['titre', 'moment', 'zoom'], EXTRAIT = 2.2;
const NOIR = 'x:noir', BAS = 'x:bas';
/** Voiles posés sous les titres : des images fabriquées ici, à la forme du format. */
export function voiles(media) {
  const faits = {};
  return k => { if (k[0] !== 'x') return media(k); return faits[k] ||= (() => { const [, n, a, b] = k.split(':'), c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 36 * a; c.height = 36 * b; const g = x.createLinearGradient(0, 0, 0, c.height); g.addColorStop(n === 'bas' ? .4 : 0, n === 'bas' ? '#13111300' : '#131113a8'); g.addColorStop(1, n === 'bas' ? '#131113e6' : '#131113a8'); x.fillStyle = g; x.fillRect(0, 0, c.width, c.height); return { im: c } })() };
}
const voile = (n, fmt, a, e, o) => { const [w, h] = FORMATS[fmt]; return { id: id(), k: 'img', m: `${n}:${fmt}`, name: '', size: 100 / (w > h ? .62 : 1), x: 50, y: 50, a, e, in: '', out: 'fondu', loop: '', ...o } };
/** Titre à la plus grande taille qui tient : sur `lignes` lignes au plus, sans mot qui dépasse. */
export function titre(s, st, fmt, a, e, o = {}, max = 17, lignes = 4) {
  const [w, h] = FORMATS[fmt], W = 1000, u = unit(W, W * h / w); let z = max;
  for (; z > 4; z -= .5) { const r = lettres({ s, st }, z * u, W * .94), lh = z * u * (STYLES[st].trait ? 1.2 : 1.1); if (r.w <= W * .95 && r.h <= lh * lignes + z * u * .5 && r.h < W * h / w * .5) break }
  return texte(s, st, a, e, { size: z, ...o });
}
/** Le même montage dans un autre format. Un plan qui perdrait ses bords est montré en entier, sur un fond flou. */
export function cadrer(D, fmt, media) {
  if (fmt === D.fmt) return D; const [a, b] = FORMATS[fmt];
  return { ...D, fmt, clips: D.clips.map(c => { const m = media(c.m); if (!m) return c; const w = m.im?.width || m.w, h = m.im?.height || m.h, r = (c.rot || 0) % 180 ? h / w : w / h; return c.fit === 'contain' || Math.abs(Math.log(r * b / a)) < .08 ? c : { ...c, fit: 'flou', z: 100, px: 50, py: 50 } }) };
}
/** La partie du montage entre `a` et `b`, comme un projet à part. */
export function couper(D, a, b) {
  const clips = []; let y = 0;
  for (const c of D.clips) { const d = len(c), i = Math.max(a, y), j = Math.min(b, y + d), sp = c.sp || 1; if (j - i > .05) clips.push({ ...c, a: c.a + (i - y) * sp, b: c.a + (j - y) * sp, tr: clips.length && i === y ? c.tr : '', drift: c.drift && i === y && j === y + d, choc: i === y ? c.choc : 0 }); y += d }
  const pris = l => l.filter(o => o.e > a + .05 && o.a < b - .05).map(o => { const n = { ...o, a: Math.max(o.a, a) - a, e: Math.min(o.e, b) - a }; if (o.a < a) { n.from = (o.from || 0) + a - o.a; if (o.loop && o.d) n.from %= o.d; if (o.in) n.in = '' } if (o.mots) n.mots = o.mots.map(m => ({ ...m, a: m.a - a, e: m.e - a })); return n });
  return { ...D, clips, layers: pris(D.layers), sounds: pris(D.sounds), cues: pris(D.cues) };
}
const plusTard = (l, d) => l.map(o => ({ ...o, a: o.a + d, e: o.e + d, ...(o.mots ? { mots: o.mots.map(m => ({ ...m, a: m.a + d, e: m.e + d })) } : {}) }));
/** Les textes de la personne attendent la fin du titre. */
const laisser = (l, e) => l.map(o => o.k === 'text' && o.a < e ? { ...o, a: e } : o).filter(o => o.e - o.a > .4);
/** Un des trois débuts. `s` : titre de la personne, `de` : début du meilleur moment. Les paroles et l'image restent ensemble. */
export function debut(D, k, s, de) {
  if (k === 'titre' && s) return { ...D, layers: [...laisser(D.layers, 2.3), voile(NOIR, D.fmt, 0, 2.3), titre(s, 'choc', D.fmt, 0, 2.3, { y: 45, in: 'zoom' })] };
  if (k === 'zoom') return { ...D, clips: D.clips.map((c, i) => i ? c : { ...c, choc: 1 }), layers: [...laisser(D.layers, s ? 2.8 : 0), ...s ? [titre(s, 'fluo', D.fmt, .5, 2.8, { y: 24, in: 'rebond' }, 10, 3)] : []] };
  if (k === 'moment' && de != null) {
    const E = couper(D, de, de + EXTRAIT), neufs = l => l.map(o => ({ ...o, id: id() })), son = D.sounds.filter(o => o.kind === 'mus');
    return { ...D, clips: [...neufs(E.clips), ...D.clips.map((c, i) => i ? c : { ...c, tr: 'flash' })], layers: [...plusTard(D.layers, EXTRAIT), ...neufs(E.layers.filter(o => o.k !== 'text')), ...s ? [titre(s, 'bandeau', D.fmt, .15, EXTRAIT, { y: 20, in: 'glisse' }, 9, 3)] : []],
      sounds: [...son.map(o => o.a < .1 ? { ...o, e: o.e + EXTRAIT } : plusTard([o], EXTRAIT)[0]), ...plusTard(D.sounds.filter(o => o.kind !== 'mus'), EXTRAIT), ...neufs(E.sounds.filter(o => o.kind !== 'mus'))], cues: [...neufs(E.cues), ...plusTard(D.cues, EXTRAIT)] };
  }
  return D;
}
/** Image de couverture `i` : l'image de l'instant `T`, sans les textes de la vidéo, avec le titre. */
export function couverture(D, i, s) {
  const st = ['choc', 'fluo', 'serif'][i], y = [80, 82, 50][i], fin = total(D) + 1, o = { in: '', out: '', loop: '' };
  return { ...D, cues: [], clips: D.clips.map(c => ({ ...c, tr: '' })), layers: [...D.layers.filter(q => q.k !== 'text').map(q => ({ ...q, in: '', out: '', loop: '' })), ...s ? [voile(i === 2 ? NOIR : BAS, D.fmt, 0, fin, o), (() => { const n = titre(s, st, D.fmt, 0, fin, { ...o, y }, [17, 12, 16][i], 3); if (!i) n.col = '#ffd23f'; return n })()] : []] };
}
/** Ce qui s'entend quand on parle : le son des vidéos et les voix enregistrées, sans musique ni bruitages. */
export const paroles = (D, media) => { const video = [...D.clips, ...D.layers].some(o => o.k === 'video' && o.vol && media(o.m)?.a), sounds = D.sounds.filter(s => s.kind === 'voix' || !video && s.m[0] === 'u'); return { ...D, sounds } };
/** Change dès que ce qui s'entend change : les sous-titres écrits avant ne vont plus. */
export const empreinte = D => JSON.stringify([D.clips.map(c => [c.m, c.k, c.a, c.b, c.sp, !c.vol]), D.layers.filter(o => o.k === 'video').map(o => [o.m, o.a, o.e, o.from, !o.vol]), D.sounds.filter(s => s.kind !== 'mus' || s.m[0] === 'u').map(s => [s.m, s.a, s.e, s.from])]);

/** Meilleur moment : là où l'on parle fort et où l'image bouge. `lv` : niveau du son par dixième, `pts` : [{ T, note, bouge }]. null si la vidéo est trop courte. */
export function meilleur(D, lv, pts, cues) {
  const d = total(D); if (d < 8) return null; const fort = Math.max(.001, ...lv), son = s => { const l = lv.subarray(s * 10 | 0, (s + EXTRAIT) * 10 | 0); return l.length ? l.reduce((a, b) => a + b, 0) / l.length / fort : 0 };
  const l = pts.filter(p => p.T >= Math.max(3, d * .2) && p.T + EXTRAIT < d - .3).map(p => [p.T, son(p.T) + .5 * p.bouge + .4 * p.note]).sort((a, b) => b[1] - a[1]); if (!l[0]) return null;
  const T = l[0][0], c = cues.filter(c => Math.abs(c.a - T) < 1.5 && c.a + EXTRAIT < d).sort((a, b) => Math.abs(a.a - T) - Math.abs(b.a - T))[0]; if (c) return Math.max(0, c.a - .1);
  let m = Math.round(T * 10); for (let i = m - 6; i <= m + 6; i++) if (lv[i] < lv[m]) m = i; return Math.min(m / 10, d - EXTRAIT);
}
/** Trois images nettes, claires et éloignées les unes des autres. */
export function trois(D, pts) {
  const l = [...pts].sort((a, b) => b.note - a.note), r = []; for (const loin of [total(D) / 5, total(D) / 10, 0]) for (const p of l) if (r.length < 3 && !r.includes(p) && r.every(q => Math.abs(q.T - p.T) >= loin)) r.push(p); return r.map(p => p.T);
}
