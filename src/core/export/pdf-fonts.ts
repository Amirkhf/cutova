import type { PDFDocument, PDFFont, PDFPage, RGB, Rotation } from "pdf-lib";
import latin400 from "@fontsource/schibsted-grotesk/files/schibsted-grotesk-latin-400-normal.woff?url";
import latin700 from "@fontsource/schibsted-grotesk/files/schibsted-grotesk-latin-700-normal.woff?url";
import ext400 from "@fontsource/schibsted-grotesk/files/schibsted-grotesk-latin-ext-400-normal.woff?url";
import ext700 from "@fontsource/schibsted-grotesk/files/schibsted-grotesk-latin-ext-700-normal.woff?url";

export interface TextStyle {
  x: number;
  y: number;
  size: number;
  color: RGB;
  bold?: boolean;
  rotate?: Rotation;
  opacity?: number;
}

export interface PdfFonts {
  draw: (page: PDFPage, text: string, style: TextStyle) => void;
  width: (text: string, size: number, bold?: boolean) => number;
}

/** Polices du site incorporées au PDF : le texte reste du vrai texte (sélectionnable, lisible par les robots de tri). */
export async function embedFonts(doc: PDFDocument): Promise<PdfFonts> {
  const { default: fontkit } = await import("@pdf-lib/fontkit");
  doc.registerFontkit(fontkit);
  const load = async (urls: string[]) =>
    Promise.all(
      urls.map(async (url) => {
        const font = await doc.embedFont(await (await fetch(url)).arrayBuffer(), { subset: true });
        return { font, chars: new Set(font.getCharacterSet()) };
      }),
    );
  const [regular, bold] = await Promise.all([load([latin400, ext400]), load([latin700, ext700])]);

  /** Découpe le texte en morceaux selon la police qui possède chaque caractère ; « ? » si aucune. */
  const runs = (text: string, isBold = false): { font: PDFFont; text: string }[] => {
    const out: { font: PDFFont; text: string }[] = [];
    for (const char of text.replace(/\s/g, " ")) {
      const found = (isBold ? bold : regular).find((f) => f.chars.has(char.codePointAt(0)!));
      const font = (found ?? (isBold ? bold : regular)[0]).font;
      const last = out.at(-1);
      if (last?.font === font) last.text += found ? char : "?";
      else out.push({ font, text: found ? char : "?" });
    }
    return out;
  };
  const width: PdfFonts["width"] = (text, size, b) => runs(text, b).reduce((w, r) => w + r.font.widthOfTextAtSize(r.text, size), 0);

  return {
    width,
    draw(page, text, { x, y, size, color, bold: b, rotate, opacity }) {
      const angle = ((rotate?.angle ?? 0) * Math.PI) / 180;
      let shift = 0;
      for (const run of runs(text, b)) {
        page.drawText(run.text, { x: x + shift * Math.cos(angle), y: y + shift * Math.sin(angle), size, font: run.font, color, rotate, opacity });
        shift += run.font.widthOfTextAtSize(run.text, size);
      }
    },
  };
}
