/** Retouches photo de l'éditeur, calculées pixel par pixel : même rendu dans tous les navigateurs (ctx.filter manque dans Safari). */
import { tr } from "../../../i18n/tr.ts";

export interface Adjust {
  /** De -1 à 1. */
  light?: number;
  contrast?: number;
  color?: number;
  warm?: number;
  /** De 0 à 1. */
  fade?: number;
  blur?: number;
  dark?: number;
  /** Deux couleurs : les ombres prennent la première, les lumières la deuxième. */
  duo?: [string, string];
}

export const FILTERS: [name: string, adjust: Adjust][] = [
  [tr("Original", "Original"), {}],
  [tr("Éclat", "Bright"), { light: 0.12, contrast: 0.12, color: 0.25 }],
  [tr("Été", "Summer"), { warm: 0.45, color: 0.2, light: 0.08 }],
  [tr("Glacier", "Ice"), { warm: -0.45, contrast: 0.08 }],
  [tr("Noir et blanc", "Black and white"), { color: -1, contrast: 0.15 }],
  [tr("Rétro", "Retro"), { warm: 0.35, fade: 0.4, color: -0.3 }],
  [tr("Doux", "Soft"), { fade: 0.35, light: 0.1, contrast: -0.12 }],
  [tr("Cinéma", "Cinema"), { contrast: 0.35, dark: 0.55, color: -0.12 }],
  [tr("Nuit bleue", "Blue night"), { duo: ["#17255c", "#cfe0ff"] }],
  [tr("Corail", "Coral"), { duo: ["#5c1034", "#ffd0b0"] }],
  [tr("Menthe", "Mint"), { duo: ["#0b3d2e", "#d8ffe9"] }],
  [tr("Soleil", "Sunny"), { duo: ["#7a1f3d", "#ffe169"] }],
];

type Picture = CanvasImageSource & { width: number; height: number };
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** Change un tableau RVBA sur place. */
export function adjustPixels(data: Uint8ClampedArray, a: Adjust): void {
  const contrast = 1 + (a.contrast ?? 0) * 0.9;
  const light = (a.light ?? 0) * 110;
  const color = 1 + (a.color ?? 0);
  const warm = (a.warm ?? 0) * 42;
  const fade = (a.fade ?? 0) * 0.38;
  const tone = Uint8ClampedArray.from({ length: 256 }, (_, v) => ((v - 128) * contrast + 128 + light) * (1 - fade) + 190 * fade);
  const duo = a.duo?.map(rgb);
  for (let i = 0; i < data.length; i += 4) {
    if (!data[i + 3]) continue;
    const [r, g, b] = [tone[data[i]], tone[data[i + 1]], tone[data[i + 2]]];
    const grey = r * 0.299 + g * 0.587 + b * 0.114;
    if (duo) for (let c = 0; c < 3; c++) data[i + c] = duo[0][c] + ((duo[1][c] - duo[0][c]) * grey) / 255;
    else {
      data[i] = grey + (r - grey) * color + warm;
      data[i + 1] = grey + (g - grey) * color + warm * 0.18;
      data[i + 2] = grey + (b - grey) * color - warm;
    }
  }
}

const cache = new WeakMap<object, Map<string, HTMLCanvasElement>>();
/** Photo retouchée, gardée en mémoire. `max` : côté le plus long ; petit pour l'écran, entier pour l'export. */
export function filtered(image: Picture, adjust: Adjust | undefined, max: number): Picture {
  if (!adjust || !Object.values(adjust).some(Boolean) || !image.width) return image;
  const key = `${max}${JSON.stringify(adjust)}`;
  let known = cache.get(image);
  if (!known) cache.set(image, (known = new Map()));
  const found = known.get(key);
  if (found) return found;
  const k = Math.min(1, max / Math.max(image.width, image.height));
  const out = document.createElement("canvas");
  out.width = Math.max(1, Math.round(image.width * k));
  out.height = Math.max(1, Math.round(image.height * k));
  const ctx = out.getContext("2d", { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = "high";
  if (adjust.blur) {
    // Réduire puis agrandir : un flou doux, rapide sur téléphone.
    const small = document.createElement("canvas");
    const s = 1 / (1 + adjust.blur * (Math.max(out.width, out.height) / 34));
    small.width = Math.max(2, Math.round(out.width * s));
    small.height = Math.max(2, Math.round(out.height * s));
    const c = small.getContext("2d")!;
    c.imageSmoothingQuality = "high";
    c.drawImage(image, 0, 0, small.width, small.height);
    ctx.drawImage(small, 0, 0, out.width, out.height);
  } else ctx.drawImage(image, 0, 0, out.width, out.height);
  const pixels = ctx.getImageData(0, 0, out.width, out.height);
  adjustPixels(pixels.data, adjust);
  ctx.putImageData(pixels, 0, 0);
  if (adjust.dark) {
    const r = Math.hypot(out.width, out.height) / 2;
    const shade = ctx.createRadialGradient(out.width / 2, out.height / 2, r * 0.45, out.width / 2, out.height / 2, r);
    shade.addColorStop(0, "rgba(0,0,0,0)");
    shade.addColorStop(1, `rgba(0,0,0,${adjust.dark * 0.8})`);
    ctx.globalCompositeOperation = "source-atop";
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, out.width, out.height);
  }
  known.set(key, out);
  // Un curseur qui glisse crée beaucoup de versions : on garde les dernières.
  if (known.size > 16) known.delete(known.keys().next().value!);
  return out;
}

/** Couleurs principales d'une image, bien différentes les unes des autres. */
export function mainColors(image: Picture, count = 5): string[] {
  const c = document.createElement("canvas");
  c.width = c.height = 48;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(image, 0, 0, 48, 48);
  const { data } = ctx.getImageData(0, 0, 48, 48);
  const bins = new Map<number, number[]>();
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue;
    const key = ((data[i] >> 5) << 6) | ((data[i + 1] >> 5) << 3) | (data[i + 2] >> 5);
    const bin = bins.get(key) ?? [0, 0, 0, 0];
    for (let k = 0; k < 3; k++) bin[k] += data[i + k];
    bin[3]++;
    bins.set(key, bin);
  }
  const found: number[][] = [];
  for (const [r, g, b, n] of [...bins.values()].sort((x, y) => y[3] - x[3])) {
    const color = [r / n, g / n, b / n];
    if (found.every((f) => Math.hypot(...f.map((v, i) => v - color[i])) > 56)) found.push(color);
    if (found.length === count) break;
  }
  return found.map((f) => `#${f.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`);
}
