/**
 * Outils image « vague 2 » — logique pixel pure (testée), sans DOM.
 * Tout s'exécute dans le navigateur : aucune image n'est envoyée.
 */

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

export function hexToRgb(hex: string): Rgb {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return { r: 255, g: 255, b: 255 };
  const n = parseInt(m[1]!, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

export function rgbToHex({ r, g, b }: Rgb): string {
  const h = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
  return `#${h(r)}${h(g)}${h(b)}`;
}

/** Couleur moyenne des 4 coins (le fond d'un logo / d'une signature y est presque toujours). */
export function cornerColor(data: Uint8ClampedArray, width: number, height: number): Rgb {
  const pts: [number, number][] = [
    [0, 0],
    [width - 1, 0],
    [0, height - 1],
    [width - 1, height - 1],
  ];
  let r = 0,
    g = 0,
    b = 0;
  for (const [x, y] of pts) {
    const i = (y * width + x) * 4;
    r += data[i]!;
    g += data[i + 1]!;
    b += data[i + 2]!;
  }
  return { r: r / 4, g: g / 4, b: b / 4 };
}

/**
 * Rend transparente la couleur `key` (logo, signature) : alpha 0 sous la tolérance,
 * dégradé doux sur `feather` pour éviter les bords crénelés et le halo.
 * La couleur des pixels semi-transparents est « décontaminée » (on retire la part du fond).
 * Modifie `data` sur place.
 */
export function makeColorTransparent(data: Uint8ClampedArray, key: Rgb, tolerance: number, feather = 40): void {
  const tol = Math.max(0, tolerance);
  const soft = Math.max(1, feather);
  for (let i = 0; i < data.length; i += 4) {
    const dr = data[i]! - key.r;
    const dg = data[i + 1]! - key.g;
    const db = data[i + 2]! - key.b;
    const dist = Math.sqrt(dr * dr + dg * dg + db * db);
    const keep = Math.max(0, Math.min(1, (dist - tol) / soft));
    const alpha = Math.round(keep * (data[i + 3]! / 255) * 255);
    if (alpha === 0) {
      data[i + 3] = 0;
      continue;
    }
    if (keep < 1) {
      // Décontamination : couleur observée = keep*sujet + (1-keep)*fond.
      for (let c = 0; c < 3; c++) {
        const keyC = c === 0 ? key.r : c === 1 ? key.g : key.b;
        data[i + c] = Math.max(0, Math.min(255, Math.round((data[i + c]! - (1 - keep) * keyC) / keep)));
      }
    }
    data[i + 3] = alpha;
  }
}

/** Signature : encre sombre sur papier clair → noir sur transparent, recadrable ensuite. */
export function signatureToTransparent(data: Uint8ClampedArray, strength = 50): void {
  // Seuil doux : luminance > haut → transparent, < bas → encre pleine.
  const hi = 245 - strength; // force 0..100 → haut 245..145
  const lo = Math.max(20, hi - 110);
  for (let i = 0; i < data.length; i += 4) {
    const lum = 0.299 * data[i]! + 0.587 * data[i + 1]! + 0.114 * data[i + 2]!;
    const keep = Math.max(0, Math.min(1, (hi - lum) / (hi - lo)));
    data[i] = 20;
    data[i + 1] = 22;
    data[i + 2] = 26;
    data[i + 3] = Math.round(keep * (data[i + 3]! / 255) * 255);
  }
}

/** Boîte englobante des pixels non transparents (recadrage signature/logo), null si tout est vide. */
export function contentBounds(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  alphaMin = 8,
): { x: number; y: number; width: number; height: number } | null {
  let minX = width,
    minY = height,
    maxX = -1,
    maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3]! > alphaMin) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return null;
  return { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 };
}

export interface EnhanceSuggestion {
  brightness: number;
  contrast: number;
  saturation: number;
  sharpness: number;
}

/**
 * Amélioration auto : éclaircit une photo sombre, redonne du contraste et des couleurs.
 * Une photo déjà claire (portrait sur fond blanc) n'est jamais assombrie. Valeurs dans l'échelle de l'éditeur (-100..100).
 */
export function autoEnhance(data: Uint8ClampedArray): EnhanceSuggestion {
  let n = 0,
    sum = 0,
    sumSq = 0,
    satSum = 0;
  const step = Math.max(1, Math.floor(data.length / 4 / 60000)) * 4;
  for (let i = 0; i < data.length; i += step) {
    if (data[i + 3]! < 16) continue;
    const r = data[i]!,
      g = data[i + 1]!,
      b = data[i + 2]!;
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    sum += lum;
    sumSq += lum * lum;
    const mx = Math.max(r, g, b),
      mn = Math.min(r, g, b);
    satSum += mx === 0 ? 0 : (mx - mn) / mx;
    n++;
  }
  if (n === 0) return { brightness: 0, contrast: 0, saturation: 0, sharpness: 25 };
  const mean = sum / n;
  const std = Math.sqrt(Math.max(0, sumSq / n - mean * mean));
  const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, Math.round(v)));
  // applyAdjustments : contraste ±100 → facteur 0,1..1,9 autour de 128, après une luminosité de ±80 niveaux.
  const contrast = clamp(((60 / Math.max(12, std) - 1) / 0.9) * 100, 6, 40);
  return {
    brightness: clamp((128 - 10 / (1 + contrast * 0.009) - mean) / 0.8, 0, 75),
    contrast,
    saturation: clamp((0.32 - satSum / n) * 90, 6, 35),
    sharpness: 30,
  };
}

/** Netteté par masque flou (convolution 3×3), amount 0..100. Modifie `data` sur place. */
export function sharpen(data: Uint8ClampedArray, width: number, height: number, amount: number): void {
  if (amount <= 0 || width < 3 || height < 3) return;
  const k = (amount / 100) * 1.2;
  const src = new Uint8ClampedArray(data);
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = (y * width + x) * 4;
      if (src[i + 3] === 0) continue;
      for (let c = 0; c < 3; c++) {
        const center = src[i + c]!;
        const neighbors =
          src[i - 4 + c]! + src[i + 4 + c]! + src[i - width * 4 + c]! + src[i + width * 4 + c]!;
        data[i + c] = Math.max(0, Math.min(255, Math.round(center + k * (center - neighbors / 4))));
      }
    }
  }
}

/** Formats photo CV / LinkedIn / identité (px). Aucune conformité officielle promise. */
export const ID_FORMATS = [
  { id: "id-35x45", width: 413, height: 531 },
  { id: "cv-600", width: 600, height: 600 },
  { id: "linkedin-800", width: 800, height: 800 },
] as const;

/** Planche 10×15 cm à 300 dpi : copies disposées en grille avec marges. */
export function sheetLayout(
  photoW: number,
  photoH: number,
  sheetW = 1200,
  sheetH = 1800,
  margin = 60,
  gap = 40,
): { x: number; y: number; width: number; height: number }[] {
  const cols = Math.max(1, Math.floor((sheetW - margin * 2 + gap) / (photoW + gap)));
  const rows = Math.max(1, Math.floor((sheetH - margin * 2 + gap) / (photoH + gap)));
  const usedW = cols * photoW + (cols - 1) * gap;
  const usedH = rows * photoH + (rows - 1) * gap;
  const x0 = Math.round((sheetW - usedW) / 2);
  const y0 = Math.round((sheetH - usedH) / 2);
  const cells = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      cells.push({ x: x0 + c * (photoW + gap), y: y0 + r * (photoH + gap), width: photoW, height: photoH });
  return cells;
}
