/** Moteur commun des réglages vidéo : passages gardés, vitesse sans changer la voix, volume et fondus, export image par image. */
import * as C from './core.js';
import { acodec, even, mb, vcodec } from './video.js';
const { t, busy, clamp } = C, RATE = 48000;

/** Étire ou resserre un son sans changer sa hauteur (WSOLA) : des morceaux qui se recouvrent, calés là où l'onde se ressemble le plus. */
export function stretch(chs, speed) {
  if (Math.abs(speed - 1) < .001) return chs; const N = 1920, hop = N / 2, seek = 480, L = chs[0].length, out = Math.max(1, Math.floor(L / speed)), win = Float32Array.from({ length: N }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / N)), res = chs.map(() => new Float32Array(out + N)), sum = new Float32Array(out + N), ref = chs[0]; let at = 0, natural = 0;
  for (let o = 0; o < out; o += hop) {
    const want = Math.round(o * speed); if (o) { let best = -1e9; at = want; for (let d = -seek; d <= seek; d += 8) { const p = want + d; if (p < 0 || p + N > L) continue; let s = 0, e = 1e-6; for (let i = 0; i < hop; i += 6) { const a = ref[p + i]; s += a * (ref[natural + i] || 0); e += a * a } s /= Math.sqrt(e); if (s > best) { best = s; at = p } } } else at = 0;
    for (let i = 0; i < N; i++) { const w = win[i]; sum[o + i] += w; for (let c = 0; c < chs.length; c++) res[c][o + i] += (chs[c][at + i] || 0) * w } natural = at + hop;
  }
  return res.map(r => { for (let i = 0; i < out; i++) if (sum[i] > .01) r[i] /= sum[i]; return r.subarray(0, out) });
}
/** Son d'une piste pour les passages demandés, bout à bout. `null` s'il n'y a rien à entendre. */
export async function sound(track, parts, { speed = 1, vol = 1, fin = 0, fout = 0, check } = {}) {
  if (!track || !vol) return null; const m = await mb(), D = parts.reduce((s, [a, b]) => s + b - a, 0), oc = new OfflineAudioContext(2, Math.max(1, Math.ceil(D * RATE)), RATE); let y = 0;
  for (const [a, b] of parts) { for await (const { buffer: q, timestamp: ts } of new m.AudioBufferSink(track).buffers(a, b)) { check?.(); const off = Math.max(0, a - ts), len = Math.min(q.duration - off, b - ts - off); if (len <= 0) continue; const n = oc.createBufferSource(); n.buffer = q; n.connect(oc.destination); n.start(y + ts + off - a, off, len) } y += b - a }
  const r = await oc.startRendering(), chs = stretch([r.getChannelData(0), r.getChannelData(1)], speed), n = chs[0].length, o = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: RATE }), fi = fin * RATE, fo = fout * RATE;
  chs.forEach((c, k) => { const d = o.getChannelData(k); for (let i = 0; i < n; i++) d[i] = clamp(c[i] * vol * (fi && i < fi ? i / fi : 1) * (fo && n - i < fo ? (n - i) / fo : 1), -1, 1) }); return o;
}
/** Ajoute un son par blocs, sans garder deux fois tout le fichier en mémoire. */
async function feed(src, buf) { const N = RATE * 2; for (let i = 0; i < buf.length; i += N) { const n = Math.min(N, buf.length - i), p = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: RATE }); for (let c = 0; c < 2; c++) p.copyToChannel(buf.getChannelData(c).subarray(i, i + n), c); await src.add(p) } src.close() }
/** Refait la vidéo : `parts` gardés, `draw(ctx, image, instant d'origine, W, H)` pour chaque image. */
export async function render(s, o, stage, label) {
  const m = await mb(), W = even(o.w), H = even(o.h), speed = o.speed || 1, D = o.parts.reduce((a, [x, y]) => a + y - x, 0) / speed, b = busy(stage, label || t('Création de la vidéo', 'Creating the video')); let out;
  try {
    const st = await s.v.computePacketStats?.(120).catch(() => null), fps = clamp(Math.round(st?.averagePacketRate || 30), 12, 60), br = Math.round(o.br || clamp(W * H * fps * .1, 1e6, 2e7)), codec = await vcodec(W, H, br), target = new m.BufferTarget(); out = new m.Output({ format: new m.Mp4OutputFormat({ fastStart: 'in-memory' }), target }); const c = new OffscreenCanvas(W, H), x = c.getContext('2d', { alpha: false }), vs = new m.CanvasSource(c, { codec, bitrate: br }); out.addVideoTrack(vs, { frameRate: fps });
    const au = o.mute ? null : await sound(s.a, o.parts, { speed, vol: o.vol ?? 1, fin: o.fin, fout: o.fout, check: () => b.check() }), ak = au && await acodec(); let as; if (ak) { as = new m.AudioBufferSource({ codec: ak, bitrate: 160000 }); out.addAudioTrack(as) } await out.start(); const snd = as && feed(as, au); snd?.catch(() => { });
    const F = Math.max(1, Math.round(D * fps)), ts = Array.from({ length: F }, (_, i) => { let p = i / fps * speed; for (const [a, e] of o.parts) { if (p < e - a) return Math.min(s.d - .001, a + p); p -= e - a } return o.parts.at(-1)[1] - .01 }); let f = 0, hold = null;
    for await (const q of new m.VideoSampleSink(s.v).samplesAtTimestamps(ts)) { b.check(); const cur = q || hold; if (cur) o.draw(x, cur, ts[f], W, H, f / F); await vs.add(f / fps, 1 / fps); if (q) { if (hold && hold !== q) hold.close(); hold = q } if (++f % 6 === 0) b.set(f / F) } hold?.close(); vs.close(); await snd; await out.finalize(); return new Blob([target.buffer], { type: 'video/mp4' });
  } catch (e) { try { await out?.cancel() } catch { } b.check(); throw e } finally { b.done() }
}
/** Son seul, en MP3, M4A ou WAV. */
export async function soundFile(buf, f, rate) {
  const m = await mb(), target = new m.BufferTarget(); if (f === 'mp3' && !await m.canEncodeAudio('mp3')) (await import(/* @vite-ignore */ location.origin + '/app/lib/mediabunny-mp3-encoder.min.mjs')).registerMp3Encoder();
  const [format, codec, type] = f === 'mp3' ? [new m.Mp3OutputFormat(), 'mp3', 'audio/mpeg'] : f === 'wav' ? [new m.WavOutputFormat(), 'pcm-s16', 'audio/wav'] : [new m.Mp4OutputFormat({ fastStart: 'in-memory' }), await acodec(), 'audio/mp4'], out = new m.Output({ format, target }), src = new m.AudioBufferSource(f === 'wav' ? { codec } : { codec, bitrate: rate }); out.addAudioTrack(src); await out.start(); await feed(src, buf); await out.finalize(); return new Blob([target.buffer], { type });
}
/** Dessine en tournant d'un quart de tour ou en miroir. `paint(ctx, w, h)` dessine comme si l'image était droite. */
export function turned(x, W, H, rot, flip, paint) { x.save(); x.translate(W / 2, H / 2); if (flip) x.scale(-1, 1); x.rotate(rot * Math.PI / 180); const [w, h] = rot % 180 ? [H, W] : [W, H]; x.translate(-w / 2, -h / 2); paint(x, w, h); x.restore() }
/** Partage un texte en sous-titres courts, répartis sur la durée selon leur longueur. */
export function autoCues(txt, a, b) {
  const L = []; for (const s of txt.replace(/\s+/g, ' ').trim().split(/(?<=[.!?…])\s+/)) { let l = ''; for (const w of s.split(' ')) { if (l && (l + ' ' + w).length > 42) { L.push(l); l = w } else l = l ? l + ' ' + w : w } if (l) L.push(l) }
  const n = L.reduce((s, l) => s + l.length + 6, 0); let at = a; return L.map(s => { const d = (b - a) * (s.length + 6) / n, c = { a: +at.toFixed(2), e: +(at + d - .04).toFixed(2), s }; at += d; return c });
}
