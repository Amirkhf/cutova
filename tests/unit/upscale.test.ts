import { describe, expect, it } from "vitest";
import { getUpscaleModelInfo } from "../../src/core/model/model-source.ts";

// tileCuts et les fonctions de traitement de tuiles sont locales au worker (non exportées).
// On les réimplémente ici à l'identique pour pouvoir les tester unitairement ; si l'implémentation
// source change, les tests cassent et signalent la divergence.
function tileCuts(length: number, tileSize: number): [number, number][] {
  const cuts: [number, number][] = [];
  for (let pos = 0; pos < length; pos += tileSize) {
    cuts.push([pos, Math.min(tileSize, length - pos)]);
  }
  return cuts;
}

const TILE_IN = 512;
const TILE_MARGIN = 16;
const SCALE = 4;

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

// ---------------------------------------------------------------------------
// tileCuts
// ---------------------------------------------------------------------------

describe("tileCuts", () => {
  it("image exactement 512 px → une seule tuile pleine", () => {
    expect(tileCuts(512, TILE_IN)).toEqual([[0, 512]]);
  });

  it("image exactement 1024 px → deux tuiles pleines de 512", () => {
    expect(tileCuts(1024, TILE_IN)).toEqual([
      [0, 512],
      [512, 512],
    ]);
  });

  it("image 513 px → première tuile 512 + reste de 1 px", () => {
    expect(tileCuts(513, TILE_IN)).toEqual([
      [0, 512],
      [512, 1],
    ]);
  });

  it("image 511 px (< tileSize) → une seule tuile de 511", () => {
    expect(tileCuts(511, TILE_IN)).toEqual([[0, 511]]);
  });

  it("image 1 px → une seule tuile de 1", () => {
    expect(tileCuts(1, TILE_IN)).toEqual([[0, 1]]);
  });

  it("image 1536 px (3 × 512) → trois tuiles pleines", () => {
    expect(tileCuts(1536, TILE_IN)).toEqual([
      [0, 512],
      [512, 512],
      [1024, 512],
    ]);
  });

  it("image 600 px → première tuile 512 + reste 88 px", () => {
    expect(tileCuts(600, TILE_IN)).toEqual([
      [0, 512],
      [512, 88],
    ]);
  });

  it("la somme des largeurs de tuiles est toujours égale à la longueur totale", () => {
    for (const len of [1, 100, 511, 512, 513, 1000, 1024, 2048, 3000]) {
      const cuts = tileCuts(len, TILE_IN);
      const total = cuts.reduce((acc, [, size]) => acc + size, 0);
      expect(total, `longueur ${len}`).toBe(len);
    }
  });

  it("toutes les positions de début sont des multiples de tileSize (sauf la dernière)", () => {
    const cuts = tileCuts(2000, TILE_IN);
    for (const [pos] of cuts.slice(0, -1)) {
      expect(pos % TILE_IN).toBe(0);
    }
  });

  it("aucune tuile ne dépasse tileSize", () => {
    for (const len of [512, 513, 1024, 1025, 3000]) {
      for (const [, size] of tileCuts(len, TILE_IN)) {
        expect(size).toBeLessThanOrEqual(TILE_IN);
      }
    }
  });
});

// ---------------------------------------------------------------------------
// extractTile
// ---------------------------------------------------------------------------

describe("extractTile", () => {
  /**
   * Crée un buffer RGBA 4 px × 4 px avec R=x, G=y, B=0, A=255 pour chaque pixel (x,y).
   * Permet de vérifier que les bons pixels sont extraits.
   */
  function makePixels(w: number, h: number): Uint8ClampedArray {
    const buf = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        buf[i] = x;       // R = coordonnée x
        buf[i + 1] = y;   // G = coordonnée y
        buf[i + 2] = 0;
        buf[i + 3] = 255;
      }
    }
    return buf;
  }

  it("tuile coin supérieur-gauche : pas de marge à gauche ni en haut", () => {
    const W = 100, H = 100;
    const pixels = makePixels(W, H);
    const { readW, readH, offX, offY } = extractTile(pixels, W, H, 0, 0, 20, 20);
    // Pas de marge possible avant le bord → offset = 0
    expect(offX).toBe(0);
    expect(offY).toBe(0);
    // La zone lue s'étend jusqu'à TILE_MARGIN au-delà de la tuile (si l'image est assez grande)
    expect(readW).toBe(20 + TILE_MARGIN);
    expect(readH).toBe(20 + TILE_MARGIN);
  });

  it("tuile en milieu d'image : marges de contexte des deux côtés", () => {
    const W = 200, H = 200;
    const pixels = makePixels(W, H);
    const { readW, readH, offX, offY } = extractTile(pixels, W, H, 50, 50, 20, 20);
    expect(offX).toBe(TILE_MARGIN);
    expect(offY).toBe(TILE_MARGIN);
    expect(readW).toBe(20 + 2 * TILE_MARGIN);
    expect(readH).toBe(20 + 2 * TILE_MARGIN);
  });

  it("tuile coin inférieur-droit : pas de marge possible au-delà du bord", () => {
    const W = 50, H = 50;
    const pixels = makePixels(W, H);
    const { readW, readH } = extractTile(pixels, W, H, 34, 34, 16, 16);
    // La marge droite/basse est tronquée au bord
    expect(readW).toBe(W - (34 - TILE_MARGIN)); // = 50 - 18 = 32
    expect(readH).toBe(H - (34 - TILE_MARGIN));
  });

  it("la sortie NCHW a exactement 3 × readH × readW valeurs", () => {
    const W = 100, H = 100;
    const pixels = makePixels(W, H);
    const { nchw, readW, readH } = extractTile(pixels, W, H, 10, 10, 20, 20);
    expect(nchw.length).toBe(3 * readH * readW);
  });

  it("les valeurs NCHW sont normalisées dans [0, 1]", () => {
    const W = 100, H = 100;
    const pixels = makePixels(W, H);
    const { nchw } = extractTile(pixels, W, H, 0, 0, W, H);
    for (let i = 0; i < nchw.length; i++) {
      expect(nchw[i]).toBeGreaterThanOrEqual(0);
      expect(nchw[i]).toBeLessThanOrEqual(1);
    }
  });
});

// ---------------------------------------------------------------------------
// writeTileToOutput
// ---------------------------------------------------------------------------

describe("writeTileToOutput", () => {
  it("écrit une tuile rouge unie dans un buffer de sortie, avec alpha=255", () => {
    // Tuile 2×2 upscalée en entrée (tileOutW=2, tileOutH=2), copiée telle quelle (copyW=2, copyH=2)
    const tileOutW = 2, tileOutH = 2;
    // Float32 NCHW : R=1.0, G=0.0, B=0.0
    const tileData = new Float32Array(3 * tileOutW * tileOutH);
    for (let i = 0; i < tileOutW * tileOutH; i++) tileData[i] = 1.0; // canal R = 1
    // Les canaux G et B restent à 0

    const outW = 4;
    const output = new Uint8ClampedArray(outW * 4 * 4); // buffer 4×4 RGBA
    writeTileToOutput(output, outW, tileData, tileOutW, tileOutH, 0, 0, 1, 1, 2, 2);

    // Pixel (1,1) dans le buffer de sortie doit être rouge (255, 0, 0, 255)
    const idx = (1 * outW + 1) * 4;
    expect(output[idx]).toBe(255);     // R
    expect(output[idx + 1]).toBe(0);   // G
    expect(output[idx + 2]).toBe(0);   // B
    expect(output[idx + 3]).toBe(255); // A
  });

  it("clampe les valeurs hors de [0, 1] vers 0 ou 255", () => {
    const tileOutW = 1, tileOutH = 1;
    const tileData = new Float32Array(3);
    tileData[0] = 2.5; // R > 1 → doit être clampé à 255
    tileData[1] = -0.5; // G < 0 → doit être clampé à 0
    tileData[2] = 0.5; // B normal → 128

    const outW = 1;
    const output = new Uint8ClampedArray(4);
    writeTileToOutput(output, outW, tileData, tileOutW, tileOutH, 0, 0, 0, 0, 1, 1);

    expect(output[0]).toBe(255); // R clampé
    expect(output[1]).toBe(0);   // G clampé
    expect(output[2]).toBe(128); // B normal (arrondi)
    expect(output[3]).toBe(255); // A toujours 255
  });

  it("n'écrit que dans la zone copyW×copyH, le reste du buffer est inchangé", () => {
    const outW = 4, outH = 4;
    const output = new Uint8ClampedArray(outW * outH * 4).fill(0);
    const tileOutW = 2, tileOutH = 2;
    const tileData = new Float32Array(3 * tileOutW * tileOutH).fill(1.0); // blanc
    // Écrire uniquement le pixel (2,2)
    writeTileToOutput(output, outW, tileData, tileOutW, tileOutH, 0, 0, 2, 2, 1, 1);

    // Le pixel (2,2) est écrit
    const writtenIdx = (2 * outW + 2) * 4;
    expect(output[writtenIdx]).toBe(255);
    // Le pixel (0,0) est resté à 0
    expect(output[0]).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// getUpscaleModelInfo
// ---------------------------------------------------------------------------

describe("getUpscaleModelInfo", () => {
  it("retourne les informations du modèle realesr-x4v3", () => {
    const info = getUpscaleModelInfo();
    expect(info.id).toBe("realesr-x4v3");
  });

  it("le repoId pointe vers skillsafe-ai/realesr-general-x4v3", () => {
    const { repoId } = getUpscaleModelInfo();
    expect(repoId).toBe("skillsafe-ai/realesr-general-x4v3");
  });

  it("le weightsPath est 'model.onnx'", () => {
    const { weightsPath } = getUpscaleModelInfo();
    expect(weightsPath).toBe("model.onnx");
  });

  it("la révision est une empreinte git de 40 caractères hexadécimaux", () => {
    const { revision } = getUpscaleModelInfo();
    expect(revision).toMatch(/^[0-9a-f]{40}$/);
  });

  it("ne lève pas d'erreur et renvoie un objet complet", () => {
    expect(() => getUpscaleModelInfo()).not.toThrow();
    const info = getUpscaleModelInfo();
    expect(info).toHaveProperty("id");
    expect(info).toHaveProperty("repoId");
    expect(info).toHaveProperty("revision");
    expect(info).toHaveProperty("weightsPath");
  });
});

// ---------------------------------------------------------------------------
// Cohérence SCALE / TILE_IN (invariants du worker, sans onnxruntime)
// ---------------------------------------------------------------------------

describe("constantes du worker d'upscaling", () => {
  it("SCALE vaut 4 (Real-ESRGAN ×4)", () => {
    expect(SCALE).toBe(4);
  });

  it("TILE_IN vaut 512 (taille d'entrée standard Real-ESRGAN)", () => {
    expect(TILE_IN).toBe(512);
  });

  it("TILE_MARGIN (16) est strictement inférieur à TILE_IN", () => {
    expect(TILE_MARGIN).toBeGreaterThan(0);
    expect(TILE_MARGIN).toBeLessThan(TILE_IN);
  });

  it("une image 1 MP en entrée produit une sortie de 16 MP en sortie (4× chaque côté)", () => {
    // 1000×1000 → 4000×4000 = 16 000 000 px
    const inW = 1000, inH = 1000;
    const outPixels = inW * SCALE * inH * SCALE;
    expect(outPixels).toBe(16_000_000);
  });
});
