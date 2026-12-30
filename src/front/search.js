/** Recherche d'outils et de modèles, ouverte par la loupe de l'en-tête : les réponses sont les vignettes du site. */
import { esc, FIND, img, nm, tool, TOOLS, url } from './views.js';
import { PAGE } from './templates/page-url.js';
const KEY = 'cutova-outils', START = ['remove-background', 'resume-builder', 'sign-pdf', 'compress-image', 'poster-maker', 'video-editor'];
const recent = () => { try { return JSON.parse(localStorage.getItem(KEY)).filter(tool).slice(0, 6) } catch { return [] } };
/** Outil ouvert : il reste en tête de la recherche, sur cet appareil. */
export const seen = k => { try { localStorage.setItem(KEY, JSON.stringify([k, ...recent().filter(x => x !== k)].slice(0, 6))) } catch { /* navigation privée */ } };

// Mots du quotidien absents des noms d'outils.
const PLUS = { 'remove-background': 'enlever retirer effacer couper arriere plan vinted leboncoin boutique fond blanc detourer png sticker white shop', 'compress-image': '200 ko impots formulaire site leger lourd kb', 'compress-pdf': 'trop lourd leger mail email', 'merge-pdf': 'dossier location pieces assembler joindre combine', 'sign-pdf': 'bail devis contrat signature lease', 'resume-builder': 'cv emploi stage alternance job', 'add-text-to-photo': 'vinted prix etiquette promo', 'compress-video': 'whatsapp discord leger lourd', 'qr-code-generator': 'restaurant menu wifi lien', 'vertical-video': 'reels shorts tiktok', 'protect-pdf': 'carte identite mot de passe', 'jpg-to-pdf': 'scanner justificatif', 'pdf-to-word': 'modifier texte docx', 'extract-audio': 'mp3 musique', 'teleprompter': 'prompteur filmer camera discours script selfie', 'job-tracker': 'candidature relance emploi stage alternance offre tableau suivi', 'remove-silences': 'blanc pause podcast vlog face camera jump cut', 'photo-measurements': 'dimensions cotes cm vinted leboncoin meuble taille', 'coloring-page': 'coloriage dessin enfant cahier imprimer coloring', 'invitation-maker': 'anniversaire mariage naissance', 'blur-photo': 'cacher visage plaque', 'edit-pdf': 'remplir formulaire', 'upscale-image': 'qualite hd nette', 'profile-photo': 'identite portrait' };
const plain = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe'), STOP = new Set('un une des de du le la les en pour mon ma mes sur a et l d the an to of my for je veux faire'.split(' '));
// Une lettre en trop, en moins, changée ou inversée.
const near = (a, b) => { if (a.length < 4 || Math.abs(a.length - b.length) > 1) return false; let i = 0, j = 0, e = 0; while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue } if (++e > 1) return false; if (a[i] === b[j + 1] && a[i + 1] === b[j]) { i += 2; j += 2 } else if (a.length > b.length) i++; else if (a.length < b.length) j++; else { i++; j++ } } return true };
let hay; const ready = L => hay?.L === L ? hay : import('../catalog.ts').then(({ TOOLS: T }) => { const l = L ? 'en' : 'fr'; hay = new Map(T.filter(x => tool(x.en.slug)).map(x => { const k = x.en.slug; return [k, [plain(`${nm(tool(k), L)} ${x[l].name}`), plain(`${x[l].keys} ${x[l].title} ${PLUS[k] || ''}`)].map(s => s.split(/[^a-z0-9]+/).filter(Boolean))] })); hay.L = L; return hay });
/** Outils qui correspondent, du plus proche au moins proche. */
export async function search(q, L) {
  const w = plain(q).split(/[^a-z0-9]+/).filter((x, _, l) => x && !STOP.has(x) && (x.length > 1 || l.length === 1)), H = await ready(L); if (!w.length) return [];
  return TOOLS.map(t => { const [a, b] = H.get(t[3]) || [[], []]; let s = 0, n = 0; for (const x of w) { const r = x.length > 4 ? x.replace(/(ers?|ez|es|e|s)$/, '') : x, p = a.includes(x) ? 6 : a.some(y => y.startsWith(x)) ? 5 : r.length > 2 && a.some(y => y.startsWith(r)) ? 4 : b.some(y => y.startsWith(x)) ? 3 : r.length > 3 && b.some(y => y.startsWith(r)) ? 2 : [...a, ...b].some(y => near(x, y)) ? 1 : 0; if (p) { s += p; n++ } } return [s, t, n] }).filter((x, _, l) => x[2] && x[2] === Math.max(...l.map(y => y[2]))).sort((a, b) => b[0] - a[0]).map(x => x[1]);
}
const tile = (t, L) => `<a href="${url(t, L)}" data-s="${t[3]}"><span class="im">${img(t[3], L, 0)}</span>${nm(t, L)}</a>`;
const block = (h, l, L) => l.length ? `<p class="s-t">${h}</p><div class="s-g">${l.map(t => tile(t, L)).join('')}</div>` : '';
const start = L => { const r = recent(); return block(L ? 'Your latest tools' : 'Vos derniers outils', r.map(tool), L) + block(L ? 'To get started' : 'Pour commencer', START.filter(k => !r.includes(k)).map(tool), L) };
export const panel = L => `<div class="w"><div class="m-card s-card"><label class="g-q">${FIND}<input type="search" autocomplete="off" enterkeyhint="go" placeholder="${L ? 'What do you want to do?' : 'Que voulez-vous faire ?'}" aria-label="${L ? 'Search tools and templates' : 'Chercher un outil ou un modèle'}"></label><div class="s-out" aria-live="polite">${start(L)}</div></div></div>`;
export function initFind(root, L) {
  const i = root.querySelector('input'), out = root.querySelector('.s-out'); let n = 0; i.focus({ preventScroll: true });
  i.oninput = async () => {
    const me = ++n, q = i.value.trim(); if (!q) { out.innerHTML = start(L); return }
    const [l, { LIST, match, thumb, TYPES, words }, { useUrl }] = await Promise.all([search(q, L), import('./templates/list.js'), import('./templates/page.js')]); if (me !== n) return;
    const m = q.length > 1 ? LIST.filter(x => match(words(x), q)) : [];
    out.innerHTML = (l.length || m.length ? block(L ? 'Tools' : 'Outils', l.slice(0, 12), L) : `<p class="s-no">${L ? `Nothing matches “${esc(q)}”.` : `Rien ne correspond à « ${esc(q)} ».`}</p>` + block(L ? 'To get started' : 'Pour commencer', START.map(tool), L))
      + (m.length ? `<p class="s-t">${L ? 'Templates' : 'Modèles'}<a href="${PAGE[L]}?q=${encodeURIComponent(q)}">${L ? `See all ${m.length}` : m.length > 1 ? `Voir les ${m.length}` : 'Voir'}</a></p><div class="s-g">${m.slice(0, 6).map(x => `<a href="${esc(useUrl(x.type, x.id, L))}"><span class="s-m"><img src="${thumb(x.type, x.id, L)}" width="${TYPES[x.type].w}" height="${TYPES[x.type].h}" alt=""></span>${esc(x.n[L])}</a>`).join('')}</div>` : '');
    root.scrollTop = out.parentNode.scrollTop = 0;
  };
  // Entrée ouvre la première réponse ; les flèches passent d'une vignette à l'autre.
  root.onkeydown = e => {
    const a = [...out.querySelectorAll('a')], at = a.indexOf(document.activeElement);
    if (e.key === 'Enter' && e.target === i) { e.preventDefault(); if (i.value.trim()) a[0]?.click() }
    else if (e.key === 'ArrowDown' && e.target === i) { e.preventDefault(); a[0]?.focus() }
    else if (at >= 0 && /^Arrow(Left|Right|Up|Down)$/.test(e.key)) { e.preventDefault(); const c = getComputedStyle(a[at].parentNode).gridTemplateColumns.split(' ').length, to = at + { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -c, ArrowDown: c }[e.key]; to < 0 ? i.focus() : a[to]?.focus() }
  };
}
