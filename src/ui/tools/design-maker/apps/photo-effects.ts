import { tr } from "../../../../i18n/tr.ts";
import { h } from "../../../dom.ts";

/** Effets sur une photo : une nouvelle image, l'originale reste dans « Importer ». */
export type Effect = "duo" | "pixel" | "comic" | "glitch" | "poster" | "sketch" | "blocks" | "old";
export const EFFECTS: [Effect, string][] = [["duo", tr("Deux couleurs", "Duotone")], ["comic", tr("Points BD", "Comic dots")], ["poster", tr("Sérigraphie", "Screen print")], ["glitch", tr("Décalage", "Glitch")], ["pixel", tr("Pixels", "Pixels")], ["sketch", tr("Croquis", "Sketch")], ["blocks", tr("Mosaïque ronde", "Round mosaic")], ["old", tr("Photo ancienne", "Old photo")]];
const rgb = (hex: string) => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };

export function applyEffect(image: CanvasImageSource & { width: number; height: number }, effect: Effect, dark: string, light: string, max: number): HTMLCanvasElement {
  const k = Math.min(1, max / Math.max(image.width, image.height));
  const [w, hh] = [Math.max(1, Math.round(image.width * k)), Math.max(1, Math.round(image.height * k))];
  const canvas = h("canvas", { width: w, height: hh });
  const c = canvas.getContext("2d", { willReadFrequently: true })!;
  c.drawImage(image, 0, 0, w, hh);
  const data = c.getImageData(0, 0, w, hh);
  const px = data.data;
  const gray = new Float32Array(w * hh);
  for (let i = 0; i < gray.length; i++) gray[i] = (px[i * 4] * 0.299 + px[i * 4 + 1] * 0.587 + px[i * 4 + 2] * 0.114) / 255;
  const [a, b] = [rgb(dark), rgb(light)];
  const step = Math.max(3, Math.round(Math.max(w, hh) / 90));
  /** Couleur moyenne d'une case ; les cases vides (photo détourée) sont sautées. */
  const cells = (make: (x: number, y: number, r: number, g: number, bl: number, tone: number) => void) => {
    for (let y = 0; y < hh; y += step) for (let x = 0; x < w; x += step) {
      let [r, g, bl, n, t] = [0, 0, 0, 0, 0];
      for (let yy = y; yy < Math.min(hh, y + step); yy += 2) for (let xx = x; xx < Math.min(w, x + step); xx += 2) { const i = yy * w + xx; if (px[i * 4 + 3] < 128) continue; r += px[i * 4]; g += px[i * 4 + 1]; bl += px[i * 4 + 2]; t += gray[i]; n++; }
      if (n) make(x, y, r / n, g / n, bl / n, t / n);
    }
  };
  if (effect === "duo" || effect === "poster" || effect === "old") {
    for (let i = 0; i < gray.length; i++) {
      let t = gray[i];
      if (effect === "poster") t = Math.min(1, Math.floor(t * 4) / 3);
      if (effect === "old") { const v = 1 - 0.55 * (Math.hypot((i % w) / w - 0.5, Math.floor(i / w) / hh - 0.5) * 1.4) ** 2; const g = (t * 0.86 + 0.1 + (((i * 7919) % 97) / 97 - 0.5) * 0.07) * v; px[i * 4] = g * 255 * 1.05; px[i * 4 + 1] = g * 232; px[i * 4 + 2] = g * 190; continue; }
      for (let j = 0; j < 3; j++) px[i * 4 + j] = a[j] + (b[j] - a[j]) * t;
    }
    c.putImageData(data, 0, 0);
  } else if (effect === "glitch") {
    const src = px.slice();
    const move = Math.round(w * 0.014);
    for (let y = 0; y < hh; y++) { const band = Math.floor(y / (hh / 24)); const extra = band % 7 === 3 ? move * 2 : band % 11 === 5 ? -move * 2 : 0; for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; const at = (dx: number) => (y * w + Math.max(0, Math.min(w - 1, x + dx + extra))) * 4; px[i] = src[at(move)]; px[i + 1] = src[at(0) + 1]; px[i + 2] = src[at(-move) + 2]; px[i + 3] = Math.max(src[at(move) + 3], src[at(0) + 3], src[at(-move) + 3]); } }
    c.putImageData(data, 0, 0);
  } else if (effect === "sketch") {
    for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) { const i = y * w + x; const right = gray[i + (x < w - 1 ? 1 : 0)]; const low = gray[i + (y < hh - 1 ? w : 0)]; const edge = Math.min(1, (Math.abs(gray[i] - right) + Math.abs(gray[i] - low)) * 7); const hatch = gray[i] < 0.3 && (x + y) % 6 < 2 ? 0.3 : 0; const v = 1 - Math.max(edge, hatch); for (let j = 0; j < 3; j++) px[i * 4 + j] = a[j] + (255 - a[j]) * v; }
    c.putImageData(data, 0, 0);
  } else {
    c.clearRect(0, 0, w, hh);
    cells((x, y, r, g, bl, tone) => {
      if (effect === "pixel") { c.fillStyle = `rgb(${r},${g},${bl})`; c.fillRect(x, y, step, step); return; }
      if (effect === "comic") { c.fillStyle = light; c.fillRect(x, y, step, step); }
      c.fillStyle = effect === "comic" ? dark : `rgb(${r},${g},${bl})`;
      c.beginPath(); c.arc(x + step / 2, y + step / 2, effect === "comic" ? step * 0.72 * Math.sqrt(1 - tone) : step * 0.47, 0, 7); c.fill();
    });
  }
  return canvas;
}
