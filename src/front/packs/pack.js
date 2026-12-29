/** Socle commun des packs du Pass Cutova. À l'écran, on dit « Pass Cutova » et ce que la personne obtient, jamais « pack » ni « Cutova Plus ». Principe : « vous en faites un, Cutova fait le reste ».
 *  Un pack montre d'abord son vrai résultat, fait avec le contenu de la personne, puis s'ouvre en entier. */
import { api, me } from '../../core/cloud/api.ts';
import { euros, PLANS } from '../../core/cloud/prix.ts';
import { needPlus, signIn } from '../../ui/cloud/account.ts';
import { PRICING } from '../views.js';
import { fail, h, I, ibtn, lang, t } from '../core.js';
import '../online.css';
import './pack.css';

const prix = () => euros(PLANS['30'].cents, !!lang());
/** Ce que coûte la suite, dit avant tout clic. '' si elle est déjà ouverte. */
export const cout = s => s === 'open' ? '' : s === 'gift' ? t(`Offert une fois par compte, pendant 24 heures. Ensuite, Pass Cutova : ${prix()} pour 30 jours, sans abonnement.`, `Free once per account, for 24 hours. After that, Cutova Pass: ${prix()} for 30 days, no subscription.`) : t(`Pass Cutova : ${prix()} payés une seule fois, pour 30 jours. Pas d’abonnement.`, `Cutova Pass: ${prix()} paid once, for 30 days. No subscription.`);
/** 'open' : le pack est ouvert. 'gift' : il peut être offert. 'pay' : il faut un Pass. */
export async function access(pack) {
  const a = await me(); if (!a) return 'gift';
  if (a.plan === 'plus' || a.gift?.pack === pack && a.gift.until > Date.now()) return 'open';
  return a.gift ? 'pay' : 'gift';
}
/** Ouvre le pack : offert, déjà payé, ou après paiement. Rend vrai quand tout est débloqué. Le serveur décide. */
export async function unlock(pack, reason) {
  if (!await signIn(t('Créez un compte gratuit : la première fois est offerte.', 'Create a free account: the first time is free.'))) return false;
  for (;;) {
    try { await api('/packs/open', { method: 'POST', body: { pack } }); await me(true); return true }
    catch (e) { if (e.code !== 'plan_required') throw e; await me(true) }
    if (!await needPlus(reason)) return false;
  }
}
/** Demande à l'IA du serveur (`edge/ai/<tâche>.ts`). Rend { full, result } : `full` faux = seulement un début. null si la personne renonce. */
export async function askAi(task, input) {
  if (!await signIn(t('Connectez-vous pour que l’IA écrive avec vous. Le compte est gratuit.', 'Sign in so the AI can write with you. The account is free.'))) return null;
  try { return await api('/ai/pack/' + task, { method: 'POST', body: { lang: lang() ? 'en' : 'fr', input } }) }
  catch (e) {
    if (e.code === 'plan_required') { await needPlus(t('Vos essais gratuits du mois sont utilisés. Le Pass Cutova ouvre tout.', 'You have used this month’s free tries. The Cutova Pass opens everything.')); return null }
    throw Error({ ai_not_configured: t('L’écriture par IA ouvre bientôt.', 'AI writing opens soon.'), ai_quota: t('Vous avez atteint la limite du mois.', 'You have reached this month’s limit.'), too_large: t('C’est trop long. Raccourcissez, puis réessayez.', 'That is too long. Shorten it and try again.'), offline: t('Pas de connexion à Internet.', 'No internet connection.') }[e.code] || t('L’IA n’a pas répondu. Réessayez dans un instant.', 'The AI did not answer. Try again in a moment.'))
  }
}
/**
 * Carte d'un pack, à poser dans `.side` après le bouton de téléchargement gratuit, jamais avant.
 * o : { pack, title, text, have, total, body?, reason, onOpen }. `have` sur `total` : éléments vraiment prêts.
 * Rend l'élément, avec .set({ title, text, have, total, body }) pour le mettre à jour. `onOpen` est appelé à chaque ouverture.
 */
export function packCard(o) {
  const title = h('h3'), text = h('p.hint'), bar = h('div.pk-bar', { role: 'img' }), body = h('div.pk-body'), small = h('p.hint'), more = h('a.pk-t', { href: PRICING[lang()], target: '_blank' }, t('Voir les tarifs', 'See pricing')), go = h('button.pill', { type: 'button' });
  const el = h('section.pk', title, text, bar, body, go, small, more);
  go.onclick = async () => { go.disabled = true; try { if (await unlock(o.pack, o.reason)) { await label(); await o.onOpen() } } catch (e) { fail(e) } go.disabled = false };
  async function label() {
    const s = await access(o.pack);
    go.textContent = s === 'open' ? t('Ouvrir mes fichiers', 'Open my files') : s === 'gift' ? t('Tout récupérer · 0 € la première fois', 'Get it all · free the first time') : `${t('Tout débloquer', 'Unlock everything')} · ${prix()}`;
    small.textContent = cout(s); small.hidden = more.hidden = s === 'open';
  }
  el.set = p => {
    Object.assign(o, p); title.textContent = o.title; text.textContent = o.text; body.replaceChildren(...[o.body].flat().filter(Boolean));
    bar.replaceChildren(...Array.from({ length: o.total }, (_, i) => h('i' + (i < o.have ? '.on' : '')))); bar.setAttribute('aria-label', t(`${o.have} éléments prêts sur ${o.total}`, `${o.have} of ${o.total} items ready`));
  };
  el.set({}); label().catch(() => {}); return el;
}
/** Petite proposition posée en bas de l'écran, au moment où elle sert. Une seule fois par visite et par `id`, jamais devant une fenêtre ouverte.
 *  o : { id, pack, title, text, pics?, go, act }. `act` est appelé au clic. */
export async function nudge(o) {
  const cle = 'cutova-n-' + o.id, vu = () => { try { return sessionStorage.getItem(cle) } catch { return null } };
  if (vu() || document.querySelector('dialog[open],.pk-n')) return; const s = await access(o.pack).catch(() => 'gift'); if (vu() || document.querySelector('.pk-n')) return; try { sessionStorage.setItem(cle, '1') } catch { /* navigation privée */ }
  // la carte annoncée arrive à l'écran : la fenêtre s'efface, sinon elle couvrirait ses boutons
  const io = o.card && new IntersectionObserver(l => l.some(e => e.isIntersecting) && end(), { threshold: .25 });
  const end = () => { io?.disconnect(); el.remove() }, el = h('aside.pk-n', { role: 'status' }, o.pics?.length ? h('span.pk-p', { 'aria-hidden': 'true' }, o.pics) : null, h('div', h('b', o.title), h('p', o.text), h('small', cout(s))), h('button.pill', { type: 'button', onclick: () => { end(); o.act() } }, o.go), ibtn(I.x, t('Non merci', 'No thanks'), end));
  document.querySelector('.toast:not(.bad)')?.remove(); document.body.append(el); io?.observe(o.card); return el;
}
/** Marque « Aperçu » posée sur une toile tant que le pack est fermé. */
export function mark(c) {
  const x = c.getContext('2d'), s = Math.min(c.width, c.height) / 7; x.save(); x.translate(c.width / 2, c.height / 2); x.rotate(-.42); x.font = `800 ${s}px "Schibsted Grotesk Variable",sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.globalAlpha = .6; x.shadowColor = '#0008'; x.shadowBlur = s / 6; x.fillStyle = '#fff'; x.fillText(t('Aperçu', 'Preview'), 0, 0); x.restore(); return c;
}
