/** Export PowerPoint : les textes et les formes simples restent modifiables, le reste devient une image à sa place. */
import { h } from "../../dom.ts";
import type { Ed } from "./ed.ts";
import { drawElement, shown, type Design, type El } from "./scene.ts";

const hex = (color: string) => color.replace("#", "").toUpperCase();

export async function toPptx(ed: Ed, pages: Design[]): Promise<Blob> {
  const { default: Pptx } = await import("pptxgenjs");
  const deck = new Pptx();
  const [w, height] = [pages[0].w, pages[0].h];
  // PowerPoint compte en pouces : le grand côté fait 13,33 pouces, comme une diapositive 16:9.
  const inch = 13.333 / Math.max(w, height);
  deck.defineLayout({ name: "CUTOVA", width: w * inch, height: height * inch });
  deck.layout = "CUTOVA";
  deck.title = ed.doc.name || "Cutova";
  const png = (width: number, tall: number, draw: (ctx: CanvasRenderingContext2D) => void) => { const c = h("canvas", { width: Math.max(1, Math.round(width)), height: Math.max(1, Math.round(tall)) }); draw(c.getContext("2d")!); return c.toDataURL("image/png"); };

  for (const page of pages) {
    const slide = deck.addSlide();
    if (page.bg2) slide.background = { data: png(640, (640 * height) / w, (c) => { const g = c.createLinearGradient(0, 0, 0, c.canvas.height); g.addColorStop(0, page.bg); g.addColorStop(1, page.bg2); c.fillStyle = g; c.fillRect(0, 0, c.canvas.width, c.canvas.height); }) };
    else slide.background = { color: hex(page.bg) };
    if (page.notes) slide.addNotes(page.notes);
    for (const el of page.els) {
      if (el.type === "image" && !el.src) continue;
      const box = { x: (el.x - el.w / 2) * inch, y: (el.y - el.h / 2) * inch, w: el.w * inch, h: el.h * inch, rotate: el.r };
      const transparency = Math.round((1 - el.opacity) * 100);
      const plain = !el.fx && !el.fill2 && !el.flipX && !el.flipY;
      const line = el.strokeW ? { color: hex(el.stroke), width: el.strokeW * inch * 72 } : undefined;
      if (el.type === "text" && plain && !el.curve && !el.strokeW) {
        slide.addText(shown(el), { ...box, fontFace: el.font, fontSize: Math.round(el.size! * inch * 72 * 10) / 10, color: hex(el.fill), transparency, bold: !!el.bold, italic: !!el.italic, underline: el.underline ? { style: "sng" } : undefined, strike: el.strike ? "sngStrike" : undefined, align: el.align, valign: "middle", margin: 0, lineSpacingMultiple: el.lineHeight! / 1.2, charSpacing: (el.spacing ?? 0) * el.size! * inch * 72, fit: "none", wrap: true });
      } else if (plain && (el.type === "rect" || el.type === "ellipse")) {
        const radius = Math.min(el.radius, el.w / 2, el.h / 2);
        slide.addShape(el.type === "ellipse" ? "ellipse" : radius ? "roundRect" : "rect", { ...box, fill: { color: hex(el.fill), transparency }, line, ...(radius ? { rectRadius: radius * inch } : {}) });
      } else {
        // Marge pour l'ombre et le contour, qui dépassent du cadre.
        const pad = Math.min(el.w, el.h) * (el.fx ? 0.25 : 0) + el.strokeW + 2;
        const [bw, bh] = [el.w + pad * 2, el.h + pad * 2];
        const k = Math.min(2, 2000 / Math.max(bw, bh));
        const data = png(bw * k, bh * k, (c) => { c.scale(k, k); drawElement(c, { ...el, x: bw / 2, y: bh / 2, r: 0, anim: undefined } as El, ed.images, true); });
        slide.addImage({ data, x: box.x - pad * inch, y: box.y - pad * inch, w: bw * inch, h: bh * inch, rotate: el.r });
      }
    }
  }
  return (await deck.write({ outputType: "blob" })) as Blob;
}
