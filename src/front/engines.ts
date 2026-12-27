/** Détourage et agrandissement des nouvelles pages : mêmes moteurs et mêmes modèles (licences vérifiées) que le reste du site. */
import { inferenceEngine } from "../core/inference/engine-client.ts";
import { buildCutout } from "../core/postprocess/cutout.ts";
import { upscaleClient, type UpscaleResult } from "../core/upscale/upscale-client.ts";

/** `step` : "load" pendant le téléchargement du modèle, "run" ou secondes restantes ensuite. */
type Progress = (part: number, step: "load" | "run" | number) => void;
type Source = { onProgress(listener: (e: { file: string; loaded: number; total: number }) => void): () => void };

/** Avancement de tous les fichiers du modèle, sur les 60 premiers pour cent de la barre. */
function follow(engine: Source, progress?: Progress): () => void {
  const files = new Map<string, [loaded: number, total: number]>();
  return engine.onProgress(({ file, loaded, total }) => {
    files.set(file, [loaded, Math.max(total, loaded)]);
    const [done, all] = [...files.values()].reduce(([a, b], [l, t]) => [a + l, b + t], [0, 0]);
    if (all) progress?.((done / all) * 0.6, "load");
  });
}

/** Transparence du sujet, dans le canal alpha d'une image à la taille de `image`. */
export async function matte(image: HTMLCanvasElement, progress?: Progress): Promise<OffscreenCanvas> {
  const stopFollowing = follow(inferenceEngine, progress);
  try {
    await inferenceEngine.preload();
    progress?.(0.65, "run");
    const [forModel, bitmap] = await Promise.all([createImageBitmap(image), createImageBitmap(image)]);
    const result = await inferenceEngine.run(forModel);
    progress?.(0.9, "run");
    const { mask } = buildCutout(bitmap, result.mask, result.width, result.height);
    bitmap.close();
    return mask;
  } finally {
    stopFollowing();
  }
}

/** Image quatre fois plus grande. La page limite déjà le côté à 2200 px : on ne réduit pas davantage. */
export async function upscale(image: HTMLCanvasElement, progress?: Progress): Promise<UpscaleResult> {
  const stopFollowing = follow(upscaleClient, progress);
  try {
    await upscaleClient.preload();
    const started = performance.now();
    return await upscaleClient.run(await createImageBitmap(image), ({ tilesDone, tilesTotal }) => progress?.(tilesDone / tilesTotal, Math.ceil(((performance.now() - started) / tilesDone) * (tilesTotal - tilesDone) / 1000)), image.width * image.height);
  } finally {
    stopFollowing();
  }
}

export const stop = (kind: "cut" | "up"): void => (kind === "cut" ? inferenceEngine : upscaleClient).stop();
