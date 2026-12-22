import { describe, expect, it } from "vitest";
import { wasmThreadCount, shouldAutoWarmup } from "../../src/core/inference/inference-utils.ts";

describe("wasmThreadCount", () => {
  it("retourne 1 quand crossOriginIsolated est false (WASM mono-thread)", () => {
    expect(wasmThreadCount(1, false)).toBe(1);
    expect(wasmThreadCount(8, false)).toBe(1);
    expect(wasmThreadCount(16, false)).toBe(1);
    expect(wasmThreadCount(0, false)).toBe(1);
  });

  it("plafonne à 8 sur les machines très multi-cœurs", () => {
    expect(wasmThreadCount(16, true)).toBe(8);
    expect(wasmThreadCount(32, true)).toBe(8);
    expect(wasmThreadCount(128, true)).toBe(8);
  });

  it("utilise le nombre de cœurs disponibles jusqu'à 8", () => {
    expect(wasmThreadCount(1, true)).toBe(1);
    expect(wasmThreadCount(2, true)).toBe(2);
    expect(wasmThreadCount(4, true)).toBe(4);
    expect(wasmThreadCount(6, true)).toBe(6);
    expect(wasmThreadCount(8, true)).toBe(8);
  });

  it("repli sur 4 quand hardwareConcurrency est 0 (valeur absente)", () => {
    expect(wasmThreadCount(0, true)).toBe(4);
  });
});

describe("shouldAutoWarmup", () => {
  it("déclenche le warm-up pour un moteur GPU sans requête en attente", () => {
    expect(shouldAutoWarmup("webgpu-fp16", 0)).toBe(true);
    expect(shouldAutoWarmup("webgpu-fp32", 0)).toBe(true);
  });

  it("ne déclenche pas le warm-up pour un moteur WASM (20-30 s, trop risqué)", () => {
    expect(shouldAutoWarmup("wasm", 0)).toBe(false);
  });

  it("ne déclenche pas le warm-up quand des vraies requêtes sont déjà en attente", () => {
    expect(shouldAutoWarmup("webgpu-fp16", 1)).toBe(false);
    expect(shouldAutoWarmup("webgpu-fp32", 3)).toBe(false);
    expect(shouldAutoWarmup("wasm", 1)).toBe(false);
  });
});
