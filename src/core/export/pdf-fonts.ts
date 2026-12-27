import type { PDFDocument, PDFFont, PDFPage, RGB, Rotation } from "pdf-lib";

export interface TextStyle {
  x: number;
  y: number;
  size: number;
  color: RGB;
  bold?: boolean;
  italic?: boolean;
  /** Famille du texte ; Schibsted Grotesk par défaut. Elle doit avoir été chargée avec `load`. */
  family?: string;
  /** Espace ajouté entre les lettres, en points. */
  spacing?: number;
  rotate?: Rotation;
  opacity?: number;
}

export interface PdfFonts {
  load: (family: string, bold?: boolean, italic?: boolean) => Promise<void>;
  draw: (page: PDFPage, text: string, style: TextStyle) => void;
  width: (text: string, size: number, bold?: boolean) => number;
}

const DEFAULT = "Schibsted Grotesk";
/** Familles utilisables sur une feuille ; les mêmes que dans ui/editors/sheet-fonts.css. */
export const SHEET_FONTS = [DEFAULT, "Lato", "Montserrat", "Poppins", "Raleway", "Space Grotesk", "Roboto Condensed", "Oswald", "Lora", "Merriweather", "Source Serif 4", "Playfair Display", "Open Sans", "Roboto", "Arimo", "Carlito", "Tinos"];

const FILES = import.meta.glob<string>("/node_modules/@fontsource/{schibsted-grotesk,lato,montserrat,poppins,raleway,space-grotesk,roboto-condensed,oswald,lora,merriweather,source-serif-4,playfair-display,open-sans,roboto,arimo,carlito,tinos}/files/*-latin{,-ext}-{400,700}-{normal,italic}.woff", { query: "?url", import: "default", eager: true });

interface Face { font: PDFFont; chars: Set<number> }

/** Polices incorporées au PDF : le texte reste du vrai texte (sélectionnable, lisible par les robots de tri). */
export async function embedFonts(doc: PDFDocument): Promise<PdfFonts> {
  const [{ default: fontkit }, { setCharacterSpacing }] = await Promise.all([import("@pdf-lib/fontkit"), import("pdf-lib")]);
  doc.registerFontkit(fontkit);
  const faces = new Map<string, Face[]>();
  const keyOf = (family: string, bold = false, italic = false) => `${family}|${bold ? 700 : 400}|${italic ? "italic" : "normal"}`;

  const load: PdfFonts["load"] = async (family, bold, italic) => {
    const key = keyOf(family, bold, italic);
    if (faces.has(key)) return;
    const [, weight, style] = key.split("|");
    const slug = family.toLowerCase().replaceAll(" ", "-");
    const urls = ["latin", "latin-ext"].map((set) => FILES[`/node_modules/@fontsource/${slug}/files/${slug}-${set}-${weight}-${style}.woff`]).filter(Boolean);
    faces.set(key, await Promise.all(urls.map(async (url) => {
      const font = await doc.embedFont(await (await fetch(url)).arrayBuffer(), { subset: true });
      return { font, chars: new Set(font.getCharacterSet()) };
    })));
  };
  await Promise.all([load(DEFAULT), load(DEFAULT, true)]);

  const pick = (s: Pick<TextStyle, "family" | "bold" | "italic">): Face[] => {
    const own = faces.get(keyOf(s.family ?? DEFAULT, s.bold, s.italic));
    return [...(own ?? []), ...(own?.length ? [] : faces.get(keyOf(s.family ?? DEFAULT, s.bold)) ?? []), ...faces.get(keyOf(DEFAULT, s.bold))!];
  };

  /** Découpe le texte en morceaux selon la police qui possède chaque caractère ; « ? » si aucune. */
  const runs = (text: string, style: Pick<TextStyle, "family" | "bold" | "italic">): { font: PDFFont; text: string }[] => {
    const set = pick(style);
    const out: { font: PDFFont; text: string }[] = [];
    for (const char of text.replace(/\s/g, " ")) {
      const found = set.find((f) => f.chars.has(char.codePointAt(0)!));
      const font = (found ?? set[0]).font;
      const last = out.at(-1);
      if (last?.font === font) last.text += found ? char : "?";
      else out.push({ font, text: found ? char : "?" });
    }
    return out;
  };

  return {
    load,
    width: (text, size, bold) => runs(text, { bold }).reduce((w, r) => w + r.font.widthOfTextAtSize(r.text, size), 0),
    draw(page, text, { x, y, size, color, bold, italic, family, spacing = 0, rotate, opacity }) {
      const angle = ((rotate?.angle ?? 0) * Math.PI) / 180;
      let shift = 0;
      if (spacing) page.pushOperators(setCharacterSpacing(spacing));
      for (const run of runs(text, { bold, italic, family })) {
        page.drawText(run.text, { x: x + shift * Math.cos(angle), y: y + shift * Math.sin(angle), size, font: run.font, color, rotate, opacity });
        shift += run.font.widthOfTextAtSize(run.text, size) + spacing * [...run.text].length;
      }
      if (spacing) page.pushOperators(setCharacterSpacing(0));
    },
  };
}
