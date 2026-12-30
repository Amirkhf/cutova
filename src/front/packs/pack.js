/** Socle commun des packs du Pass Cutova. À l'écran, on dit « Pass Cutova » et ce que la personne obtient, jamais « pack » ni « Cutova Plus ». Principe : « vous en faites un, Cutova fait le reste ».
 *  Un pack montre d'abord son vrai résultat, fait avec le contenu de la personne, puis s'ouvre en entier. */
import { track } from '../../core/analytics/analytics.ts';
import { pageOf } from '../../core/analytics/schema.ts';
import { api, me } from '../../core/cloud/api.ts';
import { needPlus, signIn } from '../../ui/cloud/account.ts';
import { PASS, prixPass, PRICING } from '../views.js';
import { canvas, fail, h, I, ibtn, lang, t } from '../core.js';
export { option } from './option.js';
import '../online.css';
import './pack.css';

/** Compteur anonyme d'une offre : vue, puis cliquée. Une vue par page et par pack. */
const vues = new Set(), offre = (type, pack) => { if (type === 'offer_view') { if (vues.has(pack)) return; vues.add(pack) } track({ type, page: pageOf(location.pathname), tool: pack }) };
const prix = () => prixPass(lang()), sceau = () => h('span.pk-s', { html: PASS });
/** Phrase qui rassure, la même partout. '' si c'est déjà ouvert. */
export const cout = s => s === 'open' ? '' : t('Payé une seule fois. Pas d’abonnement. Remboursé sous 14 jours.', 'Paid once. No subscription. Refunded within 14 days.');
/** Le prix, en gros. */
const gros = () => h('p.pk-e', h('b', prix()), t(' une fois, pour 30 jours', ' once, for 30 days'));
/** Texte d'un bouton payant : ce que l'on obtient, puis le prix. */
export const avecPrix = (mot, s) => s === 'open' ? mot : `${mot} · ${prix()}`;
export const ENLEVER = t('Enlever le filigrane', 'Remove the watermark');
/** Copie d'une toile, pour la montrer ailleurs. */
export const copie = c => { const n = canvas(c.width, c.height); n.getContext('2d').drawImage(c, 0, 0); return n };
/** 'open' : la suite est ouverte. 'pay' : il faut un Pass. */
export async function access(pack) {
  const a = await me(); return a && (a.plan === 'plus' || a.gift?.pack === pack && a.gift.until > Date.now()) ? 'open' : 'pay';
}
/** Ouvre la suite, après paiement s'il le faut. `pic` rend l'image de ce que la personne veut garder. Rend vrai quand tout est débloqué. Le serveur décide. */
export async function unlock(pack, reason, pic) {
  offre('offer_click', pack);
  if (!await signIn(t(`Votre Pass sera gardé dans votre compte. Rien n’est payé à cette étape : le prix est de ${prix()}, une seule fois.`, `Your Pass is kept in your account. Nothing is paid at this step: the price is ${prix()}, once.`), pic, true)) return false;
  for (;;) {
    try { await api('/packs/open', { method: 'POST', body: { pack } }); await me(true); return true }
    catch (e) { if (e.code !== 'plan_required') throw e; await me(true) }
    if (!await needPlus(reason, pic)) return false;
  }
}
/** Demande à l'IA du serveur (`edge/ai/<tâche>.ts`). Rend { full, result } : `full` faux = seulement un début. null si la personne renonce. */
export async function askAi(task, input) {
  if (!await signIn(t('Connectez-vous pour que l’IA écrive avec vous. Le compte est gratuit.', 'Sign in so the AI can write with you. The account is free.'), undefined, true)) return null;
  try { return await api('/ai/pack/' + task, { method: 'POST', body: { lang: lang() ? 'en' : 'fr', input } }) }
  catch (e) {
    if (e.code === 'plan_required') { await needPlus(t('Vos essais gratuits du mois sont utilisés. Le Pass Cutova ouvre tout.', 'You have used this month’s free tries. The Cutova Pass opens everything.')); return null }
    throw Error({ ai_not_configured: t('L’écriture par IA ouvre bientôt.', 'AI writing opens soon.'), ai_quota: t('Vous avez atteint la limite du mois.', 'You have reached this month’s limit.'), too_large: t('C’est trop long. Raccourcissez, puis réessayez.', 'That is too long. Shorten it and try again.'), offline: t('Pas de connexion à Internet.', 'No internet connection.') }[e.code] || t('L’IA n’a pas répondu. Réessayez dans un instant.', 'The AI did not answer. Try again in a moment.'))
  }
}
/**
 * Carte d'un pack, à poser dans `.side` après le bouton de téléchargement gratuit, jamais avant.
 * o : { pack, title, text, have, total, body?, go?, reason, pic?, onOpen }. `have` sur `total` : éléments vraiment prêts. `go` : le bouton, sans le prix. `pic` : image montrée dans la fenêtre de paiement.
 * Rend l'élément, avec .set({ title, text, have, total, body }) pour le mettre à jour et .ouvrir() pour faire comme le bouton. `onOpen` est appelé à chaque ouverture.
 */
export function packCard(o) {
  const mot = o.go || t('Tout débloquer', 'Unlock everything'), prixEl = gros(), title = h('h3'), text = h('p.hint'), bar = h('div.pk-bar', { role: 'img' }), body = h('div.pk-body'), small = h('p.hint'), more = h('a.pk-t', { href: PRICING[lang()], target: '_blank' }, t('Voir les tarifs', 'See pricing')), go = h('button.pill', { type: 'button' });
  const el = h('section.pk', title, text, bar, body, prixEl, go, small, more);
  go.onclick = el.ouvrir = async () => { go.disabled = true; try { if (await unlock(o.pack, o.reason, o.pic)) { await label(); await o.onOpen() } } catch (e) { fail(e) } go.disabled = false };
  async function label() {
    const s = await access(o.pack);
    go.textContent = s === 'open' ? t('Ouvrir mes fichiers', 'Open my files') : avecPrix(mot, s);
    small.textContent = cout(s); prixEl.hidden = small.hidden = more.hidden = s === 'open';
  }
  el.set = p => {
    Object.assign(o, p); title.replaceChildren(sceau(), o.title); text.textContent = o.text; body.replaceChildren(...[o.body].flat().filter(Boolean));
    bar.replaceChildren(...Array.from({ length: o.total }, (_, i) => h('i' + (i < o.have ? '.on' : '')))); bar.setAttribute('aria-label', t(`${o.have} éléments prêts sur ${o.total}`, `${o.have} of ${o.total} items ready`));
  };
  const vue = new IntersectionObserver(l => { if (l.some(e => e.isIntersecting)) { vue.disconnect(); access(o.pack).then(s => s === 'pay' && offre('offer_view', o.pack), () => {}) } }); vue.observe(el);
  el.set({}); label().catch(() => {}); return el;
}
/** Petite proposition posée en bas de l'écran, au moment où elle sert. Une seule par visite, toutes offres confondues, jamais devant une fenêtre ouverte.
 *  o : { id, pack, title, text, pics?, go, act }. `act` est appelé au clic. */
export async function nudge(o) {
  const cle = 'cutova-n', vu = () => { try { return sessionStorage.getItem(cle) } catch { return null } };
  if (vu() || document.querySelector('dialog[open],.pk-n')) return; const s = await access(o.pack).catch(() => 'pay'); if (vu() || document.querySelector('.pk-n')) return; try { sessionStorage.setItem(cle, '1') } catch { /* navigation privée */ }
  // la carte annoncée arrive à l'écran : la fenêtre s'efface, sinon elle couvrirait ses boutons
  const io = o.card && new IntersectionObserver(l => l.some(e => e.isIntersecting) && end(), { threshold: .25 });
  const end = () => { io?.disconnect(); el.remove() }, el = h('aside.pk-n', { role: 'status' }, o.pics?.length ? h('span.pk-p', { 'aria-hidden': 'true' }, o.pics) : null, h('div', h('b', sceau(), o.title), h('p', o.text), s === 'open' ? null : gros(), h('small', cout(s))), h('button.pill', { type: 'button', onclick: () => { end(); o.act() } }, o.go), ibtn(I.x, t('Non merci', 'No thanks'), end));
  document.querySelector('.toast:not(.bad)')?.remove(); document.body.append(el); if (s !== 'open') offre('offer_view', o.pack); [o.card].flat().forEach(e => e && io?.observe(e)); return el;
}
/** Marque « Aperçu » posée sur une toile tant que le pack est fermé. */
export function mark(c) {
  const x = c.getContext('2d'), s = Math.min(c.width, c.height) / 7; x.save(); x.translate(c.width / 2, c.height / 2); x.rotate(-.42); x.font = `800 ${s}px "Schibsted Grotesk Variable",sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.globalAlpha = .6; x.shadowColor = '#0008'; x.shadowBlur = s / 6; x.fillStyle = '#fff'; x.fillText(t('Aperçu', 'Preview'), 0, 0); x.restore(); return c;
}
