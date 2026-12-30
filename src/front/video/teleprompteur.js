/** Outil « Téléprompteur » : le texte défile sous la caméra pendant que l'on se filme. Gratuit ; la vidéo ne quitte pas l'appareil. */
import * as C from '../core.js';
import { demander, magneto, propre, SON } from './capture.js';
import { mmss } from '../video.js';
import { tool, url } from '../views.js';
import { duree, mots } from './lecture.js';
import './teleprompteur.css';
const { h, t, I, btn, ibtn, text, range, layout, group, kv, lab, save, fail } = C, KEY = 'teleprompteur';

export async function teleprompteur(root) {
  const o = { texte: '', taille: 34, vitesse: 1, ...await kv.get(KEY) }; let flux = null, fin = null, mort = false; const garder = () => kv.put(KEY, { ...o });
  const eteindre = () => { flux?.getTracks().forEach(p => p.stop()); flux = null };

  function ecrire() {
    root.replaceChildren(); const { stage, side } = layout(root), dit = h('p.tp-d', { 'aria-live': 'polite' }), go = btn(t('Me filmer', 'Film myself'), () => tourner().catch(e => { fermer(); fail(/NotAllowed|NotFound/.test(e?.name) ? Error(t('La caméra est bloquée ou absente. Autorisez-la dans le navigateur, puis réessayez.', 'The camera is blocked or missing. Allow it in the browser, then try again.')) : e) }), '.main'); go.dataset.step = 1;
    const dire = () => { const n = mots(o.texte); dit.textContent = n ? `${n} ${n > 1 ? t('mots', 'words') : t('mot', 'word')}, ${mmss(duree(o.texte, o.vitesse), 0)}` : ''; go.disabled = !n };
    const f = text(t('Votre texte', 'Your text'), o.texte, v => { o.texte = v; dire(); garder() }, { rows: 12, ph: t('Collez ou écrivez ce que vous voulez dire.', 'Paste or write what you want to say.') }); f.input.spellcheck = true; f.input.maxLength = 20000; f.classList.add('tp-t');
    stage.classList.add('tp-e'); stage.append(f); side.append(group(t('Lecture', 'Reading'), dit, range(t('Vitesse', 'Speed'), { min: .5, max: 2, step: .1, value: o.vitesse, fmt: v => C.lang() ? `${v}×` : `${String(v).replace('.', ',')}×` }, v => { o.vitesse = v; dire(); garder() }), range(t('Taille du texte', 'Text size'), { min: 20, max: 72, step: 2, value: o.taille }, v => { o.taille = v; garder() })), go); dire();
  }

  const fermer = () => { fin?.(); fin = null; eteindre() };
  async function tourner() {
    flux = await demander({ video: { width: { ideal: 1280 }, facingMode: 'user' }, audio: SON }); if (mort) return eteindre();
    const vue = h('video', { srcObject: flux, muted: true, autoplay: true, playsInline: true }), p = h('p', o.texte), zone = h('div.tp-z', { tabIndex: 0, 'aria-label': t('Texte', 'Text') }, p), tps = h('b', '0:00'), compte = h('strong', { 'aria-live': 'assertive' }), bouge = ibtn(I.pause, t('Arrêter le texte', 'Pause the text'), () => { court = !court; etat() }), rouge = h('button.tp-r', { type: 'button', 'aria-label': t('Commencer', 'Start'), title: t('Commencer', 'Start') });
    let court = false, y = 0, avant = 0, raf, tic, mag = null, garde = false, deb = 0; const etat = () => { const n = court ? t('Arrêter le texte', 'Pause the text') : t('Faire défiler le texte', 'Scroll the text'); bouge.innerHTML = C.icon(court ? I.pause : I.play); bouge.title = n; bouge.setAttribute('aria-label', n) };
    const reg = (nom, lit, f) => h('div.tp-c', { role: 'group', 'aria-label': nom }, h('button', { type: 'button', 'aria-label': `${nom} −`, onclick: () => f(-1) }, '−'), lit, h('button', { type: 'button', 'aria-label': `${nom} +`, onclick: () => f(1) }, '+'));
    const vit = h('span'), tai = h('span', 'Aa'), montre = () => { vit.textContent = `${o.vitesse.toLocaleString(C.lang() ? 'en' : 'fr')}×`; p.style.fontSize = o.taille + 'px'; garder() }; montre(); etat();
    const e = h('div.tp', { role: 'dialog', 'aria-modal': 'true', 'aria-label': t('Téléprompteur', 'Teleprompter') }, vue, zone, compte, h('div.tp-b', h('div', reg(t('Taille du texte', 'Text size'), tai, d => { o.taille = C.clamp(o.taille + d * 4, 20, 72); montre() }), reg(t('Vitesse', 'Speed'), vit, d => { o.vitesse = C.clamp(Math.round((o.vitesse + d * .1) * 10) / 10, .5, 2); montre() })), h('div', tps, rouge, bouge), ibtn(I.x, t('Fermer', 'Close'), () => fermer())));
    // la distance du texte divisée par sa durée de lecture : la vitesse reste juste quelle que soit la taille
    const pas = T => { const dt = Math.min(.1, (T - avant) / 1000); avant = T; if (court) { y = Math.min(p.offsetHeight, y + p.offsetHeight / Math.max(1, duree(o.texte, o.vitesse)) * dt); zone.scrollTop = y } raf = requestAnimationFrame(pas) };
    zone.addEventListener('wheel', () => setTimeout(() => { y = zone.scrollTop }), { passive: true }); zone.addEventListener('touchmove', () => { y = zone.scrollTop }, { passive: true });
    const touche = k => { if (k.key === 'Escape' && !mag) fermer(); else if (k.key === ' ' && !k.target.closest?.('button')) { k.preventDefault(); bouge.click() } else if (k.key === 'Tab') { const l = [...e.querySelectorAll('button:not(:disabled),[tabindex="0"]')], a = l.indexOf(document.activeElement); k.preventDefault(); l[(a + (k.shiftKey ? -1 : 1) + l.length) % l.length].focus() } };
    let ok; const attend = new Promise(r => { ok = r }); fin = () => { cancelAnimationFrame(raf); clearInterval(tic); removeEventListener('keydown', touche); e.remove(); document.documentElement.classList.remove('tp-on'); ok() };
    addEventListener('keydown', touche); document.documentElement.classList.add('tp-on'); document.body.append(e); rouge.focus(); raf = requestAnimationFrame(T => { avant = T; pas(T) });
    flux.getTracks().forEach(x => x.addEventListener('ended', () => { if (mag) { garde = true; ok() } }));
    rouge.onclick = async () => {
      if (mag) { if (performance.now() - deb > 500) { garde = true; ok() } return }
      if (rouge.disabled) return; rouge.disabled = true; for (let i = 3; i && fin; i--) { compte.textContent = i; await new Promise(r => setTimeout(r, 800)) } compte.textContent = ''; if (!fin) return;
      try { mag = magneto(flux, false); mag.r.start(1000) } catch (x) { fermer(); return fail(x) }
      deb = performance.now(); court = true; etat(); e.classList.add('on'); rouge.disabled = false; rouge.setAttribute('aria-label', t('Arrêter', 'Stop')); rouge.title = t('Arrêter', 'Stop'); rouge.focus(); tic = setInterval(() => { tps.textContent = mmss((performance.now() - deb) / 1000, 0) }, 250);
    };
    await attend; if (mag && mag.r.state !== 'inactive') mag.r.stop(); const brut = garde && mag && await mag.fin; fermer(); if (brut?.size && !mort) montrer(await propre(brut));
  }

  function montrer(f) {
    root.replaceChildren(); const { stage, side } = layout(root), src = URL.createObjectURL(f), nom = `video${f.name.slice(f.name.lastIndexOf('.'))}`; lien = src;
    stage.append(h('div.view', h('video', { src, controls: true, playsInline: true })));
    const vers = async (e, slug) => { e.target.disabled = true; try { const id = crypto.randomUUID(); await lab.hand({ id, tool: slug, name: nom, blob: f }); location.assign(`${url(tool(slug), C.lang())}?open=${id}`) } catch (x) { e.target.disabled = false; fail(x) } };
    side.append(group(t('Et maintenant', 'And now'), btn(t('Couper les silences', 'Cut the silences'), e => vers(e, 'remove-silences'), '.alt'), btn(t('Recommencer', 'Start again'), () => { URL.revokeObjectURL(src); ecrire() }, '.alt')), C.work(t('Télécharger la vidéo', 'Download the video'), () => save(f, nom, { tool: 'teleprompter' }), '.main'));
  }
  let lien = ''; ecrire(); return () => { mort = true; fermer(); if (lien) URL.revokeObjectURL(lien) };
}
