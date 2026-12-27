/**
 * Client d'upscaling (thread principal) : file d'attente, gestion du worker, événements de
 * progression et de tuiles. Suit la même architecture qu'engine-client.ts.
 */
import { track } from "../analytics/analytics.ts";
import type { UpscaleEngine, UpscaleMainToWorker, UpscaleWorkerToMain } from "./upscale-protocol.ts";

export interface UpscaleResult {
  data: Uint8ClampedArray;
  width: number;
  height: number;
  elapsedMs: number;
  engine: UpscaleEngine;
}

export interface UpscaleProgressEvent {
  file: string;
  loaded: number;
  total: number;
}

export interface UpscaleTileEvent {
  tilesTotal: number;
  tilesDone: number;
}

type ProgressListener = (event: UpscaleProgressEvent) => void;

class UpscaleEngineClient {
  private worker: Worker | null = null;
  private nextRequestId = 1;
  private pending = new Map<
    number,
    {
      resolve: (r: UpscaleResult) => void;
      reject: (e: Error) => void;
      onTile?: (e: UpscaleTileEvent) => void;
    }
  >();
  private readyPromise: Promise<UpscaleEngine> | null = null;
  private resolveReady: ((engine: UpscaleEngine) => void) | null = null;
  private rejectReady: ((err: Error) => void) | null = null;
  private progressListeners = new Set<ProgressListener>();
  private resolvedEngine: UpscaleEngine = "wasm";

  private ensureWorker(): Worker {
    if (this.worker) return this.worker;
    const worker = new Worker(new URL("./upscale-worker.ts", import.meta.url), { type: "module" });
    worker.addEventListener("message", (event: MessageEvent<UpscaleWorkerToMain>) => this.handleMessage(event.data));
    worker.addEventListener("error", (event) => {
      if (worker !== this.worker) return;
      const error = new Error(event.message || "Upscale worker error");
      this.rejectReady?.(error);
      for (const { reject } of this.pending.values()) reject(error);
      this.pending.clear();
      this.discardWorker();
    });
    this.worker = worker;
    return worker;
  }

  private discardWorker(): void {
    this.worker?.terminate();
    this.worker = null;
    if (this.pending.size > 0) {
      const error = new Error("Upscale worker terminated");
      for (const { reject } of this.pending.values()) reject(error);
      this.pending.clear();
    }
    this.readyPromise = null;
    this.resolveReady = null;
    this.rejectReady = null;
  }

  private send(message: UpscaleMainToWorker, transfer?: Transferable[]): void {
    const worker = this.ensureWorker();
    if (transfer) worker.postMessage(message, transfer);
    else worker.postMessage(message);
  }

  private handleMessage(message: UpscaleWorkerToMain): void {
    switch (message.type) {
      case "ready":
        this.resolvedEngine = message.engine;
        this.resolveReady?.(message.engine);
        break;
      case "progress":
        for (const listener of this.progressListeners) listener(message);
        break;
      case "stage": {
        this.pending.get(message.requestId)?.onTile?.({ tilesTotal: message.tilesTotal, tilesDone: message.tilesDone });
        break;
      }
      case "result": {
        const job = this.pending.get(message.requestId);
        this.pending.delete(message.requestId);
        if (job) {
          track({ type: "tool_used", tool: "upscale" });
          job.resolve({ data: message.data, width: message.width, height: message.height, elapsedMs: message.elapsedMs, engine: this.resolvedEngine });
        }
        break;
      }
      case "error": {
        const error = new Error(message.message);
        if (message.requestId === null) {
          this.rejectReady?.(error);
        } else {
          const job = this.pending.get(message.requestId);
          this.pending.delete(message.requestId);
          job?.reject(error);
        }
        if (this.pending.size === 0) this.discardWorker();
        break;
      }
    }
  }

  preload(): Promise<UpscaleEngine> {
    if (!this.readyPromise) {
      this.readyPromise = new Promise<UpscaleEngine>((resolve, reject) => {
        this.resolveReady = resolve;
        this.rejectReady = reject;
      });
      this.readyPromise.catch(() => undefined);
      this.send({ type: "load" });
    }
    return this.readyPromise;
  }

  /** Arrêt demandé par la personne : le calcul en cours est abandonné, le prochain appel repart d'un worker neuf. */
  stop(): void {
    const error = new DOMException("", "AbortError");
    this.rejectReady?.(error);
    for (const { reject } of this.pending.values()) reject(error);
    this.pending.clear();
    this.discardWorker();
  }

  onProgress(listener: ProgressListener): () => void {
    this.progressListeners.add(listener);
    return () => this.progressListeners.delete(listener);
  }

  run(bitmap: ImageBitmap, onTile?: (e: UpscaleTileEvent) => void, maxPixels?: number): Promise<UpscaleResult> {
    void this.preload();
    const requestId = this.nextRequestId++;
    return new Promise<UpscaleResult>((resolve, reject) => {
      this.pending.set(requestId, { resolve, reject, onTile });
      this.send({ type: "run", requestId, bitmap, maxPixels }, [bitmap]);
    });
  }
}

export const upscaleClient = new UpscaleEngineClient();
