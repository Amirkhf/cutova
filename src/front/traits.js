/** Une photo en dessin au trait, sans IA : deux flous que l'on compare. Fonctions pures, testées par tests/unit/traits.test.ts. */
/** Flou proche d'un flou gaussien : trois passes de moyenne. */
export function flou(src, w, h, sigma) {
  let a = Float32Array.from(src), b = new Float32Array(w * h); const r = Math.max(1, Math.round((Math.sqrt(4 * sigma * sigma + 1) - 1) / 2));
  const passe = (s, d, n, m, pas, saut) => { for (let y = 0; y < m; y++) { const o = y * saut, at = i => s[o + (i < 0 ? 0 : i >= n ? n - 1 : i) * pas]; let t = 0; for (let i = -r; i <= r; i++) t += at(i); for (let x = 0; x < n; x++) { d[o + x * pas] = t / (2 * r + 1); t += at(x + r + 1) - at(x - r) } } };
  for (let k = 0; k < 3; k++) { passe(a, b, w, h, 1, w); passe(b, a, h, w, w, 1) }
  return a;
}
/** Efface les taches isolées de moins de `min` points : poils, grain, tissu. */
export function nettoie(d, w, h, min) {
  const vu = new Uint8Array(w * h), pile = [];
  for (let i = 0; i < d.length; i++) {
    if (vu[i] || d[i] > 250) continue; const g = [i]; vu[i] = 1; pile.push(i);
    while (pile.length) { const p = pile.pop(), x = p % w; for (const [q, ok] of [[p - 1, x > 0], [p + 1, x < w - 1], [p - w, p >= w], [p + w, p < d.length - w]]) if (ok && !vu[q] && d[q] <= 250) { vu[q] = 1; pile.push(q); g.push(q) } }
    if (g.length < min) for (const p of g) d[p] = 255;
  }
  return d;
}
/** Le contraste est lu par rapport à la lumière autour : un détail dans l'ombre compte autant qu'en plein jour.
 *  `gris` : 0 (noir) à 255. `sigma` : grosseur du trait. `force` : 0 (peu de traits) à 1 (beaucoup). Rend un dessin noir sur blanc, bords doux. */
export function traits(gris, w, h, { sigma = 2.4, force = .5 } = {}) {
  const a = flou(gris, w, h, sigma), b = flou(gris, w, h, sigma * 1.8), seuil = 6.5 - force * 6, d = new Uint8ClampedArray(w * h);
  for (let i = 0; i < d.length; i++) d[i] = 255 - 255 * Math.min(1, Math.max(0, ((b[i] - a[i]) * 200 / (b[i] + 45) - seuil) / 1.6));
  return nettoie(d, w, h, 40 * sigma * sigma);
}
