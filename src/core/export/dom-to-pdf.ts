import type { Color } from "pdf-lib";

/** A4 à 96 points par pouce, comme les feuilles affichées à l'écran. */
export const PAGE_W = 794;
export const PAGE_H = 1123;
const PT = 595.28 / PAGE_W;
/** Part de la hauteur de ligne au-dessus de la ligne de base (métriques de Schibsted Grotesk). */
const ASCENT = 0.791;

/**
 * Transforme une feuille affichée (largeur PAGE_W, hauteur multiple de PAGE_H) en PDF : fonds, bordures, images et
 * texte sont redessinés à leur position exacte. Le navigateur fait la mise en page, le PDF garde du vrai texte.
 */
export async function domToPdf(sheet: HTMLElement, title: string): Promise<Uint8Array> {
  const [{ PDFDocument, rgb }, { embedFonts }] = await Promise.all([import("pdf-lib"), import("./pdf-fonts.ts")]);
  const doc = await PDFDocument.create();
  doc.setTitle(title);
  doc.setLanguage(document.documentElement.lang);
  doc.setCreator("Cutova");
  const fonts = await embedFonts(doc);

  const origin = sheet.getBoundingClientRect();
  const scale = origin.width / PAGE_W;
  const box = (r: DOMRect) => ({ x: (r.left - origin.left) / scale, y: (r.top - origin.top) / scale, w: r.width / scale, h: r.height / scale });
  const pages = Array.from({ length: Math.max(1, Math.round(origin.height / scale / PAGE_H)) }, () => doc.addPage([PAGE_W * PT, PAGE_H * PT]));

  const parse = (css: string): { color: Color; alpha: number } => {
    const [r, g, b, a = 1] = (css.match(/[\d.]+/g) ?? ["0", "0", "0", "0"]).map(Number);
    return { color: rgb(r / 255, g / 255, b / 255), alpha: a };
  };
  const rect = (x: number, y: number, w: number, height: number, css: string) => {
    const { color, alpha } = parse(css);
    if (!alpha || w <= 0 || height <= 0) return;
    pages.forEach((page, i) => {
      const top = Math.max(y, i * PAGE_H);
      const bottom = Math.min(y + height, (i + 1) * PAGE_H);
      if (bottom > top) page.drawRectangle({ x: x * PT, y: ((i + 1) * PAGE_H - bottom) * PT, width: w * PT, height: (bottom - top) * PT, color, opacity: alpha });
    });
  };

  const walker = document.createTreeWalker(sheet, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let node: Node | null = sheet; node; node = walker.nextNode()) {
    if (node instanceof HTMLElement) {
      const b = box(node.getBoundingClientRect());
      const css = getComputedStyle(node);
      rect(b.x, b.y, b.w, b.h, css.backgroundColor);
      const [top, right, bottom, left] = ["Top", "Right", "Bottom", "Left"].map((s) => parseFloat(css.getPropertyValue(`border-${s.toLowerCase()}-width`)));
      rect(b.x, b.y, b.w, top, css.borderTopColor);
      rect(b.x, b.y + b.h - bottom, b.w, bottom, css.borderBottomColor);
      rect(b.x, b.y, left, b.h, css.borderLeftColor);
      rect(b.x + b.w - right, b.y, right, b.h, css.borderRightColor);
      // Images en PNG « data: » uniquement (la CSP interdit de les relire avec fetch).
      if (node instanceof HTMLImageElement && node.src.startsWith("data:image/png")) {
        const i = Math.floor(b.y / PAGE_H);
        pages[i]?.drawImage(await doc.embedPng(node.src), { x: b.x * PT, y: ((i + 1) * PAGE_H - b.y - b.h) * PT, width: b.w * PT, height: b.h * PT });
      }
      continue;
    }
    // Texte : une ligne du PDF par ligne affichée.
    const text = node.textContent ?? "";
    if (!text.trim()) continue;
    const css = getComputedStyle(node.parentElement!);
    const lines: { text: string; x: number; y: number; h: number }[] = [];
    for (let i = 0; i < text.length; i++) {
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const r = range.getClientRects()[0];
      if (!r) continue;
      const b = box(r);
      const last = lines.at(-1);
      if (last && Math.abs(last.y - b.y) < 2) last.text += text[i];
      else if (text[i].trim()) lines.push({ text: text[i], ...b });
    }
    for (const line of lines) {
      const i = Math.min(pages.length - 1, Math.floor(line.y / PAGE_H));
      fonts.draw(pages[i], line.text.trimEnd(), {
        x: line.x * PT,
        y: ((i + 1) * PAGE_H - line.y - line.h * ASCENT) * PT,
        size: parseFloat(css.fontSize) * PT,
        color: parse(css.color).color as ReturnType<typeof rgb>,
        bold: Number(css.fontWeight) >= 600,
      });
    }
  }
  return doc.save();
}

/** Évite qu'un bloc soit coupé entre deux pages, puis arrondit la feuille à un nombre entier de pages. */
export function paginate(sheet: HTMLElement, blocks: string, margin = 48): number {
  sheet.style.minHeight = "0";
  const items = [...sheet.querySelectorAll<HTMLElement>(blocks)];
  for (const el of items) el.style.marginTop = "";
  const origin = sheet.getBoundingClientRect();
  const scale = origin.width / PAGE_W;
  for (const el of items) {
    // Un titre reste avec le premier bloc qui le suit.
    const end = el.matches("h2") ? (el.nextElementSibling?.firstElementChild ?? el.nextElementSibling ?? el) : el;
    const top = (el.getBoundingClientRect().top - origin.top) / scale;
    const bottom = (end.getBoundingClientRect().bottom - origin.top) / scale;
    const limit = (Math.floor(top / PAGE_H) + 1) * PAGE_H;
    if (bottom > limit - margin / 2 && bottom - top < PAGE_H - 2 * margin) el.style.marginTop = `${parseFloat(getComputedStyle(el).marginTop) + limit + margin - top}px`;
  }
  const pages = Math.max(1, Math.ceil((sheet.getBoundingClientRect().height / scale - 1) / PAGE_H));
  sheet.style.minHeight = `${pages * PAGE_H}px`;
  return pages;
}
