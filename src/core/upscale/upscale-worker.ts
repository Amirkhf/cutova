/// <reference lib="webworker" />
/**
 * Worker d'upscaling IA : charge Real-ESRGAN via onnxruntime-web (WebGPU si dispo, sinon
 * WASM), traite l'image en tuiles 512×512 avec marges de contexte pour limiter les artefacts
 * de bord, renvoie les pixels RGBA 4× en Transferable. Indépendant du worker de détourage.
 */
import * as ort from "onnxruntime-web";
import { MODEL_BASE_URL, remoteOrtDir } from "../model/remote.ts";
import { createOpfsCache } from "../model/opfs-cache.ts";
import { getUpscaleModelInfo } from "../model/model-source.ts";
import { getWebGpuSupport, createMaxDevice } from "../inference/webgpu-support.ts";
import { wasmThreadCount } from "../inference/inference-utils.ts";
import { MAX_UPSCALE_INPUT_PIXELS, fitWithinPixelBudget } from "../limits/device-limits.ts";
import type { UpscaleMainToWorker, UpscaleWorkerToMain, UpscaleEngine } from "./upscale-protocol.ts";

const workerSelf = self as DedicatedWorkerGlobalScope;

function post(msg: UpscaleWorkerToMain, transfer?: Transferable[]): void {
  workerSelf.postMessage(msg, transfer ? { transfer } : undefined);
}

ort.env.wasm.numThreads = wasmThreadCount(navigator.hardwareConcurrency, self.crossOriginIsolated);

async function configureWasmPaths(useWebGpu: boolean): Promise<void> {
  const remoteDir = remoteOrtDir();
  if (useWebGpu) {
    const mjs = (await import("onnxruntime-web/ort-wasm-simd-threaded.asyncify.mjs?url")).default;
    const wasm = remoteDir
      ? `${remoteDir}ort-wasm-simd-threaded.asyncify.wasm`
      : (await import("onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm?url")).default;
    ort.env.wasm.wasmPaths = { mjs, wasm };
  } else {
    const mjs = (await import("onnxruntime-web/ort-wasm-simd-threaded.mjs?url")).default;
    const wasm = remoteDir
      ? `${remoteDir}ort-wasm-simd-threaded.wasm`
      : (await import("onnxruntime-web/ort-wasm-simd-threaded.wasm?url")).default;
    ort.env.wasm.wasmPaths = { mjs, wasm };
  }
}

function buildModelUrl(repoId: string, revision: string, path: string): string {
  if (MODEL_BASE_URL) return `${MODEL_BASE_URL}/${repoId}/resolve/${revision}/${path}`;
  return `/models/${repoId}/${path}`;
}

async function fetchModel(url: string): Promise<ArrayBuffer> {
  const opfsCache = await createOpfsCache();

  if (opfsCache) {
    const cached = await opfsCache.match(url);
    if (cached) return cached.arrayBuffer();

    const fetchResp = await fetch(url);
    if (!fetchResp.ok) throw new Error(`HTTP ${fetchResp.status} ${url}`);
    await opfsCache.put(url, fetchResp, ({ loaded, total }) => {
      post({ type: "progress", file: url, loaded, total });
    });
    const fromCache = await opfsCache.match(url);
    if (fromCache) return fromCache.arrayBuffer();
  }

  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status} ${url}`);
  const total = Number(response.headers.get("Content-Length") ?? 0);
  const chunks: Uint8Array[] = [];
  let loaded = 0;
  const reader = response.body!.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.byteLength;
    post({ type: "progress", file: url, loaded, total });
  }
  const buffer = new Uint8Array(loaded);
  let offset = 0;
  for (const chunk of chunks) {
    buffer.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return buffer.buffer;
}

interface LoadedSession {
  session: ort.InferenceSession;
  engine: UpscaleEngine;
  inputName: string;
  outputName: string;
}

let sessionPromise: Promise<LoadedSession> | null = null;

async function ensureSession(): Promise<LoadedSession> {
  if (sessionPromise) return sessionPromise;
  sessionPromise = (async (): Promise<LoadedSession> => {
    const { repoId, revision, weightsPath } = getUpscaleModelInfo();
    const modelUrl = buildModelUrl(repoId, revision, weightsPath);
    const modelBuffer = await fetchModel(modelUrl);

    const gpuSupport = await getWebGpuSupport();
    if (gpuSupport.available) {
      try {
        await configureWasmPaths(true);
        const device = await createMaxDevice(gpuSupport);
        // Set device before first session creation.
        (ort.env.webgpu as unknown as { device: GPUDevice }).device = device;
        const session = await ort.InferenceSession.create(modelBuffer, {
          executionProviders: ["webgpu"],
        });
        console.info("[cutova-upscale] Session WebGPU créée.");
        return { session, engine: "webgpu", inputName: session.inputNames[0]!, outputName: session.outputNames[0]! };
      } catch (err) {
        console.warn("[cutova-upscale] WebGPU échoué, repli WASM.", err);
      }
    }

    await configureWasmPaths(false);
    const session = await ort.InferenceSession.create(modelBuffer, {
      executionProviders: ["wasm"],
      enableCpuMemArena: false,
      enableMemPattern: false,
    });
    console.info("[cutova-upscale] Session WASM créée.");
    return { session, engine: "wasm", inputName: session.inputNames[0]!, outputName: session.outputNames[0]! };
  })();
  sessionPromise.catch(() => {
    sessionPromise = null;
  });
  return sessionPromise;
}

// --- Traitement en tuiles ---
const TILE_IN = 512;    // tuile d'entrée (px)
const TILE_MARGIN = 16; // marges de contexte autour de chaque tuile (réduit les artefacts de bord)
const SCALE = 4;        // facteur d'agrandissement Real-ESRGAN x4

/** Découpe un axe en tuiles non chevauchantes : [(position, taille), ...] */
function tileCuts(length: number, tileSize: number): [number, number][] {
  const cuts: [number, number][] = [];
  for (let pos = 0; pos < length; pos += tileSize) {
    cuts.push([pos, Math.min(tileSize, length - pos)]);
  }
  return cuts;
}

/**
 * Extrait une tuile (avec marges de contexte miroir aux bords) et la convertit en
 * float32 NCHW [0,1]. Renvoie également les offsets pour retrouver la zone réelle.
 */
function extractTile(
  pixels: Uint8ClampedArray,
  imgW: number,
  imgH: number,
  tx: number,
  ty: number,
  tw: number,
  th: number,
): { nchw: Float32Array; readW: number; readH: number; offX: number; offY: number } {
  const x0 = Math.max(0, tx - TILE_MARGIN);
  const y0 = Math.max(0, ty - TILE_MARGIN);
  const x1 = Math.min(imgW, tx + tw + TILE_MARGIN);
  const y1 = Math.min(imgH, ty + th + TILE_MARGIN);
  const readW = x1 - x0;
  const readH = y1 - y0;
  // offset du coin de la tuile réelle à l'intérieur du buffer élargi
  const offX = tx - x0;
  const offY = ty - y0;

  const nchw = new Float32Array(3 * readH * readW);
  const plane = readH * readW;
  for (let y = 0; y < readH; y++) {
    for (let x = 0; x < readW; x++) {
      const src = ((y0 + y) * imgW + (x0 + x)) * 4;
      const dst = y * readW + x;
      nchw[dst] = pixels[src]! / 255;
      nchw[plane + dst] = pixels[src + 1]! / 255;
      nchw[2 * plane + dst] = pixels[src + 2]! / 255;
    }
  }
  return { nchw, readW, readH, offX, offY };
}

/** Écrit la zone réelle d'une tuile (hors marges) dans le buffer de sortie RGBA. */
function writeTileToOutput(
  output: Uint8ClampedArray,
  outW: number,
  tileData: Float32Array,
  tileOutW: number,
  tileOutH: number,
  offX: number,
  offY: number,
  dstX: number,
  dstY: number,
  copyW: number,
  copyH: number,
): void {
  const plane = tileOutH * tileOutW;
  for (let y = 0; y < copyH; y++) {
    for (let x = 0; x < copyW; x++) {
      const src = (offY + y) * tileOutW + (offX + x);
      const dst = ((dstY + y) * outW + (dstX + x)) * 4;
      output[dst] = Math.round(Math.min(1, Math.max(0, tileData[src]!)) * 255);
      output[dst + 1] = Math.round(Math.min(1, Math.max(0, tileData[plane + src]!)) * 255);
      output[dst + 2] = Math.round(Math.min(1, Math.max(0, tileData[2 * plane + src]!)) * 255);
      output[dst + 3] = 255;
    }
  }
}

async function runUpscale(requestId: number, bitmap: ImageBitmap): Promise<void> {
  try {
    const { session, engine, inputName, outputName } = await ensureSession();
    void engine; // used by client, not needed here

    // Réduire si nécessaire
    const { width: inW, height: inH } = fitWithinPixelBudget(
      { width: bitmap.width, height: bitmap.height },
      MAX_UPSCALE_INPUT_PIXELS,
    );

    const srcCanvas = new OffscreenCanvas(inW, inH);
    const ctx = srcCanvas.getContext("2d");
    if (!ctx) throw new Error("OffscreenCanvas 2D indisponible");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, 0, 0, inW, inH);
    const { data: pixels } = ctx.getImageData(0, 0, inW, inH);

    const outW = inW * SCALE;
    const outH = inH * SCALE;
    const result = new Uint8ClampedArray(outW * outH * 4);

    const xCuts = tileCuts(inW, TILE_IN);
    const yCuts = tileCuts(inH, TILE_IN);
    const tilesTotal = xCuts.length * yCuts.length;
    let tilesDone = 0;
    const started = performance.now();

    for (const [ty, th] of yCuts) {
      for (const [tx, tw] of xCuts) {
        const { nchw, readW, readH, offX, offY } = extractTile(pixels, inW, inH, tx, ty, tw, th);

        const inputTensor = new ort.Tensor("float32", nchw, [1, 3, readH, readW]);
        const feeds: Record<string, ort.Tensor> = { [inputName]: inputTensor };
        const outputs = await session.run(feeds);
        const outTensor = (outputs[outputName] ?? Object.values(outputs)[0])!;
        const outData = outTensor.data as Float32Array;
        const outTileW = readW * SCALE;
        const outTileH = readH * SCALE;

        writeTileToOutput(result, outW, outData, outTileW, outTileH, offX * SCALE, offY * SCALE, tx * SCALE, ty * SCALE, tw * SCALE, th * SCALE);

        tilesDone++;
        post({ type: "stage", requestId, tilesTotal, tilesDone });
      }
    }

    const elapsedMs = Math.round(performance.now() - started);
    post({ type: "result", requestId, data: result, width: outW, height: outH, elapsedMs }, [result.buffer]);
  } catch (err) {
    post({ type: "error", requestId, message: err instanceof Error ? err.message : String(err) });
  } finally {
    bitmap.close();
  }
}

// --- File d'attente ---
let processing = false;
const queue: { requestId: number; bitmap: ImageBitmap }[] = [];

async function drain(): Promise<void> {
  if (processing) return;
  processing = true;
  try {
    let job;
    while ((job = queue.shift())) {
      await runUpscale(job.requestId, job.bitmap);
    }
  } finally {
    processing = false;
  }
}

self.addEventListener("message", (event: MessageEvent<UpscaleMainToWorker>) => {
  const msg = event.data;
  if (msg.type === "load") {
    ensureSession()
      .then((s) => post({ type: "ready", engine: s.engine }))
      .catch((err) => post({ type: "error", requestId: null, message: err instanceof Error ? err.message : String(err) }));
    return;
  }
  if (msg.type === "run") {
    queue.push({ requestId: msg.requestId, bitmap: msg.bitmap });
    void drain();
  }
});
