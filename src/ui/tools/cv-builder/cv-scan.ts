import type { PDFPageProxy } from "pdfjs-dist";
import { gutter, type Line, type Imported } from "./cv-import.ts";
import { centered, far, makeLook, most, type Look, type Measured } from "./cv-look.ts";

type Box = { x: number; y: number; w: number; h: number };
type Matrix = number[];
const mul = (m: Matrix, n: Matrix): Matrix => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
const boxOf = (m: Matrix, [x0, y0, x1, y1]: ArrayLike<number> & Iterable<number>): Box => {
  const p = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(([x, y]) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]);
  const [xs, ys] = [p.map((v) => v[0]), p.map((v) => v[1])];
  return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
};
const cut = (a: Box, b: Box): Box => { const x = Math.max(a.x, b.x); const y = Math.max(a.y, b.y); return { x, y, w: Math.min(a.x + a.w, b.x + b.w) - x, h: Math.min(a.y + a.h, b.y + b.h) - y }; };

/** Images de la page, réduites à leur partie visible (une photo ronde est une image carrée découpée). */
async function imagesOf(page: PDFPageProxy, start: Matrix, sheet: Box): Promise<Box[]> {
  const { OPS } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const { fnArray, argsArray } = await page.getOperatorList();
  const out: Box[] = [];
  const stack: { m: Matrix; clip: Box }[] = [];
  let m = start;
  let clip = sheet;
  let clipping = false;
  const save = () => stack.push({ m, clip });
  const restore = () => { const s = stack.pop(); if (s) ({ m, clip } = s); };
  fnArray.forEach((op, i) => {
    const args = argsArray[i];
    if (op === OPS.save) save();
    else if (op === OPS.restore) restore();
    else if (op === OPS.transform) m = mul(m, args);
    else if (op === OPS.paintFormXObjectBegin) { save(); if (args[0]) m = mul(m, args[0]); }
    else if (op === OPS.paintFormXObjectEnd) restore();
    else if (op === OPS.clip || op === OPS.eoClip) clipping = true;
    else if (op === OPS.constructPath) { if (clipping && args[2] && Number.isFinite(args[2][0])) clip = cut(clip, boxOf(m, args[2])); clipping = false; }
    else if (op === OPS.paintImageXObject || op === OPS.paintInlineImageXObject) out.push(cut(clip, boxOf(m, [0, 0, 1, 1])));
  });
  return out;
}

/** Page dessinée, que l'on peut interroger en px de feuille (794 de large). */
class Paper {
  private readonly data: Uint8ClampedArray;
  readonly w: number;
  readonly h: number;
  private readonly k: number;
  constructor(canvas: HTMLCanvasElement, k: number) {
    this.k = k;
    this.data = canvas.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, canvas.width, canvas.height).data;
    this.w = canvas.width;
    this.h = canvas.height;
  }
  at(x: number, y: number): string {
    const i = (Math.min(this.h - 1, Math.max(0, Math.round(y * this.k))) * this.w + Math.min(this.w - 1, Math.max(0, Math.round(x * this.k)))) * 4;
    return `#${[0, 1, 2].map((j) => this.data[i + j].toString(16).padStart(2, "0")).join("")}`;
  }
  /** Couleurs d'une zone, de la plus fréquente à la plus rare. */
  colors(b: Box): string[] {
    const n = new Map<string, number>();
    for (let y = b.y; y <= b.y + b.h; y += 0.5) for (let x = b.x; x <= b.x + b.w; x += 0.5) { const c = this.at(x, y); n.set(c, (n.get(c) ?? 0) + 1); }
    return [...n].sort((p, q) => q[1] - p[1]).map(([c]) => c);
  }
  /** Fond et couleur d'une ligne de texte : l'encre est la couleur la plus fréquente parmi les plus éloignées du fond. */
  paint(l: Line): void {
    const size = l.size ?? 12;
    const all = this.colors({ x: l.x! - 2, y: l.y! - size * 0.9, w: Math.min(l.w ?? 60, 220) + 4, h: size * 1.1 });
    l.bg = all[0];
    const max = Math.max(...all.map((c) => far(c, l.bg!)));
    l.color = all.find((c) => far(c, l.bg!) > max * 0.8) ?? "#26272b";
  }
  /** Un trait horizontal continu à cette hauteur ? Rend sa couleur. */
  rule(x: number, y: number, w: number, bg: string): string | null {
    const c = this.at(x + 2, y);
    if (far(c, bg) < 14) return null;
    for (let i = 2; i < w; i++) if (far(this.at(x + i, y), c) > 12) return null;
    return c;
  }
}

/** Relève la photo et le style de la première page. */
export async function scanPage(page: PDFPageProxy, found: Imported): Promise<{ look?: Look; photo?: Blob }> {
  const lines = found.marks.lines.filter((l) => l.page === 1);
  const wide = page.getViewport({ scale: 1 }).width;
  const draw = async (k: number, box: Box) => {
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(box.w * k);
    canvas.height = Math.round(box.h * k);
    await page.render({ canvas, viewport: page.getViewport({ scale: (794 / wide) * k, offsetX: -box.x * k, offsetY: -box.y * k }) }).promise;
    return canvas;
  };
  const view = page.getViewport({ scale: 794 / wide });
  const sheet = { x: 0, y: 0, w: 794, h: view.height };
  const paper = new Paper(await draw(2, sheet), 2);
  for (const l of lines) paper.paint(l);

  /* Photo : la plus grande image de la taille d'un portrait, avec beaucoup de nuances (donc ni logo, ni aplat). */
  const shots = (await imagesOf(page, view.transform, sheet)).filter((b) => b.w > 45 && b.w < 430 && b.h / b.w > 0.6 && b.h / b.w < 1.8 && paper.colors({ x: b.x + b.w * 0.25, y: b.y + b.h * 0.25, w: b.w / 2, h: b.h / 2 }).length > 250).sort((a, b) => b.w * b.h - a.w * a.h);
  const shot = shots[0];
  const px: Partial<Look["px"]> = {};
  const colors: Partial<Look["colors"]> = {};
  const m: Measured = { px, colors };
  let photo: Blob | undefined;
  if (shot) {
    const k = Math.min(6, 900 / Math.max(shot.w, shot.h));
    photo = await new Promise((ok) => { void draw(k, shot).then((c) => c.toBlob((b) => ok(b ?? undefined), "image/png")); });
    /** Part de la largeur, le long de la diagonale, où l'on voit encore le fond. */
    const bare = (right: boolean, bottom: boolean) => { const around = paper.at(right ? shot.x + shot.w + 4 : shot.x - 4, bottom ? shot.y + shot.h + 4 : shot.y - 4); let i = 0; while (i < 0.3 && far(paper.at(shot.x + shot.w * (right ? 1 - i : i), shot.y + shot.h * (bottom ? 1 - i : i)), around) < 16) i += 0.01; return i; };
    const [a, b, c, d] = [bare(false, false), bare(true, false), bare(false, true), bare(true, true)];
    const [least, top] = [Math.min(a, b, c, d), Math.min(a, b)];
    m.shape = least > 0.1 ? "circle" : least > 0.015 ? "rounded" : top > 0.09 ? "arch" : shot.h / shot.w > 1.15 ? "portrait" : "square";
    px.photoW = shot.w;
  }

  /* Colonnes : un vide vertical avec des titres de rubrique (ou les coordonnées) de chaque côté. */
  const heads = found.marks.heads.map(([, l]) => l).filter((l) => lines.includes(l));
  if (!heads.length) return { photo };
  const { name, contact } = found.marks;
  const top = Math.min(...heads.map((l) => l.y! - l.size!)) - 2;
  const under = lines.filter((l) => l.y! > top);
  const x = gutter(under.map((l) => ({ x: l.x!, y: l.y!, w: l.w!, size: l.size!, text: l.text })));
  const anchors = [...heads, ...(contact && lines.includes(contact) ? [contact] : [])];
  if (x !== null && anchors.some((l) => l.x! < x) && anchors.some((l) => l.x! >= x)) {
    m.side = x < 397 ? "left" : "right";
    const isSide = (l: { x?: number }) => l.x! < x === (m.side === "left");
    const sideHead = anchors.find(isSide)!;
    colors.sideBg = most(under.filter(isSide).map((l) => l.bg!));
    colors.bg = most(under.filter((l) => !isSide(l)).map((l) => l.bg!));
    const step = m.side === "left" ? 1 : -1;
    let [edge, start] = [x, m.side === "left" ? 0 : 794];
    if (far(colors.sideBg!, colors.bg!) > 5) {
      const y = sideHead.y! + sideHead.size! * 0.45;
      const same = (at: number) => far(paper.at(at, y), colors.sideBg!) < 6;
      edge = m.side === "left" ? sideHead.x! : sideHead.x! + sideHead.w!;
      while (edge > 2 && edge < 792 && (same(edge) || same(edge + step * 6))) edge += step;
      while (!same(start + step * 2) && Math.abs(start - sideHead.x!) > 4) start += step;
      px.inset = Math.abs(start - (m.side === "left" ? 0 : 794));
    }
    px.sideW = Math.abs(edge - start);
    // Le nom est au-dessus des deux colonnes, ou dans l'une d'elles.
    const header = name && lines.includes(name) ? name : heads[0];
    const banner = far(header.bg!, isSide(header) ? colors.sideBg! : colors.bg!) > 8;
    const alone = !lines.some((l) => isSide(l) !== isSide(header) && l.y! < header.y! + header.size! * 1.5);
    /** La couleur se voit-elle au-dessus de la petite colonne ? (Une photo peut en cacher une partie.) */
    const beside = (c: string, y: number) => Array.from({ length: 12 }, (_, i) => paper.at(edge - step * (10 + i * 10), y)).filter((p) => far(p, c) < 6).length > 2;
    const over = isSide(header) || (banner ? ![header.y! - header.size! / 3, 5, 14].some((y) => beside(header.bg!, y)) : far(colors.sideBg!, colors.bg!) > 5 && beside(colors.sideBg!, header.y!) || !!shot && isSide({ x: shot.x + shot.w / 2 }));
    m.head = isSide(header) ? "side" : over || (!alone && header.y! > top) ? "main" : "full";
    for (const l of lines) l.col = m.head === "full" && l.y! <= top ? undefined : isSide(l) ? "side" : "main";
    const left = m.side === "left" ? edge : px.inset ?? 0;
    px.pad = Math.min(...under.filter((l) => !isSide(l)).map((l) => l.x!)) - left;
    const right = m.side === "left" ? 794 : edge;
    px.padR = Math.min(px.pad * 1.2, right - Math.max(...under.filter((l) => !isSide(l)).map((l) => l.x! + l.w!)));
    px.sidePad = m.side === "left" ? sideHead.x! - start : sideHead.x! - edge;
    m.sideAlign = centered(under.filter(isSide)) ? "center" : "left";
    if (m.sideAlign === "center") px.sidePad = 20;
    px.sideTop = Math.min(...[...lines.filter((l) => l.col === "side").map((l) => l.y! - l.size!), ...(shot && isSide({ x: shot.x + shot.w / 2 }) ? [shot.y] : [])]);
    if (m.head === "full") px.sideTop = 0;
    if (shot) {
      const inColumn = isSide({ x: shot.x + shot.w / 2 }) && (m.head !== "full" || shot.y > top);
      m.photo = inColumn ? "side" : "left";
      const mid = shot.x + shot.w / 2;
      m.photoCenter = inColumn && Math.abs(mid - (edge + start) / 2) < 16;
    }
  } else {
    colors.bg = most(under.map((l) => l.bg!));
    px.pad = Math.min(...under.map((l) => l.x!));
    px.padR = Math.min(px.pad * 1.2, 794 - Math.max(...under.map((l) => l.x! + l.w!)));
  }

  /* En-tête : fond, hauteur, alignement, place de la photo. */
  if (name && lines.includes(name)) {
    const here = m.head === "side" ? colors.sideBg! : colors.bg!;
    if (far(name.bg!, here) > 8) {
      colors.headBg = name.bg;
      let y = name.y! + 2;
      const at = name.x! + 1;
      while (y < 500 && [0, 4, 8, 12, 16, 20, 24].some((d) => far(paper.at(at, y + d), name.bg!) < 6)) y++;
      px.headH = y;
    }
    const title = lines.filter((l) => l.y! <= top && l.col !== "side" || l === name || l === found.marks.job);
    m.align = centered(title.length > 1 ? title : []) || (m.head !== "main" && m.head !== "side" && Math.abs(name.x! + name.w! / 2 - 397) < 12 && name.x! > (px.pad ?? 0) + 30) ? "center" : "left";
    px.top = Math.max(0, Math.min(name.y! - name.size!, shot && m.photo !== "side" ? shot.y : Infinity));
    if (shot && m.photo !== "side") m.photo = m.align === "center" && Math.abs(shot.x + shot.w / 2 - 397) < 30 ? "top" : shot.x > name.x! ? "right" : "left";
  }
  if (shot) px.photoGap = Math.min(...lines.filter((l) => l.y! > shot.y + shot.h && l.x! < shot.x + shot.w + 40 && l.x! + l.w! > shot.x - 40).map((l) => l.y! - l.size! - shot.y - shot.h), 60);

  /* Titres de rubrique : trait, fond, espaces. */
  const h2 = heads.find((l) => l.col !== "side") ?? heads[0];
  const size = h2.size!;
  const column = h2.col === "side" ? colors.sideBg! : colors.bg!;
  if (far(h2.bg!, column) > 8) {
    colors.h2bg = h2.bg;
    const on = (x: number, y: number) => far(paper.at(x, y), h2.bg!) < 10;
    const mid = h2.y! - size * 0.35;
    let start = h2.x! - 1;
    while (start > 0 && on(start, mid)) start--;
    let high = mid;
    while (high > 0 && on(h2.x! - 1, high)) high--;
    m.pill = !on(start + 2, high + 2);
    m.wideH2 = on(h2.x! + h2.w! + 60, mid);
  }
  const search = (from: number, to: number, at: number) => { for (let y = from; y < to; y += 0.5) { const c = paper.rule(at, y, 90, h2.bg!); if (c) { let w = 0; let best = c; for (let d = paper.rule(at, y, 60, h2.bg!); d && w < 6; d = paper.rule(at, y + w, 60, h2.bg!)) { if (far(d, h2.bg!) > far(best, h2.bg!)) best = d; w += 0.5; } return { c: best, w: Math.max(1, w - 0.5) }; } } return null; };
  const below = search(h2.y! + size * 0.28, h2.y! + size * 1.05, h2.x!);
  const above = !below && search(h2.y! - size * 1.9, h2.y! - size * 0.95, h2.x!);
  const next = !below && !above && search(h2.y! - size * 0.7, h2.y!, h2.x! + h2.w! + 14);
  const line = below || above || next;
  if (line && !colors.h2bg) { m.rule = below ? "under" : above ? "over" : "beside"; colors.rule = line.c; px.ruleW = line.w; }
  // Petite barre de couleur devant le titre.
  if (!line && !colors.h2bg) for (let d = 5; d < 22; d++) {
    const c = paper.at(h2.x! - d, h2.y! - size * 0.35);
    if (far(c, h2.bg!) < 40) continue;
    if ([0.1, 0.6].every((k) => far(paper.at(h2.x! - d, h2.y! - size * k), c) < 12)) { m.rule = "bar"; colors.rule = c; }
    break;
  }
  const gaps: Record<"before" | "after", number[]> = { before: [], after: [] };
  const spacing: number[] = [];
  lines.forEach((l, i) => {
    const prev = lines[i - 1];
    if (!prev || prev.col !== l.col || l.y! <= prev.y!) return;
    const gap = l.y! - prev.y!;
    if (heads.includes(l) && !heads.includes(prev) && prev.y! > top) gaps.before.push(gap - l.size! * 0.9 - 8);
    else if (heads.includes(prev)) gaps.after.push(gap - l.size! * 1.1 - size * 0.3 - (m.rule === "under" ? l.size! * 0.25 + (px.ruleW ?? 0) : 0));
    else if (gap < l.size! * 2 && gap > l.size!) spacing.push(gap / l.size!);
  });
  const mid = (v: number[]) => (v.length ? v.sort((a, b) => a - b)[Math.floor(v.length / 2)] : undefined);
  px.before = mid(gaps.before);
  px.after = mid(gaps.after);
  px.line = mid(spacing);
  const dated = lines.find((l) => l.gap && found.exp[0]?.c && l.text.startsWith(found.exp[0].c));
  if (dated) px.dateW = dated.gap;
  // Titres espacés lettre par lettre.
  if (h2.spaced) px.space = size * 0.18;
  for (const k of Object.keys(px) as (keyof typeof px)[]) if (px[k] === undefined || !Number.isFinite(px[k])) delete px[k];
  return { look: makeLook(found, m), photo };
}
