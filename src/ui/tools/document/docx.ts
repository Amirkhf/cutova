import type { JSONContent } from "@tiptap/core";
import { AlignmentType, BorderStyle, convertInchesToTwip, Document, ExternalHyperlink, Footer, HeadingLevel, ImageRun, LevelFormat, Packer, PageBreak, PageNumber, Paragraph, ShadingType, Table, TableCell, TableOfContents, TableRow, TextRun, WidthType, type IParagraphOptions } from "docx";
import type { DocStyle } from "./doc-templates.ts";

type Look = "title" | "subtitle" | "caption" | "note";
const INK: Record<string, string> = { rouge: "B42318", vert: "0B7A55", bleu: "1935C4", gris: "535D78" };
const MARK = { jaune: "yellow", vert: "green", rose: "magenta", bleu: "cyan" } as const;

async function picture(src: string): Promise<{ data: Uint8Array; w: number; h: number }> {
  const img = new Image();
  img.src = src;
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  canvas.getContext("2d")!.drawImage(img, 0, 0);
  const text = atob(canvas.toDataURL("image/png").split(",")[1]);
  return { data: Uint8Array.from(text, (c) => c.charCodeAt(0)), w: img.naturalWidth, h: img.naturalHeight };
}

/** Fichier Word modifiable : titres, listes, tableaux, images, liens et sommaire sont de vrais éléments Word. */
export async function toDocx(doc: JSONContent, style: DocStyle, title: string): Promise<Blob> {
  const accent = style.accent.slice(1);
  const size = Math.round(style.size * 0.75 * 2);
  let lists = 0;

  const runs = (nodes: JSONContent[] = [], base: { bold?: boolean; size?: number; color?: string; font?: string } = {}) => nodes.flatMap((n) => {
    if (n.type === "hardBreak") return [new TextRun({ break: 1 })];
    if (n.type !== "text") return [];
    const has = (m: string) => n.marks?.find((x) => x.type === m);
    const ink = has("ink")?.attrs?.value;
    const run = new TextRun({ text: n.text, bold: !!has("bold") || base.bold, italics: !!has("italic"), underline: has("underline") || has("link") ? {} : undefined, strike: !!has("strike"), color: ink === "accent" || has("link") ? accent : (INK[ink] ?? base.color), highlight: has("marker") ? MARK[has("marker")!.attrs!.value as keyof typeof MARK] : undefined, size: base.size, font: base.font });
    const href = has("link")?.attrs?.href;
    return [href && /^(https?:|mailto:)/i.test(href) ? new ExternalHyperlink({ children: [run], link: href }) : run];
  });
  const align = (n: JSONContent) => ({ center: AlignmentType.CENTER, right: AlignmentType.RIGHT, justify: AlignmentType.JUSTIFIED })[n.attrs?.align as "center"];

  function paragraph(n: JSONContent, extra: Partial<IParagraphOptions> = {}): Paragraph {
    const look = n.attrs?.look as Look | undefined;
    const base = look === "title" ? { bold: true, size: 64, color: accent, font: style.title } : look === "subtitle" ? { size: 34, color: "535D78", font: style.title } : look === "caption" ? { size: size - 4, color: "535D78" } : {};
    return new Paragraph({ children: runs(n.content, base), alignment: align(n), spacing: { after: 160 }, ...(look === "note" ? { shading: { type: ShadingType.CLEAR, fill: "F1F4FB", color: "auto" }, border: { left: { style: BorderStyle.SINGLE, size: 24, color: accent, space: 8 } } } : {}), ...extra });
  }

  async function blocks(nodes: JSONContent[] = [], extra: Partial<IParagraphOptions> = {}): Promise<(Paragraph | Table | TableOfContents)[]> {
    const out: (Paragraph | Table | TableOfContents)[] = [];
    for (const n of nodes) {
      if (n.type === "heading") out.push(new Paragraph({ heading: [HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3][n.attrs!.level - 1], children: runs(n.content), alignment: align(n), ...(style.numbered ? { numbering: { reference: "titles", level: n.attrs!.level - 1 } } : {}) }));
      else if (n.type === "paragraph") out.push(paragraph(n, extra));
      else if (n.type === "blockquote") out.push(...(await blocks(n.content, { indent: { left: 500 }, border: { left: { style: BorderStyle.SINGLE, size: 18, color: accent, space: 10 } } })));
      else if (n.type === "bulletList" || n.type === "orderedList") out.push(...(await list(n, 0)));
      else if (n.type === "pageBreak") out.push(new Paragraph({ children: [new PageBreak()] }));
      else if (n.type === "horizontalRule") out.push(new Paragraph({ border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: "C9CFDF" } } }));
      else if (n.type === "toc") out.push(new TableOfContents("", { hyperlink: true, headingStyleRange: "1-3" }));
      else if (n.type === "image" && /^data:image\//.test(n.attrs?.src ?? "")) {
        const { data, w, h } = await picture(n.attrs!.src);
        const width = (600 * (n.attrs!.width ?? 100)) / 100;
        out.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 160 }, children: [new ImageRun({ type: "png", data, transformation: { width: Math.round(width), height: Math.round((width * h) / w) } })] }));
      } else if (n.type === "table") {
        const line = { style: BorderStyle.SINGLE, size: 6, color: "C9CFDF" };
        out.push(new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, borders: { top: line, bottom: line, left: line, right: line, insideHorizontal: line, insideVertical: line }, rows: await Promise.all((n.content ?? []).map(async (row) => new TableRow({ children: await Promise.all((row.content ?? []).map(async (cell) => new TableCell({ columnSpan: cell.attrs?.colspan ?? 1, rowSpan: cell.attrs?.rowspan ?? 1, margins: { top: 80, bottom: 80, left: 120, right: 120 }, shading: cell.type === "tableHeader" ? { type: ShadingType.CLEAR, fill: "EEF1F8", color: "auto" } : undefined, children: (await blocks(cell.content, { spacing: { after: 0 } })) as Paragraph[] }))) }))) }));
        out.push(new Paragraph({ spacing: { after: 120 } }));
      }
    }
    return out;
  }
  async function list(n: JSONContent, level: number, instance = ++lists): Promise<(Paragraph | Table | TableOfContents)[]> {
    const out: (Paragraph | Table | TableOfContents)[] = [];
    for (const item of n.content ?? []) for (const child of item.content ?? []) {
      if (child.type === "bulletList" || child.type === "orderedList") out.push(...(await list(child, level + 1)));
      else out.push(paragraph(child, { spacing: { after: 60 }, ...(child === item.content![0] ? { numbering: { reference: n.type === "bulletList" ? "bullets" : "numbers", level: Math.min(level, 3), instance } } : { indent: { left: 500 * (level + 1) } }) }));
    }
    return out;
  }

  const levels = (format: (typeof LevelFormat)[keyof typeof LevelFormat], text: (i: number) => string) => [0, 1, 2, 3].map((i) => ({ level: i, format, text: text(i), alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 500 * (i + 1), hanging: 300 } } } }));
  const heading = (s: number, color: string) => ({ run: { font: style.title, size: s, bold: true, color }, paragraph: { spacing: { before: 320, after: 140 }, keepNext: true } });
  const file = new Document({
    title, creator: "Cutova", features: { updateFields: true },
    styles: { default: { document: { run: { font: style.text, size }, paragraph: { spacing: { line: Math.round(style.line * 240 * 0.92) } } }, heading1: heading(38, accent), heading2: heading(30, "131A33"), heading3: heading(25, "131A33") } },
    numbering: { config: [{ reference: "bullets", levels: levels(LevelFormat.BULLET, () => "•") }, { reference: "numbers", levels: levels(LevelFormat.DECIMAL, (i) => `%${i + 1}.`) }, { reference: "titles", levels: [0, 1, 2].map((i) => ({ level: i, format: LevelFormat.DECIMAL, text: Array.from({ length: i + 1 }, (_, j) => `%${j + 1}`).join("."), alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 0, hanging: 0 } } } })) }] },
    sections: [{
      properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: convertInchesToTwip(0.8), bottom: convertInchesToTwip(0.85), left: convertInchesToTwip(0.83), right: convertInchesToTwip(0.83) } } },
      footers: style.pageNumbers ? { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ children: [PageNumber.CURRENT], size: 20, color: "535D78" })] })] }) } : undefined,
      children: await blocks(doc.content),
    }],
  });
  return Packer.toBlob(file);
}
