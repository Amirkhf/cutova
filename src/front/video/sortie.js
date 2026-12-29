/** Fabrication du fichier : mélange du son, puis chaque image dessinée par `paint` et encodée dans le navigateur. */
import * as C from '../core.js';
import { acodec, mb, vcodec } from '../video.js';
import { sound } from '../video-more.js';
import { cle, dims, len, paint, startOf, total } from './dessin.js';
const { clamp, t } = C, RATE = 48000;

/** Branche les sons ajoutés sur `ctx`, à partir de l'instant `de`. `tampon(m)` rend le son décodé. Sert à l'écoute et au fichier. */
export function brancher(ctx, D, tampon, de = 0, vers = ctx.destination) {
  const fin = total(D), now = ctx.currentTime, n = [];
  for (const s of D.sounds) {
    const b = tampon(s.m), a = Math.max(s.a, de), f = s.from || 0, e = Math.min(s.e, fin, s.loop ? 1e9 : s.a + (b?.duration || 0) - f); if (!b || e - a < .02 || !s.vol) continue;
    const src = ctx.createBufferSource(), g = ctx.createGain(), v = s.vol / 100, doux = Math.min(s.kind === 'mus' ? 1.2 : 0, (e - s.a) / 3), q = now + a - de; src.buffer = b; src.loop = !!s.loop;
    const debut = Math.max(e - doux, a); g.gain.setValueAtTime(doux ? v * clamp((e - a) / doux, 0, 1) : v, q); if (doux) { if (debut > a) g.gain.setValueAtTime(v, now + debut - de); g.gain.linearRampToValueAtTime(0, now + e - de) }
    src.connect(g).connect(vers); src.start(q, s.loop ? (f + a - s.a) % b.duration : f + a - s.a); src.stop(now + e - de); n.push(src);
  }
  return n;
}
/** Vidéos qui ont un son à entendre : plans, puis vidéos posées par-dessus. */
const parlants = (D, media) => [...D.clips.filter(c => c.k === 'video' && c.vol).map(c => [c, startOf(D, c), c.a, c.b, c.sp || 1]), ...D.layers.filter(o => o.k === 'video' && o.vol).map(o => [o, o.a, o.from || 0, (o.from || 0) + o.e - o.a, 1])].map(([o, y, a, b, sp]) => ({ v: media(o.m), vol: o.vol / 100, y, a, b, sp })).filter(p => p.v?.a);
export async function melange(D, media, check) {
  const l = parlants(D, media); if (!l.length && !D.sounds.some(s => s.vol)) return null; const oc = new OfflineAudioContext(2, Math.max(1, Math.ceil(total(D) * RATE)), RATE);
  for (const p of l) { check(); const q = await sound(p.v.a, [[p.a, p.b]], { speed: p.sp, vol: p.vol, check }); if (!q) continue; const n = oc.createBufferSource(); n.buffer = q; n.connect(oc.destination); n.start(p.y) }
  brancher(oc, D, m => media(m)?.buf); return oc.startRendering();
}
/** Dessine toutes les images du projet, dans l'ordre. `pas(f, F)` est appelé après chacune. */
export async function images(D, x, W, H, fps, media, check, pas) {
  const m = await mb(), F = Math.max(1, Math.round(total(D) * fps)), suite = (v, ts) => new m.VideoSampleSink(v.v).samplesAtTimestamps(ts)[Symbol.asyncIterator]();
  /* une piste décodée : garde la dernière image quand la suivante manque */
  const lecteur = (v, ts) => { const it = suite(v, ts); let tenu = null; return { async next() { const { value } = await it.next(); if (value) { if (tenu && tenu !== value) tenu.close(); tenu = value } return tenu }, get tenu() { return tenu }, async close() { tenu?.close(); tenu = null; await it.return?.() } } };
  const poses = new Map(); let f = 0, y = 0, fige = null, avant = null, plan = null;
  const dessus = D.layers.filter(o => o.k === 'video');
  try {
    for (const c of D.clips) {
      const d = len(c), fin = c === D.clips.at(-1) ? F : Math.round((y + d) * fps), v = media(c.m), ts = []; if (c.k === 'video') for (let q = f; q < fin; q++) ts.push(clamp(c.a + (q / fps - y) * (c.sp || 1), 0, v.d - .001)); plan = c.k === 'video' ? lecteur(v, ts) : null; let cur = v?.im || null;
      for (; f < fin; f++) {
        check(); const T = f / fps; if (plan) cur = await plan.next();
        for (const o of dessus) if (T >= o.a && T < o.e) { let r = poses.get(o); if (!r) { const w = media(o.m), l = []; for (let q = f; q / fps < o.e && q < F; q++) l.push(clamp((o.from || 0) + q / fps - o.a, 0, w.d - .001)); poses.set(o, r = lecteur(w, l)) } await r.next() } else if (poses.has(o) && T >= o.e) { await poses.get(o).close(); poses.delete(o) }
        paint(x, W, H, Math.min(T, y + d - 1e-6), D, o => o === c ? cur : o === avant ? fige : o.k === 'video' ? poses.get(o)?.tenu : media(cle(o))?.im); await pas(f, F);
      }
      const nx = D.clips[D.clips.indexOf(c) + 1]; fige = null; avant = c; if (nx?.tr && cur) { if (cur.draw) { const [w, h] = dims(cur); fige = C.canvas(w, h); cur.draw(fige.getContext('2d'), 0, 0, w, h) } else fige = cur }
      if (plan) { await plan.close(); plan = null } y += d;
    }
  } finally { await plan?.close(); for (const r of poses.values()) await r.close() }
}
/** Le projet en MP4. `media(clé)` : fichiers déjà ouverts. */
export async function mp4(D, [W, H], media, b) {
  const m = await mb(), fps = 30, br = clamp(W * H * fps * .13, 2e6, 4e7), codec = await vcodec(W, H, br), target = new m.BufferTarget(), out = new m.Output({ format: new m.Mp4OutputFormat({ fastStart: 'in-memory' }), target }), c = new OffscreenCanvas(W, H), x = c.getContext('2d', { alpha: false }), vs = new m.CanvasSource(c, { codec, bitrate: Math.round(br) }), check = () => b.check(); x.imageSmoothingQuality = 'high'; out.addVideoTrack(vs, { frameRate: fps });
  try {
    b.set(.01, t('Mélange du son', 'Mixing the sound')); const mix = await melange(D, media, check), ak = mix && await acodec(); let as, son; if (ak) { as = new m.AudioBufferSource({ codec: ak, bitrate: 160000 }); out.addAudioTrack(as) }
    await out.start(); if (as) { son = (async () => { const N = RATE * 2; for (let i = 0; i < mix.length; i += N) { const n = Math.min(N, mix.length - i), p = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: RATE }); for (let k = 0; k < 2; k++) p.copyToChannel(mix.getChannelData(k).subarray(i, i + n), k); await as.add(p) } as.close() })(); son.catch(() => { }) }
    await images(D, x, W, H, fps, media, check, async (f, F) => { await vs.add(f / fps, 1 / fps); if (f % 5 === 0) b.set(f / F, t(`Création de la vidéo, ${Math.round(f / F * 100)} %`, `Creating the video, ${Math.round(f / F * 100)}%`)) });
    vs.close(); await son; await out.finalize(); return { blob: new Blob([target.buffer], { type: 'video/mp4' }), muet: !!mix && !ak };
  } catch (e) { try { await out.cancel() } catch { } b.check(); throw e }
}
export const GIF_MAX = 20;
/** Le projet en GIF, sans son : 480 px de large au plus, 12 images par seconde. */
export async function gif(D, [W0, H0], media, b) {
  if (total(D) > GIF_MAX + .05) throw Error(t(`Un GIF dure ${GIF_MAX} secondes au plus. Raccourcissez la vidéo ou choisissez MP4.`, `A GIF lasts ${GIF_MAX} seconds at most. Shorten the video or choose MP4.`));
  const G = await import(/* @vite-ignore */ location.origin + '/app/lib/gifenc.esm.js'), k = Math.min(1, 480 / Math.max(W0, H0) * (W0 === H0 ? 1 : 1.25)), W = Math.round(W0 * k), H = Math.round(H0 * k), fps = 12, x = C.canvas(W, H).getContext('2d', { willReadFrequently: true }), l = [];
  await images(D, x, W, H, fps, media, () => b.check(), async (f, F) => { l.push(x.getImageData(0, 0, W, H).data); if (f % 4 === 0) { b.set(f / F * .4, t('Création du GIF', 'Creating the GIF')); await C.sleep(0) } });
  // une palette commune, tirée de plusieurs images, évite le scintillement
  const p = l.filter((_, i) => i % Math.ceil(l.length / 8) === 0), mix = new Uint8Array(p.length * Math.ceil(W * H / 3) * 4); let o = 0; for (const f of p) for (let q = 0; q < W * H; q += 3) { mix[o++] = f[q * 4]; mix[o++] = f[q * 4 + 1]; mix[o++] = f[q * 4 + 2]; mix[o++] = 255 }
  const pal = G.quantize(mix.subarray(0, o), 256), g = G.GIFEncoder(); for (const [i, f] of l.entries()) { b.check(); g.writeFrame(G.applyPalette(f, pal), W, H, { palette: i ? undefined : pal, delay: Math.round(100 / fps) * 10, repeat: 0 }); if (i % 3 === 0) { b.set(.4 + i / l.length * .6); await C.sleep(0) } }
  g.finish(); return { blob: new Blob([g.bytes()], { type: 'image/gif' }) };
}
