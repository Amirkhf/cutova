/** Pack Vidéo : sous-titres automatiques, trois formats, trois débuts, couvertures. Tout se calcule sur l'appareil, à partir du montage. */
import * as C from '../core.js';
import { mb, stamp } from '../video.js';
import { at, cle, FORMATS, oublier, paint, taille, total } from '../video/dessin.js';
import { images, melange, mp4 } from '../video/sortie.js';
import { transcribe, weight } from '../../core/speech/speech-client.ts';
import { levels, RATE, retime, toCues } from '../../core/speech/words.ts';
import { access, mark, packCard } from './pack.js';
import { cadrer, couper, couverture, debut, DEBUTS, empreinte, meilleur, paroles, trois, TROIS, voiles } from './video-montage.js';
import '../online.css'; // couleurs des fenêtres de connexion et de paiement, que l'éditeur vidéo ne charge pas
import './video.css';
const { h, t, clamp, fail, btn, ibtn, I, kv } = C, TEL = matchMedia('(pointer:coarse)').matches, CALME = matchMedia('(prefers-reduced-motion:reduce)').matches;
/** Limites tenables en mémoire : durée du montage en secondes, poids estimé du ZIP en octets. */
const DUREE = TEL ? 180 : 600, ZIP = TEL ? 3e8 : 9e8, IPS = 12, BOUCLE = 4.4;
const OU = { '9:16': 'TikTok, Reels, Shorts', '1:1': 'Instagram, Facebook', '16:9': 'YouTube' }, NOMS = { titre: t('Titre plein écran', 'Full-screen title'), moment: t('Meilleur moment d’abord', 'Best moment first'), zoom: 'Zoom' };
const STYLES = [['st_mot', t('Mot par mot', 'Word by word')], ['st_bande', t('Bande', 'Box')], ['st_sauge', t('Étiquette', 'Pill')]];
const LANGUES = [['', t('Reconnue toute seule', 'Detected automatically')], ['fr', 'Français'], ['en', 'English'], ['es', 'Español'], ['it', 'Italiano'], ['de', 'Deutsch'], ['pt', 'Português'], ['nl', 'Nederlands'], ['pl', 'Polski'], ['ro', 'Română'], ['tr', 'Türkçe'], ['ar', 'العربية']];
export const cleDe = id => 'vid-k-' + id;

/** Ouvre le pack par-dessus l'éditeur. `D0` : copie du montage, `media(clé)` : fichiers déjà ouverts. Rend la fermeture. */
export async function ouvrir(hote, coque, D0, media0) {
  const media = voiles(media0), duree = total(D0), garde = JSON.parse(await kv.get(cleDe(D0.id)) || '{}'), sig = empreinte(D0), mienne = D0.name !== t('Ma vidéo', 'My video');
  const poidsVoix = Math.round(weight() / 1048576), S = { titre: garde.titre ?? (mienne ? D0.name : ''), st: garde.st || 'st_mot', cues: garde.sig === sig && garde.cues || (D0.cues.length ? D0.cues.map(c => ({ ...c, mots: retime({ a: c.a, e: c.e, s: '', mots: [] }, c.s).mots })) : null), fmt: '9:16', deb: '', cov: -1, langue: '' };
  let ouvert = false, mort = false, pts = [], lv = new Float32Array(1), pcm = null, de = null, covs = [], carte, vues = new Map(), boucle = 0, tour = 0, ac;
  const nom = () => (S.titre || D0.name).replace(/\s+/g, ' ').slice(0, 60), sauver = C.debounce(() => kv.put(cleDe(D0.id), JSON.stringify({ sig, cues: S.cues, titre: S.titre, st: S.st })), 400);

  /* ---- écran ---- */
  const toile = C.canvas(9, 16), dit = h('span.kv-tag'), scene = h('div.kv-st', h('div.kv-im', toile, dit)), bande = h('div.kv-th'), cote = h('div.kv-sd'), fermer = () => { if (mort) return; mort = true; tour++; cancelAnimationFrame(boucle); ac?.close(); coque.inert = false; el.remove(); coque.querySelector('#exp')?.focus() };
  const el = h('section.kv', { role: 'dialog', 'aria-modal': 'true', 'aria-label': t('Pack Vidéo', 'Video pack') }, h('header', h('button.pill.alt', { type: 'button', onclick: fermer, html: C.icon(I.left) }, h('span', t('Retour à mon montage', 'Back to my edit')))), h('main', h('div.kv-g', scene, bande), cote));
  el.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape' && !el.querySelector('.busy')) fermer() }); el.addEventListener('paste', e => e.stopPropagation());
  coque.inert = true; hote.append(el); el.querySelector('button').focus();
  if (duree > DUREE) { cote.append(h('h2', t('Vidéo trop longue pour le pack', 'Video too long for the pack')), h('p.hint', t(`Le pack va jusqu’à ${DUREE / 60} minutes sur cet appareil. La vôtre dure ${Math.ceil(duree / 60)} minutes. Le téléchargement gratuit, lui, marche toujours.`, `The pack handles up to ${DUREE / 60} minutes on this device. Yours lasts ${Math.ceil(duree / 60)} minutes. The free download still works.`))); scene.remove(); bande.remove(); return fermer }

  /* ---- image d'un instant, pour les vignettes et les couvertures ---- */
  async function vue(D, T, H) {
    const m = await mb(), n = at(D, T), [a, b] = FORMATS[D.fmt], c = C.canvas(H * a / b, H), x = c.getContext('2d', { alpha: false }), im = new Map(); x.imageSmoothingQuality = 'high';
    try { for (const [o, q] of [[n.c, n.c.a + n.l * (n.c.sp || 1)], ...D.layers.filter(o => o.k === 'video' && T >= o.a && T < o.e).map(o => [o, (o.from || 0) + T - o.a])]) if (o.k === 'video') { const v = media(o.m), s = await new m.VideoSampleSink(v.v).getSample(clamp(q, 0, v.d - .05)); if (s) im.set(o, s) } paint(x, c.width, c.height, T, { ...D, clips: D.clips.map(k => k === n.c ? k : { ...k, tr: '' }) }, o => im.get(o) || media(cle(o))?.im || media(cle(o))?.aff) } finally { im.forEach(s => s.close()) }
    return c;
  }
  const base = fmt => ({ ...cadrer(D0, fmt, media), cues: S.cues || [], cap: { st: S.st, size: 7, pos: fmt === '9:16' ? 'tiers' : 'bas' } });
  const film = (fmt = S.fmt, deb = S.deb) => debut(base(fmt), deb, S.titre.trim(), de), image = (i, fmt = S.fmt) => couverture(cadrer(D0, fmt, media), i, S.titre.trim());
  const possible = k => k === 'moment' ? de != null : k === 'titre' ? !!S.titre.trim() : true;
  /** Instant qui représente un film : une phrase affichée si possible, le titre pour un début. */
  const instant = (D, deb) => deb ? Math.min(1.3, total(D) / 2) : (c => c ? (c.a + c.e) / 2 : covs[0] ?? 0)(S.cues?.[0]);
  const sceau = c => ouvert ? c : mark(c);

  /* ---- grande image : une boucle de quelques secondes, ou la couverture ---- */
  async function montrer() {
    const moi = ++tour, stop = () => { if (mort || moi !== tour) throw new DOMException('', 'AbortError') }; cancelAnimationFrame(boucle); marquer();
    const pose = c => { if (toile.width !== c.width || toile.height !== c.height) { toile.width = c.width; toile.height = c.height } toile.getContext('2d').drawImage(c, 0, 0) }, H = TEL ? 560 : 760, [a, b] = FORMATS[S.fmt], G = Math.min(H, H * b / a);
    dit.textContent = S.cov >= 0 ? `${t('Couverture', 'Cover')} ${S.cov + 1}` : [S.fmt, NOMS[S.deb]].filter(Boolean).join(', '); toile.setAttribute('role', 'img'); toile.setAttribute('aria-label', dit.textContent); scene.style.setProperty('--r', a / b);
    try {
      if (S.cov >= 0) { const c = await vue(image(S.cov), covs[S.cov], G); stop(); return pose(sceau(c)) }
      const D = film(), k = instant(D, S.deb), c = await vue(D, k, G); stop(); pose(sceau(c)); if (CALME) return;
      const d0 = S.deb ? 0 : clamp((S.cues?.[0]?.a ?? 0) - .3, 0, Math.max(0, total(D) - BOUCLE)), E = couper(D, d0, d0 + BOUCLE), W = Math.round(G * a / b), o = C.canvas(W, G), x = o.getContext('2d', { alpha: false }), l = [];
      await images(E, x, W, G, IPS, media, stop, async () => { const f = C.canvas(W, G); f.getContext('2d').drawImage(o, 0, 0); l.push(sceau(f)); await C.sleep(0) }); stop();
      const t0 = performance.now(); let vu = -1; const tourne = q => { if (mort || moi !== tour) return; const i = Math.max(0, Math.floor((q - t0) / 1000 * IPS)) % l.length; if (i !== vu) pose(l[vu = i]); boucle = requestAnimationFrame(tourne) }; boucle = requestAnimationFrame(tourne);
    } catch (e) { if (e.name !== 'AbortError') fail(e) }
  }
  /* ---- vignettes ---- */
  const cases = [...TROIS.map(f => ['f', f, f, () => vue(base(f), instant(base(f), ''), 190)]), ...DEBUTS.map(k => ['d', k, NOMS[k], () => { const D = film(S.fmt, k); return vue(D, instant(D, k), 190) }]), ...[0, 1, 2].map(i => ['c', i, `${t('Couverture', 'Cover')} ${i + 1}`, () => vue(image(i), covs[i], 190)])];
  for (const [g, l] of [['f', t('3 formats', '3 formats')], ['d', t('Débuts', 'Openings')], ['c', t('Couvertures', 'Covers')]]) bande.append(h('div', { role: 'group', 'aria-label': l }, h('b', l), h('div', cases.filter(c => c[0] === g).map(c => { const b = h('button', { type: 'button', 'aria-label': c[2], title: c[2], onclick: () => { if (g === 'f') S.fmt = c[1]; else if (g === 'd') { S.deb = S.deb === c[1] && S.cov < 0 ? '' : c[1]; S.cov = -1 } else S.cov = S.cov === c[1] ? -1 : c[1]; montrer(); if (g === 'f') peindre(); if (ouvert) boutons() } }, C.canvas(9, 16)); vues.set(c, b); return b }))));
  const marquer = () => { for (const [[g, k], b] of vues) { b.setAttribute('aria-pressed', g === 'f' ? S.fmt === k : g === 'd' ? S.cov < 0 && S.deb === k : S.cov === k); b.hidden = g === 'd' && !possible(k) || g === 'c' && covs[k] == null } };
  let passe = 0; async function peindre() { const moi = ++passe; marquer(); for (const [c, b] of vues) { if (b.hidden) continue; try { const v = sceau(await c[3]()); if (mort || moi !== passe) return; b.replaceChildren(v) } catch (e) { console.warn(e) } } }
  const refaire = C.debounce(() => { if (!mort) { montrer(); peindre(); maj() } }, 450);

  /* ---- analyse : images nettes, son, meilleur moment ---- */
  async function analyser(b) {
    const n = clamp(Math.round(duree * 1.5), 6, 24), x = C.canvas(72, 72).getContext('2d', { willReadFrequently: true }), nu = { ...cadrer(D0, D0.fmt, media), layers: [], cues: [], clips: D0.clips.map(c => ({ ...c, tr: '' })) }; let avant;
    for (let i = 0; i < n; i++) {
      b.check(); b.set(i / n * .8); const T = duree * (i + .5) / n, c = await vue(nu, T, 160); x.drawImage(c, 0, 0, 72, 72); const d = x.getImageData(0, 0, 72, 72).data, g = new Float32Array(5184); let som = 0, car = 0, net = 0, vif = 0, bouge = 0;
      for (let k = 0; k < 5184; k++) { const [r, v, w] = [d[k * 4], d[k * 4 + 1], d[k * 4 + 2]]; g[k] = (r * .3 + v * .6 + w * .1) / 255; som += g[k]; car += g[k] ** 2; vif += (Math.max(r, v, w) - Math.min(r, v, w)) / 255; if (k > 72) net += Math.abs(2 * g[k] - g[k - 1] - g[k - 72]); if (avant) bouge += Math.abs(g[k] - avant[k]) }
      const moy = som / 5184, ecart = Math.sqrt(Math.max(0, car / 5184 - moy ** 2)); pts.push({ T, note: Math.min(1, net / 5184 * 6) + Math.min(1, ecart * 3) + .5 * vif / 5184 - 2 * Math.max(0, Math.abs(moy - .5) - .3), bouge: Math.min(1, bouge / 5184 * 5) }); avant = g;
    }
    covs = trois(D0, pts); b.set(.85, t('Écoute du son', 'Listening to the sound')); const P = paroles(D0, media), mix = await melange(P, media, () => b.check()); if (mix) { const oc = new OfflineAudioContext(1, Math.ceil(mix.duration * RATE), RATE), s = oc.createBufferSource(); s.buffer = mix; s.connect(oc.destination); s.start(); pcm = (await oc.startRendering()).getChannelData(0); lv = levels(pcm); if (!lv.some(v => v > .004)) pcm = null }
    de = meilleur(D0, lv, pts, S.cues || []);
  }

  /* ---- sous-titres ---- */
  async function ecouter() {
    const b = C.busy(el, t('Préparation…', 'Getting ready…')); try {
      const { words } = await transcribe(pcm.slice(), { lang: S.langue, signal: b.signal, progress: (p, s) => b.set(p, s === 'load' ? t(`Téléchargement de la reconnaissance vocale, ${Math.round(p * 100)} %`, `Downloading speech recognition, ${Math.round(p * 100)}%`) : t('Écoute de votre vidéo', 'Listening to your video') + (s ? t(`, encore ${s} s environ`, `, about ${s} s left`) : '')) }).catch(e => { b.check(); throw e.name === 'AbortError' ? e : (console.warn(e), Error(t('La reconnaissance vocale n’a pas pu démarrer. Vérifiez la connexion, puis réessayez.', 'Speech recognition could not start. Check the connection, then try again.'))) });
      b.check(); const l = toCues(words, duree); S.cues = l; muet = !l.length; de = meilleur(D0, lv, pts, l); sauver(); S.cov = -1; montrer(); peindre(); maj();
    } finally { b.done() }
  }
  let muet = !!S.cues && !S.cues.length;
  const choixLangue = () => C.select(t('Langue parlée', 'Spoken language'), LANGUES, S.langue, v => S.langue = v);
  /** Bloc des sous-titres tant qu'ils ne sont pas écrits, avec la raison quand ils ne peuvent pas l'être. */
  const blocVoix = () => S.cues?.length ? null : !pcm ? h('p.pk-ad', t('Cette vidéo n’a pas de son parlé : les sous-titres ne sont pas comptés.', 'This video has no spoken sound: captions are not counted.'))
    : h('div.kv-v', muet && h('p.pk-ad', t('Aucune parole entendue : les sous-titres ne sont pas comptés. Si quelqu’un parle, choisissez la langue et réessayez.', 'No speech heard: captions are not counted. If someone is speaking, choose the language and try again.')), muet && choixLangue(), C.work(muet ? t('Réécouter la vidéo', 'Listen again') : t('Écrire aussi mes sous-titres', 'Write my captions too'), ecouter, '.alt'), !muet && h('p.hint', t(`La voix est écoutée sur votre appareil, rien n’est envoyé. La première fois, ${poidsVoix} Mo à télécharger.`, `The voice is processed on your device, nothing is sent. The first time, ${poidsVoix} MB to download.`)));

  /* ---- colonne de droite ---- */
  const champ = C.text(t('Votre titre', 'Your title'), S.titre, v => { S.titre = v; sauver(); refaire() }, { ph: t('Ce que l’on va voir', 'What people will see') }); champ.input.maxLength = 80;
  const compte = () => ({ have: 3 + DEBUTS.filter(possible).length + covs.length + (S.cues?.length ? 1 : 0), total: 10 });
  const phrases = () => S.cues.length > 1 ? t(`${S.cues.length} sous-titres écrits, à relire.`, `${S.cues.length} captions written, to be checked.`) : t('1 sous-titre écrit, à relire.', '1 caption written, to be checked.');
  const texteCarte = () => ({ ...compte(), title: S.cues?.length ? t('Votre vidéo est prête à publier partout', 'Your video is ready to post anywhere') : t('Et si vous la publiiez partout ?', 'Why not post it everywhere?'), text: t('Votre montage est déjà en 3 formats, avec d’autres débuts et des couvertures. Touchez-les pour les voir.', 'Your edit is already in 3 formats, with other openings and covers. Tap them to see.'), body: [S.cues?.length ? h('p.pk-ad', phrases()) : blocVoix(), !S.titre.trim() && h('p.hint', t('Avec un titre, vous verrez aussi le début « Titre plein écran ».', 'With a title, you will also see the “Full-screen title” opening.'))] });
  function maj() { if (mort) return; if (ouvert) return tiroir(); if (!carte) { carte = packCard({ pack: 'video', reason: t('Débloquez vos sous-titres, vos 3 formats, vos débuts et vos couvertures.', 'Unlock your captions, your 3 formats, your openings and your covers.'), onOpen: () => { ouvert = true; montrer(); peindre(); tiroir(true) }, ...texteCarte() }); cote.replaceChildren(champ, carte) } else carte.set(texteCarte()) }

  /* ---- pack ouvert ---- */
  const seul = h('div.kv-v'), nomFichier = (fmt, deb) => [nom(), fmt.replace(':', 'x'), deb && NOMS[deb].toLowerCase()].filter(Boolean).join(' ') + '.mp4', srt = () => new Blob([S.cues.map((c, i) => `${i + 1}\n${stamp(c.a)} --> ${stamp(c.e)}\n${c.s}\n`).join('\n')], { type: 'application/x-subrip' });
  const jpg = async (i, fmt = S.fmt) => C.toBlob(await vue(image(i, fmt), covs[i], taille(fmt, 1080)[1]), 'image/jpeg', .92);
  const reste = (t0, p) => { const s = (performance.now() - t0) / 1000 * (1 - p) / p; return p < .04 ? '' : s < 90 ? t(`, encore ${Math.ceil(s)} s environ`, `, about ${Math.ceil(s)} s left`) : t(`, encore ${Math.ceil(s / 60)} min environ`, `, about ${Math.ceil(s / 60)} min left`) };
  /** Une vidéo en MP4. `i` sur `n` : son rang quand il y en a plusieurs, commencées à `t0`. */
  async function fabriquer(fmt, deb, b, i = 0, n = 1, t0 = performance.now()) {
    const r = await mp4(film(fmt, deb), taille(fmt, 1080), media, { check: () => b.check(), set: p => { const q = (i + p) / n; b.set(q, (n > 1 ? t(`Vidéo ${i + 1} sur ${n}`, `Video ${i + 1} of ${n}`) : t('Création de la vidéo', 'Creating the video')) + reste(t0, q)) } });
    if (r.muet) C.toast(t('Ce navigateur ne sait pas ajouter le son à une vidéo. Essayez Chrome ou Edge.', 'This browser cannot add sound to a video. Try Chrome or Edge.'), true); return r.blob;
  }
  /** Un pack offert dure 24 heures : l'accès est revérifié avant chaque fichier. */
  const faire = f => async () => { if (await access('video') !== 'open') { ouvert = false; carte = null; montrer(); peindre(); return maj() } cancelAnimationFrame(boucle); const b = C.busy(el, t('Préparation…', 'Getting ready…')); try { await f(b) } finally { b.done(); if (!mort) montrer() } };
  const liste = () => [...TROIS.map(f => [f, S.deb]), ...['', ...DEBUTS.filter(possible)].filter(k => k !== S.deb).map(k => [S.fmt, k]).filter(([, k]) => k)], poids = () => liste().reduce((s, [f]) => { const [a, b] = taille(f, 1080); return s + a * b * 30 * .13 / 8 * (duree + 3) }, 0);
  const tout = faire(async b => { const l = liste(), z = [], t0 = performance.now(); for (const [i, [f, d]] of l.entries()) z.push([nomFichier(f, d), await fabriquer(f, d, b, i, l.length, t0)]); for (const i of covs.keys()) z.push([`${nom()} ${t('couverture', 'cover')} ${i + 1}.jpg`, await jpg(i)]); if (S.cues?.length) z.push([nom() + '.srt', srt()]); b.check(); await C.save(await C.zip(z), `${nom()} pack.zip`) });
  function boutons() { seul.replaceChildren(S.cov >= 0 ? C.work(t('Télécharger cette couverture', 'Download this cover'), faire(async () => C.save(await jpg(S.cov), `${nom()} ${t('couverture', 'cover')} ${S.cov + 1} ${S.fmt.replace(':', 'x')}.jpg`)), '.alt') : C.work(t(`Télécharger cette vidéo ${S.fmt}`, `Download this ${S.fmt} video`), faire(async b => C.save(await fabriquer(S.fmt, S.deb, b), nomFichier(S.fmt, S.deb))), '.alt'), h('p.hint', S.cov >= 0 ? 'JPG, 1080p' : `${OU[S.fmt]}. MP4, 1080p.`)) }
  /** Fait entendre une phrase, pour la corriger. */
  const dire = c => { ac ||= new AudioContext(); const n = Math.max(1, Math.round((c.e - c.a) * RATE)), b = ac.createBuffer(1, n, RATE), s = ac.createBufferSource(); b.copyToChannel(pcm.subarray(Math.round(c.a * RATE), Math.round(c.a * RATE) + n), 0); s.buffer = b; s.connect(ac.destination); s.start() };
  const phrase = c => { const i = h('textarea', { rows: 2, 'aria-label': `${t('Sous-titre à', 'Caption at')} ${c.a.toFixed(1)} s` }); i.value = c.s; i.oninput = () => { Object.assign(c, retime(c, i.value.replace(/\s+/g, ' ').trim())); sauver(); refaireImage() }; return h('div.kv-c', pcm && ibtn(I.play, t('Écouter', 'Listen'), () => dire(c)), i, ibtn(I.trash, t('Supprimer', 'Delete'), e => { S.cues = S.cues.filter(q => q !== c); e.currentTarget.closest('.kv-c').remove(); sauver(); refaireImage() })) };
  const refaireImage = C.debounce(() => { if (!mort) { montrer(); peindre() } }, 600);
  function tiroir(neuf) {
    const foyer = cote.contains(document.activeElement) && document.activeElement === champ.input, lourd = poids() > ZIP;
    cote.replaceChildren(h('h2', { tabIndex: -1 }, t('Votre pack est ouvert', 'Your pack is open')), champ,
      h('div.grp', lourd ? h('p.hint', t('Vidéo longue : téléchargez les fichiers un par un, le tout ne tiendrait pas dans la mémoire.', 'Long video: download the files one by one, all of them would not fit in memory.')) : C.work(t('Tout télécharger en ZIP', 'Download all as ZIP'), tout, '.main'), !lourd && h('p.hint', t(`${liste().length} vidéos, ${covs.length} couvertures${S.cues?.length ? ' et le fichier de sous-titres' : ''}. Chaque vidéo est fabriquée ici, le temps restant s’affiche.`, `${liste().length} videos, ${covs.length} covers${S.cues?.length ? ' and the caption file' : ''}. Each video is made here, the time left is shown.`)), seul),
      h('section.grp', h('h3', t('Sous-titres', 'Captions')), ...S.cues?.length ? [C.seg('Style', STYLES, S.st, v => { S.st = v; S.cov = -1; sauver(); montrer(); peindre() }), h('p.hint', t('Relisez : un mot mal entendu se corrige ici.', 'Check them: fix any misheard word here.')), h('div.kv-l', S.cues.map(phrase)), C.work(t('Télécharger les sous-titres (SRT)', 'Download the captions (SRT)'), faire(() => C.save(srt(), nom() + '.srt')), '.alt'), pcm && h('details', h('summary', t('Refaire à partir de la voix', 'Redo from the voice')), choixLangue(), C.work(t('Réécouter la vidéo', 'Listen again'), ecouter, '.alt'))] : [blocVoix()]));
    boutons(); if (foyer) champ.input.focus(); if (neuf) { cote.querySelector('h2').focus({ preventScroll: true }); cote.scrollTop = 0 }
  }

  (async () => {
    const b = C.busy(el, t('Votre montage, dans tous ses formats', 'Your edit, in every format')); b.signal.addEventListener('abort', fermer);
    try { await Promise.all([C.loadFaces(), C.needFonts(['DMSerif', ...D0.layers.map(o => o.font), D0.cap?.font].filter(Boolean))]); oublier(); await analyser(b); ouvert = await access('video') === 'open'; if (mort) return; maj(); if (!S.titre) S.deb = ''; montrer(); peindre() } catch (e) { fail(e); if (!mort && e.name !== 'AbortError') fermer() } finally { b.done() }
  })();
  return fermer;
}
