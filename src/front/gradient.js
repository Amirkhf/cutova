/**
 * Dégradés, les mêmes dans l'éditeur de design et derrière une photo détourée.
 * Un dégradé : `c` couleurs (#rrggbb, ou #rrggbbaa dans un modèle), `at` leurs places de 0 à 1 (réparties si absent),
 * `a` direction en degrés (0 : vers la droite, 90 : vers le bas), `r` centre et rayon [x, y, r] d'un dégradé rond.
 * Tout est calculé dans un carré de 1 sur 1, étiré ensuite à la taille de la forme.
 */
import * as C from './core.js';
const { h, t, I, ibtn, range, seg } = C;
const ROUND = [.5, .5, .71], MAX = 5, HEX = /^#[0-9a-f]{6}([0-9a-f]{2})?$/i;
export const GRADS = [['#8f9b7e', '#e7eacb'], ['#2545f0', '#7ac8ff'], ['#ff5a43', '#f2b632'], ['#7a1fc4', '#ff7bc0'], ['#131113', '#5f6b51'], ['#ff7bc0', '#f2b632', '#7ac8ff']].map(c => ({ c, a: 45 }));
const place = (g, i) => g.at?.[i] ?? i / (g.c.length - 1);
/** Départ et arrivée dans le carré : les couleurs du bout tombent dans les coins, comme en CSS. */
export function ends(a) { const x = Math.cos(a * Math.PI / 180), y = Math.sin(a * Math.PI / 180), k = (Math.abs(x) + Math.abs(y)) / 2, f = v => +(.5 + v * k).toFixed(4); return { x1: f(-x), y1: f(-y), x2: f(x), y2: f(y) } }
export const css = g => { const l = g.c.map((c, i) => `${c} ${Math.round(place(g, i) * 100)}%`).join(); return g.r ? `radial-gradient(circle,${l})` : `linear-gradient(${g.a + 90}deg,${l})` };
/** Remplit tout le canvas. */
export function fillWith(x, g, w, H) {
  const e = ends(g.a), f = g.r ? x.createRadialGradient(g.r[0], g.r[1], 0, ...g.r) : x.createLinearGradient(e.x1, e.y1, e.x2, e.y2); g.c.forEach((c, i) => f.addColorStop(place(g, i), c));
  x.save(); x.scale(w, H); x.fillStyle = f; x.fillRect(0, 0, 1, 1); x.restore();
}
/** Dégradé fabric d'un élément ; avec W et H, celui du fond de la page (que fabric ne sait pas mesurer en pourcentage). */
export const toFabric = (g, W, H) => new fabric.Gradient({ type: g.r ? 'radial' : 'linear', gradientUnits: W ? 'pixels' : 'percentage', ...(W ? { gradientTransform: [W, 0, 0, H, 0, 0] } : {}), coords: g.r ? { x1: g.r[0], y1: g.r[1], r1: 0, x2: g.r[0], y2: g.r[1], r2: g.r[2] } : ends(g.a), colorStops: g.c.map((color, i) => ({ offset: place(g, i), color })) });
/** Relit un dégradé fabric ; null si ce n'en est pas un que l'on sait régler. W et H : taille de la page, pour un ancien fond écrit en pixels. */
export function fromFabric(f, W = 1, H = 1) {
  const s = f?.colorStops; if (!(s?.length > 1) || s.length > MAX || !s.every(x => HEX.test(x.color))) return null;
  const k = f.gradientUnits === 'pixels' && !f.gradientTransform, w = k ? W : 1, v = k ? H : 1, { x1, y1, x2, y2, r2 } = f.coords, l = [...s].sort((a, b) => a.offset - b.offset);
  return { c: l.map(x => x.color), at: l.map(x => x.offset), a: (Math.round(Math.atan2((y2 - y1) / v, (x2 - x1) / w) * 180 / Math.PI) + 360) % 360, ...(f.type === 'radial' ? { r: [x2 / w, y2 / v, r2 / Math.max(w, v)] } : {}) };
}
/**
 * Choix d'un dégradé : tout prêts, puis ses couleurs, sa forme et sa direction. `on(g, fini)` ; `fini` est faux pendant un geste.
 * `from()` : couleur de départ d'un dégradé créé de zéro. `set(g)` change l'affichage, `set(null)` replie les réglages.
 */
export function gradientField(value, on, { list = GRADS, from } = {}) {
  let g = value; const same = q => g && !g.r && q.a === g.a && q.c.join() === g.c.join();
  const row = h('div.sw', { role: 'group', 'aria-label': t('Dégradés', 'Gradients') }), cols = h('div.sw.own'), box = h('div.fld.grads', row);
  const dir = range(t('Direction', 'Direction'), { min: 0, max: 355, step: 5, value: g?.a ?? 45, unit: '°' }, (a, end) => put({ ...g, a }, end));
  const form = seg(t('Forme', 'Shape'), [['line', t('Droit', 'Straight')], ['round', t('Rond', 'Round')]], g?.r ? 'round' : 'line', v => { put({ ...g, r: v === 'round' ? ROUND : undefined }, true); draw() });
  const mark = () => [...row.children].forEach((b, i) => list[i] && b.setAttribute('aria-pressed', !!same(list[i])));
  const put = (n, end) => { g = n; mark(); on(g, end) }, pick = n => { put(n, true); draw() };
  const more = h('div.grp', cols, form, dir);
  function draw() {
    mark(); more.hidden = !g; if (!g) return; form.set(g.r ? 'round' : 'line'); dir.set(g.a); dir.hidden = !!g.r;
    cols.replaceChildren(...[...g.c.map((c, i) => { const p = h('input', { type: 'color', title: `${t('Couleur', 'Colour')} ${i + 1}`, 'aria-label': `${t('Couleur', 'Colour')} ${i + 1}` }), set = end => put({ ...g, c: g.c.map((v, j) => j === i ? p.value + v.slice(7) : v) }, end); p.value = c.slice(0, 7); p.oninput = () => set(false); p.onchange = () => set(true); return p }),
      g.c.length < MAX && ibtn(I.plus, t('Ajouter une couleur', 'Add a colour'), () => pick({ ...g, at: null, c: [...g.c, '#fefefb'] })),
      g.c.length > 2 && ibtn(I.trash, t('Retirer la dernière couleur', 'Remove the last colour'), () => pick({ ...g, at: null, c: g.c.slice(0, -1) })),
      ibtn('<path d="M4 9h15M15 5l4 4-4 4M20 16H5M9 12l-4 4 4 4"/>', t('Inverser', 'Reverse'), () => pick({ ...g, at: g.at && g.at.map(v => 1 - v).reverse(), c: [...g.c].reverse() }))].filter(Boolean));
  }
  row.append(...list.map((q, i) => h('button', { type: 'button', 'aria-label': `${t('Dégradé', 'Gradient')} ${i + 1}`, style: { background: css(q) }, onclick: () => pick(q) })), h('button.new', { type: 'button', title: t('Créer un dégradé', 'Make a gradient'), 'aria-label': t('Créer un dégradé', 'Make a gradient'), html: C.icon(I.plus), onclick: () => { const c = from?.() || '#2545f0'; pick({ c: [c, /^#fefefb$/i.test(c) ? '#8f9b7e' : '#fefefb'], a: 90 }) } }));
  box.append(more); box.set = v => { g = v; draw() }; draw(); return box;
}
