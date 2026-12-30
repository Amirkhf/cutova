/** Dépôt d'un fichier dans le volet du menu : le fichier d'abord, l'outil ensuite. Rien n'est envoyé : il passe par la base locale (`lab`). */
import { C, tool, url } from './views.js';
import { avec, DEPOT } from './menu.js';
import { track } from '../core/analytics/analytics.ts';

/** Famille d'un fichier : une image va dans Photo, sauf si on l'a déposée dans PDF. */
export const famille = (type, k) => type === 'application/pdf' ? 1 : type.startsWith('video/') ? 4 : type.startsWith('image/') ? (k === 1 ? 1 : 0) : -1;
const PDF_IMAGE = ['jpg-to-pdf', 'merge-pdf'], PLUSIEURS = ['compress-image', 'convert-image', 'remove-background', 'coloring-page', 'jpg-to-pdf', 'merge-pdf'];
/** Outils qui prennent ces fichiers. */
export const outils = (k, type, n) => C[k].g.flatMap(g => g.slice(1)).map(x => x[3]).filter(s => s !== 'teleprompter' && (k !== 1 || (type === 'application/pdf' ? s !== 'jpg-to-pdf' : PDF_IMAGE.includes(s))) && (n < 2 || PLUSIEURS.includes(s)));

/** `retour` : redessine le volet de la famille. */
export function depot(root, k, L, retour) {
  const z = root.querySelector('.vo-d'); if (!z) return;
  const prendre = async l => {
    const { size, toast, lab } = await import('./core.js'), f0 = l[0], f = f0 && famille(f0.type, k), memes = l.filter(x => famille(x.type, k) === f);
    if (!f0) return; if (f < 0) return toast(L ? 'This file type does not fit here.' : 'Ce type de fichier ne va pas ici.');
    const noms = outils(f, f0.type, memes.length); if (!noms.length) return prendre([f0]);
    root.innerHTML = avec(f, L, '', noms); root.querySelector('.vo-f').textContent = `${memes.length > 1 ? `${memes.length} ${L ? 'files' : 'fichiers'}` : f0.name}, ${size(memes.reduce((a, x) => a + x.size, 0))}`;
    root.querySelector('[data-non]').onclick = retour; root.querySelector('.vo-l button').focus({ preventScroll: true });
    root.querySelector('.vo-l').onclick = async e => {
      const b = e.target.closest('[data-s]'); if (!b) return; const s = b.dataset.s, id = crypto.randomUUID(); root.querySelectorAll('button').forEach(x => x.disabled = true);
      try { await lab.hand({ id, tool: s, name: f0.name, blob: f0, plus: memes.slice(1).map(x => ({ name: x.name, blob: x })) }); track({ type: 'tool_used', tool: s }); location.assign(`${url(tool(s), L)}?open=${encodeURIComponent(id)}`) }
      catch (x) { console.warn('volet', x); root.querySelectorAll('button').forEach(x => x.disabled = false); toast(L ? 'This file is too heavy. Open the tool, then drop it there.' : 'Ce fichier est trop lourd. Ouvrez l’outil, puis déposez-le dedans.') }
    };
  };
  z.querySelector('button').onclick = async () => { const { pick } = await import('./core.js'); prendre(await pick(DEPOT[k][0], true)) };
  root.ondragover = e => { e.preventDefault(); z.classList.add('over') }; root.ondragleave = e => { if (!root.contains(e.relatedTarget)) z.classList.remove('over') };
  root.ondrop = e => { e.preventDefault(); e.stopPropagation(); z.classList.remove('over'); prendre([...e.dataTransfer.files]) };
}
