import type { PDFDocumentProxy } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";

/** Ouvre un PDF dans le navigateur (affichage et lecture du texte). */
export async function openPdf(bytes: Uint8Array | ArrayBuffer, password?: string): Promise<PDFDocumentProxy> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  // Copie : pdf.js transfère le tableau à son worker, l'original sert encore à l'appelant.
  return pdfjs.getDocument({ data: new Uint8Array(bytes).slice(), password }).promise;
}
