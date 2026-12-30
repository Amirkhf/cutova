/** Assistant du Pass : fabrique le vrai document à partir de la réponse (`brut`), sur l'appareil. Chaque sorte rend ses images, ses fichiers et de quoi l'ouvrir dans l'éditeur du site. */
import * as C from '../core.js';
import { t } from '../core.js';
import { F, ready, shot } from '../design.js';
import { cvBase, cvFit, FIT, pdf, roundPic } from '../docs.js';
import { build } from '../templates/kit.js';
import { ofType, plain } from '../templates/list.js';
import { pagesOf } from '../templates/index.js';
import { url, tool as toolOf } from '../views.js';

const OUTIL = { carte: 'business-card-maker', affiche: 'poster-maker', post: 'instagram-post-maker', invitation: 'invitation-maker', rapport: 'write-document', lettre: 'cover-letter', cv: 'resume-builder' };
export const DESIGNS = ['carte', 'affiche', 'post', 'invitation'];
export const NOMS = () => ({ photo: t('Photo', 'Photo'), carte: t('Carte de visite', 'Business card'), affiche: t('Affiche', 'Poster'), post: t('Publication', 'Post'), invitation: t('Invitation', 'Invitation'), rapport: t('Rapport', 'Report'), lettre: t('Lettre', 'Letter'), cv: 'CV' });

/* ---------- champs à compléter ---------- */
export const TROU = /\[([^\]\n]{2,60})\]/g;
/** Remplace les champs connus dans toute la réponse. */
export const remplir = (x, v) => typeof x === 'string' ? x.replace(TROU, (m, k) => v[k] ?? m) : Array.isArray(x) ? x.map(y => remplir(y, v)) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, y]) => [k, remplir(y, v)])) : x;
const chaines = x => typeof x === 'string' ? [x] : x && typeof x === 'object' ? Object.values(x).flatMap(chaines) : [];
/** Champs encore vides, une fois chacun, dans l'ordre. */
export const champs = x => [...new Set(chaines(x).flatMap(s => [...s.matchAll(TROU)].map(m => m[1])))];

/* ---------- choix du modèle, selon les mots de la demande ---------- */
const PROCHES = [[/plomb|chauffag|serrur|macon|menuis|carrel|couvreur|bricol|jardinier|electric/, 'artisan depannage'], [/boulang|patiss|traiteur/, 'boulangerie patisserie'], [/maria|noce|pacs/, 'mariage'], [/naissan|bebe|bapteme/, 'naissance bebe'], [/kermesse|vide.?grenier|brocante/, 'brocante marche'], [/avocat|notaire|compta/, 'cabinet conseil'], [/photo(graphe)?/, 'photographe'], [/anniversaire/, 'anniversaire'], [/informati|developp|web/, 'developpeur informatique']];
const DEFAUT = { carte: ['carteclaire', 'axe', 'geant', 'souffle', 'formes'], affiche: ['concert', 'marche', 'expo', 'nuit', 'brocante'], post: ['citation', 'jour', 'avis', 'mots', 'liste'], invitation: ['esperluette', 'cremaillere', 'minuit', 'table'], cv: ['arche', 'medaillon', 'galerie', 'jardin', 'direction', 'campus', 'bloc'] };
export function modeles(type, demande) {
  const d = plain(demande), mots = `${d} ${PROCHES.filter(([r]) => r.test(d)).map(x => x[1]).join(' ')}`.split(/[^a-z0-9]+/).filter(m => m.length > 3), def = DEFAUT[type];
  const note = m => { const k = plain(`${m.kw} ${m.n.join(' ')}`).split(/\s+/); return mots.filter(x => k.some(y => y === x || y.length > 4 && x.startsWith(y.slice(0, -1)))).length };
  const l = ofType(type).map(m => [m.id, note(m)]).filter(x => x[1] || def.includes(x[0])).sort((a, b) => b[1] - a[1] || def.indexOf(a[0]) - def.indexOf(b[0]));
  return l.map(x => x[0]);
}

/* ---------- designs : les textes d'un modèle remplacés ---------- */
const KEEP = ['name', 'selectable', 'evented', 'pill'];
const plats = l => l.flatMap(o => o instanceof fabric.Group ? plats(o.getObjects()) : [o]), ecrits = l => plats(l).filter(o => o instanceof fabric.FabricText && /^Cu/.test(o.fontFamily) && o.text.trim().length > 2 && o.visible !== false);
const pagesModele = async (type, id) => { await ready(); const f = F[OUTIL[type]][0]; return Promise.all(pagesOf(type, id).map(async p => ({ o: await build(p, f.w, f.h), f }))) };
/** Textes d'un modèle, dans l'ordre : ce que l'IA doit réécrire. */
export const textes = async (type, id) => (await pagesModele(type, id)).flatMap(p => ecrits(p.o).map(o => o.text));
/** Pose un texte à la place d'un autre : même zone, taille réduite s'il est plus long. */
function poser(o, s) {
  s = s.trim(); if (!s) { o.visible = false; return } if (/\p{L}/u.test(o.text) && o.text === o.text.toLocaleUpperCase()) s = s.toLocaleUpperCase();
  const H = o.height, W = o.width, bas = o.top + H; o.set({ text: s, styles: {} }); o.initDimensions();
  for (let n = 0; n < 40 && (o.height > H * 1.03 || o.width > W + 2); n++) { o.set({ width: W, fontSize: o.fontSize * .96 }); o.initDimensions() }
  if (o.textAlign === 'center' && o.height < H) o.top = bas - H / 2 - o.height / 2; o.setCoords();
}
async function design(type, id, l) {
  const P = await pagesModele(type, id), f = P[0].f, pages = []; let i = 0;
  for (const p of P) { for (const o of ecrits(p.o)) poser(o, l[i++] ?? ''); const s = new fabric.StaticCanvas(document.createElement('canvas'), { width: f.w, height: f.h, backgroundColor: '#fefefb' }); s.add(...p.o); pages.push(s.toObject(KEEP)); s.dispose() }
  return { pages, W: f.w, H: f.h, mm: f.mm || null };
}
async function pdfImages(cs, mm) {
  await C.lib('pdf-lib.min.js'); const d = await PDFLib.PDFDocument.create(), [a, b] = mm.map(v => v / 25.4 * 72);
  for (const c of cs) { const im = await d.embedJpg(await (await C.toBlob(c, 'image/jpeg', .95)).arrayBuffer()); d.addPage([a, b]).drawImage(im, { x: 0, y: 0, width: a, height: b }) } return new Blob([await d.save()], { type: 'application/pdf' });
}

/* ---------- pages PDF en images ---------- */
async function images(b, pages = [1], cote = 1100) { const d = await C.openPdf(new Uint8Array(await b.arrayBuffer())); try { const l = []; for (const i of pages) if (i <= d.numPages) l.push(await C.pageCanvas(await d.getPage(i), cote)); return l } finally { d.destroy() } }
const enBlob = b => new Blob([b], { type: 'application/pdf' }), esc = s => String(s || '').replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';');

const GARDE = [['cercles', '#6b4fb3', 'Schibsted'], ['biais', '#e8533a', 'Poppins'], ['plein', '#123a63', 'Poppins'], ['cadre', '#7a1f2b', 'Playfair'], ['cote', '#5f6b51', 'Schibsted'], ['sobre', '#0b6b4f', 'Lora']], LETTRES = ['orsay', 'menthe', 'rivage', 'corail', 'revue', 'lavande', 'brique', 'encre'];
/** Nombre de styles que l'on peut essayer sans redemander à l'IA. */
export const styles = (b, demande) => b.type === 'rapport' ? GARDE.length : b.type === 'lettre' ? LETTRES.length : b.type === 'cv' ? modeles('cv', demande).length : 0;

/**
 * `b` : la réponse, champs remplis. `o` : { demande, n (style essayé), modele (designs), photo (toile), nom }.
 * Rend { nom, outil, vues, fichiers: [[libellé, () => [blob, nom]]], etat } ; `etat` s'ouvre dans l'éditeur.
 */
export async function faire(b, o) {
  const N = NOMS()[b.type], moi = o.vous || {}, n = o.n || 0;
  if (DESIGNS.includes(b.type)) {
    const d = await design(b.type, o.modele, b.textes), nom = b.titre || N, net = () => Promise.all(d.pages.map(p => shot(p, d.W, d.H, d.mm ? 2 : 1)));
    return { nom, outil: OUTIL[b.type], vues: await Promise.all(d.pages.map(p => shot(p, d.W, d.H, Math.min(1.4, 1100 / Math.max(d.W, d.H))))), etat: { ...d, nom },
      fichiers: [...d.mm ? [['PDF', async () => [await pdfImages(await net(), d.mm), nom + '.pdf']]] : [], ['PNG', async () => { const l = await net(); if (l.length === 1) return [await C.toBlob(l[0]), nom + '.png']; return [await C.zip(await Promise.all(l.map(async (c, i) => [`${nom} ${i + 1}.png`, await C.toBlob(c)]))), nom + '.zip'] }]] };
  }
  if (b.type === 'rapport') {
    const { enPdf, enWord } = await import('../cv/rapport-sortie.js'), [tpl, col, font] = GARDE[n % GARDE.length], html = b.sections.map(s => `<h1>${esc(s.titre)}</h1>${s.paragraphes.map(p => `<p>${esc(p)}</p>`).join('')}`).join('');
    const st = { html, title: b.titre || N, sub: b.sous_titre || '', by: moi.nom || t('[Votre nom]', '[Your name]'), info: t('[Classe et année]', '[Course and year]'), cover: true, toc: true, num: true, tpl, font, size: 11.5, col }, S = { ...st, by: remplir(st.by, o.valeurs || {}), info: remplir(st.info, o.valeurs || {}) }, corps = C.h('div'); corps.innerHTML = html;
    await C.needFonts([font]); const f = enBlob(await enPdf(S, corps)); return { nom: S.title, outil: OUTIL.rapport, vues: await images(f, [1, 3, 4]), etat: S, plus: [st.by, st.info], fichiers: [['PDF', async () => [f, S.title + '.pdf']], ['Word', async () => [await enWord(S, corps), S.title + '.docx']]] };
  }
  if (b.type === 'lettre') {
    const G = (await import('../cv/genres.js')).default['cover-letter'], tpl = LETTRES[n % LETTRES.length], m = G.base(tpl), nom = b.titre || N;
    const brut = { own: true, nom, tpl, col: m.col, font: m.f, hf: m.hf, off: '', zoom: 1, one: true, sig: null, name: t('[Votre nom]', '[Your name]'), title: '', email: t('[e-mail]', '[email]'), phone: t('[téléphone]', '[phone]'), city: t('[Votre ville]', '[Your city]'), to: b.destinataire || t('[Nom de l’entreprise]', '[Company name]'), date: '', subj: b.titre, body: [t('Madame, Monsieur,', 'Dear Sir or Madam,'), ...b.sections.flatMap(s => s.paragraphes), t('Je vous prie d’agréer, Madame, Monsieur, l’expression de mes salutations distinguées.', 'Yours faithfully,')].join('\n\n'), sign: '' };
    const st = remplir(brut, o.valeurs || {}), S = { id: 'x', nom, ...G.depuis(st) }; await C.needFonts([m.f, m.hf]);
    let f; for (const z of FIT.slice(3)) { const by = await pdf(G.def(S, z, false, null).def); f = enBlob(by); const d = await C.openPdf(by.slice()), k = d.numPages; d.destroy(); if (k === 1) break }
    return { nom, outil: OUTIL.lettre, vues: await images(f), etat: st, plus: [brut.name, brut.email, brut.phone, brut.city, brut.to], fichiers: [['PDF', async () => [f, nom + '.pdf']], ['Word', async () => [await G.word(S), nom + '.docx']]] };
  }
  const c = b.cv, l = modeles('cv', o.demande), tpl = l[n % l.length], rang = x => (x || []).map(r => ({ role: r.poste, place: r.lieu, dates: r.dates, text: r.details.join('\n') })), m = cvBase(tpl);
  const brut = { name: c.nom || t('[Votre nom]', '[Your name]'), title: c.metier, email: t('[e-mail]', '[email]'), phone: t('[téléphone]', '[phone]'), city: c.ville, link: '', profile: c.profil, exp: rang(c.experiences), edu: rang(c.formations), skills: c.competences.join(', '), langs: c.langues.join(', '), hobbies: c.loisirs.join(', '), certs: '' };
  const d = { ...remplir(brut, o.valeurs || {}), photo: null, round: null }; if (o.photo) Object.assign(d, await roundPic(o.photo.toDataURL('image/jpeg', .9)));
  const s = { tpl, photo: !!o.photo, one: true, col: m.col, f: m.f, hf: m.hf, zoom: 1, ord: '', off: '' }, f = enBlob(await cvFit(d, s)), nom = `CV ${d.name}`.trim();
  return { nom, outil: OUTIL.cv, vues: await images(f), etat: { own: true, d, s: { ...s, col: null, f: '', hf: '', nom } }, plus: [brut.name, brut.email, brut.phone], fichiers: [['PDF', async () => [f, nom + '.pdf']]] };
}

/** Range la création sur l'appareil, puis l'ouvre dans son éditeur. */
export async function ouvrir(r) {
  const [blob, name] = await r.fichiers[0][1](), id = crypto.randomUUID?.() || String(Date.now());
  await C.lab.hand({ id, tool: r.outil, name, blob, thumb: r.vues[0], state: r.etat }); location.assign(`${url(toolOf(r.outil), C.lang())}?open=${encodeURIComponent(id)}`);
}

/* ---------- photo : tout sur l'appareil ---------- */
const FONDS = [[/blanc|white/, 'blanc'], [/marbre|marble/, 'marbre'], [/bois|parquet|wood/, 'parquet'], [/rose|pink/, 'rose'], [/beton|concrete/, 'beton'], [/feuill|plante|vegetal|leaves|foliage/, 'feuillage'], [/soleil|sun/, 'soleil'], [/ville|soir|nuit|city|night/, 'ville'], [/sauge|vert|green/, 'sauge'], [/studio|vente|vendre|vinted|leboncoin|sell/, 'studio'], [/\bnoir|black/, 'noir']];
const PORTRAIT = [[/linkedin|bureau|office|\bpro\b|professionnel/, 'bureau'], [/noir et blanc|black and white/, 'noir'], [/bleu|blue/, 'bleu'], [/creme|cream/, 'creme'], [/jardin|garden/, 'jardin'], [/corail|coral/, 'corail'], [/soir|evening/, 'soir'], [/studio|gris|grey/, 'studio']];
const DOC = /\bcv\b|carte|affiche|rapport|lettre|invitation|publication|\bpost\b|resume|poster|report|letter|card|logo|expose/;
/** Vrai si la demande porte sur la photo elle-même : aucune IA en ligne n'est alors utile. */
export const pourPhoto = d => { d = plain(d); return !DOC.test(d) && /fond|detour|arriere|background|cut ?out|decor|linkedin|portrait|vente|vendre|vinted|leboncoin|marbre|studio/.test(d) };
export async function photo(toile, demande, fond) {
  const [{ measure, personne, render }, { portrait }] = await Promise.all([import('../packs/photo-decors.js'), import('../packs/photo-portraits.js')]), r = await C.cutout(toile), m = measure(r.cut, toile); if (!m) throw Error(t('Aucun sujet trouvé sur cette photo. Essayez avec une autre.', 'No subject found in this photo. Try another one.'));
  const d = plain(demande), qui = personne(m.cut), id = fond && fond !== 'transparent' ? fond : qui && !/fond blanc|white background/.test(d) && PORTRAIT.find(x => x[0].test(d)) ? 'portrait-' + PORTRAIT.find(x => x[0].test(d))[1] : FONDS.find(x => x[0].test(d))?.[1] || 'transparent';
  const uni = c => { const o = C.canvas(r.cut.width, r.cut.height), x = o.getContext('2d'); if (c) { x.fillStyle = c; x.fillRect(0, 0, o.width, o.height) } x.drawImage(r.cut, 0, 0); return o };
  const dessin = (W, H) => id === 'transparent' ? uni() : id === 'blanc' ? uni('#ffffff') : id === 'noir' ? uni('#131113') : id.startsWith('portrait-') ? portrait(m, id.slice(9), W, H) : render(m, id, W, H), png = id === 'transparent', nom = t('Photo', 'Photo');
  return { nom, damier: png, vues: [C.fit(await dessin(1000, 1250), 1100)], fichiers: [[png ? 'PNG' : 'JPG', async () => [await C.toBlob(await dessin(1600, 2000), png ? 'image/png' : 'image/jpeg', .94), `${nom} ${png ? t('sans fond', 'cutout') : id.replace('portrait-', '')}.${png ? 'png' : 'jpg'}`]]] };
}
