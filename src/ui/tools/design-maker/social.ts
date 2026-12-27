import { tr } from "../../../i18n/tr.ts";
import { element } from "./element.ts";
import { COVERED, DESIGN_FORMATS } from "./formats.ts";
import type { Design, El } from "./scene.ts";
import { ARCH, BLOB, BURST, CIRCLE, HEART, SPARK, star } from "./shapes.ts";

/**
 * Modèles pour les réseaux. Une mise en page est écrite une fois, en centièmes de la largeur, pour une hauteur `H` libre :
 * le même modèle existe donc en carré, en portrait et en story, sans texte coupé.
 */
interface Copy { title: string; sub?: string; tag?: string; note?: string; list?: string[]; photo?: string; photo2?: string }
interface Look { bg: string; bg2?: string; ink: string; soft: string; pop: string; on: string; title: string; text: string }
type Layout = (c: Copy, l: Look, H: number) => (El | null)[];

/** Largeurs mesurées de chaque police, en part de la taille : minuscules, capitales, chiffres, espace. Elles permettent de placer le texte avant que la police soit chargée. */
const WIDTH: Record<string, [low: number, cap: number, digit: number, space: number]> = {
  Anton: [0.439, 0.464, 0.478, 0.234], "Bebas Neue": [0.378, 0.385, 0.4, 0.16], Oswald: [0.441, 0.533, 0.502, 0.256], Poppins: [0.574, 0.664, 0.597, 0.212], "Schibsted Grotesk": [0.585, 0.704, 0.607, 0.192], "Space Grotesk": [0.532, 0.615, 0.591, 0.254],
  "Playfair Display": [0.504, 0.681, 0.516, 0.233], "Abril Fatface": [0.508, 0.659, 0.569, 0.18], Lora: [0.522, 0.685, 0.541, 0.263], "Dancing Script": [0.382, 0.614, 0.539, 0.26], Pacifico: [0.438, 0.788, 0.518, 0.265],
};
const widthOf = (text: string, font: string) => { const [low, cap, digit, space] = WIDTH[font] ?? WIDTH.Poppins; return [...text].reduce((sum, c) => sum + (/\s/.test(c) ? space : /\d/.test(c) ? digit : /[%@#€+]/.test(c) ? cap * 1.35 : /[.,:;!'’()-]/.test(c) ? low * 0.62 : c !== c.toLowerCase() ? cap : low), 0) * 1.1; };
const sizeFor = (text: string, font: string, w: number, max: number, h = Infinity, line = 1.12) => { const lines = text.split("\n"); return Math.min(max, w / Math.max(...lines.map((x) => widthOf(x, font))), h / (lines.length * line)); };
/** Nombre de lignes d'un texte qui revient tout seul à la ligne. */
const rowsOf = (text: string, font: string, w: number) => text.split("\n").reduce((rows, line) => { let x = 0; let n = 1; for (const word of line.split(" ")) { const l = widthOf(word, font); const gap = x ? widthOf(" ", font) : 0; if (x && x + gap + l > w) { n++; x = l; } else x += gap + l; } return rows + n; }, 0);
/** Espace qui ne se coupe pas : « 9 h », « 14 € », « Et vous ? ». */
const tidy = (text: string) => text.replace(/(\d) (?=\d{3}(?:\D|$))/g, "$1\u00a0").replace(/ (?=[?!:;%€]|(?:h|km|m²|places|€)(?:\W|$))/g, "\u00a0");

/** Texte posé par son coin haut gauche ; `size` maximum, réduit pour tenir dans `w` et `h`. */
function T(text: string | undefined, x: number, y: number, w: number, size: number, fill: string, font: string, p: Partial<El> & { maxH?: number } = {}): El | null {
  if (!text) return null;
  text = tidy(text);
  const { maxH, ...props } = p;
  const lineHeight = props.lineHeight ?? 1.12;
  const s = sizeFor(props.caps ? text.toUpperCase() : text, font, w, size, maxH, lineHeight);
  const h = s * lineHeight * text.split("\n").length;
  return element("text", { text, font, fill, size: s, w, h, x: x + w / 2, y: y + h / 2, lineHeight, ...props });
}
/** Texte courant : il passe à la ligne tout seul. */
function P(text: string | undefined, x: number, y: number, w: number, size: number, fill: string, font: string, p: Partial<El> = {}): El | null {
  if (!text) return null;
  text = tidy(text);
  const rows = rowsOf(text, font, w / size);
  const h = size * (p.lineHeight ?? 1.35) * rows;
  return element("text", { text, font, fill, size, w, h, x: x + w / 2, y: y + h / 2, bold: false, lineHeight: 1.35, ...p });
}
const heightOf = (el: El | null) => (el ? el.h : 0);
const B = (x: number, y: number, w: number, h: number, fill: string, p: Partial<El> = {}) => element("rect", { x: x + w / 2, y: y + h / 2, w, h, fill, ...p });
const S = (d: string, x: number, y: number, w: number, h: number, fill: string, p: Partial<El> = {}) => element("shape", { d, x: x + w / 2, y: y + h / 2, w, h, fill, ...p });
const I = (src: string | undefined, x: number, y: number, w: number, h: number, p: Partial<El> = {}) => element("image", { src: src && !src.startsWith("/") ? `/photos/${src}.webp` : src, x: x + w / 2, y: y + h / 2, w, h, ...p });
const mid: Partial<El> = { align: "center" };

const LAYOUTS: Record<string, Layout> = {
  /** Photo en haut, texte dessous. */
  top: (c, l, H) => { const p = H * 0.56; const t = T(c.title, 7, p + 6, 86, 12, l.ink, l.title, { maxH: H * 0.24 }); return [I(c.photo, 0, 0, 100, p), c.tag ? B(7, p - 5, c.tag.length * 2.6 + 8, 9, l.pop, { radius: 1.6 }) : null, T(c.tag, 11, p - 2.9, 80, 4.2, l.on, l.text), t, P(c.sub, 7, p + 9 + heightOf(t), 82, 4.1, l.soft, l.text)]; },
  /** Photo pleine page, bandeau en bas. */
  full: (c, l, H) => { const t = T(c.title, 7, 0, 86, 14, l.ink, l.title, { maxH: H * 0.3 }); const s = P(c.sub, 7, 0, 84, 4.2, l.soft, l.text); const box = heightOf(t) + heightOf(s) + 17; if (t) t.y = H - box + 7 + t.h / 2; if (s) s.y = H - heightOf(s) / 2 - 6; return [I(c.photo, 0, 0, 100, H), B(0, H - box, 100, box, l.bg, { opacity: 0.93 }), t, s, c.tag ? B(7, 7, c.tag.length * 2.7 + 8, 9.4, l.pop, { radius: 5 }) : null, T(c.tag, 11, 9.4, 80, 4.2, l.on, l.text)]; },
  /** Photo encadrée sur fond de couleur, titre au-dessus. */
  frame: (c, l, H) => { const t = T(c.title, 8, 8, 84, 12.5, l.ink, l.title, { ...mid, maxH: H * 0.26 }); const y = 14 + heightOf(t); const s = P(c.sub, 10, 0, 80, 4.2, l.soft, l.text, mid); if (s) s.y = H - 7 - s.h / 2; return [t, I(c.photo, 10, y, 80, H - y - 12 - heightOf(s), { radius: 4 }), s, c.tag ? S(BURST, 72, y - 8, 25, 25, l.pop, { r: 10 }) : null, T(c.tag, 74, y + 1, 21, 6, l.on, l.text, { ...mid, r: 10, maxH: 12 })]; },
  /** Portrait dans une arche, titre à empattements. */
  arch: (c, l, H) => { const t = T(c.title, 8, 0, 84, 10.5, l.ink, l.title, { ...mid, maxH: H * 0.2 }); const s = P(c.sub, 12, 0, 76, 3.9, l.soft, l.text, mid); const low = heightOf(t) + heightOf(s) + 14; if (t) t.y = H - low + 5 + t.h / 2; if (s) s.y = H - 6 - s.h / 2; const h = H - low - 8; const w = Math.min(70, h * 0.84); return [S(ARCH, 50 - w / 2 - 3, 5, w + 6, h + 3, l.pop), I(c.photo, 50 - w / 2, 8, w, h, { d: ARCH, zoom: 1 }), t, s]; },
  /** Très gros mots, sans photo. */
  loud: (c, l, H) => { const t = T(c.title, 6, 0, 88, 40, l.ink, l.title, { maxH: H * 0.62, lineHeight: 1.05 }); if (t) t.y = H * 0.45; return [S(BLOB, 52, -14, 74, 74, l.pop, { opacity: 0.35 }), T(c.tag, 7, 8, 80, 4.6, l.soft, l.text), t, B(7, H - 20, 16, 1.6, l.pop), P(c.sub, 7, H - 15, 84, 4.3, l.soft, l.text)]; },
  /** Produit détouré, prix dans une étoile. */
  product: (c, l, H) => { const t = T(c.title, 7, 8, 86, 13, l.ink, l.title, { maxH: H * 0.26 }); const y = 10 + heightOf(t); const size = Math.min(76, H - y - 20); return [S(CIRCLE, 50 - size / 2 + 4, y + (H - y - 16 - size) / 2, size, size, l.pop, { opacity: 0.9 }), t, I(c.photo, 50 - size / 2 + 8, y + (H - y - 16 - size) / 2 + 2, size * 0.84, size * 0.96), S(BURST, 5, H - 40, 30, 30, l.ink, { r: -8 }), T(c.tag, 7.5, H - 30, 25, 9, l.bg, l.title, { ...mid, r: -8, maxH: 11 }), P(c.sub, 38, H - 15, 56, 4.2, l.soft, l.text, { align: "right" })]; },
  /** Étapes ou conseils numérotés. */
  steps: (c, l, H) => { const t = T(c.title, 7, 8, 86, 11, l.ink, l.title, { maxH: H * 0.22 }); const y = 14 + heightOf(t); const n = c.list!.length; const gap = 2.4; const h = Math.min(26, (H - y - 13 - gap * (n - 1)) / n); return [t, ...c.list!.flatMap((s, i) => { const top = y + i * (h + gap); const line = P(s, 27, 0, 62, 4.3, l.on, l.text, { bold: true, lineHeight: 1.22 }); if (line) line.y = top + h / 2; return [B(7, top, 86, h, l.pop, { radius: 2.4 }), T(String(i + 1), 9, top + h / 2 - 5.4, 15, 9.6, l.on, l.title, mid), line]; }), P(c.sub, 7, H - 8.6, 86, 3.7, l.soft, l.text, mid)]; },
  /** Photos comme posées sur une table. */
  polaroid: (c, l, H) => { const t = T(c.title, 6, 0, 88, 15, l.ink, l.title, { ...mid, maxH: H * 0.24 }); const s = P(c.sub, 12, 0, 76, 3.9, l.soft, l.text, mid); if (s) s.y = H - 6 - s.h / 2; if (t) t.y = H - 9 - heightOf(s) - t.h / 2; const room = H - heightOf(t) - heightOf(s) - 16; const w = Math.min(58, room * 0.74); const one = (src: string | undefined, x: number, y: number, r: number) => { const a = (r * Math.PI) / 180; const up = w * 0.07; return [B(x, y, w, w * 1.16, "#ffffff", { r, fx: "lift" }), element("image", { src: `/photos/${src}.webp`, x: x + w / 2 + Math.sin(a) * up, y: y + (w * 1.16) / 2 - Math.cos(a) * up, w: w * 0.88, h: w * 0.88, r })]; }; const y = Math.max(5, (room - w * 1.35) / 2 + 4); return [...(c.photo2 ? one(c.photo2, 50 - w * 0.86, y, -8) : []), ...one(c.photo, c.photo2 ? 50 - w * 0.1 : 50 - w / 2, y + (c.photo2 ? w * 0.16 : 0), 6), t, s]; },
  /** Date en très grand : événement. */
  date: (c, l, H) => { const day = T(c.tag, 6, 0, 40, 34, l.on, l.title, { ...mid, maxH: 34, lineHeight: 1 }); if (day) day.y = H * 0.24; const t = T(c.title, 7, H * 0.47, 86, 14, l.ink, l.title, { maxH: H * 0.26 }); return [B(0, 0, 52, H * 0.42, l.pop), day, I(c.photo, 52, 0, 48, H * 0.42), t, B(7, H * 0.5 + heightOf(t) + 1, 86, 0.5, l.soft), P(c.sub, 7, H * 0.5 + heightOf(t) + 5, 86, 4.4, l.soft, l.text)]; },
  /** Citation ou avis. */
  quote: (c, l, H) => { const t = P(c.title, 9, 0, 82, H > 150 ? 8 : 7, l.ink, l.title, { bold: true, lineHeight: 1.22 }); if (t) t.y = H * 0.47; const face = c.photo ? 15 : 0; return [T("“", 7, 5, 40, 40, l.pop, "Abril Fatface", { lineHeight: 1 }), t, c.photo ? I(c.photo, 9, H - 24, 15, 15, { radius: 7.5 }) : B(9, H - 17, 10, 1.4, l.pop), P(c.sub, 9 + (face ? face + 4 : 14), H - (face ? 20 : 18.4), 68, 4.1, l.soft, l.text)]; },
  /** Deux photos côte à côte. */
  versus: (c, l, H) => { const t = T(c.title, 6, 6, 88, 11, l.ink, l.title, { ...mid, maxH: H * 0.18 }); const y = 11 + heightOf(t); const s = P(c.sub, 8, 0, 84, 4, l.soft, l.text, mid); if (s) s.y = H - 5 - s.h / 2; const h = H - y - 9 - heightOf(s); const [a, b] = c.list ?? []; return [t, I(c.photo, 5, y, 44, h, { radius: 2 }), I(c.photo2, 51, y, 44, h, { radius: 2 }), B(8, y + 3, 30, 8.4, l.bg, { radius: 1.6 }), T(a, 9, y + 5, 28, 4.2, l.ink, l.text, mid), B(54, y + 3, 30, 8.4, l.pop, { radius: 1.6 }), T(b, 55, y + 5, 28, 4.2, l.on, l.text, mid), s]; },
  /** Le même mot répété, une ligne pleine sur deux. */
  repeat: (c, l, H) => { const n = Math.max(3, Math.round(H / 30)); const size = sizeFor(c.title, l.title, 94, 40, ((H * 0.84) / n) / 1.08); const h = size * 1.08; const top = (H - n * h) / 2 - 4; return [...Array.from({ length: n }, (_, i) => element("text", { text: c.title, font: l.title, size, fill: i === Math.floor(n / 2) ? l.pop : l.ink, w: 98, h, x: 50, y: top + i * h + h / 2, align: "center", lineHeight: 1.08, ...(i === Math.floor(n / 2) ? {} : { fx: "hollow" as const, fxColor: l.ink }) })), P(c.sub, 7, H - 13, 86, 4.3, l.soft, l.text, mid)]; },
  /** Photo de côté, texte de l'autre. */
  side: (c, l, H) => { const t = T(c.title, 6, H * 0.16, 46, 11, l.ink, l.title, { maxH: H * 0.44 }); return [I(c.photo, 55, 0, 45, H), T(c.tag, 6, 8, 46, 4, l.pop, l.text), t, P(c.sub, 6, H * 0.2 + heightOf(t), 44, 4, l.soft, l.text), S(SPARK, 47, H * 0.76, 16, 16, l.pop)]; },
  /** Carte centrée sur une photo. */
  card: (c, l, H) => { const t = T(c.title, 18, 0, 64, 11, l.ink, l.title, { ...mid, maxH: H * 0.3 }); const s = P(c.sub, 19, 0, 62, 3.9, l.soft, l.text, mid); const h = heightOf(t) + heightOf(s) + 20; const y = (H - h) / 2; if (t) t.y = y + 9 + t.h / 2; if (s) s.y = y + h - 7 - s.h / 2; return [I(c.photo, 0, 0, 100, H), B(12, y, 76, h, l.bg, { radius: 3 }), t, s, c.tag ? B(50 - (c.tag.length * 2.6 + 8) / 2, y - 4.6, c.tag.length * 2.6 + 8, 9.2, l.pop, { radius: 4.6 }) : null, T(c.tag, 20, y - 2.4, 60, 4.1, l.on, l.text, mid)]; },
  /** Fête : confettis, cœurs ou étoiles autour du texte. */
  party: (c, l, H) => { const t = T(c.title, 8, 0, 84, c.title.length < 6 ? 34 : 19, l.ink, l.title, { ...mid, maxH: H * 0.42 }); if (t) t.y = H * 0.46; const s = P(c.sub, 12, 0, 76, 4.6, l.soft, l.text, mid); if (s) s.y = H * 0.5 + heightOf(t) / 2 + 6 + s.h / 2; const d = c.note === "heart" ? HEART : c.note === "spark" ? SPARK : star(5, 21); const spots: [number, number, number][] = [[8, 0.07, 12], [30, 0.16, 6], [72, 0.06, 9], [86, 0.2, 7], [6, 0.76, 8], [22, 0.88, 12], [58, 0.85, 7], [80, 0.78, 13], [47, 0.04, 5], [92, 0.55, 5], [3, 0.42, 5]]; const clear = ([x, y, w]: [number, number, number]) => ![t, s].some((el) => el && y * H + w > el.y - el.h / 2 - 2 && y * H < el.y + el.h / 2 + 2 && x + w > el.x - el.w / 2 && x < el.x + el.w / 2); return [...spots.filter(clear).map(([x, y, w], i) => S(d, x, y * H, w, w, i % 3 ? l.pop : l.soft, { r: (i * 37) % 40 - 20 })), T(c.tag, 10, H * 0.24, 80, 5, l.soft, l.text, mid), t, s]; },
};

/** Formats larges : `H` va de 25 (bannière) à 71 (carte postale). Le texte reste à droite du rond de profil, et au centre pour YouTube. */
const WIDE: Record<string, Layout> = {
  /** Photo à gauche, texte à droite. */
  half: (c, l, H) => { const t = T(c.title, 47, 0, 48, 7, l.ink, l.title, { maxH: H * 0.44 }); const s = P(c.sub, 47, 0, 48, Math.min(2.3, H * 0.062), l.soft, l.text); const all = heightOf(t) + heightOf(s) + H * 0.05; if (t) t.y = (H - all) / 2 + t.h / 2; if (s) s.y = (H + all) / 2 - s.h / 2; return [I(c.photo, 0, 0, 42, H), B(42, 0, 0.8, H, l.pop), t, s]; },
  /** Photo pleine page, bloc de texte posé dessus. */
  panel: (c, l, H) => { const t = T(c.title, 50, 0, 42, 6, l.ink, l.title, { maxH: H * 0.4 }); const s = P(c.sub, 50, 0, 42, Math.min(2.1, H * 0.06), l.soft, l.text); const all = heightOf(t) + heightOf(s) + H * 0.05; const h = all + H * 0.2; if (t) t.y = (H - all) / 2 + t.h / 2; if (s) s.y = (H + all) / 2 - s.h / 2; return [I(c.photo, 0, 0, 100, H), B(46, (H - h) / 2, 50, h, l.bg, { radius: 1.4, opacity: 0.95 }), t, s]; },
  /** Tout au centre, formes sur les côtés : lisible sur tous les écrans, même coupé. */
  middle: (c, l, H) => { const t = T(c.title, 22, 0, 56, 9, l.ink, l.title, { ...mid, maxH: H * 0.24 }); const s = P(c.sub, 24, 0, 52, Math.min(2.2, H * 0.055), l.soft, l.text, mid); if (t) t.y = H / 2 - H * 0.03; if (s) s.y = H / 2 + heightOf(t) / 2 + H * 0.02 + s.h / 2; const d = Math.min(30, H * 0.95); return [S(BLOB, -8, H * 0.5 - d * 0.3, d, d, l.pop), S(CIRCLE, 86, -d * 0.35, d * 0.9, d * 0.9, l.pop, { opacity: 0.55 }), S(SPARK, 82, H * 0.66, H * 0.2, H * 0.2, l.soft), t, s]; },
};

/** Ambiances : couleurs et polices qui vont ensemble, contrastes vérifiés. */
const look = (bg: string, ink: string, soft: string, pop: string, on: string, title: string, text: string, bg2 = ""): Look => ({ bg, bg2, ink, soft, pop, on, title, text });
const M = {
  papier: look("#fffaf0", "#2a2118", "#6b5a48", "#e2552d", "#ffffff", "Playfair Display", "Lora"),
  nuit: look("#141a35", "#ffffff", "#c9d2f2", "#ffd23f", "#141a35", "Anton", "Schibsted Grotesk"),
  corail: look("#ff5a45", "#ffffff", "#fff0e6", "#ffd23f", "#3a1410", "Poppins", "Poppins"),
  foret: look("#12402f", "#f6efdc", "#cfe0d2", "#f2a65a", "#1f2a20", "Playfair Display", "Lora"),
  rose: look("#ffe3ea", "#5c1034", "#8a3b5c", "#d1397c", "#ffffff", "Abril Fatface", "Poppins"),
  ciel: look("#dcecff", "#122a5c", "#3d5587", "#2546eb", "#ffffff", "Schibsted Grotesk", "Schibsted Grotesk"),
  citron: look("#ffe14d", "#1c1b14", "#4a4628", "#1c1b14", "#ffe14d", "Bebas Neue", "Space Grotesk"),
  violet: look("#3b1d8f", "#ffffff", "#ddd2ff", "#ff7ac0", "#2a0f4d", "Poppins", "Poppins", "#6a2bbf"),
  terre: look("#7a3b22", "#fff1df", "#f1cfae", "#f2b544", "#3a1a0c", "Abril Fatface", "Lora"),
  blanc: look("#ffffff", "#15181f", "#5a606e", "#ff4a2e", "#ffffff", "Anton", "Schibsted Grotesk"),
  menthe: look("#d9f5e8", "#0b3f30", "#39695b", "#0b7a55", "#ffffff", "Poppins", "Poppins"),
  encre: look("#0e0e10", "#f5f3ee", "#b9b5ab", "#ff5a45", "#ffffff", "Bebas Neue", "Space Grotesk"),
  sable: look("#efe4d3", "#3a2e22", "#6f5d49", "#a4512f", "#ffffff", "Oswald", "Lora"),
  mer: look("#0b5c74", "#ffffff", "#cdeaf2", "#ffb99a", "#0b3442", "Oswald", "Schibsted Grotesk", "#0a3f63"),
};

interface Social { id: string; name: string; keys: string; layout: string; look: Look; copy: Copy }
const s = (id: string, name: string, keys: string, layout: string, l: Look, title: string, sub: string, more: Partial<Copy> = {}): Social => ({ id: `s-${id}`, name, keys, layout, look: l, copy: { title, sub, ...more } });
const SEA = "/backgrounds/sea.webp";
const CITY = "/backgrounds/city.webp";
const FIELD = "/backgrounds/field.webp";
const DUSK = "/backgrounds/dusk.webp";
const NIGHT = "/backgrounds/bokeh.webp";
const BAG = "/showcase/products-cutout.webp";

export const SOCIAL: Social[] = [
  s("nouveau", tr("Nouveau produit", "New product"), "boutique vente produit lancement shop", "product", M.papier, tr("Il est\nenfin là", "It is\nfinally here"), tr("En boutique et en ligne", "In store and online"), { photo: BAG, tag: "49 €" }),
  s("soldes", tr("Soldes", "Sale"), "promo soldes reduction boutique sale", "repeat", M.citron, tr("SOLDES", "SALE"), tr("Jusqu'à -50 % jusqu'à dimanche", "Up to 50% off until Sunday")),
  s("promo", tr("Promotion du jour", "Deal of the day"), "promo offre remise deal", "loud", M.corail, "-30 %", tr("Aujourd'hui seulement, sur tout le magasin", "Today only, on the whole store"), { tag: tr("Offre du jour", "Deal of the day") }),
  s("ouverture", tr("Ouverture", "Opening"), "commerce magasin inauguration open", "full", M.nuit, tr("ON OUVRE\nSAMEDI", "WE OPEN\nSATURDAY"), tr("Dès 10 h, 12 rue du Port. Un café offert.", "From 10 am, 12 Harbour Street. Free coffee."), { photo: "neon", tag: tr("Nouveau", "New") }),
  s("horaires", tr("Horaires", "Opening hours"), "commerce magasin horaires hours", "steps", M.menthe, tr("Nos horaires", "Our hours"), tr("Fermé le lundi", "Closed on Monday"), { list: [tr("Mardi à jeudi : 9 h à 19 h", "Tue to Thu: 9 am to 7 pm"), tr("Vendredi : 9 h à 20 h", "Friday: 9 am to 8 pm"), tr("Samedi : 10 h à 18 h", "Saturday: 10 am to 6 pm")] }),
  s("recrute", tr("On recrute", "We are hiring"), "emploi travail recrutement job hiring", "side", M.ciel, tr("On\nrecrute !", "We are\nhiring!"), tr("Vendeur ou vendeuse, 35 h. Envoyez votre CV.", "Sales assistant, full time. Send your resume."), { photo: "foule", tag: tr("Rejoignez-nous", "Join us") }),
  s("avis", tr("Avis client", "Customer review"), "temoignage client note review testimonial", "quote", M.papier, tr("Un accueil parfait et des conseils utiles. Je reviendrai sans hésiter.", "A warm welcome and useful advice. I will be back."), tr("Exemple : mettez un vrai avis", "Example: use a real review"), { photo: "portrait-1" }),
  s("equipe", tr("Présenter quelqu'un", "Meet someone"), "equipe portrait metier team", "arch", M.rose, tr("Voici Inès", "Meet Inès"), tr("Coiffeuse depuis dix ans, elle vous reçoit du mardi au samedi.", "A hairdresser for ten years, she welcomes you Tuesday to Saturday."), { photo: "portrait-2" }),
  s("coulisses", tr("En coulisses", "Behind the scenes"), "atelier metier fabrication making of", "polaroid", M.sable, tr("En coulisses", "Behind the scenes"), tr("Comment nous travaillons, chaque jour", "How we work, every day"), { photo: "contrat", photo2: "ecriture" }),
  s("menu", tr("Plat du jour", "Dish of the day"), "restaurant cafe cuisine menu food", "top", M.foret, tr("Le plat du jour", "Dish of the day"), tr("Tarte aux légumes de saison, salade et boisson : 14 €", "Seasonal vegetable tart, salad and drink: €14"), { photo: "oranges", tag: "14 €" }),
  s("recette", tr("Recette", "Recipe"), "cuisine recette food recipe", "steps", M.terre, tr("Jus d'orange\nminute", "One-minute\norange juice"), tr("Enregistrez pour ce week-end", "Save it for the weekend"), { list: [tr("Pressez quatre oranges", "Squeeze four oranges"), tr("Ajoutez une feuille de menthe", "Add a mint leaf"), tr("Servez bien frais", "Serve chilled")] }),
  s("degustation", tr("Soirée dégustation", "Tasting night"), "vin restaurant bar soiree wine", "card", M.terre, tr("Soirée\ndégustation", "Tasting\nnight"), tr("Jeudi à 19 h, sur réservation", "Thursday 7 pm, booking required"), { photo: "vin", tag: tr("Jeudi", "Thursday") }),
  s("evenement", tr("Événement", "Event"), "concert fete date agenda event", "date", M.encre, tr("CONCERT\nDE QUARTIER", "NEIGHBOURHOOD\nCONCERT"), tr("Juin, 20 h, place du Marché. Entrée libre.", "June, 8 pm, Market Square. Free entry."), { photo: NIGHT, tag: "21" }),
  s("atelier", tr("Atelier", "Workshop"), "cours stage loisirs workshop class", "frame", M.menthe, tr("Atelier\nbouquets", "Flower\nworkshop"), tr("Samedi, 14 h à 16 h. Huit places.", "Saturday, 2 to 4 pm. Eight places."), { photo: "tournesols", tag: "25 €" }),
  s("citation", tr("Citation", "Quote"), "phrase motivation pensee quote", "quote", M.violet, tr("On avance mieux avec un petit pas qu'avec un grand projet.", "One small step takes you further than one big plan."), tr("@votrecompte", "@youraccount")),
  s("motivation", tr("Phrase forte", "Bold statement"), "motivation sport phrase bold", "loud", M.encre, tr("FAIS-LE\nMAINTENANT", "DO IT\nNOW"), tr("Demain sera déjà chargé", "Tomorrow is busy already")),
  s("conseils", tr("Trois conseils", "Three tips"), "astuces liste conseil tips", "steps", M.ciel, tr("3 idées pour\nmieux dormir", "3 ideas to\nsleep better"), tr("Laquelle essayez-vous ce soir ?", "Which one will you try tonight?"), { list: [tr("Éteindre l'écran une heure avant", "Screens off one hour before"), tr("Garder la même heure de coucher", "Keep the same bedtime"), tr("Aérer la chambre dix minutes", "Air the bedroom for ten minutes")] }),
  s("erreurs", tr("Erreurs à éviter", "Mistakes to avoid"), "conseil erreur liste mistakes", "steps", M.corail, tr("3 erreurs\nsur un CV", "3 resume\nmistakes"), tr("Enregistrez avant votre prochaine candidature", "Save it for your next application"), { list: [tr("Oublier son numéro de téléphone", "Forgetting your phone number"), tr("Des missions sans aucun résultat", "Tasks with no result"), tr("Le même CV pour chaque annonce", "The same resume for every ad")] }),
  s("avant-apres", tr("Avant et après", "Before and after"), "comparaison transformation before after", "versus", M.blanc, tr("AVANT / APRÈS", "BEFORE / AFTER"), tr("Trois semaines de travail", "Three weeks of work"), { photo: "roue", photo2: "coccinelle", list: [tr("Avant", "Before"), tr("Après", "After")] }),
  s("choix", tr("Sondage : lequel ?", "Poll: which one?"), "sondage question vote poll", "versus", M.violet, tr("Lequel préférez-vous ?", "Which one do you prefer?"), tr("Répondez A ou B en commentaire", "Answer A or B in the comments"), { photo: "baskets", photo2: "sac", list: ["A", "B"] }),
  s("question", tr("Question", "Question"), "question communaute faq ask", "loud", M.menthe, tr("Et vous ?", "What about\nyou?"), tr("Quel est votre meilleur souvenir de vacances ?", "What is your best holiday memory?"), { tag: tr("Question du jour", "Question of the day") }),
  s("concours", tr("Jeu concours", "Giveaway"), "jeu concours cadeau giveaway", "party", M.violet, tr("Jeu\nconcours", "Give\naway"), tr("Pour participer : aimez, commentez, invitez un ami. Pensez à écrire le règlement.", "To enter: like, comment, tag a friend. Remember to write the rules."), { note: "spark", tag: tr("À gagner", "Win") }),
  s("merci", tr("Merci, 1000 abonnés", "Thank you, 1,000 followers"), "abonnes merci followers thanks", "party", M.rose, "1000", tr("fois merci. Vous êtes formidables.", "times thank you. You are wonderful."), { note: "heart" }),
  s("voyage", tr("Voyage", "Travel"), "vacances voyage agence travel", "full", M.mer, tr("TROIS JOURS\nÀ LA MER", "THREE DAYS\nBY THE SEA"), tr("Notre itinéraire, sans voiture", "Our route, without a car"), { photo: SEA, tag: tr("Carnet", "Diary") }),
  s("ville", tr("Guide de ville", "City guide"), "voyage ville guide city", "card", M.papier, tr("Une nuit\nen ville", "A night\nin the city"), tr("Cinq adresses que personne ne vous donne", "Five places nobody tells you about"), { photo: NIGHT }),
  s("nature", tr("Balade nature", "Nature walk"), "randonnee nature sortie hike", "top", M.menthe, tr("Balade au lever\ndu soleil", "Sunrise walk"), tr("Départ à 7 h devant la mairie. Huit kilomètres, tous niveaux.", "Leaving at 7 am from the town hall. Eight kilometres, all levels."), { photo: CITY, tag: tr("Gratuit", "Free") }),
  s("yoga", tr("Cours de yoga", "Yoga class"), "sport yoga bien etre relaxation", "arch", M.violet, tr("Yoga du soir", "Evening yoga"), tr("Mardi et jeudi, 19 h. Première séance offerte.", "Tuesday and Thursday, 7 pm. First class free."), { photo: DUSK }),
  s("sport", tr("Salle de sport", "Gym"), "sport fitness salle coach gym", "side", M.encre, tr("BOUGE\nAVEC\nNOUS", "MOVE\nWITH\nUS"), tr("Une semaine d'essai, sans engagement.", "One trial week, no commitment."), { photo: "baskets", tag: tr("Essai gratuit", "Free trial") }),
  s("musique", tr("Playlist ou podcast", "Playlist or podcast"), "musique podcast audio episode", "frame", M.nuit, tr("NOUVEL ÉPISODE", "NEW EPISODE"), tr("Apprendre un métier à 30 ans. À écouter partout.", "Learning a trade at 30. Listen anywhere."), { photo: "casque", tag: "#12" }),
  s("adoption", tr("Adoption", "Adoption"), "animal chat chien refuge pet", "polaroid", M.ciel, tr("Moka cherche\nune famille", "Moka needs\na family"), tr("Deux ans, câlin et bavard. Contactez le refuge.", "Two years old, cuddly and chatty. Contact the shelter."), { photo: "chat", photo2: "chaton" }),
  s("chiot", tr("Animal du jour", "Pet of the day"), "chien animal veterinaire dog", "full", M.papier, tr("Bonne sieste\nà tous", "Happy nap,\neveryone"), tr("Racontez-nous celle de votre animal", "Tell us about your pet's nap"), { photo: "chiot" }),
  s("perdu", tr("Animal perdu", "Lost pet"), "perdu recherche animal lost", "top", M.citron, tr("CHAT PERDU", "LOST CAT"), tr("Quartier de la gare, depuis mardi. Appelez le 00 00 00 00 00.", "Station area, since Tuesday. Call 00 00 00 00 00."), { photo: "chaton", tag: tr("Partagez", "Share") }),
  s("auto", tr("Voiture à vendre", "Car for sale"), "voiture garage vente auto car", "full", M.blanc, tr("À VENDRE", "FOR SALE"), tr("Révisée, 92 000 km, première main. 6 900 €.", "Serviced, 92,000 km, one owner. €6,900."), { photo: "coccinelle", tag: "6 900 €" }),
  s("immobilier", tr("Bien immobilier", "Property"), "maison appartement agence immobilier house", "top", M.sable, tr("Terrain à la campagne", "Land in the country"), tr("1 200 m², vue dégagée, à dix minutes de la gare. Visite samedi.", "1,200 m², open views, ten minutes from the station. Viewing on Saturday."), { photo: FIELD, tag: tr("À visiter", "Viewing") }),
  s("coiffure", tr("Salon de coiffure", "Hair salon"), "coiffure beaute salon hair beauty", "arch", M.terre, tr("Boucles sublimées", "Curls, elevated"), tr("Coupe et soin : 45 € tout le mois", "Cut and care: €45 all month"), { photo: "portrait-1" }),
  s("mode", tr("Lookbook", "Lookbook"), "mode vetements collection fashion", "side", M.papier, tr("La\nsaison\ndouce", "The\nsoft\nseason"), tr("Nouvelle collection, dès vendredi", "New collection, from Friday"), { photo: "portrait-2", tag: tr("Collection", "Collection") }),
  s("fleurs", tr("Fleuriste", "Florist"), "fleurs bouquet printemps florist", "card", M.rose, tr("Bouquet\ndu mois", "Bouquet of\nthe month"), tr("Tournesols de nos voisins, 18 €", "Sunflowers from our neighbours, €18"), { photo: "tournesols", tag: "18 €" }),
  s("anniversaire", tr("Anniversaire", "Birthday"), "fete anniversaire birthday party", "party", M.corail, tr("Joyeux\nanniversaire", "Happy\nbirthday"), tr("Lina, 20 ans aujourd'hui", "Lina, 20 today")),
  s("mariage", tr("Mariage", "Wedding"), "mariage invitation union wedding", "arch", M.foret, tr("Inès et Malo", "Inès and Malo"), tr("Se disent oui le 12 juin", "Say yes on 12 June"), { photo: "tournesols" }),
  s("fete-meres", tr("Fête des mères", "Mother's Day"), "fete meres maman mother", "party", M.rose, tr("Bonne fête\nmaman", "Happy\nMother's Day"), tr("Merci pour tout", "Thank you for everything"), { note: "heart" }),
  s("noel", tr("Noël", "Christmas"), "noel fete hiver christmas", "party", look("#a3142b", "#ffffff", "#ffe0c2", "#ffc94d", "#5c0a18", "Pacifico", "Schibsted Grotesk", "#7c0d22"), tr("Joyeux\nNoël", "Merry\nChristmas"), tr("De la part de toute l'équipe", "From the whole team"), { note: "spark" }),
  s("nouvel-an", tr("Bonne année", "Happy new year"), "nouvel an voeux 2027 new year", "loud", look("#17255c", "#ffc94d", "#dfe6ff", "#6f5bd8", "#ffffff", "Abril Fatface", "Poppins", "#3a2a8c"), "2027", tr("Une très belle année à vous", "Wishing you a wonderful year"), { tag: tr("Meilleurs vœux", "Best wishes") }),
  s("valentin", tr("Saint-Valentin", "Valentine's Day"), "amour coeur saint valentin love", "party", look("#d7263d", "#ffffff", "#ffd7dd", "#ff8fa3", "#5c0a18", "Dancing Script", "Poppins"), tr("Je t'aime", "I love you"), tr("Tout simplement", "Simple as that"), { note: "heart" }),
  s("ramadan", tr("Ramadan", "Ramadan"), "ramadan aid eid fete", "party", look("#0b4f3c", "#f7e7b4", "#d6ead9", "#e9bd55", "#0b2a20", "Playfair Display", "Lora", "#083528"), tr("Ramadan\nMoubarak", "Ramadan\nMubarak"), tr("Un mois de paix et de partage", "A month of peace and sharing"), { note: "spark" }),
  s("aid", tr("Aïd Moubarak", "Eid Mubarak"), "aid eid fete", "party", look("#2c2470", "#ffe6a3", "#dcd8ff", "#e9bd55", "#1a1448", "Abril Fatface", "Lora", "#4a3aa8"), tr("Aïd\nMoubarak", "Eid\nMubarak"), tr("Belle fête à vous et à vos proches", "Joyful celebrations to you and yours"), { note: "spark" }),
  s("halloween", tr("Halloween", "Halloween"), "halloween citrouille soiree party", "loud", look("#1a1022", "#ff8a1f", "#f2d9ff", "#7a2bd1", "#ffffff", "Anton", "Space Grotesk"), tr("BOUH !", "BOO!"), tr("Soirée costumée le 31 octobre", "Costume party on 31 October"), { tag: "Halloween" }),
  s("rentree", tr("Rentrée", "Back to school"), "ecole rentree etudes school", "frame", M.ciel, tr("C'est la rentrée", "Back to school"), tr("Inscriptions ouvertes jusqu'au 15", "Sign up before the 15th"), { photo: "ecriture" }),
  s("examens", tr("Révisions", "Exam prep"), "ecole examen revision etudiant study", "steps", M.violet, tr("Réviser sans\nstresser", "Study without\nstress"), tr("À partager à un ami qui en a besoin", "Share it with a friend who needs it"), { list: [tr("25 minutes de travail, 5 de pause", "25 minutes of work, 5 of rest"), tr("Expliquer le cours à voix haute", "Explain the lesson out loud"), tr("Refaire les anciens sujets", "Redo past papers")] }),
  s("stage", tr("Je cherche un stage", "Looking for an internship"), "stage emploi etudiant linkedin internship", "side", M.menthe, tr("Je\ncherche\nun stage", "I need an\nintern\nship"), tr("Deux mois à partir de mars. Commerce et relation client.", "Two months from March. Sales and customer care."), { photo: "portrait-2", tag: tr("Partagez !", "Please share") }),
  s("chiffre", tr("Chiffre clé", "Key figure"), "chiffre resultat entreprise data figure", "loud", M.ciel, "87 %", tr("Exemple : votre chiffre, et sa source écrite ici", "Example: your figure, with its source here"), { tag: tr("Le chiffre du mois", "Figure of the month") }),
  s("partenariat", tr("Partenariat", "Partnership"), "entreprise partenaire annonce business", "card", M.nuit, tr("NOUVEAU\nPARTENAIRE", "NEW\nPARTNER"), tr("Nous travaillons ensemble dès janvier", "We work together from January"), { photo: "contrat" }),
  s("asso", tr("Collecte associative", "Charity drive"), "association don benevole charity", "full", M.foret, tr("On a besoin\nde vous", "We need you"), tr("Collecte de vêtements chauds, samedi de 9 h à 17 h", "Warm clothes drive, Saturday 9 am to 5 pm"), { photo: "foule", tag: tr("Bénévoles", "Volunteers") }),
  s("fermeture", tr("Fermeture exceptionnelle", "Closed today"), "commerce ferme conges closed", "loud", M.sable, tr("FERMÉ\nLUNDI", "CLOSED\nMONDAY"), tr("On se retrouve mardi à 9 h", "See you Tuesday at 9 am"), { tag: tr("Information", "Notice") }),
  s("livre", tr("Coup de cœur lecture", "Book pick"), "livre lecture librairie book", "quote", M.foret, tr("Je l'ai lu en deux soirs, et j'y pense encore.", "I read it in two evenings and still think about it."), tr("Écrivez ici le titre et l'auteur", "Write the title and author here")),
  s("compte", tr("Compte à rebours", "Countdown"), "bientot teaser compte rebours soon", "repeat", M.nuit, tr("J - 3", "3 DAYS"), tr("Quelque chose arrive vendredi", "Something is coming Friday")),
  s("souvenirs", tr("Souvenirs de l'année", "Year in review"), "annee bilan souvenirs recap", "polaroid", M.papier, tr("Notre année", "Our year"), tr("Merci de l'avoir partagée avec nous", "Thank you for sharing it with us"), { photo: "tournesols", photo2: "vin" }),
];

export const WIDE_LIST: Social[] = [
  s("w-metier", tr("Mon métier", "What I do"), "travail linkedin profil emploi banner job", "half", M.ciel, tr("Votre métier,\nen clair", "What you do,\nmade clear"), tr("Une phrase sur ce que vous apportez", "One line about what you bring"), { photo: "contrat" }),
  s("w-etudiant", tr("Je cherche un stage", "Looking for an internship"), "etudiant emploi stage linkedin internship", "panel", M.menthe, tr("Je cherche\nun stage", "Looking for\nan internship"), tr("Deux mois à partir de mars, à Lyon", "Two months from March, in Leeds"), { photo: "ecriture" }),
  s("w-chaine", tr("Ma chaîne", "My channel"), "youtube video chaine channel", "middle", M.violet, tr("Ma chaîne", "My channel"), tr("Une nouvelle vidéo chaque mercredi", "A new video every Wednesday"), {}),
  s("w-boutique", tr("Ma boutique", "My shop"), "boutique commerce vente shop", "half", M.papier, tr("Des sacs faits\npour durer", "Bags made\nto last"), tr("Atelier ouvert du mardi au samedi", "Workshop open Tuesday to Saturday"), { photo: "sac" }),
  s("w-voyage", tr("Carnet de voyage", "Travel diary"), "voyage vacances nature travel", "panel", M.mer, tr("CARNET\nDE ROUTE", "TRAVEL\nDIARY"), tr("Un pays, un sac à dos, sans avion", "One country, one backpack, no plane"), { photo: SEA }),
  s("w-musique", tr("Musique", "Music"), "musique podcast concert evenement music", "half", M.nuit, tr("ÉCOUTEZ LA SUITE", "KEEP LISTENING"), tr("Nouvel épisode tous les lundis", "New episode every Monday"), { photo: "casque" }),
  s("w-annonce", tr("Grande annonce", "Big news"), "annonce nouveau promo news", "middle", M.corail, tr("Ça arrive lundi", "Coming Monday"), tr("Notez la date et l'heure ici", "Write the date and time here"), {}),
  s("w-nature", tr("Merci, bons baisers", "Greetings"), "voyage carte vacances nature merci", "panel", M.foret, tr("Bons baisers", "Greetings"), tr("Il fait beau, on pense à vous", "The weather is lovely, thinking of you"), { photo: FIELD }),
  s("w-animal", tr("Animaux", "Pets"), "animal chat chien pet", "half", M.rose, tr("La vie avec\nun chaton", "Life with\na kitten"), tr("Conseils simples et bêtises", "Simple tips and mischief"), { photo: "chaton" }),
  s("w-asso", tr("Association", "Charity"), "association benevole entreprise charity", "panel", M.citron, tr("ON AVANCE\nENSEMBLE", "STRONGER\nTOGETHER"), tr("Rejoignez les bénévoles du quartier", "Join the local volunteers"), { photo: "foule" }),
];

export function socialPage(id: string, format: string): Design {
  const t = [...SOCIAL, ...WIDE_LIST].find((x) => x.id === id) ?? SOCIAL[0];
  const { w, h } = DESIGN_FORMATS[format];
  const u = w / 100;
  const H = h / u;
  // Story et vidéo courte : le contenu reste entre les boutons de l'application, les fonds vont jusqu'au bord.
  const [above, below] = COVERED[format] ?? (h / w > 1.6 ? [0.12, 0.14] : [0, 0]);
  const inner = H * (1 - above - below);
  const els = (format === "youtube-banner" ? WIDE.middle : LAYOUTS[t.layout] ?? WIDE[t.layout])(t.copy, t.look, inner).filter((el): el is El => !!el);
  if (above) for (const el of els) {
    const top = el.y - el.h / 2 <= 0.01 && !el.r && el.type !== "text";
    const low = el.y + el.h / 2 >= inner - 0.01 && !el.r && el.type !== "text";
    const from = top ? 0 : el.y - el.h / 2 + H * above;
    const to = low ? H : el.y + el.h / 2 + H * above;
    if (el.type === "shape" && !(top && low)) { el.y += H * above; continue; }
    el.h = to - from;
    el.y = (from + to) / 2;
  }
  // Des centièmes de largeur aux pixels de la page.
  for (const el of els) { for (const k of ["x", "y", "w", "h", "radius", "strokeW", "size"] as const) if (typeof el[k] === "number") el[k] = el[k]! * u; }
  return { format, w, h, bg: t.look.bg, bg2: t.look.bg2 ?? "", els };
}
