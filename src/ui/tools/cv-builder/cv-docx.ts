import type { Imported, Line } from "./cv-import.ts";
import { fontLike, makeLook, type Look, type Measured } from "./cv-look.ts";

/** Mise en forme d'un texte Word ; tailles en demi-points, comme dans le fichier. */
interface Run { font?: string; size?: number; color?: string; bold?: boolean; caps?: boolean; align?: string; bg?: string; border?: string }
const PX = 794 / 595.28;
const TWIP = PX / 20;

/** Texte, mise en forme et photo d'un fichier Word. */
export async function readDocx(data: ArrayBuffer): Promise<{ lines: Line[]; look: (found: Imported) => Look | undefined; photo?: Blob }> {
  const { default: Zip } = await import("jszip");
  const zip = await Zip.loadAsync(data);
  const xml = async (name: string) => new DOMParser().parseFromString((await zip.file(`word/${name}`)?.async("string")) ?? "<x/>", "application/xml");
  const [doc, styles, theme, rels] = await Promise.all(["document.xml", "styles.xml", "theme/theme1.xml", "_rels/document.xml.rels"].map(xml));
  const kid = (el: Element | null | undefined, name: string) => [...(el?.children ?? [])].find((c) => c.localName === name);
  const attr = (el: Element | null | undefined, name: string) => el?.getAttribute(`w:${name}`) ?? undefined;
  const hex = (v?: string) => (v && /^[\da-f]{6}$/i.test(v) ? `#${v.toLowerCase()}` : undefined);
  const themeFont = (kind: string) => theme.getElementsByTagName(`a:${kind}Font`)[0]?.getElementsByTagName("a:latin")[0]?.getAttribute("typeface") ?? undefined;

  const readProps = (r?: Element, p?: Element): Run => {
    const fonts = kid(r, "rFonts");
    const themed = attr(fonts, "asciiTheme");
    const on = (name: string) => { const el = kid(r, name); return el ? !/^(0|false)$/.test(attr(el, "val") ?? "1") : undefined; };
    const all: Run = {
      font: themed ? themeFont(themed.startsWith("major") ? "major" : "minor") : attr(fonts, "ascii"), size: Number(attr(kid(r, "sz"), "val")) || undefined, color: hex(attr(kid(r, "color"), "val")), bold: on("b"), caps: on("caps"),
      align: attr(kid(p, "jc"), "val"), bg: hex(attr(kid(p, "shd"), "fill")), border: kid(kid(p, "pBdr"), "bottom") ? hex(attr(kid(kid(p, "pBdr"), "bottom"), "color")) ?? "#26272b" : undefined,
    };
    return Object.fromEntries(Object.entries(all).filter(([, v]) => v !== undefined));
  };
  const byId = new Map([...styles.getElementsByTagName("w:style")].map((s) => [attr(s, "styleId"), s]));
  const defaults = readProps(styles.getElementsByTagName("w:rPrDefault")[0]?.firstElementChild ?? undefined);
  const normal = [...byId.values()].find((s) => attr(s, "type") === "paragraph" && attr(s, "default") === "1");
  const styleOf = (id?: string, depth = 0): Run => { const s = byId.get(id); return s && depth < 12 ? { ...styleOf(attr(kid(s, "basedOn"), "val"), depth + 1), ...readProps(kid(s, "rPr"), kid(s, "pPr")) } : {}; };

  /* Colonnes : un tableau avec une ligne d'au moins deux cases bien remplies. */
  const words = (el: Element) => el.textContent?.trim().length ?? 0;
  const rowOf = [...doc.getElementsByTagName("w:tr")].find((tr) => { const c = [...tr.children].filter((x) => x.localName === "tc" && x.getElementsByTagName("w:p").length > 3 && words(x) > 30); return c.length === 2; });
  const cells = rowOf ? [...rowOf.children].filter((c) => c.localName === "tc") : [];
  const widths = cells.map((c) => Number(attr(kid(kid(c, "tcPr"), "tcW"), "w")) || 1);
  const sideCell = cells.length > 1 ? cells[widths.indexOf(Math.min(...widths))] : undefined;

  const lines: Line[] = [];
  for (const p of doc.getElementsByTagName("w:p")) {
    // Word écrit certaines zones deux fois (« Fallback » pour les anciennes versions).
    if (p.closest("Fallback") || p.getElementsByTagName("w:p").length) continue;
    const pr = kid(p, "pPr");
    const base: Run = { ...defaults, ...styleOf(attr(kid(pr, "pStyle"), "val") ?? attr(normal, "styleId")), ...readProps(undefined, pr) };
    let text = "";
    let best: Run = base;
    let long = 0;
    for (const r of p.getElementsByTagName("w:r")) {
      const rp = kid(r, "rPr");
      const run: Run = { ...base, ...styleOf(attr(kid(rp, "rStyle"), "val")), ...readProps(rp) };
      const t = [...r.children].map((c) => (c.localName === "t" ? c.textContent : c.localName === "tab" ? " | " : c.localName === "br" ? "\n" : "")).join("");
      text += run.caps ? t.toUpperCase() : t;
      if (t.trim().length > long) { long = t.trim().length; best = run; }
    }
    if (!text.trim()) continue;
    const cell = cells.find((c) => c.contains(p));
    const listed = kid(pr, "numPr") || /list/i.test(attr(kid(pr, "pStyle"), "val") ?? "");
    for (const t of text.split("\n")) lines.push({ text: listed ? `• ${t}` : t, size: ((best.size ?? 22) / 2) * PX, font: fontLike(best.font ?? "Times New Roman"), bold: !!best.bold, color: best.color ?? "#26272b", bg: best.bg, col: cell ? (cell === sideCell ? "side" : "main") : undefined, align: best.align, border: best.border });
  }

  /* Photo : la plus lourde des images en couleurs, hors dessins. */
  const media = [...rels.getElementsByTagName("Relationship")].map((r) => r.getAttribute("Target") ?? "").filter((t) => /media\/.+\.(jpe?g|png|webp)$/i.test(t));
  const blobs = await Promise.all([...new Set(media)].map((t) => zip.file(`word/${t.replace(/^\/?(word\/)?/, "")}`)?.async("blob")));
  const photo = blobs.filter((b): b is Blob => !!b && b.size > 4000).sort((a, b) => b.size - a.size)[0];
  const drawing = [...doc.getElementsByTagName("w:drawing")].find((d) => d.getElementsByTagName("pic:pic").length);
  const width = Number(drawing?.getElementsByTagName("wp:extent")[0]?.getAttribute("cx")) / 12700 * PX;
  const geometry = drawing?.getElementsByTagName("a:prstGeom")[0]?.getAttribute("prst") ?? "rect";

  const look = (found: Imported) => {
    const margins = doc.getElementsByTagName("w:pgMar")[0];
    const side = (k: string) => (Number(attr(margins, k)) || 1000) * TWIP;
    const name = found.marks.name;
    const h2 = (found.marks.heads.find(([, l]) => l.col !== "side") ?? found.marks.heads[0])?.[1];
    const m: Measured = {
      shape: geometry === "ellipse" ? "circle" : /round/.test(geometry) ? "rounded" : "square", align: name?.align === "center" ? "center" : "left", rule: h2?.border ? "under" : "none",
      px: { pad: side("left"), padR: side("right"), top: side("top"), ...(width > 0 && { photoW: width }) }, colors: { ...(h2?.border && { rule: h2.border }), ...(h2?.bg && { h2bg: h2.bg }) },
    };
    if (!sideCell) m.photo = m.align === "center" ? "top" : "left";
    else {
      const fill = (c: Element) => hex(attr(kid(kid(c, "tcPr"), "shd"), "fill")) ?? "#ffffff";
      const total = widths.reduce((a, b) => a + b, 0);
      const inset = side("left");
      Object.assign(m, { side: cells[0] === sideCell ? "left" : "right", head: name?.col ?? "full", photo: drawing && !sideCell.contains(drawing) ? "left" : "side" });
      Object.assign(m.px!, { inset, sideW: (Math.min(...widths) / total) * (794 - side("left") - side("right")), pad: 14, padR: side("right"), sidePad: 10, sideTop: side("top"), top: side("top") });
      Object.assign(m.colors!, { sideBg: fill(sideCell), bg: fill(cells.find((c) => c !== sideCell)!) });
    }
    return makeLook(found, m);
  };
  return { lines, look, photo };
}
