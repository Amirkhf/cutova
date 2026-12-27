import { tr } from "../../../i18n/tr.ts";
import { drawElement, fitText, type El, type Images } from "../design-maker/scene.ts";
import { drawFrame } from "../../../core/export/video-frame.ts";
import { FILTERS, PASS, type Clip, type Cue, type Layer, type State } from "./model.ts";
import { clipAt, lengthOf } from "./timeline.ts";

type Ctx = CanvasRenderingContext2D;
/** Les textes et images sont réglés pour une page de 1080 de large. */
export const PAGE = 1080;

/** Un plan, seul : recadrage, rotation, zoom, retouche. `at` = temps depuis le début du plan. */
export function paintClip(c: Ctx, w: number, h: number, clip: Clip, picture: CanvasImageSource | null, at: number): void {
  c.save();
  c.fillStyle = "#000";
  c.fillRect(0, 0, w, h);
  if (picture) {
    if (clip.filter) c.filter = FILTERS[clip.filter]?.[1].replace(/blur\((\d+)px\)/, (_, n) => `blur(${(n * w) / PAGE}px)`) ?? "none";
    const side = clip.turn % 180 !== 0;
    c.translate(w / 2, h / 2);
    if (clip.flip) c.scale(-1, 1);
    c.rotate((clip.turn * Math.PI) / 180);
    const k = clip.zoom * (clip.drift ? 1 + 0.12 * Math.min(1, at / Math.max(0.1, lengthOf(clip))) : 1);
    const [fw, fh] = side ? [h, w] : [w, h];
    // Le zoom garde le point choisi à sa place.
    c.scale(k, k);
    c.translate(-fw * (0.5 + (clip.px - 0.5) * (1 - 1 / k)), -fh * (0.5 + (clip.py - 0.5) * (1 - 1 / k)));
    const [sw, sh] = [clip.w, clip.h];
    drawFrame(c as unknown as OffscreenCanvasRenderingContext2D, fw, fh, sw, sh, sw / sh > fw / fh ? clip.px : clip.py, clip.whole, (sx, sy, a, b, dx, dy, dw, dh, to) => to.drawImage(picture, sx, sy, a, b, dx, dy, dw, dh));
  }
  c.restore();
}

/** Passage d'un plan à l'autre ; `c` contient déjà le nouveau plan, `before` la dernière image de l'ancien. */
export function paintPass(c: Ctx, w: number, h: number, kind: Clip["enter"], p: number, before: CanvasImageSource, now: CanvasImageSource): void {
  const e = p < 0.5 ? 2 * p * p : 1 - (2 - 2 * p) ** 2 / 2;
  const old = (x = 0, y = 0) => c.drawImage(before, x, y, w, h);
  c.save();
  if (kind === "fade") { c.globalAlpha = 1 - e; old(); }
  else if (kind === "black" || kind === "flash") { if (p < 0.5) old(); c.globalAlpha = 1 - Math.abs(p - 0.5) * 2; c.fillStyle = kind === "black" ? "#000" : "#fff"; c.fillRect(0, 0, w, h); }
  else if (kind === "left" || kind === "up") { const [x, y] = kind === "left" ? [w, 0] : [0, h]; c.fillRect(0, 0, w, h); c.drawImage(now, x * (1 - e), y * (1 - e), w, h); old(-x * e, -y * e); }
  else if (kind === "zoom") { c.globalAlpha = 1 - e; const k = 1 + e * 0.7; c.translate(w / 2, h / 2); c.scale(k, k); c.translate(-w / 2, -h / 2); old(); }
  else if (kind === "wipe") { c.beginPath(); c.rect(w * e, 0, w, h); c.clip(); old(); }
  else if (kind === "circle") { c.beginPath(); c.rect(0, 0, w, h); c.arc(w / 2, h / 2, Math.hypot(w, h) * 0.5 * e, 0, 2 * Math.PI, true); c.clip("evenodd"); old(); }
  c.restore();
}

const measure = document.createElement("canvas").getContext("2d")!;
/** Élément à sa place, en pixels d'une page de 1080 de large et `tall` de haut. */
export function placed(el: El, tall: number): El {
  const out = { ...el, x: el.x * PAGE, y: el.y * tall };
  if (el.type === "text") fitText(measure, out);
  return out;
}

export interface CueLook { name: string; font: string; caps?: boolean; size: number; color: string; back?: string; line?: string; word?: string; wordBack?: string }
export const CUE_LOOKS: Record<string, CueLook> = {
  band: { name: tr("Bandeau noir", "Black band"), font: '700 $ "Schibsted Grotesk"', size: 0.05, color: "#fff", back: "rgba(0,0,0,.74)" },
  outline: { name: tr("Contour", "Outline"), font: '700 $ "Poppins"', size: 0.056, color: "#fff", line: "#000" },
  words: { name: tr("Mot à mot, jaune", "Word by word, yellow"), font: '700 $ "Poppins"', caps: true, size: 0.066, color: "#fff", line: "#000", word: "#ffd23f" },
  marker: { name: tr("Mot à mot, surligné", "Word by word, marker"), font: '700 $ "Poppins"', size: 0.06, color: "#fff", line: "#131a33", word: "#fff", wordBack: "#2546eb" },
  punch: { name: tr("Gros titre", "Big caption"), font: '400 $ "Anton"', caps: true, size: 0.095, color: "#fff", line: "#000", word: "#7dffb0" },
  yellow: { name: tr("Carte jaune", "Yellow card"), font: '700 $ "Schibsted Grotesk"', size: 0.05, color: "#131a33", back: "#ffd23f" },
  white: { name: tr("Carte blanche", "White card"), font: '700 $ "Poppins"', size: 0.046, color: "#131a33", back: "#fff" },
  quiet: { name: tr("Discret", "Quiet"), font: '400 $ "Lora"', size: 0.048, color: "#fff", line: "rgba(0,0,0,.55)" },
};

export function paintCue(c: Ctx, w: number, h: number, cue: Cue, look: CueLook, y: number, scale: number, t: number): void {
  const size = Math.min(w, h * 0.8) * look.size * scale;
  c.save();
  c.font = `${look.font.replace("$", `${size}px`)}, sans-serif`;
  c.textAlign = "left";
  c.textBaseline = "middle";
  c.lineJoin = "round";
  const words = (look.caps ? cue.text.toUpperCase() : cue.text).split(/(\s+)/).filter((x) => x.trim() || x.includes("\n"));
  const space = c.measureText(" ").width;
  const lines: { word: string; w: number; i: number }[][] = [[]];
  const widthOf = (l: { w: number }[]) => l.reduce((n, x) => n + x.w, 0) + Math.max(0, l.length - 1) * space;
  let i = 0;
  for (const word of words) {
    if (!word.trim()) { lines.push([]); continue; }
    const item = { word, w: c.measureText(word).width, i: i++ };
    if (lines.at(-1)!.length && widthOf([...lines.at(-1)!, item]) > w * 0.86) lines.push([]);
    lines.at(-1)!.push(item);
  }
  const step = size * 1.32;
  // Le mot en cours avance avec la longueur des mots, ce qui suit à peu près la voix.
  const weights = lines.flat().map((x) => x.word.length + 2);
  let left = ((t - cue.start) / (cue.end - cue.start)) * weights.reduce((a, b) => a + b, 0);
  const current = weights.findIndex((n) => (left -= n) < 0);
  const shown = lines.filter((l) => l.length);
  const top = Math.min(h - (shown.length * step) / 2 - size * 0.4, Math.max((shown.length * step) / 2 + size * 0.4, h * y)) - ((shown.length - 1) * step) / 2;
  shown.forEach((line, n) => {
    const full = widthOf(line);
    let x = (w - full) / 2;
    const cy = top + n * step;
    if (look.back) { c.fillStyle = look.back; c.beginPath(); c.roundRect(x - size * 0.42, cy - step / 2 - 0.5, full + size * 0.84, step + 1, size * 0.22); c.fill(); }
    for (const item of line) {
      const on = !!look.word && item.i === current;
      if (on && look.wordBack) { c.fillStyle = look.wordBack; c.beginPath(); c.roundRect(x - size * 0.16, cy - size * 0.62, item.w + size * 0.32, size * 1.24, size * 0.2); c.fill(); }
      if (look.line && !(on && look.wordBack)) { c.strokeStyle = look.line; c.lineWidth = size * 0.2; c.strokeText(item.word, x, cy + size * 0.04); }
      c.fillStyle = on ? look.word! : look.color;
      c.fillText(item.word, x, cy + size * 0.04);
      x += item.w + space;
    }
  });
  c.restore();
}

export const layersAt = (state: State, t: number): Layer[] => state.layers.filter((l) => t >= l.start && t < l.end);

/**
 * Une image complète. `base` reçoit la vidéo seule (gardée pour le passage suivant) ; `c` reçoit le résultat.
 */
export function paintAll(c: Ctx, base: Ctx, w: number, h: number, state: State, picture: CanvasImageSource | null, t: number, before: CanvasImageSource | null, images: Images): void {
  const hit = clipAt(state.clips, t);
  if (!hit) return;
  const at = t - hit.start;
  paintClip(base, w, h, hit.clip, picture, at);
  c.drawImage(base.canvas, 0, 0);
  if (before && hit.index && hit.clip.enter && at < PASS) paintPass(c, w, h, hit.clip.enter, at / PASS, before, base.canvas);
  c.save();
  c.scale(w / PAGE, w / PAGE);
  for (const l of layersAt(state, t)) drawElement(c, placed(l.el, (PAGE * h) / w), images, true, t - l.start);
  c.restore();
  const cue = state.cues.find((x) => t >= x.start && t < x.end);
  if (cue?.text.trim()) paintCue(c, w, h, cue, CUE_LOOKS[state.cueLook] ?? CUE_LOOKS.band, state.cueY, state.cueSize, t);
}
