/**
 * Rapport et document : la même présentation que l'éditeur de CV (barre, panneaux, vraie page), avec un texte continu que l'on écrit librement.
 * La page de garde vient de rapport-sortie.js : la même description sert à l'écran et au PDF.
 */
import * as C from '../core.js';
import { esc, h, lang, t } from '../core.js';
import { draft, picShrink, saved } from '../docs.js';
import { clean, MORE_PLANS, readDoc } from '../docs-more.js';
import { poignee, suivre, tirer } from './deplacer.js';
import { ui } from './formes.js';
import { uiBarre } from './icones.js';
import { enPdf, enWord, garde, gardeDe, GARDES, PLANS } from './rapport-sortie.js';
import { metrics, PH, PW, render } from './rendu.js';
import './editeur.css';
import './rapport.css';

const trait = x => `<svg class="u" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${x}</svg>`;
const IC = { table: trait('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M3 15h18M9 4v16M15 4v16"/>'), surligner: trait('<path d="m9 11-5 5v4h5l5-5M9 11l6-7 6 6-7 5zM14 20h7"/>'), citation: trait('<path d="M5 5v14M10 8h10M10 12h10M10 16h6"/>'), pages: trait('<rect x="8" y="3" width="12" height="15" rx="2"/><path d="M16 21H6a2 2 0 0 1-2-2V7"/>'), saut: trait('<path d="M6 3v5h12V3M6 21v-5h12v5M3 12h3M10 12h4M18 12h3"/>') };
const idDoc = () => Date.now().toString(36) + (Math.random() * 1e4 | 0), CHAMPS = ['title', 'sub', 'by', 'info'];
/** Pose du HTML sous une CSP stricte : les styles passent par le DOM. */
const put = (e, html) => { e.innerHTML = html.replace(/ style="/g, ' data-st="'); for (const x of e.querySelectorAll('[data-st]')) { x.style.cssText = x.dataset.st; x.removeAttribute('data-st') } };

export default async function rapport(root, { k: outil, doc }) {
  const plans = { ...PLANS(), ...MORE_PLANS() }, neuf = () => ({ id: idDoc(), html: plans.stage[1], title: plans.stage[0], sub: t('Poste occupé, nom de l’entreprise', 'Position, company name'), by: t('Prénom Nom', 'First Last'), info: t('Formation et année', 'Course and year'), cover: true, toc: true, num: true, tpl: 'sobre', font: 'Lora', size: 11.5, col: '#0b6b4f' });
  const lire = st => { const d = st ? { ...neuf(), just: false, ...st } : neuf(); d.id = st?.id || idDoc(); d.tpl = gardeDe(d.tpl)[0]; d.html = clean(d.html); if (!Object.keys(d.pos || {}).length) d.pos = undefined; return d };
  let S = lire(doc?.state || await saved(outil)), H = [], hi = -1, tab = 'modeles', last = 'modeles', liste = [], zoom = 0, k = 1, choix = null, mort = false, tm;
  await C.loadFaces(); await C.needFonts([S.font]).catch(() => { });

  const T = { doc: t('Mes documents', 'My documents') }, RAIL = [['modeles', t('Modèles', 'Templates'), 'modeles'], ['garde', t('Page de garde', 'Cover'), 'infos'], ['plans', t('Plans', 'Outlines'), 'texte'], ['inserer', t('Insérer', 'Insert'), 'elements'], ['importer', t('Importer', 'Import'), 'importer'], ['docs', T.doc, 'mescv']];
  const coque = h('div', { id: 'cved', class: 'rap' }), $ = s => coque.querySelector(s), partage = document.querySelector('.t-on'), ote = [], ecoute = (e, n, f, o) => { e.addEventListener(n, f, o); ote.push(() => e.removeEventListener(n, f, o)) };
  put(coque, `<div id="app"><header id="top"><a class="logo" href="${lang() ? '/en/' : '/fr/'}" aria-label="Cutova"><svg width="28" height="28" viewBox="0 0 30 30" aria-hidden="true"><path d="M7 0h21L0 28V7a7 7 0 0 1 7-7Z" fill="currentColor"/><path d="M30 4v19a7 7 0 0 1-7 7H4Z" fill="#8f9b7e"/></svg><i>cutova</i></a><input id="docname" aria-label="${t('Nom du document', 'Document name')}" autocomplete="off"><div class="hist"><button data-a="undo" id="undo" aria-label="${t('Annuler', 'Undo')}">${ui('undo-2')}</button><button data-a="redo" id="redo" aria-label="${t('Rétablir', 'Redo')}">${ui('redo-2')}</button></div><span id="saved" role="status"></span><button class="ghost" data-a="voir" id="voir" aria-pressed="false" aria-label="${t('Voir les pages', 'See the pages')}">${IC.pages}<span>${t('Voir les pages', 'See the pages')}</span></button><button class="cta" data-a="dl" id="dl" aria-label="${t('Télécharger', 'Download')}">${ui('download')}<span>${t('Télécharger', 'Download')}</span></button></header><nav id="cvrail" aria-label="${t('Outils du document', 'Document tools')}"></nav><section id="panel"></section><button id="fold" data-a="fold" aria-label="${t('Fermer le panneau', 'Close panel')}">${ui('chevron-left')}</button><main id="cv"><div id="hold"><div id="sheet"><div id="garde"></div><div id="corps" contenteditable="true" spellcheck="true" role="textbox" aria-multiline="true" aria-label="${t('Texte du document', 'Document text')}"></div></div></div><div id="vues" hidden></div></main><div id="zoom"><span id="mots"></span><button data-a="z-" aria-label="${t('Réduire', 'Zoom out')}">${ui('minus')}</button><button data-a="z0" id="zv" aria-label="${t('Taille d’origine', 'Original size')}">100 %</button><button data-a="z+" aria-label="${t('Agrandir', 'Zoom in')}">${ui('plus')}</button></div><div id="tb"></div><div id="pop" hidden></div><div id="modal" hidden></div><div id="cvtoast" role="status"></div></div>`);
  root.append(coque); if (partage) $('#top').insertBefore(partage, $('#voir'));
  const app = $('#app'), panel = $('#panel'), sheet = $('#sheet'), hold = $('#hold'), cv = $('#cv'), corps = $('#corps'), tb = $('#tb'), pop = $('#pop'), modal = $('#modal'), vues = $('#vues'), phone = () => app.clientWidth < 760;
  const toast = m => { const e = $('#cvtoast'); e.textContent = m; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 2600) };

  const poig = h('button', { id: 'poig', type: 'button', hidden: true, title: t('Glisser pour déplacer', 'Drag to move'), 'aria-label': t('Déplacer ce texte : glisser, ou flèches haut et bas', 'Move this text: drag, or up and down arrows') }), ligne = h('div', { id: 'ici', hidden: true }); poig.innerHTML = ui('move'); sheet.append(poig, ligne);

  /* ---- historique : un état par pause, avec la place du curseur ---- */
  const mark = () => { $('#undo').disabled = hi < 1; $('#redo').disabled = hi >= H.length - 1 };
  const place = () => { const s = getSelection(); if (!s.rangeCount || !corps.contains(s.anchorNode)) return null; const r = s.getRangeAt(0).cloneRange(); r.setStart(corps, 0); return r.toString().length };
  function placer(n) { if (n == null) return; const w = document.createTreeWalker(corps, NodeFilter.SHOW_TEXT); let x, l; while ((x = w.nextNode())) { l = x; if (n <= x.data.length) break; n -= x.data.length } if (!l) return; corps.focus({ preventScroll: true }); getSelection().collapse(l, Math.min(n, l.data.length)); vise() }
  const etat = () => ({ ...S }), pareil = (a, b) => a && Object.keys({ ...a, ...b }).every(x => a[x] === b[x]);
  function save() {
    clearTimeout(tm); tm = 0; S.html = clean(corps.innerHTML); $('#saved').textContent = t('Enregistré', 'Saved'); if (pareil(H[hi]?.d, S)) return;
    H = H.slice(Math.max(0, hi - 60), hi + 1); H.push({ d: etat(), c: place() }); hi = H.length - 1; mark(); mots(); if (hi) garder();
  }
  const saveSoon = () => { C.live.on?.(); $('#saved').textContent = t('Enregistrement…', 'Saving…'); clearTimeout(tm); tm = setTimeout(save, 500) };
  function go(n) { save(); const e = H[hi + n]; if (!e) return; hi += n; S = { ...e.d }; corps.innerHTML = S.html; tout(); show(1); mark(); garder(); placer(e.c) }
  const titre = () => S.title.trim() || t('Document', 'Document'), mots = () => { const n = corps.innerText.trim().split(/\s+/).filter(Boolean).length; $('#mots').textContent = t(`${n} mot${n > 1 ? 's' : ''}`, `${n} word${n > 1 ? 's' : ''}`) };
  /** Gardé sur l'appareil, et rangé dans « Mes documents ». Un projet en ligne n'y touche pas. */
  function garder() { draft(outil, S); if (C.live.remote) return; C.kv.put('rapport:' + S.id, etat()); liste = [{ id: S.id, nom: titre() }, ...liste.filter(x => x.id !== S.id)].slice(0, 40); C.kv.put('rapports', liste); if (tab === 'docs') show(1) }

  /* ---- pages ---- */
  const marques = d => { const at = [], m = (p, v) => v ? v + String.fromCharCode(0xe000 + at.push([p, v]) - 1) : v; return { at, m } };
  const dessin = (d, edit) => { const { at, m } = marques(d), g = garde(d, edit ? m : undefined), r = render({ pageMargins: [60, 60, 60, 62], defaultStyle: { font: d.font, fontSize: d.size, lineHeight: 1.32, color: '#222222' }, background: p => p === 1 ? { canvas: g.fond } : null, content: g.content }, { at, edit }); r.el.style.height = PH + 'px'; return r.el };
  function couverture() { const g = $('#garde'); g.hidden = !S.cover; g.replaceChildren(...(S.cover ? [dessin(S, true)] : [])); for (const e of g.querySelectorAll('[data-p]')) { e.setAttribute('role', 'textbox'); e.setAttribute('aria-label', { title: t('Titre', 'Title'), sub: t('Sous-titre', 'Subtitle'), by: t('Auteur', 'Author'), info: t('Précision', 'Details') }[e.dataset.p]) } }
  /** Le texte suit les mêmes mesures que le PDF : marges, taille, interligne. */
  function texte() { const [a, b] = metrics(S.font, false, false), px = PW / 595.28; corps.style.cssText = `--dc:${S.col};--li:${((a + b) * 1.32).toFixed(3)};--lh:${((a + b) * 1.15).toFixed(3)};--fs:${(S.size * px).toFixed(2)}px;font-family:"Cu${S.font}",serif;text-align:${S.just ? 'justify' : 'left'}` }
  function size() { const w = cv.clientWidth, a = (w - (phone() ? 24 : 72)) / PW; k = zoom || Math.min(a, 1); sheet.style.transform = `scale(${k})`; hold.style.width = PW * k + 'px'; hold.style.height = sheet.offsetHeight * k + 'px'; $('#zv').textContent = Math.round(k * 100) + ' %'; sheet.style.setProperty('--u', 1 / k); montrer(prise) }
  function tout() { couverture(); texte(); size(); if (document.activeElement !== $('#docname')) $('#docname').value = titre(); if (!vues.hidden) voir() }
  const chg = () => { tout(); save(); show(1) };
  async function police(f) { await C.needFonts([f]); S.font = f; chg() }

  /* ---- déplacer : un texte de la page de garde va où l'on veut, un bloc du document change de place dans le texte ---- */
  let prise = null, tirage = false;
  /** Le bloc qui se déplace d'un coup : un élément de liste, ou un paragraphe, un titre, une image, un tableau. */
  const bloc = n => { let e = n?.nodeType === 3 ? n.parentElement : n; if (!e || e === corps || !corps.contains(e)) return null; const li = e.closest('li'); if (li && !li.closest('td')) return li; while (e.parentNode !== corps) e = e.parentNode; return e };
  function montrer(n) { if (tirage) return; prise = n?.isConnected ? n : null; poignee(poig, sheet, prise, k) }
  /** Places des textes de la garde, en points. Au premier déplacement, elles sont toutes notées : les autres textes ne bougent pas. */
  function places() {
    const g = $('#garde'), P = sheet.getBoundingClientRect(), r = PW / 595.28, o = {}, lu = (e, haut = 0) => { const b = e.getBoundingClientRect(); return { x: +((b.left - P.left) / k / r).toFixed(2), y: +(((b.top - P.top) / k - haut) / r).toFixed(2), w: +(b.width / k / r).toFixed(2) } };
    for (const e of g.querySelectorAll('[data-p]')) { const x = e.closest('.tx1'); o[e.dataset.p] = lu(x, parseFloat(x.style.top) || 0) } const b = !S.pos && S.tpl === 'sobre' && g.querySelector('.fg1 svg'); if (b) o.barre = lu(b); return { ...S.pos, ...o }
  }
  function tirerGarde(ev, n, seuil) {
    /* `S.bloc` : les textes de la garde sont groupés et bougent ensemble */
    const p = n.dataset.p, l = S.bloc ? [...$('#garde').querySelectorAll('[data-p]')] : [n]; let o; tirer(ev, { sheet, n, k, seuil, debut: () => { tirage = true; o = places(); for (const e of l) { e.style.position = 'relative'; e.style.zIndex = 2 } }, pose: (x, y) => { for (const e of l) { e.style.left = x + 'px'; e.style.top = y + 'px' } poig.style.translate = `${x}px ${y}px` }, apres: () => { tirage = false },
      fin: (x, y) => { const r = PW / 595.28; S.pos = { ...o, ...Object.fromEntries([...l.map(e => e.dataset.p), ...(S.bloc && o.barre ? ['barre'] : [])].map(q => [q, { ...o[q], x: +(o[q].x + x / r).toFixed(2), y: +(o[q].y + y / r).toFixed(2) }])) }; chg(); montrer($(`#garde [data-p=${p}]`)) } });
  }
  /** Les endroits où l'on peut poser `n` : entre les blocs, et pour un élément de liste, aussi entre les lignes des listes. */
  function endroits(n) {
    const P = sheet.getBoundingClientRect(), l = [], haut = e => (e.getBoundingClientRect().top - P.top) / k, bas = e => (e.getBoundingClientRect().bottom - P.top) / k, li = n.nodeName === 'LI';
    const entre = (enfants, poser) => enfants.forEach((e, i) => { const a = enfants[i - 1]; l.push({ y: a ? (bas(a) + haut(e)) / 2 : haut(e) - 4, poser: () => poser(e, 0) }); if (i === enfants.length - 1) l.push({ y: bas(e) + 4, poser: () => poser(e, 1) }) }), pres = (e, x, apres) => e[apres ? 'after' : 'before'](x);
    if (li) for (const u of corps.querySelectorAll('ul,ol')) if (!u.closest('td')) entre([...u.children], (e, a) => pres(e, n, a));
    entre([...corps.children], (e, a) => { if (!li) return pres(e, n, a); const u = document.createElement(n.parentNode.nodeName); pres(e, u, a); u.append(n) }); return l
  }
  /** Un texte sélectionné sur plusieurs blocs : ils se déplacent ensemble. */
  function ensemble(n) { if (!choix || choix.collapsed || !corps.contains(choix.startContainer)) return [n]; const l = [...n.parentNode.children].filter(e => choix.intersectsNode(e)); return l.includes(n) ? l : [n] }
  function poserBloc(n, lieu, l = [n]) { const u = n.parentNode, i = l.indexOf(n); lieu.poser(); n.before(...l.slice(0, i)); n.after(...l.slice(i + 1)); if (u !== corps && !u.children.length) u.remove(); choix = null; save(); size(); montrer(n) }
  function tirerBloc(ev, n) {
    const l = endroits(n), avec = ensemble(n), P0 = () => sheet.getBoundingClientRect(); let lieu, y = ev.clientY, tour;
    const viser = () => { const Y = (y - P0().top) / k; lieu = l.reduce((a, e) => Math.abs(e.y - Y) < Math.abs(a.y - Y) ? e : a); ligne.style.top = lieu.y + 'px'; poig.style.top = Y - 15 / k + 'px' };
    /* près du bord, la page défile : un long document se traverse d'un seul geste */
    const defile = () => { const c = cv.getBoundingClientRect(), d = y < c.top + 70 ? y - c.top - 70 : y > c.bottom - 70 ? y - c.bottom + 70 : 0; if (d) { cv.scrollTop += Math.max(-18, Math.min(18, d / 4)); viser() } tour = requestAnimationFrame(defile) };
    suivre(ev, 3, m => { y = m.clientY; if (!tirage) { tirage = true; document.activeElement?.blur?.(); sheet.classList.add('drag'); avec.forEach(e => e.classList.add('part')); ligne.hidden = false; defile() } viser() }, bouge => {
      cancelAnimationFrame(tour); tirage = false; ligne.hidden = true; sheet.classList.remove('drag'); for (const e of avec) { e.classList.remove('part'); if (!e.className) e.removeAttribute('class') } if (bouge && n.isConnected) poserBloc(n, lieu, avec); else montrer(n)
    });
  }
  ecoute(sheet, 'pointerdown', ev => {
    if (ev.target.closest('#poig')) { ev.preventDefault(); if (prise) prise.dataset.p ? tirerGarde(ev, prise, 2) : tirerBloc(ev, prise); return }
    const e = ev.target.closest('#garde [data-p]'); if (e && ev.pointerType === 'mouse' && !ev.button && e !== document.activeElement) tirerGarde(ev, e)
  });
  ecoute(sheet, 'pointermove', ev => { if (ev.pointerType !== 'mouse' || ev.buttons) return; const n = ev.target.closest('#garde [data-p]') || bloc(ev.target); if (n && n !== prise) montrer(n) });
  ecoute(sheet, 'focusin', ev => { if (ev.target.closest('#garde [data-p]')) montrer(ev.target) });
  ecoute(poig, 'keydown', ev => { const d = { ArrowUp: -1, ArrowDown: 1 }[ev.key]; if (!d || !prise || prise.dataset.p) return; ev.preventDefault(); const v = d < 0 ? prise.previousElementSibling : prise.nextElementSibling; if (!v) return; poserBloc(prise, { poser: () => v[d < 0 ? 'before' : 'after'](prise) }); prise.scrollIntoView({ block: 'nearest' }) });

  /* ---- vraies pages, telles que dans le PDF ---- */
  let tour = 0;
  async function voir() {
    const me = ++tour; vues.setAttribute('aria-busy', 'true');
    try {
      const d = await C.openPdf(await enPdf(S, corps)), l = []; if (me !== tour) return d.destroy();
      for (let i = 1; i <= Math.min(d.numPages, 80); i++) { const c = await C.pageCanvas(await d.getPage(i), 1500); if (me !== tour) return d.destroy(); c.setAttribute('role', 'img'); c.setAttribute('aria-label', `Page ${i}`); l.push(c); if (i === 1) vues.replaceChildren(c) }
      d.destroy(); vues.replaceChildren(...l);
    } catch (e) { if (me === tour) C.fail(e) } finally { if (me === tour) vues.removeAttribute('aria-busy') }
  }
  function pagesVues(on) { save(); vues.hidden = !on; hold.hidden = tb.hidden = on; pop.hidden = true; const b = $('#voir'), l = on ? t('Continuer à écrire', 'Keep writing') : t('Voir les pages', 'See the pages'); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', l); b.querySelector('span').textContent = l; cv.scrollTop = 0; if (on) voir(); else { tour++; vues.replaceChildren(); size() } }

  /* ---- mise en forme : la barre au-dessus de la page ---- */
  const bt = (a, i, l, v = '') => `<button type="button" data-a="${a}" data-v="${v}" title="${l}" aria-label="${l}">${i}</button>`;
  put(tb, `<select id="style" aria-label="${t('Style', 'Style')}">${[['p', t('Texte', 'Text')], ['h1', t('Titre 1', 'Heading 1')], ['h2', t('Titre 2', 'Heading 2')], ['h3', t('Titre 3', 'Heading 3')], ['blockquote', t('Citation', 'Quote')]].map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select><hr>${bt('fmt', '<b>B</b>', t('Gras', 'Bold'), 'bold')}${bt('fmt', ui('italic'), t('Italique', 'Italic'), 'italic')}${bt('fmt', ui('underline'), t('Souligné', 'Underline'), 'underline')}${bt('fmt', ui('strikethrough'), t('Barré', 'Strikethrough'), 'strikeThrough')}${bt('surligner', IC.surligner, t('Surligner', 'Highlight'))}${bt('p-lien', ui('link'), t('Lien', 'Link'))}<hr>${bt('al', ui('text-align-start'), t('À gauche', 'Left'), 'left')}${bt('al', ui('text-align-center'), t('Centrer', 'Centre'), 'center')}${bt('al', ui('text-align-end'), t('À droite', 'Right'), 'right')}<hr>${bt('fmt', ui('list'), t('Liste', 'List'), 'insertUnorderedList')}${bt('fmt', ui('list-ordered'), t('Liste numérotée', 'Numbered list'), 'insertOrderedList')}<span id="tab" hidden><hr><button type="button" class="w" data-a="ligne">${ui('plus')}${t('Ligne', 'Row')}</button><button type="button" class="w" data-a="colonne">${ui('plus')}${t('Colonne', 'Column')}</button>${bt('sanstab', ui('trash-2'), t('Supprimer le tableau', 'Delete table'))}</span>`);
  const noeud = () => { const n = getSelection().anchorNode; return n && corps.contains(n) ? n.nodeType === 3 ? n.parentElement : n : null };
  /** Garde la sélection (la liste de styles et le champ du lien prennent le curseur) et montre ce qui est actif. */
  function vise() {
    const n = noeud(); if (!n) return; if (!tirage) montrer(bloc(n)); choix = getSelection().getRangeAt(0).cloneRange(); const b = n.closest('h1,h2,h3,blockquote,p'), dans = s => { const e = n.closest(s); return !!e && corps.contains(e) && e !== corps };
    $('#style').value = b && corps.contains(b) && b !== corps ? b.nodeName.toLowerCase() : 'p'; $('#tab').hidden = !dans('td');
    const al = n.closest('[align]')?.getAttribute('align') || 'left', liste = dans('ol') ? 'insertOrderedList' : dans('ul') ? 'insertUnorderedList' : '';
    for (const x of tb.querySelectorAll('[data-a=fmt],[data-a=al],[data-a=surligner]')) { const v = x.dataset.v; x.setAttribute('aria-pressed', x.dataset.a === 'al' ? al === v : x.dataset.a === 'surligner' ? dans('mark') : /List$/.test(v) ? liste === v : document.queryCommandState(v)) }
  }
  const revenir = () => { corps.focus({ preventScroll: true }); if (choix && corps.contains(choix.startContainer)) { const s = getSelection(); s.removeAllRanges(); s.addRange(choix) } else if (!noeud()) { getSelection().selectAllChildren(corps); getSelection().collapseToEnd() } };
  const cmd = (c, v) => { revenir(); document.execCommand(c, false, v); vise(); saveSoon() }, inserer = x => { if (!vues.hidden) pagesVues(false); cmd('insertHTML', x); if (phone()) { tab = ''; show() } };
  const cellules = f => { const td = noeud()?.closest('td'); if (!td) return; f(td, td.parentNode, td.closest('table')); vise(); save() }, case0 = () => h('td', h('br'));
  async function image() { const [f] = await C.pick('image/*'); if (!f) return; try { inserer(`<img src="${(await picShrink(f, 1400)).u}"><p><br></p>`) } catch (e) { C.fail(e) } }

  /* ---- panneaux ---- */
  const COUL = ['#0b6b4f', '#131113', '#5f6b51', '#123a63', '#2545f0', '#6b4fb3', '#d9417a', '#7a1f2b', '#a8402a', '#e8533a'], bascule = (c, l) => `<button class="tog" role="switch" data-a="tog" data-v="${c}" aria-checked="${!!S[c]}">${l}<i></i></button>`, champ = (c, l) => `<label class="f"><span>${l}</span><input data-f="${c}" value="${esc(S[c])}" autocomplete="off"></label>`;
  const V = {
    modeles: () => `<h2>${t('Modèles', 'Templates')}</h2><div class="scroll"><h3>${t('Couleur', 'Colour')}</h3><div class="sws duos">${COUL.map(c => `<button data-a="col" data-v="${c}" aria-label="${c}" aria-pressed="${c === S.col}" style="background:${c}"></button>`).join('')}<label class="any" title="${t('Autre couleur', 'Other colour')}"><input type="color" id="autre" value="${S.col}" aria-label="${t('Autre couleur', 'Other colour')}"></label></div><button class="tx pol" data-a="police"><span>${t('Police', 'Font')}</span><b style="font-family:&quot;Cu${S.font}&quot;">${esc(C.fontName(S.font))}</b></button><label class="cu"><span>${t('Taille du texte', 'Text size')}</span><input type="range" id="taille" min="9" max="15" step=".5" value="${S.size}"><output>${S.size}</output></label><h3 class="ti2">${t('Pages de garde', 'Cover pages')}</h3><div class="ths">${GARDES.map(g => `<button class="th" data-a="tpl" data-v="${g[0]}" aria-pressed="${S.cover && g[0] === S.tpl}"><span class="pv" data-tp="${g[0]}"></span><span class="nm">${t(g[1], g[2])}</span></button>`).join('')}</div></div>`,
    garde: () => `<h2>${t('Page de garde', 'Cover')}</h2><p class="note">${t('Remplissez ici, ou écrivez directement sur la page.', 'Fill in here, or write straight on the page.')}</p><div class="scroll">${champ('title', t('Titre', 'Title'))}${champ('sub', t('Sous-titre', 'Subtitle'))}${champ('by', t('Auteur', 'Author'))}${champ('info', t('Précision', 'Details'))}${S.cover ? `<p class="note">${t('Faites glisser un texte pour le mettre où vous voulez.', 'Drag a text to put it wherever you like.')}</p>` : ''}${S.cover ? bascule('bloc', t('Grouper les textes de la garde', 'Group the cover texts')) : ''}${S.pos ? `<button class="alt full" data-a="pos0">${ui('undo-2')}${t('Remettre les textes à leur place', 'Put the texts back in place')}</button>` : ''}${bascule('cover', t('Page de garde', 'Cover page'))}${bascule('toc', t('Sommaire automatique', 'Automatic outline'))}${bascule('num', t('Numéros de page', 'Page numbers'))}${bascule('just', t('Texte justifié', 'Justified text'))}<p class="note">${t('Le sommaire se fait avec vos titres. Il apparaît dans « Voir les pages » et dans le fichier.', 'The outline is built from your headings. It shows in “See the pages” and in the file.')}</p></div>`,
    plans: () => `<h2>${t('Plans', 'Outlines')}</h2><p class="note">${t('Le texte actuel sera remplacé. « Annuler » le ramène.', 'This replaces the current text. “Undo” brings it back.')}</p><div class="scroll">${Object.entries(plans).map(([v, [n]]) => `<button class="tx mid" data-a="plan" data-v="${v}">${n}</button>`).join('')}</div>`,
    inserer: () => `<h2>${t('Insérer', 'Insert')}</h2><p class="note">${t('Ajouté là où se trouve votre curseur.', 'Added where your cursor is.')}</p><div class="scroll ins">${[['image', ui('image'), 'Image', 'Image'], ['tableau', IC.table, 'Tableau', 'Table'], ['fmt', ui('list'), 'Liste', 'List', 'insertUnorderedList'], ['fmt', ui('list-ordered'), 'Liste numérotée', 'Numbered list', 'insertOrderedList'], ['bloc', IC.citation, 'Citation', 'Quote', 'blockquote'], ['saut', IC.saut, 'Saut de page', 'Page break']].map(([a, i, f, e, v = '']) => `<button class="tx" data-a="${a}" data-v="${v}">${i}${t(f, e)}</button>`).join('')}</div>`,
    importer: () => `<h2>${t('Importer', 'Import')}</h2><div class="scroll"><button class="drop" data-a="ouvrirf">${ui('cloud-upload')}<b>${t('Ouvrir un fichier Word', 'Open a Word file')}</b><span>${t('Ou un fichier texte, Markdown ou HTML', 'Or a text, Markdown or HTML file')}</span></button><p class="note">${t('Le fichier est lu sur votre appareil. Le texte actuel sera remplacé, « Annuler » le ramène.', 'The file is read on your device. It replaces the current text, “Undo” brings it back.')}</p></div>`,
    docs: () => `<h2>${T.doc}</h2><div class="scroll"><button class="alt full" data-a="new">${ui('plus')}${t('Nouveau document', 'New document')}</button><div class="docs">${liste.map(x => `<div class="thx"><button class="tx" data-a="ouvrir" data-v="${esc(x.id)}" aria-pressed="${x.id === S.id}">${esc(x.nom)}</button>${x.id === S.id ? '' : `<button class="sup" data-a="oublier" data-v="${esc(x.id)}" aria-label="${t('Supprimer', 'Delete')}">${ui('trash-2')}</button>`}</div>`).join('')}</div><p class="note">${t('Vos documents sont gardés sur cet appareil.', 'Your documents are kept on this device.')}</p></div>`
  };
  function show(garde) {
    if (garde && panel.contains(document.activeElement) && /^(INPUT|TEXTAREA)$/.test(document.activeElement.nodeName)) return; const y = garde ? panel.querySelector('.scroll')?.scrollTop : 0, f = garde && panel.contains(document.activeElement) && document.activeElement.dataset;
    if (tab) last = tab; app.classList.toggle('shut', !tab); put($('#cvrail'), RAIL.map(([id, n, i]) => `<button data-a="tab" data-v="${id}" aria-pressed="${tab === id}"><i>${uiBarre(i)}</i>${n}</button>`).join(''));
    put(panel, tab ? `<button id="grab" data-a="fold" aria-label="${t('Fermer le panneau', 'Close panel')}">${ui('x')}</button>` + V[tab]() : '');
    for (const e of panel.querySelectorAll('[data-tp]')) { const g = gardeDe(e.dataset.tp), p = dessin(g[0] === S.tpl ? S : { ...S, ...accord(g) }, false); p.inert = true; e.append(p); e.style.setProperty('--k', e.clientWidth / PW) }
    if (y) panel.querySelector('.scroll').scrollTop = y; if (f?.a) [...panel.querySelectorAll(`[data-a="${f.a}"]`)].find(e => e.dataset.v === f.v)?.focus({ preventScroll: true });
  }
  /** Un modèle apporte sa couleur et sa police, sauf si la personne a choisi les siennes. */
  const accord = g => { const a = gardeDe(S.tpl); return { tpl: g[0], pos: undefined, ...(S.font === a[3] ? { font: g[3] } : {}), ...(S.col === a[4] ? { col: g[4] } : {}) } };

  /* ---- sortie ---- */
  function dialogue() { const n = t('Télécharger le document', 'Download the document'); put(modal, `<div role="dialog" aria-modal="true" aria-label="${n}"><div class="row"><h2>${n}</h2><button data-a="close" aria-label="${t('Fermer', 'Close')}">${ui('x')}</button></div>${[['pdf', 'PDF', t('Pour rendre, imprimer ou envoyer. La mise en page ne bouge pas.', 'To hand in, print or send. The layout stays put.'), t('Conseillé', 'Recommended')], ['word', 'Word', t('Pour continuer dans Word. La page de garde y est simplifiée.', 'To carry on in Word. The cover page is simpler there.')]].map(([a, b, c, e]) => `<button class="ch" data-a="${a}">${ui('file-text')}<span><b>${b}</b>${c}</span>${e ? `<em>${e}</em>` : ''}</button>`).join('')}<button class="ch" data-a="suite">${ui('layers')}<span><b>${t('Continuer avec ce PDF', 'Continue with this PDF')}</b>${t('Le compresser, le signer, le fusionner ou le mettre en ZIP, sans le télécharger.', 'Compress, sign, merge or zip it, without downloading it.')}</span></button></div>`); modal.hidden = false; modal.querySelector('.ch').focus() }
  async function sortie(b, f, ext) { if (b.disabled) return; b.disabled = true; b.classList.add('wait'); try { save(); const x = await f(S, corps); modal.hidden = true; await C.save(ext === 'pdf' ? new Blob([x], { type: 'application/pdf' }) : x, `${titre()}.${ext}`, { tool: outil, state: etat() }) } catch (e) { C.fail(e) } b.disabled = false; b.classList.remove('wait') }
  const remplacer = (html, nom) => { save(); corps.innerHTML = clean(html); if (nom) S.title = nom; choix = null; if (!vues.hidden) pagesVues(false); chg() };

  const A = {
    tab: v => { tab = tab === v && phone() ? '' : v; show() }, fold: () => { tab = tab ? '' : last; show() }, undo: () => go(-1), redo: () => go(1),
    tpl: v => { Object.assign(S, accord(gardeDe(v)), { cover: true }); chg(); cv.scrollTop = 0 }, col: v => { S.col = v; chg() }, tog: v => { S[v] = !S[v]; chg() },
    pos0: () => { S.pos = undefined; chg() },
    police: async () => { try { await (await import('../font-picker.js')).openPicker({ value: S.font, full: true }, police) } catch (e) { C.fail(e) } },
    plan: v => { remplacer(plans[v][1], plans[v][0]); toast(t('Plan ajouté.', 'Outline added.')) },
    fmt: v => { if (!vues.hidden) pagesVues(false); cmd(v) }, bloc: v => { if (!vues.hidden) pagesVues(false); cmd('formatBlock', `<${v}>`) },
    al: v => {
      revenir(); const q = getSelection().getRangeAt(0), touche = () => [...corps.querySelectorAll('p,h1,h2,h3,td,blockquote')].filter(e => getSelection().getRangeAt(0).intersectsNode(e)); let l = [...corps.querySelectorAll('p,h1,h2,h3,td,blockquote')].filter(e => q.intersectsNode(e));
      if (!l.length) { document.execCommand('formatBlock', false, '<p>'); l = touche() } for (const e of l) { e.style.textAlign = ''; v === 'left' ? e.removeAttribute('align') : e.setAttribute('align', v) } vise(); save()
    },
    surligner: () => { revenir(); const s = getSelection(), m = noeud()?.closest('mark'); if (m) { m.replaceWith(...m.childNodes); vise(); return save() } if (s.isCollapsed) return toast(t('Sélectionnez d’abord du texte.', 'Select some text first.')); cmd('insertHTML', h('mark', s.getRangeAt(0).cloneContents()).outerHTML) },
    'p-lien': (v, b) => { if (!pop.hidden) { pop.hidden = true; return } const a = noeud()?.closest('a'); put(pop, `<form id="lien"><label class="f"><span>${t('Adresse du lien', 'Link address')}</span><input required inputmode="url" autocomplete="off" placeholder="https://…" value="${esc(a?.getAttribute('href') || '')}"></label><button class="cta full">${t('Mettre le lien', 'Add link')}</button>${a ? `<button type="button" class="alt full" data-a="sanslien">${t('Enlever le lien', 'Remove link')}</button>` : ''}</form>`); pop.hidden = false; if (!phone()) { const r = b.getBoundingClientRect(), z = app.getBoundingClientRect(); pop.style.left = Math.max(8, Math.min(z.width - pop.offsetWidth - 8, r.left - z.left)) + 'px'; pop.style.top = r.bottom - z.top + 10 + 'px' } else pop.style.left = pop.style.top = ''; pop.querySelector('input').focus() },
    sanslien: () => { pop.hidden = true; revenir(); const a = noeud()?.closest('a'); if (a) { a.replaceWith(...a.childNodes); save() } },
    ligne: () => cellules((td, tr) => tr.after(h('tr', ...[...tr.cells].map(case0)))), colonne: () => cellules((td, tr, tbl) => { const i = td.cellIndex; for (const r of tbl.rows) (r.cells[i] || r.lastElementChild)?.after(case0()) }), sanstab: () => cellules((td, tr, tbl) => tbl.remove()),
    image, tableau: () => inserer('<table>' + '<tr><td><br></td><td><br></td><td><br></td></tr>'.repeat(3) + '</table><p><br></p>'), saut: () => inserer('<hr><p><br></p>'),
    ouvrirf: async () => { const [f] = await C.pick('.docx,.txt,.md,.html,.htm'); if (f) await ouvrirFichier(f) },
    new: () => { save(); garder(); S = { ...neuf(), title: t('Nouveau document', 'New document'), html: '<p><br></p>', tpl: S.tpl, font: S.font, col: S.col, size: S.size }; reprendre() },
    ouvrir: async v => { if (v === S.id) return; const st = await C.kv.get('rapport:' + v); if (!st) return; save(); garder(); S = lire(st); await C.needFonts([S.font]).catch(() => { }); reprendre() },
    oublier: async v => { liste = liste.filter(x => x.id !== v); show(1); await C.kv.del('rapport:' + v); C.kv.put('rapports', liste) },
    voir: () => pagesVues(vues.hidden), 'z-': () => { zoom = Math.max(.25, k - .1); size() }, 'z+': () => { zoom = Math.min(2, k + .1); size() }, z0: () => { zoom = 0; size() },
    dl: dialogue, pdf: (v, b) => sortie(b, enPdf, 'pdf'), word: (v, b) => sortie(b, enWord, 'docx'), suite: (v, b) => C.carry(() => A.pdf(v, b)).catch(C.fail), close: () => { modal.hidden = true }
  };
  function reprendre() { corps.innerHTML = S.html; H = []; hi = -1; choix = null; tout(); save(); garder(); show(1); cv.scrollTop = 0 }
  async function ouvrirFichier(f) { app.classList.add('wait'); try { const x = await readDoc(f); if (!x.trim()) throw Error(t('Ce document est vide.', 'This document is empty.')); remplacer(x, C.base(f.name)); toast(t('Document ouvert. Vous pouvez annuler.', 'Document opened. You can undo.')) } catch (e) { C.fail(e) } app.classList.remove('wait') }

  /* ---- gestes ---- */
  ecoute(tb, 'pointerdown', ev => { if (ev.target.closest('button')) ev.preventDefault() }); ecoute(tb, 'mousedown', ev => { if (ev.target.closest('button')) ev.preventDefault() });
  ecoute(app, 'click', ev => { if (ev.target === modal) return A.close(); const b = ev.target.closest('[data-a]'); if (b) return void A[b.dataset.a]?.(b.dataset.v, b); if (!ev.target.closest('#pop')) pop.hidden = true });
  ecoute($('#style'), 'change', ev => cmd('formatBlock', `<${ev.target.value}>`));
  ecoute(app, 'submit', ev => { ev.preventDefault(); let u = pop.querySelector('input').value.trim(); const lu = u; if (!u) return; if (!/^(https?:|mailto:|tel:)/i.test(u)) u = /^\S+@\S+$/.test(u) ? 'mailto:' + u : 'https://' + u; pop.hidden = true; revenir(); const a = noeud()?.closest('a'); if (a) { a.setAttribute('href', u); return save() } if (getSelection().isCollapsed) cmd('insertHTML', `<a href="${esc(u)}">${esc(lu)}</a>`); else cmd('createLink', u) });
  ecoute(document, 'selectionchange', vise);
  ecoute(corps, 'input', () => { saveSoon(); size() }); ecoute(corps, 'focus', () => coque.classList.add('ecrit')); ecoute(corps, 'blur', () => { coque.classList.remove('ecrit'); if (tm) save() });
  ecoute(corps, 'click', ev => { if ((ev.ctrlKey || ev.metaKey) && ev.target.closest('a')) open(ev.target.closest('a').href, '_blank', 'noopener') });
  ecoute(corps, 'paste', ev => {
    const img = [...ev.clipboardData.files].find(f => f.type.startsWith('image/')), riche = ev.clipboardData.getData('text/html'), x = ev.clipboardData.getData('text/plain'); if (!x && !riche && !img) return; ev.preventDefault(); ev.stopPropagation();
    if (img && !x) return void picShrink(img, 1400).then(p => cmd('insertHTML', `<img src="${p.u}"><p><br></p>`)).catch(C.fail);
    if (riche) { const y = clean(riche), hd = noeud()?.closest('h1,h2,h3,blockquote'); if (hd && corps.contains(hd) && /<(p|h\d|ul|ol|table)\b/.test(y)) { if (hd.textContent.trim()) document.execCommand('insertParagraph'); document.execCommand('formatBlock', false, '<p>') } return void document.execCommand('insertHTML', false, y) }
    document.execCommand('insertHTML', false, x.includes('\n') ? x.split(/\n\s*\n/).map(p => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('') : esc(x))
  });
  /* page de garde : on écrit dessus, un collage reste du texte simple */
  const g = $('#garde'); ecoute(g, 'input', ev => { const p = ev.target.dataset.p; if (!CHAMPS.includes(p)) return; S[p] = ev.target.textContent.replace(/\s+/g, ' '); const f = panel.querySelector(`[data-f=${p}]`); if (f) f.value = S[p]; if (p === 'title') $('#docname').value = S.title; saveSoon() });
  ecoute(g, 'focusout', ev => { if (ev.target.dataset.p) { save(); setTimeout(() => { if (!mort && !tirage && !g.contains(document.activeElement)) { couverture(); if (prise?.dataset.p) montrer($(`#garde [data-p=${prise.dataset.p}]`)) } }) } });
  ecoute(g, 'paste', ev => { ev.preventDefault(); ev.stopPropagation(); document.execCommand('insertText', false, ev.clipboardData.getData('text/plain').replace(/\s+/g, ' ')) });
  ecoute(panel, 'input', ev => { const e = ev.target; if (e.dataset.f) { S[e.dataset.f] = e.value; tout(); saveSoon() } else if (e.id === 'taille') { S.size = +e.value; e.nextElementSibling.textContent = e.value; tout(); saveSoon() } else if (e.id === 'autre') { S.col = e.value; tout(); saveSoon() } });
  ecoute(panel, 'change', ev => { if (/^(taille|autre)$/.test(ev.target.id)) { ev.target.blur(); chg() } });
  ecoute($('#docname'), 'input', ev => { S.title = ev.target.value; couverture(); saveSoon() }); ecoute($('#docname'), 'blur', () => { $('#docname').value = titre() });
  ecoute(cv, 'dragover', ev => { if (ev.dataTransfer.types.includes('Files')) ev.preventDefault() }); ecoute(cv, 'drop', ev => { const f = ev.dataTransfer.files[0]; if (!f) return; ev.preventDefault(); ev.stopPropagation(); if (f.type.startsWith('image/')) picShrink(f, 1400).then(p => inserer(`<img src="${p.u}"><p><br></p>`)).catch(C.fail); else ouvrirFichier(f) });
  ecoute(window, 'pagehide', () => save());
  ecoute(window, 'keydown', ev => {
    if (document.querySelector('.cl-modal,dialog[open]')) return; const cle = ev.key.toLowerCase(), mod = ev.metaKey || ev.ctrlKey, champs = ev.target.closest?.('input,textarea');
    if (ev.key === 'Escape') { if (!modal.hidden) return A.close(); pop.hidden = true; return } if (ev.key === 'Enter' && ev.target.dataset?.p) { ev.preventDefault(); return ev.target.blur() }
    if (mod && !champs && (cle === 'z' || cle === 'y')) { ev.preventDefault(); go(cle === 'y' || ev.shiftKey ? 1 : -1) }
  });
  document.execCommand('defaultParagraphSeparator', false, 'p');
  C.live.read = () => { save(); return etat() }; C.live.title = titre;
  C.kv.get('rapports').then(l => { if (Array.isArray(l) && !mort) { liste = l; if (tab === 'docs') show(1) } });
  corps.innerHTML = S.html; if (phone()) tab = ''; tout(); save(); show(); const ro = new ResizeObserver(() => size()); ro.observe(cv); ro.observe(sheet);
  return () => { if (tm) save(); mort = true; tour++; clearTimeout(tm); ro.disconnect(); ote.forEach(f => f()); if (partage) document.querySelector('.t-head')?.append(partage); coque.remove() };
}
