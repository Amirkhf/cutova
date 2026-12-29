/** Page « Tous les modèles » : recherche, type et style. Le choix reste dans l'adresse, pour être partagé ou retrouvé au retour. */
import { L } from '../chrome.js';
import { LIST, match, ofType, STYLES, thumb, TYPES, words } from './list.js';
import { altOf, count, MIXED, useUrl } from './page.js';
export function initGallery() {
  const $ = i => document.getElementById(i), grid = $('grid'), q = $('q'), p = new URLSearchParams(location.search), key = m => `${m.type}/${m.id}`;
  const node = new Map([...grid.children].map(a => [a.dataset.m, a])), hay = new Map(LIST.map(m => [m, words(m)]));
  let type = TYPES[p.get('type')] ? p.get('type') : '', style = STYLES[p.get('style')] ? p.get('style') : ''; q.value = p.get('q') || '';
  const ok = (m, ty, st) => (!ty || m.types.includes(ty)) && (!st || m.st.includes(st)) && match(hay.get(m), q.value);
  const draw = () => {
    const l = (type ? ofType(type) : MIXED).filter(m => ok(m, type, style));
    grid.replaceChildren(...l.map(m => { const a = node.get(key(m)), k = type || m.type, im = a.querySelector('img'), src = thumb(k, m.id, L); a.href = useUrl(k, m.id, L); if (im.getAttribute('src') !== src) { im.width = TYPES[k].w; im.height = TYPES[k].h; im.src = src; im.alt = altOf(k, m, L); a.querySelector('small').textContent = TYPES[k].n[L] } return a }));
    if (type) grid.dataset.t = type; else delete grid.dataset.t; $('n').textContent = count(l.length, L); $('none').hidden = l.length > 0;
    for (const [id, v, test] of [['types', type, x => LIST.some(m => ok(m, x, style))], ['styles', style, x => LIST.some(m => ok(m, type, x))]]) for (const b of $(id).children) { b.setAttribute('aria-pressed', b.dataset.v === v); b.disabled = b.dataset.v !== v && !test(b.dataset.v) && !!b.dataset.v }
    const u = new URL(location.href); for (const [k, v] of [['type', type], ['style', style], ['q', q.value.trim()]]) v ? u.searchParams.set(k, v) : u.searchParams.delete(k); history.replaceState(null, '', u);
  };
  const pick = (id, set) => { $(id).onclick = e => { const b = e.target.closest('button'); if (!b) return; set(b.dataset.v); draw() }; $(id).querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' }) };
  let wait; q.oninput = () => { clearTimeout(wait); wait = setTimeout(draw, 120) }; $('reset').onclick = () => { type = style = q.value = ''; draw(); q.focus() };
  draw(); pick('types', v => type = v); pick('styles', v => style = v);
}
