/**
 * Présentation commune aux éditeurs de design : celle de l'éditeur de CV (barre du haut, outils à gauche, panneau, page au milieu,
 * réglages de l'élément choisi au-dessus de la page). Ne connaît rien du dessin : design.js remplit le panneau, la barre et les fenêtres.
 */
import { h, lang, t } from '../core.js';
import { ui } from './formes.js';
import { uiBarre } from './icones.js';
import { PASS, passLink } from '../views.js';
import './editeur.css';
import './coque.css';

const bouton = (id, icone, nom, onclick, mot) => { const b = h('button', { id, type: 'button', title: nom, 'aria-label': nom, onclick, html: ui(icone) }); if (mot) b.append(h('span', nom)); return b };

/** `onglets` : [id, nom, icône]. `ouvrir(id)` rend le contenu d'un onglet. `retour` : l'onglet a été rouvert, les réglages se ferment. */
export function coque(root, { onglets, ouvrir, annuler, retablir, zoom, retour }) {
  const logo = h('a.logo', { href: lang() ? '/en/' : '/fr/', 'aria-label': 'Cutova', html: '<svg width="28" height="28" viewBox="0 0 30 30" aria-hidden="true"><path d="M7 0h21L0 28V7a7 7 0 0 1 7-7Z" fill="currentColor"/><path d="M30 4v19a7 7 0 0 1-7 7H4Z" fill="#8f9b7e"/></svg><i>cutova</i>' });
  const nom = h('input', { id: 'docname', type: 'text', autocomplete: 'off', 'aria-label': t('Nom de la création', 'Design name') }), undo = bouton('undo', 'undo-2', t('Annuler', 'Undo'), annuler), redo = bouton('redo', 'redo-2', t('Rétablir', 'Redo'), retablir), etat = h('span', { id: 'saved', role: 'status' });
  const dl = bouton('dl', 'download', t('Télécharger', 'Download'), () => pop.hidden || pop.de !== dl ? fenetre(dl, sorties) : fermer(), true); dl.className = 'cta'; dl.setAttribute('aria-haspopup', 'true');
  const top = h('header', { id: 'top' }, logo, nom, h('div.hist', undo, redo), etat, h('span', { style: { display: 'contents' }, html: passLink(lang()) }), dl), rail = h('nav', { id: 'cvrail', 'aria-label': t('Outils', 'Tools') }), titre = h('h2'), side = h('div.scroll.side'), panel = h('section', { id: 'panel' }, titre, bouton('grab', 'x', t('Fermer le panneau', 'Close panel'), () => montrer('')), side);
  const stage = h('main.stg', { id: 'cv' }), tb = h('div', { id: 'tb', role: 'toolbar', 'aria-label': t('Réglages de l’élément', 'Item settings'), hidden: true }), pop = h('div', { id: 'pop', hidden: true }), taux = h('button', { id: 'zv', type: 'button', 'aria-label': t('Ajuster à l’écran', 'Fit to screen'), onclick: () => zoom(0) }, '100 %');
  const app = h('div.ws', { id: 'app' }, top, rail, panel, bouton('fold', 'chevron-left', t('Fermer le panneau', 'Close panel'), () => montrer(cur ? '' : der)), stage, tb, pop, h('div', { id: 'zoom' }, bouton('', 'minus', t('Réduire', 'Zoom out'), () => zoom(-1)), taux, bouton('', 'plus', t('Agrandir', 'Zoom in'), () => zoom(1))));
  const boite = h('div', { id: 'dsed' }, app), phone = () => app.clientWidth < 760, partage = document.querySelector('.t-on'), sorties = []; root.replaceChildren(boite); if (partage) top.insertBefore(partage, dl);
  rail.append(...onglets.map(([id, n, i]) => h('button', { type: 'button', 'data-v': id, onclick: () => { retour(); montrer(cur === id && phone() ? '' : id) } }, h('i', { html: uiBarre(i) + (id === 'fete' ? `<em>${PASS}</em>` : '') }), n)));

  let cur = null, der = onglets[0][0];
  const marquer = () => { app.classList.toggle('shut', !cur); for (const b of rail.children) b.setAttribute('aria-pressed', b.dataset.v === cur) };
  /** Ouvre un onglet, ou replie le panneau (''). Un onglet replié garde son contenu. */
  function montrer(id, neuf) { const meme = id === der && side.childElementCount && !neuf; cur = id; if (id) { der = id; if (!meme) { titre.textContent = onglets.find(o => o[0] === id)[1]; side.replaceChildren(...ouvrir(id)); side.scrollTop = 0 } } marquer() }

  /* fenêtre sous un bouton de la barre, ou en bas de l'écran sur téléphone */
  const fermer = () => { pop.hidden = true; pop.de = null };
  function fenetre(b, kids) {
    pop.replaceChildren(...kids); pop.hidden = false; pop.de = b; pop.style.left = pop.style.top = ''; pop.classList.toggle('dlp', b === dl); if (phone()) return;
    const r = b.getBoundingClientRect(), z = app.getBoundingClientRect(); pop.style.left = Math.max(8, Math.min(z.width - pop.offsetWidth - 16, r.left - z.left + (r.width - pop.offsetWidth) / 2)) + 'px'; pop.style.top = r.bottom - z.top + 10 + 'px';
  }
  const dehors = e => { if (!pop.hidden && !pop.contains(e.target) && !pop.de?.contains(e.target) && !e.target.closest?.('dialog,.toast,.busy')) fermer() }, echap = e => { if (e.key === 'Escape' && !pop.hidden && !document.querySelector('dialog[open]')) { const b = pop.de; fermer(); if (b?.isConnected) b.focus() } };
  document.addEventListener('pointerdown', dehors, true); addEventListener('keydown', echap);
  /* pièces de la barre de l'élément choisi : bouton à icône, bouton à mot, trait, et ouverture d'une fenêtre sous un bouton */
  const barre = {
    tool: (icone, nom, onclick, on) => h('button', { type: 'button', title: nom, 'aria-label': nom, 'aria-pressed': on == null ? null : !!on, onclick, html: /^</.test(icone) ? icone : ui(icone) }),
    mot: (nom, onclick, on) => h('button.w', { type: 'button', 'aria-pressed': on == null ? null : !!on, onclick }, nom), sep: () => h('hr'),
    bascule: kids => e => { const b = e.currentTarget; !pop.hidden && pop.de === b ? fermer() : fenetre(b, kids()) },
  };
  return {
    barre, app, stage, side, panel, tb, pop, nom, undo, redo, etat, top, dl, sorties, taux, phone, montrer, fenetre, fermer, get onglet() { return cur }, get dernier() { return der },
    /** Un onglet dont le contenu dépend de la création : à refaire s'il est ouvert, sinon à sa prochaine ouverture. */
    refaire(id) { if (der !== id) return; if (cur === id) montrer(id, true); else side.replaceChildren() },
    fin() { document.removeEventListener('pointerdown', dehors, true); removeEventListener('keydown', echap); if (partage) document.querySelector('.t-head')?.append(partage); boite.remove() },
  };
}
