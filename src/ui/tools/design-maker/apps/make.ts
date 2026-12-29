/** Applis qui dessinent : chacune renvoie des éléments normaux, donc modifiables ensuite. Aucun accès à la page web ici. */
import { element, newId } from "../element.ts";
import type { El } from "../scene.ts";

export interface Page { w: number; h: number }
type Tint = string[];
export const TINTS: Tint[] = [["#2546eb", "#ffb627", "#d1397c", "#0b7a55"], ["#ff5a45", "#ffd23f", "#3b1d8f", "#1aa7c4"], ["#12402f", "#f2a65a", "#a4512f", "#6b8f71"], ["#131a33", "#535d78", "#2546eb", "#9aa4bf"]];
const FONT = "Poppins";
/** Tirage régulier : la même graine redonne le même dessin. */
export const random = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
/** Encre lisible sur une couleur. */
export const inkOn = (hex: string): string => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 150 ? "#131a33" : "#ffffff"; };
const text = (value: string, x: number, y: number, w: number, size: number, fill: string, p: Partial<El> = {}) => element("text", { text: value, x, y, w, size, h: size * 1.2, fill, font: FONT, lineHeight: 1.2, align: "center", ...p });

/* ── Calendrier ───────────────────────────────────────────────────────────── */
export function calendar({ w, h }: Page, year: number, month: number, lang: string, monday: boolean, color: string): El[] {
  const group = newId();
  const width = Math.min(w * 0.8, h * 0.8);
  const cell = width / 7;
  const left = (w - width) / 2 + cell / 2;
  const first = new Date(year, month, 1);
  const start = (first.getDay() - (monday ? 1 : 0) + 7) % 7;
  const days = new Date(year, month + 1, 0).getDate();
  const weeks = Math.ceil((start + days) / 7);
  const top = h / 2 - ((weeks + 2) * cell * 0.82) / 2 + cell * 0.4;
  const name = new Intl.DateTimeFormat(lang, { month: "long", year: "numeric" }).format(first);
  const out = [text(name[0].toUpperCase() + name.slice(1), w / 2, top, width, cell * 0.62, color, { group })];
  for (let i = 0; i < 7; i++) out.push(text(new Intl.DateTimeFormat(lang, { weekday: "short" }).format(new Date(2024, 0, (monday ? 1 : 7) + i)).replace(".", ""), left + i * cell, top + cell * 0.82, cell, cell * 0.24, "#535d78", { group }));
  for (let d = 1; d <= days; d++) {
    const at = start + d - 1;
    out.push(text(String(d), left + (at % 7) * cell, top + (Math.floor(at / 7) + 1.6) * cell * 0.82, cell, cell * 0.36, (at % 7) >= (monday ? 5 : 6) || (!monday && at % 7 === 0) ? color : "#131a33", { group, bold: false }));
  }
  return out;
}

/* ── Nuage de mots ────────────────────────────────────────────────────────── */
const EMPTY = new Set("le la les un une des de du et ou en dans sur pour par avec sans est sont que qui quoi ce cet cette ces se sa son ses au aux il elle nous vous ils elles je tu on ne pas plus the a an of to in on for with and or is are was were be it this that these those i you he she we they not as at by from".split(" "));
export function wordCounts(value: string): [string, number][] {
  const count = new Map<string, { n: number; word: string }>();
  for (const word of value.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) ?? []) {
    const key = word.toLowerCase();
    if (key.length < 2 || EMPTY.has(key)) continue;
    const old = count.get(key);
    if (old) old.n++; else count.set(key, { n: 1, word });
  }
  return [...count.values()].sort((a, b) => b.n - a.n).slice(0, 60).map(({ word, n }) => [word, n]);
}
interface Spot { x: number; y: number; w: number; h: number }
function spiral(turn: number, area: { w: number; h: number }, box: { w: number; h: number }, placed: Spot[]): { x: number; y: number } | null {
  for (let t = 0; t < 900; t++) {
    const x = Math.cos(turn + t * 0.24) * t * 0.0006 * area.w;
    const y = Math.sin(turn + t * 0.24) * t * 0.0006 * area.h;
    if (Math.abs(x) + box.w / 2 > area.w / 2 || Math.abs(y) + box.h / 2 > area.h / 2) continue;
    if (!placed.some((p) => Math.abs(p.x - x) < (p.w + box.w) / 2 && Math.abs(p.y - y) < (p.h + box.h) / 2)) return { x, y };
  }
  return null;
}
/** Place chaque mot en spirale depuis le centre, du plus gros au plus petit, sans qu'ils se touchent. `measure` donne la largeur d'un mot pour une taille de 1. */
export function wordCloud({ w, h }: Page, words: [string, number][], tint: Tint, font: string, measure: (word: string) => number, seed = 1): El[] {
  const next = random(seed);
  const group = newId();
  const max = words[0]?.[1] ?? 1;
  const area = { w: w * 0.88, h: h * 0.8 };
  const base = Math.sqrt((area.w * area.h) / Math.max(6, words.length)) * 0.42;
  const placed: Spot[] = [];
  const out: El[] = [];
  words.forEach(([word, n], i) => {
    let size = base * (0.45 + 1.35 * Math.sqrt(n / max)) * (max === 1 ? 1.15 - (i / words.length) * 0.7 : 1);
    size = Math.min(size, (area.w * 0.92) / Math.max(0.1, measure(word)));
    const upright = words.length > 8 && i % 5 === 3 && word.length < 9;
    const turn = next() * 6.28;
    // Pas de place à cette taille : on réessaie un peu plus petit.
    for (let tries = 0; tries < 12; tries++, size *= 0.84) {
      const [bw, bh] = [measure(word) * size * 1.06, size * 1.02];
      const box = upright ? { w: bh, h: bw } : { w: bw, h: bh };
      const at = spiral(turn, area, box, placed);
      if (!at) continue;
      const [x, y] = [w / 2 + at.x, h / 2 + at.y];
      placed.push({ ...at, ...box });
      out.push(text(word, x, y, bw * 1.04, size, tint[i % tint.length], { group, font, r: upright ? -90 : 0, lineHeight: 1.1, h: size * 1.1 }));
      break;
    }
  });
  return out;
}

/* ── Frise, organigramme, étapes ──────────────────────────────────────────── */
/** « 2024 : on ouvre » donne une date et un texte. */
export const readSteps = (value: string): [string, string][] => value.split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 12).map((l) => { const m = /^(.{1,24}?)\s*[:|\t]\s+(.+)$/.exec(l); return m ? [m[1], m[2]] : ["", l]; });
export function timeline({ w, h }: Page, steps: [string, string][], tint: Tint): El[] {
  const group = newId();
  const n = steps.length;
  const out: El[] = [];
  if (h > w * 1.1) {
    const top = h * 0.12;
    const gap = (h * 0.76) / Math.max(1, n - 1);
    const size = Math.min(w * 0.042, gap * 0.26);
    out.push(element("rect", { x: w * 0.16, y: top + (gap * (n - 1)) / 2, w: w * 0.008, h: gap * (n - 1), fill: "#cdd5e6", group }));
    steps.forEach(([date, line], i) => { const y = top + i * gap; const color = tint[i % tint.length]; out.push(element("ellipse", { x: w * 0.16, y, w: w * 0.05, h: w * 0.05, fill: color, group })); if (date) out.push(text(date, w * 0.56, y - size * 0.62, w * 0.64, size, color, { group, align: "left" })); out.push(text(line, w * 0.56, y + (date ? size * 0.62 : 0), w * 0.64, size * 0.86, "#131a33", { group, bold: false, align: "left" })); });
    return out;
  }
  const gap = (w * 0.88) / n;
  const y = h / 2;
  const size = Math.min(h * 0.05, gap * 0.13);
  out.push(element("rect", { x: w / 2, y, w: w * 0.88, h: h * 0.008, fill: "#cdd5e6", group }));
  steps.forEach(([date, line], i) => { const x = w * 0.06 + gap * (i + 0.5); const color = tint[i % tint.length]; out.push(element("ellipse", { x, y, w: h * 0.05, h: h * 0.05, fill: color, group })); if (date) out.push(text(date, x, y - h * 0.08, gap * 0.94, size * 1.15, color, { group })); out.push(text(line, x, y + h * 0.13, gap * 0.9, size * 0.88, "#131a33", { group, bold: false })); });
  return out;
}

interface Node { name: string; kids: Node[]; x: number; deep: number }
/** Une ligne par case ; un retrait (espaces ou tirets) place la case sous la précédente. */
export function readTree(value: string): Node[] {
  const roots: Node[] = [];
  const stack: { level: number; node: Node }[] = [];
  for (const raw of value.split("\n").slice(0, 40)) {
    const m = /^([\s\-•>]*)(.*)$/.exec(raw)!;
    if (!m[2].trim()) continue;
    const level = m[1].replace(/\t/g, "  ").length;
    while (stack.length && stack.at(-1)!.level >= level) stack.pop();
    const node: Node = { name: m[2].trim(), kids: [], x: 0, deep: stack.length };
    (stack.at(-1)?.node.kids ?? roots).push(node);
    stack.push({ level, node });
  }
  return roots;
}
export function orgChart({ w, h }: Page, roots: Node[], tint: Tint): El[] {
  const group = newId();
  let leaf = 0;
  let deepest = 0;
  const place = (n: Node): number => { deepest = Math.max(deepest, n.deep); n.x = n.kids.length ? n.kids.map(place).reduce((a, b) => a + b, 0) / n.kids.length : leaf++; return n.x; };
  roots.forEach(place);
  const col = (w * 0.92) / Math.max(1, leaf);
  const row = Math.min((h * 0.8) / (deepest + 1), w * 0.2);
  const bw = Math.min(col * 0.9, w * 0.3);
  const bh = row * 0.52;
  const top = h / 2 - (row * deepest) / 2;
  const lines: El[] = [];
  const boxes: El[] = [];
  const line = (x: number, y: number, lw: number, lh: number) => lines.push(element("rect", { x, y, w: Math.max(lw, w * 0.003), h: Math.max(lh, w * 0.003), fill: "#9aa4bf", group }));
  const draw = (n: Node): void => {
    const x = w * 0.04 + col * (n.x + 0.5);
    const y = top + n.deep * row;
    const fill = tint[n.deep % tint.length];
    const size = Math.min(bh * 0.34, (bw * 0.9) / (Math.max(...n.name.split(" ").map((x) => x.length)) * 0.68), (bw * 2.6) / n.name.length);
    boxes.push(element("rect", { x, y, w: bw, h: bh, fill, radius: bh * 0.18, group }), text(n.name, x, y, bw * 0.92, size, inkOn(fill), { group }));
    if (!n.kids.length) return;
    const mid = y + row / 2;
    line(x, (y + bh / 2 + mid) / 2, 0, mid - y - bh / 2);
    const xs = n.kids.map((k) => w * 0.04 + col * (k.x + 0.5));
    line((Math.min(...xs) + Math.max(...xs)) / 2, mid, Math.max(...xs) - Math.min(...xs), 0);
    for (const [i, kid] of n.kids.entries()) { line(xs[i], (mid + top + kid.deep * row - bh / 2) / 2, 0, row / 2 - bh / 2); draw(kid); }
  };
  roots.forEach(draw);
  return [...lines, ...boxes];
}

export function checklist({ w, h }: Page, items: string[], color: string): El[] {
  const group = newId();
  const width = w * 0.76;
  const gap = Math.min(h * 0.09, w * 0.1, (h * 0.86) / Math.max(1, items.length));
  const top = h / 2 - (gap * (items.length - 1)) / 2;
  const s = gap * 0.46;
  return items.flatMap((item, i) => { const y = top + i * gap; return [element("rect", { x: (w - width) / 2 + s / 2, y, w: s, h: s, fill: "#ffffff", stroke: color, strokeW: s * 0.1, radius: s * 0.2, group }), text(item, (w + s * 1.6) / 2, y, width - s * 1.6, gap * 0.36, "#131a33", { group, bold: false, align: "left" })]; });
}

/* ── Jauges ───────────────────────────────────────────────────────────────── */
export function gauge({ w, h }: Page, value: number, kind: "ring" | "bar" | "dots", color: string): El[] {
  const group = newId();
  const v = Math.max(0, Math.min(100, value)) / 100;
  const s = Math.min(w, h) * 0.36;
  const label = (y: number, size: number) => text(`${Math.round(v * 100)} %`, w / 2, y, s * 1.4, size, "#131a33", { group });
  if (kind === "bar") { const bw = w * 0.6; const bh = Math.min(w, h) * 0.05; return [element("rect", { x: w / 2, y: h / 2, w: bw, h: bh, radius: bh / 2, fill: "#dfe4f2", group }), element("rect", { x: w / 2 - (bw * (1 - v)) / 2, y: h / 2, w: Math.max(bh, bw * v), h: bh, radius: bh / 2, fill: color, group }), label(h / 2 - bh * 1.7, bh * 1.3)]; }
  if (kind === "dots") { const step = s / 10; return Array.from({ length: 100 }, (_, i) => element("ellipse", { x: w / 2 - s / 2 + step * ((i % 10) + 0.5), y: h / 2 - s / 2 + step * (Math.floor(i / 10) + 0.5), w: step * 0.74, h: step * 0.74, fill: i < Math.round(v * 100) ? color : "#dfe4f2", group })); }
  const arc = (part: number) => { const p = Math.min(part, 0.9999); const a = p * 2 * Math.PI; const big = p > 0.5 ? 1 : 0; const at = (r: number) => `${50 + r * Math.sin(a)} ${50 - r * Math.cos(a)}`; return `M50 0A50 50 0 ${big} 1 ${at(50)}L${at(38)}A38 38 0 ${big} 0 50 12Z`; };
  return [element("shape", { x: w / 2, y: h / 2, w: s, h: s, d: arc(1), fill: "#dfe4f2", group }), ...(v ? [element("shape", { x: w / 2, y: h / 2, w: s, h: s, d: arc(v), fill: color, group })] : []), label(h / 2, s * 0.22)];
}

/* ── Motifs, vagues, confettis ────────────────────────────────────────────── */
export const PATTERNS = ["dots", "lines", "grid", "check", "waves", "triangles", "crosses", "stars", "tiles", "rays"] as const;
export type Pattern = (typeof PATTERNS)[number];
/** Motif en un seul tracé, dans un carré de 100 ; `n` = nombre de répétitions. */
export function pattern(kind: Pattern, n: number): string {
  const s = 100 / n;
  const f = (v: number) => Math.round(v * 100) / 100;
  const cells = (make: (x: number, y: number, i: number, j: number) => string) => Array.from({ length: n * n }, (_, k) => make((k % n) * s, Math.floor(k / n) * s, k % n, Math.floor(k / n))).join("");
  switch (kind) {
    case "dots": return cells((x, y, _, j) => { const r = s * 0.2; return `M${f(x + s / 2 + (j % 2 ? s / 4 : -s / 4) - r)} ${f(y + s / 2)}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0Z`; });
    case "lines": return Array.from({ length: n * 2 }, (_, i) => { const x = i * s - 100; const p = (px: number, py: number) => `${f(px)} ${f(py)}`; const [a, b] = [x, x + s / 2]; const top = (v: number) => (v < 0 ? p(0, -v) : p(v, 0)); const low = (v: number) => (v + 100 > 100 ? p(100, 100 - v) : p(v + 100, 100)); return b <= 0 && a < 0 ? `M${p(0, -a)}L${p(0, -b)}L${low(b)}L${low(a)}Z` : a >= 0 ? `M${top(a)}L${p(Math.min(100, b), 0)}L${low(b)}L${low(a)}Z` : ""; }).join("");
    case "grid": return Array.from({ length: n + 1 }, (_, i) => { const t = s * 0.05; const at = f(Math.min(100 - t, Math.max(0, i * s - t / 2))); return `M${at} 0h${f(t)}v100h${f(-t)}zM0 ${at}h100v${f(t)}h-100z`; }).join("");
    case "check": return cells((x, y, i, j) => ((i + j) % 2 ? "" : `M${f(x)} ${f(y)}h${f(s)}v${f(s)}h${f(-s)}z`));
    case "waves": return Array.from({ length: n }, (_, j) => { const y = j * s + s * 0.3; const t = s * 0.28; const m = s / 2; const q = Array.from({ length: n * 2 }, (_, i) => `q${f(m / 2)} ${f(i % 2 ? s * 0.4 : -s * 0.4)} ${f(m)} 0`).join(""); const back = Array.from({ length: n * 2 }, (_, i) => `q${f(-m / 2)} ${f(i % 2 ? -s * 0.4 : s * 0.4)} ${f(-m)} 0`).join(""); return `M0 ${f(y)}${q}v${f(t)}${back}Z`; }).join("");
    case "triangles": return cells((x, y) => `M${f(x + s / 2)} ${f(y + s * 0.18)}L${f(x + s * 0.84)} ${f(y + s * 0.8)}H${f(x + s * 0.16)}Z`);
    case "crosses": return cells((x, y) => { const a = s * 0.12; const c = [x + s / 2, y + s / 2]; return `M${f(c[0] - a / 2)} ${f(c[1] - s * 0.25)}h${f(a)}v${f(s * 0.25 - a / 2)}h${f(s * 0.25 - a / 2)}v${f(a)}h${f(-(s * 0.25 - a / 2))}v${f(s * 0.25 - a / 2)}h${f(-a)}v${f(-(s * 0.25 - a / 2))}h${f(-(s * 0.25 - a / 2))}v${f(-a)}h${f(s * 0.25 - a / 2)}Z`; });
    case "stars": return cells((x, y) => `M${Array.from({ length: 10 }, (_, k) => { const r = s * (k % 2 ? 0.13 : 0.32); const a = (k * Math.PI) / 5; return `${f(x + s / 2 + r * Math.sin(a))} ${f(y + s / 2 - r * Math.cos(a))}`; }).join("L")}Z`);
    case "tiles": return cells((x, y, i, j) => ((i + j) % 2 ? `M${f(x)} ${f(y)}h${f(s)}a${f(s)} ${f(s)} 0 0 1 ${f(-s)} ${f(s)}Z` : `M${f(x + s)} ${f(y + s)}h${f(-s)}a${f(s)} ${f(s)} 0 0 1 ${f(s)} ${f(-s)}Z`));
    case "rays": return Array.from({ length: n * 2 }, (_, i) => { const a = (i * Math.PI) / n; const b = a + Math.PI / n / 2; const edge = (t: number) => { const [dx, dy] = [Math.sin(t), -Math.cos(t)]; const k = 50 / Math.max(Math.abs(dx), Math.abs(dy)); return `${f(50 + dx * k)} ${f(50 + dy * k)}`; }; return `M50 50L${edge(a)}L${edge(b)}Z`; }).join("");
  }
}
/** Trois vagues superposées, en haut ou en bas de la page. */
export function waves({ w, h }: Page, tint: Tint, seed: number, place: "top" | "bottom"): El[] {
  const next = random(seed);
  const group = newId();
  return [0.3, 0.23, 0.16].map((part, i) => {
    const p = [0, 1, 2, 3, 4].map(() => Math.round(5 + next() * 45));
    const d = `M0 100V${p[0]}C15 ${p[0] - 5} 20 ${p[1]} 33 ${p[1]}S55 ${p[2]} 66 ${p[2]} 88 ${p[3]} 100 ${p[3]}V100Z`;
    return element("shape", { d, w, h: h * part, x: w / 2, y: place === "bottom" ? h - (h * part) / 2 : (h * part) / 2, flipY: place === "top", fill: tint[i % tint.length], opacity: 0.55 + i * 0.22, group });
  });
}
export function confetti({ w, h }: Page, tint: Tint, seed: number, count: number, shapes: string[]): El[] {
  const next = random(seed);
  const group = newId();
  const s = Math.min(w, h) * 0.026;
  return Array.from({ length: count }, (_, i) => { const k = 0.6 + next() * 0.9; return element("shape", { d: shapes[i % shapes.length], w: s * k, h: s * k * (i % 3 ? 1 : 0.5), x: next() * w, y: next() ** 1.4 * h, r: Math.round(next() * 360), fill: tint[i % tint.length], group }); });
}

/* ── Tampon, étiquette de prix ────────────────────────────────────────────── */
export function stamp({ w, h }: Page, around: string, middle: string, color: string): El[] {
  const group = newId();
  const s = Math.min(w, h) * 0.4;
  const at = { x: w / 2, y: h / 2, group };
  // Le texte suit un cercle au milieu de la couronne : on estime sa longueur, puis on en déduit l'arc.
  const R = s * 0.413;
  const units = [...around].reduce((sum, c) => sum + (/\s/.test(c) ? 0.29 : 0.745), 0);
  const size = Math.min(s * 0.085, (0.9 * 2 * Math.PI * R) / units);
  return [element("ellipse", { ...at, w: s, h: s, fill: "#ffffff", opacity: 1, stroke: color, strokeW: s * 0.025 }), element("ellipse", { ...at, w: s * 0.66, h: s * 0.66, fill: "#ffffff", stroke: color, strokeW: s * 0.012 }),
    text(around.toUpperCase(), w / 2, h / 2 - R, s * 0.8, size, color, { group, curve: (units * size) / (2 * Math.PI * R), spacing: 0.08 }), text(middle, w / 2, h / 2, s * 0.56, Math.min(s * 0.17, (s * 0.85) / Math.max(4, middle.length)), color, { group })];
}
export function price({ w, h }: Page, value: string, before: string, note: string, color: string): El[] {
  const group = newId();
  const s = Math.min(w, h) * 0.34;
  const ink = inkOn(color);
  const [x, y] = [w / 2, h / 2];
  return [element("shape", { d: "M12 0H88A12 12 0 0 1 100 12V62L62 100H12A12 12 0 0 1 0 88V12A12 12 0 0 1 12 0Z", x, y, w: s, h: s, fill: color, group }), ...(note ? [text(note, x, y - s * 0.3, s * 0.9, Math.min(s * 0.1, (s * 1.35) / note.length), ink, { group })] : []), text(value, x, y, s * 0.9, Math.min(s * 0.3, (s * 1.45) / Math.max(3, value.length)), ink, { group }), ...(before ? [text(before, x - s * 0.12, y + s * 0.27, s * 0.5, s * 0.12, ink, { group, strike: true, bold: false })] : [])];
}

/* ── Collage ──────────────────────────────────────────────────────────────── */
/** Range `count` cadres sur toute la page : lignes équilibrées, la première plus haute si le compte est impair. */
export function collage({ w, h }: Page, count: number, gap: number, seed: number): { x: number; y: number; w: number; h: number }[] {
  const next = random(seed + 7);
  const rows = Math.max(1, Math.round(Math.sqrt(count * (h / w))));
  const per = Array.from({ length: rows }, (_, i) => Math.floor(count / rows) + (i < count % rows ? 1 : 0)).filter(Boolean);
  if (seed % 2) per.reverse();
  const tall = per.map((n) => 1 / n + 0.35 + next() * 0.3);
  const sum = tall.reduce((a, b) => a + b, 0);
  let top = gap;
  return per.flatMap((n, r) => {
    const rh = ((h - gap * (per.length + 1)) * tall[r]) / sum;
    const wide = Array.from({ length: n }, () => 1 + next() * 0.6);
    const all = wide.reduce((a, b) => a + b, 0);
    let left = gap;
    const cells = wide.map((k) => { const cw = ((w - gap * (n + 1)) * k) / all; const c = { x: left + cw / 2, y: top + rh / 2, w: cw, h: rh }; left += cw + gap; return c; });
    top += rh + gap;
    return cells;
  });
}
