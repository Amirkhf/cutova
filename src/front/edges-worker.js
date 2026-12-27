// Bords d'un sujet détouré : couleur du sujet propagée dans les pixels à demi transparents, pour ne pas garder l'ancien fond ; et cadre du sujet.
/* flou de boîte séparable */
function box(s, w, h, r) {
  const a = new Float32Array(s.length), o = new Float32Array(s.length), n = 2 * r + 1;
  for (let y = 0; y < h; y++) { let v = 0, i = y * w; for (let x = -r; x <= r; x++)v += s[i + Math.min(w - 1, Math.max(0, x))]; for (let x = 0; x < w; x++) { a[i + x] = v / n; v += s[i + Math.min(w - 1, x + r + 1)] - s[i + Math.max(0, x - r)] } }
  for (let x = 0; x < w; x++) { let v = 0; for (let y = -r; y <= r; y++)v += a[Math.min(h - 1, Math.max(0, y)) * w + x]; for (let y = 0; y < h; y++) { o[y * w + x] = v / n; v += a[Math.min(h - 1, y + r + 1) * w + x] - a[Math.max(0, y - r) * w + x] } }
  return o;
}
onmessage = ({ data: { w, h, px, a: alpha } }) => {
  const src = new Uint8ClampedArray(px), al = new Uint8ClampedArray(alpha), n = w * h, a = new Float32Array(n), fg = new Uint8ClampedArray(n * 4), R = Math.max(3, Math.round(Math.max(w, h) / 110)); let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let i = 0; i < n; i++) { const v = a[i] = al[i * 4 + 3] / 255; if (v > .4) { const x = i % w, y = i / w | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y } }
  const wt = new Float32Array(n), ch = [0, 1, 2].map(() => new Float32Array(n)); for (let i = 0; i < n; i++) { const u = a[i] > .93 ? 1 : 0; wt[i] = u; for (let j = 0; j < 3; j++)ch[j][i] = src[i * 4 + j] * u }
  const bw = box(wt, w, h, R), bc = ch.map(c => box(c, w, h, R)); for (let i = 0; i < n; i++) { const v = a[i]; if (v > .01 && v < .95 && bw[i] > .01) { for (let j = 0; j < 3; j++)fg[i * 4 + j] = bc[j][i] / bw[i]; fg[i * 4 + 3] = (1 - v) * 215 } }
  postMessage({ fg: fg.buffer, box: x1 > x0 ? { x: x0 / w, y: y0 / h, w: (x1 - x0) / w, h: (y1 - y0) / h } : { x: 0, y: 0, w: 1, h: 1 } }, [fg.buffer]);
};
