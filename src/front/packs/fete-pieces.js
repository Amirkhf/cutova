/**
 * Pack Fête : le reste de la fête, dessiné à partir de l'invitation telle qu'elle est, modèle intact ou tout changé.
 * `lire` sépare l'invitation en rôles (fond, photo, motifs, papier sous les textes, grands textes, détails) ; chaque pièce reprend
 * ces mêmes éléments, couleurs et polices. Une pièce est une page fabric ordinaire : l'éditeur de design sait l'ouvrir.
 */
import { alphaBox, canvas, clamp, needFonts, t } from '../core.js';
import { fromFabric, toFabric } from '../gradient.js';
import { build } from '../templates/kit.js';
import { SPARK } from '../templates/shapes.js';
import { corriger, estNom, reperer, separer } from './fete-textes.js';
const mm = v => Math.round(v / 25.4 * 150), KEEP = ['name', 'selectable', 'evented', 'pill'];
const box = o => { const r = o.getBoundingRect(); return { x: r.left, y: r.top, w: r.width, h: r.height } }, union = l => { const x = Math.min(...l.map(r => r.x)), y = Math.min(...l.map(r => r.y)); return { x, y, w: Math.max(...l.map(r => r.x + r.w)) - x, h: Math.max(...l.map(r => r.y + r.h)) - y } };
const hex = v => { try { const c = new fabric.Color(v?.colorStops ? v.colorStops[0].color : v); return '#' + c.toHex().toLowerCase() } catch { return '#131113' } };
const lum = c => [1, 3, 5].reduce((s, i, n) => { const v = parseInt(c.slice(i, i + 2), 16) / 255; return s + [.2126, .7152, .0722][n] * (v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4) }, 0);
export const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05) };
const rgba = (c, a) => c + Math.round(a * 255).toString(16).padStart(2, '0');

/** Lit la page `j` (JSON de fabric) de taille W × H. */
export async function lire(j, W, H) {
  await needFonts(JSON.stringify(j)); const cv = new fabric.StaticCanvas(document.createElement('canvas'), { width: W, height: H, enableRetinaScaling: false, renderOnAddRemove: false }); await cv.loadFromJSON(j);
  for (let i = 0; i < cv.getObjects().length;) { const o = cv.item(i); if (o instanceof fabric.Group && !o.clipPath) { const l = o.visible === false ? [] : o.removeAll(); cv.remove(o); cv.insertAt(i, ...l) } else i++ }
  const u = Math.min(W, H) / 100, L = cv.getObjects().filter(o => o.visible !== false && o.opacity > .02).map(o => ({ o, r: box(o), j: o.toObject(KEEP) })), wide = m => m.r.w >= W * .93, tall = m => m.r.h >= H * .93;
  for (const m of L) {
    const { o, r } = m, s = o.text?.trim(), plein = o.fill && o.fill !== 'transparent';
    m.k = o instanceof fabric.FabricText && /^Cu/.test(o.fontFamily) && s ? s.length < 3 && o.fontSize * o.scaleY > u * 16 ? 'glyphe' : 'texte' : o instanceof fabric.FabricText && !s ? 'vide' : o instanceof fabric.FabricImage ? wide(m) && r.h >= H * .25 ? 'photo' : 'motif' : !plein && r.w > W * .8 && r.h > H * .8 ? 'cadre' : wide(m) && tall(m) ? 'fond' : r.h < H * .012 && r.w > W * .3 ? 'filet' : 'motif';
    if (m.k === 'texte') m.z = o.fontSize * o.scaleY;
  }
  const chiffre = L.find(m => m.k === 'glyphe' && /\d/.test(m.o.text)); if (chiffre) for (const m of L) if (m.k === 'texte' && /^(?:ans?|years?|mois|months?|already|déjà)(?![\p{L}])/iu.test(m.o.text.trim())) m.k = 'suite';
  const T = L.filter(m => m.k === 'texte').sort((a, b) => a.r.y - b.r.y || a.r.x - b.r.x), top = Math.max(0, ...T.map(m => m.z)), heros = T.filter(m => m.z >= top * .85).slice(0, 3), infos = T.filter(m => !heros.includes(m)), hr = heros.length ? union(heros.map(m => m.r)) : null;
  // les détails, par paquets : un grand texte ou un grand vide les sépare
  const paquets = []; for (const m of infos) { const p = paquets.at(-1); p && m.r.y - (p.r.y + p.r.h) < H * .12 && !heros.some(x => x.r.y > p.r.y && x.r.y < m.r.y) ? (p.l.push(m), p.r = union([p.r, m.r])) : paquets.push({ l: [m], r: m.r }) }
  const zone = [...paquets].sort((a, b) => b.r.h - a.r.h)[0] || (hr && { l: heros, r: hr }), haut = paquets.find(p => p !== zone && hr && p.r.y + p.r.h <= hr.y + H * .02), zr = zone?.r || { x: W * .1, y: H * .6, w: W * .8, h: H * .3 };
  // couleur sous les détails, lue sur l'image sans aucun texte
  const q = Math.min(1, 240 / W); L.forEach(m => { if (/texte|suite|glyphe/.test(m.k)) m.o.visible = false }); cv.setDimensions({ width: Math.round(W * q), height: Math.round(H * q) }); cv.setZoom(q); cv.renderAll();
  const zx = clamp(zr.x, 0, W - 9), zy = clamp(zr.y, 0, H - 9), d = (cv.lowerCanvasEl || cv.getElement()).getContext('2d').getImageData(zx * q, zy * q, Math.max(1, Math.min(zr.w, W - zx) * q), Math.max(1, Math.min(zr.h, H - zy) * q)).data, mid = c => { const v = []; for (let i = c; i < d.length; i += 4) v.push(d[i]); return v.sort((a, b) => a - b)[v.length >> 1] };
  const P = '#' + [0, 1, 2].map(c => mid(c).toString(16).padStart(2, '0')).join('');
  const cx = zr.x + zr.w / 2, cy = zr.y + zr.h / 2, papier = [...L].reverse().find(({ k, o, r }) => k === 'motif' && !(o instanceof fabric.FabricImage) && o.opacity > .9 && o.fill && o.fill !== 'transparent' && r.x <= cx && r.x + r.w >= cx && r.y <= cy && r.y + r.h >= cy && r.w > W * .6 && r.h > Math.min(zr.h * .8, H * .15) && contraste(hex(o.fill), P) < 1.25);
  const photo = L.filter(m => m.k === 'photo').sort((a, b) => b.r.w * b.r.h - a.r.w * a.r.h)[0], pleine = !!photo && tall(photo); for (const m of L) if (m.k === 'photo' && m !== photo) m.k = 'motif'; 
  // tout est posé sur une carte plus petite que la page : les autres pièces partent de cette carte
  let vue = null; if (papier && papier.r.h > H * .55 && papier.r.w < W * .93) { const { x, y, w, h } = papier.r, dans = L.filter(m => m !== photo && L.indexOf(m) >= L.indexOf(papier)); vue = await lire({ version: fabric.version, background: P, objects: dans.filter(m => m !== papier).map(m => { m.o.set({ visible: true, left: m.o.left - x, top: m.o.top - y }); const j = m.o.toObject(KEEP); m.o.set({ left: m.o.left + x, top: m.o.top + y }); return j }) }, w, h) }
  if (papier) papier.k = 'papier';
  // la partie dessinée : au-dessus ou au-dessous des détails
  let a0 = 0, a1 = H; if (zone) { const y0 = Math.min(zr.y, papier?.r.y ?? H), y1 = zr.y + zr.h; if (y0 >= H - y1) a1 = y0; else a0 = y1 }
  const M = L.filter(m => (m.k === 'glyphe' || m.k === 'motif' && !wide(m)) && m.r.y < a1 - H * .01 && m.r.y + m.r.h > a0 + H * .01 && (!photo || L.indexOf(m) > L.indexOf(photo))), grappes = [];
  for (const m of M) {
    if (m.k === 'glyphe') { m.o.visible = true; const g = Math.min(1, 300 / Math.max(m.r.w, m.r.h)), b = alphaBox(m.o.toCanvasElement({ multiplier: g })); grappes.push({ l: [m], r: { x: m.r.x + b.x / g, y: m.r.y + b.y / g, w: b.w / g, h: b.h / g }, seul: 1 }); continue }
    const e = W * .035, near = grappes.filter(g => !g.seul && g.r.x < m.r.x + m.r.w + e && g.r.x + g.r.w > m.r.x - e && g.r.y < m.r.y + m.r.h + e && g.r.y + g.r.h > m.r.y - e), n = { l: [...near.flatMap(g => g.l), m], r: union([...near.map(g => g.r), m.r]) };
    for (const g of near) grappes.splice(grappes.indexOf(g), 1); grappes.push(n);
  }
  const gros = grappes.filter(g => g.r.w * g.r.h > W * H * .01), f = gros.length ? union(gros.map(g => g.r)) : null; if (f) { const x1 = Math.min(W, f.x + f.w), y1 = Math.min(a1, f.y + f.h); f.x = Math.max(0, f.x); f.y = Math.max(a0, f.y); f.w = x1 - f.x; f.h = y1 - f.y; f.pose = y1 >= a1 - 1 && gros.some(g => g.r.y + g.r.h > a1 + 1) }
  // couleurs lisibles sur le papier
  const lit = (c, min) => contraste(c, P) >= min ? c : null, noir = contraste('#131113', P) > contraste('#ffffff', P) ? '#131113' : '#ffffff', style = m => m && { ff: m.o.fontFamily.slice(2), b: +m.o.fontWeight || (m.o.fontWeight === 'bold' ? 700 : 400), ...(m.o.fontStyle === 'italic' && { i: 1 }), sp: m.o.charSpacing || 0 }, corps = [...infos].sort((a, b) => b.r.w * b.r.h - a.r.w * a.r.h)[0];
  const ink = corps && lit(hex(corps.o.fill), 4.5) || noir, titre = heros[0] && lit(hex(heros[0].o.fill), 3) || ink, accent = infos.map(m => lit(hex(m.o.fill), 3)).find(c => c && c !== ink && c !== titre) || titre;
  const textes = reperer(heros.map(m => m.o.text), infos.map(m => m.o.text), L.some(m => m.k === 'glyphe' && m.o.text.trim() === '&') ? ' & ' : t(' et ', ' & ')), bg = cv.backgroundColor;
  const S = { W, H, u, vue, L, heros, infos, zone, haut, papier, photo, pleine, grappes, gros, f, P, ink, titre, accent, noir, fh: style(heros[0]) || { ff: 'Fraunces', b: 700 }, fi: style(corps) || { ff: 'DMSans', b: 400 }, textes, fond: bg && typeof bg !== 'string' ? { g: fromFabric(bg, W, H), c: hex(bg) } : { c: bg || '#ffffff' } };
  cv.dispose(); return S;
}

/* ---------- briques ---------- */
const mur = (S, w, h) => S.pleine ? S.P : S.fond.g ? toFabric(S.fond.g, w, h) : S.fond.c;
/** Reprend un élément de l'invitation, à sa place dans la pile, changé par `f`. */
const reprendre = (K, m, f) => { const i = K.o.length; K.o.push(null); K.jobs.push(async () => { const [o] = await fabric.util.enlivenObjects([m.j]); if (f(o) !== false) { o.setCoords(); K.o[i] = o } }) };
const poser = (o, x, y, sx, sy = sx) => { o.set({ scaleX: o.scaleX * sx, scaleY: o.scaleY * sy }); o.setPositionByOrigin(new fabric.Point(x, y), 'center', 'center') };
const milieu = r => [r.x + r.w / 2, r.y + r.h / 2];
/** Où regarder dans une photo quand il faut la recadrer : la bande la plus détaillée, avec la peau d’abord, plutôt vers le milieu. */
function regard(im, b, ratio) {
  const w = 48, h = Math.max(4, Math.round(w * b.h / b.w)), c = canvas(w, h), x = c.getContext('2d'); x.drawImage(im, b.x, b.y, b.w, b.h, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data, g = (i, j) => d[(j * w + i) * 4] + d[(j * w + i) * 4 + 1] + d[(j * w + i) * 4 + 2], V = ratio > b.w / b.h, n = V ? h : w, R = Array(n).fill(0);
  for (let j = 1; j < h; j++) for (let i = 1; i < w; i++) R[V ? j : i] += Math.min(160, Math.abs(g(i, j) - g(i - 1, j)) + Math.abs(g(i, j) - g(i, j - 1)));
  let peau = 0; for (let i = 0; i < w * h; i++) { const [r, v, b] = d.slice(i * 4, i * 4 + 3); if (r > 95 && r - v > 14 && v > b && v - b < (r - v) * .72) { peau++; R[V ? i / w | 0 : i % w] += 420 * Math.max(0, 1 - 1.5 * i / (w * h)) } } // teint : un visage compte plus qu'un décor
  const s = Math.min(n, Math.round(V ? w / ratio : h * ratio)); let best = 0, at = 0; for (let i = 0; i + s <= n; i++) { let e = 0; for (let k = i; k < i + s; k++) e += R[k]; const m = (i + s / 2) / n; e *= 1 - 1.2 * Math.abs(m - (V ? peau > w * h * .06 ? .38 : .45 : .5)); if (e > best) { best = e; at = m } } return V ? [.5, at || .5] : [at || .5, .5];
}
/** Recadre une photo dans une place, sans la déformer. `vise` : chercher le sujet, sinon garder le centre choisi. `fondu` : le bas de la photo s'efface, le sujet monte un peu. */
function recadrer(o, x, y, w, h, vise) {
  const { width: iw, height: ih } = o.getOriginalSize(), b = { x: o.cropX || 0, y: o.cropY || 0, w: Math.min(o.width, iw), h: Math.min(o.height, ih) }, q = w / h, [fx, fy] = vise ? regard(o._originalElement || o.getElement(), b, q) : [.5, .5];
  let a = vise ? Math.min(b.w, b.h * q) : Math.max(b.w, b.h * q), z = Math.min(1, iw / a, ih * q / a); a *= z; const e = a / q; o.set({ clipPath: null, angle: 0, cropX: clamp(b.x + b.w * fx - a / 2, 0, iw - a), cropY: clamp(b.y + b.h * fy - e * (vise === 'fondu' ? .36 : .5), 0, ih - e), width: a, height: e, scaleX: w / a, scaleY: w / a, originX: 'left', originY: 'top', left: x, top: y });
}
/** Fonds unis ou dégradés, étirés à la page. */
const fonds = (K, S) => { if (!S.pleine) for (const m of S.L) if (m.k === 'fond') reprendre(K, m, o => poser(o, K.W / 2, K.H / 2, K.W / m.r.w * 1.002, K.H / m.r.h * 1.002)) };
const cadres = (K, S, x = 0, y = 0, w = K.W, h = K.H, k = Math.min(w / S.W, h / S.H)) => { for (const m of S.L) if (m.k === 'cadre') reprendre(K, m, o => { const e = m.r.x * k, g = m.r.y * k, a = w - 2 * e, b = h - 2 * g; if (!(o instanceof fabric.Rect)) return poser(o, x + w / 2, y + h / 2, a / m.r.w, b / m.r.h); const s = k * o.scaleX; o.set({ originX: 'left', originY: 'top', left: x + e, top: y + g, scaleX: s, scaleY: s, width: a / s - o.strokeWidth, height: b / s - o.strokeWidth }) }) };
/** Motifs ou photo de l'invitation, arrangés dans une place. `sol` : ce qui touchait le papier s'y pose encore. */
function motifs(K, S, x, y, w, h, { sol = true, noms = '' } = {}) {
  const { f, W } = S; if (S.photo) reprendre(K, S.photo, o => recadrer(o, x, y, w, h, S.pleine && sol ? 'fondu' : true)); if (S.photo && !S.gros.length) return;
  if (!f) { const s = separer(noms).slice(0, 2).map(m => m[0].toUpperCase()), R = Math.min(w, h) * .33, c = S.titre; K.ring(x + w / 2, y + h / 2, R, c, R * .035); K.ring(x + w / 2, y + h / 2, R * .9, c, R * .012); if (s.length) K.txt(s.join(' & '), x + w / 2 - R * .72, y + h / 2, R * 1.44, R * .95, { ...S.fh, fill: c, textAlign: 'center', at: 'm', one: 1 }); else K.path(SPARK, x + w / 2 - R * .4, y + h / 2 - R * .4, R * .8, c); return }
  const un = S.gros.length === 1, bas = f.pose && sol, haut = f.y <= 1, s = Math.min(w * (un ? .9 : .94) / f.w, h * (bas || haut ? .88 : .8) / f.h), etale = clamp(w * .94 / (f.w * s), 1, 2.6), y0 = bas ? y + h - f.h * s : haut ? y : y + (h - f.h * s) / 2, mx = f.x + f.w / 2;
  for (const g of S.grappes) { const [gx, gy] = milieu(g.r), petit = !S.gros.includes(g), X = petit ? x + w / 2 + (gx - W / 2) * w / W : x + w / 2 + (gx - mx) * s * etale, Y = y0 + (gy - f.y) * (petit && !bas ? Math.min(s, h / (f.y + f.h)) : s); if (petit && Y > y + h) continue; for (const m of g.l) reprendre(K, m, o => { const [a, b] = milieu(m.r); poser(o, X + (a - gx) * s, Y + (b - gy) * s, s) }) }
}
/** Le papier sous les textes, à partir de `y`. Rend la place utile pour écrire. */
function feuille(K, S, y) {
  const { W, H, o } = K, m = S.papier, k = W / S.W; if (m && m.r.w >= S.W * .93) { reprendre(K, m, p => poser(p, W / 2, y + m.r.h * k / 2, W / m.r.w, k)); const b = y + Math.min(m.r.h * k, m.r.h * k * .98); if (b < H) K.rect(0, b - 2, W, H - b + 2, S.P); return { x: W * .1, w: W * .8, y: y + W * .075, b: H * .95 } }
  if (m) { K.rect(W * .06, y, W * .88, H - y - W * .06, S.P, { r: (m.j.rx || 0) * k }); return { x: W * .13, w: W * .74, y: y + W * .05, b: H - W * .11 } }
  if (S.photo && !S.pleine) K.rect(0, y, W, H - y, S.P); if (S.pleine) K.rect(0, y - H * .14, W, H * .14 + 2, K.grad([[0, rgba(S.P, 0)], [1, S.P]]));
  const c = S.L.some(n => n.k === 'cadre'); return { x: W * (c ? .14 : .1), w: W * (c ? .72 : .8), y, b: H * (c ? .92 : .95) };
}
/**
 * Lignes l'une sous l'autre dans une place ; tout rétrécit ensemble si c'est trop long. Une ligne : { s, st, z taille, g espace avant } en
 * centièmes de la largeur, { trait } ou { vide } (ligne à remplir à la main). v : 0 en haut, .5 au milieu.
 */
function bloc(K, x, y, w, h, L, { al = 'center', v = .5, u = w / 100 } = {}) {
  const at = K.o.length; let k = 1, H = 0;
  for (let n = 0; n < 40; n++) {
    K.o.length = at; let Y = y; for (const [i, l] of L.entries()) { if (i) Y += (l.g || 0) * u * k; if (l.s) { const T = K.txt(l.s, x, Y, w, l.z * u * k, { lineHeight: 1.12, ...l.st, textAlign: al, one: l.one }); Y += T.height } else if (l.trait) { const a = l.trait * u; K.rect(al === 'left' ? x : al === 'right' ? x + w - a : x + (w - a) / 2, Y, a, Math.max(1, u * .35), l.c); Y += u * .35 } else if (l.vide) { K.rect(x + w * .08, Y, w * .84, Math.max(1, u * .22), l.c, { opacity: .55 }); Y += u * .22 } }
    H = Y - y; if (H <= h) break; k *= .95;
  }
  const d = Math.max(0, h - H) * v; for (const o of K.o.slice(at)) o.set('top', o.top + d);
}
/**
 * Toute l'invitation sur une page d'une autre taille : rien n'est déformé, les fonds et ce qui touche un bord s'étendent.
 * `f(m)` : false pour laisser un élément, un texte pour en changer les mots. Rend la fonction qui place un rectangle.
 */
function toute(K, S, f = () => true) {
  const { W: w, H: h } = K, { W, H } = S, k = Math.min(w / W, h / H), ox = (w - W * k) / 2, rest = h - H * k, dy = rest * .5, loin = rest > 2;
  for (const m of S.L) {
    const v = f(m), r = m.r, large = r.w >= W * .93; if (v === false || m.k === 'vide') continue; const haut = loin && r.y <= 1, bas = loin && r.y + r.h >= H - 1;
    if (m.k === 'cadre') { cadres(K, { ...S, L: [m] }); continue }
    if (m.k === 'fond') { reprendre(K, m, o => poser(o, w / 2, h / 2, w / r.w * 1.002, h / r.h * 1.002)); continue }
    if (m === S.photo) { const y = haut ? 0 : dy + r.y * k; reprendre(K, m, o => { if (!m.o.angle) recadrer(o, 0, S.pleine ? 0 : y, w, S.pleine ? h : r.h * k + (haut ? dy : 0) + (bas ? rest - dy : 0)); else poser(o, w / 2, dy + milieu(r)[1] * k, w / r.w * Math.max(1, h / r.h / (w / r.w))) }); continue }
    reprendre(K, m, o => {
      const [a, b] = milieu(r), sx = large && !o.text ? w / r.w : k; if (typeof v === 'string' && v !== o.text) { const z0 = o.height, a0 = o.width; o.set({ text: v, styles: [] }); o.initDimensions(); for (let n = 0; n < 60 && (o.height > z0 * 1.08 || o.width > a0 + 1); n++) { o.set({ fontSize: o.fontSize * .96, width: a0 }); o.initDimensions() } }
      if (m.k === 'texte') { const l = W * .88; if (r.x < 0 || r.x + r.w > W) { for (let n = 0; n < 60 && o.width * o.scaleX > l; n++) { o.set({ fontSize: o.fontSize * .96, width: 1 }); o.initDimensions() } o.set('width', l / o.scaleX); o.initDimensions(); poser(o, w / 2, dy + b * k, k); return }
        if (S.pleine && contraste(hex(o.fill), S.P) < 2.4) o.set('fill', S.titre) }
      poser(o, large ? w / 2 : ox + a * k, dy + b * k, sx, k); if (o instanceof fabric.Rect && !o.angle && (haut || bas)) { const e = haut ? dy : 0, g = bas ? rest - dy : 0; o.setPositionByOrigin(new fabric.Point(large ? w / 2 : ox + a * k, dy + b * k + (g - e) / 2), 'center', 'center'); const c = o.getCenterPoint(); o.set('height', o.height + (e + g) / o.scaleY); o.setPositionByOrigin(c, 'center', 'center') }
    });
    if (bas && large && m.o.fill && !(m.o instanceof fabric.Rect) && !/text/i.test(m.o.type)) K.rect(0, dy + (r.y + r.h) * k - w * .01, w, rest - dy + w * .02, hex(m.o.fill));
  }
  return r => ({ x: ox + r.x * k, y: dy + r.y * k, w: r.w * k, h: r.h * k, k });
}
const page = async (w, h, bg, f) => { const s = new fabric.StaticCanvas(document.createElement('canvas'), { width: w, height: h, backgroundColor: bg, renderOnAddRemove: false, enableRetinaScaling: false }); s.add(...await build(f, w, h)); return s };
const jsonDe = async (...a) => { const s = await page(...a), j = s.toObject(KEEP); s.dispose(); return j };
/** Petite carte sans texte, en une image : elle est répétée sur une planche, les textes viennent par-dessus. */
const image = async (w, h, bg, f) => { const s = await page(w, h, bg, f); s.renderAll(); const c = canvas(w, h); c.getContext('2d').drawImage(s.lowerCanvasEl || s.getElement(), 0, 0); s.dispose(); return c };

/* ---------- pièces ---------- */
/** `F` : { noms, date, heure, lieu, menu: [[titre, plats[]]], invites: [] }, déjà corrigé par la personne. */
export function pieces(I, F) {
  const S = I.vue || I;
  const T = I.textes, qui = F.noms, st = c => ({ ...S.fh, fill: c }), it = c => ({ ...S.fi, fill: c }), titreH = z => ({ st: st(S.titre), z, one: 1 }), al = I.zone?.l[0].o.textAlign || 'center';
  const paires = [[T.noms || T.titre, qui], [T.date, F.date], [T.heure, F.heure], [T.lieu, F.lieu]], seuls = T.seuls, eux = separer(qui);
  /** Textes de l'invitation avec les corrections. Des prénoms posés un par un restent chacun à leur place. */
  const mots = m => { if (m.k !== 'texte') return true; const i = I.heros.indexOf(m), s = m.o.text; if (i >= 0 && seuls) return I.heros.length === 1 ? qui || s : eux.length === I.heros.length ? eux[i] : i ? '' : qui; if (i >= 0 && !T.noms && T.titre && qui !== T.titre) return i ? '' : qui; let v = corriger(s, paires); if (m === I.infos.at(-1)) { const plus = [['date', F.date], ['heure', F.heure], ['lieu', F.lieu]].filter(([c, x]) => x && !T[c]).map(p => p[1]).join(', '); if (plus) v += '\n' + plus } return v };
  const affiche = (w, h) => { const S = I, titreH = z => ({ st: { ...S.fh, fill: S.titre }, z, one: 1 }), it = c => ({ ...S.fi, fill: c }); return jsonDe(w, h, mur(S, w, h), K => {
    const garde = seuls || !S.heros.length, bien = t('Bienvenue', 'Welcome'), sous = [F.date].filter(Boolean), z = S.zone?.l === S.heros ? null : S.zone, vu = toute(K, S, m => /texte/.test(m.k) ? garde && S.heros.includes(m) && mots(m) : true), u = w / 100;
    const petit = [...(garde ? [] : [T.noms && T.titre && !T.titre.includes(T.noms) ? T.titre : '', qui]), ...sous].filter((s, i, l) => s && l.indexOf(s) === i).map((s, i) => ({ s, st: i || garde ? it(S.ink) : st(S.accent), z: i || garde ? 6 : 8.5, g: 2, one: s.length < 34 })), sur = m => ({ ...S.fh, fill: hex(m.o.fill), ...(S.pleine && lum(hex(m.o.fill)) > .4 && { shadow: K.shade(4, .5, '#00000088') }) });
    if (!garde) { const r = vu(union(S.heros.map(m => m.r))); bloc(K, r.x, r.y, r.w, r.h, [{ s: bien, st: { ...sur(S.heros[0]), lineHeight: 1 }, z: 60, one: 1 }], { al: S.heros[0].o.textAlign }) }
    const r = S.haut && garde && S.heros.length && vu(S.haut.r), libre = r && Math.min(h * .15, ...S.L.filter(m => m !== S.photo && !/fond|cadre|vide/.test(m.k) && !S.haut.l.includes(m) && vu(m.r).y > r.y).map(m => vu(m.r).y - r.y));
    if (r && libre > r.h * 1.5) { bloc(K, r.x, r.y, r.w, libre, [{ s: bien, st: sur(S.haut.l[0]), z: 17, one: 1 }], { al: S.haut.l[0].o.textAlign, v: 0 }); if (z) { const q = vu(z.r); bloc(K, q.x, q.y, q.w, q.h, petit, { al, u }) } }
    else { const l = garde ? [{ s: bien, ...titreH(16) }, ...petit] : petit; if (z) { const q = vu(z.r), e = Math.min(h * .955, q.y + Math.max(q.h, h * .1)); bloc(K, q.x, q.y, q.w, e - q.y, l, { al, u }) } else if (!S.heros.length) bloc(K, w * .1, h * .6, w * .8, h * .3, l, { u }) }
  }) };
  const ligne = { vide: 1, c: S.ink, g: 8.5 }, bord = Math.max(0, ...S.L.filter(m => m.k === 'cadre').map(m => m.r.x)) / S.W, tete = (K, y) => { fonds(K, S); const e = S.photo ? 0 : bord * K.W * 1.3; motifs(K, S, e, e, K.W - 2 * e, y - e, { noms: qui }); const r = feuille(K, S, y); cadres(K, S); return r };
  const menu = (w, h) => jsonDe(w, h, mur(S, w, h), K => {
    const r = tete(K, h * (S.pleine ? .35 : .28)), ecrit = F.menu.some(([, l]) => l.length), rub = F.menu.filter(([, l]) => l.length || !ecrit); bloc(K, r.x, r.y, r.w, h * .12, [{ s: 'Menu', ...titreH(19) }, ...(qui ? [{ s: qui, st: it(S.accent), z: 5.6, g: .8, one: qui.length < 40 }] : [])]);
    bloc(K, r.x, r.y + h * .155, r.w, r.b - r.y - h * .155, rub.flatMap(([s, l], i) => [{ s, st: { ...S.fh, fill: S.accent }, z: 7, g: 7 }, ...(l.length ? l.map((s, i) => ({ s, st: it(S.ink), z: 5.4, g: i ? 1.4 : 1.8 })) : [{ ...ligne, g: 9 }, ligne])]), { v: .3 });
  });
  const merci = (w, h) => jsonDe(w, h, mur(S, w, h), K => { const r = tete(K, h * .46); bloc(K, r.x, r.y, r.w, r.b - r.y, [{ s: t('Merci', 'Thank you'), ...titreH(26) }, { s: t('d’avoir été là\npour ce beau moment.', 'for sharing\nthis lovely moment.'), st: it(S.ink), z: 6.4, g: 2 }, estNom(qui) ? { s: qui, st: st(S.accent), z: 8.5, g: 6, one: qui.length < 26 } : { trait: 40, c: S.accent, g: 14 }]) });
  const A = [mm(210), mm(297)], coupe = (K, x, y, w, h) => K.rect(x, y, w, h, 'transparent', { stroke: '#b9bbb0', strokeWidth: 1, strokeDashArray: [6, 6] });
  const carton = (K, src, x, y, w, h) => { const i = K.o.length; K.o.push(null); K.jobs.push(async () => { const m = await fabric.FabricImage.fromURL(src); m.set({ left: x, top: y, scaleX: w / m.width, scaleY: h / m.height, strokeWidth: 0 }); K.o[i] = m }) }, url = c => c.toDataURL('image/jpeg', .93);
  const etiquettes = async () => {
    const w = mm(60), h = mm(88), x0 = (A[0] - 3 * w) / 2, y0 = (A[1] - 3 * h) / 2; let r; const src = url(await image(w * 2, h * 2, mur(S, w * 2, h * 2), K => { r = tete(K, h * 1.02); if (!S.photo) K.circ(w, mm(6) * 2, mm(2.5) * 2, '#ffffff', { stroke: '#b9bbb0', strokeWidth: 2 }) }));
    return jsonDe(...A, '#ffffff', K => { for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { const x = x0 + i * w, y = y0 + j * h; carton(K, src, x, y, w, h); coupe(K, x, y, w, h); bloc(K, x + r.x / 2, y + r.y / 2, r.w / 2, (r.b - r.y) / 2, [{ s: t('Merci', 'Thank you'), ...titreH(20) }, ...(qui ? [{ s: qui, st: it(S.accent), z: 8.4, g: 2, one: qui.length < 26 }] : []), ...(F.date ? [{ s: F.date, st: it(S.ink), z: 6.6, g: 1.5, one: 1 }] : [])]) } });
  };
  const places = async () => {
    const w = mm(95), h = mm(35), g = Math.round(w * .34), x0 = (A[0] - 2 * w) / 2, y0 = (A[1] - 8 * h) / 2, uni = !S.papier && !S.photo, dos = uni ? S.L.filter(m => m.k === 'fond').at(-1)?.o.fill : S.P, plat = dos && !dos.colorStops && dos !== 'transparent' ? hex(dos) : uni ? S.fond.c : S.P;
    const c = await image(w * 2, h * 2, uni ? mur(S, w * 2, h * 2) : S.P, K => { if (uni) { fonds(K, S); motifs(K, S, 0, 0, g * 2, h * 2, { sol: false, noms: qui }); cadres(K, S, 0, 0, w * 2, h * 2, h * 2 / S.W) } }); if (!uni) c.getContext('2d').drawImage(await image(g * 2, h * 2, mur(S, g * 2, h * 2), K => { fonds(K, S); motifs(K, S, 0, 0, g * 2, h * 2, { sol: false, noms: qui }) }), 0, 0);
    const src = url(c), n = Math.max(1, Math.ceil(F.invites.length / 8)), out = []; for (let p = 0; p < n; p++) out.push(await jsonDe(...A, '#ffffff', K => { for (let i = 0; i < 8; i++) { const x = x0 + i % 2 * w, y = y0 + (i >> 1) * 2 * h, s = F.invites[p * 8 + i]; K.rect(x, y, w, h + 1, plat); carton(K, src, x, y + h, w, h); coupe(K, x, y, w, h * 2); K.rect(x, y + h - .5, w, 1, S.noir, { opacity: .25 }); const X = x + g + w * .04, W = w - g - w * .1; if (s) bloc(K, X, y + h * 1.15, W, h * .7, [{ s, ...titreH(17), one: s.length < 16 }]); else K.rect(X, y + h * 1.64, W, 1.5, S.ink, { opacity: .55 }) } })); return out;
  };
  const story = () => jsonDe(1080, 1920, mur(I, 1080, 1920), K => { toute(K, I, mots) }), a5 = [mm(148), mm(210)], a6 = [mm(105), mm(148)], un = f => async () => [await f()];
  return [
    { id: 'affiche', n: t('Affiche de bienvenue', 'Welcome poster'), W: A[0], H: A[1], mm: [210, 297], tool: 'poster-maker', pdf: [['A4', [210, 297]], ['A5', [148, 210]]], faire: un(() => affiche(...A)) },
    { id: 'menu', n: 'Menu', W: a5[0], H: a5[1], mm: [148, 210], tool: 'flyer-maker', pdf: [['A5', [148, 210]], [t('A4, 2 par feuille', 'A4, 2 per sheet'), [297, 210], 2, 1]], faire: un(() => menu(...a5)) },
    { id: 'places', n: t('Marque-places', 'Place cards'), W: A[0], H: A[1], mm: [210, 297], tool: 'poster-maker', pdf: [['A4', [210, 297]]], faire: places },
    { id: 'etiquettes', n: t('Étiquettes', 'Labels'), W: A[0], H: A[1], mm: [210, 297], tool: 'poster-maker', pdf: [['A4', [210, 297]]], faire: un(etiquettes) },
    { id: 'merci', n: t('Remerciement', 'Thank-you card'), W: a6[0], H: a6[1], mm: [105, 148], tool: 'flyer-maker', pdf: [[t('A4, 4 par feuille', 'A4, 4 per sheet'), [210, 296], 2, 2], ['A6', [105, 148]]], faire: un(() => merci(...a6)) },
    { id: 'story', n: 'Story', W: 1080, H: 1920, mm: null, tool: 'story-maker', faire: un(story) },
    { id: 'film', n: t('Invitation animée', 'Animated invitation'), W: 1080, H: 1920, mm: null, film: true, faire: un(story) }
  ];
}
