import { filtered, type Adjust } from "./filters.ts";

/** Modèle d'un design et son dessin sur canvas : même code pour l'écran, les vignettes et l'export. */
export type Align = "left" | "center" | "right";

export interface El {
  id: string;
  type: "text" | "rect" | "ellipse" | "image" | "shape" | "draw" | "table" | "chart";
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
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  caps?: boolean;
  list?: boolean;
  /** Espace entre les lettres, en part de la taille du texte. */
  spacing?: number;
  /** Deuxième couleur : dégradé. En-tête d'un tableau. */
  fill2?: string;
  fx?: Effect;
  fxColor?: string;
  /** Tracé d'une forme, ou découpe d'une image (cadre) ; `box` = taille du carré du tracé. */
  d?: string;
  box?: number;
  /** Cadre : zoom (1 et plus) et décalage de la photo (de -1 à 1). */
  zoom?: number;
  px?: number;
  py?: number;
  flipX?: boolean;
  flipY?: boolean;
  /** Dessin à la main : x, y, x, y… de 0 à 1 dans le cadre. */
  pts?: number[];
  adjust?: Adjust;
  /** Texte en arc : de -1 (vers le bas) à 1 (cercle vers le haut). */
  curve?: number;
  anim?: Anim;
  rows?: string[][];
  chart?: ChartKind;
  locked?: boolean;
  group?: string;
}
export type Effect = "shadow" | "lift" | "neon" | "hollow" | "box" | "echo";
export type Anim = "fade" | "rise" | "slide" | "pop" | "zoom" | "type";
export type ChartKind = "bars" | "line" | "ring";

/** Une page. */
export interface Design {
  format: string;
  w: number;
  h: number;
  bg: string;
  /** Deuxième couleur : dégradé vertical. */
  bg2: string;
  els: El[];
  notes?: string;
  /** Durée à l'écran, en secondes, pour la vidéo. */
  seconds?: number;
}

/** Plus grand côté d'une page, en pixels. */
export const FORMATS_MAX = 8000;

/** Un projet : plusieurs pages du même format. */
export interface Doc {
  id: string;
  name: string;
  pages: Design[];
}

export type Images = Map<string, CanvasImageSource & { width: number; height: number }>;

/** Polices de l'éditeur : [graisse normale, graisse grasse]. */
export const FONTS: Record<string, [number, number]> = {
  "Schibsted Grotesk": [400, 800], Poppins: [400, 700], "Space Grotesk": [400, 700], Oswald: [400, 700], Anton: [400, 400], "Bebas Neue": [400, 400],
  Lora: [400, 700], "Playfair Display": [700, 700], "Abril Fatface": [400, 400], "Dancing Script": [400, 700], Caveat: [600, 600], Pacifico: [400, 400],
  "Montserrat": [400, 700], "Raleway": [400, 700], "Lato": [400, 700], "Merriweather": [400, 700], "Roboto Condensed": [400, 700], "Source Serif 4": [400, 700], "Bangers": [400, 400], "Righteous": [400, 400], "Lobster": [400, 400], "Fredoka": [400, 700], "Archivo Black": [400, 400], "DM Serif Display": [400, 400],
  "Great Vibes": [400, 400], "Satisfy": [400, 400], "Amatic SC": [400, 700], "Press Start 2P": [400, 400], "Comfortaa": [400, 700], "Josefin Sans": [400, 700], "Unbounded": [400, 700], "Syne": [400, 700], "Shadows Into Light": [400, 400], "Permanent Marker": [400, 400], "Cinzel": [400, 700], "Rubik Mono One": [400, 400],
};
export const fontOf = (el: Pick<El, "font" | "bold" | "size" | "italic">): string => `${el.italic ? "italic " : ""}${(FONTS[el.font!] ?? [400, 700])[el.bold ? 1 : 0]} ${el.size}px "${el.font}", sans-serif`;
export const shown = (el: El): string => { const text = el.caps ? (el.text ?? "").toUpperCase() : (el.text ?? ""); return el.list ? text.replace(/^(?=.)/gm, "•  ") : text; };

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export function wrap(ctx: Ctx, el: El): string[] {
  ctx.font = fontOf(el);
  ctx.letterSpacing = `${(el.spacing ?? 0) * el.size!}px`;
  const out: string[] = [];
  for (const paragraph of shown(el).split("\n")) {
    let line = "";
    for (const word of paragraph.split(" ")) {
      const next = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(next).width > el.w + 0.5) { out.push(line); line = word; } else line = next;
    }
    out.push(line);
  }
  return out;
}

/** Texte en arc : un cercle dont la longueur utile est celle du texte. */
function arc(ctx: Ctx, el: El): { text: string; turn: number; radius: number; height: number } {
  wrap(ctx, el);
  const text = shown(el).replace(/\n/g, " ");
  const turn = Math.abs(el.curve!) * 2 * Math.PI;
  const radius = ctx.measureText(text).width / turn;
  return { text, turn, radius, height: el.size! * el.lineHeight! + radius * (1 - Math.cos(Math.min(Math.PI, turn / 2))) };
}

/** La hauteur d'un texte dépend de ses lignes ; le haut du bloc reste en place. */
export function fitText(ctx: Ctx, el: El): void {
  if (el.type !== "text") return;
  const height = el.curve ? arc(ctx, el).height : wrap(ctx, el).length * el.size! * el.lineHeight!;
  const angle = (el.r * Math.PI) / 180;
  const shift = (height - el.h) / 2;
  el.x -= Math.sin(angle) * shift;
  el.y += Math.cos(angle) * shift;
  el.h = height;
}

const paths = new Map<string, Path2D>();
/** Tracé d'un élément, centré sur l'origine. */
function outline(el: El): Path2D {
  const path = new Path2D();
  if (el.d) {
    let raw = paths.get(el.d);
    if (!raw) paths.set(el.d, (raw = new Path2D(el.d)));
    path.addPath(raw, new DOMMatrix([el.w / (el.box ?? 100), 0, 0, el.h / (el.box ?? 100), -el.w / 2, -el.h / 2]));
  } else if (el.type === "ellipse") path.ellipse(0, 0, el.w / 2, el.h / 2, 0, 0, 2 * Math.PI);
  else path.roundRect(-el.w / 2, -el.h / 2, el.w, el.h, Math.min(el.radius, el.w / 2, el.h / 2));
  return path;
}

function paint(ctx: Ctx, el: El): string | CanvasGradient {
  if (!el.fill2 || el.type === "table" || el.type === "chart") return el.fill;
  const gradient = ctx.createLinearGradient(-el.w / 2, -el.h / 2, el.w / 2, el.h / 2);
  gradient.addColorStop(0, el.fill);
  gradient.addColorStop(1, el.fill2);
  return gradient;
}

/** Les ombres d'un canvas ignorent l'échelle : on la rajoute, l'export est identique à l'écran. */
function shadow(ctx: Ctx, color: string, blur: number, dx: number, dy: number): void {
  const m = ctx.getTransform();
  const k = Math.hypot(m.a, m.b);
  Object.assign(ctx, { shadowColor: color, shadowBlur: blur * k, shadowOffsetX: dx * k, shadowOffsetY: dy * k });
}

/** `part` : part du texte déjà écrite (animation « machine à écrire »). */
function drawText(ctx: Ctx, el: El, part = 1): void {
  const size = el.size!;
  const step = size * el.lineHeight!;
  const color = el.fxColor ?? "#131a33";
  const rows = wrap(ctx, el).map((line, i) => {
    const width = ctx.measureText(line).width;
    return { line, width, x: el.align === "left" ? -el.w / 2 : el.align === "right" ? el.w / 2 - width : -width / 2, y: -el.h / 2 + step * i + step / 2 + size * 0.34 };
  });
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.lineJoin = "round";
  let left = part < 1 ? Math.ceil(rows.reduce((sum, row) => sum + row.line.length, 0) * part) : Infinity;
  if (part < 1) for (const row of rows) { const keep = Math.max(0, left); left -= row.line.length; row.line = row.line.slice(0, keep); }
  const bend = el.curve ? arc(ctx, el) : null;
  const put = (mode: "fillText" | "strokeText", dx = 0, dy = 0) => {
    if (!bend) { for (const { line, x, y } of rows) ctx[mode](line, x + dx, y + dy); return; }
    const up = el.curve! > 0 ? 1 : -1;
    const middle = up * (bend.radius + step / 2 - el.h / 2);
    let angle = -bend.turn / 2;
    const chars = [...bend.text];
    chars.slice(0, Math.ceil(chars.length * part)).forEach((char) => {
      const width = ctx.measureText(char).width;
      const a = (angle + width / bend.radius / 2) * up;
      ctx.save();
      ctx.translate(Math.sin(a) * bend.radius * up + dx, middle - Math.cos(a) * bend.radius * up + dy);
      ctx.rotate(a);
      ctx[mode](char, -width / 2, size * 0.34);
      ctx.restore();
      angle += width / bend.radius;
    });
  };
  const write = (dx = 0, dy = 0) => put("fillText", dx, dy);
  if (el.fx === "box" && !bend) {
    ctx.fillStyle = color;
    for (const { width, x, y } of rows) if (width) { ctx.beginPath(); ctx.roundRect(x - size * 0.22, y - size * 0.34 - step / 2, width + size * 0.44, step + 1, size * 0.12); ctx.fill(); }
  }
  if (el.fx === "echo") { ctx.fillStyle = color; const alpha = ctx.globalAlpha; for (const i of [2, 1]) { ctx.globalAlpha = alpha * (i === 2 ? 0.3 : 0.6); write(size * 0.05 * i, size * 0.05 * i); } ctx.globalAlpha = alpha; }
  if (el.fx === "shadow") shadow(ctx, color, 0, size * 0.05, size * 0.05);
  if (el.fx === "lift") shadow(ctx, "rgba(0,0,0,.45)", size * 0.25, 0, size * 0.06);
  if (el.fx === "neon") { ctx.fillStyle = color; for (const blur of [0.6, 0.3, 0.15]) { shadow(ctx, color, size * blur, 0, 0); write(); } }
  ctx.fillStyle = ctx.strokeStyle = paint(ctx, el);
  if (el.fx === "hollow") { ctx.lineWidth = el.strokeW || size * 0.03; put("strokeText"); }
  else {
    // Contour derrière le texte : il épaissit la lettre sans la manger.
    if (el.strokeW) { ctx.strokeStyle = el.stroke; ctx.lineWidth = el.strokeW * 2; put("strokeText"); ctx.shadowColor = "transparent"; }
    write();
  }
  ctx.shadowColor = "transparent";
  if (!bend && part >= 1) for (const { width, x, y } of rows) {
    if (el.underline) ctx.fillRect(x, y + size * 0.1, width, size * 0.06);
    if (el.strike) ctx.fillRect(x, y - size * 0.28, width, size * 0.06);
  }
}

function drawStroke(ctx: Ctx, el: El): void {
  const at = (i: number): [number, number] => [(el.pts![i * 2] - 0.5) * el.w, (el.pts![i * 2 + 1] - 0.5) * el.h];
  const count = el.pts!.length / 2;
  ctx.beginPath();
  ctx.moveTo(...at(0));
  for (let i = 1; i < count - 1; i++) { const [a, b] = [at(i), at(i + 1)]; ctx.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); }
  ctx.lineTo(...at(count - 1));
  Object.assign(ctx, { lineCap: "round", lineJoin: "round", strokeStyle: el.fill, lineWidth: el.strokeW });
  ctx.stroke();
}

function drawTable(ctx: Ctx, el: El): void {
  const [cw, ch, pad] = [el.w / el.rows![0].length, el.h / el.rows!.length, el.size! * 0.5];
  el.rows!.forEach((row, r) => row.forEach((text, c) => {
    const [x, y] = [c * cw - el.w / 2, r * ch - el.h / 2];
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, cw, ch);
    ctx.fillStyle = r ? "#ffffff" : el.fill2!;
    ctx.fill();
    ctx.clip();
    ctx.translate(x + cw / 2, y + ch / 2);
    const cell = { ...el, text, w: cw - pad * 2, bold: !r, align: "left", fill: r ? el.fill : "#ffffff", fill2: "", strokeW: 0, lineHeight: 1.2, fx: undefined } as El;
    cell.h = wrap(ctx, cell).length * el.size! * 1.2;
    drawText(ctx, cell);
    ctx.restore();
  }));
  if (!el.strokeW) return;
  ctx.beginPath();
  for (let r = 0; r <= el.rows!.length; r++) { ctx.moveTo(-el.w / 2, r * ch - el.h / 2); ctx.lineTo(el.w / 2, r * ch - el.h / 2); }
  for (let c = 0; c <= el.rows![0].length; c++) { ctx.moveTo(c * cw - el.w / 2, -el.h / 2); ctx.lineTo(c * cw - el.w / 2, el.h / 2); }
  ctx.stroke();
}

const TINTS = ["#2546eb", "#ffb627", "#0b7a55", "#d7263d", "#7a22c9", "#1aa7c4", "#ff7a45"];
export const numberOf = (text = ""): number => Math.max(0, Number(text.replace(/[^\d,.-]/g, "").replace(",", ".")) || 0);
function drawChart(ctx: Ctx, el: El): void {
  const data = el.rows!.map(([label, value]) => ({ label, value: numberOf(value), text: value }));
  const max = Math.max(...data.map((x) => x.value)) || 1;
  const [size, w, left, top] = [el.size!, el.w / data.length, -el.w / 2, -el.h / 2];
  ctx.font = `400 ${size}px "Schibsted Grotesk", sans-serif`;
  Object.assign(ctx, { letterSpacing: "0px", textAlign: "center", textBaseline: "middle" });
  if (el.chart === "ring") {
    const total = data.reduce((sum, x) => sum + x.value, 0) || 1;
    const r = Math.min(el.w * 0.27, el.h / 2);
    let a = -Math.PI / 2;
    ctx.textAlign = "left";
    data.forEach((x, i) => {
      const b = a + (x.value / total) * 2 * Math.PI;
      ctx.fillStyle = i ? TINTS[i % TINTS.length] : el.fill;
      ctx.beginPath(); ctx.arc(left + r, 0, r, a, b); ctx.arc(left + r, 0, r * 0.58, b, a, true); ctx.fill();
      a = b;
      const y = (i - (data.length - 1) / 2) * size * 1.7;
      ctx.beginPath(); ctx.arc(left + r * 2 + size * 1.3, y, size * 0.4, 0, 7); ctx.fill();
      ctx.fillStyle = "#131a33";
      ctx.fillText(`${x.label}  ${Math.round((x.value / total) * 100)} %`, left + r * 2 + size * 2.1, y, el.w - r * 2 - size * 2.1);
    });
    return;
  }
  const room = el.h - size * 3.2;
  const point = (i: number): [number, number] => [left + w * (i + 0.5), top + size * 1.6 + room * (1 - data[i].value / max)];
  ctx.fillStyle = ctx.strokeStyle = el.fill;
  if (el.chart === "line") {
    ctx.beginPath(); data.forEach((_, i) => ctx.lineTo(...point(i)));
    Object.assign(ctx, { lineWidth: size * 0.25, lineJoin: "round" }); ctx.stroke();
    data.forEach((_, i) => { ctx.beginPath(); ctx.arc(...point(i), size * 0.35, 0, 7); ctx.fill(); });
  } else data.forEach((_, i) => { const [x, y] = point(i); ctx.beginPath(); ctx.roundRect(x - w * 0.36, y, w * 0.72, top + size * 1.6 + room - y, [size * 0.35, size * 0.35, 0, 0]); ctx.fill(); });
  ctx.fillStyle = "#131a33";
  data.forEach((x, i) => { const [px, py] = point(i); ctx.fillText(x.text, px, py - size * 0.9, w); ctx.fillText(x.label, px, top + el.h - size * 0.6, w * 0.96); });
}

const LENGTH = 0.65;
const GAP = 0.18;
const typing = (el: El) => Math.min(2.5, (el.text?.length ?? 0) * 0.045);
const animated = (page: Design) => page.els.filter((el) => el.anim);
/** Moment où toutes les entrées d'une page sont finies. */
export const settled = (page: Design): number => animated(page).reduce((end, el, i) => Math.max(end, i * GAP + (el.anim === "type" ? typing(el) : LENGTH)), 0);
export const secondsOf = (page: Design): number => page.seconds ?? Math.max(4, Math.ceil(settled(page) + 2));

/** `final` : à l'export, un cadre sans photo ne laisse aucune trace. `since` : temps depuis l'entrée de l'élément. */
export function drawElement(ctx: Ctx, el: El, images: Images, final = false, since = Infinity): void {
  const p = Math.max(0, Math.min(1, since / (el.anim === "type" ? typing(el) || 1 : LENGTH)));
  if (el.anim && p <= 0) return;
  const ease = 1 - (1 - p) ** 3;
  ctx.save();
  ctx.globalAlpha = el.opacity * (el.anim && p < 1 && el.anim !== "type" ? Math.min(1, ease * 1.2) : 1);
  ctx.translate(el.x, el.y);
  if (p < 1) {
    if (el.anim === "rise") ctx.translate(0, (1 - ease) * Math.max(el.h * 0.5, el.w * 0.08));
    if (el.anim === "slide") ctx.translate((ease - 1) * el.w * 0.35, 0);
    // Un léger dépassement à l'arrivée : l'élément rebondit.
    const k = el.anim === "pop" ? 0.4 + 0.6 * (1 + 2.7 * (p - 1) ** 3 + 1.7 * (p - 1) ** 2) : el.anim === "zoom" ? 1.3 - 0.3 * ease : 1;
    ctx.scale(k, k);
  }
  ctx.rotate((el.r * Math.PI) / 180);
  if (el.flipX || el.flipY) ctx.scale(el.flipX ? -1 : 1, el.flipY ? -1 : 1);
  ctx.lineWidth = el.strokeW;
  ctx.strokeStyle = el.stroke;
  ctx.fillStyle = paint(ctx, el);
  if (el.type === "text") drawText(ctx, el, el.anim === "type" ? p : 1);
  else if (el.type === "draw") drawStroke(ctx, el);
  else if (el.type === "table") drawTable(ctx, el);
  else if (el.type === "chart") drawChart(ctx, el);
  else {
    const path = outline(el);
    const source = el.src ? images.get(el.src) : undefined;
    const image = source && filtered(source, el.adjust, final ? 3000 : 1100);
    const side = Math.min(el.w, el.h);
    if (el.fx) shadow(ctx, el.fx === "shadow" ? (el.fxColor ?? "#131a33") : "rgba(19,26,51,.45)", el.fx === "shadow" ? 0 : side * 0.12, el.fx === "shadow" ? side * 0.04 : 0, side * 0.04);
    if (el.type !== "image") ctx.fill(path);
    else if (image) {
      // L'image remplit son cadre, sans déformation.
      const k = Math.max(el.w / image.width, el.h / image.height) * (el.zoom ?? 1);
      const [w, h] = [image.width * k, image.height * k];
      const place = () => ctx.drawImage(image, -w / 2 + ((w - el.w) / 2) * (el.px ?? 0), -h / 2 + ((h - el.h) / 2) * (el.py ?? 0), w, h);
      ctx.imageSmoothingQuality = "high";
      const whole = !el.d && !el.radius && Math.abs(w - el.w) < 1 && Math.abs(h - el.h) < 1;
      // Sans découpe, l'ombre suit la photo détourée ; avec, elle suit le cadre.
      if (whole) place();
      else {
        if (el.fx) ctx.fill(path);
        ctx.shadowColor = "transparent";
        ctx.save(); ctx.clip(path); place(); ctx.restore();
      }
    } else if (!final) {
      ctx.fillStyle = "#d9e2ff";
      ctx.fill(path);
      ctx.save(); ctx.clip(path); ctx.shadowColor = "transparent"; ctx.fillStyle = "#93a9f7";
      const u = side / 100;
      ctx.beginPath(); ctx.arc(-12 * u, -10 * u, 6 * u, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-26 * u, 18 * u); ctx.lineTo(-8 * u, 0); ctx.lineTo(2 * u, 9 * u); ctx.lineTo(12 * u, -6 * u); ctx.lineTo(28 * u, 18 * u); ctx.fill();
      ctx.restore();
    }
    ctx.shadowColor = "transparent";
    if (el.strokeW) ctx.stroke(path);
  }
  ctx.restore();
}

export interface DrawOptions { scale?: number; final?: boolean; clear?: boolean; skip?: string | null; /** Secondes depuis l'arrivée de la page : joue les animations. */ time?: number }
export function drawDesign(ctx: Ctx, design: Design, images: Images, { scale = 1, final = false, clear = false, skip, time = Infinity }: DrawOptions = {}): void {
  ctx.save();
  ctx.scale(scale, scale);
  if (clear) ctx.clearRect(0, 0, design.w, design.h);
  else {
    ctx.fillStyle = design.bg;
    if (design.bg2) {
      const gradient = ctx.createLinearGradient(0, 0, 0, design.h);
      gradient.addColorStop(0, design.bg);
      gradient.addColorStop(1, design.bg2);
      ctx.fillStyle = gradient;
    }
    ctx.fillRect(0, 0, design.w, design.h);
  }
  let turn = 0;
  for (const el of design.els) { const since = el.anim ? time - turn++ * GAP : Infinity; if (el.id !== skip) drawElement(ctx, el, images, final, since); }
  ctx.restore();
}

/** Rectangle droit qui contient des éléments, rotation comprise. */
export function bounds(els: El[]): { x: number; y: number; w: number; h: number } {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const el of els) {
    const a = (el.r * Math.PI) / 180;
    const w = (Math.abs(el.w * Math.cos(a)) + Math.abs(el.h * Math.sin(a))) / 2;
    const h = (Math.abs(el.w * Math.sin(a)) + Math.abs(el.h * Math.cos(a))) / 2;
    x0 = Math.min(x0, el.x - w); x1 = Math.max(x1, el.x + w); y0 = Math.min(y0, el.y - h); y1 = Math.max(y1, el.y + h);
  }
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 };
}

/** Un trait à la main devient un élément : cadre serré et points de 0 à 1. */
export function strokeBox(points: number[]): Pick<El, "x" | "y" | "w" | "h" | "pts"> {
  const xs = points.filter((_, i) => !(i % 2));
  const ys = points.filter((_, i) => i % 2);
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  const [w, h] = [Math.max(1, Math.max(...xs) - x), Math.max(1, Math.max(...ys) - y)];
  return { x: x + w / 2, y: y + h / 2, w, h, pts: points.map((v, i) => Math.round((i % 2 ? (v - y) / h : (v - x) / w) * 1e4) / 1e4) };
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
    // Un trait fin reste facile à toucher.
    const [w, h] = [Math.max(el.w, design.w * 0.015), Math.max(el.h, design.w * 0.015)];
    if (Math.abs(x) <= w / 2 && Math.abs(y) <= h / 2) return el;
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
export function snap(el: Pick<El, "x" | "y" | "w" | "h" | "r" | "id">, design: Design, distance: number, moving: string[] = [el.id]): { dx: number; dy: number; guides: { x?: number; y?: number }[] } {
  if (el.r % 90) return { dx: 0, dy: 0, guides: [] };
  const turned = el.r % 180 !== 0;
  const size = (e: Pick<El, "r" | "w" | "h">) => (e.r % 180 ? [e.h, e.w] : [e.w, e.h]);
  const [w, height] = turned ? [el.h, el.w] : [el.w, el.h];
  const others = design.els.filter((e) => !moving.includes(e.id) && e.r % 90 === 0);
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
