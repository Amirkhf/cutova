/**
 * « Améliorer une photo » et « Flouter une zone » : un seul éditeur, dans la présentation de l'éditeur de CV (cv/coque.js).
 * Chaque outil s'ouvre sur son onglet. Ordre du dessin : la photo, ses réglages, puis les zones cachées.
 */
import * as C from './core.js';
import { drawWith } from './canvas-filter.js';
import { again, copyOf, CROP, fmt, one } from './photo.js';
import { coque } from './cv/coque.js';
const { h, t, I, btn, work, range, seg, check, group, toCanvas, canvas, scaled, fit, toBlob, EXT, save, compare, crop, base, drag, clamp, fail } = C;

const ouvrir = flou => (root, { k, doc }) => {
  let stop; const start = () => { stop?.(); stop = null; one(root, { sample: C.sample('car.webp'), doc }, async ([f]) => { doc = null; await edit(f) }) };
  const edit = async f => { const [c] = await Promise.all([toCanvas(f), C.loadFaces()]); stop?.(); stop = editor(root, f, c, { k, flou, start, edit }) };
  start(); return () => stop?.();
};
export const ameliorer = ouvrir(false), flouter = ouvrir(true);

/* ---------- réglages ---------- */
const Z = { exp: 0, con: 0, hi: 0, sh: 0, sat: 0, temp: 0, sharp: 0, vig: 0 };
const apply = (c, v) => {
  const w = c.width, H = c.height, o = canvas(w, H), x = o.getContext('2d', { willReadFrequently: true }); x.drawImage(c, 0, 0); const lut = new Float32Array(256), g = 2 ** (v.exp / 60), con = v.con / 100;
  for (let i = 0; i < 256; i++) { let a = i / 255 * g; a = a > 1 ? 1 : a; const lo = (1 - a) ** 2 * a * 2.6, hi = a * a * (1 - a) * 2.6; a += v.sh / 100 * lo * .55 + v.hi / 100 * hi * .55; const s = a * a * (3 - 2 * a); a = con >= 0 ? a + (s - a) * con * 1.3 : a + (.5 + (a - .5) * .5 - a) * -con; lut[i] = Math.min(1, Math.max(0, a)) * 255 }
  const sat = 1 + v.sat / 100, tr = 1 + v.temp / 420, tb = 1 - v.temp / 420, R2 = (w * w + H * H) / 4;
  for (let y0 = 0; y0 < H; y0 += 512) {
    const n = Math.min(512, H - y0), im = x.getImageData(0, y0, w, n), d = im.data; for (let y = 0, i = 0; y < n; y++) { const dy = y + y0 - H / 2; for (let X = 0; X < w; X++, i += 4) { let r = lut[d[i]] * tr, gg = lut[d[i + 1]], b = lut[d[i + 2]] * tb; const l = r * .299 + gg * .587 + b * .114; r = l + (r - l) * sat; gg = l + (gg - l) * sat; b = l + (b - l) * sat; if (v.vig) { const q = 1 - v.vig / 100 * .85 * Math.pow((dy * dy + (X - w / 2) ** 2) / R2, 1.4); r *= q; gg *= q; b *= q } d[i] = r; d[i + 1] = gg; d[i + 2] = b } } x.putImageData(im, 0, y0)
  }
  if (v.sharp) { const b = canvas(w, H), y = b.getContext('2d', { willReadFrequently: true }), rad = Math.max(.7, Math.max(w, H) / 1500); drawWith(y, `blur(${rad}px)`, o, 0, 0, w, H); const a = v.sharp / 45; for (let y0 = 0; y0 < H; y0 += 512) { const n = Math.min(512, H - y0), A = x.getImageData(0, y0, w, n), B = y.getImageData(0, y0, w, n).data, d = A.data; for (let i = 0; i < d.length; i++) if (i % 4 !== 3) { const e = d[i] - B[i]; d[i] += Math.abs(e) < 2 ? 0 : e * a } x.putImageData(A, 0, y0) } } return o
};
const auto = c => { const s = fit(c, 260), d = s.getContext('2d').getImageData(0, 0, s.width, s.height).data, hist = new Uint32Array(256); let n = 0, S = 0, rs = 0, bs = 0, sum = 0; for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 128) continue; const l = d[i] * .299 + d[i + 1] * .587 + d[i + 2] * .114 | 0; hist[l]++; n++; sum += l; S += Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]); rs += d[i]; bs += d[i + 2] } const pct = p => { let a = 0; for (let i = 0; i < 256; i++) { a += hist[i]; if (a >= n * p) return i } return 255 }, hi = pct(.985), lo = pct(.015), mean = sum / n; return { ...Z, exp: Math.round(clamp(Math.log2(clamp(236 / Math.max(hi, 40), .8, 1.9)) * 60 * .8 + (112 - mean) * .16, -25, 55)), con: Math.round(clamp((200 - (hi - lo)) * .3 + 10, 5, 45)), sh: Math.round(clamp((95 - mean) * .7, 0, 55)), hi: mean > 150 ? -22 : 0, sat: Math.round(clamp((62 - S / n) * .55, 4, 30)), temp: Math.round(clamp((bs - rs) / n * .35, -14, 14)), sharp: 26 } };
const LOOKS = () => [[t('Vif', 'Vivid'), { con: 22, sat: 38, sharp: 24 }], [t('Doux', 'Soft'), { con: -20, sh: 28, sat: -6, temp: 8 }], [t('Noir et blanc', 'Black and white'), { sat: -100, con: 26, sharp: 15 }], [t('Rétro', 'Retro'), { temp: 38, con: -14, sat: -24, vig: 34 }], [t('Froid', 'Cool'), { temp: -34, con: 12, sat: -8 }], [t('Cinéma', 'Cinema'), { con: 32, sat: -18, sh: 18, temp: 10, vig: 36 }]];

/* ---------- zones cachées ---------- */
/** Cache un rectangle de l'image `c` dans `x`. `plus` : effet plus grossier, quand il couvre toute la photo. */
function cacher(x, c, { style, force }, X, Y, w, hh, plus) {
  if (style === 'solid') { x.fillStyle = '#131113'; x.fillRect(X, Y, w, hh); return }
  const n = clamp(Math.round(26 - force * .23), 3, 24) * (plus ? 2.4 : 1), lo = canvas(Math.max(2, w >= hh ? n : n * w / hh), Math.max(2, hh > w ? n : n * hh / w)), y = lo.getContext('2d'); y.imageSmoothingQuality = 'high'; y.drawImage(scaled(crop(c, { x: X, y: Y, w, h: hh }), lo.width, lo.height), 0, 0);
  if (style === 'pixel') x.imageSmoothingEnabled = false; else { x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high' }
  const e = style === 'pixel' ? 0 : Math.max(w, hh) / n; if (e) drawWith(x, `blur(${e * .55}px)`, lo, X - e, Y - e, w + 2 * e, hh + 2 * e); else x.drawImage(lo, X, Y, w, hh);
}
/** La photo avec ses zones. `inv` : tout est caché sauf elles, avec l'effet `st`. */
function avecZones(c, zones, inv, st) {
  if (!zones.length) return c; const o = copyOf(c), x = o.getContext('2d'), W = o.width, H = o.height; if (inv) cacher(x, c, st, 0, 0, W, H, true);
  for (const b of zones) {
    const X = Math.max(0, b.x * W), Y = Math.max(0, b.y * H), w = Math.min(W, (b.x + b.w) * W) - X, hh = Math.min(H, (b.y + b.h) * H) - Y; if (w < 1 || hh < 1) continue;
    x.save(); x.beginPath(); b.shape === 'round' ? x.ellipse((b.x + b.w / 2) * W, (b.y + b.h / 2) * H, b.w * W / 2, b.h * H / 2, 0, 0, 7) : x.rect(X, Y, w, hh); x.clip(); if (inv) x.drawImage(c, 0, 0); else cacher(x, c, b, X, Y, w, hh); x.restore();
  } return o;
}
const zone = ({ x, y, w, h: hh, shape, style, force }) => ({ x, y, w, h: hh, shape, style, force });

/* ---------- éditeur ---------- */
function editor(root, f, src, { k, flou, start, edit }) {
  let v = flou ? { ...Z } : auto(fit(src, 1300)), inv = false, st = { shape: 'rect', style: 'blur', force: 50 }, type = f.type === 'image/png' ? 'image/png' : 'image/jpeg', un = [], re = [], zoom = 0, muet = true, mort = false, prev, fond, raf, R = {};
  const onglets = [['looks', t('Filtres', 'Filters'), 'filtres'], ['reg', t('Réglages', 'Adjust'), 'reglages'], ['cadre', t('Cadre', 'Frame'), 'format'], ['flou', t('Flouter', 'Blur'), 'flouter']];
  const Q = coque(root, { onglets, ouvrir: id => { queueMicrotask(mode); return panneaux[id]() }, annuler: () => undo(), retablir: () => redo(), retour: () => { B.select(null); queueMicrotask(mode) }, zoom: d => { zoom = d ? clamp((zoom || 1) * (d > 0 ? 1.2 : 1 / 1.2), .5, 5) : 0; size() } }), { stage, tb, phone } = Q, { tool, mot, sep, bascule } = Q.barre;
  const avant = canvas(1, 1), pv = canvas(1, 1), sf = h('div.photo', compare(avant, pv)), view = h('div.view', sf); stage.append(view);
  const B = new C.Boxes(sf, { onselect: b => montrerBarre(b), onchange: (b, end) => { if (muet) return; peindre(); if (end) garder() } });
  const nom = `${base(f.name)} ${flou ? t('flouté', 'blurred') : t('retouché', 'edited')}`; Q.nom.value = nom; Q.nom.onkeydown = e => { if (e.key === 'Enter') Q.nom.blur() }; Q.nom.onblur = () => { Q.nom.value = Q.nom.value.trim().slice(0, 80) || nom };

  /** Les zones se tracent dans « Flouter » ; ailleurs, le curseur compare avant et après. */
  const mode = () => { sf.classList.toggle('zones', Q.dernier === 'flou') };
  const size = () => { const s = getComputedStyle(view), n = x => parseFloat(s[x]) || 0, q = Math.max(.02, Math.min((stage.clientWidth - n('borderLeftWidth') - n('borderRightWidth')) / src.width, (stage.clientHeight - n('borderTopWidth') - n('borderBottomWidth')) / src.height)) * (zoom || 1); sf.style.width = src.width * q + 'px'; sf.style.height = src.height * q + 'px'; Q.taux.textContent = `${Math.round((zoom || 1) * 100)} %` }, ro = new ResizeObserver(size);
  const peindre = regle => { if (regle) fond = null; cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { fond ||= apply(prev, v); const x = pv.getContext('2d'); x.clearRect(0, 0, pv.width, pv.height); x.drawImage(avecZones(fond, B.items, inv, st), 0, 0) }) };
  /** Nouvelle photo de départ : ouverte, recadrée, tournée ou retrouvée par « Annuler ». */
  const poserPhoto = c => { src = c; prev = fit(src, 1300); for (const o of [avant, pv]) { o.width = prev.width; o.height = prev.height } avant.getContext('2d').drawImage(prev, 0, 0); size(); peindre(true) };
  const poserZone = o => { const b = { ...o, el: h('div.zone' + (o.shape === 'round' ? '.ronde' : '')) }; return B.add(b) }, nouvelle = (x, y, w, hh) => poserZone({ ...st, x, y, w, h: hh });
  const poserZones = l => { const m = muet; muet = true; B.clear(); l.forEach(poserZone); B.select(null); muet = m; peindre() };

  /* annuler, rétablir : une photo recadrée pèse lourd, on n'en garde que quelques-unes */
  const etat = () => ({ src, v: { ...v }, inv, st: { ...st }, zones: B.items.map(zone) }), cle = e => JSON.stringify([e.v, e.inv, inv && e.st, e.zones]), hist = () => { Q.undo.disabled = un.length < 2; Q.redo.disabled = !re.length };
  const garder = () => { if (muet || mort) return; const e = etat(), d = un.at(-1); if (d && d.src === e.src && cle(d) === cle(e)) return; un.push(e); while (un.length > 60 || new Set(un.map(x => x.src)).size > 5) un.shift(); re = []; hist() };
  const remettre = e => { muet = true; ({ inv } = e); v = { ...e.v }; st = { ...e.st }; if (e.src !== src) poserPhoto(e.src); poserZones(e.zones); muet = false; peindre(true); hist(); Q.refaire(Q.dernier) };
  const undo = () => { if (un.length < 2) return; re.push(un.pop()); remettre(un.at(-1)) }, redo = () => { const e = re.pop(); if (!e) return; un.push(e); remettre(e) };

  /* tracer une zone sur la photo */
  drag(sf, e => {
    if (!sf.classList.contains('zones')) return; const r = sf.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height; let b;
    return { move(m) { const X = clamp((m.clientX - r.left) / r.width, 0, 1), Y = clamp((m.clientY - r.top) / r.height, 0, 1); if (!b) { if (Math.hypot(X - x, Y - y) < .01) return; muet = true; b = nouvelle(x, y, .01, .01); muet = false } b.x = Math.min(x, X); b.y = Math.min(y, Y); b.w = Math.max(.01, Math.abs(X - x)); b.h = Math.max(.01, Math.abs(Y - y)); B.place(b); peindre() }, up() { b ? garder() : B.select(null) } };
  });
  stage.addEventListener('pointerdown', e => { if (!sf.contains(e.target)) B.select(null) });

  /* barre de la zone choisie */
  let vu = null; const change = (b, o) => { Object.assign(b, o); Object.assign(st, o); b.el.classList.toggle('ronde', b.shape === 'round'); peindre() }, double = b => poserZone({ ...zone(b), x: clamp(b.x + .04, 0, .95), y: clamp(b.y + .04, 0, .95) });
  function montrerBarre(b) {
    if (b !== vu) Q.fermer(); vu = b; tb.hidden = !b; if (!b) return tb.replaceChildren(); const choix = (cle1, l) => l.map(([x, n]) => mot(n, () => { change(b, { [cle1]: x }); montrerBarre(b); garder() }, b[cle1] === x));
    tb.replaceChildren(...choix('style', [['blur', t('Flou', 'Blur')], ['pixel', t('Pixels', 'Pixels')], ['solid', t('Noir', 'Black')]]), ...(b.style === 'solid' ? [] : [mot(t('Force', 'Strength'), bascule(() => [range(t('Force', 'Strength'), { min: 0, max: 100, value: b.force }, (x, end) => { change(b, { force: x }); if (end) garder() })]))]), sep(), ...choix('shape', [['rect', t('Rectangle', 'Rectangle')], ['round', t('Ovale', 'Oval')]]), sep(), tool('copy', t('Dupliquer', 'Duplicate'), () => double(b)), tool('trash-2', t('Supprimer', 'Delete'), () => B.remove(b)));
  }

  /* panneaux */
  const N = { exp: [t('Lumière', 'Light'), -100], con: [t('Contraste', 'Contrast'), -100], sh: [t('Ombres', 'Shadows'), -100], hi: [t('Hautes lumières', 'Highlights'), -100], sat: [t('Couleurs', 'Colours'), -100], temp: [t('Chaleur', 'Warmth'), -100], sharp: [t('Netteté', 'Sharpness'), 0], vig: [t('Bords sombres', 'Dark edges'), 0] };
  const mettre = n => { v = { ...n }; for (const a in R) R[a].set(v[a]); peindre(true); garder() };
  /** Recadre ou tourne la photo ; les zones suivent. */
  const cadre = (c, suit) => { if (!c) return; const l = B.items.map(zone).map(z => ({ ...z, ...suit(z) })).filter(z => z.x < 1 && z.y < 1 && z.x + z.w > 0 && z.y + z.h > 0); muet = true; poserPhoto(c); poserZones(l); muet = false; garder(); Q.refaire('looks') };
  const recadrer = async () => { B.select(null); if (phone()) Q.montrer(''); Q.app.classList.add('coupe'); const c = await C.cropper(stage, src), r = c?.cadre; Q.app.classList.remove('coupe'); if (mort) return; cadre(c, z => ({ x: (z.x - r.x) / r.w, y: (z.y - r.y) / r.h, w: z.w / r.w, h: z.h / r.h })) };
  const panneaux = {
    looks: () => { const mini = fit(src, 220); return [h('div.looks', ...LOOKS().map(([n, q]) => h('button', { type: 'button', onclick: () => mettre({ ...Z, ...q }) }, apply(mini, { ...Z, ...q }), n))), h('div.row', btn(t('Automatique', 'Automatic'), () => mettre(auto(prev))), btn(t('Sans filtre', 'No filter'), () => mettre(Z), '.alt'))] },
    reg: () => { R = {}; for (const [a, [l, m]] of Object.entries(N)) R[a] = range(l, { min: m, max: 100, value: v[a] }, (x, end) => { v[a] = x; peindre(true); if (end) garder() }); return [h('div.row', btn(t('Automatique', 'Automatic'), () => mettre(auto(prev))), btn(t('Zéro', 'Reset'), () => mettre(Z), '.alt')), ...Object.values(R)] },
    cadre: () => [h('div.gestes', ...[[CROP, t('Recadrer', 'Crop'), recadrer], [I.rot, t('Tourner', 'Rotate'), () => cadre(C.turn(src, 90), z => ({ x: 1 - z.y - z.h, y: z.x, w: z.h, h: z.w }))], ['<path d="M12 3v18M8 7 3 17h5zM16 7l5 10h-5z"/>', t('Miroir', 'Flip'), () => cadre(C.turn(src, 0, true), z => ({ x: 1 - z.x - z.w }))]].map(([d, n, go]) => h('button', { type: 'button', onclick: go, html: C.icon(d) }, h('span', n)))), again(start)],
    flou: () => [h('p.hint', t('Tracez un cadre sur ce qu’il faut cacher : un visage, une plaque, une adresse.', 'Draw a box over what to hide: a face, a number plate, an address.')), btn(t('Ajouter une zone', 'Add an area'), () => { if (phone()) Q.montrer(''); const n = B.items.length % 4 * .06; nouvelle(.36 + n, .4 + n, .28, .2) }), check(t('Tout flouter sauf les zones', 'Blur everything except the areas'), inv, x => { inv = x; peindre(); garder() })],
  };

  /* fichier */
  const dl = work(t('Télécharger', 'Download'), async () => { if (flou && !B.items.length && cle(etat()) === cle(un[0]) && src === un[0].src) throw Error(t('Ajoutez d’abord une zone.', 'Add an area first.')); await C.sleep(30); const o = avecZones(apply(src, v), B.items, inv, st); await save(await toBlob(o, type, .94), `${Q.nom.value.trim() || nom}.${EXT[type]}`, { tool: k, thumb: o }) }, '.main');
  Q.sorties.push(group(null, fmt(type, x => type = x)), h('div', dl, btn(t('Continuer avec ce fichier', 'Continue with this file'), () => C.carry(dl.run).catch(fail), '.alt.cont')));
  Q.app.take = ([q]) => edit(q).catch(fail);
  const touches = e => {
    if (/TEXTAREA|SELECT/.test(e.target.tagName) || e.target.matches?.('input:not([type=range])') || document.querySelector('dialog[open],.crop')) return; if (e.key === 'Escape') B.select(null); if (!e.ctrlKey && !e.metaKey) return;
    if (e.key === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo() } else if (e.key === 'y') { e.preventDefault(); redo() } else if (e.key === 'd' && B.sel) { e.preventDefault(); double(B.sel) }
  };
  addEventListener('keydown', touches);
  poserPhoto(src); if (flou) nouvelle(.36, .4, .28, .2); muet = false; garder(); hist(); Q.montrer(flou ? 'flou' : 'looks'); if (flou && phone()) Q.montrer(''); mode(); ro.observe(stage); size();
  return () => { mort = true; cancelAnimationFrame(raf); ro.disconnect(); removeEventListener('keydown', touches); Q.fin() };
}
