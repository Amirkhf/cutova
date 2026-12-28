/**
 * Navigateurs intégrés de TikTok, Instagram et des autres applis : ils ignorent les téléchargements, sans rien dire.
 * Le fichier prêt s'y affiche dans une fenêtre, avec ce qui marche : appui long sur l'image, partage du téléphone, ou ouverture dans le vrai navigateur.
 */
import { btn, h, I, ibtn, t, toast } from './core.js';
const UA = navigator.userAgent, IOS = /iPhone|iPad|iPod/.test(UA) || /Macintosh/.test(UA) && navigator.maxTouchPoints > 1;
/** Nom de l'appli qui affiche la page, ou `null` dans un vrai navigateur. */
export const appOf = ua => [[/Instagram/, 'Instagram'], [/musical_ly|Bytedance|TikTok|trill/i, 'TikTok'], [/FBA[NV]|FB_IAB/, 'Facebook'], [/Snapchat/, 'Snapchat'], [/Pinterest/, 'Pinterest'], [/LinkedInApp/, 'LinkedIn']].find(([r]) => r.test(ua))?.[1] || null;
export const APP = appOf(UA);

/** Adresse qui fait sortir de l'appli, là où l'appli l'accepte. TikTok bloque tout : il reste son menu. */
const exit = () => {
  const u = location.href;
  if (/Android/.test(UA)) return APP === 'Instagram' || APP === 'Facebook' ? `intent://${u.replace(/^https?:\/\//, '').replace(/#.*/, '')}#Intent;scheme=https;action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;end` : null;
  return !IOS ? null : APP === 'Instagram' ? 'instagram://extbrowser/?url=' + encodeURIComponent(u) : APP === 'Facebook' ? u.replace(/^https/, 'x-safari-https') : null;
};
const copy = async () => { const u = location.origin + location.pathname; try { await navigator.clipboard.writeText(u); toast(t('Lien copié. Collez‑le dans votre navigateur.', 'Link copied. Paste it in your browser.')) } catch { toast(u) } };
const leave = () => { const u = exit(); return u ? btn(IOS ? t('Ouvrir dans Safari', 'Open in Safari') : t('Ouvrir dans le navigateur', 'Open in browser'), () => { if (APP === 'Facebook' && IOS) open(u); else location.href = u }, '.alt') : btn(t('Copier le lien', 'Copy link'), copy, '.alt') };
const menu = () => t('Touchez ⋯ en haut, puis «\u00a0Ouvrir dans le navigateur\u00a0».', 'Tap ⋯ at the top, then “Open in browser”.');

/** Bandeau en haut d'un outil : mieux vaut changer de navigateur avant de commencer qu'après. */
export const notice = () => APP && h('div.inapp', { role: 'note' }, h('p', h('b', t(`Vous êtes dans ${APP}. `, `You are in ${APP}. `)), t('Pour télécharger facilement, touchez ⋯ en haut, puis «\u00a0Ouvrir dans le navigateur\u00a0».', 'For easy downloads, tap ⋯ at the top, then “Open in browser”.')), leave());

/** Partage du téléphone : « Enregistrer l'image » met la photo dans Photos. Doit partir d'un toucher. */
export const canShare = f => { try { return !!navigator.canShare?.({ files: [f] }) } catch { return false } };
export const share = f => navigator.share({ files: [f] }).catch(e => { if (e?.name !== 'AbortError') toast(t('Le partage n’est pas possible ici. ', 'Sharing is not possible here. ') + menu(), true) });
/** Bouton « Enregistrer dans Photos » de l'iPhone, où un téléchargement va dans Fichiers. */
export const toPhotos = (blob, name) => { if (!IOS || !/^(image\/(png|jpeg|gif)|video\/mp4)$/.test(blob.type)) return null; const f = new File([blob], name, { type: blob.type }); return canShare(f) ? btn(t('Mettre dans Photos', 'Save to Photos'), () => share(f)) : null };

/** Remplace le téléchargement : montre le fichier et comment le garder. */
export async function present(blob, name) {
  const f = new File([blob], name, { type: blob.type }), pic = /^image\/(png|jpeg|webp|gif)$/.test(blob.type), can = canShare(f);
  // adresse data: et non blob: : l'appui long des applis sait enregistrer la première, pas toujours la seconde
  const src = pic && await new Promise((r, j) => { const q = new FileReader(); q.onload = () => r(q.result); q.onerror = () => j(q.error); q.readAsDataURL(blob) });
  const d = h('dialog.keep', { 'aria-label': t('Votre fichier est prêt', 'Your file is ready') }, h('div.keepin', h('div.row', h('h2', t('C’est prêt', 'It’s ready')), ibtn(I.x, t('Fermer', 'Close'), () => d.close())),
    pic ? h('img', { src, alt: name }) : h('p', h('b', name)), pic && h('p', t('Appuyez longuement sur l’image, puis «\u00a0Enregistrer\u00a0».', 'Press and hold the image, then “Save”.')),
    can && btn(t('Enregistrer ou envoyer', 'Save or send'), () => share(f)),
    !pic && !can && h('p', t(`${APP} bloque les téléchargements. `, `${APP} blocks downloads. `), menu(), t(' Votre création est à refaire là‑bas.', ' You will need to redo it there.')), !can && leave()));
  d.onclose = () => d.remove(); document.body.append(d); d.showModal();
}
