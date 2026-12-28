/**
 * `ctx.filter` n'existe pas dans Safari, ni donc dans aucun navigateur d'iPhone : flous et effets de couleur y étaient ignorés sans erreur.
 * `drawWith` dessine une image avec un filtre CSS (blur, brightness, contrast, saturate, grayscale, sepia) partout : le filtre du navigateur s'il existe, sinon un calcul équivalent.
 */
const NATIVE = 'filter' in CanvasRenderingContext2D.prototype;
const LUM = [.2126, .7152, .0722], SEPIA = [.393, .769, .189, .349, .686, .168, .272, .534, .131];
/** Matrice 3 × 3 qui va de la couleur d'origine (`k` = 1) à la matrice `m` (`k` = 0). */
const mix = (m, k) => m.map((v, i) => v * (1 - k) + (i % 4 ? 0 : k));
const grey = k => mix([...LUM, ...LUM, ...LUM], k);
/** Lit un filtre CSS : rayon du flou, puis matrice et décalage de toutes les couleurs réunies. */
export function parseFilter(css) {
  let blur = 0, m = [1, 0, 0, 0, 1, 0, 0, 0, 1], o = [0, 0, 0], colour = false;
  for (const [, name, raw] of css.matchAll(/([a-z]+)\(([\d.]+)(?:px)?\)/g)) {
    const v = +raw; if (name === 'blur') { blur = v; continue }
    const n = { brightness: () => [v, 0, 0, 0, v, 0, 0, 0, v], contrast: () => [v, 0, 0, 0, v, 0, 0, 0, v], saturate: () => grey(v), grayscale: () => grey(1 - v), sepia: () => mix(SEPIA, 1 - v) }[name]?.(); if (!n) throw Error('filtre inconnu : ' + name);
    m = m.map((_, i) => { const r = i - i % 3, c = i % 3; return n[r] * m[c] + n[r + 1] * m[3 + c] + n[r + 2] * m[6 + c] }); const c = name === 'contrast' ? (.5 - .5 * v) * 255 : 0; o = o.map((_, i) => n[3 * i] * o[0] + n[3 * i + 1] * o[1] + n[3 * i + 2] * o[2] + c); colour = true;
  }
  return { blur, m: colour ? m : null, o };
}
/** Flou gaussien sur place, d'abord en lignes puis en colonnes. La transparence compte : une couleur invisible ne bave pas. */
function gauss(d, w, h, s) {
  const r = Math.ceil(s * 3), k = Float32Array.from({ length: 2 * r + 1 }, (_, i) => Math.exp(-((i - r) ** 2) / (2 * s * s))), sum = k.reduce((a, b) => a + b, 0), line = new Float32Array(Math.max(w, h) * 4); for (let i = 0; i < k.length; i++) k[i] /= sum;
  const pass = (n, step, at) => {
    for (let i = 0, p = at; i < n; i++, p += step) { const a = d[p + 3] / 255; line[i * 4] = d[p] * a; line[i * 4 + 1] = d[p + 1] * a; line[i * 4 + 2] = d[p + 2] * a; line[i * 4 + 3] = d[p + 3] }
    for (let i = 0, p = at; i < n; i++, p += step) { let R = 0, G = 0, B = 0, A = 0; for (let j = Math.max(0, r - i), e = Math.min(2 * r, n - 1 - i + r); j <= e; j++) { const q = (i + j - r) * 4, v = k[j]; R += line[q] * v; G += line[q + 1] * v; B += line[q + 2] * v; A += line[q + 3] * v } const u = A ? 255 / A : 0; d[p] = R * u; d[p + 1] = G * u; d[p + 2] = B * u; d[p + 3] = A }
  };
  for (let y = 0; y < h; y++) pass(w, 4, y * w * 4); for (let x = 0; x < w; x++) pass(h, w * 4, x * 4);
}
/** Au-delà de ce flou, le calcul se fait en plus petit : même résultat, bien plus vite. */
const MAX = 2;
export function drawWith(x, css, src, dx, dy, dw, dh, native = NATIVE) {
  if (native) { x.save(); x.filter = css; x.drawImage(src, dx, dy, dw, dh); x.restore(); return }
  const { blur, m, o } = parseFilter(css), q = blur > MAX ? MAX / blur : 1, pad = Math.ceil(blur * 3), w = Math.max(1, Math.round((dw + 2 * pad) * q)), h = Math.max(1, Math.round((dh + 2 * pad) * q)), c = document.createElement('canvas'); c.width = w; c.height = h;
  const y = c.getContext('2d', { willReadFrequently: true }), kx = w / (dw + 2 * pad), ky = h / (dh + 2 * pad); y.imageSmoothingQuality = 'high'; y.drawImage(src, pad * kx, pad * ky, dw * kx, dh * ky);
  const im = y.getImageData(0, 0, w, h), d = im.data;
  if (m) for (let i = 0; i < d.length; i += 4) { const r = d[i], g = d[i + 1], b = d[i + 2]; d[i] = m[0] * r + m[1] * g + m[2] * b + o[0]; d[i + 1] = m[3] * r + m[4] * g + m[5] * b + o[1]; d[i + 2] = m[6] * r + m[7] * g + m[8] * b + o[2] }
  if (blur) gauss(d, w, h, blur * q); y.putImageData(im, 0, 0);
  x.save(); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(c, dx - pad, dy - pad, dw + 2 * pad, dh + 2 * pad); x.restore(); c.width = c.height = 0; // rend la mémoire tout de suite : Safari la compte
}
