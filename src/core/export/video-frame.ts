/** Dessine une image de la vidéo dans le format demandé : recadrée autour de `at` (0 à 1), ou entière sur des bords flous. */
type Draw = (sx: number, sy: number, sw: number, sh: number, dx: number, dy: number, dw: number, dh: number, to: OffscreenCanvasRenderingContext2D) => void;
let tiny: OffscreenCanvasRenderingContext2D | null = null;
export function drawFrame(ctx: OffscreenCanvasRenderingContext2D, w: number, h: number, sw: number, sh: number, at: number, whole: boolean, draw: Draw): void {
  const k = Math.max(w / sw, h / sh);
  const [cw, ch] = [w / k, h / k];
  if (!whole) { draw((sw - cw) * at, (sh - ch) * at, cw, ch, 0, 0, w, h, ctx); return; }
  // Une image de 24 pixels agrandie donne un flou doux, dans tous les navigateurs.
  tiny ??= new OffscreenCanvas(24, 24).getContext("2d")!;
  draw((sw - cw) / 2, (sh - ch) / 2, cw, ch, 0, 0, 24, 24, tiny);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(tiny.canvas, 1, 1, 22, 22, 0, 0, w, h);
  const fit = Math.min(w / sw, h / sh);
  draw(0, 0, sw, sh, (w - sw * fit) / 2, (h - sh * fit) / 2, sw * fit, sh * fit, ctx);
}
