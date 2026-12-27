#!/usr/bin/env node
/**
 * Images d'exemple, calculées par NOTRE modèle (BiRefNet_lite, onnxruntime-node) à partir des
 * photos Pexels de tests/images/ (sources : tests/images/SOURCES.md) :
 *   public/examples/<id>.webp + <id>-thumb.{avif,webp}      4 images d'exemple (bouton "Essayer")
 *   public/showcase/products-cutout.webp                     sac détouré (modèles de design)
 * Budget : ≤ 150 Ko par fichier (vérifié, échec sinon). Reproductible : `node scripts/build-showcase.mjs`.
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as ort from "onnxruntime-node";
import sharp from "sharp";
import { REFERENCE_MODEL } from "./model-manifest.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PHOTOS = path.join(ROOT, "tests/images");
const MAX_BYTES = 150 * 1024;
const SIZE = 1024;
const MEAN = [0.485, 0.456, 0.406];
const STD = [0.229, 0.224, 0.225];

export const EXAMPLES = [
  { id: "person", photo: "hair-157920" },
  { id: "product", photo: "product-6346" },
  { id: "animal", photo: "fur-17767" },
  { id: "car", photo: "car-7406" },
];
const session = await ort.InferenceSession.create(path.join(ROOT, "public/models", REFERENCE_MODEL.repoId, REFERENCE_MODEL.weights.fp32.path), {
  enableCpuMemArena: false,
  enableMemPattern: false,
});

/** Photo (≤ `side` px) + son masque alpha à la même taille. */
async function cutout(photo, side) {
  const file = path.join(PHOTOS, `${photo}.jpg`);
  const { data } = await sharp(file).removeAlpha().resize(SIZE, SIZE, { fit: "fill", kernel: "linear" }).raw().toBuffer({ resolveWithObject: true });
  const plane = SIZE * SIZE;
  const input = new Float32Array(3 * plane);
  for (let i = 0; i < plane; i++) for (let c = 0; c < 3; c++) input[c * plane + i] = (data[i * 3 + c] / 255 - MEAN[c]) / STD[c];
  const { output_image } = await session.run({ input_image: new ort.Tensor("float32", input, [1, 3, SIZE, SIZE]) });
  const mask = Buffer.alloc(plane);
  for (let i = 0; i < plane; i++) mask[i] = Math.round(255 / (1 + Math.exp(-output_image.data[i])));
  const rgb = await sharp(file).resize(side, side, { fit: "inside" }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height } = rgb.info;
  const alpha = await sharp(mask, { raw: { width: SIZE, height: SIZE, channels: 1 } }).resize(width, height, { fit: "fill" }).extractChannel(0).raw().toBuffer();
  const rgba = await sharp(rgb.data, { raw: { width, height, channels: 3 } }).joinChannel(alpha, { raw: { width, height, channels: 1 } }).png().toBuffer();
  return { rgba };
}

async function save(file, pipeline, quality = 72) {
  let q = quality;
  for (;;) {
    const buffer = await pipeline(q);
    if (buffer.length <= MAX_BYTES || q <= 30) {
      if (buffer.length > MAX_BYTES) throw new Error(`${file} : ${buffer.length} octets > 150 Ko`);
      await writeFile(file, buffer);
      return buffer.length;
    }
    q -= 8;
  }
}

await mkdir(path.join(ROOT, "public/examples"), { recursive: true });
await mkdir(path.join(ROOT, "public/showcase"), { recursive: true });
const report = [];

for (const ex of EXAMPLES) {
  const file = path.join(PHOTOS, `${ex.photo}.jpg`);
  const out = path.join(ROOT, "public/examples");
  report.push([`examples/${ex.id}.webp`, await save(path.join(out, `${ex.id}.webp`), (q) => sharp(file).resize(1400, 1400, { fit: "inside" }).webp({ quality: q }).toBuffer())]);
  report.push([`examples/${ex.id}-thumb.avif`, await save(path.join(out, `${ex.id}-thumb.avif`), (q) => sharp(file).resize(240, 240, { fit: "cover" }).avif({ quality: Math.max(30, q - 20) }).toBuffer())]);
  report.push([`examples/${ex.id}-thumb.webp`, await save(path.join(out, `${ex.id}-thumb.webp`), (q) => sharp(file).resize(240, 240, { fit: "cover" }).webp({ quality: q }).toBuffer())]);
}

const bag = await cutout("product-5670", 640);
report.push(["showcase/products-cutout.webp", await save(path.join(ROOT, "public/showcase/products-cutout.webp"), (q) => sharp(bag.rgba).webp({ quality: q, alphaQuality: 90 }).toBuffer())]);

for (const [name, bytes] of report) console.log(`${name}\t${Math.round(bytes / 1024)} Ko`);
