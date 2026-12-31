/** Neuf décors dessinés sur l'appareil, et l'objet détouré posé dedans. Mesures en `u` : 1/900 du petit côté de l'image. */
import { drawWith } from '../canvas-filter.js';
import { canvas, clamp, fit, toCanvas } from '../core.js';

const PIC = '/app/samples/bg-bokeh.webp';
let bokeh;
/** À attendre avant de dessiner : la seule photo utilisée (« Soir en ville »). */
export const ready = () => bokeh ||= fetch(PIC).then(r => { if (!r.ok) throw Error('décor'); return r.blob() }).then(b => toCanvas(b, 900)).catch(e => { bokeh = null; throw e });

/** Le détourage hésite parfois : logo blanc à moitié transparent, lignes du sol à peine visibles. Ici, c'est l'objet ou ce ne l'est pas. */
const firm = v => clamp((v - 62) / 58, 0, 1);
/** Objet nettoyé et recadré, sa place, et les bords de la photo qu'il touche. null : rien de détouré.
 *  `photo` : la photo de départ, de même taille. Elle donne les vraies couleurs du cœur de l'objet, que le détourage retouche là où il doute. */
export function measure(src, photo) {
  const lo = fit(src, 600), { width: W, height: H } = lo, q = src.width / W, a = lo.getContext('2d').getImageData(0, 0, W, H).data, n = W * H, on = new Uint8Array(n), far = new Uint8Array(n).fill(9);
  // cœur de l'objet : loin de tout pixel vraiment vide, donc plein même si le détourage doute
  for (let i = 0; i < n; i++) { if (a[i * 4 + 3] > 88) on[i] = 1; if (a[i * 4 + 3] < 60) far[i] = 0 }
  for (let i = 0; i < n; i++) { if (i % W) far[i] = Math.min(far[i], far[i - 1] + 1); if (i >= W) far[i] = Math.min(far[i], far[i - W] + 1) } for (let i = n; i--;) { if (i % W < W - 1) far[i] = Math.min(far[i], far[i + 1] + 1); if (i < n - W) far[i] = Math.min(far[i], far[i + W] + 1) }
  // morceaux séparés : les miettes sont retirées
  const id = new Int32Array(n), area = [0], todo = []; for (let i = 0; i < n; i++) if (on[i] && !id[i]) { const k = area.push(0) - 1; todo.push(i); id[i] = k; while (todo.length) { const j = todo.pop(), x = j % W; area[k]++; for (const g of [x && j - 1, x < W - 1 && j + 1, j - W, j + W]) if (g > 0 && g < n && on[g] && !id[g]) { id[g] = k; todo.push(g) } } }
  const most = Math.max(...area); if (most < n / 1500) return null;
  const cols = new Uint32Array(W), rows = new Uint32Array(H), core = canvas(W, H), keep = canvas(W, H), ci = new ImageData(W, H), ki = new ImageData(W, H);
  for (let i = 0; i < n; i++) { if (far[i] > 4) ci.data[i * 4 + 3] = 255; if (id[i] && area[id[i]] > most * .008) { cols[i % W]++; rows[i / W | 0]++; for (let y = -3; y < 4; y++) for (let x = -3; x < 4; x++) { const X = i % W + x, j = i + y * W + x; if (X >= 0 && X < W && j >= 0 && j < n) ki.data[j * 4 + 3] = 255 } } }
  core.getContext('2d').putImageData(ci, 0, 0); keep.getContext('2d').putImageData(ki, 0, 0);
  const L = cols.findIndex(Boolean), T = rows.findIndex(Boolean), R = cols.findLastIndex(Boolean) + 1, B = rows.findLastIndex(Boolean) + 1, edge = (l, i, m) => i.some(j => l[j] > .03 * m); // un bord effleuré ne compte pas
  // recadré avant d'être réduit : l'objet garde tous ses pixels utiles
  const ox = Math.max(0, L - 4) * q, oy = Math.max(0, T - 4) * q, ow = Math.min(src.width, (R + 4) * q) - ox, oh = Math.min(src.height, (B + 4) * q) - oy, k = Math.min(1, 2000 / Math.max(ow, oh)), cut = canvas(ow * k, oh * k), { width: w, height: h } = cut;
  const lay = (c, z) => { const o = canvas(w, h), x = o.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(c, ox / z, oy / z, ow / z, oh / z, 0, 0, w, h); return x.getImageData(0, 0, w, h) };
  const im = lay(src, 1), d = im.data, c1 = lay(core, q).data, k1 = lay(keep, q).data, p1 = photo && lay(photo, 1).data, x = cut.getContext('2d', { willReadFrequently: true }); for (let i = 3; i < d.length; i += 4) { const c = d[i] > 60 ? c1[i] / 255 : 0; if (p1 && c && d[i] < 250) for (let j = i - 3; j < i; j++) d[j] += (p1[j] - d[j]) * c; d[i] = Math.max(firm(d[i]), c) * k1[i] } x.putImageData(im, 0, 0);
  // bords rentrés d'un cheveu : pas de liseré de l'ancien fond
  const soft = canvas(w, h), y = soft.getContext('2d', { willReadFrequently: true }); drawWith(y, `blur(${Math.max(1, Math.max(w, h) / 700)}px)`, cut, 0, 0, w, h); const s = y.getImageData(0, 0, w, h).data; for (let i = 3; i < d.length; i += 4) d[i] *= clamp((s[i] / 255 - .3) / .5, 0, 1); x.putImageData(im, 0, 0);
  // bas de l'objet, colonne par colonne : c'est lui qui pose l'ombre au sol
  const low = Array.from({ length: R - L }, (_, i) => { let v = B; while (v > T && !on[(v - 1) * W + L + i]) v--; return v > T ? (B - v) / (B - T) : 1 });
  return { cut, low, x: (L * q - ox) * k, y: (T * q - oy) * k, w: (R - L) * q * k, h: (B - T) * q * k, touch: { l: L < 3 && edge(cols, [1, 2], H), r: R > W - 3 && edge(cols, [W - 2, W - 3], H), t: T < 3 && edge(rows, [1, 2], W), b: B > H - 3 && edge(rows, [H - 2, H - 3], W) } };
}

/** Vrai si le haut du détourage a beaucoup de couleurs de peau, comme un portrait. Un simple indice, calculé sur l'appareil : il ne reconnaît personne. */
export function personne(cut) {
  const c = fit(cut, 160), { width: W, height: H } = c, d = c.getContext('2d').getImageData(0, 0, W, H).data; let n = 0, k = 0;
  for (let i = 0; i < W * H * .5; i++) { const [r, g, b, a] = d.subarray(i * 4, i * 4 + 4); if (a < 200) continue; n++; const u = 128 - .169 * r - .331 * g + .5 * b, v = 128 + .5 * r - .419 * g - .081 * b; if (r > g && g > b && r - b > 18 && r > 60 && u > 85 && u < 127 && v > 135 && v < 172) k++ }
  return n > 0 && k / n > .3;
}

/** Cadre de l'objet dans une image W × H : jamais déformé, et un bord touché dans la photo le reste. */
export function place({ x, y, w, h, touch: { l, r, t, b } }, W, H) {
  const wide = l && r, tall = t && b; let k = Math.min((l || r ? .92 : t ? .88 : .8) * W / w, (t ? .8 : b ? .88 : .74) * H / h);
  if (wide) k = Math.max(tall ? 0 : k, W / w); if (tall) k = Math.max(k, H / h); if (wide && tall) k = Math.max(W / w, H / h);
  const over = Math.min(W, H) * .004, ow = w * k, oh = h * k;
  const X = wide || !l && !r ? (W - ow) / 2 : l ? -over : W - ow + over, base = tall ? (H + oh) / 2 : t ? oh - over : b ? H + over : Math.min(.86 * H, .6 * H + oh / 2);
  return { k, X: X - x * k, Y: base - oh - y * k, left: X, w: ow, h: oh, base, sunk: b, u: Math.min(W, H) / 900, hy: b ? .74 * H : Math.max(.2 * H, base - .2 * H) };
}

const grad = (x, y0, y1, ...c) => { const g = x.createLinearGradient(0, y0, 0, y1); c.forEach((v, i) => g.addColorStop(i / (c.length - 1), v)); return g };
const glow = (x, W, H, cx, cy, r, c, c0 = c.slice(0, 7) + '00') => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, c); g.addColorStop(1, c0); x.fillStyle = g; x.fillRect(0, 0, W, H) };
const quad = (x, p) => { x.beginPath(); p.forEach((q, i) => i ? x.lineTo(...q) : x.moveTo(...q)); x.closePath(); x.fill() };
/** Dessine dans une toile à part, plus grande que l'image pour que les bords ne pâlissent pas, puis la pose floue. */
const blurred = (x, W, H, r, draw, alpha = 1) => { const p = 3 * r, m = canvas(W / 2 + p, H / 2 + p), y = m.getContext('2d'); y.scale(m.width / (W + 2 * p), m.height / (H + 2 * p)); y.translate(p, p); draw(y); x.save(); x.globalAlpha = alpha; drawWith(x, `blur(${r}px)`, m, -p, -p, W + 2 * p, H + 2 * p); x.restore(); m.width = 0 };
/** Mur et sol d'un seul tenant, comme un fond de studio en papier. */
const cove = (x, W, H, hy, u, wall, floor) => { x.fillStyle = grad(x, 0, hy, ...wall); x.fillRect(0, 0, W, H); const m = canvas(4, H), y = m.getContext('2d'); y.fillStyle = grad(y, hy, H, ...floor); y.fillRect(0, 0, 4, H); y.globalCompositeOperation = 'destination-in'; y.fillStyle = grad(y, hy - 60 * u, hy + 70 * u, '#0000', '#000'); y.fillRect(0, 0, 4, H); x.drawImage(m, 0, 0, W, H) };

/** Lames de parquet, vues de dessus. Même tirage à chaque fois. */
let planks;
function wood() {
  if (planks) return planks; let s = 7; const rnd = (a, b) => a + (b - a) * ((s = s * 16807 % 2147483647) / 2147483647), N = 14, P = 96, L = 1600, c = planks = canvas(N * P, L), x = c.getContext('2d');
  for (let i = 0; i < N; i++) for (let y = -rnd(100, 700); y < L;) {
    const len = rnd(620, 980), b = rnd(-13, 13), rgb = (d, a = 1) => `rgba(${187 + b + d | 0},${143 + b * .9 + d | 0},${101 + b * .8 + d | 0},${a})`, X = i * P; x.save(); x.beginPath(); x.rect(X, y, P, len); x.clip(); x.fillStyle = rgb(0); x.fillRect(X, y, P, len);
    for (let j = 0; j < 34; j++) { const p = X + rnd(0, P), w = rnd(-7, 7); x.strokeStyle = rgb(rnd(-34, 16), rnd(.15, .5)); x.lineWidth = rnd(.6, 3.4); x.beginPath(); x.moveTo(p, y); x.bezierCurveTo(p + w, y + len * .3, p - w, y + len * .7, p + rnd(-4, 4), y + len); x.stroke() }
    if (rnd(0, 1) > .6) { const cx = X + rnd(24, P - 24), cy = y + rnd(90, len - 90); for (let j = 5; j; j--) { x.strokeStyle = rgb(-40, .3); x.lineWidth = 2; x.beginPath(); x.ellipse(cx, cy, j * 3.4, j * 13, 0, 0, 7); x.stroke() } x.fillStyle = rgb(-62, .55); x.beginPath(); x.ellipse(cx, cy, 4, 10, 0, 0, 7); x.fill() }
    x.restore(); x.fillStyle = '#4b2f1a'; x.fillRect(X, y, 2, len); x.fillStyle = '#4b2f1acc'; x.fillRect(X, y, P, 4); x.fillStyle = '#fff2'; x.fillRect(X + 2, y, 1.5, len); y += len;
  }
  return c;
}

/** Chaque décor : fond, teinte de l'ombre, force de l'ombre, ombre portée de côté. */
const DRAW = {
  studio: { ink: '#23211d', k: .8, bg(x, W, H, { hy, u, left, w, base }) {
    cove(x, W, H, hy, u, ['#f3f3f1', '#e7e7e3'], ['#ecece9', '#ffffff']); glow(x, W, H, left + w / 2, hy - 120 * u, 620 * u, '#ffffffe0');
  } },
  sauge: { ink: '#1f2a14', k: .95, bg(x, W, H, { hy, u, left, w }) {
    cove(x, W, H, hy, u, ['#98a585', '#838f70'], ['#93a07f', '#b9c4a6']);
    // arche ton sur ton, derrière l'objet
    const cx = clamp(left + w / 2, W * .3, W * .7), r = 300 * u, top = Math.max(hy - 640 * u, -r);
    x.save(); x.fillStyle = grad(x, top, hy, '#b3bfa0', '#9eab89'); x.shadowColor = '#2c371d66'; x.shadowBlur = 22 * u; x.shadowOffsetX = 5 * u; x.beginPath(); x.arc(cx, top + r, r, Math.PI, 0); x.lineTo(cx + r, hy); x.lineTo(cx - r, hy); x.closePath(); x.fill(); x.restore();
    x.fillStyle = grad(x, hy, H, '#8c9978', '#b9c4a6'); x.fillRect(0, hy, W, H - hy); blurred(x, W, H, 10 * u, y => { y.fillStyle = '#3c472b'; y.fillRect(-W, hy - 2 * u, 3 * W, 7 * u) }, .5); glow(x, W, H, W * .15, 0, 900 * u, '#f3f6e238');
  } },
  soleil: { ink: '#7c3a1c', k: .75, sun: 1, bg(x, W, H, { hy, u }) {
    x.fillStyle = grad(x, 0, hy, '#e3b18f', '#d99f79'); x.fillRect(0, 0, W, hy); x.fillStyle = grad(x, hy, H, '#d8a07a', '#e8bd98'); x.fillRect(0, hy, W, H - hy);
    blurred(x, W, H, 8 * u, y => { y.fillStyle = '#8a4a28'; y.fillRect(-W, hy - 2 * u, 3 * W, 6 * u) }, .5);
    // soleil à travers une fenêtre : carreaux sur le mur, puis allongés sur le sol
    const pw = 175 * u, gap = 20 * u, x0 = W / 2 - 400 * u, ph = 230 * u;
    blurred(x, W, H, 5 * u, y => { y.fillStyle = '#ffe9c6'; for (let i = 0; i < 4; i++) for (let j = -3; j < 5; j++) { const X = x0 + i * (pw + gap), a = hy - (j + 1) * (ph + gap), b = Math.min(hy, a + ph), sk = v => (v - hy) * .34; if (b > a && b > 0 && a < hy) quad(y, [[X + sk(a), a], [X + pw + sk(a), a], [X + pw + sk(b), b], [X + sk(b), b]]) } }, .72);
    blurred(x, W, H, 8 * u, y => { y.fillStyle = '#ffedcf'; for (let i = 0; i < 4; i++) { const X = x0 + i * (pw + gap), e = H + 40 * u, sk = v => (v - hy) * 1.05, z = v => 1 + (v - hy) / H * .6; quad(y, [[X, hy], [X + pw, hy], [X + pw * z(e) + sk(e), e], [X + sk(e), e]]) } }, .78);
    glow(x, W, H, 0, 0, 1100 * u, '#fff1d440');
  } },
  parquet: { ink: '#2a160a', k: 1, bg(x, W, H, { hy, u }) {
    x.fillStyle = grad(x, 0, hy, '#efebe2', '#ddd7ca'); x.fillRect(0, 0, W, hy); glow(x, W, H, W * .2, hy * .2, 800 * u, '#ffffff80');
    // chaque ligne du sol prend une bande du bois : plus elle est loin, plus la bande est large et haute
    const tex = wood(), D = 330 * u, n = Math.ceil(H - hy) + 1, y0 = Math.floor(hy), mid = tex.width / 2; x.imageSmoothingQuality = 'high';
    for (let i = 0; i < n; i++) { const far = D / (D + i), next = D / (D + i + 1), sw = Math.min(tex.width, W / u * 1.5 * far * .92), v = (1 - far) * 2100 % 1500; x.drawImage(tex, mid - sw / 2, v, sw, Math.max(1, (far - next) * 2100), 0, y0 + i, W, 1.5) }
    x.fillStyle = grad(x, hy, H, '#3a1f0c59', '#3a1f0c14', '#fff0d912'); x.fillRect(0, hy, W, H - hy); glow(x, W, H, W * .2, hy + (H - hy) * .3, 560 * u, '#fff3dd4d');
    // plinthe
    const p = 46 * u; x.fillStyle = grad(x, hy - p, hy, '#fbfaf6', '#efece4'); x.fillRect(0, hy - p, W, p); x.fillStyle = '#b9b2a2'; x.fillRect(0, hy - p - 1.5 * u, W, 1.5 * u); x.fillStyle = '#d8d3c7'; x.fillRect(0, hy - p + 9 * u, W, 1.2 * u); blurred(x, W, H, 7 * u, y => { y.fillStyle = '#2a160a'; y.fillRect(-W, hy, 3 * W, 9 * u) }, .75);
  } },
  marbre: { ink: '#2b2a2c', k: .9, bg(x, W, H, { hy, u }) {
    x.fillStyle = grad(x, 0, hy, '#e6e2db', '#d5cfc5'); x.fillRect(0, 0, W, hy); glow(x, W, H, W * .75, hy * .15, 900 * u, '#ffffff8c');
    x.fillStyle = grad(x, hy, H, '#e2e1e0', '#f7f7f6'); x.fillRect(0, hy, W, H - hy);
    // veines : trois grandes, en biais et continues, avec quelques fines qui s'en détachent ; même tirage à chaque fois
    let s = 5; const rnd = (a, b) => a + (b - a) * ((s = s * 16807 % 2147483647) / 2147483647), L = [], h = H - hy;
    for (const [a, g] of [[-.25, 1], [.22, .7], [.7, .85]]) { const P = [[a * W, hy - 4]]; for (let i = 1; i <= 9; i++) P.push([a * W + (i / 9) * W * .55 + rnd(-26, 26) * u, hy + h * i / 9 + rnd(-8, 8) * u]); L.push([P, g]); for (const i of [2, 5, 7]) { const [X, Y] = P[i], d = rnd(-1, 1) > 0 ? 1 : -.6, B = [[X, Y]]; for (let k = 1; k <= 4; k++) B.push([X + d * k * 62 * u + rnd(-14, 14) * u, Y + k * 17 * u + rnd(-9, 9) * u]); L.push([B, .4 * g]) } }
    const trace = (y, l, e) => { y.strokeStyle = '#6b6e76'; y.lineCap = y.lineJoin = 'round'; for (const [P, g] of L) { y.globalAlpha = g * e; y.lineWidth = l * g * u; y.beginPath(); y.moveTo(...P[0]); for (let i = 1; i < P.length - 1; i++) y.quadraticCurveTo(...P[i], (P[i][0] + P[i + 1][0]) / 2, (P[i][1] + P[i + 1][1]) / 2); y.lineTo(...P.at(-1)); y.stroke() } };
    x.save(); x.beginPath(); x.rect(0, hy, W, h); x.clip(); blurred(x, W, H, 16 * u, y => trace(y, 34, .3)); blurred(x, W, H, 1.6 * u, y => trace(y, 3.4, .5)); x.restore();
    blurred(x, W, H, 6 * u, y => { y.fillStyle = '#55504a'; y.fillRect(-W, hy - 2 * u, 3 * W, 5 * u) }, .45);
  } },
  rose: { ink: '#7a2f3a', k: .8, bg(x, W, H, { hy, u, left, w, base }) {
    cove(x, W, H, hy, u, ['#f3c6c4', '#eab0ae'], ['#eeb9b6', '#f8d9d5']); const cx = clamp(left + w / 2, W * .3, W * .7);
    // un grand soleil de papier, derrière l'objet
    x.save(); x.fillStyle = grad(x, hy - 700 * u, hy, '#f9ddd8', '#f3c3bf'); x.shadowColor = '#8c3f4640'; x.shadowBlur = 30 * u; x.shadowOffsetY = 8 * u; x.beginPath(); x.arc(cx, Math.min(hy - 230 * u, base - 420 * u), 310 * u, 0, 7); x.fill(); x.restore(); glow(x, W, H, 0, 0, 900 * u, '#fff6f04d');
  } },
  feuillage: { ink: '#4a4030', k: .8, bg(x, W, H, { hy, u }) {
    cove(x, W, H, hy, u, ['#f1e9da', '#e5dac6'], ['#e8decb', '#f6efe2']);
    // ombre de palmes sur le mur : le soleil passe derrière une plante
    const palme = (y, X, Y, L, a) => { y.save(); y.translate(X, Y); y.rotate(a); for (let i = 0; i < 17; i++) { const q = i / 16, l = L * .5 * Math.sin(Math.PI * (.12 + q * .8)); for (const s of [-1, 1]) { y.save(); y.translate(q * L, 0); y.rotate(s * (1.05 - q * .55)); y.beginPath(); y.moveTo(0, 0); y.quadraticCurveTo(l * .5, -s * l * .1 - 13 * u, l, 0); y.quadraticCurveTo(l * .5, -s * l * .1 + 13 * u, 0, 0); y.fill(); y.restore() } } y.fillRect(0, -2 * u, L, 4 * u); y.restore() };
    blurred(x, W, H, 9 * u, y => { y.fillStyle = '#6e5f45'; palme(y, -60 * u, hy - 330 * u, 780 * u, -.5); palme(y, -90 * u, hy - 120 * u, 640 * u, -.12); palme(y, W + 60 * u, hy - 760 * u, 760 * u, 2.5) }, .33); glow(x, W, H, W, 0, 1000 * u, '#fffaf066');
  } },
  beton: { ink: '#0d0e10', k: 1.05, bg(x, W, H, { hy, u }) {
    x.fillStyle = grad(x, 0, hy, '#777a7c', '#8d9091'); x.fillRect(0, 0, W, hy); x.fillStyle = grad(x, hy, H, '#5e6163', '#8b8e8f'); x.fillRect(0, hy, W, H - hy);
    let s = 5; const rnd = (a, b) => a + (b - a) * ((s = s * 16807 % 2147483647) / 2147483647); blurred(x, W, H, 60 * u, y => { for (let i = 0; i < 46; i++) { y.fillStyle = i % 2 ? '#ffffff' : '#25282a'; y.globalAlpha = rnd(.02, .09); y.beginPath(); y.ellipse(rnd(0, W), rnd(0, H), rnd(120, 420) * u, rnd(60, 200) * u, rnd(0, 3), 0, 7); y.fill() } });
    // rayon de lumière en biais, et les trous de coffrage
    blurred(x, W, H, 22 * u, y => { y.fillStyle = '#fff4df'; quad(y, [[W * .1, -20], [W * .62, -20], [W * .98, H], [W * .3, H]]) }, .3); for (const X of [.14, .86]) for (const Y of [.2, .62]) { x.fillStyle = '#4a4d4f'; x.beginPath(); x.arc(W * X, hy * Y, 9 * u, 0, 7); x.fill(); x.fillStyle = '#a5a8a9'; x.beginPath(); x.arc(W * X + 1.5 * u, hy * Y + 2.5 * u, 7.5 * u, 0, 7); x.fill(); x.fillStyle = '#5c5f61'; x.beginPath(); x.arc(W * X, hy * Y, 6.5 * u, 0, 7); x.fill() }
    blurred(x, W, H, 8 * u, y => { y.fillStyle = '#17191b'; y.fillRect(-W, hy - 2 * u, 3 * W, 8 * u) }, .6);
  } },
  ville: { ink: '#050507', k: 1.15, bg(x, W, H, { hy, u }, pic) {
    const q = Math.max(W * 1.1 / pic.width, hy * 1.08 / pic.height), w = pic.width * q, h = pic.height * q, X = (W - w) * .62, Y = hy - h;
    x.fillStyle = '#17151a'; x.fillRect(0, 0, W, H); drawWith(x, `blur(${7 * u}px)`, pic, X, Y + h * .06, w, h);
    // table sombre qui renvoie les lumières
    const m = canvas(W / 2, (H - hy) / 2), y = m.getContext('2d'), z = m.width / W; y.fillStyle = grad(y, 0, m.height, '#2a2830', '#47444e'); y.fillRect(0, 0, m.width, m.height); y.globalAlpha = .55; y.globalCompositeOperation = 'screen'; y.save(); y.scale(1, -1); drawWith(y, `blur(${17 * u * z}px)`, pic, X * z, -h * z * .72, w * z, h * z * .78); y.restore();
    const f = canvas(m.width, m.height), g = f.getContext('2d'); g.fillStyle = grad(g, 0, 26 * u * z, '#0000', '#000'); g.fillRect(0, 0, f.width, f.height); g.globalCompositeOperation = 'source-in'; g.drawImage(m, 0, 0); x.fillStyle = '#201e25'; x.save(); x.globalAlpha = .35; x.fillRect(0, hy, W, H - hy); x.restore(); x.drawImage(f, 0, hy, W, H - hy); glow(x, W, H, W / 2, H, 760 * u, '#ffd9a81f');
  } },
};
export const DECORS = Object.keys(DRAW);

/** Ombre au sol : un trait sombre au contact, une nappe plus large, et l'ombre portée du soleil. */
function shadow(x, W, H, m, p, { ink, k, sun }) {
  const { u, base, left, w, h } = p, s = canvas(W / 2, H / 2), y = s.getContext('2d'), z = s.width / W; y.drawImage(m.cut, p.X * z, p.Y * z, m.cut.width * p.k * z, m.cut.height * p.k * z); y.globalCompositeOperation = 'source-in'; y.fillStyle = ink; y.fillRect(0, 0, s.width, s.height);
  const lay = (blur, a, dx, dy, dw, dh, src = s) => { x.save(); x.globalAlpha = Math.min(1, a * k); drawWith(x, `blur(${blur * u}px)`, src, dx, dy, dw, dh); x.restore() };
  // buste ou objet coupé en bas : pas de sol visible, seulement un peu d'ombre sur le mur
  if (p.sunk) return lay(34, .28, 14 * u, 12 * u, W, H);
  if (sun) { const c = canvas(W / 2, H / 2), g = c.getContext('2d'), b = base * z; g.setTransform(1, 0, -.62, .3, .62 * b, .7 * b); g.drawImage(s, 0, 0); lay(9, .5, 0, 0, W, H, c) }
  const foot = Math.min(h * .42, 330 * u), low = canvas(s.width, s.height), g = low.getContext('2d'); g.drawImage(s, 0, 0); g.globalCompositeOperation = 'destination-in'; g.fillStyle = grad(g, (base - foot) * z, (base - foot * .45) * z, '#0000', '#000'); g.fillRect(0, 0, s.width, s.height);
  // nappe : suit le bas de l'objet, et s'efface là où il ne touche pas le sol
  const flat = canvas(s.width, s.height), f = flat.getContext('2d'), n = m.low.length, cw = w / n * z, fh = clamp(h * .09, 14 * u, 46 * u) * z; f.fillStyle = ink;
  m.low.forEach((gap, i) => { const edge = Math.min(1, (i + 1) / n * 9, (n - i) / n * 9); f.globalAlpha = Math.exp(-((gap / .13) ** 2)) * edge; f.fillRect((left * z) + i * cw, (base - gap * h * .9) * z - fh * .7, cw + 1, fh) });
  lay(30, .7, 0, 10 * u, W, H, flat); lay(11, .6, 0, 3 * u, W, H, flat); lay(40, .3, 0, 26 * u, W, H, low); lay(9, .5, 0, 8 * u, W, H, low); lay(2.5, .4, 0, 3 * u, W, H, low);
}

let grain; const noise = () => { if (grain) return grain; const c = grain = canvas(160, 160), x = c.getContext('2d'), d = x.createImageData(160, 160); for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = Math.random() < .5 ? 0 : 255; d.data[i + 3] = Math.random() * 6 } x.putImageData(d, 0, 0); return c };
/** L'objet mesuré `m` dans le décor `id`, en W × H. Attendre `ready()` avant. */
export async function render(m, id, W, H) {
  const c = canvas(W, H), x = c.getContext('2d'), p = place(m, W, H), d = DRAW[id]; d.bg(x, W, H, p, id === 'ville' && await ready());
  // un grain très léger évite les bandes dans les dégradés
  x.fillStyle = x.createPattern(noise(), 'repeat'); x.fillRect(0, 0, W, H);
  shadow(x, W, H, m, p, d); x.imageSmoothingQuality = 'high'; x.drawImage(m.cut, p.X, p.Y, m.cut.width * p.k, m.cut.height * p.k); return c;
}
