/**
 * Dessin de la vidéo : la même fonction `paint` sert à l'écran et au fichier final. `D` est le projet, `t` l'instant,
 * `pic(objet)` rend l'image à montrer (photo, balise vidéo ou image décodée). Aucun accès à l'interface.
 */
import { drawWith } from '../canvas-filter.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const toile = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c };

/* ---- temps ---- */
/** Durée d'un passage entre deux plans, en secondes. */
export const PASSAGE = .6;
export const len = c => (c.b - c.a) / (c.sp || 1);
export const total = D => D.clips.reduce((s, c) => s + len(c), 0);
export const startOf = (D, c) => { let s = 0; for (const x of D.clips) { if (x === c) return s; s += len(x) } return s };
/** Plan à l'instant `t` : le plan, son rang, le temps passé dedans et son début. */
export function at(D, t) { let x = 0; for (const [i, c] of D.clips.entries()) { const d = len(c); if (t < x + d || i === D.clips.length - 1) return { c, i, l: clamp(t - x, 0, d), x }; x += d } return null }
/** Clé du fichier d'un objet : les dessins dépendent aussi de leur couleur. */
export const cle = o => o.k === 'svg' ? `g:${o.n}|${o.col || ''}` : o.m;
export const FORMATS = { '9:16': [9, 16], '4:5': [4, 5], '1:1': [1, 1], '16:9': [16, 9] };
/** Taille en pixels pour un petit côté donné (720, 1080, 2160), toujours paire. */
export function taille(fmt, side) { const [a, b] = FORMATS[fmt], k = side / Math.min(a, b); return [a * k, b * k].map(v => Math.round(v / 2) * 2) }
/** Un centième de la largeur, réduit en paysage pour garder des textes de même allure. */
export const unit = (W, H) => W / 100 * (W > H ? .62 : 1);

/* ---- effets ---- */
export const FILTRES = { '': '', vif: 'saturate(1.45) contrast(1.08)', chaud: 'sepia(0.28) saturate(1.35) brightness(1.03)', froid: 'saturate(0.8) brightness(1.05)', nb: 'grayscale(1)', drame: 'grayscale(1) contrast(1.5) brightness(0.88)', retro: 'sepia(0.55) contrast(1.05) saturate(1.2)', clair: 'brightness(1.16) saturate(1.06)', doux: 'saturate(0.8) brightness(1.08) contrast(0.92)', nuit: 'brightness(0.6) saturate(0.75)' };
/** Voile de couleur posé sur certains filtres. */
const VOILE = { froid: '#4d8fd62e', nuit: '#1b3a8f3d', chaud: '#ff9a3c14' };
export const filtre = c => { const a = c.adj || {}, n = [FILTRES[c.fx] || '']; if (a.lum) n.push(`brightness(${(1 + a.lum / 100).toFixed(3)})`); if (a.con) n.push(`contrast(${(1 + a.con / 100).toFixed(3)})`); if (a.sat) n.push(`saturate(${(1 + a.sat / 100).toFixed(3)})`); return n.filter(Boolean).join(' ') };

/* ---- mouvements ---- */
const E = p => 1 - (1 - p) ** 3, B = p => { const c = 1.9; return 1 + (c + 1) * (p - 1) ** 3 + c * (p - 1) ** 2 };
/** o opacité, x et y décalage en % de la taille, s échelle, r degrés, b flou, c part cachée à droite en %. */
export const ENTREES = { '': () => ({}), fondu: p => ({ o: p }), monte: p => ({ o: E(p), y: 70 * (1 - E(p)) }), descend: p => ({ o: E(p), y: -70 * (1 - E(p)) }), glisse: p => ({ o: E(p), x: -90 * (1 - E(p)) }), rebond: p => ({ o: Math.min(1, p * 3), s: Math.max(0, B(p)) }), zoom: p => ({ o: p, s: 1.9 - .9 * E(p) }), flou: p => ({ o: p, b: 1 - p }), devoile: p => ({ c: 100 * (1 - E(p)) }), tourne: p => ({ o: E(p), r: -28 * (1 - E(p)), s: .5 + .5 * E(p) }) };
export const BOUCLES = { '': () => ({}), flotte: s => ({ y: 7 * Math.sin(s * 2.6) }), bat: s => ({ s: 1 + .055 * Math.sin(s * 5) }), balance: s => ({ r: 4.5 * Math.sin(s * 3) }), saute: s => ({ y: -16 * Math.abs(Math.sin(s * 3.6)) }), cligne: s => ({ o: .62 + .38 * Math.cos(s * 5) }) };
const mix = (...l) => l.reduce((a, m) => ({ o: a.o * (m.o ?? 1), x: a.x + (m.x || 0), y: a.y + (m.y || 0), s: a.s * (m.s ?? 1), r: a.r + (m.r || 0), b: Math.max(a.b, m.b || 0), c: Math.max(a.c, m.c || 0) }), { o: 1, x: 0, y: 0, s: 1, r: 0, b: 0, c: 0 });
export const mouvement = (o, t) => { const d = Math.min(.55, (o.e - o.a) / 2); return mix((ENTREES[o.in] || ENTREES[''])(clamp((t - o.a) / d, 0, 1)), (BOUCLES[o.loop] || BOUCLES[''])(t - o.a), (ENTREES[o.out] || ENTREES[''])(clamp((o.e - t) / d, 0, 1))) };

/** Passages : `x` contexte, `p` avancement, `A` et `N` les deux images. */
const poser = (x, im, W, H, o = 1, s = 1, dx = 0, dy = 0) => { x.save(); x.globalAlpha = clamp(o, 0, 1); x.translate(W / 2 + dx, H / 2 + dy); x.scale(s, s); x.drawImage(im, -W / 2, -H / 2, W, H); x.restore() };
const couvrir = (x, W, H, c, o) => { x.save(); x.globalAlpha = clamp(o, 0, 1); x.fillStyle = c; x.fillRect(0, 0, W, H); x.restore() };
const decoupe = (x, f, im, W, H) => { x.save(); x.beginPath(); f(); x.clip(); x.drawImage(im, 0, 0, W, H); x.restore() };
export const PASSAGES = {
  fondu: (x, p, A, N, W, H) => { poser(x, A, W, H); poser(x, N, W, H, p) },
  noir: (x, p, A, N, W, H) => { poser(x, p < .5 ? A : N, W, H); couvrir(x, W, H, '#000', 1 - Math.abs(1 - 2 * p)) },
  flash: (x, p, A, N, W, H) => { poser(x, p < .35 ? A : N, W, H); couvrir(x, W, H, '#fff', p < .35 ? p / .35 : 1 - (p - .35) / .65) },
  pousse: (x, p, A, N, W, H) => { poser(x, A, W, H, 1, 1, -W * E(p)); poser(x, N, W, H, 1, 1, W * (1 - E(p))) },
  haut: (x, p, A, N, W, H) => { poser(x, A, W, H, 1, 1, 0, -H * E(p)); poser(x, N, W, H, 1, 1, 0, H * (1 - E(p))) },
  zoom: (x, p, A, N, W, H) => { poser(x, A, W, H, 1, 1 + 1.4 * p); poser(x, N, W, H, p, .7 + .3 * E(p)) },
  balaie: (x, p, A, N, W, H) => { poser(x, A, W, H); decoupe(x, () => x.rect(0, 0, W * p, H), N, W, H) },
  cercle: (x, p, A, N, W, H) => { poser(x, A, W, H); decoupe(x, () => x.arc(W / 2, H / 2, Math.hypot(W, H) / 2 * p, 0, 7), N, W, H) },
  coupe: (x, p, A, N, W, H) => { poser(x, A, W, H); const k = H * .35, q = (W + k) * p; decoupe(x, () => { x.moveTo(0, 0); x.lineTo(q, 0); x.lineTo(q - k, H); x.lineTo(0, H) }, N, W, H) }
};

/* ---- images ---- */
export const dims = s => [s.videoWidth || s.displayWidth || s.naturalWidth || s.width || 0, s.videoHeight || s.displayHeight || s.naturalHeight || s.height || 0];
const dessine = (x, s, X, Y, w, h) => s.draw ? s.draw(x, X, Y, w, h) : x.drawImage(s, X, Y, w, h);
const caler = (x, s, W, H, plein) => { const [a, b] = dims(s); if (!a || !b) return; const k = (plein ? Math.max : Math.min)(W / a, H / b); dessine(x, s, (W - a * k) / 2, (H - b * k) / 2, a * k, b * k) };
/* toiles réutilisées d'une image à l'autre */
const pile = new Map();
function brouillon(n, W, H) { const k = `${n} ${W} ${H}`; let c = pile.get(k); if (!c) { c = toile(W, H); pile.set(k, c); if (pile.size > 14) { const [o, v] = pile.entries().next().value; v.width = v.height = 0; pile.delete(o) } } const x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.clearRect(0, 0, W, H); return x }
export function plan(x, c, l, src, W, H) {
  x.save(); x.fillStyle = '#131113'; x.fillRect(0, 0, W, H); if (!src || !dims(src)[0]) return x.restore();
  const z = (c.drift ? 1 + .13 * clamp(l / Math.max(1, len(c)), 0, 1) : 1) * (c.choc ? 1.7 - .7 * E(clamp(l / 1.1, 0, 1)) : 1), tourne = (c.rot || 0) % 180 !== 0, [w, h] = tourne ? [H, W] : [W, H];
  const net = y => { if (c.fit === 'flou') { const s = brouillon('mini', 48, Math.max(2, Math.round(48 * h / w))); caler(s, src, s.canvas.width, s.canvas.height, true); drawWith(y, `blur(${(w / 40).toFixed(1)}px) brightness(0.75)`, s.canvas, -w * .56, -h * .56, w * 1.12, h * 1.12) } const [a, b] = dims(src), k = (c.fit === 'cover' ? Math.max : Math.min)(w / a, h / b) * (c.z || 100) / 100, dx = Math.max(0, a * k - w) * ((c.px ?? 50) / 100 - .5), dy = Math.max(0, b * k - h) * ((c.py ?? 50) / 100 - .5); dessine(y, src, -a * k / 2 - dx, -b * k / 2 - dy, a * k, b * k) };
  const pose = y => { y.save(); y.translate(W / 2, H / 2); y.scale(z * (c.flip ? -1 : 1), z); y.rotate((c.rot || 0) * Math.PI / 180); net(y); y.restore() };
  const f = filtre(c), fl = c.adj?.flou ? W * .0004 * c.adj.flou : 0, css = [f, fl && `blur(${fl.toFixed(2)}px)`].filter(Boolean).join(' ');
  if (css) { const y = brouillon('plan', W, H); y.fillStyle = '#131113'; y.fillRect(0, 0, W, H); pose(y); drawWith(x, css, y.canvas, -fl * 2, -fl * 2, W + fl * 4, H + fl * 4) } else pose(x);
  if (VOILE[c.fx]) { x.fillStyle = VOILE[c.fx]; x.fillRect(0, 0, W, H) }
  x.restore();
}

/* ---- textes ---- */
/** f police, b gras, col couleur, bg fond, pad marges du fond, r arrondi, om ombres [dx, dy, flou, couleur], trait contour, vide lettres creuses, cap capitales, ls espacement, mot couleur du mot en train d'être dit. Tout est en parts de la taille du texte. */
export const STYLES = {
  simple: { f: 'Schibsted', b: 1, om: [[0, .04, .14, '#0009']] }, choc: { f: 'Anton', om: [[.05, .05, 0, '#131113']], cap: 1 }, bandeau: { f: 'Schibsted', b: 1, bg: '#131113', pad: [.5, .2], r: .2 }, fluo: { f: 'Poppins', b: 1, col: '#131113', bg: '#ffd23f', pad: [.36, .1] },
  serif: { f: 'DMSerif', om: [[0, .03, .16, '#0008']] }, neon: { f: 'Pacifico', om: [[0, 0, .7, '#ff4fa3'], [0, 0, .3, '#ff4fa3'], [0, 0, .1, '#fff']] }, creux: { f: 'Bebas', vide: .03, ls: .02 }, main: { f: 'Caveat', b: 1, om: [[0, .03, .12, '#0008']] },
  sauge: { f: 'Schibsted', b: 1, col: '#131113', bg: '#e7eacb', pad: [.6, .2], r: 9 }, retro: { f: 'Shrikhand', om: [[.09, .09, 0, '#131113'], [.045, .045, 0, '#d4552d']] }, generique: { f: 'Oswald', cap: 1, ls: .18, om: [[0, 0, .3, '#0008']] }, tech: { f: 'SpaceGrotesk', b: 1, col: '#7dffb0', bg: '#0c1a14', pad: [.5, .26] },
  st_bande: { f: 'Schibsted', b: 1, bg: '#131113d0', pad: [.4, .1], r: .2, ligne: 1 }, st_contour: { f: 'Schibsted', b: 1, trait: .2 }, st_jaune: { f: 'Schibsted', b: 1, col: '#ffd23f', trait: .2, cap: 1 }, st_sauge: { f: 'Schibsted', b: 1, col: '#131113', bg: '#e7eacb', pad: [.45, .1], r: 9, ligne: 1 }, st_mot: { f: 'Schibsted', b: 1, trait: .2, mot: '#ffd23f' }
};
/** Dit si une police a un vrai gras. Posé par l'éditeur. */
export const gras = { a: () => true };
export const policeDe = o => o.font || (STYLES[o.st] || STYLES.simple).f;
export const couleurDe = o => o.col || (STYLES[o.st] || STYLES.simple).col || '#fefefb';
/** Prépare un texte : toile, taille utile `w` × `h`, et marge `m` autour pour les ombres. */
export function lettres(o, z, max) {
  const L = STYLES[o.st] || STYLES.simple, c = toile(4, 4); let x = c.getContext('2d'); const police = `${(o.bold ?? L.b) && gras.a(policeDe(o)) ? 700 : 400} ${z.toFixed(2)}px Cu${policeDe(o)}, CuSchibsted, sans-serif`, ls = (L.ls || 0) * z, [px, py] = (L.pad || [.04, .04]).map(v => v * z), m = Math.ceil(z * .9);
  x.font = police; const mesure = s => ls ? [...s].reduce((n, l) => n + x.measureText(l).width + ls, -ls) : x.measureText(s).width, l = [];
  for (const para of String(o.s || ' ').split('\n')) { let r = ''; for (const mot of (L.cap ? para.toLocaleUpperCase() : para).split(' ')) { const n = r ? r + ' ' + mot : mot; if (r && mesure(n) > max - 2 * px) { l.push(r); r = mot } else r = n } l.push(r) }
  const larg = l.map(mesure), lh = z * (L.ligne ? 1.32 : L.trait ? 1.2 : 1.1), w = Math.ceil(Math.max(z * .3, ...larg) + 2 * px), h = Math.ceil(lh * l.length + 2 * py); c.width = w + 2 * m; c.height = h + 2 * m; x = c.getContext('2d');
  x.font = police; x.textBaseline = 'middle'; x.lineJoin = 'round'; const col = couleurDe(o), rond = r => Math.min((L.r || 0) * z, r / 2);
  const ecrire = (s, i, trait) => { const X = m + (w - larg[i]) / 2, Y = m + py + lh * (i + .5) + z * .03; if (!ls) return trait ? x.strokeText(s, X, Y) : x.fillText(s, X, Y); let k = X; for (const q of s) { trait ? x.strokeText(q, k, Y) : x.fillText(q, k, Y); k += x.measureText(q).width + ls } };
  if (L.bg) { x.fillStyle = L.bg; if (L.ligne) l.forEach((s, i) => { if (!s) return; const W = larg[i] + 2 * px, H = lh + (l.length > 1 ? 1 : 2 * py); x.beginPath(); x.roundRect(m + (w - W) / 2, m + py + lh * i - (l.length > 1 ? 0 : py), W, H, rond(H)); x.fill() }); else { x.beginPath(); x.roundRect(m, m, w, h, rond(h)); x.fill() } }
  for (const [dx, dy, b, k] of L.om || []) { x.save(); x.shadowColor = k; x.shadowBlur = b * z; const loin = c.width * 2; x.shadowOffsetX = dx * z + loin; x.shadowOffsetY = dy * z; x.translate(-loin, 0); x.fillStyle = '#000'; l.forEach((s, i) => ecrire(s, i)); x.restore() }
  if (L.trait) { x.strokeStyle = '#131113'; x.lineWidth = L.trait * z; l.forEach((s, i) => ecrire(s, i, true)) }
  if (L.vide) { x.strokeStyle = col; x.lineWidth = Math.max(1, L.vide * z); l.forEach((s, i) => ecrire(s, i, true)) } else { x.fillStyle = col; l.forEach((s, i) => ecrire(s, i)) }
  if (L.mot && o.mot >= 0) { let n = 0; x.fillStyle = L.mot; l.forEach((s, i) => { let p = ''; for (const q of s.split(' ')) { if (n++ === o.mot) x.fillText(q, m + (w - larg[i]) / 2 + x.measureText(p).width, m + py + lh * (i + .5) + z * .03); p += q + ' ' } }) }
  return { c, w, h, m };
}
const cache = new Map();
const garde = (o, z, max) => { const k = [o.s, o.st, o.font, o.col, o.bold, o.mot, z.toFixed(1), Math.round(max)].join('|'); let r = cache.get(k); if (!r) { r = lettres(o, z, max); cache.set(k, r); if (cache.size > 60) cache.delete(cache.keys().next().value) } return r };
/** À appeler quand une police vient d'arriver : les textes déjà préparés sont refaits. */
export const oublier = () => cache.clear();

/* ---- objets posés sur la vidéo ---- */
/** Rend l'image d'un objet et sa taille à l'écran. */
function objet(o, src, W, H) {
  const u = unit(W, H); if (o.k === 'text') { const r = garde(o, o.size * u, W * .94); return { ...r, src: r.c } }
  if (!src) return null; const [a, b] = dims(src); if (!a) return null; const w = o.size * u, rond = o.mask === 'rond', h = rond ? w : w * b / a; return { w, h, m: 0, src, rond, arrondi: o.mask === 'doux' ? w * .07 : 0 };
}
export const taillesDe = (o, src, W, H) => { const r = objet(o, src, W, H); return r && { w: r.w, h: r.h } };
function calque(x, o, src, W, H, mv) {
  const r = objet(o, src, W, H); if (!r || mv.o <= .002 || mv.s <= .002) return; const { w, h, m } = r; x.save(); x.globalAlpha = clamp(mv.o * (o.op ?? 100) / 100, 0, 1);
  x.translate(o.x / 100 * W + mv.x / 100 * w, o.y / 100 * H + mv.y / 100 * h); x.rotate((mv.r + (o.r || 0)) * Math.PI / 180); x.scale(mv.s * (o.flip ? -1 : 1), mv.s);
  if (mv.c) { x.beginPath(); x.rect(-w / 2 - m, -h / 2 - m, (w + 2 * m) * (1 - mv.c / 100), h + 2 * m); x.clip() }
  if (r.rond || r.arrondi) { x.beginPath(); r.rond ? x.arc(0, 0, w / 2, 0, 7) : x.roundRect(-w / 2, -h / 2, w, h, r.arrondi); x.clip() }
  if (r.rond) { const [a, b] = dims(src), k = Math.max(w / a, h / b); dessine(x, src, -a * k / 2, -b * k / 2, a * k, b * k) }
  else if (mv.b > .02 && !src?.draw) drawWith(x, `blur(${(mv.b * W * .02).toFixed(2)}px)`, r.src, -w / 2 - m, -h / 2 - m, w + 2 * m, h + 2 * m);
  else dessine(x, r.src, -w / 2 - m, -h / 2 - m, w + 2 * m, h + 2 * m);
  x.restore();
}
/** Toute l'image à l'instant `t`. `fixe` : objet choisi, montré sans animation ; `sans` : objet en cours d'écriture, pas dessiné. */
export function paint(x, W, H, t, D, pic, { fixe, sans } = {}) {
  const n = at(D, t); if (!n) { x.fillStyle = '#131113'; x.fillRect(0, 0, W, H) } else {
    const avant = D.clips[n.i - 1], d = Math.min(PASSAGE, len(n.c) / 2), p = avant && PASSAGES[n.c.tr] ? n.l / d : 1;
    if (p < 1) { const A = brouillon('A', W, H), N = brouillon('N', W, H); plan(A, avant, len(avant), pic(avant), W, H); plan(N, n.c, n.l, pic(n.c), W, H); x.fillStyle = '#131113'; x.fillRect(0, 0, W, H); PASSAGES[n.c.tr](x, p, A.canvas, N.canvas, W, H) } else plan(x, n.c, n.l, pic(n.c), W, H);
  }
  for (const o of D.layers) if (t >= o.a && t < o.e && o.id !== sans) calque(x, o, o.k === 'text' ? null : pic(o), W, H, o.id === fixe ? mix() : mouvement(o, t));
  const q = D.cues.find(c => t >= c.a && t < c.e); if (q?.s.trim()) { const k = D.cap || {}, r = garde({ s: q.s, st: k.st || 'st_contour', font: k.font, col: k.col, mot: STYLES[k.st]?.mot && q.mots ? q.mots.findLastIndex(m => t >= m.a) : undefined }, (k.size || 5.6) * unit(W, H), W * .88), y = k.pos === 'haut' ? H * .1 : k.pos === 'milieu' ? (H - r.h) / 2 : k.pos === 'tiers' ? H * .76 - r.h : H * .88 - r.h; x.drawImage(r.c, (W - r.w) / 2 - r.m, y - r.m) }
}
