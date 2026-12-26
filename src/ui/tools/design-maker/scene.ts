/** Modèle d'un design et son dessin sur canvas : même code pour l'écran, les vignettes et l'export. */
export type Align = "left" | "center" | "right";

export interface El {
  id: string;
  type: "text" | "rect" | "ellipse" | "image";
  /** Centre, en pixels du document. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Rotation en degrés. */
  r: number;
  opacity: number;
  /** Couleur du texte ou de la forme. */
  fill: string;
  stroke: string;
  strokeW: number;
  radius: number;
  text?: string;
  font?: string;
  size?: number;
  bold?: boolean;
  align?: Align;
  lineHeight?: number;
  src?: string;
}

export interface Design {
  format: string;
  w: number;
  h: number;
  bg: string;
  /** Deuxième couleur : dégradé vertical. */
  bg2: string;
  els: El[];
}

export type Images = Map<string, CanvasImageSource & { width: number; height: number }>;

export const FONTS: Record<string, string> = { "Schibsted Grotesk": "Schibsted", Anton: "Anton", "Playfair Display": "Playfair", Caveat: "Caveat" };
export const fontOf = (el: El): string => `${el.font === "Schibsted Grotesk" ? (el.bold ? 800 : 400) : el.font === "Playfair Display" ? 700 : el.font === "Caveat" ? 600 : 400} ${el.size}px "${el.font}", sans-serif`;

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export function wrap(ctx: Ctx, el: El): string[] {
  ctx.font = fontOf(el);
  const out: string[] = [];
  for (const paragraph of (el.text ?? "").split("\n")) {
    let line = "";
    for (const word of paragraph.split(" ")) {
      const next = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(next).width > el.w + 0.5) { out.push(line); line = word; } else line = next;
    }
    out.push(line);
  }
  return out;
}

/** La hauteur d'un texte dépend de ses lignes ; le haut du bloc reste en place. */
export function fitText(ctx: Ctx, el: El): void {
  if (el.type !== "text") return;
  const height = wrap(ctx, el).length * el.size! * el.lineHeight!;
  const angle = (el.r * Math.PI) / 180;
  const shift = (height - el.h) / 2;
  el.x -= Math.sin(angle) * shift;
  el.y += Math.cos(angle) * shift;
  el.h = height;
}

export function drawElement(ctx: Ctx, el: El, images: Images): void {
  ctx.save();
  ctx.globalAlpha = el.opacity;
  ctx.translate(el.x, el.y);
  ctx.rotate((el.r * Math.PI) / 180);
  const [x, y] = [-el.w / 2, -el.h / 2];
  ctx.lineWidth = el.strokeW;
  ctx.strokeStyle = el.stroke;
  ctx.fillStyle = el.fill;
  if (el.type === "text") {
    const lines = wrap(ctx, el);
    ctx.textAlign = el.align!;
    ctx.textBaseline = "alphabetic";
    ctx.lineJoin = "round";
    const step = el.size! * el.lineHeight!;
    const at = el.align === "left" ? x : el.align === "right" ? -x : 0;
    lines.forEach((line, i) => {
      const base = y + step * i + step / 2 + el.size! * 0.34;
      // Contour derrière le texte : il épaissit la lettre sans la manger.
      if (el.strokeW) { ctx.lineWidth = el.strokeW * 2; ctx.strokeText(line, at, base); }
      ctx.fillText(line, at, base);
    });
  } else {
    ctx.beginPath();
    if (el.type === "ellipse") ctx.ellipse(0, 0, el.w / 2, el.h / 2, 0, 0, 2 * Math.PI);
    else ctx.roundRect(x, y, el.w, el.h, Math.min(el.radius, el.w / 2, el.h / 2));
    if (el.type === "image") {
      const image = images.get(el.src!);
      ctx.save();
      ctx.clip();
      if (image) {
        // L'image remplit son cadre, sans déformation.
        const k = Math.max(el.w / image.width, el.h / image.height);
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(image, (-image.width * k) / 2, (-image.height * k) / 2, image.width * k, image.height * k);
      } else { ctx.fillStyle = "#dfe4ee"; ctx.fill(); }
      ctx.restore();
    } else ctx.fill();
    if (el.strokeW) ctx.stroke();
  }
  ctx.restore();
}

export function drawDesign(ctx: Ctx, design: Design, images: Images, scale = 1): void {
  ctx.save();
  ctx.scale(scale, scale);
  if (design.bg2) {
    const gradient = ctx.createLinearGradient(0, 0, 0, design.h);
    gradient.addColorStop(0, design.bg);
    gradient.addColorStop(1, design.bg2);
    ctx.fillStyle = gradient;
  } else ctx.fillStyle = design.bg;
  ctx.fillRect(0, 0, design.w, design.h);
  for (const el of design.els) drawElement(ctx, el, images);
  ctx.restore();
}

/** Point du document → repère de l'élément (rotation annulée), origine en son centre. */
export function toLocal(el: Pick<El, "x" | "y" | "r">, px: number, py: number): [number, number] {
  const a = (-el.r * Math.PI) / 180;
  const [dx, dy] = [px - el.x, py - el.y];
  return [dx * Math.cos(a) - dy * Math.sin(a), dx * Math.sin(a) + dy * Math.cos(a)];
}

/** Élément le plus haut sous un point. */
export function hit(design: Design, px: number, py: number): El | null {
  for (const el of [...design.els].reverse()) {
    const [x, y] = toLocal(el, px, py);
    if (Math.abs(x) <= el.w / 2 && Math.abs(y) <= el.h / 2) return el;
  }
  return null;
}

/** Redimensionne depuis une poignée (dx, dy = -1, 0 ou 1) : le côté opposé ne bouge pas. */
export function resize(from: El, dx: number, dy: number, px: number, py: number, min: number): Partial<El> {
  const [lx, ly] = toLocal(from, px, py);
  let w = dx ? Math.max(min, lx * dx + from.w / 2) : from.w;
  let height = dy ? Math.max(min, ly * dy + from.h / 2) : from.h;
  let size = from.size;
  if (dx && dy) {
    // Coin : proportions gardées, la police suit.
    const k = Math.max(w / from.w, height / from.h, min / Math.min(from.w, from.h, min * 4));
    w = from.w * k;
    height = from.h * k;
    if (size) size = size * k;
  }
  const a = (from.r * Math.PI) / 180;
  const [ox, oy] = [((w - from.w) / 2) * dx, ((height - from.h) / 2) * dy];
  return { w, h: height, size, x: from.x + ox * Math.cos(a) - oy * Math.sin(a), y: from.y + ox * Math.sin(a) + oy * Math.cos(a) };
}

/** Accroche au bord et au centre de la page et des autres éléments. Renvoie le décalage et les lignes à montrer. */
export function snap(el: El, design: Design, distance: number): { dx: number; dy: number; guides: { x?: number; y?: number }[] } {
  if (el.r % 90) return { dx: 0, dy: 0, guides: [] };
  const turned = el.r % 180 !== 0;
  const size = (e: El) => (e.r % 180 ? [e.h, e.w] : [e.w, e.h]);
  const [w, height] = turned ? [el.h, el.w] : [el.w, el.h];
  const others = design.els.filter((e) => e.id !== el.id && e.r % 90 === 0);
  const best = (points: number[], targets: number[]) => {
    let found: { d: number; at: number } | null = null;
    for (const p of points) for (const at of targets) if (Math.abs(at - p) < Math.min(distance, Math.abs(found?.d ?? Infinity))) found = { d: at - p, at };
    return found as { d: number; at: number } | null;
  };
  const x = best([el.x - w / 2, el.x, el.x + w / 2], [0, design.w / 2, design.w, ...others.flatMap((e) => [e.x - size(e)[0] / 2, e.x, e.x + size(e)[0] / 2])]);
  const y = best([el.y - height / 2, el.y, el.y + height / 2], [0, design.h / 2, design.h, ...others.flatMap((e) => [e.y - size(e)[1] / 2, e.y, e.y + size(e)[1] / 2])]);
  return { dx: x?.d ?? 0, dy: y?.d ?? 0, guides: [...(x ? [{ x: x.at }] : []), ...(y ? [{ y: y.at }] : [])] };
}

/** Change de format : le contenu est mis à l'échelle et recentré ; un fond pleine page reste pleine page. */
export function reformat(design: Design, format: string, w: number, h: number): Design {
  const k = Math.min(w / design.w, h / design.h);
  return { ...design, format, w, h, els: design.els.map((el) => {
    const full = !el.r && el.type !== "text" && el.w >= design.w * 0.98 && el.h >= design.h * 0.98;
    if (full) return { ...el, x: w / 2, y: h / 2, w, h };
    return { ...el, x: w / 2 + (el.x - design.w / 2) * k, y: h / 2 + (el.y - design.h / 2) * k, w: el.w * k, h: el.h * k, size: el.size && el.size * k, strokeW: el.strokeW * k, radius: el.radius * k };
  }) };
}
