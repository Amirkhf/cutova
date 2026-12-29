/**
 * Choix d'une police : recherche, familles, et chaque nom dessiné dans sa police.
 * Les noms sont des tracés déjà prêts (public/app/fonts/noms/), chargés quand ils arrivent à l'écran : la police elle-même n'est chargée qu'une fois choisie.
 */
import * as C from './core.js';
const { h, t, I, ibtn } = C;
const KINDS = () => [['', t('Toutes', 'All')], ['new', t('Récentes', 'Recent')], ['s', t('Modernes', 'Modern')], ['r', t('Classiques', 'Classic')], ['d', t('Titres', 'Display')], ['h', t('Manuscrites', 'Handwritten')], ['m', t('Machine à écrire', 'Typewriter')]];
const plain = s => s.normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g, ''), KEY = 'cutova-fonts';
const recent = () => { try { return JSON.parse(localStorage.getItem(KEY)) || [] } catch { return [] } };
const sheets = {}, sheet = n => sheets[n] ||= fetch(`/app/fonts/noms/${n}.json`).then(r => { if (!r.ok) throw Error(n); return r.json() }).catch(e => { delete sheets[n]; throw e });
let last = { q: '', kind: '', y: 0 };

/** `only` : une seule famille. `full` : seulement les polices qui ont tous les signes d'un document français. `on(clé)` : police choisie. */
export async function openPicker({ value, only, full }, on) {
  const all = (await C.fontList()).filter(f => (!only || f.c === only) && (!full || !f.part)), used = recent(), st = only ? { q: '', kind: '', y: 0 } : last; if (st.kind === 'new' && !used.length) st.kind = '';
  const eye = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { eye.unobserve(e.target); paint(e.target) } }, { rootMargin: '300px' });
  const paint = async b => { const f = b.f; try { const [w, hh, d] = (await sheet(f.c + Math.floor(f.at / C.fontList.per)))[f.at % C.fontList.per]; b.innerHTML = `<svg width="${w / 8}" height="${hh / 8}" viewBox="0 0 ${w} ${hh}" aria-hidden="true"><path d="${d}"/></svg>` } catch { /* le nom reste écrit en texte simple */ } };
  const rows = all.map(f => { const b = h('button', { type: 'button', 'aria-label': f.name, 'aria-pressed': f.k === value, onclick: () => { try { localStorage.setItem(KEY, JSON.stringify([f.k, ...recent().filter(k => k !== f.k)].slice(0, 12))) } catch { } st.y = list.scrollTop; d.close(); on(f.k) } }, f.name); b.f = f; b.id2 = plain(f.name); return b });
  const none = h('p.hint', { hidden: true }, t('Aucune police de ce nom.', 'No font with that name.')), list = h('div.fontl', ...rows, none);
  const sift = () => { const q = plain(st.q); let n = 0; for (const b of rows) { b.hidden = !(b.id2.includes(q) && (!st.kind || (st.kind === 'new' ? used.includes(b.f.k) : b.f.c === st.kind))); if (!b.hidden) n++ } none.hidden = !!n; for (const b of chips.children) b.setAttribute('aria-pressed', b.dataset.k === st.kind) };
  const num = all.length.toLocaleString(C.lang() ? 'en' : 'fr'), find = h('input', { type: 'search', value: st.q, placeholder: t(`Chercher parmi ${num} polices`, `Search ${num} fonts`), 'aria-label': t('Chercher une police', 'Search fonts'), autocomplete: 'off', spellcheck: false, oninput: () => { st.q = find.value; sift(); list.scrollTop = 0 } });
  const chips = h('div.fontk', { role: 'group', 'aria-label': t('Style de police', 'Font style') }, ...(only ? [] : KINDS().filter(([k]) => k !== 'new' || used.length)).map(([k, l]) => h('button', { type: 'button', 'data-k': k, onclick: () => { st.kind = k; sift(); list.scrollTop = 0 } }, l)));
  const d = h('dialog.fontd', { 'aria-label': t('Choisir une police', 'Choose a font') }, h('div.fonth', h('h2', t('Police', 'Font')), ibtn(I.x, t('Fermer', 'Close'), () => d.close())), find, chips, list);
  // les raccourcis de l'outil (Suppr, flèches) ne doivent pas agir derrière la liste
  d.onkeydown = e => e.stopPropagation(); d.onclick = e => { if (e.target === d) d.close() }; d.onclose = () => { eye.disconnect(); d.remove() };
  document.body.append(d); d.showModal(); sift(); list.scrollTop = st.y; rows.forEach(b => eye.observe(b)); if (matchMedia('(pointer:fine)').matches) find.focus(); else list.focus();
}
