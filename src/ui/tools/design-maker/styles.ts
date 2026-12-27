/** Changer l'allure d'un projet en un clic : palettes, duos de polices et vérification avant le téléchargement. */
import { tr } from "../../../i18n/tr.ts";
import { bounds, drawDesign, type Design, type Doc, type El, type Images } from "./scene.ts";

/** Du plus foncé au plus clair. */
export const PALETTES: [name: string, colors: string[]][] = [
  [tr("Océan", "Ocean"), ["#0b2545", "#13609b", "#22a6b3", "#ffd166", "#f1f9ff"]],
  [tr("Corail", "Coral"), ["#3d1230", "#c9184a", "#ff6b57", "#ffd6a5", "#fff6ef"]],
  [tr("Forêt", "Forest"), ["#12372a", "#2d6a4f", "#74a57f", "#f2c14e", "#f7f6e7"]],
  [tr("Lavande", "Lavender"), ["#2b1d52", "#6a3fc8", "#b08bf0", "#ffc8dd", "#f8f4ff"]],
  [tr("Agrumes", "Citrus"), ["#4a2306", "#e85d04", "#faa307", "#a7c957", "#fffbea"]],
  [tr("Terre", "Earth"), ["#3b2618", "#9c4a2f", "#cf8a5b", "#e9c9a1", "#fbf5ec"]],
  [tr("Bonbon", "Candy"), ["#4a154b", "#e01e79", "#ff8fb8", "#7bdff2", "#fff5fa"]],
  [tr("Bureau", "Office"), ["#17255c", "#2546eb", "#6b8cff", "#ffb627", "#f3f6ff"]],
  [tr("Minuit", "Midnight"), ["#10143a", "#3a2a8c", "#e0529c", "#ffc94d", "#f4f0ff"]],
  [tr("Menthe", "Mint"), ["#073b3a", "#0b7a75", "#3fc1a5", "#ffd9a0", "#effcf6"]],
  [tr("Encre", "Ink"), ["#1c1c28", "#4b4f63", "#d7263d", "#c9ced9", "#ffffff"]],
  [tr("Pêche", "Peach"), ["#5b2333", "#d1495b", "#f79256", "#fbd1a2", "#fff8f0"]],
];
export const PAIRS: [title: string, body: string][] = [["Poppins", "Lora"], ["Playfair Display", "Poppins"], ["Anton", "Space Grotesk"], ["Pacifico", "Poppins"], ["Oswald", "Lora"], ["Abril Fatface", "Schibsted Grotesk"], ["Bebas Neue", "Poppins"], ["Dancing Script", "Lora"]];

/** Clarté perçue, de 0 (noir) à 1 (blanc) : formule WCAG. */
export function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export const contrast = (a: number, b: number): number => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

const COLOR_KEYS = ["fill", "fill2", "stroke", "fxColor"] as const;
/** Change toutes les couleurs du projet, une fonction pour chacune. Les photos ne bougent pas. */
export function mapColors(pages: Design[], swap: (color: string) => string): void {
  const one = (c: string) => (/^#[0-9a-f]{6}$/i.test(c) ? swap(c.toLowerCase()) : c);
  for (const p of pages) {
    p.bg = one(p.bg);
    if (p.bg2) p.bg2 = one(p.bg2);
    for (const el of p.els) for (const key of COLOR_KEYS) if (el[key]) el[key] = one(el[key]!);
  }
}

/** Chaque couleur devient celle de la palette dont la clarté est la plus proche : un texte clair sur fond foncé le reste. */
export function paletteMap(used: string[], palette: string[]): Map<string, string> {
  const level = (c: string) => Math.sqrt(luminance(c));
  const taken = new Map<string, number>();
  return new Map(used.map((c) => {
    const best = palette.map((p) => ({ p, d: Math.abs(level(p) - level(c)) + (taken.get(p) ?? 0) * 0.07 })).sort((a, b) => a.d - b.d)[0].p;
    taken.set(best, (taken.get(best) ?? 0) + 1);
    return [c, best];
  }));
}

export interface Problem { page: number; id: string; text: string; fix?: Partial<El> }
/** Dernier coup d'œil : texte illisible, trop petit, hors de la page, cadre oublié. */
export function review(doc: Doc, images: Images): Problem[] {
  const out: Problem[] = [];
  doc.pages.forEach((page, i) => {
    const k = 240 / Math.max(page.w, page.h);
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(page.w * k);
    canvas.height = Math.ceil(page.h * k);
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    page.els.forEach((el, at) => {
      if (el.type === "image" && !el.src) out.push({ page: i, id: el.id, text: tr("Un cadre photo est vide.", "A photo frame is empty.") });
      if (el.type !== "text" || !el.text?.trim() || el.opacity < 0.3) return;
      const name = `« ${el.text.replace(/\s+/g, " ").slice(0, 24)} »`;
      const b = bounds([el]);
      if (b.x < 0 || b.y < 0 || b.x > page.w || b.y > page.h) { out.push({ page: i, id: el.id, text: `${name} ${tr("sort de la page.", "is off the page.")}` }); return; }
      if (el.size! < Math.min(page.w, page.h) * 0.016) out.push({ page: i, id: el.id, text: `${name} ${tr("est très petit.", "is very small.")}`, fix: { size: Math.min(page.w, page.h) * 0.022 } });
      if (el.fx || el.strokeW || el.fill2) return;
      // Ce qu'il y a sous le texte, sans lui ni ce qui est au-dessus.
      drawDesign(ctx, { ...page, els: page.els.slice(0, at) }, images, { scale: k });
      const [x, y] = [Math.max(0, (b.x - b.w / 2) * k), Math.max(0, (b.y - b.h / 2) * k)];
      const { data } = ctx.getImageData(x, y, Math.max(1, Math.min(b.w * k, canvas.width - x)), Math.max(1, Math.min(b.h * k, canvas.height - y)));
      let [r, g, bl] = [0, 0, 0];
      for (let p = 0; p < data.length; p += 4) { r += data[p]; g += data[p + 1]; bl += data[p + 2]; }
      const under = luminance(`#${[r, g, bl].map((v) => Math.round(v / (data.length / 4)).toString(16).padStart(2, "0")).join("")}`);
      if (contrast(luminance(el.fill), under) < 2.2) out.push({ page: i, id: el.id, text: `${name} ${tr("se lit mal sur ce fond.", "is hard to read on this background.")}`, fix: { fill: contrast(1, under) > contrast(luminance("#131a33"), under) ? "#ffffff" : "#131a33" } });
    });
  });
  return out;
}
