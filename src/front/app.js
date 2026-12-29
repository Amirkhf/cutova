import { btn, h, t, ibtn, I, fail, lab, live, relay } from './core.js';
import { L } from './chrome.js';
import { C, HOME, nm, tool } from './views.js';
import { seen } from './search.js';
import { notice } from './inapp.js';
const FAM = ['photo', 'pdf', 'docs', 'design', 'video'];
const APPS = { photo: () => import('./photo.js'), pdf: () => import('./pdf.js'), docs: () => import('./docs.js'), design: () => import('./design.js'), video: () => import('./video.js'), charts: () => import('./charts.js') };
const at = k => ({ 'add-text-to-photo': 'design', 'transparent-signature': 'photo', 'profile-photo': 'photo', 'qr-code-generator': 'charts', 'chart-maker': 'charts' })[k] || FAM[C.findIndex(c => c.g.some(g => g.slice(1).some(x => x[3] === k)))];
/** Éditeurs plein écran : ils recouvrent l'aide de la page. Un « ? » dans leur barre l'ouvre dans une fenêtre. */
function aide(host, more) {
  const top = host.querySelector('#top'); if (!top || !more || top.querySelector('#aide')) return;
  const nom = more.querySelector('summary').textContent, b = h('button', { id: 'aide', type: 'button', title: nom, 'aria-label': nom, onclick: () => {
    const d = h('dialog.t-aide', { 'aria-label': nom, onclick: e => e.target === d && d.close(), onclose: () => { more.open = false; host.append(more); d.remove(); b.focus() } }, h('button.x', { type: 'button', 'aria-label': t('Fermer', 'Close'), onclick: () => d.close() }, '×'), more);
    more.open = true; document.body.append(d); d.showModal();
  } }, '?'); top.insertBefore(b, top.querySelector('.t-on') || top.lastElementChild);
}
/** Ouvre l'outil de la page. `id` : création du Labo à reprendre ; ?modele= : modèle à poser. Titre et phrase sont déjà dans la page publiée. */
export async function open(k, id, remote) {
  const host = document.getElementById('tool'), name = nm(tool(k), L), root = h('div.tl'), box = h('div.t-on', { hidden: true });
  const words = host.querySelector('.t-head>div') || h('div', h('h1', name)), more = host.querySelector('.t-more');
  host.replaceChildren(...[h('div.w', h('div.t-head', ibtn(I.left, t('Retour', 'Back'), () => { location.href = HOME[L] + '#outils' }), words, box), notice(), root), more].filter(Boolean));
  seen(k); const doc = id ? await lab.get(id).catch(() => null) : null; let stop; relay.via = doc && doc.k !== k ? [...doc.via || [], doc.k] : [];
  try {
    const q = new URL(location.href), tpl = q.searchParams.get('modele'), run = (await APPS[at(k)]()).default[k], mount = async (doc, far) => { if (typeof stop === 'function') stop(); live.remote = !!far; live.read = null; root.replaceChildren(); stop = await run(root, { k, name, doc, tpl: far ? null : tpl }) };
    // Enregistrer et partager : le module n'est chargé qu'au premier clic, ou pour ouvrir un projet en ligne.
    const cloud = async failed => (await import('./online.js')).online({ k, box, root, failed, mount: state => mount({ state }, true) });
    if (remote) { root.append(h('p.hint', t('Ouverture du projet…', 'Opening the project…'))); box.hidden = false; await cloud(() => { box.hidden = true; root.replaceChildren(btn(t('Commencer un nouveau document', 'Start a new document'), () => location.assign(location.pathname))) }) }
    else { await mount(doc); if (live.read) { box.hidden = false; const first = i => async e => { const b = [...box.children]; b.forEach(x => x.disabled = true); try { (await cloud()).nodes[i].click() } catch (x) { b.forEach(x => x.disabled = false); fail(x) } }; box.replaceChildren(btn(t('Enregistrer en ligne', 'Save online'), first(0), '.alt'), btn(t('Partager', 'Share'), first(1), '.alt')) } }
    aide(host, more); host.dataset.ready = k; if (tpl) { q.searchParams.delete('modele'); history.replaceState(null, '', q) }
  } catch (e) { fail(e); root.replaceChildren(h('p.hint', t('Cet outil n’a pas pu se charger. Rechargez la page.', 'This tool could not load. Reload the page.'))) }
}
