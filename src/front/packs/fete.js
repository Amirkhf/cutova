/** Pack Fête, dans l'éditeur d'invitation : les pièces assorties, leurs textes à corriger, et leurs fichiers. Tout se fait sur l'appareil. */
import * as C from '../core.js';
import { film, toGif, toVideo } from '../design-more.js';
import { nm, tool as toolOf, url as toolUrl } from '../views.js';
import { access, avecPrix, copie, ENLEVER, mark, packCard, unlock } from './pack.js';
import { lignes } from './fete-textes.js';
import { lire, pieces } from './fete-pieces.js';
import './fete.css';
const { h, t, I, btn, ibtn, work, text, toBlob, save, zip, busy, canvas, fail, lib, toast } = C;
const CLE = 'cutova-fete', PLATS = [['entree', t('Entrée', 'Starter')], ['plat', t('Plat', 'Main')], ['dessert', t('Dessert', 'Dessert')]], MO = { kind: 'up', each: 5 };
const RAISON = t('Votre invitation reste gratuite. Le Pass ouvre toute la fête assortie, et tout le reste.', 'Your invitation stays free. The Pass opens the whole matching party set, and everything else.');

/** `lu()` rend { page, W, H } de l'invitation ; `shot` dessine une page. Rend { el, maj } : `maj` après chaque changement de l'invitation. */
export async function fete({ stage, lu, shot }) {
  const el = h('div.fe'), saisie = await C.kv.get(CLE) || {}, corr = saisie.corr ||= {}; let S, sceau = '', P = [], tour = 0, ouvert = false, vus = 0;
  const garder = C.debounce(() => C.kv.put(CLE, saisie), 500), decor = () => { const n = h('div.fe-g', P.map(p => p.b)); return n };
  /* ce que la personne corrige ; une correction ne vaut que pour le texte sur lequel elle a été faite */
  const base = () => ({ noms: S.textes.noms || S.textes.titre, date: S.textes.date, heure: S.textes.heure, lieu: S.textes.lieu }), val = k => corr[k] && corr[k][0] === base()[k] ? corr[k][1] : base()[k];
  const redo = C.debounce(() => dessiner().catch(fail), 450), champ = (k, l, ph) => { const f = text(l, '', v => { corr[k] = [base()[k], v.trim()]; garder(); redo() }, { ph }); f.input.maxLength = 140; return f }, liste = (k, l, rows, ph) => { const f = text(l, saisie[k] || '', v => { saisie[k] = v; garder(); redo() }, { rows, ph }); f.input.maxLength = 4000; return f };
  const F = { noms: champ('noms', t('Prénoms ou nom de la fête', 'Names or name of the party')), date: champ('date', 'Date', t('Samedi 12 juin', 'Saturday 12 June')), heure: champ('heure', t('Heure', 'Time'), t('15 h', '3 pm')), lieu: champ('lieu', t('Lieu', 'Place')) };
  const form = h('details', { open: false }, h('summary', t('Vos textes, plats et invités', 'Your texts, dishes and guests')), h('div.fe-f', ...Object.values(F), ...PLATS.map(([k, l]) => liste(k, l, 2, t('Un plat par ligne', 'One dish per line'))), h('p.hint', t('Sans plat, le menu garde des lignes à remplir à la main.', 'With no dishes, the menu keeps lines to fill in by hand.')), liste('invites', t('Invités, pour les marque-places', 'Guests, for the place cards'), 4, t('Un prénom par ligne', 'One name per line'))));
  const donnees = () => ({ noms: val('noms'), date: val('date'), heure: val('heure'), lieu: val('lieu'), menu: PLATS.map(([k, l]) => [l, lignes(saisie[k], 12)]), invites: lignes(saisie.invites, 200) });
  const carte = packCard({ pack: 'fete', title: t('Toute votre fête, assortie', 'Your whole party, to match'), text: t('Tirée de votre invitation. Touchez une vue pour l’agrandir.', 'Made from your invitation. Tap a view to enlarge it.'), have: 0, total: 7, go: ENLEVER, reason: RAISON, pic: () => image(), onOpen: () => afficher() });
  let regard = 0; const image = () => { const v = (P[regard]?.vue || P[0]?.vue); return v && copie(v) };
  const tout = work(t('Tout télécharger (ZIP)', 'Download everything (ZIP)'), () => garde(async () => { const b = busy(stage, t('Création', 'Creating')), out = []; try { const L = await frais(); for (const [i, p] of L.entries()) { b.check(); b.set(i / L.length, p.n); out.push(...await fichiers(p, b, i / L.length, 1 / L.length)) } await save(await zip(out), nom() + '.zip') } finally { b.done() } }), '.main');
  const pret = h('div', { style: { display: 'grid', gap: '14px' } });
  /** Montre la carte, ou le pack ouvert. */
  async function afficher() {
    const avant = ouvert; ouvert = await access('fete') === 'open'; if (ouvert && !avant) { const s = el.closest('.side'); if (s) s.scrollTop = 0 } el.classList.toggle('ok', ouvert); poserVues();
    if (ouvert) { pret.replaceChildren(h('h3', t('Votre fête est prête', 'Your party is ready')), h('p.hint', t('Touchez une pièce pour l’imprimer, l’enregistrer ou la modifier.', 'Tap a piece to print, save or edit it.')), tout, decor()); el.replaceChildren(pret, form) }
    else { carte.set({ body: decor(), have: vus }); el.replaceChildren(carte, form) }
  }
  const garde = async f => { if (await access('fete') !== 'open') { await afficher(); if (!await unlock('fete', RAISON, image)) return; await afficher() } await f() };
  const poserVues = () => { for (const p of P) if (p.vue) { const c = canvas(p.vue.width, p.vue.height); c.getContext('2d').drawImage(p.vue, 0, 0); p.place.replaceChildren(ouvert ? c : mark(c)) } };
  const nom = () => (S.textes.noms || S.textes.titre ? val('noms') : '') || t('Fête', 'Party');
  /** Pages d'une pièce, dessinées une seule fois pour les mêmes textes. */
  const pagesDe = p => p.j ||= p.faire().catch(e => { p.j = null; throw e });

  async function dessiner() {
    const moi = ++tour, { page, W, H } = lu(), s = JSON.stringify([page, W, H]); if (s !== sceau) { const n = await lire(page, W, H); if (moi !== tour) return; S = n; sceau = s; for (const k in F) if (document.activeElement !== F[k].input) F[k].input.value = val(k) || '' }
    const L = pieces(S, donnees()); if (!P.length) { P = L.map(p => ({ ...p, place: h('span') })); for (const p of P) p.b = h('button', { type: 'button', 'aria-label': t('Agrandir : ', 'Enlarge: ') + p.n, onclick: () => grand(P.indexOf(p)) }, p.place, p.n) } else L.forEach((p, i) => { P[i].faire = p.faire; P[i].j = null });
    P[6].faire = () => pagesDe(P[5]); if (!el.childElementCount) await afficher();
    for (const p of P) { const j = await pagesDe(p); if (moi !== tour) return; p.vue = await shot(j[0], p.W, p.H, 340 / Math.max(p.W, p.H)); if (moi !== tour) return; if (vus < 7) carte.set({ have: ++vus }); poserVues() }
  }
  const frais = async () => { redo.stop(); await dessiner(); return P };

  /* ---- fichiers ---- */
  const net = async p => { const j = await pagesDe(p), out = []; for (const q of j) out.push(await shot(q, p.W, p.H, p.mm ? 2 : 1)); return out };
  /** Un PDF par format ; `nx` × `ny` exemplaires par feuille, avec des repères de coupe. */
  async function pdf(cs, [, [a, b], nx = 1, ny = 1]) {
    await lib('pdf-lib.min.js'); const d = await PDFLib.PDFDocument.create(), k = 72 / 25.4, H = ny > 1 ? 297 : b; for (const c of cs) { const im = await d.embedJpg(await (await toBlob(c, 'image/jpeg', .95)).arrayBuffer()), g = d.addPage([a * k, H * k]), w = a / nx, hh = b / ny; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) g.drawImage(im, { x: i * w * k, y: (H - b) / 2 * k + j * hh * k, width: w * k, height: hh * k }); const l = (x1, y1, x2, y2) => g.drawLine({ start: { x: x1 * k, y: y1 * k }, end: { x: x2 * k, y: y2 * k }, thickness: .4, color: PDFLib.rgb(.6, .6, .56), dashArray: [3, 3] }); for (let i = 1; i < nx; i++) l(i * w, 0, i * w, H); for (let j = 1; j < ny; j++) l(0, (H - b) / 2 + j * hh, a, (H - b) / 2 + j * hh) }
    return new Blob([await d.save()], { type: 'application/pdf' });
  }
  /** La vidéo, ou un GIF si ce navigateur ne sait pas l'écrire. */
  const anime = async (p, b) => { const j = await pagesDe(p); try { return ['mp4', await toVideo(j, p.W, p.H, MO, b)] } catch (e) { if (e.name === 'AbortError') throw e; console.warn('mp4', e); return ['gif', await toGif(j, p.W, p.H, MO, b)] } };
  async function fichiers(p, b, at, part) {
    if (p.film) { const [x, f] = await anime(p, { check: () => b.check(), set: v => b.set(at + v * part) }); return [[`${p.n}.${x}`, f]] }
    const cs = await net(p), out = []; for (const f of p.pdf || []) out.push([`${p.n} ${f[0].replace(',', '')}.pdf`, await pdf(cs, f)]); for (const [i, c] of cs.entries()) out.push([`${p.n}${cs.length > 1 ? ' ' + (i + 1) : ''}.png`, await toBlob(c)]); return out;
  }

  /* ---- grande vue ---- */
  function grand(i) {
    let p, n = 0, F = null, raf = 0, me = 0; const guet = new MutationObserver(l => { for (const m of l.flatMap(x => [...x.addedNodes])) if (m.className?.startsWith?.('toast')) { Object.assign(m.style, { top: '14px', bottom: 'auto' }); d.append(m) } }), vue = h('div.fe-v'), titre = h('h3', { role: 'status' }), bas = h('div.fe-b'), stop = () => { cancelAnimationFrame(raf); F?.stop(); F = null }, d = h('dialog.fe-d', { 'aria-label': t('Pièce de la fête', 'Party piece'), onclose: () => { me++; stop(); guet.disconnect(); d.remove() }, onclick: e => { if (e.target === d) d.close() }, onkeydown: e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); va(e.key === 'ArrowRight' ? 1 : -1) } } }, h('div', h('div.fe-t', titre, ibtn(I.left, t('Pièce précédente', 'Previous piece'), () => va(-1)), ibtn(I.right, t('Pièce suivante', 'Next piece'), () => va(1)), ibtn(I.x, t('Fermer', 'Close'), () => d.close())), vue, bas)), va = k => { i = (i + k + P.length) % P.length; n = 0; montrer().catch(fail) };
    const travail = (l, f, c) => work(l, () => garde(async () => { if (!d.isConnected) return; const b = busy(d.firstChild, t('Création', 'Creating')); try { await f(b) } finally { b.done() } }), c);
    async function montrer() {
      const moi = ++me; stop(); p = P[regard = i]; titre.textContent = p.n; const j = await pagesDe(p); if (moi !== me) return; if (n >= j.length) n = 0; const fini = ouvert, k = Math.min(fini ? 1.2 : .8, 1100 / Math.max(p.W, p.H));
      if (p.film) { const f = await film(j, p.W, p.H, Math.min(k, 900 / p.H), { ...MO, out: false }); if (moi !== me) return f.stop(); F = f; vue.replaceChildren(F.out); const t0 = performance.now(), calme = matchMedia('(prefers-reduced-motion:reduce)').matches, joue = () => { if (moi !== me || !F) return; const c = F.draw(calme ? 4 : (performance.now() - t0) / 1000 % 5); if (!fini) mark(c); if (!calme) raf = requestAnimationFrame(joue) }; joue() }
      else { const c = await shot(j[n], p.W, p.H, k); if (moi !== me) return; c.setAttribute('role', 'img'); c.setAttribute('aria-label', p.n); vue.replaceChildren(fini ? c : mark(c)) }
      const fichier = x => `${p.n}, ${nom()}${x}`;
      bas.replaceChildren(...(fini ? [
        ...(j.length > 1 ? [btn(t(`Page ${n + 1} sur ${j.length}`, `Page ${n + 1} of ${j.length}`), () => { n = (n + 1) % j.length; montrer().catch(fail) }, '.alt')] : []),
        ...(p.film ? [travail(t('Vidéo MP4', 'MP4 video'), async b => save(await toVideo(await pagesDe(p), p.W, p.H, MO, b), fichier('.mp4'))), travail('GIF', async b => save(await toGif(await pagesDe(p), p.W, p.H, MO, b), fichier('.gif')), '.alt')] : [...(p.pdf || []).map((f, i) => travail(`PDF ${f[0]}`, async () => save(await pdf(await net(p), f), fichier('.pdf')), i ? '.alt' : '')), travail(j.length > 1 ? t('PNG de cette page', 'PNG of this page') : 'PNG', async () => save(await toBlob(await shot((await pagesDe(p))[n], p.W, p.H, p.mm ? 2 : 1)), fichier('.png')), p.pdf ? '.alt' : ''), btn(t('Modifier', 'Edit'), () => garde(() => modifier(p, n)).catch(fail), '.alt')])
      ] : [btn(avecPrix(ENLEVER), () => garde(async () => { }).catch(fail).then(() => { if (d.isConnected) montrer().catch(fail) }))]));
    }
    // un message posé sur la page serait caché par la fenêtre : il la suit
    guet.observe(document.body, { childList: true }); document.body.append(d); d.showModal(); montrer().catch(fail);
  }
  /** Ouvre une page dans l'éditeur de design, dans un nouvel onglet : l'invitation reste ouverte ici. */
  async function modifier(p, n) {
    const w = window.open('', '_blank'); try {
      const page = (await pagesDe(p))[n], c = await shot(page, p.W, p.H, 1), id = crypto.randomUUID?.() || String(Date.now()), k = `cutova-draft-${p.tool}`, avant = await C.kv.get(k);
      if (avant && !avant.tpl) await C.kv.put(k + '-avant', avant); // l'affiche ou la story en cours se reprend dans l'onglet Modèles
      await C.lab.hand({ id, tool: p.tool, name: `${p.n}, ${nom()}.png`, blob: await toBlob(c), thumb: c, state: { W: p.W, H: p.H, mm: p.mm, pages: [page], nom: `${p.n}, ${nom()}` } });
      const u = `${toolUrl(toolOf(p.tool), C.lang())}?open=${encodeURIComponent(id)}`; w ? w.location.replace(u) : location.assign(u);
    } catch (e) { w?.close(); throw e }
  }
  await dessiner();
  /** Trois pièces en petit, pour la proposition posée sur l'éditeur. */
  const vues = () => P.slice(0, 3).map(p => copie(p.vue));
  return { el, maj: redo, vues };
}
