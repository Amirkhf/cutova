// Socle commun des outils : interface, fichiers, téléchargement, mémoire du labo.
import { tool as toolOf, url as toolUrl, nm as toolName } from './views.js';
import { track } from '../core/analytics/analytics.ts';
import { FORMATS, pageOf } from '../core/analytics/schema.ts';
import { choices } from './suite-list.js';
import { messageTime } from '../core/prefs.ts';
export const lang = () => document.documentElement.lang === 'en' ? 1 : 0;
export const t = (fr, en) => lang() ? en : fr;
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* h('div.class', {props}, ...enfants) : petit constructeur DOM */
export function h(tag, props, ...kids) {
  if (props && (props.nodeType || typeof props !== 'object' || Array.isArray(props))) { kids.unshift(props); props = null }
  const [name, ...cls] = tag.split('.');
  // La CSP bloque les <style> posés par script : les règles passent par une feuille construite.
  if (name === 'style') { const s = new CSSStyleSheet(); s.replaceSync(kids.join('')); document.adoptedStyleSheets.push(s); return document.createComment('style') }
  const e = document.createElement(name || 'div');
  if (cls.length) e.className = cls.join(' ');
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null) continue;
    if (k === 'style' && typeof v === 'object') for (const [a, b] of Object.entries(v)) a.startsWith('--') ? e.style.setProperty(a, b) : e.style[a] = b;
    else if (k === 'html') e.innerHTML = v;
    else if (k.startsWith('on') || k in e && !k.startsWith('aria') && k !== 'list') e[k] = v;
    else e.setAttribute(k, v);
  }
  e.append(...kids.flat(9).filter(x => x != null && x !== false));
  return e;
}
export const icon = d => `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const I = {
  u: '<path d="M12 19V5M6 11l6-6 6 6"/>', d: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  up: '<path d="M12 16V4M7 9l5-5 5 5M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>', down: '<path d="M12 4v12M7 11l5 5 5-5M4 20h16"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>', left: '<path d="m15 5-7 7 7 7"/>', right: '<path d="m9 5 7 7-7 7"/>', rot: '<path d="M20 11a8 8 0 1 0-2.300 6M20 5v6h-6"/>',
  undo: '<path d="M4 10h10a6 6 0 0 1 0 12h-3M4 10l5-5M4 10l5 5"/>', redo: '<path d="M20 10H10a6 6 0 0 0 0 12h3M20 10l-5-5M20 10l-5 5"/>', trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  play: '<path d="M7 4v16l13-8Z"/>', pause: '<path d="M8 5v14M16 5v14"/>', plus: '<path d="M12 5v14M5 12h14"/>', copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>', cut: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4 8.500 15.500M20 20 8.500 8.500"/>'
};
export const ibtn = (d, label, onclick, cls = '') => h('button.ib' + cls, { type: 'button', html: icon(d), title: label, 'aria-label': label, onclick });
export const btn = (label, onclick, cls = '') => h('button.pill' + cls, { type: 'button', onclick }, label);

/* ---- champs ---- */
let uid = 0;
const field = (label, input, extra) => { input.id ||= 'f' + ++uid; return h('div.fld', h('label', { htmlFor: input.id }, label, extra), input) };
export function range(label, o, on) {
  const out = h('output'), show = () => out.textContent = o.fmt ? o.fmt(+i.value) : i.value + (o.unit || '');
  const i = h('input', { type: 'range', min: o.min, max: o.max, step: o.step || 1 }); i.value = o.value; show();
  i.oninput = () => { show(); on?.(+i.value, false) }; i.onchange = () => on?.(+i.value, true);
  const f = field(label, i, out); f.input = i; f.set = v => { i.value = v; show() }; return f;
}
export function select(label, opts, value, on) {
  const i = h('select', opts.map(([v, l]) => h('option', { value: v }, l))); i.value = value; i.onchange = () => on?.(i.value);
  const f = field(label, i); f.input = i; return f;
}
/** Bouton qui ouvre la liste des polices. `on(clé)` arrive une fois la police chargée. `o` : options de openPicker. */
export function fontField(label, value, on, o = {}) {
  const b = h('button.fontb', { type: 'button', 'aria-haspopup': 'dialog', onclick: async () => {
    try { await (await import('./font-picker.js')).openPicker({ value, ...o }, async v => { b.classList.add('wait'); try { await needFonts([v]); f.set(v); await on(v) } catch (e) { fail(e) } b.classList.remove('wait') }) } catch (e) { fail(e) }
  } }), f = field(label, b); f.input = b;
  f.set = v => { value = v; const n = fontName(v); b.textContent = n; b.title = n; b.setAttribute('aria-label', `${t('Police', 'Font')} : ${n}`); if (v && !isFont(v)) fontList().then(() => { if (value === v && isFont(v)) f.set(v) }, () => { }) }; f.set(value); return f;
}
export function text(label, value, on, o = {}) {
  const i = h(o.rows ? 'textarea' : 'input', { placeholder: o.ph || '', rows: o.rows, autocomplete: o.type === 'password' ? 'new-password' : 'off', spellcheck: false });
  if (!o.rows) i.type = o.type || 'text'; if (o.min != null) i.min = o.min; if (o.step) i.step = o.step; if (o.mode) i.inputMode = o.mode;
  i.value = value ?? ''; i.oninput = () => on?.(o.type === 'number' ? +i.value : i.value);
  const f = field(label, i); f.input = i; return f;
}
export function seg(label, opts, value, on) {
  const row = h('div.seg', { role: 'group', 'aria-label': label });
  const set = v => { value = v; for (const b of row.children) b.setAttribute('aria-pressed', b.dataset.v === String(v)) };
  row.append(...opts.map(([v, l]) => h('button', { type: 'button', onclick: () => { set(v); on?.(v) }, 'data-v': v }, l))); set(value);
  const f = h('div.fld', h('span.lb', label), row); f.set = set; return f;
}
export const PAL = ['#131113', '#fefefb', '#8f9b7e', '#e7eacb', '#2545f0', '#c8261b', '#f2b632', '#0b6b4f'];
export function color(label, value, on, list = PAL, none) {
  const row = h('div.sw'), set = v => { value = v; for (const b of row.querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.v === v) };
  const pick = h('input', { type: 'color', title: t('Autre couleur', 'Other colour'), 'aria-label': t('Autre couleur', 'Other colour') }); pick.value = /^#[0-9a-f]{6}$/i.test(value) ? value : '#8f9b7e';
  pick.oninput = () => { set(pick.value); on?.(pick.value) };
  if (none) row.append(h('button.none', { type: 'button', 'data-v': none, title: t('Transparent', 'Transparent'), 'aria-label': t('Transparent', 'Transparent'), onclick: () => { set(none); on?.(none) } }));
  row.append(...list.map(c => h('button', { type: 'button', 'data-v': c, 'aria-label': c, style: { background: c }, onclick: () => { set(c); on?.(c) } })), pick); set(value);
  const f = h('div.fld', h('span.lb', label), row); f.set = v => { set(v); if (/^#[0-9a-f]{6}$/i.test(v)) pick.value = v }; return f;
}
export function check(label, value, on) {
  const i = h('input', { type: 'checkbox' }); i.checked = value; i.onchange = () => on?.(i.checked); const f = h('label.chkb', i, h('span', label)); f.input = i; return f;
}
export const group = (title, ...kids) => h('section.grp', title && h('h3', title), ...kids);

/* ---- fichiers ---- */
export function pick(accept, multiple) {
  return new Promise(r => { const i = h('input', { type: 'file', accept, multiple: !!multiple }); i.style.display = 'none'; document.body.append(i); i.onchange = () => { r([...i.files]); i.remove() }; i.oncancel = () => { r([]); i.remove() }; i.click() });
}
export const okType = (f, accept) => !accept || accept.split(',').some(a => (a = a.trim().toLowerCase()).startsWith('.') ? f.name.toLowerCase().endsWith(a) : a.endsWith('/*') ? f.type.startsWith(a.slice(0, -1)) : f.type === a);
export function dropzone(o, on) {
  const take = fs => { const ok = fs.filter(f => okType(f, o.accept)); if (!ok.length) { if (fs.length) toast(t('Ce type de fichier ne va pas ici.', 'This file type does not fit here.')); return } on(o.multiple ? ok : ok.slice(0, 1)) }, mine = fs => { relay.via = []; take(fs) };
  const z = h('div.drop', h('div.dropin', h('span', { html: icon(I.up).replace(/22/g, '44') }), h('h2', o.title || t('Déposez votre fichier', 'Drop your file')),
    h('div.row', btn(o.multiple ? t('Choisir des fichiers', 'Choose files') : t('Choisir un fichier', 'Choose a file'), async () => mine(await pick(o.accept, o.multiple))),
      o.sample && btn(t('Essayer un exemple', 'Try an example'), async e => { e.target.disabled = true; try { relay.via = []; on(await o.sample()) } catch (x) { fail(x) } e.target.disabled = false }, '.alt'))));
  z.ondragover = e => { e.preventDefault(); z.classList.add('over') }; z.ondragleave = () => z.classList.remove('over');
  z.ondrop = e => { e.preventDefault(); z.classList.remove('over'); mine([...e.dataTransfer.files]) };
  z.take = take; return z;
}
/* Coller une image (Ctrl+V) ou lâcher un fichier n'importe où : il va dans la zone de dépôt, ou s'ajoute à l'outil ouvert (`ws.take`).
   Sans cela, un fichier lâché à côté remplace la page et le travail en cours est perdu. */
const taker = () => document.querySelector('#tool .drop')?.take || document.querySelector('#tool .ws')?.take;
const carries = e => [...e.dataTransfer?.types || []].includes('Files');
addEventListener('dragover', e => { if (carries(e)) e.preventDefault() });
addEventListener('drop', e => { if (e.defaultPrevented || !carries(e)) return; e.preventDefault(); taker()?.([...e.dataTransfer.files]) });
addEventListener('paste', e => { if (e.defaultPrevented || e.target.closest?.('input,textarea,[contenteditable]')) return; const fs = [...e.clipboardData?.files || []]; if (fs.length && taker()) { e.preventDefault(); taker()(fs) } });
export const sample = n => async () => [new File([await (await fetch('/app/samples/' + n)).blob()], n)].map(f => new File([f], n, { type: n.endsWith('webp') ? 'image/webp' : n.endsWith('mp4') ? 'video/mp4' : f.type }));
export const base = n => n.replace(/\.[^.]+$/, '');
export const size = n => { const u = lang() ? ['B', 'KB', 'MB'] : ['o', 'Ko', 'Mo']; let i = 0; while (n >= 1024 && i < 2) { n /= 1024; i++ } return n.toLocaleString(lang() ? 'en' : 'fr', { maximumFractionDigits: i > 1 || n < 10 ? 1 : 0 }) + ' ' + u[i] };

/* ---- images ---- */
export const canvas = (w, hh) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(hh)); return c };
const MAXPX = matchMedia('(pointer:coarse)').matches ? 12e6 : 40e6;
export async function toCanvas(src, maxSide) {
  let b; try { b = await createImageBitmap(src, { imageOrientation: 'from-image' }) } catch { // SVG et formats que createImageBitmap refuse
    const u = URL.createObjectURL(src), im = new Image(); im.src = u; try { await im.decode() } catch { URL.revokeObjectURL(u); if (/hei[cf]/i.test(src.type + src.name)) throw Error(t('Les photos HEIC ne s’ouvrent que dans Safari. Sur iPhone : Réglages, Appareil photo, Formats, « Le plus compatible ».', 'HEIC photos only open in Safari. On iPhone: Settings, Camera, Formats, “Most Compatible”.')); throw Error(t('Image illisible par ce navigateur. Essayez en JPG ou PNG.', 'This browser cannot read this image. Try JPG or PNG.')) } b = im; b.w = im.naturalWidth || 1000; b.h2 = im.naturalHeight || 1000; URL.revokeObjectURL(u)
  }
  const w = b.w || b.width, hh = b.h2 || b.height; let k = Math.min(1, Math.sqrt(MAXPX / (w * hh))); if (maxSide) k = Math.min(k, maxSide / Math.max(w, hh));
  const c = canvas(w * k, hh * k), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(b, 0, 0, c.width, c.height); b.close?.(); return c;
}
export const scaled = (c, w, hh) => { const o = canvas(w, hh); const x = o.getContext('2d'); let s = c; while (s.width > w * 2.2 && s.height > hh * 2.2) { const m = canvas(s.width / 2, s.height / 2); const y = m.getContext('2d'); y.imageSmoothingQuality = 'high'; y.drawImage(s, 0, 0, m.width, m.height); s = m } x.imageSmoothingQuality = 'high'; x.drawImage(s, 0, 0, o.width, o.height); return o };
export const fit = (c, m) => { const k = Math.min(1, m / Math.max(c.width, c.height)); return k === 1 ? c : scaled(c, c.width * k, c.height * k) };
export const flat = (c, bg = '#fff') => { const o = canvas(c.width, c.height), x = o.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, o.width, o.height); x.drawImage(c, 0, 0); return o };
export const toBlob = (c, type = 'image/png', q) => new Promise((r, j) => (type === 'image/jpeg' ? flat(c) : c).toBlob(b => b ? r(b) : j(Error(t('Image trop grande pour ce navigateur.', 'Image too large for this browser.'))), type, q));
/** Safari sait lire le WebP, pas l'écrire : il rend un PNG sans prévenir. Le format n'est alors pas proposé. */
let webp; export const canWebp = () => webp ??= canvas(1, 1).toDataURL('image/webp').startsWith('data:image/webp');
export const EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };

/* ---- bibliothèques à la demande ---- */
const libs = {};
export const lib = n => libs[n] ||= new Promise((r, j) => { const s = document.createElement('script'); s.src = '/app/lib/' + n; s.onload = r; s.onerror = () => { delete libs[n]; j(Error(t('Chargement impossible. Vérifiez la connexion.', 'Loading failed. Check your connection.'))) }; document.head.append(s) });
export const FONTS = { Schibsted: [400, 700, 900], Poppins: [400, 700], Playfair: [400, 700], Lora: [400, 700], Anton: [400], Pacifico: [400] };
const fonts = {}, more = new Set();
/** `Lora-700` : les polices du catalogue sont dans `g/`. */
export const fontBytes = n => fonts[n] ||= fetch(`/app/fonts/${more.has(n.split('-')[0]) ? 'g/' : ''}${n}.ttf`).then(r => { if (!r.ok) throw Error(t('Police introuvable. Vérifiez la connexion.', 'Font not found. Check your connection.')); return r.arrayBuffer() }).catch(e => { delete fonts[n]; throw e });
/** Polices des modèles : chargées seulement quand un modèle, un projet ou la liste des polices les demande (needFonts). `i` : italique. */
export const FONTS_PLUS = { Archivo: ['400', '800'], Barlow: ['400', '700', '900i'], Bebas: ['400'], Bowlby: ['400'], Bricolage: ['400', '700', '800'], Caveat: ['700'], Cormorant: ['400', '700', '400i'], DMMono: ['400', '700'], DMSans: ['400', '700', '400i'], DMSerif: ['400', '400i'], Fraunces: ['400', '700', '900', '400i'], Garamond: ['400', '700', '400i'], GreatVibes: ['400'], Instrument: ['400', '400i'], Jost: ['400', '700', '400i'], Lato: ['400', '700', '400i'], Limelight: ['400'], Manrope: ['400', '700'], Marcellus: ['400'], Monoton: ['400'], Montserrat: ['400', '700', '400i'], Oswald: ['400', '700'], Poiret: ['400'], Shrikhand: ['400'], SourceSerif: ['400', '700', '400i'], SpaceGrotesk: ['400', '700'], Syne: ['700', '800'], Unbounded: ['400', '800'] };
export const FONT_NAMES = { Barlow: 'Barlow Condensed', Bebas: 'Bebas Neue', Bowlby: 'Bowlby One', Bricolage: 'Bricolage Grotesque', Cormorant: 'Cormorant Garamond', DMMono: 'DM Mono', DMSans: 'DM Sans', DMSerif: 'DM Serif Display', Garamond: 'EB Garamond', GreatVibes: 'Great Vibes', Instrument: 'Instrument Serif', Playfair: 'Playfair Display', Poiret: 'Poiret One', Schibsted: 'Schibsted Grotesk', SourceSerif: 'Source Serif 4', SpaceGrotesk: 'Space Grotesk' };
/** Tout le catalogue (fonts-list.js), lu seulement quand on ouvre la liste ou qu'une création s'en sert. Complète FONTS_PLUS et FONT_NAMES. */
let listing; export const fontList = () => listing ||= import('./fonts-list.js').then(({ LIST, PER }) => {
  const n = {}; fontList.per = PER;
  return LIST.split('\n').map(l => { const [name, key, c, w] = l.split('|'), k = key || name.replace(/\W/g, ''), at = n[c[0]] = (n[c[0]] ?? -1) + 1; FONT_NAMES[k] = name; if (w) { FONTS_PLUS[k] = w.split(','); more.add(k) } return { k, name, c: c[0], part: c.length > 1, at } });
}).catch(e => { listing = null; throw e });
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
export const isFont = f => own(FONTS, f) || own(FONTS_PLUS, f);
export const fontName = f => own(FONT_NAMES, f) ? FONT_NAMES[f] : f;
/** Graisses droites d'une police, en nombres. */
const upright = f => (own(FONTS, f) ? FONTS[f] : own(FONTS_PLUS, f) ? FONTS_PLUS[f] : [400]).filter(w => !String(w).endsWith('i')).map(Number);
/** La police a un vrai gras. */
export const hasBold = f => upright(f).some(w => w > 500);
/** Fichier du texte normal ou gras : « Lora-700 ». */
export const fontFile = (f, bold) => { const w = upright(f), b = w.filter(x => x > 500); return `${f}-${bold && b.length ? b.includes(700) ? 700 : b.at(-1) : w.includes(400) ? 400 : w[0]}` };
const plus = {}, plusOk = new Set(Object.keys(FONTS));
export const hasFont = f => plusOk.has(f) || !FONTS_PLUS[f];
/** Polices nommées, ou trouvées dans un dessin enregistré (texte JSON : « CuSyne »). */
export const needFonts = async l => { const a = [...new Set(typeof l === 'string' ? [...l.matchAll(/"Cu(\w+)"/g)].map(m => m[1]) : l)].filter(f => /^\w+$/.test(f)); if (a.some(f => !isFont(f))) await fontList(); await Promise.all(a.filter(f => own(FONTS_PLUS, f)).map(f => plus[f] ||= Promise.all(FONTS_PLUS[f].map(async w => { const x = new FontFace('Cu' + f, await fontBytes(`${f}-${w}`), { weight: w.replace('i', ''), style: w.endsWith('i') ? 'italic' : 'normal' }); await x.load(); document.fonts.add(x) })).then(() => { plusOk.add(f); globalThis.fabric?.cache?.clearFontCache?.('Cu' + f) }).catch(e => { delete plus[f]; throw e }))) };
/** Italique des polices du site : le PDF s'en sert, la page aussi quand un modèle en a. */
const pench = {}; export const needItalics = l => Promise.all(l.filter(f => ['Schibsted', 'Poppins', 'Lora'].includes(f)).map(f => pench[f] ||= (async () => { const x = new FontFace('Cu' + f, await fontBytes(f + '-400i'), { weight: '400', style: 'italic' }); await x.load(); document.fonts.add(x) })().catch(e => { delete pench[f]; throw e })));
let faces; export const loadFaces = () => faces ||= Promise.all(Object.entries(FONTS).flatMap(([f, ws]) => ws.map(async w => { const x = new FontFace('Cu' + f, await fontBytes(`${f}-${w}`), { weight: String(w) }); await x.load(); document.fonts.add(x) })));
export const unzip = async f => { await lib('fflate.js'); return fflate.unzipSync(new Uint8Array(await f.arrayBuffer())) };
export const zip = async files => { // [[nom, blob]] ; noms dédoublonnés
  await lib('fflate.js'); const o = {}; for (const [n, b] of files) { let m = n, i = 2; while (o[m]) m = n.replace(/(\.[^.]+)?$/, ` ${i++}$1`); o[m] = [new Uint8Array(await b.arrayBuffer()), { level: 0 }] }
  return new Blob([fflate.zipSync(o)], { type: 'application/zip' });
};

/* ---- messages ---- */
export function toast(m, bad, more) { document.querySelector('.toast')?.remove(); const time = messageTime(more ? 12e3 : bad ? 6500 : 3500), stay = time === Infinity, e = h('div.toast' + (bad ? '.bad' : '') + (stay ? '.stay' : ''), { role: 'status' }, m, more, stay && !more?.querySelector?.('.ib') && h('button.toast-x', { type: 'button', 'aria-label': t('Fermer', 'Close'), onclick: () => e.remove() }, '×')); document.body.append(e); if (!stay) setTimeout(() => e.remove(), time) }
/**
 * « Continuer avec ce fichier » (suite.js). `on` : quand il est posé, `save` lui donne le fichier au lieu de le télécharger.
 * `via` : outils déjà passés sur le fichier ouvert, à ne plus proposer.
 */
export const relay = { on: null, via: [] };
/** Lance `run`, qui finit par `save`, et montre les outils suivants au lieu de télécharger. */
export async function carry(run) { const { present } = await import('./suite.js'); relay.on = present; try { await run() } finally { relay.on = null } }
/** Fichiers d'une création du Labo : un seul, ou plusieurs passés ensemble par l'outil d'avant. */
export const docFiles = d => [d, ...d.plus || []].map(f => new File([f.blob], f.name, { type: f.blob.type }));
/* après un téléchargement : la suite logique, avec le même fichier (rouvert depuis le Labo) */
function suggest(id, blob, from, photos) {
  const next = choices({ from, type: blob.type, size: blob.size, via: relay.via }).slice(0, 2);
  if (next.length && document.querySelector('.toast:not(.bad)')) toast(t('Téléchargé. Et ensuite ?', 'Downloaded. What next?'), false, h('div.next', photos, ...next.map(s => h('a', { href: `${toolUrl(toolOf(s), lang())}?open=${encodeURIComponent(id)}` }, toolName(toolOf(s), lang()))), ibtn(I.x, t('Fermer', 'Close'), () => document.querySelector('.toast')?.remove())));
}
export const fail = e => { console.error(e); if (e?.code === 'declined' || e?.name === 'AbortError') return; toast(e?.message || t('Une erreur est survenue.', 'Something went wrong.'), true) };
export function busy(host, label) {
  const bar = h('i'), txt = h('span', label), ab = new AbortController();
  const e = h('div.busy', h('div', txt, h("div.pbar", bar), btn(t('Annuler', 'Cancel'), () => { ab.abort(); e.remove() }, '.alt'))); host.append(e);
  return { set(p, l) { bar.style.width = clamp(p * 100, 2, 100) + '%'; if (l) txt.textContent = l }, done() { e.remove() }, signal: ab.signal, check() { if (ab.signal.aborted) throw new DOMException('', 'AbortError') } };
}
/* bouton qui travaille : bloqué pendant l'action, erreurs affichées */
export const work = (label, fn, cls = '') => { const run = async () => { if (b.disabled) return; b.disabled = true; b.classList.add('wait'); try { await fn(b) } catch (e) { fail(e) } b.disabled = false; b.classList.remove('wait') }, b = btn(label, run, cls); b.run = run; return b };

/* ---- labo : mémoire locale des créations ---- */
let dbp; const db = () => dbp ||= new Promise((r, j) => { const q = indexedDB.open('cutova', 1); q.onupgradeneeded = () => q.result.createObjectStore('docs', { keyPath: 'id' }); q.onsuccess = () => r(q.result); q.onerror = () => j(q.error) });
/* Une seule demande par transaction, fermée tout de suite : dans Safari, une écriture encore ouverte quand on quitte la page bloque la base pour la page suivante. */
const ask = (d, store, m, f) => new Promise((r, j) => { const x = d.transaction(store, m), q = f(x.objectStore(store)); q.onsuccess = () => r(q.result); q.onerror = () => j(q.error); x.onabort = () => j(x.error); x.commit?.() });
const tx = async (m, f) => ask(await db(), 'docs', m, f);
const back = d => d?.raw ? { ...d, blob: new Blob([d.raw], { type: d.type }), raw: undefined, plus: d.plus?.map(p => p.raw ? { name: p.name, blob: new Blob([p.raw], { type: p.type }) } : p) } : d;
export const lab = {
  all: () => tx('readonly', s => s.getAll()).then(a => a.map(back).sort((x, y) => y.date - x.date)).catch(() => []),
  // Safari en navigation privée et certaines applis refusent d'y ranger un Blob : on range ses octets (`raw`).
  put: d => tx('readwrite', s => s.put(d)).catch(async e => { if (!(d.blob instanceof Blob)) throw e; const raw = await d.blob.arrayBuffer(), plus = d.plus && await Promise.all(d.plus.map(async p => ({ name: p.name, type: p.blob.type, raw: await p.blob.arrayBuffer() }))); return tx('readwrite', s => s.put({ ...d, plus, blob: null, raw })) }), get: id => tx('readonly', s => s.get(id)).then(back), del: id => tx('readwrite', s => s.delete(id)).catch(() => { }),
  /** Range un fichier que l'outil suivant ouvrira par `?open=`. */
  hand: async ({ tool, thumb, ...d }) => lab.put({ ...d, k: tool, type: d.blob.type, date: Date.now(), state: d.state || null, thumb: await thumbOf(d.blob, thumb) }),
};
/* brouillons : en base locale, car une création avec photos dépasse vite les 5 Mo de localStorage */
let kvp; const kvdb = () => kvp ||= new Promise((r, j) => { const q = indexedDB.open('cutova-kv', 1); q.onupgradeneeded = () => q.result.createObjectStore('kv'); q.onsuccess = () => r(q.result); q.onerror = () => j(q.error) });
const kvx = async (m, f) => ask(await kvdb(), 'kv', m, f);
export const kv = { get: k => kvx('readonly', s => s.get(k)).catch(() => undefined), put: (k, v) => kvx('readwrite', s => s.put(v, k)).catch(e => console.warn('brouillon', e)), del: k => kvx('readwrite', s => s.delete(k)).catch(() => { }) };
/**
 * Document ouvert, pour l'enregistrement en ligne (online.js). Un outil qui sait rendre et reprendre son contenu pose `read` et
 * `title` ; `on` est appelé à chaque changement ; `remote` : le document vient d'en ligne, le brouillon de l'appareil n'y touche pas.
 */
export const live = { read: null, title: null, on: null, remote: false };
async function thumbOf(blob, src) {
  try {
    let c = src; if (!c && blob.type.startsWith('image/')) c = await toCanvas(blob, 900);
    if (!c && blob.type === 'application/pdf') { const p = await openPdf(await blob.arrayBuffer()); c = await pageCanvas(await p.getPage(1), 500); p.destroy() }
    if (!c) return null; const o = canvas(546, 360), x = o.getContext('2d'); x.fillStyle = '#e7eacb'; x.fillRect(0, 0, 546, 360);
    const k = Math.min(490 / c.width, 316 / c.height), w = c.width * k, hh = c.height * k; x.shadowColor = '#13111338'; x.shadowBlur = 18; x.shadowOffsetY = 6; x.imageSmoothingQuality = 'high'; x.drawImage(scaled(c, w, hh), (546 - w) / 2, (360 - hh) / 2); return o.toDataURL('image/webp', .85);
  } catch { return null }
}
export async function save(blob, name, o = {}) {
  name = name.replace(/\u2011/g, '-').replace(/[\\/:*?"<>|]+/g, ' ').trim(); if (relay.on) { const f = relay.on; relay.on = null; return f(blob, name, o) }
  const ext = name.split('.').pop().toLowerCase(); track({ type: 'download', page: pageOf(location.pathname), format: FORMATS.includes(ext) ? ext : 'other' });
  try {
    const m = await import('./inapp.js'); if (m.APP) { o = { ...o, quiet: true }; await m.present(blob, name); return }
    const u = URL.createObjectURL(blob), a = h('a', { href: u, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 6e4);
    const ph = m.toPhotos(blob, name); toast(t('Téléchargé.', 'Downloaded.'), false, ph && h('div.next', ph)); o = { ...o, photos: ph };
  } finally { if (o.tool) remember(blob, name, o) }
}
export async function remember(blob, name, o) {
  if (blob.size > 150e6) return; const id = o.id || crypto.randomUUID?.() || String(Date.now() + Math.random());
  try { await lab.put({ id, k: o.tool, name, type: blob.type, date: Date.now(), blob, thumb: await thumbOf(blob, o.thumb), state: o.state || null }); dispatchEvent(new Event('lab')); if (!o.quiet) suggest(id, blob, o.tool, o.photos) } catch (e) { console.warn('labo', e) }
}

/* ---- PDF ---- */
export async function openPdf(data, password) {
  await lib('pdf.min.js'); pdfjsLib.GlobalWorkerOptions.workerSrc = '/app/lib/pdf.worker.min.js';
  return pdfjsLib.getDocument({ data: new Uint8Array(data.slice(0)), password, isEvalSupported: false }).promise;
}
export async function pageCanvas(page, side, rotate = 0) {
  const v0 = page.getViewport({ scale: 1, rotation: (page.rotate + rotate) % 360 }), v = page.getViewport({ scale: side / Math.max(v0.width, v0.height), rotation: (page.rotate + rotate) % 360 });
  const c = canvas(v.width, v.height), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); await page.render({ canvasContext: x, viewport: v }).promise; return c;
}

/* ---- comparaison avant / après ---- */
export function compare(a, b) {
  const top = h('div.cmp-a', a), knob = h('input', { type: 'range', min: 0, max: 1000, value: 500, 'aria-label': t('Comparer avant et après', 'Compare before and after') }), e = h('div.cmp', b, top, knob);
  knob.oninput = () => e.style.setProperty('--p', knob.value / 10 + '%'); knob.oninput(); return e;
}

/* ---- cadres déplaçables posés sur une surface (coordonnées 0 à 1) ---- */
export class Boxes {
  constructor(surface, { onchange, onselect, ratio } = {}) {
    this.s = surface; this.items = []; this.on = onchange || (() => { }); this.sel = null; this.onselect = onselect || (() => { });
    surface.classList.add('surface');
    surface.addEventListener('keydown', e => { const b = this.sel; if (!b || e.target.isContentEditable || /INPUT|TEXTAREA/.test(e.target.tagName)) return; const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (d) { e.preventDefault(); const k = e.shiftKey ? .03 : .004; b.x += d[0] * k; b.y += d[1] * k; this.place(b); this.on(b, true) } else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); this.remove(b) } });
  }
  add(b) { // {x,y,w,h, el, ratio, auto}
    b.node = h('div.box', { tabIndex: 0 }, b.el, ibtn(I.x, t('Supprimer', 'Delete'), () => this.remove(b), '.bx'), h('i.grip'));
    b.node.onpointerdown = e => {
      if (e.target.closest('.bx')) return; e.stopPropagation(); const editing = e.target.isContentEditable && document.activeElement === e.target; this.select(b); if (editing) return;
      const R = this.s.getBoundingClientRect(), grip = e.target.classList.contains('grip'), o = { ...b }, x0 = e.clientX, y0 = e.clientY; let moved = false; b.node.setPointerCapture(e.pointerId);
      b.node.onpointermove = m => {
        const dx = (m.clientX - x0) / R.width, dy = (m.clientY - y0) / R.height; if (!moved && Math.hypot(m.clientX - x0, m.clientY - y0) < 3) return; moved = true;
        if (grip) { b.w = clamp(o.w + dx, .02, 1.5); b.h = b.ratio ? b.w * R.width / R.height / b.ratio : clamp(o.h + dy, .015, 1.5) } else { b.x = clamp(o.x + dx, -o.w + .03, .97); b.y = clamp(o.y + dy, -o.h + .02, .98) }
        this.place(b); this.on(b, false);
      };
      b.node.onpointerup = b.node.onpointercancel = () => { b.node.onpointermove = b.node.onpointerup = null; if (moved) this.on(b, true); else if (b.edit && !grip) b.edit() };
    };
    this.items.push(b); this.s.append(b.node); this.place(b); this.select(b); this.on(b, true); return b;
  }
  place(b) { Object.assign(b.node.style, { left: b.x * 100 + '%', top: b.y * 100 + '%', width: b.auto ? 'auto' : b.w * 100 + '%', height: b.auto ? 'auto' : b.h * 100 + '%' }); b.onplace?.(b) }
  select(b) { this.sel?.node.classList.remove('sel'); this.sel = b; b?.node.classList.add('sel'); this.onselect(b) }
  remove(b) { b.node.remove(); this.items = this.items.filter(i => i !== b); if (this.sel === b) { this.sel = null; this.onselect(null) } this.on(null, true) }
  clear() { [...this.items].forEach(b => { b.node.remove() }); this.items = []; this.sel = null; this.onselect(null) }
}

/* ---- IA : les moteurs du site (src/core), chargés à la demande ---- */
const engines = () => import('./engines.ts');
export const stopAi = kind => { engines().then(m => m.stop(kind)) };
export const upscale = async (c, prog) => (await engines()).upscale(c, prog);
let edges; const askEdges = (msg, transfer) => new Promise((ok, no) => { edges ||= new Worker(new URL('./edges-worker.js', import.meta.url), { type: 'module' }); edges.onmessage = e => ok(e.data); edges.onerror = e => { edges = null; no(Error(e.message)) }; edges.postMessage(msg, transfer) });
/* détourage : renvoie {cut: canvas détouré, mask: canvas alpha, fg: couleurs des bords, box} */
export async function cutout(c, prog) {
  const W = fit(c, 1280), { width: w, height: H } = W, alpha = await (await engines()).matte(W, prog);
  const mask = canvas(w, H); mask.getContext('2d').drawImage(alpha, 0, 0, w, H);
  const px = W.getContext('2d').getImageData(0, 0, w, H).data.buffer, a = mask.getContext('2d').getImageData(0, 0, w, H).data.buffer, r = await askEdges({ w, h: H, px, a }, [px, a]);
  const fg = canvas(w, H); fg.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(r.fg), w, H), 0, 0);
  return { mask, fg, box: r.box, cut: compose(c, mask, fg) };
}
/* data: → Blob, sans fetch : la CSP ne laisse pas passer ces adresses */
export const unData = u => { const [m, b] = u.split(','), s = atob(b); return new Blob([Uint8Array.from(s, x => x.charCodeAt(0))], { type: m.slice(5).split(';')[0] }) };
/* sujet = image pleine taille, bords recolorés par fg, découpés par le masque */
export function compose(c, mask, fg) {
  const o = canvas(c.width, c.height), x = o.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0); if (fg) x.drawImage(fg, 0, 0, o.width, o.height);
  x.globalCompositeOperation = 'destination-in'; x.drawImage(mask, 0, 0, o.width, o.height); return o;
}
export const alphaBox = (c, th = 12) => { const { width: w, height: H } = c, d = c.getContext('2d').getImageData(0, 0, w, H).data; let a = w, b = H, e = 0, f = 0; for (let y = 0; y < H; y++)for (let x = 0; x < w; x++)if (d[(y * w + x) * 4 + 3] > th) { if (x < a) a = x; if (x > e) e = x; if (y < b) b = y; if (y > f) f = y } return e < a ? { x: 0, y: 0, w, h: H } : { x: a, y: b, w: e - a + 1, h: f - b + 1 } };
export const crop = (c, b) => { const o = canvas(b.w, b.h); o.getContext('2d').drawImage(c, -Math.round(b.x), -Math.round(b.y)); return o };
/* appui, glissé, relâché */
export function drag(el, down) {
  el.addEventListener('pointerdown', e => { if (e.button) return; const m = down(e); if (!m) return; e.preventDefault(); el.setPointerCapture(e.pointerId); const mv = x => m.move?.(x), up = x => { el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); m.up?.(x) }; el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up) });
}
/* cadre de recadrage posé sur l'image ; renvoie l'image coupée (`cadre` : la partie gardée, de 0 à 1), ou null */
export const RATIOS = () => [['0', t('Libre', 'Free')], ['1', '1:1'], ['0.8', '4:5'], ['1.5', '3:2'], [String(16 / 9), '16:9'], ['0.5625', '9:16']];
/** `ratio` : proportions imposées, sans choix à l'écran. */
export function cropper(stage, src, ratio = 0) {
  return new Promise(done => {
    const pv = canvas(1, 1), small = fit(src, 1600); pv.width = small.width; pv.height = small.height; pv.getContext('2d').drawImage(small, 0, 0);
    const sf = h('div', pv), W = src.width, H = src.height, box = new Boxes(sf, { onchange: () => say() }), out = h('b'); let b;
    const lay = r => { b?.node.remove(); box.items = []; let w = .8, hh = .8; if (r) { const k = Math.min(.92 * W / r, .92 * H); hh = k / H; w = k * r / W } b = { x: (1 - w) / 2, y: (1 - hh) / 2, w, h: hh, el: h('div', { style: { position: 'absolute', inset: 0 } }), ratio: r || null }; box.add(b); b.node.classList.add('cropbox') };
    const rect = () => { const x = clamp(b.x, 0, 1), y = clamp(b.y, 0, 1); return { x: x * W, y: y * H, w: Math.max(1, (Math.min(1, b.x + b.w) - x) * W), h: Math.max(1, (Math.min(1, b.y + b.h) - y) * H) } }, say = () => { if (!b) return; const r = rect(); out.textContent = `${Math.round(r.w)} × ${Math.round(r.h)} px` };
    const end = v => { e.remove(); done(v) }, e = h('div.busy.crop', h('div', h('div.view', sf), !ratio && seg(t('Proportions', 'Ratio'), RATIOS(), '0', v => { lay(+v); say() }), out, h('div.row', btn(t('Annuler', 'Cancel'), () => end(null), '.alt'), btn(t('Recadrer', 'Crop'), () => { const r = rect(); end(Object.assign(crop(src, r), { cadre: { x: r.x / W, y: r.y / H, w: r.w / W, h: r.h / H } })) }))));
    stage.append(e); lay(ratio); say();
  });
}
/* quart de tour et miroir */
export function turn(c, deg, flip) { const q = deg % 180, o = canvas(q ? c.height : c.width, q ? c.width : c.height), x = o.getContext('2d'); x.translate(o.width / 2, o.height / 2); if (flip) x.scale(-1, 1); x.rotate(deg * Math.PI / 180); x.drawImage(c, -c.width / 2, -c.height / 2); return o }
/* polices manuscrites, pour une signature tapée au clavier */
const HANDS = { 'Great Vibes': () => import('@fontsource/great-vibes/files/great-vibes-latin-400-normal.woff2?url'), 'Dancing Script': () => import('@fontsource/dancing-script/files/dancing-script-latin-400-normal.woff2?url'), Caveat: () => import('@fontsource/caveat/files/caveat-latin-400-normal.woff2?url'), Satisfy: () => import('@fontsource/satisfy/files/satisfy-latin-400-normal.woff2?url') };
let hands; const loadHands = () => hands ||= Promise.all(Object.entries(HANDS).map(async ([n, f]) => { const x = new FontFace('Cu' + n, `url(${(await f()).default})`); await x.load(); document.fonts.add(x) })).catch(e => { hands = null; throw e });
/** Signature tapée : `on` reçoit une image transparente à chaque changement. */
export function typed(on, col = '#1b2a8a') {
  let font = 'Great Vibes', s = '';
  const draw = async () => { await loadHands(); if (!s.trim()) return on(null); const m = canvas(1, 1).getContext('2d'), f = `160px "Cu${font}"`; m.font = f; const c = canvas(m.measureText(s).width + 160, 340), x = c.getContext('2d'); x.font = f; x.fillStyle = col; x.textBaseline = 'middle'; x.fillText(s, 80, 170); const b = alphaBox(c); on(crop(c, { x: Math.max(0, b.x - 8), y: Math.max(0, b.y - 8), w: b.w + 16, h: b.h + 16 })) };
  const pick = h('div.seg', ...Object.keys(HANDS).map(n => h('button', { type: 'button', 'aria-pressed': n === font, 'aria-label': n, style: { fontFamily: `"Cu${n}"`, fontSize: '20px' }, onclick: e => { font = n; [...pick.children].forEach(b => b.setAttribute('aria-pressed', b === e.currentTarget)); draw().catch(fail) } }, 'Abc')));
  loadHands().catch(() => { });
  const others = fontField(t('Autre écriture', 'Other handwriting'), '', v => { font = v; [...pick.children].forEach(b => b.setAttribute('aria-pressed', false)); return draw() }, { only: 'h' }); others.input.textContent = t('Voir toutes les écritures', 'See all handwriting');
  return { nodes: [text(t('Votre nom', 'Your name'), '', v => { s = v; draw().catch(fail) }), pick, others], color(v) { col = v; draw().catch(fail) } };
}
/* mise en page standard d'un outil : grande scène + panneau */
export function layout(root) {
  const stage = h('div.stg'), side = h('aside.side');
  // Sous le bouton principal, « Continuer avec ce fichier ». `data-step` : bouton qui ne donne pas encore de fichier.
  const next = btn(t('Continuer avec ce fichier', 'Continue with this file'), () => { const m = main(); if (m && !m.disabled) carry(m.run).catch(fail) }, '.alt.cont'), main = () => side.querySelector(':scope>.pill.main:not([data-step])');
  new MutationObserver(() => { const m = main(); if (!m?.run) return next.remove(); if (m.nextSibling !== next) m.after(next); if (next.disabled !== m.disabled) next.disabled = m.disabled }).observe(side, { childList: true, subtree: true, attributeFilter: ['disabled'] });
  const ws = h('div.ws', stage, side); root.replaceChildren(ws); return { stage, side, ws };
}
export const debounce = (f, ms) => { let i; const g = (...a) => { clearTimeout(i); i = setTimeout(() => f(...a), ms) }; g.stop = () => clearTimeout(i); return g };
/* liste réordonnable : poignée au doigt, à la souris ou au clavier */
export function sortable(list, onmove) {
  list.addEventListener('pointerdown', e => {
    const it = e.target.closest('[data-i]'); if (!it || e.target.closest('button,input,select,textarea,[contenteditable]')) return; if (e.pointerType !== 'mouse' && !e.target.closest('.hdl')) return; e.preventDefault(); it.classList.add('lift'); let to = null;
    const mv = m => { const o = document.elementFromPoint(m.clientX, m.clientY)?.closest('[data-i]'); $$('.tgt', list).forEach(x => x.classList.remove('tgt')); to = o && o !== it && list.contains(o) ? o : null; to?.classList.add('tgt') };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); it.classList.remove('lift'); $$('.tgt', list).forEach(x => x.classList.remove('tgt')); if (to) onmove(+it.dataset.i, +to.dataset.i) };
    addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  });
}
export const move = (a, i, j) => { if (j < 0 || j >= a.length) return; a.splice(j, 0, a.splice(i, 1)[0]) };
