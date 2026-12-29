/** Projet animé : vidéo MP4 ou GIF, une page après l'autre. */
import { h } from "../../dom.ts";
import type { Ed } from "./ed.ts";
import { drawDesign, secondsOf, settled, type Design } from "./scene.ts";

const FADE = 0.35;
const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);

/** Dessine l'instant `t` de la page, en fondu depuis la précédente. */
function frame(ctx: CanvasRenderingContext2D, ed: Ed, page: Design, before: Design | undefined, t: number, scale: number): void {
  drawDesign(ctx, page, ed.images, { scale, final: true, time: t });
  if (!before || t >= FADE) return;
  const old = h("canvas", { width: ctx.canvas.width, height: ctx.canvas.height });
  drawDesign(old.getContext("2d")!, before, ed.images, { scale, final: true });
  ctx.save();
  ctx.globalAlpha = 1 - t / FADE;
  ctx.drawImage(old, 0, 0);
  ctx.restore();
}

export async function toMp4(ed: Ed, pages: Design[], progress: (value: number) => void): Promise<Blob> {
  const { BufferTarget, CanvasSource, getFirstEncodableVideoCodec, Mp4OutputFormat, Output, QUALITY_HIGH } = await import("mediabunny");
  const { w, h: height } = pages[0];
  const k = Math.min(1, 1920 / Math.max(w, height));
  const canvas = h("canvas", { width: even(w * k), height: even(height * k) });
  const ctx = canvas.getContext("2d")!;
  const codec = await getFirstEncodableVideoCodec(["avc", "hevc", "vp9", "av1"], { width: canvas.width, height: canvas.height });
  if (!codec) throw new Error("codec");
  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target });
  const source = new CanvasSource(canvas, { codec, quality: QUALITY_HIGH });
  output.addVideoTrack(source, { frameRate: 30 });
  await output.start();
  const total = pages.reduce((sum, p) => sum + secondsOf(p), 0);
  let at = 0;
  for (const [i, page] of pages.entries()) {
    const still = Math.max(settled(page), i ? FADE : 0);
    const frames = Math.round(secondsOf(page) * 30);
    for (let f = 0; f < frames; f++) {
      const t = f / 30;
      // Une fois les entrées finies, l'image ne change plus : on la réutilise.
      if (t <= still + 0.05) frame(ctx, ed, page, pages[i - 1], t, canvas.width / page.w);
      await source.add(at + t, 1 / 30);
      if (f % 10 === 0) { progress((at + t) / total); await new Promise((next) => setTimeout(next)); }
    }
    at += frames / 30;
  }
  await output.finalize();
  return new Blob([target.buffer!], { type: "video/mp4" });
}

export async function toGif(ed: Ed, pages: Design[], progress: (value: number) => void): Promise<Blob> {
  const { GIFEncoder, quantize, applyPalette } = await import("gifenc");
  const { w, h: height } = pages[0];
  const k = Math.min(1, 640 / Math.max(w, height));
  const canvas = h("canvas", { width: Math.round(w * k), height: Math.round(height * k) });
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const gif = GIFEncoder();
  const write = (delay: number) => {
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const palette = quantize(data, 256);
    gif.writeFrame(applyPalette(data, palette), canvas.width, canvas.height, { palette, delay });
  };
  for (const [i, page] of pages.entries()) {
    const moving = Math.ceil(settled(page) * 12);
    for (let f = 0; f < moving; f++) { frame(ctx, ed, page, undefined, f / 12, canvas.width / page.w); write(1000 / 12); progress((i + f / moving) / pages.length); await new Promise((next) => setTimeout(next)); }
    // La page finie reste affichée : une seule image suffit.
    drawDesign(ctx, page, ed.images, { scale: canvas.width / page.w, final: true });
    write(Math.max(800, (secondsOf(page) - moving / 12) * 1000));
  }
  gif.finish();
  return new Blob([gif.bytes() as BlobPart], { type: "image/gif" });
}
