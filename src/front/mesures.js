/** Outil « Photo avec mesures » : des cotes posées sur la photo d'un objet à vendre. Gratuit, tout se fait sur l'appareil. */
import * as C from './core.js';
import { again, fmt, one } from './photo.js';
import { option } from './packs/option.js';
import { tool, url } from './views.js';
import './mesures.css';
const { h, t, seg, select, color, text, group, work, btn, ibtn, I, canvas, fit, toCanvas, toBlob, EXT, save, base, layout, clamp } = C;
/** Cotes de départ : [nom, x1, y1, x2, y2], de 0 à 1 dans la photo. */
const TYPES = () => {
  const L = t('Longueur', 'Length'), W = t('Largeur', 'Width'), H = t('Hauteur', 'Height');
  return { chaussures: [t('Chaussures', 'Shoes'), [[L, .12, .88, .88, .88], [H, .93, .25, .93, .8]]], haut: [t('Haut', 'Top'), [[W, .25, .42, .75, .42], [L, .9, .12, .9, .9]]], pantalon: [t('Pantalon', 'Trousers'), [[t('Taille', 'Waist'), .32, .1, .68, .1], [L, .9, .08, .9, .94], [t('Entrejambe', 'Inseam'), .5, .4, .5, .94]]], meuble: [t('Meuble', 'Furniture'), [[W, .12, .92, .88, .92], [H, .93, .12, .93, .86], [t('Profondeur', 'Depth'), .08, .86, .2, .7]]], autre: [t('Autre', 'Other'), [[W, .15, .9, .85, .9]]] };
};
/** Trait, deux butées et la mesure au milieu. `l` : { v, p: [x1, y1, x2, y2] }. */
export function cote(x, W, H, l, o) {
  const [a, b, c, d] = [l.p[0] * W, l.p[1] * H, l.p[2] * W, l.p[3] * H], u = Math.max(W, H) / 1000, an = Math.atan2(d - b, c - a), n = [-Math.sin(an) * 13 * u, Math.cos(an) * 13 * u];
  const trace = () => { x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); for (const [X, Y] of [[a, b], [c, d]]) { x.moveTo(X - n[0], Y - n[1]); x.lineTo(X + n[0], Y + n[1]) } x.stroke() };
  x.save(); x.lineCap = 'round'; x.strokeStyle = o.col === '#fefefb' ? '#131113' : '#fefefb'; x.lineWidth = 9 * u; trace(); x.strokeStyle = o.col; x.lineWidth = 4.5 * u; trace();
  const s = l.v.trim() ? `${l.v.trim()} ${o.unite}` : l.n, z = 34 * u * o.taille; x.font = `700 ${z}px CuSchibsted, sans-serif`; const w = x.measureText(s).width + z * .9, hh = z * 1.55, X = clamp((a + c) / 2, w / 2 + 4 * u, W - w / 2 - 4 * u), Y = clamp((b + d) / 2, hh / 2 + 4 * u, H - hh / 2 - 4 * u);
  x.globalAlpha = l.v.trim() ? 1 : .6; x.fillStyle = o.col; x.beginPath(); x.roundRect(X - w / 2, Y - hh / 2, w, hh, hh / 2); x.fill(); x.fillStyle = o.col === '#fefefb' || o.col === '#f2b632' ? '#131113' : '#fefefb'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(s, X, Y + z * .04); x.restore();
}
export function mesures(root, { k, doc }) {
  const start = () => one(root, { title: t('Déposez la photo de votre objet', 'Drop a photo of your item'), sample: C.sample('product.webp'), doc }, async ([f]) => { doc = null; await C.loadFaces(); edit(f, await toCanvas(f), f.name === 'product.webp') });
  function edit(f, src, exemple) {
    const { stage, side } = layout(root), T = TYPES(), pv = canvas(1, 1), sur = h('div.me', pv), liste = h('div.me-l'), o = { col: '#131113', unite: 'cm', taille: 1 }; let l = [], type = f.type === 'image/png' ? 'image/png' : 'image/jpeg', raf;
    const petit = fit(src, 1400); pv.width = petit.width; pv.height = petit.height; stage.append(h('div.view', sur));
    const dessine = (c, base, tout) => { const x = c.getContext('2d'); x.drawImage(base, 0, 0, c.width, c.height); for (const q of l) if (tout || q.v.trim()) cote(x, c.width, c.height, q, o); return c }, peint = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { dessine(pv, petit, true); dl.disabled = !l.some(q => q.v.trim()) }) };
    const place = q => q.e.forEach((e, i) => Object.assign(e.style, { left: q.p[i * 2] * 100 + '%', top: q.p[i * 2 + 1] * 100 + '%' }));
    /** Une poignée à chaque bout : souris, doigt ou flèches du clavier. */
    const poignee = (q, i) => { const e = h('button.me-p', { type: 'button', 'aria-label': `${q.n}, ${i ? t('fin', 'end') : t('début', 'start')}` }), va = (X, Y) => { q.p[i * 2] = clamp(X, 0, 1); q.p[i * 2 + 1] = clamp(Y, 0, 1); place(q); peint() }; C.drag(e, () => { const r = pv.getBoundingClientRect(); return { move: m => va((m.clientX - r.left) / r.width, (m.clientY - r.top) / r.height) } }); e.onkeydown = m => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[m.key]; if (d) { m.preventDefault(); const s = m.shiftKey ? .03 : .005; va(q.p[i * 2] + d[0] * s, q.p[i * 2 + 1] + d[1] * s) } }; return e };
    const ajoute = ([n, ...p], v = '') => { const q = { n, p, v }; q.e = [0, 1].map(i => poignee(q, i)); sur.append(...q.e); place(q); l.push(q) };
    const montre = () => liste.replaceChildren(...l.map(q => h('div.me-r', text(`${q.n} (${o.unite})`, q.v, v => { q.v = v.slice(0, 12); peint() }, { mode: 'decimal', ph: '27' }), l.length > 1 && ibtn(I.x, `${t('Retirer', 'Remove')} ${q.n}`, () => { q.e.forEach(e => e.remove()); l = l.filter(x => x !== q); montre(); peint() }))));
    const choisit = v => { const avant = Object.fromEntries(l.map(q => [q.n, q.v])); l.forEach(q => q.e.forEach(e => e.remove())); l = []; T[v][1].forEach(c => ajoute(c, avant[c[0]])); montre(); peint() };
    const dl = work(t('Télécharger', 'Download'), async () => { const c = dessine(canvas(src.width, src.height), src); await save(await toBlob(c, type, .93), `${base(f.name)} ${t('mesures', 'measurements')}.${EXT[type]}`, { tool: k, thumb: c }) }, '.main');
    side.append(group(t('Vos mesures', 'Your measurements'), select(t('Objet', 'Item'), Object.entries(T).map(([v, q]) => [v, q[0]]), 'chaussures', choisit), liste, btn(t('Ajouter une mesure', 'Add a measurement'), () => { if (l.length > 7) return C.toast(t('8 mesures au plus.', '8 measurements at most.')); ajoute([`${t('Mesure', 'Measurement')} ${l.length + 1}`, .2, .5, .6, .5]); montre(); peint() }, '.alt'), h('p.hint', t('Glissez les ronds pour placer chaque trait.', 'Drag the dots to place each line.'))),
      group(t('Style', 'Style'), seg(t('Unité', 'Unit'), [['cm', 'cm'], ['in', t('pouces', 'inches')]], 'cm', v => { o.unite = v; montre(); peint() }), seg(t('Taille du texte', 'Text size'), [[.75, t('Petite', 'Small')], [1, t('Moyenne', 'Medium')], [1.35, t('Grande', 'Large')]], 1, v => { o.taille = v; peint() }), color(t('Couleur', 'Colour'), o.col, v => { o.col = v; peint() }, ['#131113', '#fefefb', '#8f9b7e', '#c8261b', '#2545f0', '#f2b632'])), group(null, fmt(type, v => type = v), again(start)), dl,
      option(t('Vos photos de vente', 'Your selling photos'), t('La même photo dans 9 décors, et l’annonce écrite.', 'The same photo in 9 scenes, and the listing written.'), async () => { const id = crypto.randomUUID(); await C.lab.hand({ id, tool: 'remove-background', name: f.name, blob: f }); location.href = `${url(tool('remove-background'), C.lang())}?open=${encodeURIComponent(id)}` }));
    choisit('chaussures'); if (exemple) { l[0].v = '27'; l[1].v = '11'; montre(); peint() }
  }
  start();
}
