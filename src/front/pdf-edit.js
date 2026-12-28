/** « Écrire sur un PDF » : la présentation de l'éditeur de CV (cv/coque.js) autour des pages d'un PDF (pdf-annotate.js). */
import * as C from './core.js';
import { begin, demo, other } from './pdf.js';
import { aujourdhui, CACHES, feuilles, marque, signature } from './pdf-annotate.js';
import { coque } from './cv/coque.js';
const { h, t, btn, work, seg, color, check, group, toCanvas, save, base, clamp, fail, toast, pageCanvas } = C;
const ENCRES = ['#131113', '#1b2a8a', '#c8261b', '#0b6b4f'], FLUOS = ['#ffd23f', '#8be04e', '#ff8fc0', '#6ec6ff', '#ff9d3c'];

export default function write(root, { k, doc }) {
  let stop; const go = begin(root, { doc, sample: async () => [await demo(t('Formulaire', 'Form'), 2)] }, async ([s]) => { stop = await editor(root, s, k, () => { stop?.(); stop = null; go() }) });
  return () => stop?.();
}

async function editor(root, s, k, autre) {
  const st = { size: 13, col: '#1b2a8a', font: 'Schibsted', bold: false, fluo: FLUOS[0] }; let m = '✓', c = 'mark', figer = false, un = [], re = [], zoom = 0, A = null, mort = false;
  const onglets = [['txt', t('Texte', 'Text'), 'texte'], ['coche', t('Cocher', 'Tick'), 'cocher'], ['cache', t('Surligner', 'Highlight'), 'surligner'], ['img', t('Images', 'Images'), 'photos'], ['sig', t('Signature', 'Signature'), 'signer'], ['pages', t('Pages', 'Pages'), 'pages']];
  const Q = coque(root, { onglets, ouvrir: id => panneaux[id]().filter(Boolean), annuler: () => undo(), retablir: () => redo(), retour: () => { A?.deselect(); queueMicrotask(viser) }, zoom: d => { zoom = d ? clamp((zoom || 1) * (d > 0 ? 1.2 : 1 / 1.2), .5, 4) : 0; size() } }), { stage, tb, phone } = Q, { tool, mot, sep, bascule } = Q.barre;
  const pile = h('div.pdfs'); stage.append(pile);
  const nom = `${base(s.name)} ${t('complété', 'filled')}`; Q.nom.value = nom; Q.nom.onkeydown = e => { if (e.key === 'Enter') Q.nom.blur() }; Q.nom.onblur = () => { Q.nom.value = Q.nom.value.trim().slice(0, 80) || nom };

  /* pose : l'onglet ouvert (ou replié en dernier) dit ce que fait un toucher sur la page */
  const outil = () => ({ txt: 'text', coche: m, cache: c })[Q.dernier], viser = () => { stage.dataset.outil = { txt: 'text', coche: 'coche', cache: 'cache' }[Q.dernier] || '' };
  const ontap = (i, x, y) => { if (trace) return; const o = outil(); if (!o) A.deselect(); else if (o === 'text') A.texte(i, '', x, y, { size: st.size, col: st.col, font: st.font, bold: st.bold }); else if (CACHES[o]) A.cache(i, o, x, y, 0, 0, o === 'mark' && st.fluo); else A.coche(i, o, x, y, st) };
  const range = () => { if (phone()) Q.montrer('') }, invite = () => { if (phone()) { range(); toast(t('Touchez la page à l’endroit voulu.', 'Tap the page where you want it.')) } };
  const ecrire = txt => { range(); const { i, y } = A.centre(); A.texte(i, txt, .12, y, { size: st.size, col: st.col, font: st.font, bold: st.bold }) }, poserImage = (cv, w = .3) => { range(); const { i, y } = A.centre(); A.image(i, cv, .5 - w / 2, y, w) };
  /* à la souris, un cache se trace d'un coin à l'autre */
  let trace = false; pile.addEventListener('pointerdown', e => {
    trace = false; const o = outil(), i = A.P.findIndex(p => p.sf.contains(e.target)); if (e.pointerType === 'touch' || e.button || i < 0 || !CACHES[o] || e.target.closest('.box,.ff')) return; e.preventDefault();
    const R = A.P[i].sf.getBoundingClientRect(), at = v => [clamp((v.clientX - R.left) / R.width, 0, 1), clamp((v.clientY - R.top) / R.height, 0, 1)], [x0, y0] = at(e), g = h('div.trace', { style: { background: o === 'mark' ? st.fluo : CACHES[o][0] } }); let r = null;
    const mv = v => { if (!r && Math.hypot(v.clientX - e.clientX, v.clientY - e.clientY) < 5) return; const [x, y] = at(v); r = [Math.min(x, x0), Math.min(y, y0), Math.abs(x - x0), Math.abs(y - y0)]; Object.assign(g.style, { left: r[0] * 100 + '%', top: r[1] * 100 + '%', width: r[2] * 100 + '%', height: r[3] * 100 + '%' }); if (!g.isConnected) A.P[i].sf.append(g) };
    const up = v => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); g.remove(); if (!r) return; trace = true; if (v.type === 'pointerup') A.cache(i, o, r[0], r[1], Math.max(r[2], .01), Math.max(r[3], .006), o === 'mark' && st.fluo) };
    addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  });
  stage.addEventListener('click', e => { if (!e.target.closest('.feuille')) A?.deselect() });

  /* annuler, rétablir */
  const cle = e => JSON.stringify(e, (_, v) => v instanceof HTMLCanvasElement ? (v.cle ||= crypto.randomUUID()) : v), hist = () => { Q.undo.disabled = un.length < 2; Q.redo.disabled = !re.length };
  const garder = () => { if (!A || mort) return; const e = A.etat(), n = cle(e); if (un.at(-1)?.n === n) return; un.push({ e, n }); if (un.length > 60) un.shift(); re = []; hist() };
  const undo = () => { garder(); if (un.length < 2) return; re.push(un.pop()); A.remettre(un.at(-1).e); hist() }, redo = () => { const x = re.pop(); if (!x) return; un.push(x); A.remettre(x.e); hist() };

  /* barre de l'élément choisi */
  let vu = null; const jeter = b => A.P[A.pageDe(b)].B.remove(b), double = b => { const o = A.copie(b); A.poser(A.pageDe(b), { ...o, x: clamp(o.x + .03, 0, .95), y: clamp(o.y + .02, 0, .97) }) };
  function montrerBarre(b) {
    if (b !== vu) Q.fermer(); vu = b; tb.hidden = !b; if (!b) return tb.replaceChildren(); const kids = [], T = b.kind === 'text', change = f => { f(); A.style(b); garder() };
    if (T) kids.push(C.fontField(null, b.font, v => { change(() => { b.font = st.font = v; if (!C.hasBold(v)) b.bold = st.bold = false }); montrerBarre(b) }).input);
    if (T || b.kind === 'mark') {
      const r = T ? 1 : 1.5, poserTaille = v => { change(() => { b.size = clamp(v, 4, 200) * r; st.size = b.size / r }); n.value = Math.round(b.size / r) }, n = h('input', { type: 'text', inputMode: 'numeric', 'aria-label': t('Taille', 'Size'), value: Math.round(b.size / r), onchange: () => poserTaille(parseFloat(n.value.replace(',', '.')) || b.size / r), onkeydown: e => { if (e.key === 'Enter') n.blur() } });
      kids.push(h('span.sz', tool('minus', t('Plus petit', 'Smaller'), () => poserTaille(Math.round(b.size / r) - 1)), n, tool('plus', t('Plus grand', 'Larger'), () => poserTaille(Math.round(b.size / r) + 1))));
    }
    if (b.kind !== 'img') {
      const rond = h('i', { style: { background: b.col } }), fluo = b.k === 'mark', bc = h('button.ca', { type: 'button', title: t('Couleur', 'Colour'), 'aria-label': t('Couleur', 'Colour'), onclick: bascule(() => [color(t('Couleur', 'Colour'), b.col, v => { change(() => { b.col = v; if (fluo) st.fluo = v; else if (b.kind !== 'rect') st.col = v }); rond.style.background = v }, fluo ? FLUOS : b.kind === 'rect' ? ['#ffffff', '#131113'] : ENCRES)]) }, T && h('b', 'A'), rond); kids.push(bc);
    }
    if (T && C.hasBold(b.font)) kids.push(tool('<b>B</b>', t('Gras', 'Bold'), () => { change(() => { b.bold = st.bold = !b.bold }); montrerBarre(b) }, b.bold));
    if (kids.length) kids.push(sep()); if (A.P.length > 1) kids.push(mot(t('Sur toutes les pages', 'On every page'), () => A.partout()));
    kids.push(tool('copy', t('Dupliquer', 'Duplicate'), () => double(b)), tool('trash-2', t('Supprimer', 'Delete'), () => jeter(b))); tb.replaceChildren(...kids);
  }
  tb.addEventListener('pointerdown', e => { if (!e.target.closest('input')) e.preventDefault() }); // la barre ne coupe pas la saisie en cours

  /* panneaux */
  const vignettes = () => h('div.vues', ...A.P.map(({ p, v, sf }, i) => { const cadre = h('span', { style: { aspectRatio: `${v.width}/${v.height}` } }), io = new IntersectionObserver(async ([e]) => { if (e.isIntersecting) { io.disconnect(); cadre.append(await pageCanvas(p, 320)) } }); io.observe(cadre); return h('button', { type: 'button', 'aria-label': `${t('Aller à la page', 'Go to page')} ${i + 1}`, onclick: () => { range(); sf.scrollIntoView({ block: 'start', behavior: 'smooth' }) } }, cadre, String(i + 1)) }));
  const secret = h('p.hint', t('Le cache couvre le texte sans l’effacer du fichier. Pour un secret, transformez ensuite les pages en images avec « Compresser un PDF ».', 'The box covers the text without erasing it from the file. For secrets, then turn pages into images with “Compress a PDF”.'));
  const panneaux = {
    txt: () => [h('p.hint', t('Touchez la page à l’endroit où vous voulez écrire.', 'Tap the page where you want to write.')), btn(t('Ajouter un texte', 'Add text'), () => ecrire('')), group(t('Textes prêts', 'Ready-made text'), h('div.seg', ...[[t('Date du jour', 'Today’s date'), aujourdhui()], [t('Lu et approuvé', 'Read and approved')], [t('Bon pour accord', 'Agreed')]].map(([l, v]) => h('button', { type: 'button', onclick: () => ecrire(v || l) }, l)))), A.formulaire && group(t('Formulaire', 'Form'), h('p.hint', t('Ce PDF a un formulaire : remplissez les cases vertes.', 'This PDF has a form: fill in the green boxes.')), check(t('Figer les réponses', 'Lock the answers'), figer, v => figer = v))],
    coche: () => { const l = h('div.el.marques', ...[['✓', t('Coche', 'Tick')], ['✗', t('Croix', 'Cross')], ['●', t('Point', 'Dot')]].map(([v, n]) => h('button', { type: 'button', 'aria-label': n, title: n, 'aria-pressed': v === m, html: marque(v), onclick: e => { m = v; for (const b of l.children) b.setAttribute('aria-pressed', b === e.currentTarget); invite() } }))); return [h('p.hint', t('Choisissez une marque, puis touchez chaque case à cocher.', 'Choose a mark, then tap each box to tick.')), l] },
    cache: () => { secret.hidden = c === 'mark'; return [h('p.hint', t('Choisissez, puis touchez la page. À la souris, tracez la zone.', 'Choose, then tap the page. With a mouse, draw the area.')), seg(t('Poser', 'Place'), [['mark', t('Surligner', 'Highlight')], ['white', t('Cache blanc', 'White box')], ['black', t('Cache noir', 'Black box')]], c, v => { c = v; secret.hidden = v === 'mark'; if (v === 'mark') invite() }), secret] },
    img: () => [h('p.hint', t('Un logo, un tampon, une photo.', 'A logo, a stamp, a photo.')), btn(t('Importer une image', 'Import an image'), async () => prendre(await C.pick('image/*')))],
    sig: () => [signer],
    pages: () => [vignettes(), other(autre)],
  };
  const prendre = async fs => { for (const f of fs) if (f.type.startsWith('image/')) try { poserImage(await toCanvas(f, 1600)) } catch (e) { fail(e) } else toast(t('Seule une image peut être ajoutée ici.', 'Only an image can be added here.')) }; Q.app.take = prendre;

  /* fichier */
  const dl = work(t('Télécharger le PDF', 'Download the PDF'), async () => { const f = await A.pdf({ figer }); if (!f) throw Error(t('Écrivez d’abord quelque chose.', 'Write something first.')); await save(f, `${Q.nom.value.trim() || nom}.pdf`, { tool: k }) }, '.main');
  Q.sorties.push(h('div', dl, btn(t('Continuer avec ce fichier', 'Continue with this file'), () => C.carry(dl.run).catch(fail), '.alt.cont')));

  /** Les pages tiennent en largeur ; au-delà, la zone défile. Le point au milieu reste au milieu. */
  const size = () => { if (!A) return; const cs = getComputedStyle(pile), L = stage.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), my = (stage.scrollTop + stage.clientHeight / 2) / (stage.scrollHeight || 1), mx = (stage.scrollLeft + stage.clientWidth / 2) / (stage.scrollWidth || 1); for (const { v, sf } of A.P) sf.style.width = Math.max(120, Math.min(L, v.width * 1.35)) * (zoom || 1) + 'px'; Q.taux.textContent = `${Math.round((zoom || 1) * 100)} %`; if (stage.scrollTop) stage.scrollTop = my * stage.scrollHeight - stage.clientHeight / 2; stage.scrollLeft = mx * stage.scrollWidth - stage.clientWidth / 2 }, ro = new ResizeObserver(size);
  const touches = e => {
    const el = document.activeElement, M = e.ctrlKey || e.metaKey; if (/INPUT|TEXTAREA|SELECT/.test(el?.tagName) || document.querySelector('dialog[open]')) return;
    if (e.key === 'Escape') { el?.blur?.(); A.deselect() } if (el?.isContentEditable || !M) return;
    if (e.key === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo() } else if (e.key === 'y') { e.preventDefault(); redo() } else if (e.key === 'd' && A.act) { e.preventDefault(); double(A.act) }
  };
  const fin = () => { mort = true; ro.disconnect(); removeEventListener('keydown', touches); Q.fin() };
  let signer; try { signer = await signature(x => poserImage(x)); A = await feuilles(pile, s, { racine: stage, champs: true, ontap, onselect: montrerBarre, onchange: garder }) } catch (e) { fin(); throw e }
  addEventListener('keydown', touches); ro.observe(stage); garder(); hist(); Q.montrer('txt'); if (phone()) { Q.montrer(''); toast(t('Touchez la page pour écrire dessus.', 'Tap the page to write on it.')) } viser(); size(); return fin;
}
