/** Pièces de l'éditeur de CV : réglages d'un texte ou d'un bloc, effets, et dessin des éléments posés sur la page. */
import { DEGRADES, flecheSvg, FORMANIM, formeDe, formeSvg, grapheSvg, icSvg, illSvg, ligneSvg, MOTS } from './formes.js';
export const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const lum = c => { const n = parseInt(c.slice(1), 16), f = v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; return .2126 * f(n >> 16) + .7152 * f(n >> 8 & 255) + .0722 * f(n & 255) };
export const clair = c => lum(c) > .8;
/** Images de la personne : clé courte vers données, pour que l'historique ne copie pas les photos. */
export const IMG = {}, src = i => IMG[i] || i;
/* Blocs que l'on déplace : décalage et taille gardés pour chaque modèle */
export const BLOCS = { name: 1, ti: 1, ct: 1, ph: 1 };
/* clé : bloc (name), rubrique (exp), titre de rubrique (h:exp) ou texte (p:exp.0.r) */
export const blocSel = b => BLOCS[b] ? `[data-b="${b}"]` : (b.startsWith('p:') ? `[data-p="${b.slice(2)}"]` : b.startsWith('h:') ? `[data-h="${b.slice(2)}"]` : `[data-s="${b}"]`);
export const BOUGE = { flotte: '2.6s ease-in-out infinite', bat: '1.2s ease-in-out infinite', tourne: '7s linear infinite', salue: '1.6s ease-in-out infinite', rebond: '1.1s cubic-bezier(.3,0,.5,1) infinite alternate', cligne: '1.5s ease-in-out infinite' };
export const EFFETS = { '': 'Aucun', ombre: 'Ombre', contour: 'Contour', echo: 'Écho', neon: 'Lueur', fluo: 'Surligné' }, EFFETS2 = { '': 'Aucun', ombre: 'Ombre', neon: 'Lueur', gris: 'Noir et blanc', sepia: 'Sépia' };
export const fxTexte = x => ({ ombre: 'text-shadow:.05em .06em .09em #0006', contour: '-webkit-text-fill-color:transparent;-webkit-text-stroke:.035em currentColor', echo: 'text-shadow:.06em .05em 0 color-mix(in srgb,currentColor 42%,transparent),.12em .1em 0 color-mix(in srgb,currentColor 18%,transparent)', neon: 'text-shadow:0 0 .12em color-mix(in srgb,currentColor 70%,transparent),0 0 .4em color-mix(in srgb,currentColor 55%,transparent)', fluo: 'background:color-mix(in srgb,currentColor 20%,transparent);box-shadow:0 0 0 .12em color-mix(in srgb,currentColor 20%,transparent)' })[x] || '';
export const fxObjet = x => ({ ombre: 'filter:drop-shadow(0 6px 8px #0006)', neon: 'filter:drop-shadow(0 0 9px #f2c14ecc)', gris: 'filter:grayscale(1)', sepia: 'filter:sepia(.85)' })[x] || '';
/* mise en forme d'un texte, la même pour un texte ajouté et pour un texte du CV */
export const forme = (p, X = '') => [p.f && `font-family:"Cu${p.f}",sans-serif${X}`, p.c && `color:${p.c}${X}`, p.s && `font-size:${+p.s}px${X}`, p.b != null && `font-weight:${p.b ? 700 : 400}${X}`, p.i != null && `font-style:${p.i ? 'italic' : 'normal'}${X}`, (p.u || p.st) && `text-decoration:${p.u ? 'underline ' : ''}${p.st ? 'line-through' : ''}${X}`, p.cas != null && `text-transform:${p.cas ? 'uppercase' : 'none'}${X}`, p.ls != null && `letter-spacing:${+p.ls}em${X}`, p.lh && `line-height:${+p.lh}${X}`].filter(Boolean).join(';');
export const PUCES = { '': 'Aucune', puce: 'Puces', num: 'Numéros', coche: 'Coches' };
/** Règles CSS des réglages d'un modèle (déplacé, coloré, agrandi…). Un texte est en ligne : `translate` n'agirait pas dessus. Pendant la mise en pages (`mesure`), chacun reprend sa place : déplacer un texte ne réduit pas les autres. */
export const places = m => Object.entries(m || {}).map(([b, p]) => {
  const s = `#sheet .pg ${blocSel(b)}`, sec = !BLOCS[b] && !b.includes(':'), im = b === 'ph', t = forme(p, '!important'), in_ = b.startsWith('p:');
  return `${p.x || p.y ? `#sheet:not(.mesure) .pg ${blocSel(b)}{${in_ ? `position:relative;left:${+p.x || 0}px;top:${+p.y || 0}px` : `translate:${+p.x || 0}px ${+p.y || 0}px`};z-index:2}` : ''}${s}{${sec && p.k ? `zoom:${+p.k};` : ''}${p.o != null ? `opacity:${+p.o};` : ''}${in_ && p.al ? 'display:block;' : ''}${p.an ? `animation:${p.an} ${BOUGE[p.an]};${in_ && !p.al ? 'display:inline-block;' : ''}` : ''}${im ? fxObjet(p.fx) : ''}}`
    + (p.al ? `${s},${s} *{text-align:${p.al}!important}` : '') + (t ? `${s},${s} *{${t}}` : '') + (p.fx && !im ? `${b.includes(':') ? s : s + ' [data-p]'}{${fxTexte(p.fx)}}` : '')
}).join('');
/** Puces, numéros ou coches d'une rubrique : posés devant chaque ligne. */
export function puces(pg, m) {
  for (const [b, p] of Object.entries(m || {})) if (p.li != null && !b.includes(':')) for (const s of pg.querySelectorAll(`[data-s="${b}"]`)) {
    let n = 0; s.querySelectorAll('.mk').forEach(x => x.remove()); s.querySelectorAll('.li1').forEach(x => { x.style.paddingLeft = 0 });
    for (const x of s.querySelectorAll('[data-p]')) {
      if (!/^\w+\.\d+(\.l\.\d+)?$/.test(x.dataset.p) || !p.li) continue; if (/\.l\.0$/.test(x.dataset.p)) n = 0; n++;
      const i = document.createElement('span'); i.className = 'pu';
      if (p.li === 'coche') { i.innerHTML = '<svg class="dr1" viewBox="0 0 24 24" width="11" height="11"><path d="M3 13l6 6L21 5" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'; i.append(' ') } else i.textContent = p.li === 'num' ? n + '. ' : '• ';
      x.before(i)
    }
  }
}
let uid = 0;
/** Le dessin d'un élément posé sur la page (ou de sa vignette). */
export function dessin(e) {
  const c = e.c || '#131113';
  switch (e.k) {
    case 'forme': return formeSvg(formeDe[e.ref] ? e.ref : 'Rond', c);
    case 'ligne': return ligneSvg(e.ref, e.w || 200, c);
    case 'icone': return icSvg(e.ref, c);
    case 'ill': return illSvg(e.ref);
    case 'graphe': return grapheSvg(e.ref, e.v ?? 80, c);
    case 'deg': return `<div class="fill" style="background:${(DEGRADES[e.ref] || DEGRADES.Halo)(c)}"></div>`;
    case 'cadre': { const i = 'k' + ++uid, f = formeDe[e.ref] || formeDe.Rond; return `<svg viewBox="0 0 100 100"><clipPath id="${i}"><path d="${f.d}"/></clipPath><image href="${esc(src(e.img || 'moi'))}" width="100" height="125" y="${e.img ? -12 : -4}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${i})"/></svg>` }
    case 'img': return `<img src="${esc(src(e.ref))}" alt="" draggable="false">`;
    case 'fleche': return flecheSvg(e.ref, c);
    case 'fanim': return (FORMANIM[e.ref] || FORMANIM.Orbite)(c);
    case 'mot': return `<div class="mot ${MOTS[e.ref]}" style="font-size:${(e.w || 180) / 7}px"><span>${esc(e.ref)}</span></div>`;
    case 'txt': return `<div class="txt ${e.li ? 'l-' + e.li : ''}" data-t spellcheck="false" style="${forme({ ls: 0, lh: 1.2, b: 0, ...e, u: 0, st: 0 }).replace(/"/g, "'")};text-align:${e.al || 'left'}">${String(e.t).split('\n').map(l => `<div><span style="${e.u || e.st ? `text-decoration:${e.u ? 'underline ' : ''}${e.st ? 'line-through' : ''};` : ''}${fxTexte(e.fx)}">${esc(l) || '<br>'}</span></div>`).join('')}</div>`;
  }
}
