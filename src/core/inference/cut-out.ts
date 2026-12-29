import { buildCutout } from "../postprocess/cutout.ts";
import { inferenceEngine } from "./engine-client.ts";

/** Enlève le fond d'une image dans le navigateur. Rend une nouvelle image, à la taille d'origine. */
export async function cutOutCanvas(image: HTMLCanvasElement | HTMLImageElement): Promise<HTMLCanvasElement> {
  await inferenceEngine.preload();
  const [forModel, bitmap] = await Promise.all([createImageBitmap(image), createImageBitmap(image)]);
  const result = await inferenceEngine.run(forModel);
  const { mask } = buildCutout(bitmap, result.mask, result.width, result.height);
  const out = document.createElement("canvas");
  out.width = bitmap.width;
  out.height = bitmap.height;
  const ctx = out.getContext("2d")!;
  ctx.drawImage(bitmap, 0, 0);
  ctx.globalCompositeOperation = "destination-in";
  ctx.drawImage(mask, 0, 0, out.width, out.height);
  bitmap.close();
  return out;
}

export async function cutOutImage(src: string): Promise<string> {
  const image = new Image();
  image.src = src;
  await image.decode();
  return (await cutOutCanvas(image)).toDataURL("image/png");
}
