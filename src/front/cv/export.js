/**
 * PDF d'un CV retouché à la main : la page affichée est reprise telle quelle. Les dessins et la photo deviennent une image de fond,
 * tout le texte est réécrit en vrai texte, dans ses polices, pour rester sélectionnable et lisible par les logiciels de tri.
 */
import * as C from '../core.js';
import { drawWith } from '../canvas-filter.js';
import { metrics, PH, PW } from './rendu.js';
const Q = 595.28 / PW, FIN = 2.6;
const rgbOf = c => { const n = (c.match(/[\d.]+/g) || [0, 0, 0]).map(Number), k = c.startsWith('color') ? 1 : 255; return [n[0] / k, n[1] / k, n[2] / k, n[3] ?? 1] };
const charger = async u => { const i = new Image(); i.src = u; await i.decode(); return i };
const FILTRE = { gris: 'grayscale(1)', sepia: 'sepia(.85)' };

export async function pdfDe(sheet, { titre, auteur, n, k, S }) {
  const L = await import('pdf-lib'), { default: fontkit } = await import('@pdf-lib/fontkit'), doc = await L.PDFDocument.create(), faces = {}; doc.registerFontkit(fontkit); doc.setTitle(titre); doc.setAuthor(auteur); doc.setCreator('Cutova');
  const pagesP = Array.from({ length: n }, () => doc.addPage([595.28, 841.89])), H = 841.89;
  const police = (f, b, i) => faces[[f, b, i]] ||= (async () => { const nom = C.isFont(f) ? f : 'Schibsted', w = (C.FONTS_PLUS[nom] || C.FONTS[nom]).map(String), up = w.filter(x => !x.endsWith('i')), it = i && w.find(x => /^\d+i$/.test(x) && +x.slice(0, -1) < 600), v = b ? up.includes('700') ? '700' : up.at(-1) : it || (up.includes('400') ? '400' : up[0]), font = await doc.embedFont(await C.fontBytes(`${nom}-${v}`), { subset: true }); return { font, sait: new Set(font.getCharacterSet()) } })();
  sheet.classList.add('fige');
  try {
    const R0 = sheet.getBoundingClientRect(), kk = R0.width / PW || k, boite = r => ({ x: (r.left - R0.left) / kk, y: (r.top - R0.top) / kk, w: r.width / kk, h: r.height / kk }), pg = sheet.querySelector('.pg');
    const herite = (e, f, stop) => { let v = 1; for (let x = e; x && x !== stop; x = x.parentElement) v *= f(x); return v }, op = (e, stop) => herite(e, x => +getComputedStyle(x).opacity, stop), zoom = (e, stop) => herite(e, x => parseFloat(getComputedStyle(x).zoom) || 1, stop);

    /* fonds, traits, photo */
    const fonds = Array.from({ length: n }, () => { const c = C.canvas(Math.round(PW * FIN), Math.round(PH * FIN)), x = c.getContext('2d'); x.fillStyle = '#ffffff'; x.fillRect(0, 0, c.width, c.height); return [c, x] });
    const sur = (b, f) => fonds.forEach(([, x], p) => { if (b.y + b.h < p * PH - 40 || b.y > (p + 1) * PH + 40) return; x.save(); x.scale(FIN, FIN); x.translate(0, -p * PH); f(x); x.restore() });
    const svgImage = (s, w, h) => { const c = s.cloneNode(true); c.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); c.setAttribute('width', w * FIN); c.setAttribute('height', h * FIN); c.style.cssText = ''; c.setAttribute('color', getComputedStyle(s).color); return charger('data:image/svg+xml,' + encodeURIComponent(new XMLSerializer().serializeToString(c))) };
    const pose = (x, im, b, fx, cover) => {
      let a = [b.x, b.y, b.w, b.h]; if (cover) { const q = Math.max(b.w / im.width, b.h / im.height), w = im.width * q, h = im.height * q; x.beginPath(); x.rect(...a); x.clip(); a = [b.x - (w - b.w) / 2, b.y - (cover === 'haut' ? 0 : (h - b.h) / 2), w, h] }
      if (fx === 'ombre' || fx === 'neon') { x.shadowColor = fx === 'ombre' ? 'rgba(0,0,0,.4)' : 'rgba(242,193,78,.8)'; x.shadowBlur = (fx === 'ombre' ? 16 : 18) * FIN; x.shadowOffsetY = fx === 'ombre' ? 6 * FIN : 0 }
      if (FILTRE[fx]) drawWith(x, FILTRE[fx], im, ...a); else x.drawImage(im, ...a)
    };
    for (const e of pg.querySelectorAll('.dr1,.ce1')) {
      const b = boite(e.getBoundingClientRect()), o = op(e, pg); if (!b.w && !b.h) continue;
      if (e.classList.contains('ce1')) { const g = getComputedStyle(e); sur(b, x => { x.globalAlpha = o; if (rgbOf(g.backgroundColor)[3]) { x.fillStyle = g.backgroundColor; x.fillRect(b.x, b.y, b.w, b.h) } for (const [s, X, Y, W, G] of [['Top', b.x, b.y, b.w, 0], ['Bottom', b.x, b.y + b.h, b.w, 0], ['Left', b.x, b.y, 0, b.h], ['Right', b.x + b.w, b.y, 0, b.h]]) { const t = parseFloat(g[`border${s}Width`]); if (!t) continue; x.fillStyle = g[`border${s}Color`]; x.fillRect(X - (s === 'Right' ? t : 0), Y - (s === 'Bottom' ? t : 0), W || t, G || t) } }); continue }
      const img = e.tagName === 'IMG', vb = !img && e.viewBox.baseVal, im = img ? await charger(e.src) : await svgImage(e, b.w || 1, b.h || 1), fit = img && getComputedStyle(e).objectFit === 'cover' && (getComputedStyle(e).objectPosition.endsWith(' 0%') ? 'haut' : 'milieu');
      /* un trait peut dépasser de sa boîte : on lui laisse de la marge */
      if (vb) { const m = 12, u = vb.width / (b.w || 1), c = e.cloneNode(true); c.setAttribute('viewBox', `${vb.x - m * u} ${vb.y - m * u} ${vb.width + 2 * m * u} ${vb.height + 2 * m * u}`); c.style.color = getComputedStyle(e).color; const large = await svgSeul(c, b.w + 2 * m, b.h + 2 * m); sur(b, x => { x.globalAlpha = o; x.drawImage(large, b.x - m, b.y - m, b.w + 2 * m, b.h + 2 * m) }) }
      else sur(b, x => { x.globalAlpha = o; pose(x, im, b, e.dataset.b === 'ph' ? S.mv?.[S.tpl]?.ph?.fx : '', fit) })
    }
    function svgSeul(c, w, h) { c.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); c.setAttribute('width', w * FIN); c.setAttribute('height', h * FIN); c.setAttribute('color', c.style.color); c.style.cssText = ''; return charger('data:image/svg+xml,' + encodeURIComponent(new XMLSerializer().serializeToString(c))) }

    /* mots, avec leur place exacte */
    async function mots(racine) {
      const l = [], w = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT), r = document.createRange();
      for (let t; (t = w.nextNode());) {
        const e = t.parentElement; if (!t.data.trim() || e.closest('svg,.hc')) continue; const g = getComputedStyle(e), z = zoom(e, racine.parentElement), f = g.fontFamily.split(',')[0].replace(/["']/g, '').replace(/^Cu/, ''), b = +g.fontWeight >= 600, i = g.fontStyle === 'italic', [A, D] = metrics(f, b, i), c = rgbOf(g.color), o = op(e, racine) * c[3], F = await police(f, b, i), S2 = await police('Schibsted', b, false), deco = g.textDecorationLine;
        const fx = (e.style.textShadow || g.textShadow !== 'none') ? g.textShadow : '', plein = rgbOf(g.backgroundColor), trait = parseFloat(g.webkitTextStrokeWidth) > 0 && rgbOf(g.webkitTextFillColor)[3] === 0;
        const un = (a, q) => { r.setStart(t, a); r.setEnd(t, q); const rs = [...r.getClientRects()].filter(x => x.width > 0); if (!rs.length) return; if (rs.length > 1 && q - a > 1 && rs.at(-1).top - rs[0].top > 3) { const m = a + q >> 1; un(a, m); un(m, q); return } const bx = boite(r.getBoundingClientRect()); let s = t.data.slice(a, q); if (g.textTransform === 'uppercase') s = s.toUpperCase(); else if (g.textTransform === 'lowercase') s = s.toLowerCase(); l.push({ s, ...bx, fs: parseFloat(g.fontSize) * z, A, D, F, S2, c, o, ls: (parseFloat(g.letterSpacing) || 0) * z, deco, fx, plein, trait, lien: e.closest('[data-l]')?.dataset.l, css: `${i ? 'italic ' : ''}${b ? 700 : 400} `, f }) };
        for (const m of t.data.matchAll(/\S+/g)) un(m.index, m.index + m[0].length)
      }
      return l
    }
    const avant = (l, dessus) => { for (const m of l) if (m.fx || m.plein[3]) dessus(m, x => { x.globalAlpha = m.o; if (m.plein[3]) { x.fillStyle = `rgba(${m.plein.slice(0, 3).map(v => v * 255 | 0)},${m.plein[3]})`; x.fillRect(m.x - m.fs * .12, m.y - m.fs * .06, m.w + m.fs * .24, m.h + m.fs * .12) } if (m.fx) for (const s of m.fx.split(/,(?![^(]*\))/).reverse()) { const [r, v, b, al] = rgbOf(s.match(/(rgba?|color)\([^)]*\)/)?.[0] || 'rgb(0,0,0)'), [dx, dy, bl] = s.replace(/(rgba?|color)\([^)]*\)/, '').match(/-?[\d.]+px/g).map(parseFloat); x.save(); x.font = `${m.css}${m.fs}px "Cu${m.f}"`; x.shadowColor = `rgba(${r * 255 | 0},${v * 255 | 0},${b * 255 | 0},${al})`; x.shadowBlur = bl * FIN; x.shadowOffsetX = (dx + 5000) * FIN; x.shadowOffsetY = dy * FIN; if ('letterSpacing' in x) x.letterSpacing = m.ls + 'px'; x.fillText(m.s, m.x - 5000, m.y + m.A * m.fs); x.restore() } }) };
    const ecrire = (page, l, haut) => { let p0; for (const m of l) {
      const y = H - (m.y - haut + m.A * m.fs) * Q, x0 = m.x * Q, fs = m.fs * Q, color = L.rgb(...m.c.slice(0, 3).map(v => Math.min(1, Math.max(0, v)))); page.pushOperators(L.setCharacterSpacing(m.ls * Q)); if (m.trait) page.pushOperators(L.setTextRenderingMode(L.TextRenderingMode.Outline), L.setLineWidth(fs * .035), L.setStrokingRgbColor(...m.c.slice(0, 3)));
      /* même ligne que le mot d'avant : l'espace fait partie du texte, pour la copie et les logiciels de tri */
      const suite = p0 && Math.abs(p0.y - m.y) < 1 && m.x - p0.x - p0.w > 0 && m.x - p0.x - p0.w < m.fs; if (suite) page.drawText(' ', { x: (p0.x + p0.w) * Q, y, size: fs, font: m.F.font, opacity: 0 });
      let x = x0, bout = '', F = m.F; const sort = () => { if (!bout) return; page.drawText(bout, { x, y, size: fs, font: F.font, color, opacity: m.o < 1 ? m.o : undefined }); x += F.font.widthOfTextAtSize(bout, fs) + [...bout].length * m.ls * Q; bout = '' };
      for (const c of m.s) { const q = c.codePointAt(0), g = m.F.sait.has(q) ? m.F : m.S2.sait.has(q) ? m.S2 : null; if (!g) continue; if (g !== F) { sort(); F = g } bout += c } sort();
      if (m.trait) page.pushOperators(L.setTextRenderingMode(L.TextRenderingMode.Fill)); page.pushOperators(L.setCharacterSpacing(0));
      const fin = suite ? p0.x + p0.w : m.x; if (/underline/.test(m.deco)) page.drawRectangle({ x: fin * Q, y: y - fs * .13, width: (m.x + m.w - fin) * Q, height: fs * .06, color, opacity: m.o }); if (/line-through/.test(m.deco)) page.drawRectangle({ x: fin * Q, y: y + fs * .27, width: (m.x + m.w - fin) * Q, height: fs * .06, color, opacity: m.o });
      if (m.lien) lien(page, m.lien, x0, y - fs * .25, m.w * Q, fs * 1.2); p0 = m
    } };
    const lien = (page, u, x, y, w, h) => { if (/^(https?:|mailto:|tel:)/.test(u)) page.node.addAnnot(doc.context.register(doc.context.obj({ Type: 'Annot', Subtype: 'Link', Rect: [x, y, x + w, y + h], Border: [0, 0, 0], A: { Type: 'Action', S: 'URI', URI: L.PDFString.of(encodeURI(decodeURI(u))) } }))) };
    const corps = await mots(pg); avant(corps, (m, f) => sur({ y: m.y, h: m.h }, f));
    for (let p = 0; p < n; p++) { const im = await doc.embedJpg(new Uint8Array(await (await C.toBlob(fonds[p][0], 'image/jpeg', .93)).arrayBuffer())); pagesP[p].drawImage(im, { x: 0, y: 0, width: 595.28, height: H }); ecrire(pagesP[p], corps.filter(m => { const c = m.y + m.h / 2; return c >= p * PH && c < (p + 1) * PH }), p * PH) }

    /* éléments posés, dans leur ordre */
    for (const e of S.els) {
      const n0 = sheet.querySelector(`[data-e="${e.id}"]`); if (!n0) continue; const tr = n0.style.transform; n0.style.transform = 'none'; const b = boite(n0.getBoundingClientRect()), p = Math.min(n - 1, Math.max(0, Math.floor((b.y + b.h / 2) / PH))), haut = p * PH, page = pagesP[p], a = -(e.r || 0) * Math.PI / 180, cx = (b.x + b.w / 2) * Q, cy = H - (b.y + b.h / 2 - haut) * Q, c = Math.cos(a), s = Math.sin(a), marge = 26;
      page.pushOperators(L.pushGraphicsState(), L.concatTransformationMatrix(c, s, -s, c, cx - cx * c + cy * s, cy - cx * s - cy * c));
      const calque = async f => { const cc = C.canvas(Math.ceil((b.w + 2 * marge) * FIN), Math.ceil((b.h + 2 * marge) * FIN)), x = cc.getContext('2d'); x.scale(FIN, FIN); x.translate(marge - b.x, marge - b.y); await f(x); const im = await doc.embedPng(new Uint8Array(await (await C.toBlob(cc, 'image/png')).arrayBuffer())); page.drawImage(im, { x: (b.x - marge) * Q, y: H - (b.y + b.h + marge - haut) * Q, width: (b.w + 2 * marge) * Q, height: (b.h + 2 * marge) * Q, opacity: e.o ?? 1 }) };
      if (e.k === 'txt') {
        const l = (await mots(n0.querySelector('.txt'))).map(m => ({ ...m, o: m.o * (e.o ?? 1), lien: e.lien })); if (l.some(m => m.fx || m.plein[3])) await calque(x => avant(l, (m, f) => { x.save(); f(x); x.restore() }));
        if (e.li) [...n0.querySelectorAll('.txt>div')].forEach((d, i) => { const m = l.find(m => { const r = boite(d.getBoundingClientRect()); return m.y + m.h / 2 > r.y && m.y < r.y + r.h }); if (!m) return; if (e.li === 'coche') { const u = m.fs * Q, x = (m.x - m.fs * 1.1) * Q, y = H - (m.y - haut + m.A * m.fs) * Q, o = { thickness: u * .1, color: L.rgb(...m.c.slice(0, 3)) }; page.drawLine({ start: { x, y: y + u * .3 }, end: { x: x + u * .25, y: y + u * .05 }, ...o }); page.drawLine({ start: { x: x + u * .25, y: y + u * .05 }, end: { x: x + u * .7, y: y + u * .62 }, ...o }) } else { const t = e.li === 'num' ? i + 1 + '.' : '•', w = m.F.font.widthOfTextAtSize(t, m.fs); l.push({ ...m, s: t, x: m.x - m.fs * .45 - w, w, deco: '', fx: '', plein: [0, 0, 0, 0] }) } });
        l.sort((a, b) => Math.abs(a.y - b.y) < 2 ? a.x - b.x : a.y - b.y); ecrire(page, l, haut)
      } else await calque(async x => {
        const q = n0.querySelector('.a').firstElementChild;
        if (e.k === 'img') pose(x, await charger(q.src), b, e.fx, 'milieu');
        else if (e.k === 'deg') degrade(x, e.ref, e.c || '#131113', b);
        else if (e.k === 'mot') { const sp = q.querySelector('span'), g = getComputedStyle(sp), i = await mots(q), r = boite(sp.getBoundingClientRect()), pen = /matrix/.test(g.transform); const m = i[0]; x.translate(b.x + b.w / 2, b.y + b.h / 2); if (pen) x.rotate(-5 * Math.PI / 180); if (rgbOf(g.backgroundColor)[3]) { x.fillStyle = g.backgroundColor; x.beginPath(); const w = pen ? sp.offsetWidth : r.w, h = pen ? sp.offsetHeight : r.h; x.roundRect(-w / 2, -h / 2, w, h, Math.min(h / 2, parseFloat(g.borderRadius) || 0)); x.fill() } if (m) { x.fillStyle = g.color; x.font = `${g.fontWeight} ${g.fontSize} ${g.fontFamily}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(sp.textContent, 0, m.fs * .04) } }
        else if (q) { const c = q.cloneNode(true); for (const i of c.querySelectorAll('image')) { const u = i.getAttribute('href'); if (!u.startsWith('data:')) { const im = await charger(u), cc = C.canvas(im.width, im.height); cc.getContext('2d').drawImage(im, 0, 0); i.setAttribute('href', cc.toDataURL('image/jpeg', .9)) } } const s0 = q.getAttribute('preserveAspectRatio'); c.style.color = getComputedStyle(q).color; if (s0) c.setAttribute('preserveAspectRatio', s0); const r = boite(q.getBoundingClientRect()); pose(x, await svgSeul(c, r.w, r.h), r, e.fx) }
      });
      page.pushOperators(L.popGraphicsState()); n0.style.transform = tr
    }
    return new Blob([await doc.save()], { type: 'application/pdf' })
  } finally { sheet.classList.remove('fige') }
}
/** Les six dégradés de formes.js, sur un canvas. */
function degrade(x, ref, c, b) {
  const v = i => parseInt(c.slice(i, i + 2), 16), a = [v(1), v(3), v(5)], net = `rgb(${a})`, rien = `rgba(${a},0)`, clair = k => `rgb(${a.map(y => Math.round(y * k + 255 * (1 - k)))})`, { w, h } = b;
  x.translate(b.x, b.y); let g, l; const ell = (cx, cy, rx, ry, s) => { x.beginPath(); x.rect(0, 0, w, h); x.clip(); x.translate(cx, cy); x.scale(rx, ry); g = x.createRadialGradient(0, 0, 0, 0, 0, 1); s.forEach(([o, k]) => g.addColorStop(o, k)); x.fillStyle = g; x.fillRect(-cx / rx, -cy / ry, w / rx, h / ry) }, loin = (cx, cy) => Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy));
  if (ref === 'Coin') return ell(0, 0, loin(0, 0), loin(0, 0), [[0, net], [.72, rien], [1, rien]]); if (ref === 'Lumière') { const r = loin(w * .3, h * .25); return ell(w * .3, h * .25, r, r, [[0, clair(.2)], [1, net]]) }
  if (ref === 'Fondu en bas') l = [0, h, 0, 0]; else if (ref === 'Fondu en haut') l = [0, 0, 0, h]; else if (ref === 'Diagonale') { const q = (w + h) / 4; l = [w / 2 - q, h / 2 - q, w / 2 + q, h / 2 + q] } else return ell(w / 2, h / 2, w / 2, h / 2, [[0, net], [1, rien]]);
  g = x.createLinearGradient(...l); g.addColorStop(0, net); g.addColorStop(1, ref === 'Diagonale' ? clair(.25) : rien); x.fillStyle = g; x.fillRect(0, 0, w, h)
}
