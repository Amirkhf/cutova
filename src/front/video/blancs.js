/** Repère les blancs d'une vidéo avec le seul volume du son. Fonctions pures, testées par tests/unit/blancs.test.ts. */
const dB = v => 20 * Math.log10(Math.max(v, 1e-4));
/** `vol` : volume moyen de chaque tranche de `pas` secondes. Rend les passages à couper [[début, fin]].
 *  `min` : durée à partir de laquelle un silence est un blanc. `souffle` : ce qui reste de chaque côté d'une phrase. */
export function blancs(vol, pas, { min = .6, souffle = .12 } = {}) {
  const l = [...vol].map(dB), tri = [...l].sort((a, b) => a - b), bas = tri[Math.floor(tri.length * .05)], haut = tri[Math.floor(tri.length * .95)];
  // son presque constant (musique, bruit de fond seul) : on ne devine pas
  if (!(haut - bas > 10)) return [];
  const seuil = bas + (haut - bas) * .35, fin = l.length * pas, r = [];
  for (let i = 0, a = -1; i <= l.length; i++) {
    if (i < l.length && l[i] < seuil) { if (a < 0) a = i; continue }
    if (a >= 0) { const d = a * pas, e = i * pas, x = d > 0 ? d + souffle : 0, y = i < l.length ? e - souffle : fin; if (e - d >= min - 1e-6 && y - x > .05) r.push([x, y]) }
    a = -1;
  }
  return r;
}
/** Ce qui reste d'une vidéo de `d` secondes une fois les passages `l` enlevés. */
export function restes(l, d) {
  const r = []; let at = 0;
  for (const [a, b] of l) { if (a - at > .05) r.push([at, a]); at = b }
  if (d - at > .05) r.push([at, d]);
  return r;
}
