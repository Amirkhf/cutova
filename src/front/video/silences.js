/** Outil « Couper les silences » : les blancs sont trouvés sur l'appareil, sans IA. Gratuit quand le résultat fait une minute au plus, Pass au-delà. */
import * as C from '../core.js';
import { bar, begin, mb, mmss, other, plain, player, thumbOf } from '../video.js';
import { render } from '../video-more.js';
import { access, avecPrix, copie, cout, unlock } from '../packs/pack.js';
import { blancs, restes } from './blancs.js';
import './silences.css';
const { h, t, range, check, group, work, save, base, busy, even } = { ...C, even: v => Math.max(2, Math.round(v / 2) * 2) };
const PAS = .02, LIBRE = 60;

async function volume(s, b) {
  const m = await mb(), n = Math.ceil(s.d / PAS), sum = new Float32Array(n), nb = new Uint32Array(n);
  for await (const { buffer: q, timestamp: T } of new m.AudioBufferSink(s.a).buffers()) {
    b.check(); const d = q.getChannelData(0);
    for (let i = 0; i < d.length; i += 4) { const k = Math.floor((T + i / q.sampleRate) / PAS); if (k >= 0 && k < n) { sum[k] += d[i] * d[i]; nb[k]++ } }
    b.set(T / s.d);
  }
  return sum.map((v, i) => Math.sqrt(v / (nb[i] || 1)));
}

export const silences = (root, ctx) => begin(root, ctx, async (s, { stage, side }, go) => {
  if (!s.a) throw Error(t('Cette vidéo n’a pas de son : il n’y a pas de blanc à trouver.', 'This video has no sound, so there are no silences to find.'));
  const o = { min: .6, souffle: .12, zoom: false }; let vol = null, tous = [], garde = new Set(), parts = [[0, s.d]], s2 = 'pay';
  const plan = T => Math.max(0, parts.findIndex(([, b]) => T < b));
  // un plan sur deux, un peu plus près : la coupe se voit moins
  const draw = (x, v, T, W, H) => { const k = o.zoom && plan(T) % 2 ? 1.08 : 1; x.save(); x.translate(W / 2, H / 2); x.scale(k, k); x.translate(-W / 2, -H / 2); plain(x, v, T, W, H); x.restore() };
  const p = player(stage, s, draw), b = bar(s, p, { plain: true }), marks = h('div.si-m'), gain = h('p.si-g', { 'aria-live': 'polite' }), dit = h('p.hint'), sur = h('p.hint');
  stage.append(b.el); b.el.querySelector('.fbar').append(marks);
  const long = () => parts.reduce((a, [x, y]) => a + y - x, 0), libre = () => long() <= LIBRE;
  const mot = t('Télécharger la vidéo coupée', 'Download the cut video');
  const dl = work(mot, async () => {
    p.v.pause(); if (!parts.length) throw Error(t('Il ne reste rien : gardez au moins un passage.', 'Nothing is left: keep at least one section.'));
    if (!libre() && !await unlock('video', t('Votre vidéo coupée, en entier.', 'Your cut video, in full.'), () => copie(p.c))) return;
    await acces(); await save(await render(s, { parts, w: even(s.w), h: even(s.h), draw }, stage), `${base(s.f.name)} ${t('sans blancs', 'no silences')}.mp4`, { tool: ctx.k, thumb: thumbOf(p) });
  }, '.main');
  const dire = () => { const ouvert = libre() || s2 === 'open'; dl.textContent = ouvert ? mot : avecPrix(mot, s2); sur.textContent = ouvert ? '' : `${t('Gratuit jusqu’à une minute.', 'Free up to one minute.')} ${cout(s2)}`; sur.hidden = ouvert };
  const acces = async () => { s2 = await access('video').catch(() => 'pay'); dire() };
  const sec = v => `${v.toLocaleString(C.lang() ? 'en' : 'fr')} s`;
  const nom = ([a, e]) => `${t('Blanc à', 'Silence at')} ${mmss(a, 0)}, ${(e - a).toLocaleString(C.lang() ? 'en' : 'fr', { maximumFractionDigits: 1 })} s`;
  function calcule(neuf) {
    if (!vol) return; if (neuf) { tous = blancs(vol, PAS, o); garde = new Set() }
    const l = tous.filter((_, i) => !garde.has(i)); parts = restes(l, s.d); p.cuts = l;
    const moins = s.d - long(); gain.replaceChildren(...l.length ? [h('b', `${mmss(s.d, 0)} → ${mmss(long(), 0)}`), h('span', `${l.length} ${l.length > 1 ? t('blancs coupés', 'silences cut') : t('blanc coupé', 'silence cut')}, ${mmss(moins, moins < 10 ? 1 : 0)} ${t('de moins', 'shorter')}`)] : [h('b', t('Aucun blanc', 'No silence')), h('span', tous.length ? t('Vous les gardez tous.', 'You are keeping them all.') : t('Le son ne s’arrête jamais assez longtemps.', 'The sound never stops long enough.'))]);
    marks.replaceChildren(...tous.map((z, i) => { const e = h('button', { type: 'button', 'aria-pressed': String(!garde.has(i)), title: nom(z), 'aria-label': nom(z), style: { left: z[0] / s.d * 100 + '%', width: (z[1] - z[0]) / s.d * 100 + '%' }, onpointerdown: x => x.stopPropagation(), onclick: () => { garde.has(i) ? garde.delete(i) : garde.add(i); calcule(); marks.children[i].focus() } }); return e }));
    dit.hidden = !tous.length; dl.disabled = !l.length; dire(); p.paint();
  }
  dit.textContent = t('En rouge, les blancs. Touchez-en un pour le garder.', 'Silences are in red. Tap one to keep it.'); dl.disabled = true;
  side.append(group(t('Résultat', 'Result'), gain, dit), group(t('Réglages', 'Settings'), range(t('Couper les blancs de plus de', 'Cut silences longer than'), { min: .3, max: 2, step: .1, value: o.min, fmt: sec }, v => { o.min = v; calcule(true) }), range(t('Souffle gardé', 'Breath kept'), { min: 0, max: .4, step: .02, value: o.souffle, fmt: sec }, v => { o.souffle = v; calcule(true) }), check(t('Zoom léger à chaque coupe', 'Slight zoom at every cut'), false, v => { o.zoom = v; p.paint() })), group(null, other(go), sur), dl);
  const w = busy(stage, t('Recherche des blancs', 'Finding the silences')); w.signal.onabort = go;
  volume(s, w).then(v => { vol = v; w.done(); calcule(true) }, e => { w.done(); C.fail(e) }); acces();
  return p.stop;
}, undefined, null); // pas d'exemple : la vidéo du site n'a pas de voix
