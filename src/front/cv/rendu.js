/**
 * Dessine un modèle de CV (description pdfmake des dossiers templates/ et de docs.js) en page HTML modifiable.
 * Chaque texte reçoit `data-p` (son chemin dans les données), chaque rubrique `data-s`, et nom, métier, coordonnées et photo `data-b`.
 */
import { canvas } from '../core.js';
import { MARK } from '../templates/cv-parts.js';
export const PW = 794, PH = 1123;
const R = PW / 595.28, SVG = 'http://www.w3.org/2000/svg', STYLE = ['font', 'fontSize', 'color', 'bold', 'italics', 'lineHeight', 'characterSpacing', 'alignment'];
const el = (tag, css, ...kids) => { const e = document.createElement(tag); if (css) e.style.cssText = css; e.append(...kids.filter(Boolean)); return e };
const px = v => +(v * R).toFixed(2) + 'px', her = (n, i) => { const o = { ...i }; for (const k of STYLE) if (n[k] !== undefined) o[k] = n[k]; return o };

/** Hauteur au-dessus et au-dessous de la ligne de base, pour une taille de 1. Gardée seulement une fois la police chargée : `fonts.check` répond oui pour une police encore inconnue. */
const metric = {}; let ctx;
const chargee = f => [...document.fonts].some(x => x.status === 'loaded' && x.family.replace(/["']/g, '') === 'Cu' + f);
export const metrics = (f, b, i) => { const k = `${i ? 'italic ' : ''}${b ? 700 : 400} 100px "Cu${f}"`; if (metric[k]) return metric[k]; ctx ||= canvas(4, 4).getContext('2d'); ctx.font = k; const m = ctx.measureText('Hg'), r = [m.fontBoundingBoxAscent / 100, m.fontBoundingBoxDescent / 100]; if (chargee(f) && document.fonts.check(k)) metric[k] = r; return r };

/** Hauteur des images, pour une largeur de 1 : lue avant de dessiner, sinon la page se mesurerait sans elles. */
const formats = new Map();
export const mesurer = l => Promise.all(l.filter(u => typeof u === 'string' && !formats.has(u)).map(async u => { const o = new Image(); o.src = u; await o.decode().catch(() => { }); if (o.width) formats.set(u, o.height / o.width) }));

/** Données marquées : un signe invisible après chaque texte dit d'où il vient. */
export function marked(d) {
  const at = [], mark = (p, v) => v ? v + String.fromCharCode(0xe000 + at.push([p, v]) - 1) : v, w = d.name.trim().split(/\s+/);
  const jobs = k => d[k].map((e, i) => ({ role: mark(`${k}.${i}.r`, e.r), place: mark(`${k}.${i}.p`, e.p), dates: mark(`${k}.${i}.d`, e.d), text: e.l.map((x, n) => mark(`${k}.${i}.l.${n}`, x)).filter(Boolean).join('\n') }));
  return { at, mark, d: { name: [mark('name.0', w[0]), mark('name.1', w.slice(1).join(' '))].filter(Boolean).join(' '), title: mark('title', d.title), email: mark('email', d.email), phone: mark('phone', d.phone), city: mark('city', d.city), link: mark('web', d.web), profile: mark('profile', d.profile), exp: jobs('exp'), edu: jobs('edu'), ...Object.fromEntries(['skills', 'langs', 'hobbies', 'certs'].map(k => [k, d[k].map((x, i) => mark(`${k}.${i}`, x)).filter(Boolean).join(', ')])) } };
}
const BLOC = { name: '@name', title: '@ti', email: '@ct', phone: '@ct', city: '@ct', web: '@ct' };
const keyOf = p => { const [a, b] = p.split(/[.:]/); return a === 'h' ? b === 'contact' ? '@ct' : b : BLOC[a] || a };

/** `def` : description pdfmake ; `at` : textes marqués ; `photo` : image de la personne ; `edit` : on peut écrire dans la page. */
export function render(def, { at, photo, edit = false, cle = keyOf }) {
  if (!def.content.length) def = { ...def, content: [' '] };
  const [ml, mt, mr, mb] = def.pageMargins, keys = new WeakMap(), of = e => keys.get(e) || new Set(), tie = e => { const s = new Set(); for (const c of e.children) for (const k of of(c)) s.add(k); if (s.size) keys.set(e, s); return e };

  function texte(n, i, right) {
    const e = el('div'), runs = [], flat = (x, st, link) => { if (x == null || x === '') return; if (Array.isArray(x)) return x.forEach(y => flat(y, st, link)); if (typeof x === 'object') return flat(x.text, her(x, st), x.link || link); runs.push([String(x), st, link]) }, found = new Set();
    flat(n.text, i, n.link); if (!runs.length) return e;
    const big = runs.reduce((a, r) => Math.max(a, r[1].fontSize), 0), top = runs.find(r => r[1].fontSize === big)[1], [A, D] = metrics(top.font, top.bold, top.italics), lh = top.lineHeight || 1;
    e.style.cssText = `font:${i.italics ? 'italic ' : ''}${i.bold ? 700 : 400} ${px(big)}/${((A + D) * lh).toFixed(4)} "Cu${top.font}",sans-serif;color:${i.color};text-align:${i.alignment || 'left'};letter-spacing:${i.characterSpacing ? px(i.characterSpacing) : 'normal'}`;
    if (lh !== 1) { e.style.position = 'relative'; e.style.top = px(-(lh - 1) * (A + D) * big / 2) }
    e.className = 'tx1'; if (n.noWrap) e.style.whiteSpace = 'pre'; if (right) e.style.width = right;
    for (const [s, st, link] of runs) for (const [, seg, sign] of s.matchAll(/([^\ue000-\uf8ff]*)([\ue000-\uf8ff]|$)/g)) {
      if (!seg && !sign) continue; const css = STYLE.filter(k => st[k] !== i[k]).map(k => ({ font: `font-family:"Cu${st.font}",sans-serif`, fontSize: `font-size:${px(st.fontSize)}`, color: `color:${st.color}`, bold: `font-weight:${st.bold ? 700 : 400}`, italics: `font-style:${st.italics ? 'italic' : 'normal'}`, characterSpacing: `letter-spacing:${px(st.characterSpacing || 0)}` })[k]).filter(Boolean).join(';');
      const [p, v] = sign ? at[sign.charCodeAt(0) - 0xe000] || ['', ''] : ['', '']; if (!p) { e.append(css ? el('span', css, seg) : seg); continue }
      found.add(cle(p)); if (p.startsWith('h:')) { e.dataset.h = p.slice(2); e.append(css ? el('span', css, seg) : seg); continue }
      const low = seg.toLowerCase(), ok = low.endsWith(v.toLowerCase()), show = ok ? v : v.endsWith(seg) ? seg : seg.trimStart(), pre = seg.slice(0, seg.length - show.length), sp = el('span', css, show), was = seg.slice(-show.length);
      if (pre) e.append(css ? el('span', css, pre) : pre); if (was !== show) sp.style.textTransform = was === was.toUpperCase() ? 'uppercase' : 'lowercase';
      sp.dataset.p = p; if (link) sp.dataset.l = link.replace(MARK, ''); if (edit) { sp.contentEditable = 'true'; sp.spellcheck = false } e.append(sp);
    }
    if (found.size) keys.set(e, found); return e
  }
  /* Un trait à plat a une épaisseur nulle : le navigateur ne le dessinerait pas. On lui donne 1 point, repris par la marge. */
  const svgBox = (w, h, body) => { const s = document.createElementNS(SVG, 'svg'); s.setAttribute('viewBox', `0 0 ${w} ${h}`); s.setAttribute('width', w * R); s.setAttribute('height', h * R); if (w < 1 || h < 1) { const W = Math.max(w, 1), H = Math.max(h, 1); s.setAttribute('viewBox', `0 0 ${W} ${H}`); s.setAttribute('width', W * R); s.setAttribute('height', H * R); s.style.margin = `0 ${px(w - W)} ${px(h - H)} 0` } s.setAttribute('class', 'dr1'); s.innerHTML = body; return s };
  function dessin(v) {
    let w = 0, h = 0; const c = v => `fill="${v.color || 'none'}"${v.fillOpacity != null ? ` fill-opacity="${v.fillOpacity}"` : ''}${v.lineColor || v.type === 'line' ? ` stroke="${v.lineColor || '#000000'}" stroke-width="${v.lineWidth ?? 1}"` : ''}${v.dash ? ` stroke-dasharray="${v.dash.length} ${v.dash.space ?? v.dash.length}"` : ''}${v.lineCap ? ` stroke-linecap="${v.lineCap}"` : ''}${v.lineJoin ? ` stroke-linejoin="${v.lineJoin}"` : ''}`, max = (a, b) => { w = Math.max(w, a); h = Math.max(h, b) };
    const body = v.map(v => { switch (v.type) { case 'rect': max(v.x + v.w, v.y + v.h); return `<rect x="${v.x}" y="${v.y}" width="${v.w}" height="${v.h}" rx="${v.r || 0}" ${c(v)}/>`; case 'line': max(Math.max(v.x1, v.x2), Math.max(v.y1, v.y2)); return `<path d="M${v.x1} ${v.y1}L${v.x2} ${v.y2}" ${c(v)}/>`; case 'ellipse': max(v.x + v.r1, v.y + (v.r2 || v.r1)); return `<ellipse cx="${v.x}" cy="${v.y}" rx="${v.r1}" ry="${v.r2 || v.r1}" ${c(v)}/>`; case 'polyline': v.points.forEach(p => max(p.x, p.y)); return `<path d="M${v.points.map(p => p.x + ' ' + p.y).join('L')}${v.closePath ? 'Z' : ''}" ${c(v)}/>`; default: return '' } }).join('');
    return svgBox(Math.max(w, .01), Math.max(h, .01), body);
  }
  function image(n) {
    const o = document.createElement('img'); o.alt = ''; o.draggable = false; o.className = 'dr1';
    if (n.svg) o.src = 'data:image/svg+xml,' + encodeURIComponent(n.svg.replace(MARK, '').replaceAll('font-family="DMMono"', 'font-family="DMMono,monospace"')); else o.src = n.image;
    const c = n.cover, m = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(n.svg || ''), w = c?.width || n.width, h = c?.height || n.height || (m && w * m[2] / m[1]) || w * formats.get(n.image);
    o.style.cssText = `width:${px(w)};${h ? `height:${px(h)};` : ''}${c ? `object-fit:cover;object-position:center ${c.valign === 'top' ? 'top' : 'center'};` : ''}${n.opacity != null ? `opacity:${n.opacity};` : ''}`;
    if (n.image && [photo].flat().includes(n.image)) { o.dataset.b = 'ph'; o.className += ' ph' } return o;
  }
  /* rubriques : les blocs qui se suivent et parlent de la même rubrique vont ensemble */
  function pile(l, i, inn) {
    const box = el('div', 'display:flex;flex-direction:column'); let sec;
    for (const n of l) { const e = noeud(n, i); if (!e) continue; const k = [...of(e)], one = k.length === 1 && k[0][0] !== '@' ? k[0] : null; if (!one) { sec = null; box.append(e); continue } e.querySelectorAll('[data-s]').forEach(x => delete x.dataset.s); delete e.dataset.s; if (sec?.dataset.s !== one) { sec = el('div', 'display:flex;flex-direction:column'); sec.dataset.s = one; keys.set(sec, new Set([one])); box.append(sec) } sec.append(e) }
    return tie(box)
  }
  function noeud(n, i0) {
    if (n == null || n === '') return null; if (typeof n !== 'object') n = { text: n }; if (Array.isArray(n)) n = { stack: n };
    const i = her(n, i0); let e;
    if (n.columns) { e = el('div', `display:flex;align-items:flex-start;gap:${px(n.columnGap || 0)}`); for (const c of n.columns) { const x = noeud(c, i) || el('div'), w = c?.width; x.style.flex = typeof w === 'number' ? 'none' : w === 'auto' ? '0 1 auto' : '1 1 0'; if (!c?.image && !c?.svg) x.style.width = typeof w === 'number' ? px(w) : ''; if (typeof w !== 'number') x.style.minWidth = 0; e.append(x) } tie(e) }
    else if (n.stack) e = pile(n.stack, i);
    else if (n.table) e = table(n, i);
    else if (n.ul) { const [A] = metrics(i.font, i.bold, i.italics), fs = i.fontSize, r = fs / 6; e = el('div'); for (const x of n.ul) { const li = el('div', `position:relative;padding-left:${px(fs * .98)}`), t = noeud(x, i), y = A * fs - fs / 3, c = n.markerColor || i.color, m = svgBox(r * 2.2, r * 2.2, n.type === 'square' ? `<rect width="${r * 2}" height="${r * 2}" fill="${c}"/>` : `<circle cx="${r * 1.1}" cy="${r * 1.1}" r="${r}" ${n.type === 'circle' ? `fill="none" stroke="${c}" stroke-width=".8"` : `fill="${c}"`}/>`); m.classList.add('mk'); m.style.cssText = `position:absolute;left:0;top:${px(y - r)}`; li.className = 'li1'; if (n.type !== 'none') li.append(m); li.append(t); e.append(tie(li)) } tie(e) }
    else if (n.canvas) e = el('div', 'line-height:0', dessin(n.canvas));
    else if (n.svg || n.image) e = el('div', `line-height:0;text-align:${i.alignment || 'left'}`, image(n));
    else if (n.text !== undefined) e = texte(n, i);
    else return null;
    if (n.image && n.width && !n.absolutePosition) e.style.minWidth = px(n.width);
    const m = n.margin; if (m) e.style.margin = (typeof m === 'number' ? [m] : m.length === 2 ? [m[1], m[0]] : [m[1], m[2], m[3], m[0]]).map(px).join(' ');
    if (n.headlineLevel) e.classList.add('hl'); if (n.unbreakable) e.classList.add('ub');
    if (n.relativePosition) { const k = of(e); e.style.position = 'relative'; e.style.left = px(n.relativePosition.x || 0); e.style.top = px((n.relativePosition.y || 0)); const w = el('div', 'height:0;flex:none', e); keys.set(w, k); return w }
    if (n.absolutePosition) { const { x, y } = n.absolutePosition, k = of(e), w = el('div', `position:absolute;left:${px(x)};top:${px(y)};width:${px(Math.max(1, (n.text || n.columns || n.stack || n.table) ? 595.28 - x - (fond ? 0 : mr) : 1))}`, e); keys.set(w, k); return w }
    return e
  }
  function table(n, i) {
    const lay = n.layout === 'noBorders' ? { hLineWidth: () => 0, vLineWidth: () => 0 } : n.layout || {}, rows = n.table.body, g = (f, k, d) => typeof lay[f] === 'function' ? lay[f](k) : d, cell = rows[0].length;
    const e = el('div', `display:grid;grid-template-columns:${n.table.widths.map((w, x) => typeof w === 'number' ? px(w + g('paddingLeft', x, 4) + g('paddingRight', x, 4)) : w === 'auto' ? 'auto' : 'minmax(0,1fr)').join(' ')}`);
    rows.forEach((r, y) => { const rang = []; r.forEach((c, x) => {
      const q = noeud(c, i) || el('div'), pad = [g('paddingTop', y, 2), g('paddingRight', x, 4), g('paddingBottom', y, 2), g('paddingLeft', x, 4)], b = [['top', g('hLineWidth', y, 1), 'h', y], ['bottom', y === rows.length - 1 ? g('hLineWidth', y + 1, 1) : 0, 'h', y + 1], ['left', g('vLineWidth', x, 1), 'v', x], ['right', x === cell - 1 ? g('vLineWidth', x + 1, 1) : 0, 'v', x + 1]].filter(z => z[1]).map(([s, w, h, k]) => `border-${s}:${px(w)} solid ${g(h + 'LineColor', k, '#000000')}`).join(';');
      const w = el('div', `padding:${pad.map(px).join(' ')};${c?.fillColor ? `background:${c.fillColor};box-shadow:0 0 0 .5px ${c.fillColor};` : ''}${b}`, q); w.className = 'ce1'; if (n.table.dontBreakRows) { rang.push(q); w.rang = rang } keys.set(w, of(q)); e.append(w)
    }) }); return tie(e)
  }
  let fond = true; const base = { font: 'Schibsted', fontSize: 12, color: '#000000', ...def.defaultStyle }, pg = el('div'), bgs = p => { const n = def.background?.(p, { width: 595.28, height: 841.89 }), e = n && noeud(n, base), b = el('div', `position:absolute;left:0;top:${(p - 1) * PH}px;width:${PW}px;height:${PH}px;overflow:hidden`, e); b.className = 'bg1'; return b };
  const b1 = bgs(1); fond = false; const body = pile(def.content, base); body.className = 'fg1'; body.style.position = 'relative'; body.style.padding = `${px(mt)} ${px(mr)} 0 ${px(ml)}`; pg.append(b1, body); pg.className = 'pg'; fond = true;
  /* nom, métier, coordonnées : le plus grand bloc qui ne contient qu'eux */
  for (const b of ['name', 'ti', 'ct']) for (const t of body.querySelectorAll('.tx1')) { const only = e => { const k = of(e); return k.size === 1 && k.has('@' + b) }; if (!only(t)) continue; let e = t; while (e.parentNode !== body && only(e.parentNode)) e = e.parentNode; e.dataset.b = b }
  return { el: pg, body, top: mt * R, limit: PH - mb * R, bgs }
}

/** Place les pages : ce qui dépasse le bas d'une page passe à la suivante, un titre jamais seul en bas. Rend le nombre de pages. */
export function pages(r, one) {
  const { el: pg, body } = r, k = pg.getBoundingClientRect().width / PW || 1, y0 = pg.getBoundingClientRect().top, box = e => { const b = e.getBoundingClientRect(); return [(b.top - y0) / k, (b.bottom - y0) / k] };
  const flow = [...body.querySelectorAll('.tx1,.dr1')].filter(e => { for (let x = e; x !== body; x = x.parentNode) if (x.style.position === 'absolute' && !x.classList.contains('mk')) return false; return true }), low = () => flow.reduce((a, e) => Math.max(a, box(e)[1]), 0);
  /* sur une page : un peu de marge, sinon le PDF, arrondi autrement, passerait à deux pages et réduirait le texte */
  if (low() <= r.limit + (one ? -2 : 1)) return 1; if (one) return 2;
  const seen = new Set();
  for (const t of flow) {
    let e = t.closest('.hl') || (t.closest('.ce1')?.rang?.reduce((a, x) => box(x)[1] > box(a)[1] ? x : a)) || t.closest('.ub') || t.closest('.li1') || t; if (seen.has(e)) continue; seen.add(e);
    const next = e.classList.contains('hl') && e.nextElementSibling, [a, b0] = box(e), b = next ? box(next.classList.contains('ub') ? next : next.querySelector('.tx1') || next)[1] : b0, p = Math.floor((a + 2) / PH);
    if (b > p * PH + r.limit + 1 && a > p * PH + r.top + 4) { const rang = e.closest('.ce1')?.rang; if (rang) { const add = (p + 1) * PH + r.top - Math.min(...rang.map(x => box(x)[0])); for (const x of rang) { x.style.marginTop = (parseFloat(getComputedStyle(x).marginTop) || 0) + add + 'px'; x.querySelectorAll('.tx1').forEach(y => seen.add(y)); seen.add(x) } continue } const row = e.closest('.ce1') && !e.classList.contains('li1') ? e.closest('.ce1').firstChild : e; row.style.marginTop = (parseFloat(getComputedStyle(row).marginTop) || 0) + (p + 1) * PH + r.top - a + 'px' }
  }
  const n = Math.min(12, Math.max(1, Math.ceil((low() - r.limit) / PH) + 1)); for (let p = 2; p <= n; p++) pg.insertBefore(r.bgs(p), body); return n
}
