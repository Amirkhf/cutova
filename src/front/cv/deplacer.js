/** Déplacer un texte ou un bloc sur la page, à la souris ou au doigt : partagé par l'éditeur de CV, de lettre et de facture, et par le rapport. */
import { PH, PW } from './rendu.js';

/** Suit le pointeur jusqu'au relâchement. `bouge(ev)` commence après `seuil` pixels ; `fin(a-t-on bougé)` arrive toujours. */
export function suivre(ev, seuil, bouge, fin) {
  const x0 = ev.clientX, y0 = ev.clientY; let on = false;
  const move = m => { if (!on && Math.hypot(m.clientX - x0, m.clientY - y0) < seuil) return; on = true; m.preventDefault(); getSelection().removeAllRanges(); bouge(m) };
  const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); fin(on) };
  addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
}

/**
 * Déplace librement `n`. `pose(x, y)` le montre en route et `fin(x, y)` garde la place, en pixels de page depuis le départ.
 * `sinon` : simple appui, sans déplacement.
 * Le milieu de l'élément reste sur les pages, et il s'accroche au milieu de la feuille.
 */
export function tirer(ev, { sheet, n, k, seuil = 6, pages = 1, debut, pose, fin, apres, sinon }) {
  const x0 = ev.clientX, y0 = ev.clientY, R = n.getBoundingClientRect(), P = sheet.getBoundingClientRect(), cx = (R.left + R.width / 2 - P.left) / k, cy = (R.top + R.height / 2 - P.top) / k, entre = (v, a, b) => Math.min(b, Math.max(a, v)); let x = 0, y = 0, on = false;
  suivre(ev, seuil, m => {
    if (!on) { on = true; document.activeElement?.blur?.(); sheet.classList.add('drag'); debut?.() }
    x = entre((m.clientX - x0) / k, 8 - cx, PW - 8 - cx); y = entre((m.clientY - y0) / k, 8 - cy, pages * PH - 8 - cy);
    const mid = Math.abs(cx + x - PW / 2) < 7; if (mid) x = PW / 2 - cx; sheet.classList.toggle('mid', mid); pose(x, y);
  }, bouge => { sheet.classList.remove('mid', 'drag'); apres?.(); if (bouge) fin(x, y); else sinon?.() });
}

/** Met la poignée à gauche de `n`, ou au-dessus quand il touche le bord de la feuille. */
export function poignee(p, sheet, n, k) {
  p.hidden = !n; if (!n) return; const R = n.getBoundingClientRect(), P = sheet.getBoundingClientRect(), t = 30 / k, x = (R.left - P.left) / k - t - 8 / k, y = (R.top - P.top) / k;
  p.style.translate = ''; p.style.left = Math.max(2, x) + 'px'; p.style.top = (x < 2 ? Math.max(2, y - t - 6 / k) : y) + 'px';
}
