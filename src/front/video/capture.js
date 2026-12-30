/** Enregistrer sa voix, sa caméra ou son écran. Tout reste dans le navigateur. */
import * as C from '../core.js';
import { mb } from '../video.js';
const { h, t } = C;
export const peutFilmerEcran = () => !!navigator.mediaDevices?.getDisplayMedia && !matchMedia('(pointer:coarse)').matches;
export const demander = c => { if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') throw Error(t('Ce navigateur ne permet pas d’enregistrer.', 'This browser cannot record.')); return navigator.mediaDevices.getUserMedia(c) };
export const SON = { echoCancellation: true, noiseSuppression: true };
/** Un fichier de MediaRecorder n'a souvent ni durée ni index : on le range dans un fichier propre, sans le recompresser. */
export async function propre(blob, audio) {
  try {
    const m = await mb(), target = new m.BufferTarget(), webm = /webm/.test(blob.type), input = new m.Input({ source: new m.BlobSource(blob), formats: m.ALL_FORMATS }), output = new m.Output({ format: webm ? new m.WebMOutputFormat() : new m.Mp4OutputFormat({ fastStart: 'in-memory' }), target }), c = await m.Conversion.init({ input, output, showWarnings: false });
    if (!c.isValid) throw Error('conversion'); await c.execute(); blob = new Blob([target.buffer], { type: `${audio ? 'audio' : 'video'}/${webm ? 'webm' : 'mp4'}` });
  } catch (e) { console.warn('enregistrement', e) }
  return new File([blob], (audio ? 'voix' : 'enregistrement') + (/webm/.test(blob.type) ? '.webm' : '.mp4'), { type: blob.type });
}
export const magneto = (flux, audio) => { const l = [], type = (audio ? ['audio/webm;codecs=opus', 'audio/mp4'] : ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4']).find(x => MediaRecorder.isTypeSupported(x)), r = new MediaRecorder(flux, { mimeType: type, ...(audio ? {} : { videoBitsPerSecond: 8e6 }) }); r.ondataavailable = e => { if (e.data.size) l.push(e.data) }; const fin = new Promise(ok => { r.onstop = () => ok(new Blob(l, { type: (r.mimeType || type).split(';')[0] })) }); return { r, fin } };
/**
 * `genre` : voix, camera, ecran ou duo. Rend { principal, camera } ou null si la personne annule.
 * `debut` est appelé quand l'enregistrement commence vraiment, `fin` quand il s'arrête.
 */
export async function enregistrer(genre, hote, ui, { debut, fin }) {
  const ouverts = [], fermer = () => { ouverts.forEach(f => f.getTracks().forEach(p => p.stop())); mel?.close() }; let mel, ecran, cam, micro;
  try {
    if (genre === 'ecran' || genre === 'duo') { ecran = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: true }); ouverts.push(ecran) }
    if (genre === 'camera' || genre === 'duo') { cam = await demander({ video: { width: { ideal: 1280 }, facingMode: 'user' }, audio: SON }); ouverts.push(cam) }
    if (genre === 'voix') { micro = await demander({ audio: SON }); ouverts.push(micro) }
    if (genre === 'ecran') { micro = await demander({ audio: SON }).catch(() => null); if (micro) ouverts.push(micro) } // l'écran peut se filmer sans voix
  } catch (e) { fermer(); throw e }
  let flux = micro; if (ecran) { flux = new MediaStream(ecran.getVideoTracks()); const voix = [ecran, micro].filter(f => f?.getAudioTracks().length); if (voix.length === 1) voix[0].getAudioTracks().forEach(p => flux.addTrack(p)); else if (voix.length) { mel = new AudioContext(); const d = mel.createMediaStreamDestination(); voix.forEach(f => mel.createMediaStreamSource(f).connect(d)); d.stream.getAudioTracks().forEach(p => flux.addTrack(p)) } } else if (cam) flux = cam;
  const tps = h('b', '0:00'), stop = h('button.cta', { type: 'button' }), non = h('button.alt', { type: 'button' }, t('Annuler', 'Cancel')), vue = cam && h('video', { srcObject: cam, muted: true, autoplay: true, playsInline: true }), dit = h('p.note'), e = h('div.rec', { role: 'dialog', 'aria-label': t('Enregistrement', 'Recording') }, vue, h('div', h('i'), tps, dit), h('div', stop, non));
  hote.append(e); let a, b, tic, garde = false;
  try {
    await new Promise((ok, ko) => {
      const partir = () => { try { a = magneto(flux, genre === 'voix'); b = genre === 'duo' && magneto(cam); a.r.start(1000); b && b.r.start(1000) } catch (x) { return ko(x) } const t0 = performance.now(); e.classList.add('on'); dit.textContent = ''; stop.replaceChildren(t('Arrêter', 'Stop')); stop.onclick = () => { garde = true; ok() }; tic = setInterval(() => { const s = (performance.now() - t0) / 1000; tps.textContent = `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` }, 250); debut?.() };
      stop.textContent = t('Commencer', 'Start'); stop.onclick = partir; non.onclick = () => ok(); stop.focus(); if (genre === 'camera' || genre === 'duo') dit.textContent = t('Vérifiez le cadre, puis commencez.', 'Check the frame, then start.');
      ecran?.getVideoTracks()[0].addEventListener('ended', () => { garde = !!a; ok() });
    });
    const att = [a, b].filter(Boolean); att.forEach(q => q.r.state !== 'inactive' && q.r.stop()); const f = await Promise.all(att.map(q => q.fin)); if (!garde || !f[0]?.size) return null; return { principal: await propre(f[0], genre === 'voix'), camera: f[1] && await propre(f[1]) };
  } finally { clearInterval(tic); e.remove(); fermer(); fin?.() }
}
