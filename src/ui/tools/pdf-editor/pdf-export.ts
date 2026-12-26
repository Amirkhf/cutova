import type { PDFDocument, PDFPage } from "pdf-lib";

export interface Mark {
  /** Position du coin haut gauche et taille, en fraction de la page affichée (0 à 1). */
  x: number;
  y: number;
  size: number;
  text?: string;
  color?: string;
  image?: string;
}

export interface PageRef {
  file: number;
  index: number;
  /** Rotation affichée, celle du fichier comprise (0, 90, 180 ou 270). */
  rotate: number;
  marks: Mark[];
}

export interface ExportOptions {
  numbers: boolean;
  /** 0 : photos d'origine ; 1 à 3 : de plus en plus légères. */
  compress: number;
  watermark: string;
}

/** Métriques de Schibsted Grotesk, en fraction du corps. */
const ASCENT = 0.977;
const LINE = 1.234;

/** Point de la page affichée (fractions, origine en haut à gauche) → coordonnées du PDF (origine en bas à gauche, avant rotation). */
export function toPdfPoint(u: number, v: number, rotate: number, w: number, h: number): [number, number] {
  if (rotate === 90) return [v * w, u * h];
  if (rotate === 180) return [(1 - u) * w, v * h];
  if (rotate === 270) return [(1 - v) * w, (1 - u) * h];
  return [u * w, (1 - v) * h];
}

export async function buildPdf(files: Uint8Array[], pages: PageRef[], options: ExportOptions): Promise<Uint8Array> {
  const { PDFDocument, rgb, degrees } = await import("pdf-lib");
  const out = await PDFDocument.create();
  out.setCreator("Cutova");
  const sources = new Map<number, PDFDocument>();
  const needsText = options.numbers || options.watermark || pages.some((p) => p.marks.some((m) => m.text));
  const fonts = needsText ? await (await import("../../../core/export/pdf-fonts.ts")).embedFonts(out) : null;

  for (const [n, ref] of pages.entries()) {
    if (!sources.has(ref.file)) sources.set(ref.file, await PDFDocument.load(files[ref.file]));
    const [page]: PDFPage[] = await out.copyPages(sources.get(ref.file)!, [ref.index]);
    out.addPage(page);
    page.setRotation(degrees(ref.rotate));

    const crop = page.getCropBox();
    const sideways = ref.rotate % 180 !== 0;
    const [shownW, shownH] = sideways ? [crop.height, crop.width] : [crop.width, crop.height];
    const at = (u: number, v: number) => {
      const [x, y] = toPdfPoint(u, v, ref.rotate, crop.width, crop.height);
      return { x: crop.x + x, y: crop.y + y };
    };
    const rotate = degrees(ref.rotate);

    if (options.watermark && fonts) {
      // En diagonale, centré, à 80 % de la largeur.
      const size = Math.min(90, (shownW * 0.8) / fonts.width(options.watermark, 1, true));
      const half = fonts.width(options.watermark, size, true) / 2;
      const tilt = Math.PI / 6;
      fonts.draw(page, options.watermark, { ...at(0.5 - (half * Math.cos(tilt)) / shownW, 0.5 + (half * Math.sin(tilt)) / shownH), size, bold: true, color: rgb(0.4, 0.4, 0.4), opacity: 0.25, rotate: degrees(ref.rotate + 30) });
    }
    for (const m of ref.marks) {
      if (m.image) {
        const image = await out.embedPng(m.image);
        const width = m.size * shownW;
        const height = (width * image.height) / image.width;
        page.drawImage(image, { ...at(m.x, m.y + height / shownH), width, height, rotate });
      } else if (m.text && fonts) {
        const size = m.size * shownW;
        const [r, g, b] = [1, 3, 5].map((i) => parseInt((m.color ?? "#000000").slice(i, i + 2), 16) / 255);
        m.text.split("\n").forEach((line, i) => fonts.draw(page, line, { ...at(m.x, m.y + ((ASCENT + i * LINE) * size) / shownH), size, color: rgb(r, g, b), rotate }));
      }
    }
    if (options.numbers && fonts) {
      const label = `${n + 1} / ${pages.length}`;
      // Fond blanc : le numéro reste lisible sur une photo.
      const width = fonts.width(label, 10) + 12;
      page.drawRectangle({ ...at(0.5 - width / 2 / shownW, 1 - 16 / shownH), width, height: 15, color: rgb(1, 1, 1), opacity: 0.8, rotate });
      fonts.draw(page, label, { ...at(0.5 - fonts.width(label, 10) / 2 / shownW, 1 - 20 / shownH), size: 10, color: rgb(0.2, 0.2, 0.2), rotate });
    }
  }
  if (options.compress) await (await import("./pdf-compress.ts")).compressImages(out, options.compress);
  return out.save();
}

/** Une image devient un PDF d'une page à ses proportions, largeur A4. */
export async function imageToPdf(file: File): Promise<Uint8Array> {
  const { PDFDocument } = await import("pdf-lib");
  const bitmap = await createImageBitmap(file);
  // Repassée par un canvas : applique l'orientation de la photo, retire ses métadonnées (lieu, appareil).
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0);
  const blob = await new Promise<Blob>((ok, ko) => canvas.toBlob((b) => (b ? ok(b) : ko(new Error("image"))), "image/jpeg", 0.92));
  const doc = await PDFDocument.create();
  const image = await doc.embedJpg(await blob.arrayBuffer());
  const height = (595.28 * image.height) / image.width;
  doc.addPage([595.28, height]).drawImage(image, { x: 0, y: 0, width: 595.28, height });
  return doc.save();
}
