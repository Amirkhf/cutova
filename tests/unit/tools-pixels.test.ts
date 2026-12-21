import { describe, expect, it } from "vitest";
import {
  autoEnhance,
  contentBounds,
  cornerColor,
  hexToRgb,
  makeColorTransparent,
  rgbToHex,
  sharpen,
  sheetLayout,
  signatureToTransparent,
} from "../../src/core/tools/pixels.ts";

function img(pixels: [number, number, number, number][]): Uint8ClampedArray {
  return new Uint8ClampedArray(pixels.flat());
}

describe("logo transparent", () => {
  it("rend le fond transparent et garde le sujet opaque", () => {
    const data = img([
      [255, 255, 255, 255],
      [91, 75, 255, 255],
    ]);
    makeColorTransparent(data, { r: 255, g: 255, b: 255 }, 60);
    expect(data[3]).toBe(0);
    expect(data[7]).toBe(255);
  });
  it("détecte la couleur des coins", () => {
    const white: [number, number, number, number] = [250, 250, 250, 255];
    const black: [number, number, number, number] = [0, 0, 0, 255];
    const data = img([white, black, white, black, black, black, white, black, white]);
    expect(cornerColor(data, 3, 3)).toEqual({ r: 250, g: 250, b: 250 });
  });
  it("hex aller-retour", () => {
    expect(rgbToHex(hexToRgb("#5b4bff"))).toBe("#5b4bff");
  });
});

describe("signature", () => {
  it("papier transparent, encre sombre opaque", () => {
    const data = img([
      [252, 252, 250, 255],
      [30, 30, 40, 255],
    ]);
    signatureToTransparent(data, 50);
    expect(data[3]).toBe(0);
    expect(data[7]).toBe(255);
    expect(data[4]).toBeLessThan(40);
  });
  it("recadrage sur le contenu", () => {
    const data = new Uint8ClampedArray(5 * 5 * 4);
    data[(2 * 5 + 3) * 4 + 3] = 255;
    expect(contentBounds(data, 5, 5)).toEqual({ x: 3, y: 2, width: 1, height: 1 });
    expect(contentBounds(new Uint8ClampedArray(16), 2, 2)).toBeNull();
  });
});

describe("améliorer", () => {
  it("éclaircit une image sombre et plate", () => {
    const data = new Uint8ClampedArray(100 * 100 * 4);
    for (let i = 0; i < data.length; i += 4) {
      data[i] = 60;
      data[i + 1] = 55;
      data[i + 2] = 50;
      data[i + 3] = 255;
    }
    const s = autoEnhance(data);
    expect(s.brightness).toBeGreaterThan(20);
    expect(s.sharpness).toBeGreaterThan(0);
  });
  it("netteté accentue un bord", () => {
    const w = 5;
    const data = new Uint8ClampedArray(w * w * 4);
    for (let y = 0; y < w; y++)
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const v = x < 2 ? 80 : 170;
        data[i] = data[i + 1] = data[i + 2] = v;
        data[i + 3] = 255;
      }
    sharpen(data, w, w, 100);
    const edgeDark = data[(2 * w + 1) * 4]!;
    const edgeLight = data[(2 * w + 2) * 4]!;
    expect(edgeDark).toBeLessThan(80);
    expect(edgeLight).toBeGreaterThan(170);
  });
});

describe("planche identité", () => {
  it("dispose plusieurs copies 35×45 sur 10×15", () => {
    const cells = sheetLayout(413, 531);
    expect(cells.length).toBeGreaterThanOrEqual(4);
    for (const c of cells) {
      expect(c.x + c.width).toBeLessThanOrEqual(1200);
      expect(c.y + c.height).toBeLessThanOrEqual(1800);
    }
  });
});
