/**
 * Éditeur de CV : une barre à gauche, des panneaux, et la page que l'on modifie directement. Les modèles sont ceux de docs.js et templates/.
 * La lettre et la facture utilisent le même éditeur : `G` (genres.js) dit ce qui change. `G` est vide pour un CV.
 */
import { choix, cvId } from '../suivi.js';
import * as C from '../core.js';
import { h, lang, t } from '../core.js';
import { api, me } from '../../core/cloud/api.ts';
import { needPlus, signIn } from '../../ui/cloud/account.ts';
import { unlock } from '../packs/pack.js';
import { matchAd } from '../../ui/tools/cv-builder/cv-match.ts';
import { cvBase as cvBase0, cvDef, cvFit, cvPdf, draft, FIT, known, pdf as enBytes, roundPic, sampleFor, saved } from '../docs.js';
import { cvWord } from '../docs-more.js';
import { cvFonts, cvReady, NEW } from '../templates/cv.js';
import { deep } from '../templates/cv-parts.js';
import { premium } from '../premium.js';
import { ofType, STYLES, thumb as vignette } from '../templates/list.js';
import { EN } from './en.js';
import { ANIMS, DEGRADES, FORMANIM, FORMES, FR, formeSvg, GRAPHES, ICONES, ILLUS, LIGNES, MOUV, ui } from './formes.js';
import { COUV, uiBarre } from './icones.js';
import { poignee, suivre, tirer } from './deplacer.js';
import { LOGOS } from './logos.js';
import { PASS, passLink, prixPass, tool as toolOf, url as toolUrl } from '../views.js';
import { BLOCS, blocSel, clair, dessin, EFFETS, EFFETS2, esc, fxObjet, fxTexte, IMG, places, PUCES, puces, src } from './pieces.js';
import { marked, mesurer, pages, PH, render } from './rendu.js';
import { ATS } from './ats.js';
import './editeur.css';
/** Lettre pour un emploi, ou lettre pour régler un problème. */
const EMPLOI = /candidat|recrut|embauch|\bpostes?\b|\bemploi|\bstages?\b|alternance|\bCV\b|\bapply|application|position|hiring|internship|\bjob\b/i;

const TITRES_CV = { profile: 'Profil', exp: 'Expériences', edu: 'Formation', skills: 'Compétences', langs: 'Langues', hobbies: 'Centres d’intérêt', certs: 'Certifications' };
const idCv = () => Date.now().toString(36) + (Math.random() * 1e4 | 0), liste1 = s => String(s || '').split(/[,;\n]+/).map(x => x.trim()).filter(Boolean), lignes = s => String(s || '').split('\n').map(x => x.replace(/^[•\-–*]\s*/, '').trim()).filter(Boolean);
/** Documents faits avec un modèle devenu payant ensuite. */
const CLE_ANCIENS = 'modeles-anciens';
const vide = () => ({ name: '', title: '', email: '', phone: '', city: '', web: '', profile: '', exp: [], edu: [], skills: [], langs: [], hobbies: [], certs: [] });
/** Mots propres au genre ouvert : « votre CV » devient « votre lettre ». */
let dico = [];
const dit = x => dico.reduce((a, [de, vers]) => a.replace(de, vers), x), tr1 = x => dit(lang() ? EN[x] || x : x);
/** Pose du HTML sous une CSP stricte : les styles passent par le DOM, et l'anglais est mis en place. `data-nt` : texte de la personne. */
function put(e, html) {
  e.innerHTML = html.replace(/ style="/g, ' data-st="'); for (const x of e.querySelectorAll('[data-st]')) { x.style.cssText = x.dataset.st; x.removeAttribute('data-st') }
  if (!lang() && !dico.length || e.id === 'els') return; const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode());) { const s = n.data.trim(), v = s && tr1(s); if (v !== s && !n.parentNode.closest('[data-nt],textarea')) n.data = n.data.replace(s, () => v) }
  for (const x of e.querySelectorAll('[aria-label],[title],[placeholder]')) for (const a of ['aria-label', 'title', 'placeholder']) { const v = x.getAttribute(a); if (v && tr1(v) !== v) x.setAttribute(a, tr1(v)) }
}
const jobs = l => (l || []).filter(e => e && (e.role || e.place || e.text || e.dates)).map(e => ({ r: e.role || '', p: e.place || '', d: e.dates || '', l: lignes(e.text) }));
/** Les données, telles que le site les garde (brouillon, projet en ligne), vers celles de l'éditeur. Les photos sont mises de côté dans IMG. */
function contenu(d) { const img = 'p' + idCv(); if (d.photo) { IMG[img] = d.photo; IMG[img + 'r'] = d.round || d.photo } return { img: d.photo ? img : null, d: { ...vide(), name: d.name || '', title: d.title || '', email: d.email || '', phone: d.phone || '', city: d.city || '', web: d.link || '', profile: d.profile || '', exp: jobs(d.exp), edu: jobs(d.edu), ...Object.fromEntries(['skills', 'langs', 'hobbies', 'certs'].map(k => [k, liste1(d[k])])) } } }
const poses = st => { const range = u => { if (!/^data:/.test(u || '')) return u; const id = 'i' + idCv() + Object.keys(IMG).length; IMG[id] = u; return id }; return { mv: st?.mv || {}, gr: st?.gr || [], els: (st?.els || []).map(e => ({ ...e, ...(e.k === 'img' ? { ref: range(e.ref) } : {}), ...(e.img ? { img: range(e.img) } : {}) })) } };
const versPoses = S => ({ mv: S.mv, ...(S.gr?.length ? { gr: S.gr } : {}), els: S.els.map(e => ({ ...e, ...(e.k === 'img' ? { ref: src(e.ref) } : {}), ...(e.img ? { img: src(e.img) } : {}) })) });
function depuisSt(st) {
  const s = st.s || {}, cvBase = cvBase0;
  return { id: s.id || idCv(), nom: s.nom || '', own: !!st.own, tpl: String(known(s.tpl) ?? 'boutique'), col: s.col || null, font: s.f || s.hf ? [s.hf || cvBase(known(s.tpl) ?? 'boutique').hf, s.f || cvBase(known(s.tpl) ?? 'boutique').f] : null, z: s.zoom || 1, photo: s.photo !== false, une: s.one !== false, ord: s.ord || '', off: s.off ? s.off.split(' ') : [], ad: s.ad || '', ...contenu(st.d || {}), ...poses(st) }
}
/** Et le retour. `court` : seulement ce qu'il faut pour dessiner. */
function versSt(S, court) {
  const d = S.d, j = l => l.map(e => ({ role: e.r, place: e.p, dates: e.d, text: e.l.join('\n') })), { web, ...r } = d, s = { tpl: known(S.tpl), photo: S.photo, one: S.une, col: S.col, f: S.font?.[1] || '', hf: S.font?.[0] || '', zoom: S.z, ord: S.ord, off: S.off.join(' ') };
  const st = { own: true, d: { ...r, link: web, exp: j(d.exp), edu: j(d.edu), ...Object.fromEntries(['skills', 'langs', 'hobbies', 'certs'].map(k => [k, d[k].join(', ')])), photo: IMG[S.img] || null, round: IMG[S.img + 'r'] || null }, s };
  return court ? st : { ...st, s: { ...s, id: S.id, nom: S.nom, ad: S.ad }, ...versPoses(S) }
}
const COQUE = `<div id="app"><header id="top"><a class="logo" href="${lang() ? '/en/' : '/fr/'}" aria-label="Cutova"><svg width="28" height="28" viewBox="0 0 30 30" aria-hidden="true"><path d="M7 0h21L0 28V7a7 7 0 0 1 7-7Z" fill="currentColor"/><path d="M30 4v19a7 7 0 0 1-7 7H4Z" fill="#8f9b7e"/></svg><i>cutova</i></a><input id="docname" aria-label="Nom du CV" autocomplete="off"><div class="hist"><button data-a="undo" id="undo" aria-label="Annuler">${ui('undo-2')}</button><button data-a="redo" id="redo" aria-label="Rétablir">${ui('redo-2')}</button></div><span id="saved" role="status"></span>${passLink(lang())}<button class="cta" data-a="dl" id="dl" aria-label="Télécharger">${ui('download')}<span>Télécharger</span></button></header><nav id="cvrail" aria-label="Outils du CV"></nav><section id="panel"></section><button id="fold" data-a="fold" aria-label="Fermer le panneau">${ui('chevron-left')}</button><main id="cv"><div id="hold"><div id="sheet"></div></div></main><div id="zoom"><button data-a="z-" aria-label="Réduire">${ui('minus')}</button><button data-a="z0" id="zv" aria-label="Taille d’origine">100 %</button><button data-a="z+" aria-label="Agrandir">${ui('plus')}</button></div><div id="tb" hidden></div><div id="pop" hidden></div><div id="modal" hidden></div><div id="cvtoast" role="status"></div></div>`;

export default async function editeur(root, { k: outil, doc, tpl }) {
  const G = outil === 'resume-builder' ? null : (await import('./genres.js')).default[outil]; dico = G ? lang() ? G.words : G.mots : [];
  const TITRES = G?.titres || TITRES_CV, cvBase = G ? G.base : cvBase0, rang = G ? { liste: G.cle + 's', un: G.cle + ':' } : { liste: 'cvs', un: 'cv:' };
  const lireSt = st => G ? { id: st?.id || idCv(), nom: st?.nom || '', own: !!st, photo: true, ord: '', ad: '', ...G.depuis(st), ...poses(st) } : depuisSt(st || { d: {}, s: { tpl: 'boutique' } }), ecrireSt = S => G ? { ...G.vers(S), ...versPoses(S) } : versSt(S);
  /* rubrique d'un texte marqué, pour la lettre et la facture */
  const rubrique = p => { const [a, b] = p.split('.'); return a === 'lbl' ? G.etiquettes?.[b] || (TITRES[b] ? b : 'sum') : G.blocs[a] || a };
  const L = lang(), coque = h('div', { id: 'cved' }), $ = s => coque.querySelector(s), box = document.querySelector('.t-on'), ote = [], ecoute = (e, n, f, o) => { e.addEventListener(n, f, o); ote.push(() => e.removeEventListener(n, f, o)) };
  let S = lireSt(doc?.state || await saved(outil)); const offre = !G && !doc && new URLSearchParams(location.search).get('offre');
  /* venu de « Mes candidatures » : une copie du dernier CV, avec l'annonce déjà collée. L'autre CV ne change pas. */
  if (offre && S.id !== cvId(offre)) { const c = (await (await import('../suivi-base.js')).lire()).find(x => x.id === offre); if (c) Object.assign(S, { id: cvId(offre), nom: `CV ${c.boite || c.poste}`, ad: c.ad }) }
  const tplNeuf = tpl != null && known(tpl) !== known(S.tpl); if (!G && tpl != null && known(tpl) != null && known(tpl) !== known(S.tpl)) Object.assign(S, { tpl: String(known(tpl)), col: null });
  const exemple = async () => Object.assign(S, contenu(await sampleFor(known(S.tpl)))); if (!S.own && !G) await exemple(); await C.loadFaces();
  put(coque, COQUE); root.append(coque); const feuille = new CSSStyleSheet(); document.adoptedStyleSheets = [...document.adoptedStyleSheets, feuille]; if (box) $('#top').insertBefore(box, $('#dl'));
  const poig = h('button', { id: 'poig', type: 'button', tabIndex: -1, hidden: true, title: t('Glisser pour déplacer', 'Drag to move'), 'aria-label': t('Glisser pour déplacer', 'Drag to move') }); poig.innerHTML = ui('move');
  const app = $('#app'), panel = $('#panel'), sheet = $('#sheet'), hold = $('#hold'), cv = $('#cv'), tb = $('#tb'), pop = $('#pop'), modal = $('#modal');
  const RAIL = [['modeles', 'Modèles', 'layout-template'], ['infos', 'Mes infos', 'id-card'], ['outils', 'Candidature', 'wand-sparkles'], ['elements', 'Éléments', 'shapes'], ['texte', 'Texte', 'type'], ['importer', 'Importer', 'cloud-upload'], ['connect', 'Connecteurs', 'link'], ['mescv', 'Mes CV', 'folder']].filter(([id]) => !G || G.rail.includes(id));
  const COULEURS = ['#131113', '#5f6b51', '#1f6b66', '#1b4b9c', '#2545f0', '#6a2bd0', '#d9417a', '#a32a1d', '#dd3a1e', '#e55a0c', '#ffc20e', '#ffffff'];
  const PAIRES = [['Fraunces', 'DMSans', 'Chaleureux'], ['Instrument', 'DMSans', 'Magazine'], ['Bricolage', 'DMSans', 'Vivant'], ['Playfair', 'Lora', 'Classique'], ['Oswald', 'Lato', 'Direct'], ['Syne', 'DMSans', 'Original'], ['Cormorant', 'Garamond', 'Raffiné'], ['Jost', 'Jost', 'Net']];
  const GRAPH = { Barre: [200, 20], Anneau: [100, 100], Points: [200, 32], 'Étoiles': [200, 36], Jauge: [130, 78], Colonnes: [110, 110] };
  const PHOTOS = ['livre', 'latte-cut', 'violon', 'feuilles', 'loft', 'toile-cut'].map(n => `/app/samples/${n}.webp`), PNOM = Object.fromEntries(['Livre', 'Café', 'Violon', 'Feuilles', 'Intérieur', 'Toile'].map((n, i) => [PHOTOS[i], n]));
  /* connecteurs qui marchent sans compte à relier : nom, ce que ça apporte, bouton */
  const CONN = {
    whatsapp: ['WhatsApp', 'Envoyer le lien de votre CV', 'Envoyer'],
    gmail: ['Gmail', 'Envoyer le lien de votre CV', 'Envoyer'],
    ...(G ? {} : { linkedin: ['LinkedIn', 'Mettre votre profil dans le CV', 'Ajouter'],
    calendly: ['Calendly', 'Mettre un lien de rendez-vous dans le CV', 'Ajouter'] })
  };
  let ditPass = false, anciens = new Set(await C.kv.get(CLE_ANCIENS) || []);
  let tab = (offre || new URLSearchParams(location.search).get('onglet') === 'outils') && (!G || G.pack) ? 'outils' : 'modeles', cat = '', all = '', q = '', filtre = '', sel = null, secSel = null, txtSel = null, bloc = null, multi = null, plusieurs = false, seul = null, zoom = 0, k = 1, recE = [{ k: 'forme', ref: 'Rond' }, { k: 'ligne', ref: 'Trait' }, { k: 'icone', ref: 'phone' }, { k: 'ill', ref: 'laptop' }], H = [], hi = -1, ad = S.ad || '', items = [], plus = false, ia = null, dlApres = false, liste = [], nPages = 1, mort = false;
  const nz = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), phone = () => app.clientWidth < 760, get = p => p.split('.').reduce((o, x) => o?.[x], S.d), set = (p, v) => { const a = p.split('.'), l = a.pop(); a.reduce((o, x) => o[x], S.d)[l] = v }, sorte = () => !!NEW[S.tpl] && !G;

  /* ---- historique ---- */
  const mark = () => { $('#undo').disabled = hi < 1; $('#redo').disabled = hi >= H.length - 1 };
  function save() { let j = JSON.stringify(S); if (j === H[hi]) return; if (H.length && !S.own) { S.own = true; j = JSON.stringify(S) } H = H.slice(Math.max(0, hi - 60), hi + 1); H.push(j); hi = H.length - 1; mark(); $('#saved').textContent = t('Enregistré', 'Saved'); if (hi > 0) garder() }
  let tm; const saveSoon = () => { C.live.on?.(); $('#saved').textContent = t('Enregistrement…', 'Saving…'); clearTimeout(tm); tm = setTimeout(save, 600) };
  function go(n) { save(); if (!H[hi + n]) return; hi += n; S = JSON.parse(H[hi]); multi = null; plusieurs = false; if (ia?.fini) ia.fini = 0; sel = secSel = null; draw(); show(1); mark(); garder() }

  /* ---- page ---- */
  let pret = {}, prep;
  /** Polices et photo du modèle : attendues une fois, puis la page se dessine d'un coup. */
  const cleP = () => [S.tpl, S.img, S.photo, S.font, IMG[S.img]?.length, G?.attend?.(S)].join('|');
  function preparer() {
    const c = cleP(); if (prep === c) return; prep = c;
    (async () => {
      const st = G ? null : versSt(S, 1), els = [...S.els, ...Object.values(S.mv?.[S.tpl] || {})].map(e => e.f).filter(Boolean); const polices = [...(sorte() ? cvFonts(S.tpl, st.s) : [cvBase(S.tpl).f, cvBase(S.tpl).hf, ...(S.font || [])]), ...els]; await Promise.all([C.needFonts(polices), C.needItalics(polices)]);
      const ph = G ? await G.pret?.(S) : NEW[S.tpl] ? await cvReady(S.tpl, st.d, st.s) : null; await mesurer([ph, IMG[S.img], st?.d.photo, st?.d.round]); if (mort) return; pret = { c, ph }; if (prep === c) prep = null; if (cleP() === c) { draw(); show(1) }
    })().catch(e => { prep = null; C.fail(e) });
  }
  function dessinerPage(scale) {
    if (G) { const { at, def } = G.def(S, scale, true, pret.ph), r = render(def, { at, photo: IMG[S.img], edit: true, cle: rubrique }); puces(r.el, S.mv?.[S.tpl]); return r }
    const m = marked(S.d), st = versSt(S, 1), ph = pret.ph, r = render(cvDef({ ...m.d, photo: S.photo ? st.d.photo : null, round: st.d.round }, { ...st.s, scale, mark: m.mark }, ph), { at: m.at, photo: ph ? [ph] : [st.d.photo, st.d.round], edit: true });
    puces(r.el, S.mv?.[S.tpl]); return r
  }
  /* redessiner garde le curseur et la sélection du texte en cours, sauf si les numéros des lignes ont changé (perdre) */
  function draw(perdre) {
    const a = !perdre && sheet.contains(document.activeElement) && document.activeElement.dataset.p, g = getSelection(), z = a && g.rangeCount ? g.getRangeAt(0) : null;
    const o = z ? [z.startContainer, z.endContainer].map((n, i) => n.nodeType === 3 ? [z.startOffset, z.endOffset][i] : i ? 1e6 : 0) : [0, 0], o2 = z?.collapsed ? [o[0], o[0]] : o;
    IMG.moi = !G && IMG[S.img + 'r'] || '/app/samples/cv-camille.webp'; if (pret.c !== cleP()) preparer(); if (!pret.c) return;
    feuille.replaceSync(places(S.mv?.[S.tpl])); const box = sheet.querySelector('#page') || sheet.appendChild(h('div', { id: 'page' })); let r, n = 2;
    const essai = q => { r = dessinerPage(q * S.z); muet = true; box.replaceChildren(r.el); muet = false; return n = pages(r, S.une) }; sheet.classList.add('mesure');
    if (!S.une) essai(1); else { let a = sorte() ? 0 : 3, b = FIT.length - 1; at = Math.max(a, at); if (essai(FIT[at]) === 1) b = at; else a = at + 1; while (a < b) { const m = a + b >> 1; if (essai(FIT[m]) === 1) b = m; else a = m + 1 } if (at !== b || n > 1) essai(FIT[at = b]); if (n > 1) n = pages(r, false) }
    sheet.classList.remove('mesure');
    nPages = n; r.el.style.height = n * PH + 'px'; for (let i = 1; i < n; i++) r.el.append(h('i.brk', { style: { top: i * PH + 'px' } }));
    if (!sheet.querySelector('#els')) sheet.append(h('div', { id: 'els' }), poig); els(); size(); trous(); if (a) curseurA(a, o2);
  }
  let at = 3, muet = false;
  /** Lettre : les champs à compléter, écrits entre crochets, sont surlignés à l'écran, jamais dans le PDF. */
  const TROU = /\[[^\]\n]{2,60}\]/g;
  function trous() {
    if (G?.cle !== 'lettre' || !globalThis.Highlight) return; const l = [];
    for (const n of sheet.querySelectorAll('.pg [data-p]')) for (const x of n.childNodes) if (x.data) for (const m of x.data.matchAll(TROU)) { const r = new Range(); r.setStart(x, m.index); r.setEnd(x, m.index + m[0].length); l.push(r) } CSS.highlights.set('trou', new Highlight(...l))
  }
  function size() {
    const w = cv.clientWidth, h = cv.clientHeight, m = phone() ? 28 : 72, a = (w - m) / 794, b = Math.max((h - m) / 1123, .74); k = zoom || Math.min(a, phone() ? a : b, 1.15);
    sheet.style.transform = `scale(${k})`; hold.style.borderTopWidth = !phone() && w < 930 ? '122px' : ''; hold.style.width = 794 * k + 'px'; hold.style.height = sheet.offsetHeight * k + 'px'; $('#zv').textContent = Math.round(k * 100) + ' %'; bar();
  }
  function els() {
    put(sheet.querySelector('#els'), S.els.map(e => `<div class="el ${e.id === sel ? 'on' : ''}" data-e="${e.id}" style="left:${e.x}px;top:${e.y}px;width:${e.w}px;${e.k === 'txt' ? '' : `height:${e.h}px;`}transform:rotate(${e.r || 0}deg);opacity:${e.o ?? 1}"><div class="a ${e.an ? 'an-' + e.an : ''}">${dessin(e)}</div>${e.id === sel ? `<b class="hc h1" data-h="c"></b><b class="hc h2" data-h="c"></b><b class="hc h3" data-h="c"></b><b class="hc h4" data-h="c"></b>${'forme ligne txt deg'.includes(e.k) ? '<b class="hc hw" data-h="w"></b>' : ''}${'forme deg'.includes(e.k) ? '<b class="hc hh" data-h="h"></b>' : ''}<b class="hc hr" data-h="r">${ui('rotate-cw')}</b>` : ''}</div>`).join(''));
    sheet.style.setProperty('--u', 1 / k); bar();
  }
  const cur = () => S.els.find(e => e.id === sel);
  function add(it, x, y) {
    const e = { id: 'e' + Date.now().toString(36) + (Math.random() * 99 | 0), c: 'forme ligne icone graphe deg fleche fanim'.includes(it.k) ? (S.col || cvBase(S.tpl).col) : undefined, r: 0, ...it };
    const [w, h] = it.w ? [it.w, it.h] : { forme: [110, 110], ligne: [240, 20], icone: [46, 46], ill: [96, 96], graphe: GRAPH[it.ref], deg: [320, 200], cadre: [150, 150], img: [200, 200], fleche: [120, 120], fanim: [120, 120], mot: [190, 64], txt: [320, 0] }[it.k];
    if (x == null) { const r = cv.getBoundingClientRect(), s = sheet.getBoundingClientRect(), n = S.els.length % 5 * 18; x = Math.min(680, (r.left + r.width / 2 - s.left) / k + n); y = Math.min(1040, Math.max(60, (r.top + r.height / 2 - s.top) / k + n)) }
    Object.assign(e, { w, h, x: x - w / 2, y: y - (h || 30) / 2 }); S.els.push(e); sel = e.id; secSel = null; const { id, x: _x, y: _y, ...r } = it; if (it.k !== 'txt') recE = [r, ...recE.filter(o => o.k + o.ref !== it.k + it.ref)].slice(0, 8);
    if (phone()) { tab = ''; show() } els(); save();
  }

  /* ---- barre d'outils flottante ---- */
  const police = f => `<button data-a="p-font" class="pf" aria-label="Police" title="Police"><span data-nt style="font-family:Cu${f}">${C.fontName(f)}</span>${ui('chevron-down')}</button>`, coul = c => `<button data-a="p-col" class="ca" aria-label="Couleur du texte" title="Couleur du texte"><b>A</b><i style="background:${c}"></i></button>`;
  const boite = (v, l) => `<span class="sz"><button data-a="n-" aria-label="Moins">${ui('minus')}</button><input id="sz" inputmode="numeric" aria-label="${l}" title="${l}" value="${v}"><button data-a="n+" aria-label="Plus">${ui('plus')}</button></span>`, bt = (a, i, l, on) => `<button data-a="${a}" aria-label="${l}" title="${l}" aria-pressed="${!!on}">${i}</button>`, mot = (a, l, on) => `<button class="w" data-a="${a}" aria-pressed="${!!on}">${l}</button>`;
  const ESP = '<svg class="u" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3h10M12 3v9M3 18h18M6 15l-3 3 3 3M18 15l3 3-3 3"/></svg>', DAM = `<svg class="u" viewBox="0 0 24 24" fill="currentColor">${[0, 1, 2, 3].map(x => [0, 1, 2, 3].map(y => (x + y) % 2 ? '' : `<rect x="${2 + x * 5}" y="${2 + y * 5}" width="5" height="5" opacity="${1 - x * .25}"/>`).join('')).join('')}</svg>`;
  const hexa = c => '#' + ((c.match(/[\d.]+/g) || [0, 0, 0]).slice(0, 3).map(v => Math.round(c.startsWith('color') ? v * 255 : v).toString(16).padStart(2, '0')).join(''));
  /* `dep` : ce qui se déplace. Un texte bouge seul, un titre emmène sa rubrique, et « Tout le bloc » (`bloc`) change ce choix. */
  /* la cible de la barre : un élément posé, ou un bloc, une rubrique, un titre ou un texte du CV */
  const cle = () => secSel && (txtSel || secSel), dep = () => txtSel && !(bloc ?? txtSel.startsWith('h:')) ? txtSel : secSel, lire = () => cur() || S.mv?.[S.tpl]?.[cle()] || {}, cible = () => cur() || (((S.mv ||= {})[S.tpl] ||= {})[cle()] ||= {});
  const rendre = () => { if (cur()) els(); else draw() }, regle = o => { Object.assign(cible(), o); rendre(); save(); if (tab === 'modeles' && !cur()) show(1) };
  function encre() { const e = cur(); if (e) return { ...e, al: e.al || 'left' }; const n = sheet.querySelector(blocSel(cle())), p = lire(), g = getComputedStyle(n?.querySelector('[data-p]') || n || sheet); return { f: g.fontFamily.split(',')[0].replace(/["']/g, '').replace(/^Cu/, ''), c: hexa(g.color), s: Math.round(parseFloat(g.fontSize) * (!txtSel && p.k || 1)), b: g.fontWeight >= 600, i: g.fontStyle === 'italic', u: p.u, st: p.st, cas: g.textTransform === 'uppercase', al: p.al || ({ center: 'center', right: 'right', justify: 'justify' }[g.textAlign] || 'left'), an: p.an, fx: p.fx, o: p.o, li: p.li, ls: p.ls } }
  const AL = { left: 'start', center: 'center', right: 'end', justify: 'justify' };
  /* une seule barre : toujours au même endroit, toujours dans le même ordre */
  function bar() {
    const e = cur(), at = e ? sheet.querySelector(`[data-e="${e.id}"]`) : secSel && sheet.querySelector(blocSel(secSel)); let html = '';
    sheet.querySelectorAll('.pg .on,.pg .vise').forEach(x => x.classList.remove('on', 'vise'));
    if (sel || secSel) multi = null; if (multi && !(multi = multi.filter(c => noeuds(c).length)).length) multi = null;
    if (multi) {
      multi.forEach(c => noeuds(c).forEach(n => n.classList.add('on'))); const n = multi.length, g = entier(multi), poses = multi.every(c => c.startsWith('e:'));
      html = `<button class="grip" data-move aria-label="Glisser pour déplacer" title="Glisser pour déplacer">${ui('move')}</button><span class="lb" data-nt>${n < 2 ? t('Touchez les autres éléments', 'Tap the other items') : t(`${n} éléments`, `${n} items`)}</span>` + (n < 2 ? '' : g ? mot('degrouper', 'Dégrouper') : mot('grouper', 'Grouper', 1)) + (g ? '' : mot('fini', 'Annuler')) + (poses && n > 1 ? '<hr>' + bt('dup', ui('copy'), 'Dupliquer') + bt('del', ui('trash-2'), 'Supprimer') : '');
    } else if (at) {
      const x = encre(), l = !e && /^p:rows\.(\d+)\./.exec(txtSel || '')?.[1], fixe2 = G?.fixe.includes(secSel), texte = e ? e.k === 'txt' : secSel !== 'ph', rub = !e && !BLOCS[secSel], photo = !e && secSel === 'ph' || e?.k === 'cadre', fixe = e && 'fleche fanim'.includes(e.k), sep = '<hr>';
      if (!e) { sheet.querySelectorAll('.pg ' + blocSel(secSel)).forEach(n => n.classList.add('on')); if (txtSel) sheet.querySelector(blocSel(txtSel))?.classList.add('vise') }
      html = (e ? '' : `<button class="grip" data-move aria-label="Glisser pour déplacer" title="Glisser pour déplacer">${ui('move')}</button>` + (txtSel ? `<button class="w" data-a="bloc" aria-pressed="${dep() === secSel}" title="Déplacer tout le bloc, ou seulement ce texte">Tout le bloc</button>` : ''))
        + (groupeDe(seule()) ? mot('degrouper', 'Dégrouper') : mot('plusieurs', 'Grouper'))
        + (photo ? mot(e ? 'cimg' : 'photo', ui('image') + 'Changer') : '')
        + (texte ? police(x.f) + boite(x.s, 'Taille du texte') + coul(x.c) + bt('gras', '<b>B</b>', 'Gras', x.b) + bt('ital', ui('italic'), 'Italique', x.i) + bt('soul', ui('underline'), 'Souligné', x.u) + bt('barre', ui('strikethrough'), 'Barré', x.st) + bt('casse', '<span>aA</span>', 'Majuscules', x.cas) + bt('p-al', ui('text-align-' + AL[x.al]), 'Alignement') + (e || rub ? bt('p-li', ui('list'), 'Liste', x.li) : '') + bt('p-esp', ESP, 'Espacement') : '')
        + (e?.k === 'graphe' ? boite(e.v ?? 80, 'Niveau en %') : '') + (!texte && e?.c ? `<button data-a="p-col" aria-label="Couleur" title="Couleur"><i class="sw" style="background:${e.c}"></i></button>` : '')
        + bt('p-op', DAM, 'Transparence', x.o != null && x.o < 1) + sep + mot('p-fx', 'Effets', x.fx) + (fixe ? '' : mot('p-an', 'Animer', x.an)) + mot('p-pos', 'Position') + (e || rub ? sep : '') + (e ? bt('dup', ui('copy'), 'Dupliquer') : rub && (G ? G.ajout.includes(secSel) : secSel !== 'profile') ? bt('s-add', ui('plus'), 'Ajouter une ligne') : '') + (l ? bt('l-del', ui('trash-2'), t('Supprimer la ligne', 'Delete this line')) : '') + (G && !e && secSel === 'ph' ? bt('ph-del', ui('trash-2'), 'Supprimer') : '') + (e || rub && !fixe2 ? bt(e ? 'del' : 's-del', ui('trash-2'), e ? 'Supprimer' : 'Enlever la rubrique') : '');
    }
    sheet.querySelectorAll('.el.on').forEach(x => { if (x.dataset.e !== sel && !multi?.includes('e:' + x.dataset.e)) x.classList.remove('on') }); poignee(poig, sheet, multi ? cadre(multi) : !e && at && sheet.querySelector(blocSel(dep())), k); const id = multi ? multi.join() : sel || cle(); if (id !== tb.id2 && tb.id2 !== undefined) pop.hidden = true; tb.id2 = id;
    tb.hidden = !html; if (!html) { tb.h = ''; return } if (tb.h !== html) { const l = tb.scrollLeft; put(tb, html); tb.h = html; tb.scrollLeft = l }
    if (phone()) { tb.style.left = tb.style.top = tb.style.maxWidth = ''; return }
    const A = app.getBoundingClientRect(), C = cv.getBoundingClientRect(); tb.style.maxWidth = C.width - 24 + 'px'; tb.style.left = C.left - A.left + (C.width - tb.offsetWidth) / 2 + 'px'; tb.style.top = C.top - A.top + 12 + 'px';
  }
  function openPop(btn, html) { if (!pop.hidden && pop.dataset.f === btn.dataset.a) { pop.hidden = true; return } pop.dataset.f = btn.dataset.a; put(pop, html); pop.hidden = false; if (phone()) { pop.style.left = pop.style.top = ''; return } const r = btn.getBoundingClientRect(), A = app.getBoundingClientRect(); pop.style.left = Math.max(8, Math.min(A.width - pop.offsetWidth - 8, r.left - A.left)) + 'px'; let y = r.bottom - A.top + 10; if (y + pop.offsetHeight > A.height - 8) y = r.top - A.top - pop.offsetHeight - 10; pop.style.top = y + 'px' }
  const swatches = (a, c) => `<div class="sws">${COULEURS.map(x => `<button data-a="${a}" data-v="${x}" aria-label="Couleur ${x}" aria-pressed="${x === c}" style="background:${x}"></button>`).join('')}<label class="any" title="Autre couleur"><input type="color" data-c="${a}" value="${c || '#5f6b51'}" aria-label="Autre couleur"></label></div>`;

  /* ---- panneaux ---- */
  const search = (ph) => `<label class="find">${ui('search')}<input id="q" type="search" placeholder="${ph}" aria-label="Chercher" value="${esc(q)}" autocomplete="off"></label>`;
  /** Modèle du Pass, pas encore ouvert pour cette personne. Un document fait avant le 29/12/2026 garde le sien. */
  const reserve = id => premium(G ? G.cle : 'cv', id), ferme = () => reserve(S.tpl) && !plus && !anciens.has(`${S.id}:${S.tpl}`);
  const thumb = (id, n, a = 'tpl', v = id) => `<button class="th" data-a="${a}" data-v="${v}" aria-pressed="${a === 'tpl' ? id === S.tpl : v === S.id}"><span class="pv"${G ? ` data-tp="${id}"` : ''}>${G ? '' : `<img src="${vignette('cv', id, L)}" alt="" loading="lazy" decoding="async">`}</span>${a === 'tpl' && reserve(id) ? `<em class="pass-m" title="Pass Cutova">${PASS}</em>` : ''}<span class="nm" data-nt>${esc(n)}${a === 'tpl' && reserve(id) ? `<i class="vh">, Pass Cutova</i>` : ''}</span></button>`;
  const tile = it => { const i = items.push(it) - 1, n = it.k === 'ill' || it.k === 'icone' ? (L ? it.ref.replaceAll('-', ' ') : FR[it.ref] || it.ref) : it.k === 'img' ? PNOM[it.ref] || 'Votre image' : it.ref; return `<button class="it k-${it.k}" data-item="${i}" aria-label="${esc(n)}" title="${esc(n)}"><span class="a ${it.an ? 'an-' + it.an : ''}">${dessin({ ...it, c: it.k === 'forme' || it.k === 'ligne' || it.k === 'icone' ? 'currentColor' : it.c || '#5f6b51', w: it.k === 'ligne' ? 74 : it.k === 'mot' ? 80 : undefined })}</span></button>` };
  const CATS = {
    formes: { n: 'Formes', g: () => Object.fromEntries(Object.entries(FORMES).map(([g, l]) => [g, l.map(f => ({ k: 'forme', ref: f.n }))])) },
    lignes: { n: 'Lignes', g: () => Object.fromEntries(Object.entries(LIGNES).map(([g, l]) => [g, l.map(ref => ({ k: 'ligne', ref }))])) },
    icones: { n: 'Icônes', g: () => Object.fromEntries(Object.entries(ICONES).map(([g, l]) => [g, l.split(' ').map(ref => ({ k: 'icone', ref }))])) },
    illus: { n: 'Illustrations', g: () => Object.fromEntries(Object.entries(ILLUS).map(([g, l]) => [g, l.split(' ').map(ref => ({ k: 'ill', ref }))])) },
    anims: { n: 'Animations', g: () => Object.fromEntries(Object.entries(ANIMS).filter(([g]) => !L || g !== 'Mots animés').map(([g, l]) => [g, l.map(([k, ref, an]) => ({ k, ref, an }))])) },
    cadres: { n: 'Cadres photo', g: () => ({ 'Simples': ['Rond', 'Carré arrondi', 'Arche', 'Hexagone', 'Demi-rond'].map(ref => ({ k: 'cadre', ref })), 'Originaux': ['Fleur ronde', 'Badge', 'Tache', 'Cœur', 'Goutte', 'Trèfle', 'Galet'].map(ref => ({ k: 'cadre', ref })) }) },
    graphes: { n: 'Niveaux', g: () => ({ 'Montrer un niveau': GRAPHES.map(ref => ({ k: 'graphe', ref, v: 80 })) }) },
    photos: { n: 'Photos', g: () => ({ 'Photos libres': PHOTOS.map(ref => ({ k: 'img', ref })) }) },
    degrades: { n: 'Dégradés', g: () => ({ 'Fondus de couleur': Object.keys(DEGRADES).map(ref => ({ k: 'deg', ref })) }) }
  };
  const row = (g, l) => `<div class="row"><h3>${g}</h3>${l.length > 4 ? `<button class="more" data-a="all" data-v="${esc(g)}">Afficher tout</button>` : ''}</div><div class="strip"><div class="sc">${l.map(tile).join('')}</div>${l.length > 4 ? `<button class="nx" data-a="nx" aria-label="Voir la suite">${ui('chevron-right')}</button>` : ''}</div>`;
  const field = (p, l, area, plus = '') => `<label class="f"><span>${l}</span>${area ? `<textarea rows="${area}" data-i="${p}" id="i-${p.replaceAll('.', '-')}">${esc(Array.isArray(get(p)) ? get(p).join(G.listes[p] ? '\n\n' : '\n') : get(p))}</textarea>` : `<input ${plus} data-i="${p}" id="i-${p.replaceAll('.', '-')}" value="${esc(get(p))}">`}</label>`;
  const sw = (a, l, on, s = '') => `<button class="tog" role="switch" aria-checked="${on}" data-a="${a}"><span>${l}${s ? `<small>${s}</small>` : ''}</span><i></i></button>`;
  const D = (n, h, o) => `<details name="inf" ${o ? 'open' : ''}><summary>${n}${ui('chevron-down')}</summary><div>${h}</div></details>`;
  const V = {
    modeles() {
      const g = S.font || [cvBase(S.tpl).hf, cvBase(S.tpl).f], tous = G ? G.modeles : ofType('cv'), l = G ? tous : tous.filter(m => (!filtre || (filtre === 'pass' ? reserve(m.id) : filtre === 'libre' ? !reserve(m.id) : m.st.includes(filtre))) && nz(m.n.join(' ') + ' ' + m.kw).includes(nz(q)));
      return (G ? `<h2>Modèles</h2>` : search('Métier, style, nom du modèle') + `<div class="chips">${[['', 'Tous'], ['pass', t('Avec le Pass', 'With the Pass')], ['libre', t('Gratuits', 'Free')], ...Object.keys(STYLES).filter(s => tous.some(m => m.st.includes(s))).map(s => [s, STYLES[s][0]])].map(([v, f]) => `<button data-a="fil" data-v="${v}" aria-pressed="${v === filtre}">${f}</button>`).join('')}</div>`) + `<div class="glo"><button data-a="p-gcol"><i class="sw" style="background:${S.col || cvBase(S.tpl).col}"></i>Couleur</button><button data-a="p-gfont"><b style="font-family:Cu${g[0]}">Aa</b>Police</button></div><div class="scroll"><div class="row"><h3>${t(l.length + (l.length > 1 ? ' modèles' : ' modèle'), l.length + (l.length === 1 ? ' template' : ' templates'))}</h3></div><div class="ths">${l.map(m => thumb(m.id, m.n[L])).join('')}</div>${l.length ? '' : '<p class="note">Aucun modèle trouvé. Essayez « étudiant » ou « cuisine ».</p>'}</div>`;
    },
    infos() {
      if (G) return `<h2>Mes infos</h2><p class="note">Remplissez ici, ou écrivez directement sur le CV.</p><div class="scroll">${G.infos(E, S)}</div>`;
      const J = (key, a, b) => S.d[key].map((j, i) => `<fieldset><legend data-nt>${esc(j.r) || t('Nouveau', 'New')}</legend><button class="x" data-a="jdel" data-v="${key}.${i}" aria-label="Supprimer">${ui('trash-2')}</button>${field(`${key}.${i}.r`, a)}${field(`${key}.${i}.p`, b)}${field(`${key}.${i}.d`, 'Dates')}<label class="f"><span>Détails, un par ligne</span><textarea rows="3" data-j="${key}.${i}.l">${esc(j.l.join('\n'))}</textarea></label></fieldset>`).join('') + `<button class="alt" data-a="jadd" data-v="${key}">${ui('plus')}Ajouter</button>`, T = key => `<div class="tags" data-nt>${S.d[key].map((s, i) => `<span>${esc(s)}<button data-a="jdel" data-v="${key}.${i}" aria-label="${t('Enlever', 'Remove')} ${esc(s)}">${ui('x')}</button></span>`).join('')}</div><form data-add="${key}"><input id="add-${key}" placeholder="Ajouter, puis Entrée" aria-label="Ajouter"></form>`;
      return `<h2>Mes infos</h2><p class="note">Remplissez ici, ou écrivez directement sur le CV.</p><div class="scroll">` + D('Coordonnées', `<div class="mep"><img src="${esc(src('moi'))}" alt=""><button class="alt" data-a="photo">Changer la photo</button></div>` + (cvBase(S.tpl).ph ? sw('ph', 'Photo sur le CV', S.photo) : '') + field('name', 'Prénom et nom') + field('title', 'Métier recherché') + field('email', 'E-mail') + field('phone', 'Téléphone') + field('city', 'Ville') + field('web', 'Site web'), 1) + D('Profil', field('profile', 'Vous en deux phrases', 4)) + D('Expériences', J('exp', 'Poste', 'Entreprise, ville')) + D('Formation', J('edu', 'Diplôme', 'École, ville')) + D('Compétences', T('skills')) + D('Langues', T('langs')) + D('Certifications et permis', T('certs')) + D('Centres d’intérêt', T('hobbies')) + sw('une', 'Tout sur une page', S.une) + '</div>';
    },
    elements() {
      if (q) { const r = Object.values(CATS).flatMap(c => Object.values(c.g()).flat()).filter((it, i, a) => nz(`${FR[it.ref] || ''} ${PNOM[it.ref] || ''} ${it.ref} ${L ? EN[it.ref] || '' : ''}`).includes(nz(q)) && a.findIndex(o => o.k + o.ref + (o.an || '') === it.k + it.ref + (it.an || '')) === i); return search('Fusée, flèche, vélo') + `<div class="scroll"><div class="row"><h3>${r.length} ${t(r.length > 1 ? 'résultats' : 'résultat', r.length === 1 ? 'result' : 'results')}</h3></div><div class="gr">${r.slice(0, 80).map(tile).join('')}</div>${r.length ? '' : '<p class="note">Rien trouvé. Essayez « cœur », « livre » ou « étoile ».</p>'}</div>` }
      if (cat) { const c = CATS[cat], g = c.g(); return `<div class="hd2"><button data-a="back" aria-label="Retour">${ui('arrow-left')}</button><h2>${all || c.n}</h2></div>` + search('Fusée, flèche, vélo') + '<div class="scroll">' + (cat === 'anims' && !all ? `<p class="tip">${ui('play')}<span>Elles bougent sur le CV en ligne, celui que l’on partage par lien. Dans le PDF et sur papier, elles restent fixes.</span></p>` : '') + (all ? `<div class="gr">${g[all].map(tile).join('')}</div>` : Object.entries(g).map(([n, l]) => l.length > 4 || Object.keys(g).length > 1 ? row(n, l) : row(n, l)).join('')) + '</div>' }
      return search('Fusée, flèche, vélo') + '<div class="scroll">' + row('Utilisés récemment', recE).replace(/<button class="more".*?<\/button>/, '') + `<div class="row"><h3>Catégories</h3></div><div class="cats">${Object.entries(CATS).map(([id, c]) => `<button data-a="cat" data-v="${id}"><span class="cv-${id}">${COUV[id]}</span>${c.n}</button>`).join('')}</div></div>`;
    },
    texte() {
      const T = [['Ajouter un titre', { s: 40, b: 1, f: 'Bricolage', t: 'Votre titre', w: 360 }, 'big'], ['Ajouter un sous-titre', { s: 24, b: 1, f: 'DMSans', t: 'Votre sous-titre', w: 320 }, 'mid'], ['Ajouter un petit texte', { s: 15, f: 'DMSans', t: 'Votre texte', w: 260 }, 'sm']], tb = ([l, o, c]) => `<button class="tx ${c}" data-item="${items.push({ k: 'txt', c: '#131113', ...o, t: tr1(o.t) }) - 1}">${l}</button>`, here = Object.keys(TITRES).filter(id => !S.off.includes(id) && (S.d[id]?.length || G && id === 'when'));
      return '<h2>Texte</h2><div class="scroll">' + T.map(tb).join('') + '<div class="row"><h3>Rubriques du CV</h3></div>' + `<div class="secs">${Object.entries(TITRES).map(([id, n]) => `<button data-a="sec" data-v="${id}">${n}<span>${here.includes(id) ? 'Sur le CV' : ui('plus') + 'Ajouter'}</span></button>`).join('')}</div>` + '<div class="row"><h3>Styles tout prêts</h3></div><div class="sty">' + [['À votre écoute', 'Caveat', 38, '#1b4b9c'], ['Portfolio', 'Shrikhand', 34, '#dd3a1e'], ['Disponible en mars', 'Instrument', 32, '#131113'], ['ON EN PARLE ?', 'Anton', 30, '#6a2bd0']].map(([tx, f, s, c]) => `<button data-item="${items.push({ k: 'txt', t: tr1(tx), f, s, c, w: 330 }) - 1}" style="font-family:Cu${f}">${tx}</button>`).join('') + '</div></div>';
    },
    importer() { return `<h2>Importer</h2><div class="scroll"><button class="drop" data-a="file">${ui('cloud-upload')}<b>Ajouter une image</b><span>Votre photo, un logo, une signature. Elle reste sur votre appareil.</span></button>${G ? `<div class="row"><h3>${t(...G.image.nom)}</h3></div>${E.photo()}` : `<div class="row"><h3>Photo du CV</h3></div><div class="mep"><img src="${esc(src('moi'))}" alt=""><button class="alt" data-a="photo">Changer la photo</button></div>`}${imgs().length ? `<div class="row"><h3>Vos images</h3></div><div class="gr">${imgs().map(ref => tile({ k: 'img', ref })).join('')}</div>` : ''}<div class="row"><h3>Photos libres</h3></div><div class="gr">${PHOTOS.map(ref => tile({ k: 'img', ref })).join('')}</div></div>` },
    connect() {
      return '<h2>Connecteurs</h2><div class="scroll">' + Object.entries(CONN).map(([id, [n, d, act]]) => { const on = id === 'linkedin' && /linkedin\.com\//i.test(S.d.web) && S.own || id === 'calendly' && S.els.some(e => /calendly/.test(e.lien)); return `<button class="cn" data-a="relier" data-v="${id}"><span class="lg">${LOGOS[id]}</span><span><b>${n}</b><small>${d}</small></span><em class="${on ? 'on' : ''}">${on ? ui('check') + 'Ajouté' : act}</em></button>` }).join('') + '<p class="note">Aucun compte à relier : Cutova ne voit rien de vos messages.</p></div>';
    },
    outils() {
      if (G) return `<h2>${t('Régler un problème', 'Solve a problem')}</h2><div class="scroll"><div id="pk"></div></div>`;
      const d = S.d, T = [[d.email.includes('@'), 'Votre e-mail est indiqué'], [/\d{2}/.test(d.phone), 'Votre téléphone est indiqué'], [d.profile.length > 40, 'Un profil de deux phrases'], [d.exp.length > 0 && d.exp.every(j => j.d), 'Des dates sur chaque expérience'], [d.skills.length >= 4, 'Au moins quatre compétences'], [nPages === 1, 'Tout tient sur une page']];
      if (guide?.seul?.()) return '<h2>Candidature</h2><div class="scroll"><div id="gd"></div></div>';
      return `<h2>Candidature</h2><div class="scroll">${ia ? iaVue() : `<label class="f"><span>Collez l’offre d’emploi</span><textarea id="ad" rows="7" placeholder="Le texte de l’annonce">${esc(ad)}</textarea></label><div id="note-ad">${noteAd()}</div>`}<div id="pk"></div><div id="gd"></div><div class="row"><h3>Votre CV est-il prêt ?</h3><output>${T.filter(x => x[0]).length} ${t('sur', 'of')} ${T.length}</output></div><ul class="chk">${T.map(([o, l]) => `<li class="${o ? 'ok' : ''}">${ui(o ? 'check' : 'minus')}${l}</li>`).join('')}</ul></div>`
    },
    mescv() { return `<h2>Mes CV</h2><div class="scroll"><button class="alt full" data-a="new">${ui('plus')}Nouveau CV</button>${liste.length ? `<div class="${G ? 'docs' : 'ths'}">${liste.map(c => `<div class="thx">${G ? `<button class="tx" data-a="ouvrir" data-v="${c.id}" aria-pressed="${c.id === S.id}" data-nt>${esc(c.nom)}</button>` : thumb(c.tpl, c.nom, 'ouvrir', c.id)}${c.id === S.id ? '' : `<button class="sup" data-a="oublier" data-v="${c.id}" aria-label="Supprimer">${ui('trash-2')}</button>`}</div>`).join('')}</div>` : ''}<p class="note">${liste.length ? 'Ils sont gardés sur cet appareil.' : 'Vos CV seront gardés ici, sur cet appareil.'}</p></div>` }
  };
  /* adapter le CV à une offre : /api/ai/cv, ouvert avec le pack « cv ». Le reste de la candidature est dans packs/cv.js, le courrier dans packs/courrier.js. */
  const cvIA = d => ({ titre: d.title, profil: d.profile, skills: d.skills.join(', '), langs: d.langs.join(', '), certs: d.certs.join(', ') }), jobIA = j => ({ a: j.r, b: j.p, c: j.d, d: j.l.join('\n') });
  const envoiCv = () => ({ ...cvIA(S.d), exp: S.d.exp.map(jobIA), edu: S.d.edu.map(jobIA), projects: [] });
  /** Mots de l'offre et ceux que le CV contient, avec les propositions acceptées. */
  const mots = d => matchAd(ad, { fields: cvIA(d), exp: d.exp.map(jobIA), edu: d.edu.map(jobIA) });
  const score = (n, l, avant) => `<div class="sco"><b>${n} ${t('sur', 'of')} ${l}</b><span>${t('mots-clés de l’offre dans votre CV', 'key words of the ad in your resume')}${avant}</span><i><u style="width:${n / (l || 1) * 100}%"></u></i></div>`;
  const noteAd = () => { const l = ad.trim().length < 60 ? [] : mots(S.d); return l.length ? score(l.filter(m => m.found).length, l.length, '') : '' };
  const futur = () => { const d = structuredClone(S.d); if (!ia.fini) for (const c of ia.ch) if (c.ok) c.p.split('.').reduce((o, x, i, a) => i === a.length - 1 ? o[x] = c.ap : o[x], d); return d };
  async function lancerIA() {
    ad = ad.trim(); if (ad.length < 60) { toast(t('Collez d’abord tout le texte de l’offre.', 'Paste the whole job ad first.')); return $('#ad')?.focus() }
    const moi = ia = { wait: 1 }, avant = mots(S.d).filter(m => m.found).length; show();
    try {
      const p = await api('/ai/cv', { method: 'POST', body: { ad: ad.slice(0, 12000), lang: L ? 'en' : 'fr', cv: envoiCv() } }); if (ia !== moi) return;
      const ch = [['Titre', 'title', p.titre], ['Profil', 'profile', p.profil], ['Compétences', 'skills', p.skills], ...p.exp.filter(e => S.d.exp[e.i]).map(e => [S.d.exp[e.i].p || S.d.exp[e.i].r, `exp.${e.i}.l`, e.d.split('\n').map(x => x.replace(/^[•\-–*]\s*/, '').trim()).filter(Boolean)])].map(([n, c, ap]) => ({ n, p: c, av: get(c), ap, ok: true })).filter(c => c.ap?.length && String(c.ap) !== String(c.av));
      ia = { ch, avant, doute: p.unsure || [] }
    } catch (e) {
      if (ia !== moi) return; ia = null;
      if (e.code === 'plan_required') { plus = false; needPlus(t('Adapter son CV avec l’IA fait partie du Pass Cutova.', 'Tailoring your resume with AI is part of the Cutova Pass.'), enImage) } else if (e.status === 401) { if (await signIn(t('Connectez-vous pour adapter votre CV.', 'Sign in to tailor your resume.'))) return lancerIA() }
      else toast(e.code === 'ai_not_configured' || e.code === 'no_server' ? t('L’IA n’est pas encore ouverte. Votre CV n’a pas changé.', 'AI is not open yet. Your resume has not changed.') : e.code === 'ai_quota' ? t('Vous avez utilisé toutes vos adaptations du mois.', 'You have used all your rewrites this month.') : t('Cela n’a pas marché. Votre CV n’a pas changé, réessayez.', 'That did not work. Your resume has not changed, try again.'))
    }
    if (tab === 'outils') show()
  }
  const neuf = (av, ap) => { const m = matchAd(ad, { fields: { x: ap }, exp: [], edu: [] }).filter(x => x.found && !nz(String(av)).includes(nz(x.term))).map(x => nz(x.term)); return ap.split(' ').map(w => m.some(x => nz(w).replace(/^[a-z]’/, '').startsWith(x.slice(0, 7))) ? `<mark>${esc(w)}</mark>` : esc(w)).join(' ') };
  function iaVue() {
    if (ia.wait) return `<div class="att" role="status"><i></i>L’IA lit l’offre et votre CV</div>`;
    const fini = ia.fini, l = mots(futur()), n = l.filter(m => m.found).length, miss = l.filter(m => !m.found).map(m => m.term), nb = ia.ch.filter(c => c.ok).length;
    return score(n, l.length, n > ia.avant ? t(`, contre ${ia.avant} avant`, `, up from ${ia.avant}`) : '')
      + (fini ? `<p class="fin">${ui('check')}Votre CV est adapté à l’offre.</p>` : ia.ch.map((c, i) => `<button class="prop" data-a="prop" data-v="${i}" aria-pressed="${c.ok}"><span><b>${esc(c.n)}</b><i>${ui('check')}</i></span><s data-nt>${esc(Array.isArray(c.av) ? c.av.join(', ') : c.av)}</s><p data-nt>${neuf(c.av, Array.isArray(c.ap) ? c.ap.join(', ') : c.ap)}</p></button>`).join('')
        + (ia.doute.length ? `<p class="note">${t('À vérifier, absent de votre CV :', 'Check, not in your resume:')} ${esc(ia.doute.join(', '))}</p>` : '') + (nb ? `<button class="cta full" data-a="appl">${nb > 1 ? t(`Appliquer ${nb} changements`, `Apply ${nb} changes`) : t('Appliquer ce changement', 'Apply this change')}</button>` : ''))
      + (miss.length ? `<div class="row"><h3>Vous savez faire ?</h3></div><p class="note">Ces mots sont dans l’offre, pas dans votre CV. Ajoutez seulement ce qui est vrai.</p><div class="tags add" data-nt>${miss.map(x => `<button data-a="kw" data-v="${esc(x)}">${ui('plus')}${esc(x)}</button>`).join('')}</div>` : '');
  }
  /** Le pack de l'éditeur, chargé quand on ouvre « Outils », et remis en place à chaque dessin du panneau. */
  let pack, vuPack = false; const poserPack = () => { vuPack = true; if (pack?.nodeType) { $('#pk').replaceWith(pack); return pack.montrer?.() } pack ||= (G ? import('../packs/courrier.js') : import('../packs/cv.js')).then(m => { pack = m.default(E); if (tab === 'outils' && !mort) poserPack() }).catch(e => { pack = null; C.fail(e) }) };
  /** Le parcours guidé (guide.js), proposé après « Préparer ma candidature ». */
  let guide; const poserGuide = () => { if (G) return; if (guide?.nodeType) { $('#gd').replaceWith(guide); return guide.montrer() } guide ||= import('./guide.js').then(m => { guide = m.default(E); if (tab === 'outils' && !mort) guide.seul() ? show(1) : poserGuide() }).catch(e => { guide = null; C.fail(e) }) };
  /** Pose un CV écrit par le parcours guidé, à côté de ceux déjà faits. */
  const poserCv = o => { if (S.own) { save(); garder() } S = { ...S, id: idCv(), nom: '', off: [], ord: o.ord, els: [], mv: {}, gr: [], own: true, tpl: o.tpl, col: o.col, font: null, photo: false, img: null, une: o.une, z: 1, d: { ...vide(), ...o.d }, ad: o.ad }; ad = o.ad; ia = null; at = 3; sel = secSel = txtSel = multi = null; tab = 'outils'; cv.scrollTo(0, 0); chg(); nomme() };
  /** Ce que les genres et les packs utilisent dans l'éditeur. */
  /** La page de la personne, en image, pour la fenêtre de paiement. */
  const enImage = async () => { const d = await C.openPdf(new Uint8Array(await (await enPdf()).arrayBuffer())); try { return await C.pageCanvas(await d.getPage(1), 700) } finally { d.destroy() } };
  const E = { poser: poserCv, montrer: () => { tab = 'outils'; show() }, cvPdf: () => enPdf(), titres: () => Object.fromEntries(Object.entries(TITRES_CV).map(([k, v]) => [k, tr1(v)])), mots: () => ad.trim().length < 60 ? [] : mots(S.d), habiller: (tpl, col) => { S.tpl = tpl; S.col = col; S.font = null; at = 3; chg() }, lettre: async () => { while (!pack?.nodeType) await new Promise(ok => setTimeout(ok, 50)); return pack.lettre() }, inviter: async () => { if (guide && !guide.nodeType) await guide; return guide?.nodeType ? guide.inviter() : false }, invitation: () => guide?.nodeType && guide.invitation(), partir: () => pack.partir(), image: enImage, get S() { return S }, $, D, field, sw, chg: () => chg(), nomme: () => nomme(), get ad() { return ad }, brouillon: () => S.own && !EMPLOI.test(`${S.d.subj} ${S.d.body}`) ? S.d.body.filter(x => x.length > 40).join('\n').slice(0, 1500) : '', adapter: () => lancerIA(), autre: () => { ia = null; S.ad = ad = ''; show(); $('#ad')?.focus() }, manque: s => mots(S.d).filter(m => !m.found && nz(s).includes(nz(m.term))).map(m => m.term), envoi: () => ({ ad: ad.trim().slice(0, 12000), cv: envoiCv() }), style: () => ({ tpl: S.tpl, col: S.col || cvBase(S.tpl).col, f: S.font?.[1] || cvBase(S.tpl).f, hf: S.font?.[0] || cvBase(S.tpl).hf }), compte: () => compte(true), pdf: enBytes, garder: () => { if (S.own) { save(); garder() } }, ouvrir: async id => { liste = await C.kv.get(rang.liste) || liste; if (phone()) tab = ''; await A.ouvrir(id); show(1) }, toast: m => toast(m), decale: (l, i, n) => decale(l, i, n), copie: () => { garder(); S.id = idCv(); S.nom = '' }, oublier: l => { txtSel = null; for (const m of Object.values(S.mv || {})) for (const c in m) if (c.startsWith(`p:${l}.`)) delete m[c] }, photo: () => `${IMG[S.img] ? `<div class="sig"><img src="${esc(IMG[S.img])}" alt=""><button class="x2" data-a="ph-del" aria-label="Supprimer">${ui('trash-2')}</button></div>` : ''}<button class="alt full" data-a="photo">${ui('image')}${t(...G.image.bouton)}</button>` };
  /** Vignettes de la lettre et de la facture : la page elle-même, avec les vrais textes, dans chaque modèle. */
  let vfonts; const vignettes = () => {
    const l = panel.querySelectorAll('[data-tp]'); if (!l.length) return; vfonts ||= C.needFonts(G.modeles.flatMap(m => [G.base(m.id).f, G.base(m.id).hf])).then(() => { vfonts = 1; if (!mort) vignettes() }).catch(() => { }); if (vfonts !== 1) return;
    for (const e of l) { const T = { ...S, tpl: e.dataset.tp, ...(e.dataset.tp === S.tpl ? {} : { col: null, font: null }) }, r = render(G.def(T, S.z, false, pret.ph).def, { at: [] }); r.el.inert = true; e.replaceChildren(r.el); e.style.setProperty('--k', e.clientWidth / 794) }
  };
  function show(keep) {
    const top = panel.querySelector('.scroll')?.scrollTop, opened = [...panel.querySelectorAll('details')].findIndex(d => d.open), foc = document.activeElement?.id === 'q';
    put($('#cvrail'), RAIL.map(([id, n, i]) => `<button data-a="tab" data-v="${id}" aria-pressed="${id === tab}"><i>${uiBarre(id)}${id === 'outils' ? `<em>${PASS}</em>` : ''}</i>${n}</button>`).join(''));
    app.classList.toggle('shut', !tab); items = []; put(panel, tab ? `<button id="grab" data-a="fold" aria-label="Fermer le panneau">${ui('x')}</button>` + V[tab]() : ''); if (tab === 'outils') { if ($('#pk')) poserPack(); poserGuide() } if (G) vignettes();
    if (keep) { const s = panel.querySelector('.scroll'); if (s && top) s.scrollTop = top; if (opened > 0) panel.querySelectorAll('details')[opened].open = true }
    if (foc && $('#q')) { $('#q').focus(); $('#q').setSelectionRange(99, 99) }
    size();
  }

  /* ---- actions ---- */
  const toast = m => { const e = $('#cvtoast'); e.textContent = dit(m); e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 2600) };
  const chg = () => { draw(); show(1); save() };
  const A = {
    tab: v => { q = ''; cat = all = ''; tab = tab === v && phone() ? '' : v; sel = phone() ? null : sel; if (phone()) secSel = null; show(); els() }, fold: () => { tab = tab ? '' : last; show() },
    undo: () => go(-1), redo: () => go(1),
    tpl: async v => { S.tpl = v; if (ferme() && !ditPass) { ditPass = true; toast(t('Modèle du Pass Cutova. Essayez-le librement.', 'A Cutova Pass template. Try it freely.')) } if (!G && guide?.nodeType && guide.fait() && !ATS.includes(String(v))) toast(t('Ce modèle est moins bien lu par certains logiciels de tri.', 'Some screening software reads this template less well.')); S.col = null; S.font = null; at = 3; sel = secSel = null; cv.scrollTo(0, 0); show(1); if (S.own || G) { draw(); return save() } await exemple(); if (mort) return; H = [JSON.stringify(S)]; hi = 0; mark(); nomme(); draw(); show(1); draft(outil, { ...versSt(S), own: false }) }, fil: v => { filtre = v; show() },
    cat: v => { cat = v; show() }, back: () => { if (all) all = ''; else cat = ''; show() }, all: v => { all = v; show() }, nx: (v, b) => b.previousElementSibling.scrollBy({ left: 220, behavior: 'smooth' }),
    'p-col': (v, b) => openPop(b, swatches('ecol', encre().c)), ecol: v => { regle({ c: v }); choisi('.sws button', v) },
    'p-font': async () => { pop.hidden = true; try { await (await import('../font-picker.js')).openPicker({ value: encre().f, full: true }, async f => { await C.needFonts([f]); regle({ f }) }) } catch (e) { C.fail(e) } },
    'p-gcol': (v, b) => openPop(b, swatches('col', S.col || cvBase(S.tpl).col).replace(/<button[^>]*#ffffff[^>]*><\/button>/, '') + `<button class="alt full bas" data-a="col0">Couleur du modèle</button>`),
    'p-gfont': (v, b) => { const f = S.font || [cvBase(S.tpl).hf, cvBase(S.tpl).f], l = [...new Set(PAIRES.flatMap(p => p.slice(0, 2)))]; C.needFonts(l); openPop(b, `<div class="fonts">${PAIRES.map(([h, x, n], i) => `<button data-a="font" data-v="${i}" aria-pressed="${f[0] === h && f[1] === x}"><b style="font-family:Cu${h}">${n}</b><span style="font-family:Cu${x}">Chargée de clientèle</span></button>`).join('')}</div><button class="alt full bas" data-a="gf" data-v="0">Toutes les polices, pour les titres</button><button class="alt full bas" data-a="gf" data-v="1">Toutes les polices, pour le texte</button><button class="alt full bas" data-a="font0">Polices du modèle</button>`) },
    gf: async v => { const f = S.font ? [...S.font] : [cvBase(S.tpl).hf, cvBase(S.tpl).f]; pop.hidden = true; try { await (await import('../font-picker.js')).openPicker({ value: f[v], full: true }, async n => { await C.needFonts([n]); f[v] = n; S.font = f; chg() }) } catch (e) { C.fail(e) } },
    gras: () => regle({ b: !encre().b }), ital: () => regle({ i: !encre().i }), soul: () => regle({ u: !lire().u }), barre: () => regle({ st: !lire().st }), casse: () => regle({ cas: !encre().cas }),
    'n-': () => nombre(!cur() && !secSel ? S.z * 100 - 5 : cur()?.k === 'graphe' ? (cur().v ?? 80) - 10 : encre().s - (encre().s > 24 ? 2 : 1)), 'n+': () => nombre(!cur() && !secSel ? S.z * 100 + 5 : cur()?.k === 'graphe' ? (cur().v ?? 80) + 10 : encre().s + (encre().s >= 24 ? 2 : 1)),
    'p-al': (v, b) => openPop(b, `<div class="seg">${Object.entries({ left: 'Gauche', center: 'Centré', right: 'Droite', justify: 'Justifié' }).map(([k, n]) => `<button data-a="al" data-v="${k}" aria-label="${n}" title="${n}" aria-pressed="${encre().al === k}">${ui('text-align-' + AL[k])}</button>`).join('')}</div>`), al: v => { regle({ al: v }); choisi('.seg button', v) },
    'p-li': (v, b) => openPop(b, `<div class="seg">${Object.entries(PUCES).map(([k, n]) => `<button data-a="li" data-v="${k}" aria-pressed="${(lire().li || '') === k}">${ui({ '': 'x', puce: 'list', num: 'list-ordered', coche: 'list-checks' }[k])}<span>${n}</span></button>`).join('')}</div>`), li: v => { if (cur()) regle({ li: v }); else { txtSel = null; tb.id2 = secSel; regle({ li: v }) } choisi('.seg button', v) },
    'p-esp': (v, b) => openPop(b, curseur('ls', 'Entre les lettres', -5, 40, Math.round((lire().ls || 0) * 100)) + curseur('lh', 'Entre les lignes', 80, 240, Math.round((lire().lh || (cur() ? 1.2 : 1.4)) * 100))), 'p-op': (v, b) => openPop(b, curseur('o', 'Transparence', 10, 100, Math.round((lire().o ?? 1) * 100))),
    'p-fx': (v, b) => { const tx = cur() ? cur().k === 'txt' : secSel !== 'ph', c = encre().c || '#5f6b51', im = !cur() && S.photo ? `<img src="${esc(src(G ? S.img : 'moi'))}" alt="">` : ''; openPop(b, `<div class="mv fx">${Object.entries(tx ? EFFETS : EFFETS2).map(([id, n]) => `<button data-a="fx" data-v="${id}" aria-pressed="${(lire().fx || '') === id}"><span style="color:${clair(c) ? '#5f6b51' : c}"><i style="${tx ? fxTexte(id) : fxObjet(id)}">${tx ? 'Aa' : cur() ? dessin({ ...cur(), w: 40, h: 40, v: cur().v }) : im}</i></span>${n}</button>`).join('')}</div>`) }, fx: v => { regle({ fx: v }); choisi('.fx button', v) },
    'p-an': (v, b) => openPop(b, `<div class="mv">${Object.entries(MOUV).map(([id, n]) => `<button data-a="ean" data-v="${id}" aria-pressed="${(lire().an || '') === id}"><span class="${id ? 'an-' + id : ''}">${id ? formeSvg('Étoile', '#5f6b51') : ui('x')}</span>${n}</button>`).join('')}</div><p class="note">Visible sur le CV en ligne. Fixe dans le PDF.</p>`), ean: v => { regle({ an: v }); choisi('.mv button', v) },
    'p-pos': (v, b) => { const e = cur(), L = (a, i, n) => `<button data-a="${a}">${ui(i)}${n}</button>`, m = S.mv?.[S.tpl]?.[dep()]; openPop(b, `<div class="ls">${e ? L('front', 'bring-to-front', 'Mettre devant') + L('behind', 'layers', 'Mettre derrière') : ''}${!G && !e && !BLOCS[secSel] ? L('s-up', 'arrow-up', 'Monter la rubrique') + L('s-dn', 'arrow-down', 'Descendre la rubrique') : ''}${secSel === 'name' && !e ? L('inv', 'arrow-left-right', 'Inverser prénom et nom') : ''}${L('mid', 'align-center-vertical', 'Centrer sur la page')}${m?.x || m?.y ? L('b0', 'undo-2', 'Remettre à sa place') : ''}</div>`) },
    front: () => { const e = cur(); S.els = [...S.els.filter(x => x !== e), e]; els(); save() }, behind: () => { const e = cur(); S.els = [e, ...S.els.filter(x => x !== e)]; els(); save() },
    mid: () => { const e = cur(); if (e) { e.x = 397 - e.w / 2; els(); save(); return } const n = sheet.querySelector(blocSel(dep())), r = n.getBoundingClientRect(), p = place(); p.x = Math.round((p.x || 0) + (397 - (r.left + r.width / 2 - sheet.getBoundingClientRect().left) / k) / (n.currentCSSZoom || 1)); pop.hidden = true; chg() },
    plusieurs: () => { const c = seule(); pop.hidden = true; plusieurs = true; multi = [...groupeDe(c) || [c]]; sel = secSel = txtSel = null; document.activeElement?.blur?.(); els() }, fini: () => { multi = null; plusieurs = false; els() },
    grouper: () => { S.gr = [...(S.gr || []).filter(g => !g.some(c => multi.includes(c))), [...multi]]; plusieurs = false; seul = null; els(); save(); toast(t('Groupé. Ces éléments bougent ensemble.', 'Grouped. These items move together.')) },
    degrouper: () => { const l = multi || [seule()]; S.gr = S.gr.filter(g => !g.some(c => l.includes(c))); multi = null; seul = null; els(); save(); toast(t('Dégroupé. Chaque élément bouge seul.', 'Ungrouped. Each item moves on its own.')) },
    dup: () => { if (multi) { const g = entier(multi), l = S.els.filter(e => multi.includes('e:' + e.id)).map((e, i) => ({ ...e, id: idCv() + i, x: e.x + 24, y: e.y + 24 })); S.els.push(...l); multi = l.map(e => 'e:' + e.id); if (g) S.gr = [...S.gr, [...multi]]; els(); return save() } const e = cur(), n = { ...e, id: e.id + 'x' + S.els.length, x: e.x + 24, y: e.y + 24 }; S.els.push(n); sel = n.id; els(); save() }, del: () => { const l = multi || ['e:' + sel]; S.els = S.els.filter(e => !l.includes('e:' + e.id)); multi = null; sel = null; pop.hidden = true; els(); save() },
    's-up': () => mv(-1), 's-dn': () => mv(1), 's-del': () => { S.off.push(secSel); toast(t(`${TITRES[secSel]} : enlevé. Le panneau Texte permet de le remettre.`, `${tr1(TITRES[secSel])}: removed. You can put it back from the Text panel.`)); secSel = null; chg() }, 's-add': () => { A.jadd(secSel) },
    'l-del': () => { const i = +txtSel.split('.')[1]; pop.hidden = true; A.jdel('rows.' + i) }, 'ph-del': () => { S.img = null; secSel = null; pop.hidden = true; chg() },
    jadd: v => { if (G) { if (!G.ajoute?.(S, v)) S.d[v].push(t('À compléter', 'To complete')); return chg() } if (v === 'exp' || v === 'edu') decale(v, 0, 1), S.d[v].unshift({ r: v === 'exp' ? t('Votre poste', 'Your job') : t('Votre diplôme', 'Your degree'), p: v === 'exp' ? t('Entreprise, ville', 'Company, city') : t('École, ville', 'School, city'), d: String(new Date().getFullYear()), l: v === 'exp' ? [t('Ce que vous avez fait', 'What you did')] : [] }); else S.d[v].push(t('À compléter', 'To complete')); chg() }, jdel: v => { const [a, i] = v.split('.'); decale(a, +i, -1); S.d[a].splice(+i, 1); chg() },
    sec: v => { S.off = S.off.filter(x => x !== v); if (G && !S.d[v]?.length && v !== 'when') S.d[v] = Array.isArray(S.d[v]) ? [t('À compléter', 'To complete')] : t('À compléter', 'To complete'); else if (!G && !S.d[v].length) { if (v === 'profile') S.d.profile = t('Vous en deux phrases', 'You in two sentences'); else if (v === 'exp' || v === 'edu') return A.jadd(v); else S.d[v] = [v === 'certs' ? t('Permis B', 'Driving licence') : t('À compléter', 'To complete')] } secSel = v; txtSel = sel = null; chg(); sheet.querySelector(`[data-s="${v}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }) },
    kw: v => { S.d.skills.push(v[0].toUpperCase() + v.slice(1)); chg() }, col: v => { S.col = v; chg(); choisi('.sws button', v) }, col0: () => { S.col = null; chg(); choisi('.sws button', cvBase(S.tpl).col) }, font: v => { S.font = PAIRES[v].slice(0, 2); chg(); choisi('.fonts button', v) }, font0: () => { S.font = null; chg(); choisi('.fonts button', '') }, ph: () => { S.photo = !S.photo; chg() }, une: () => { S.une = !S.une; chg() },
    file: () => image('add'), photo: () => image('cv'), cimg: () => image('el'),
    new: () => { garder(); if (G) { S = { ...S, id: idCv(), nom: '', off: [], els: [], mv: {}, gr: [], own: true, d: G.neuf(structuredClone(S.d)) }; tab = 'infos'; sel = secSel = txtSel = null; chg(); return nomme() } S = { ...S, id: idCv(), nom: '', off: [], ord: '', els: [], mv: {}, gr: [], own: true, d: { ...vide(), name: t('Prénom Nom', 'First Last'), title: t('Votre métier', 'Your job'), profile: t('Vous en deux phrases', 'You in two sentences'), exp: [{ r: t('Votre poste', 'Your job'), p: t('Entreprise, ville', 'Company, city'), d: '2026', l: [t('Ce que vous avez fait', 'What you did')] }], edu: [{ r: t('Votre diplôme', 'Your degree'), p: t('École, ville', 'School, city'), d: '2026', l: [] }], skills: [t('À compléter', 'To complete')] } }; tab = 'infos'; sel = secSel = null; chg(); nomme() },
    ouvrir: async v => { const st = await C.kv.get(rang.un + v); if (!st || v === S.id) return; if (S.own) garder(); S = lireSt(st); S.id = v; sel = secSel = null; H = []; hi = -1; draw(); show(1); save(); garder(); nomme() },
    oublier: async v => { liste = liste.filter(c => c.id !== v); show(1); await C.kv.del(rang.un + v); C.kv.put(rang.liste, liste) },
    bloc: () => { bloc = dep() !== secSel; bar() },
    b0: () => { const p = place(); delete p.x; delete p.y; pop.hidden = true; chg() }, inv: () => { const w = S.d.name.trim().split(/\s+/); if (w.length > 1) S.inv ? w.unshift(w.pop()) : w.push(w.shift()); S.inv = !S.inv; S.d.name = w.join(' '); chg() },
    'z-': () => { zoom = Math.max(.25, k - .1); size() }, 'z+': () => { zoom = Math.min(2, k + .1); size() }, z0: () => { zoom = 0; size() },
    dl: () => { dialog(); fautesVue() }, 'tpl-libre': async () => { await A.tpl(G ? 'line' : 'boutique'); A.dl() }, postuler: () => { modal.hidden = true; tab = 'outils'; show(); $('#ad')?.focus() }, pdf: (v, b) => sortie(b, async () => [await enPdf(), 'pdf']), word: (v, b) => sortie(b, async () => { if (G) return [await G.word(S), 'docx']; const st = versSt(S, 1), m = cvBase(S.tpl); return [await cvWord(st.d, { col: NEW[S.tpl] ? deep(S.col || m.col) : S.col || m.col, font: m.f, title: m.hf, photo: S.photo }, st.s), 'docx'] }),
    img: (v, b) => sortie(b, async () => { const d = await C.openPdf(new Uint8Array(await (await enPdf()).arrayBuffer())), c = await C.pageCanvas(await d.getPage(1), 1800); d.destroy(); return [await C.toBlob(c, 'image/png'), 'png'] }),
    corr: v => { corrige(v); fautesVue() }, plusf: async () => { dlApres = true; await A.plus() },
    plus: async () => { await needPlus(t('Corriger les fautes en un clic fait partie du Pass Cutova.', 'Fixing mistakes in one click is part of the Cutova Pass.'), enImage); await compte(true); if (plus && dlApres) A.dl(); dlApres = false },
    prop: v => { ia.ch[v].ok = !ia.ch[v].ok; show(1) },
    appl: () => { ia.ch.filter(c => c.ok).forEach(c => set(c.p, Array.isArray(c.ap) ? [...c.ap] : c.ap)); ia.fini = 1; chg(); toast(t('CV adapté. Vous pouvez annuler.', 'Resume tailored. You can undo.')) },
    relier: v => {
      if (v === 'whatsapp' || v === 'gmail') { const b = box?.children[1]; if (!b) return; toast(t('Créez le lien, puis choisissez ', 'Create the link, then choose ') + CONN[v][0] + '.'); return b.click() }
      const li = v === 'linkedin'; put(modal, `<div role="dialog" aria-modal="true" aria-label="${CONN[v][0]}"><div class="duo"><span class="lg">${LOGOS[v]}</span></div><h2>${CONN[v][0]}</h2><p class="note">${li ? 'Collez l’adresse de votre profil : elle s’affiche dans vos coordonnées, cliquable dans le PDF.' : 'Collez votre lien de rendez-vous : il devient un texte cliquable sur le CV et dans le PDF.'}</p><form data-lien="${v}"><input id="lien" required inputmode="url" autocomplete="off" aria-label="Lien" placeholder="${li ? 'linkedin.com/in/…' : 'calendly.com/…'}"><button class="cta full">Ajouter au CV</button></form><button class="alt full" data-a="close">Annuler</button></div>`); modal.hidden = false; $('#lien').focus()
    },
    suite: (v, b) => C.carry(() => A.pdf(v, b)).catch(C.fail), close: () => { modal.hidden = true }
  };
  if (G) Object.assign(A, G.actions(E));
  const place = () => ((S.mv ||= {})[S.tpl] ||= {})[dep()] ||= {}, choisi = (q, v) => pop.querySelectorAll(q).forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v));
  const curseur = (id, l, a, b, v) => `<label class="cu"><span>${l}</span><input type="range" data-r="${id}" min="${a}" max="${b}" value="${v}"><output>${v}</output></label>`;
  function nombre(n) { if (!Number.isFinite(n)) return bar(); if (!cur() && !secSel) { S.z = Math.max(70, Math.min(140, Math.round(n))) / 100; return chg() } if (cur()?.k === 'graphe') return regle({ v: Math.max(0, Math.min(100, Math.round(n))) }); n = Math.max(6, Math.min(200, Math.round(n))); if (!cur() && !txtSel && !BLOCS[secSel]) regle({ k: +((lire().k || 1) * n / encre().s).toFixed(3) }); else regle({ s: n }) }
  ecoute(tb, 'change', ev => { if (ev.target.id === 'sz') nombre(parseFloat(ev.target.value)) });
  /* déplacer un texte ou un bloc : en le glissant à la souris, ou avec une poignée (souris ou doigt) */
  const glisse = (ev, seuil) => deplace(ev, multi || [dep()], seuil);
  function deplace(ev, cles, seuil, sinon) {
    const tous = cles.map(c => ({ c, l: noeuds(c) })).filter(x => x.l.length), n = tous.filter(x => !tous.some(y => y !== x && y.l[0].contains(x.l[0]))).map(({ c, l }) => { const e = c.startsWith('e:') && S.els.find(z => 'e:' + z.id === c), m = e || S.mv?.[S.tpl]?.[c]; return { c, l, e, x: m?.x || 0, y: m?.y || 0, z: e ? 1 : l[0].currentCSSZoom || 1 } }); if (!n.length) return;
    tirer(ev, {
      sheet, n: cadre(cles), k, seuil, pages: nPages, debut: () => { n.forEach(o => o.l.forEach(x => x.classList.add('on'))); tb.style.visibility = 'hidden' }, apres: () => { tb.style.visibility = '' }, sinon,
      pose: (x, y) => { for (const o of n) { const a = o.x + x / o.z + 'px', b = o.y + y / o.z + 'px'; for (const e of o.l) if (o.e || o.c.startsWith('p:')) { if (!o.e) e.style.position = 'relative'; e.style.left = a; e.style.top = b } else e.style.translate = a + ' ' + b } poig.style.translate = `${x}px ${y}px` },
      fin: (x, y) => { for (const o of n) Object.assign(o.e || (((S.mv ||= {})[S.tpl] ||= {})[o.c] ||= {}), { x: Math.round(o.x + x / o.z), y: Math.round(o.y + y / o.z) }); dragged = true; setTimeout(() => dragged = false, 50); chg() }
    });
  }

  /* ---- plusieurs éléments à la fois. Une clé : `e:id` pour un élément posé, sinon celle de `blocSel` (texte, bloc, rubrique). `S.gr` : les groupes. ---- */
  const noeuds = c => [...sheet.querySelectorAll(c.startsWith('e:') ? `[data-e="${c.slice(2)}"]` : '.pg ' + blocSel(c))];
  const cadre = l => ({ getBoundingClientRect: () => { const r = l.flatMap(noeuds).map(e => e.getBoundingClientRect()), a = Math.min(...r.map(x => x.left)), b = Math.min(...r.map(x => x.top)); return { left: a, top: b, width: Math.max(...r.map(x => x.right)) - a, height: Math.max(...r.map(x => x.bottom)) - b } } });
  const groupeDe = c => { const g = S.gr?.find(g => g.includes(c))?.filter(x => noeuds(x).length); return g?.length > 1 ? g : null }, entier = l => { const g = groupeDe(l[0]); return !!g && g.length === l.length && g.every(c => l.includes(c)) };
  const cleDe = n => { const e = n.closest('.el'); if (e) return 'e:' + e.dataset.e; if (!n.closest('#page')) return null; const b = n.closest('[data-b]')?.dataset.b, p = n.closest('[data-p]'); return b === 'name' || b === 'ti' ? b : p ? 'p:' + p.dataset.p : b || n.closest('[data-s]')?.dataset.s || null };
  const seule = () => cur() ? 'e:' + sel : dep();
  function choisir(c) { multi = null; plusieurs = false; sel = secSel = txtSel = null; if (c.startsWith('e:')) sel = c.slice(2); else { const n = noeuds(c)[0]; if (c.startsWith('p:')) txtSel = c; secSel = txtSel ? n.closest('[data-b]')?.dataset.b || n.closest('[data-s]')?.dataset.s : c } els() }
  function ajouter(c) { const l = multi || [seule()].filter(Boolean), g = groupeDe(c) || [c]; multi = l.includes(c) ? l.filter(x => !g.includes(x)) : [...l, ...g.filter(x => !l.includes(x))]; if (!multi.length) multi = null; sel = secSel = txtSel = null; els() }
  /** Un appui sur la page qui concerne plusieurs éléments. Rend `true` s'il est traité ici. */
  function appui(ev) {
    const c = cleDe(ev.target), el = ev.target.closest('.el'), souris = ev.pointerType === 'mouse', bout = el && ev.target.closest('[data-h]'); if (bout) return false;
    if (ev.shiftKey || plusieurs) { if (c) { ev.preventDefault(); document.activeElement?.blur?.(); ajouter(c); return true } plusieurs = false }
    const deja = !!c && !!multi?.includes(c), g = c && groupeDe(c); if (!c || !deja && (!g || seul === c)) { multi = null; if (c !== seul) seul = null; if (!c && souris) lasso(ev); return false }
    if (!deja) { multi = [...g]; sel = secSel = txtSel = null; seul = null; els() } const isole = () => { if (deja) { seul = g ? c : null; choisir(c) } };
    if (el) ev.preventDefault(); if (el || souris) deplace(ev, multi, 6, isole); else isole(); return true;
  }
  /** Depuis un endroit vide : un cadre tiré à la souris prend tout ce qu'il contient. */
  function lasso(ev) {
    const P = cv.getBoundingClientRect(), b = h('div', { id: 'lasso' }), x0 = ev.clientX, y0 = ev.clientY; let r;
    suivre(ev, 6, m => { if (!r) { cv.append(b); document.activeElement?.blur?.() } r = { l: Math.min(x0, m.clientX), t: Math.min(y0, m.clientY), r: Math.max(x0, m.clientX), b: Math.max(y0, m.clientY) }; Object.assign(b.style, { left: r.l - P.left + cv.scrollLeft + 'px', top: r.t - P.top + cv.scrollTop + 'px', width: r.r - r.l + 'px', height: r.b - r.t + 'px' }) }, on => {
      b.remove(); if (!on) return; dragged = true; setTimeout(() => dragged = false, 50); const l = new Set(); for (const n of sheet.querySelectorAll('.el,.pg [data-p],.pg [data-b=ph]')) { const q = n.getBoundingClientRect(); if (q.width && q.left >= r.l && q.right <= r.r && q.top >= r.t && q.bottom <= r.b) { const c = cleDe(n); (groupeDe(c) || [c]).forEach(x => l.add(x)) } }
      if (l.size === 1) choisir([...l][0]); else if (l.size) { multi = [...l]; sel = secSel = txtSel = null; els() }
    });
  }
  ecoute(tb, 'pointerdown', ev => { if (ev.target.closest('[data-move]')) { ev.preventDefault(); glisse(ev, 2) } });
  const mv = n => {
    const me = sheet.querySelector(`[data-s="${secSel}"]`), l = [...new Set([...me.parentNode.children].map(x => x.dataset.s).filter(Boolean))], i = l.indexOf(secSel), j = i + n; if (!l[j]) return toast(t('Elle est déjà au bout de sa colonne.', 'It is already at the end of its column.'));
    [l[i], l[j]] = [l[j], l[i]]; const was = S.ord; S.ord = [...l, ...was.split(' ').filter(x => x && !l.includes(x))].join(' '); draw(); const now = [...sheet.querySelectorAll('[data-s]')].map(x => x.dataset.s).filter(x => l.includes(x)), ok = now.indexOf(secSel) < now.indexOf(l[i]) === n < 0;
    if (!ok) { S.ord = was; draw(); return toast(t('Dans ce modèle, cette rubrique garde sa place. Faites-la glisser avec la poignée.', 'In this template this section keeps its place. Drag it with the handle.')) } show(1); save()
  };
  /* fautes : le dictionnaire est lu sur l'appareil (fautes.js), rien n'est envoyé */
  const textesDe = () => { if (G) return [...G.textes(S), ...S.els.flatMap((e, i) => e.k === 'txt' ? [['@' + i, e.t]] : [])].filter(x => x[1] && !S.off.includes(x[0].split('.')[0])); const l = []; for (const k of ['title', 'profile']) l.push([k, S.d[k]]); for (const k of ['exp', 'edu']) S.d[k].forEach((j, i) => { l.push([`${k}.${i}.r`, j.r]); j.l.forEach((x, n) => l.push([`${k}.${i}.l.${n}`, x])) }); for (const k of ['skills', 'langs', 'hobbies', 'certs']) S.d[k].forEach((x, i) => l.push([`${k}.${i}`, x])); S.els.forEach((e, i) => { if (e.k === 'txt') l.push(['@' + i, e.t]) }); return l.filter(x => x[1] && !S.off.includes(x[0].split('.')[0])) };
  let trouvees = [];
  async function fautesVue() {
    const ou = modal.querySelector('#fautes'); if (!ou) return; put(ou, '<div class="ort"><b>Recherche des fautes…</b></div>');
    try { trouvees = await (await import('./fautes.js')).chercher(textesDe(), L) } catch { put(ou, ''); return }
    const l = trouvees, n = l.length, nb = t(`${n} faute${n > 1 ? 's' : ''} possible${n > 1 ? 's' : ''}`, `${n} possible mistake${n > 1 ? 's' : ''}`);
    put(ou, !n ? `<div class="ort bon">${ui('check')}<b>Aucune faute trouvée</b></div>` : !plus ? `<div class="ort"><div class="oh"><b>${nb} ${t('dans votre CV', 'in your resume')}</b><em class="pl">${PASS}Pass</em></div><p>Voyez lesquelles et corrigez-les en un clic avant d’envoyer votre CV.</p><button class="cta full" data-a="plusf">Voir et corriger</button></div>`
      : `<div class="ort"><div class="oh"><b>${nb}</b></div>${l.map((x, i) => `<div class="fa"><div data-nt><s>${esc(x.m)}</s>${ui('chevron-right')}<b>${esc(x.j)}</b></div><button data-a="corr" data-v="${i}">Corriger</button></div>`).join('')}${n > 1 ? '<button class="cta full" data-a="corr" data-v="">Tout corriger</button>' : ''}</div>`)
  }
  function corrige(i) { const l = i === '' ? trouvees : [trouvees[i]]; for (const [p, x] of textesDe()) { const y = l.reduce((a, f) => a.replace(f.re, f.j), x); if (y !== x) p[0] === '@' ? S.els[p.slice(1)].t = y : set(p, y) } chg() }
  function dialog() {
    // la ligne payante, juste après le PDF gratuit
    const mot = !G ? [t('Avec la lettre', 'With the letter'), t('Votre CV adapté à l’offre, la lettre assortie, la relance et les questions d’entretien.', 'Your resume tailored to the ad, the matching letter, the follow-up and the interview questions.')] : G.pack && !EMPLOI.test(`${S.d.subj} ${S.d.body}`) ? [t('Avec la relance et le dernier rappel', 'With the reminder and the final notice'), t('Les trois courriers d’une réclamation, prêts à envoyer.', 'The three letters of a complaint, ready to send.')] : null;
    const avec = mot ? `<button class="ch paye" data-a="postuler">${PASS}<span data-nt><b>${mot[0]}</b>${mot[1]}${ferme() ? '' : `<small>${t(`Pass Cutova : ${prixPass(0)}, une seule fois`, `Cutova Pass: ${prixPass(1)}, paid once`)}</small>`}</span></button>` : '';
    const T = t('Télécharger le CV', 'Download the resume'), vides = G?.cle === 'lettre' ? new Set(JSON.stringify(S.d).match(TROU)).size : 0; put(modal, `<div role="dialog" aria-modal="true" aria-label="${T}"><div class="row"><h2>${T}</h2><button data-a="close" aria-label="Fermer">${ui('x')}</button></div>${ferme() ? `<div class="reserve" data-nt>${PASS}<div><b>${t('Vous avez choisi un modèle du Pass', 'You picked a Pass template')}</b><p>${t(`Avec le Pass à ${prixPass(0)}, vous le téléchargez, et tous les autres aussi. Payé une seule fois.`, `With the Pass at ${prixPass(1)}, you download it, and all the others too. Paid once.`)}</p><button class="lien" data-a="tpl-libre">${t('Garder mon texte dans un modèle gratuit', 'Keep my text in a free template')}</button></div></div>` : ''}<div id="fautes" aria-live="polite"></div>${vides ? `<div class="ort">${t(`${vides} champ${vides > 1 ? 's' : ''} entre crochets à compléter avant l’envoi.`, `${vides} bracketed field${vides > 1 ? 's' : ''} to fill in before sending.`)}</div>` : ''}${[['pdf', 'PDF', 'Pour postuler et imprimer. Le texte reste lisible par les logiciels de tri.', 'file-text', 'Conseillé'], ['word', 'Word', 'Pour le modifier dans Word. Les formes ajoutées n’y sont pas.', 'file-text'], ['img', 'Image', 'Pour un message ou un réseau social.', 'image']].filter(x => x[0] !== 'word' || !G || G.word).map(([a, n, d, i, b]) => `<button class="ch" data-a="${a}">${ui(i)}<span><b>${n}</b>${d}</span>${ferme() ? `<em class="pass-m" title="Pass Cutova" data-nt>${PASS}</em>` : b ? `<em>${b}</em>` : ''}</button>${a === 'pdf' ? avec : ''}`).join('')}<button class="ch" data-a="suite">${ui('layers')}<span><b>${t('Continuer avec ce PDF', 'Continue with this PDF')}</b>${t('Le compresser, le signer, le fusionner ou le mettre en ZIP, sans le télécharger.', 'Compress, sign, merge or zip it, without downloading it.')}</span></button></div>`); modal.hidden = false; modal.querySelector('.ch').focus()
  }
  /** Vrai quand le fichier peut sortir : modèle gratuit, ou Pass ouvert. */
  async function permis() {
    if (!ferme()) return true; const vue = modal.hidden; modal.hidden = true;
    const ok = await unlock('cv', t('Ce modèle fait partie du Pass Cutova. Les autres restent gratuits.', 'This template is part of the Cutova Pass. The others stay free.'), enImage); await compte(true); modal.hidden = vue; return ok;
  }
  async function sortie(b, f) { if (b.disabled) return; b.disabled = true; b.classList.add('wait'); try { if (!await permis()) return; const [x, ext] = await f(); modal.hidden = true; const doc = { id: crypto.randomUUID(), name: `${titre()}.${ext}` }, range = !C.relay.on && S.own && (!G || G.cle === 'lettre') && choix() !== false; await C.save(x, doc.name, { tool: outil, state: ecrireSt(S), id: doc.id, quiet: range && !G }); if (range) { const suivi = await import('../suivi-apres.js'); if (G) await suivi.lettre(S, doc); else if (await suivi.cv(S, doc, { pass: () => { tab = 'outils'; show() } })) vuPack = true } if (!G && !vuPack && !guide?.nodeType) { vuPack = true; tab = 'outils'; show() } } catch (e) { C.fail(e) } finally { b.disabled = false; b.classList.remove('wait') } }
  /** Sans réglage particulier, le PDF est celui du modèle. Sinon, il est construit à partir de la page affichée. */
  async function enPdf() {
    const st = G ? null : versSt(S, 1), libre = S.els.length || Object.values(S.mv?.[S.tpl] || {}).some(p => Object.keys(p).length);
    if (!libre && G) { for (let i = S.une ? at : 3; ; i++) { const b = await enBytes(G.def(S, FIT[i] * S.z, false, pret.ph).def), d = await C.openPdf(b), n = d.numPages; d.destroy(); if (n === 1 || !S.une || i === FIT.length - 1) return new Blob([b], { type: 'application/pdf' }) } }
    if (!libre && nPages === 1) { const b = await cvPdf(st.d, { ...st.s, scale: (S.une ? FIT[at] : 1) * S.z }), d = await C.openPdf(b), n = d.numPages; d.destroy(); if (n === 1) return new Blob([b], { type: 'application/pdf' }) }
    if (!libre) return new Blob([await cvFit(st.d, st.s, at)], { type: 'application/pdf' });
    sel = secSel = null; els(); return (await import('./export.js')).pdfDe(sheet, { titre: titre(), auteur: G ? G.auteur(S) : S.d.name, n: nPages, k, S });
  }
  /* les styles suivent leur ligne quand on en ajoute ou en retire une */
  function decale(l, i, n) { txtSel = multi = null; const suit = c => { const m = c.match(/^p:(\w+)\.(\d+)(.*)$/); return !m || m[1] !== l || +m[2] < i ? c : n < 0 && +m[2] === i ? null : `p:${l}.${+m[2] + n}${m[3]}` }; S.gr = (S.gr || []).map(g => g.map(suit).filter(Boolean)).filter(g => g.length > 1); for (const t in S.mv || {}) S.mv[t] = Object.fromEntries(Object.entries(S.mv[t]).flatMap(([c, p]) => { const d = suit(c); return d ? [[d, p]] : [] })) }
  let last = 'modeles', dragged = false;
  ecoute(app, 'click', ev => {
    if (dragged) { dragged = false; return }
    if (ev.target === modal) return A.close();
    const it = ev.target.closest('[data-item]'); if (it) return add(items[it.dataset.item]);
    const b = ev.target.closest('[data-a]'); if (b) { if (tab) last = tab; A[b.dataset.a]?.(b.dataset.v, b); return }
  });
  ecoute(cv, 'pointerdown', ev => {
    if (ev.target.closest('#tb,#pop')) return; if (ev.target.closest('#poig')) { ev.preventDefault(); return glisse(ev, 2) } pop.hidden = true; if (appui(ev)) return; const h = ev.target.closest('[data-h]'), el = ev.target.closest('.el');
    if (!el) { const s = ev.target.closest('[data-s]'), b = ev.target.closest('#sheet [data-b]')?.dataset.b, edite = ev.target.closest('[data-p]') && ev.target.closest('[data-p]') === document.activeElement; sel = null; const f = ev.target.closest('[data-p]'), avant = secSel; secSel = b || (s ? s.dataset.s : null); if (secSel !== avant) bloc = null; txtSel = b === 'name' || b === 'ti' || !secSel ? null : f ? 'p:' + f.dataset.p : !b && ev.target.closest('[data-h]') ? 'h:' + secSel : null; if (phone() && tab && ev.target.closest('#sheet')) { tab = ''; show() } els(); if (secSel && ev.pointerType === 'mouse' && !edite) glisse(ev); return }
    const e = S.els.find(x => x.id === el.dataset.e), was = sel === e.id; if (was && !h && e.k === 'txt' && document.activeElement?.closest?.('.txt')) return;
    ev.preventDefault(); if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
    if (!was) { sel = e.id; secSel = null; if (phone() && tab) { tab = ''; show() } els() }
    const n = sheet.querySelector(`[data-e="${e.id}"]`), x0 = ev.clientX, y0 = ev.clientY, o = { ...e, h: e.h || n.offsetHeight }, R = n.getBoundingClientRect(), cx = R.left + R.width / 2, cy = R.top + R.height / 2, d0 = Math.hypot(x0 - cx, y0 - cy); let moved = false;
    const move = m => {
      const dx = (m.clientX - x0) / k, dy = (m.clientY - y0) / k; if (!moved && Math.hypot(dx, dy) < 3) return; moved = true;
      if (!h) { e.x = o.x + dx; e.y = o.y + dy; const mid = Math.abs(e.x + o.w / 2 - 397) < 7; if (mid) e.x = 397 - o.w / 2; sheet.classList.toggle('mid', mid) }
      else if (h.dataset.h === 'r') { let a = Math.atan2(m.clientY - cy, m.clientX - cx) * 180 / Math.PI - 90; for (const q of [0, 90, 180, -90, -180, -270]) if (Math.abs(a - q) < 5) a = q; e.r = a }
      else { const a = (e.r || 0) * Math.PI / 180, lx = dx * Math.cos(a) + dy * Math.sin(a), ly = -dx * Math.sin(a) + dy * Math.cos(a), g = h.dataset.h; if (g === 'c') { const s = Math.max(.12, Math.hypot(m.clientX - cx, m.clientY - cy) / d0); e.w = Math.max(14, o.w * s); if (e.k !== 'ligne') e.h = Math.max(8, o.h * s); if (e.k === 'txt') e.s = Math.max(8, Math.round(o.s * s)) } else if (g === 'w') e.w = Math.max(14, o.w + 2 * lx); else e.h = Math.max(8, o.h + 2 * ly); e.x = o.x + (o.w - e.w) / 2; e.y = o.y + (o.h - (e.k === 'txt' ? o.h : e.h)) / 2 }
      n.style.left = e.x + 'px'; n.style.top = e.y + 'px'; n.style.width = e.w + 'px'; if (e.k !== 'txt') n.style.height = e.h + 'px'; n.style.transform = `rotate(${e.r || 0}deg)`; if (h) { const a = n.querySelector('.a'); if (e.k === 'ligne' || e.k === 'mot') a.innerHTML = dessin(e); if (e.k === 'txt') a.firstChild.style.fontSize = e.s + 'px' } tb.style.visibility = 'hidden';
    }, up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); sheet.classList.remove('mid'); tb.style.visibility = ''; if (moved) { els(); save() } else if (was && e.k === 'txt' && !h) { const t = n.querySelector('.txt'); t.contentEditable = 'true'; t.focus(); getSelection().selectAllChildren(t) } };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  });
  /* glisser un élément du panneau vers la page (souris) */
  ecoute(panel, 'pointerdown', ev => {
    const t = ev.target.closest('[data-item]'); if (!t || ev.pointerType !== 'mouse') return; ev.preventDefault(); const it = items[t.dataset.item], x0 = ev.clientX, y0 = ev.clientY; let g;
    const mvt = m => { if (!g && Math.hypot(m.clientX - x0, m.clientY - y0) < 6) return; if (!g) { g = t.cloneNode(true); g.className += ' ghost'; const r = t.getBoundingClientRect(); g.style.width = Math.min(r.width, 120) + 'px'; app.append(g) } const r = app.getBoundingClientRect(); g.style.left = m.clientX - r.left + 'px'; g.style.top = m.clientY - r.top + 'px' }, up = m => { removeEventListener('pointermove', mvt); removeEventListener('pointerup', up); if (!g) return; g.remove(); dragged = true; setTimeout(() => dragged = false, 50); const c = cv.getBoundingClientRect(), s = sheet.getBoundingClientRect(); if (m.clientX > c.left && m.clientX < c.right && m.clientY > c.top && m.clientY < c.bottom) add(it, (m.clientX - s.left) / k, (m.clientY - s.top) / k) };
    addEventListener('pointermove', mvt); addEventListener('pointerup', up);
  });
  /* lettre : après les premières lignes, une seule proposition, selon ce qui est écrit */
  let frappes = 0; const proposer = C.debounce(async () => {
    if (mort || tab === 'outils') return; const { nudge } = await import('../packs/pack.js'); if (mort) return;
    if (EMPLOI.test(`${S.d.subj} ${S.d.body}`)) nudge({ id: 'lettre', pack: 'cv', title: t('Votre lettre, écrite à partir de votre CV', 'Your letter, written from your resume'), text: t('Collez l’offre dans l’éditeur de CV : Cutova écrit la lettre complète et adapte le CV.', 'Paste the ad in the resume editor: Cutova writes the full letter and tailors the resume.'), go: t('Ouvrir mon CV', 'Open my resume'), act: () => window.open(toolUrl(toolOf('resume-builder'), lang()) + '?onglet=outils', '_blank') });
    else nudge({ id: 'courrier', pack: 'courrier', title: t('Cutova peut finir cette lettre', 'Cutova can finish this letter'), text: t('La lettre complète, la relance et le dernier rappel, à partir de vos premières lignes.', 'The full letter, the reminder and the final notice, from your first lines.'), go: t('Voir la suite', 'See the rest'), act: () => { tab = 'outils'; show() } });
  }, 1500);
  /* saisie */
  ecoute(app, 'input', ev => {
    const t = ev.target, v = t.value;
    if (t.dataset.p) { let p = t.dataset.p, x = t.textContent; if (p.startsWith('name.')) { p = 'name'; x = [0, 1].map(i => sheet.querySelector(`[data-p="name.${i}"]`)?.textContent.trim()).filter(Boolean).join(' ') } S.own = true; if (!G?.ecrit?.(S, p, x)) set(p, x); const i = panel.querySelector(`[data-i="${p}"]`); if (i) i.value = get(p); trous(); saveSoon(); bar(); if (G?.cle === 'lettre' && p.startsWith('body.') && ++frappes > 40) proposer() }
    else if (t.id === 'docname') { S.nom = v; saveSoon() } else if (t.dataset.j) { set(t.dataset.j, v.split('\n').map(x => x.trim()).filter(Boolean)); draw(); saveSoon() }
    else if (t.dataset.t != null) { cur().t = t.innerText; saveSoon(); bar() }
    else if (t.dataset.i) { const p = t.dataset.i, s = G?.listes[p]; S.own = true; set(p, s == null ? v : v.split(s ? /\n\s*\n/ : '\n').map(x => x.trim()).filter(Boolean)); G?.saisi?.(E, p); draw(); saveSoon() }
    else if (t.id === 'q') { q = v; show() } else if (t.id === 'ad') { S.ad = ad = v; put($('#note-ad'), noteAd()) } else if (t.dataset.r) { cible()[t.dataset.r] = v / 100; t.nextElementSibling.textContent = v; rendre(); saveSoon() }
    else if (t.dataset.c) { if (t.dataset.c === 'col') { S.col = v; draw() } else { cible().c = v; rendre() } saveSoon() }
  });
  ecoute(app, 'submit', ev => { ev.preventDefault(); const f = ev.target; if (f.dataset.lien) return lier(f.dataset.lien, $('#lien').value.trim()); const i = f.firstElementChild, key = f.dataset.add; if (!i.value.trim()) return; S.d[key].push(i.value.trim()); chg(); $('#add-' + key)?.focus() });
  ecoute(sheet, 'paste', ev => { ev.preventDefault(); if (G && coller(ev)) return; document.execCommand('insertText', false, ev.clipboardData.getData('text/plain').replace(/\s*\n\s*/g, ' ')) });
  /* en quittant un texte, la page se remet en ordre, et l'écriture reprend dans le texte où l'on vient de cliquer */
  ecoute(sheet, 'focusout', ev => {
    const p = ev.target.dataset?.p; if (!p || muet) return; const m = p.match(/^(.*)\.(\d+)$/), vide = m && Array.isArray(get(m[1])) && typeof get(p) === 'string' && !get(p).trim(); if (/^lbl\./.test(p) && !get(p)?.trim()) delete S.d.lbl[p.slice(4)];
    setTimeout(() => { if (mort) return; if (vide) { get(m[1]).splice(+m[2], 1); if (G) decale(m[1], +m[2], -1) } draw(vide); save() })
  });
  function curseurA(p, o) { const n = sheet.querySelector(`[data-p="${p}"]`); if (!n) return; n.focus({ preventScroll: true }); const x = n.firstChild; if (x) getSelection().setBaseAndExtent(x, Math.min(o[0], x.length), x, Math.min(o[1], x.length)) }
  /* lettre et facture : Entrée coupe le paragraphe au curseur, Effacer au début le recolle, et un texte collé garde ses paragraphes */
  const coupable = n => { const m = G && /^(\w+)\.(\d+)$/.exec(n?.dataset?.p || ''); return m && G.coupe.includes(m[1]) ? [m[1], +m[2]] : null };
  const bouts = n => { const r = getSelection().getRangeAt(0), a = r.cloneRange(), b = r.cloneRange(); a.selectNodeContents(n); a.setEnd(r.startContainer, r.startOffset); b.selectNodeContents(n); b.setStart(r.endContainer, r.endOffset); return [a.toString(), b.toString()] };
  const remplacer = (l, i, n, neufs, ou, pos) => { S.own = true; S.d[l].splice(i, n, ...neufs); if (neufs.length !== n) decale(l, i + 1, neufs.length - n); draw(true); curseurA(`${l}.${ou}`, [pos, pos]); saveSoon() };
  function coller(ev) { const c = coupable(ev.target.closest('[data-p]')), l = ev.clipboardData.getData('text/plain').split(/\s*\n\s*/).filter(x => x.trim()); if (!c || l.length < 2) return false; const [a, b] = bouts(ev.target.closest('[data-p]')), z = l.at(-1).length; l[0] = a + l[0]; l[l.length - 1] += b; remplacer(c[0], c[1], 1, l, c[1] + l.length - 1, z); return true }
  function clavier(ev) {
    const n = ev.target, c = coupable(n); if (!c) return false; const [l, i] = c, [a, b] = bouts(n);
    if (ev.key === 'Enter' && a.trim() && b.trim()) { remplacer(l, i, 1, [a.trimEnd(), b.trimStart()], i + 1, 0); return true }
    if (ev.key === 'Backspace' && !a && getSelection().isCollapsed && i) { const p = S.d[l][i - 1]; remplacer(l, i - 1, 2, [b ? p + ' ' + b : p], i - 1, p.length + (b ? 1 : 0)); return true }
    return false
  }
  async function image(ou) {
    const [f] = await C.pick('image/*'); if (!f) return;
    try {
      const c = C.fit(await C.toCanvas(f), ou === 'cv' ? 1200 : 1000), u = c.toDataURL(f.type === 'image/png' && ou !== 'cv' ? 'image/png' : 'image/jpeg', .9), id = 'i' + idCv();
      if (ou === 'cv' && G) { const k = 'p' + idCv(); IMG[k] = await G.image.faire(c); S.img = k; S.own = true; chg() } else if (ou === 'cv') { const p = await roundPic(u); IMG[id] = p.photo; IMG[id + 'r'] = p.round; S.img = id; S.photo = true; S.own = true; chg() } else { IMG[id] = u; if (ou === 'el') { cur().img = id; els(); save() } else { add({ k: 'img', ref: id, w: 200, h: 200 * c.height / c.width }); show(1) } }
    } catch (e) { C.fail(e) }
  }
  /** Lien collé par la personne : seulement l'adresse du service attendu. */
  function lier(v, u) {
    let a; try { a = new URL(/^https?:/i.test(u) ? u : 'https://' + u) } catch { } const dom = v === 'linkedin' ? 'linkedin.com' : 'calendly.com';
    if (!a || !(a.hostname === dom || a.hostname.endsWith('.' + dom)) || a.pathname.length < 2) { toast(t(`Ce lien n’est pas une adresse ${dom}.`, `This is not a ${dom} address.`)); return $('#lien').select() }
    modal.hidden = true; const net = a.hostname.replace(/^www\./, '') + a.pathname.replace(/\/$/, ''); S.own = true;
    if (v === 'linkedin') { S.d.web = net; chg() } else { add({ k: 'txt', t: t('Prendre rendez-vous', 'Book a meeting'), s: 15, b: 1, u: 1, f: 'DMSans', c: '#1b4b9c', w: 180, lien: 'https://' + net }); show(1) }
    toast(t('Ajouté sur le CV.', 'Added to the resume.'))
  }
  ecoute(window, 'pagehide', () => save());
  ecoute(window, 'keydown', ev => {
    if (document.querySelector('.cl-modal,dialog[open]')) return; const typing = ev.target.closest?.('input,textarea,[contenteditable=true]');
    if (ev.key === 'Escape') { if (!modal.hidden) return A.close(); if (typing) ev.target.blur(); sel = secSel = multi = null; plusieurs = false; pop.hidden = true; els(); return }
    if (G && ev.target.dataset?.p && clavier(ev)) return ev.preventDefault();
    if (ev.key === 'Enter' && ev.target.dataset?.p) { ev.preventDefault(); const p = ev.target.dataset.p, m = p.match(/^(.*)\.(\d+)$/); if (m && get(p).trim()) { get(m[1]).splice(+m[2] + 1, 0, ''); if (G) decale(m[1], +m[2] + 1, 1); const np = `${m[1]}.${+m[2] + 1}`; neuve(np) } else ev.target.blur(); return }
    if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === 'z' && !typing) { ev.preventDefault(); go(ev.shiftKey ? 1 : -1); return }
    if (typing || !cur() && !multi) return; const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key];
    if (ev.key === 'Delete' || ev.key === 'Backspace') { ev.preventDefault(); if (cur() || multi.every(c => c.startsWith('e:'))) A.del() } else if (d) { ev.preventDefault(); const s = ev.shiftKey ? 10 : 1; if (multi) { for (const c of multi) { const e = S.els.find(x => 'e:' + x.id === c) || (((S.mv ||= {})[S.tpl] ||= {})[c] ||= {}); e.x = (e.x || 0) + d[0] * s; e.y = (e.y || 0) + d[1] * s } draw(); return saveSoon() } cur().x += d[0] * s; cur().y += d[1] * s; els(); saveSoon() }
  });
  ecoute(cv, 'scroll', bar, { passive: true });
  const imgs = () => Object.keys(IMG).filter(x => x[0] === 'i' && !x.endsWith('r') && !IMG[x + 'r']), titre = () => S.nom.trim() || (G ? G.titre(S) : `CV ${S.d.name}`.trim()), nomme = () => { $('#docname').value = titre() };
  const neuve = np => { draw(); const n = sheet.querySelector(`[data-p="${np}"]`); if (n) return n.focus(); set(np, t('À compléter', 'To complete')); draw(); const m = sheet.querySelector(`[data-p="${np}"]`); if (m) { m.focus(); getSelection().selectAllChildren(m) } };
  /** Le CV est gardé sur l'appareil, et rangé dans « Mes CV ». Un projet en ligne n'y touche pas. */
  function garder() {
    S.own = true; const st = ecrireSt(S); draft(outil, st); if (C.live.remote) return;
    C.kv.put(rang.un + S.id, st); liste = [{ id: S.id, nom: titre(), tpl: S.tpl }, ...liste.filter(c => c.id !== S.id)].slice(0, 40); C.kv.put(rang.liste, liste); if (tab === 'mescv') show(1)
  }
  const compte = async neuf => { const a = await me(neuf); if (mort) return; plus = a?.plan === 'plus' || !!a?.gift && a.gift.pack === (G ? G.pack : 'cv') && a.gift.until > Date.now(); show(1) };
  C.live.read = () => ecrireSt(S); C.live.title = titre;
  // Première ouverture depuis les modèles du Pass : les documents déjà faits gardent leur modèle.
  if (!await C.kv.get(CLE_ANCIENS + rang.un)) { const l = [...await C.kv.get(rang.liste) || [], ...S.own && !tplNeuf ? [{ id: S.id, tpl: S.tpl }] : []].filter(x => reserve(x.tpl)).map(x => `${x.id}:${x.tpl}`); anciens = new Set([...anciens, ...l]); C.kv.put(CLE_ANCIENS, [...anciens]); C.kv.put(CLE_ANCIENS + rang.un, 1) }
  C.kv.get(rang.liste).then(l => { if (Array.isArray(l) && !mort) { liste = l; if (tab === 'mescv') show(1) } }); compte(); C.needFonts(['DMSans', 'Bricolage', 'Caveat', 'Shrikhand', 'Instrument', 'Syne']).catch(() => { });
  H = [JSON.stringify(S)]; hi = 0; mark(); nomme(); if (phone()) tab = ''; show(); draw(); const ro = new ResizeObserver(() => size()); ro.observe(cv);
  await new Promise(ok => { const f = () => pret.c || mort ? ok() : setTimeout(f, 30); f() });
  return () => { mort = true; clearTimeout(tm); ro.disconnect(); ote.forEach(f => f()); document.adoptedStyleSheets = document.adoptedStyleSheets.filter(x => x !== feuille); if (box) document.querySelector('.t-head')?.append(box); coque.remove() }
}
