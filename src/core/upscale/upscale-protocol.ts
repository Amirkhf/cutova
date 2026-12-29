/** Messages entre le thread principal et le worker d'upscaling. */

export type UpscaleEngine = "webgpu" | "wasm";

export interface UpscaleLoadRequest {
  type: "load";
}

export interface UpscaleRunRequest {
  type: "run";
  requestId: number;
  bitmap: ImageBitmap;
  /** Au-delà, l'image est réduite avant le calcul. Par défaut : MAX_UPSCALE_INPUT_PIXELS. */
  maxPixels?: number;
}

export type UpscaleMainToWorker = UpscaleLoadRequest | UpscaleRunRequest;

export interface UpscaleReadyResponse {
  type: "ready";
  engine: UpscaleEngine;
}

export interface UpscaleProgressResponse {
  type: "progress";
  file: string;
  loaded: number;
  total: number;
}

/** Avancement tuile par tuile (Real-ESRGAN traite par blocs de 512×512). */
export interface UpscaleStageResponse {
  type: "stage";
  requestId: number;
  tilesTotal: number;
  tilesDone: number;
}

export interface UpscaleResultResponse {
  type: "result";
  requestId: number;
  /** Pixels RGBA uint8, transférables. */
  data: Uint8ClampedArray;
  width: number;
  height: number;
  elapsedMs: number;
}

export interface UpscaleErrorResponse {
  type: "error";
  requestId: number | null;
  message: string;
}

export type UpscaleWorkerToMain =
  | UpscaleReadyResponse
  | UpscaleProgressResponse
  | UpscaleStageResponse
  | UpscaleResultResponse
  | UpscaleErrorResponse;
