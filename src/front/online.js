/** Enregistrement en ligne et partage des nouveaux outils. Chargé seulement quand la personne le demande, ou pour ouvrir un projet en ligne. */
import { projectBar } from '../ui/cloud/project-bar.ts';
import { live } from './core.js';
import { clean } from './docs-more.js';
import { safeState } from './safe-state.js';
import './online.css';

/** `box` : place des boutons ; `root` : l'outil ; `mount(état)` : le rouvre avec un autre contenu ; `failed` : rien à montrer. */
export function online({ k, box, root, mount, failed }) {
  let ro = false;
  // Lecture seule : on voit et on télécharge, sans rien changer.
  const lock = () => { root.classList.toggle('ro', ro); for (const e of root.querySelectorAll('#cvrail,#panel,#hold,#docname,.hist')) e.inert = ro; for (const e of root.querySelector('.stg')?.children || []) e.inert = ro && !e.querySelector('.look') };
  const bar = projectBar({
    kind: 'app:' + k, param: 'online', hash: 'n', title: () => live.title?.() || '', read: () => live.read(), failed,
    write: async d => { await mount(safeState(k, d, clean)); lock() }, readonly: v => { ro = v; lock() },
  });
  live.on = () => bar.changed(); box.classList.add('onl'); box.replaceChildren(...bar.nodes); root.before(bar.banner); return bar;
}
