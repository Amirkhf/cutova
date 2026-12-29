import { tr } from "../../../i18n/tr.ts";
import { h } from "../../dom.ts";
import type { Cv, PhotoShape } from "./cv-model.ts";

export const SHAPES: Record<PhotoShape, string> = {
  circle: tr("Rond", "Circle"), rounded: tr("Coins doux", "Soft corners"), square: tr("Carré", "Square"), portrait: tr("Portrait", "Portrait"), arch: tr("Arche", "Arch"), squircle: tr("Carré rond", "Squircle"), hexagon: tr("Hexagone", "Hexagon"), blob: tr("Galet", "Pebble"),
};
/** Hauteur par rapport à la largeur. */
const RATIO: Record<PhotoShape, number> = { circle: 1, rounded: 1, square: 1, portrait: 1.28, arch: 1.28, hexagon: 1.1, blob: 1, squircle: 1 };

export function shapePath(shape: PhotoShape, w: number, h: number): Path2D {
  const p = new Path2D();
  if (shape === "circle") p.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, 2 * Math.PI);
  else if (shape === "rounded") p.roundRect(0, 0, w, h, w * 0.1);
  else if (shape === "arch") p.roundRect(0, 0, w, h, [w / 2, w / 2, 0, 0]);
  else if (shape === "hexagon") { p.moveTo(w / 2, 0); for (const [x, y] of [[1, 0.25], [1, 0.75], [0.5, 1], [0, 0.75], [0, 0.25]]) p.lineTo(x * w, y * h); p.closePath(); }
  else if (shape === "blob") { p.moveTo(w * 0.5, 0); p.bezierCurveTo(w * 0.86, -h * 0.02, w * 1.04, h * 0.34, w * 0.97, h * 0.62); p.bezierCurveTo(w * 0.9, h * 0.93, w * 0.58, h * 1.04, w * 0.33, h * 0.97); p.bezierCurveTo(w * 0.06, h * 0.89, -w * 0.05, h * 0.58, w * 0.03, h * 0.34); p.bezierCurveTo(w * 0.1, h * 0.12, w * 0.26, h * 0.01, w * 0.5, 0); }
  else if (shape === "squircle") { for (let i = 0; i <= 120; i++) { const a = (i / 120) * 2 * Math.PI; const c = Math.cos(a); const s = Math.sin(a); p.lineTo(w / 2 + (w / 2) * Math.sign(c) * Math.abs(c) ** 0.5, h / 2 + (h / 2) * Math.sign(s) * Math.abs(s) ** 0.5); } p.closePath(); }
  else p.rect(0, 0, w, h);
  return p;
}

async function decode(src: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}

/** Réduit la photo choisie : assez grande pour l'impression, assez légère pour être gardée. */
export async function readPhoto(file: Blob): Promise<string> {
  const image = await createImageBitmap(file, { imageOrientation: "from-image" });
  const k = Math.min(1, 1000 / Math.max(image.width, image.height));
  const canvas = h("canvas", { width: Math.round(image.width * k), height: Math.round(image.height * k) });
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  return canvas.toDataURL("image/jpeg", 0.88);
}

/** Dessine la photo dans sa forme. Le résultat est une image PNG : même rendu à l'écran et dans le PDF. */
export async function shapePhoto(source: string, shape: PhotoShape, view: NonNullable<Cv["photoView"]>): Promise<string> {
  const image = await decode(source);
  const w = 360;
  const height = Math.round(w * RATIO[shape]);
  const canvas = h("canvas", { width: w, height });
  const ctx = canvas.getContext("2d")!;
  ctx.clip(shapePath(shape, w, height));
  const k = Math.max(w / image.naturalWidth, height / image.naturalHeight) * view.zoom;
  const dw = image.naturalWidth * k;
  const dh = image.naturalHeight * k;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, (w - dw) * view.x, (height - dh) * view.y, dw, dh);
  return canvas.toDataURL("image/png");
}

/** Un peu plus de haut que de bas : les visages sont souvent dans le tiers supérieur. */
export const FACE_VIEW = { zoom: 1, x: 0.5, y: 0.2 };
