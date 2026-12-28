/** Fenêtre « Continuer avec ce fichier » : le fichier passe dans l'outil suivant sans téléchargement. */
import { base, btn, h, I, ibtn, icon, lab, lang, openPdf, relay, save, size, t, work, zip } from './core.js';
import { imgSrc, tool, url } from './views.js';
import { INFO } from './menu.js';
import { choices } from './suite-list.js';

/** Phrases plus précises que celles du menu, selon l'outil que l'on quitte. */
const WHY = () => ({
  'resume-builder>merge-pdf': t('Ajoutez votre lettre ou vos diplômes.', 'Add your letter or your certificates.'), 'cover-letter>merge-pdf': t('Mettez-la avec votre CV.', 'Put it together with your resume.'),
  'invoice-generator>merge-pdf': t('Joignez un devis ou des justificatifs.', 'Attach a quote or receipts.'), 'write-document>merge-pdf': t('Ajoutez des annexes.', 'Add appendices.'),
  'remove-background>jpg-to-pdf': t('Votre image sur une page.', 'Your image on a page.'),
});
const row = (pic, name, why, go) => h('button.nx', { type: 'button', onclick: go }, pic, h('span', h('b', name), h('small', why)), h('i', { html: icon(I.right) }));

/** `o` : options de `save`. `o.files` : les fichiers un par un, quand `blob` est leur ZIP. */
export async function present(blob, name, o) {
  const l = o.files?.length ? o.files : null, L = lang(), first = l ? l[0][1] : blob, all = l ? l.reduce((a, f) => a + f[1].size, 0) : blob.size;
  let pages; if (!l && blob.type === 'application/pdf') try { const p = await openPdf(await blob.arrayBuffer()); pages = p.numPages; p.destroy() } catch { /* protégé */ }
  const go = s => work('', async () => {
    const id = crypto.randomUUID?.() || String(Date.now() + Math.random());
    try { await lab.hand({ id, tool: o.tool, state: o.state, thumb: o.thumb, name: l ? l[0][0] : name, blob: first, plus: l?.slice(1).map(([name, blob]) => ({ name, blob })), via: relay.via }) }
    catch (e) { console.warn('suite', e); throw Error(t('Ce fichier est trop lourd pour passer d’un outil à l’autre. Téléchargez-le.', 'This file is too heavy to move between tools. Download it.')) }
    d.close(); location.assign(`${url(tool(s), L)}?open=${encodeURIComponent(id)}`);
  }).run();
  const isZip = blob.type === 'application/zip', why = WHY(), end = f => async () => { d.close(); await f() };
  const d = h('dialog.keep.suite', { 'aria-label': t('Continuer avec ce fichier', 'Continue with this file') }, h('div.keepin',
    h('div.row', h('h2', t('Et ensuite ?', 'What next?')), ibtn(I.x, t('Fermer', 'Close'), () => d.close())),
    h('p', h('b', l ? t(`${l.length} fichiers`, `${l.length} files`) : name), ` · ${size(all)}`),
    h('div.nxs', ...choices({ from: o.tool, type: first.type, size: all, pages, count: l?.length || 1, via: relay.via }).map(s => row(h('img', { src: imgSrc(s, L), alt: '', width: 72, height: 48 }), INFO[s][L * 2], why[`${o.tool}>${s}`] || INFO[s][L * 2 + 1], () => go(s))),
      !isZip && row(h('em', 'ZIP'), t('Mettre en ZIP', 'Put in a ZIP'), t('Téléchargé tout de suite, prêt à envoyer.', 'Downloaded right away, ready to send.'), end(async () => save(await zip([[name, blob]]), base(name) + '.zip', { ...o, tool: null })))),
    btn(isZip ? t('Télécharger en ZIP', 'Download as ZIP') : t('Télécharger', 'Download'), end(() => save(blob, name, o)))));
  d.onclose = () => d.remove(); document.body.append(d); d.showModal();
}
