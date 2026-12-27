import type { Color, PDFDocument, PDFImage, PDFPage } from "pdf-lib";

/** A4 à 96 points par pouce, comme les feuilles affichées à l'écran. */
export const PAGE_W = 794;
export const PAGE_H = 1123;
const PT = 595.28 / PAGE_W;

const ascents = new Map<string, number>();
/** Part de la hauteur de ligne au-dessus de la ligne de base, propre à chaque police. */
function ascentOf(family: string): number {
  let ratio = ascents.get(family);
  if (ratio === undefined) {
    const ctx = document.createElement("canvas").getContext("2d")!;
    ctx.font = `100px "${family}"`;
    const m = ctx.measureText("Hg");
    ratio = m.fontBoundingBoxAscent / (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent);
    ascents.set(family, ratio);
  }
  return ratio;
}

const familyOf = (css: CSSStyleDeclaration): string => css.fontFamily.split(",")[0].replace(/["']/g, "").trim();
const isBold = (css: CSSStyleDeclaration): boolean => Number(css.fontWeight) >= 600;
const isItalic = (css: CSSStyleDeclaration): boolean => css.fontStyle !== "normal";
const isRound = (css: CSSStyleDeclaration): boolean => parseFloat(css.borderTopLeftRadius) > 0 || parseFloat(css.borderBottomRightRadius) > 0 || parseFloat(css.borderTopRightRadius) > 0 || parseFloat(css.borderBottomLeftRadius) > 0;

/** Rectangle aux coins arrondis, en repère SVG (y vers le bas). */
function roundedPath(w: number, height: number, radii: number[]): string {
  const [a, b, c, d] = radii.map((r) => Math.min(r, w / 2, height / 2));
  return `M${a},0 H${w - b} A${b},${b} 0 0 1 ${w},${b} V${height - c} A${c},${c} 0 0 1 ${w - c},${height} H${d} A${d},${d} 0 0 1 0,${height - d} V${a} A${a},${a} 0 0 1 ${a},0 Z`;
}

/** Image de la feuille. La CSP interdit de relire une adresse « data: » avec fetch : les autres formats passent par un canvas. */
async function embedImage(doc: PDFDocument, img: HTMLImageElement): Promise<PDFImage | null> {
  if (img.src.startsWith("data:image/png")) return doc.embedPng(img.src);
  if (img.src.startsWith("data:image/jpeg")) return doc.embedJpg(img.src);
  if (!img.naturalWidth) return null;
  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  canvas.getContext("2d")!.drawImage(img, 0, 0);
  return doc.embedPng(canvas.toDataURL("image/png"));
}

/**
 * Transforme une feuille affichée (largeur PAGE_W, hauteur multiple de PAGE_H) en PDF : fonds, bordures, images, liens
 * et texte sont redessinés à leur position exacte. Le navigateur fait la mise en page, le PDF garde du vrai texte.
 * Reconnus : polices de SHEET_FONTS, gras, italique, soulignement, majuscules, espacement des lettres, coins arrondis,
 * puces et numéros. Non reconnus : ombres, dégradés, pseudo-éléments.
 */
export async function domToPdf(sheet: HTMLElement, title: string): Promise<Uint8Array> {
  const [{ PDFDocument, PDFString, rgb }, { embedFonts }] = await Promise.all([import("pdf-lib"), import("./pdf-fonts.ts")]);
  const doc = await PDFDocument.create();
  doc.setTitle(title);
  doc.setLanguage(document.documentElement.lang);
  doc.setCreator("Cutova");
  const fonts = await embedFonts(doc);
  await Promise.all([...sheet.querySelectorAll<HTMLElement>("*")].filter((el) => el.childNodes.length).map((el) => {
    const css = getComputedStyle(el);
    return fonts.load(familyOf(css), isBold(css), isItalic(css));
  }));

  const origin = sheet.getBoundingClientRect();
  const scale = origin.width / PAGE_W;
  const box = (r: DOMRect) => ({ x: (r.left - origin.left) / scale, y: (r.top - origin.top) / scale, w: r.width / scale, h: r.height / scale });
  const pages = Array.from({ length: Math.max(1, Math.round(origin.height / scale / PAGE_H)) }, () => doc.addPage([PAGE_W * PT, PAGE_H * PT]));
  const pageAt = (y: number) => Math.min(pages.length - 1, Math.max(0, Math.floor(y / PAGE_H)));

  const parse = (css: string): { color: Color; alpha: number } => {
    const [r, g, b, a = 1] = (css.match(/[\d.]+/g) ?? ["0", "0", "0", "0"]).map(Number);
    // color-mix() rend « color(srgb 0.1 0.2 0.3) », de 0 à 1.
    const max = css.startsWith("color(") ? 1 : 255;
    return { color: rgb(Math.min(1, r / max), Math.min(1, g / max), Math.min(1, b / max)), alpha: a };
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
  const rounded = (b: { x: number; y: number; w: number; h: number }, css: CSSStyleDeclaration) => {
    const fill = parse(css.backgroundColor);
    const line = parse(css.borderTopColor);
    const width = parseFloat(css.borderTopWidth);
    if (!fill.alpha && !(width && line.alpha)) return;
    const i = pageAt(b.y);
    const inset = width / 2;
    const w = b.w - width;
    const height = b.h - width;
    const radii = [css.borderTopLeftRadius, css.borderTopRightRadius, css.borderBottomRightRadius, css.borderBottomLeftRadius].map((r) => (r.endsWith("%") ? (parseFloat(r) / 100) * Math.min(w, height) : Math.max(0, parseFloat(r) - inset)));
    pages[i].drawSvgPath(roundedPath(w, height, radii), {
      x: (b.x + inset) * PT, y: ((i + 1) * PAGE_H - b.y - inset) * PT, scale: PT,
      ...(fill.alpha ? { color: fill.color, opacity: fill.alpha } : {}),
      ...(width && line.alpha ? { borderColor: line.color, borderWidth: width, borderOpacity: line.alpha } : {}),
    });
  };
  const link = (page: PDFPage, i: number, r: { x: number; y: number; w: number; h: number }, url: string) => {
    const y = (i + 1) * PAGE_H - r.y - r.h;
    const annotation = doc.context.register(doc.context.obj({ Type: "Annot", Subtype: "Link", Rect: [r.x * PT, y * PT, (r.x + r.w) * PT, (y + r.h) * PT], Border: [0, 0, 0], A: { Type: "Action", S: "URI", URI: PDFString.of(url) } }));
    page.node.addAnnot(annotation);
  };
  const styleOf = (css: CSSStyleDeclaration) => ({ family: familyOf(css), bold: isBold(css), italic: isItalic(css), size: parseFloat(css.fontSize) * PT, spacing: (parseFloat(css.letterSpacing) || 0) * PT, color: parse(css.color).color as ReturnType<typeof rgb> });
  const write = (text: string, x: number, y: number, height: number, css: CSSStyleDeclaration) => {
    const i = pageAt(y);
    fonts.draw(pages[i], text, { ...styleOf(css), x: x * PT, y: ((i + 1) * PAGE_H - y - height * ascentOf(familyOf(css))) * PT });
  };

  const walker = document.createTreeWalker(sheet, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, (n) => (n instanceof HTMLElement && n.dataset.noprint !== undefined ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT));
  const range = document.createRange();
  for (let node: Node | null = sheet; node; node = walker.nextNode()) {
    if (node instanceof HTMLElement) {
      const b = box(node.getBoundingClientRect());
      const css = getComputedStyle(node);
      if (css.visibility === "hidden" || !b.w) continue;
      if (isRound(css)) rounded(b, css);
      else {
        rect(b.x, b.y, b.w, b.h, css.backgroundColor);
        const [top, right, bottom, left] = ["top", "right", "bottom", "left"].map((s) => parseFloat(css.getPropertyValue(`border-${s}-width`)));
        rect(b.x, b.y, b.w, top, css.borderTopColor);
        rect(b.x, b.y + b.h - bottom, b.w, bottom, css.borderBottomColor);
        rect(b.x, b.y, left, b.h, css.borderLeftColor);
        rect(b.x + b.w - right, b.y, right, b.h, css.borderRightColor);
      }
      if (node instanceof HTMLImageElement) {
        const image = await embedImage(doc, node);
        const i = pageAt(b.y);
        if (image) pages[i].drawImage(image, { x: b.x * PT, y: ((i + 1) * PAGE_H - b.y - b.h) * PT, width: b.w * PT, height: b.h * PT });
      }
      if (node instanceof HTMLAnchorElement && /^(https?:|mailto:|tel:)/.test(node.href)) for (const r of node.getClientRects()) link(pages[pageAt(box(r).y)], pageAt(box(r).y), box(r), node.href);
      if (css.display === "list-item" && css.listStyleType !== "none") {
        // La puce n'a pas de position lisible : elle suit la première ligne du texte.
        range.selectNodeContents(node);
        const first = [...range.getClientRects()].find((r) => r.width && r.height);
        const size = parseFloat(css.fontSize);
        const parent = node.parentElement as HTMLOListElement;
        const mark = css.listStyleType === "decimal" ? `${(parent.start || 1) + [...parent.children].indexOf(node)}.` : css.listStyleType === "circle" ? "–" : "•";
        if (first) { const r = box(first); write(mark, r.x - size * (mark.length > 1 ? 0.55 * mark.length + 0.35 : 0.95), r.y, r.h, css); }
      }
      continue;
    }
    // Texte : une ligne du PDF par ligne affichée (un mot par un mot si le texte est justifié).
    const text = node.textContent ?? "";
    const css = getComputedStyle(node.parentElement!);
    if (!text.trim() || css.visibility === "hidden") continue;
    const justified = css.textAlign === "justify";
    const lines: { text: string; x: number; y: number; w: number; h: number; right: number }[] = [];
    let cut = true;
    for (let i = 0; i < text.length; i++) {
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const r = range.getClientRects()[0];
      if (!r) continue;
      const b = box(r);
      const last = lines.at(-1);
      const blank = !text[i].trim();
      if (justified && blank) { cut = true; continue; }
      if (last && !cut && Math.abs(last.y - b.y) < 2) { last.text += text[i]; if (!blank) last.right = b.x + b.w; } else if (!blank) { lines.push({ text: text[i], ...b, right: b.x + b.w }); cut = false; }
    }
    for (const line of lines) {
      const shown = css.textTransform === "uppercase" ? line.text.toUpperCase() : line.text;
      write(shown.trimEnd(), line.x, line.y, line.h, css);
      const size = parseFloat(css.fontSize);
      const base = line.y + line.h * ascentOf(familyOf(css));
      const decoration = `${css.textDecorationLine} ${getComputedStyle(node.parentElement!.closest("u, s, a") ?? node.parentElement!).textDecorationLine}`;
      if (decoration.includes("underline")) rect(line.x, base + size * 0.1, line.right - line.x, Math.max(0.7, size / 16), css.color);
      if (decoration.includes("line-through")) rect(line.x, base - size * 0.28, line.right - line.x, Math.max(0.7, size / 16), css.color);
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
