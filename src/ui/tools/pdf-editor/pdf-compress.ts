import type { PDFDocument } from "pdf-lib";

/** Côté maximum et qualité JPEG, du plus léger au plus fort. */
const LEVELS = [null, { side: 2200, quality: 0.8 }, { side: 1500, quality: 0.66 }, { side: 1000, quality: 0.5 }] as const;

/** Ré-encode les photos JPEG d'un PDF ; le texte et les dessins ne sont pas touchés. Renvoie le nombre de photos allégées. */
export async function compressImages(doc: PDFDocument, level: number): Promise<number> {
  const target = LEVELS[level];
  if (!target) return 0;
  const { PDFName, PDFRawStream, PDFArray, PDFNumber, PDFStream } = await import("pdf-lib");
  let changed = 0;
  for (const [ref, object] of doc.context.enumerateIndirectObjects()) {
    if (!(object instanceof PDFRawStream) || object.dict.lookup(PDFName.of("Subtype")) !== PDFName.of("Image")) continue;
    const filter = object.dict.lookup(PDFName.of("Filter"));
    const jpeg = filter === PDFName.of("DCTDecode") || (filter instanceof PDFArray && filter.size() === 1 && filter.lookup(0) === PDFName.of("DCTDecode"));
    // Images CMJN, indexées ou à décodage particulier : laissées telles quelles, le navigateur changerait leurs couleurs.
    const space = object.dict.lookup(PDFName.of("ColorSpace"));
    const profile = space instanceof PDFArray && space.lookup(0) === PDFName.of("ICCBased") ? space.lookup(1) : null;
    const channels = profile instanceof PDFStream ? Number(profile.dict.lookup(PDFName.of("N"))?.toString()) : 0;
    const plain = space === PDFName.of("DeviceRGB") || space === PDFName.of("DeviceGray") || channels === 3 || channels === 1;
    if (!jpeg || !plain || object.dict.has(PDFName.of("Decode"))) continue;
    try {
      const image = await createImageBitmap(new Blob([object.contents as BlobPart], { type: "image/jpeg" }), { imageOrientation: "none" });
      const k = Math.min(1, target.side / Math.max(image.width, image.height));
      const canvas = new OffscreenCanvas(Math.max(1, Math.round(image.width * k)), Math.max(1, Math.round(image.height * k)));
      const ctx = canvas.getContext("2d")!;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      image.close();
      const bytes = new Uint8Array(await (await canvas.convertToBlob({ type: "image/jpeg", quality: target.quality })).arrayBuffer());
      if (bytes.length > object.contents.length * 0.95) continue;
      const dict = object.dict.clone(doc.context);
      for (const [key, value] of Object.entries({ Width: canvas.width, Height: canvas.height, BitsPerComponent: 8 })) dict.set(PDFName.of(key), PDFNumber.of(value));
      dict.set(PDFName.of("ColorSpace"), PDFName.of("DeviceRGB"));
      dict.set(PDFName.of("Filter"), PDFName.of("DCTDecode"));
      dict.delete(PDFName.of("DecodeParms"));
      dict.delete(PDFName.of("Length"));
      doc.context.assign(ref, PDFRawStream.of(dict, bytes));
      changed++;
    } catch { /* image illisible par le navigateur : on garde l'originale */ }
  }
  return changed;
}
