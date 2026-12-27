import { tr } from "../../../i18n/tr.ts";
import { h } from "../../dom.ts";
import { swatch, type Pop } from "../../editors/studio.ts";
import type { Design, Doc, El, Images } from "./scene.ts";
import type { Brand } from "./store.ts";

export { button, createPop, range, redraw, swatch, title, type Pop } from "../../editors/studio.ts";

/** Ce que les panneaux, la barre d'options et l'export voient de l'éditeur. */
export interface Ed {
  root: HTMLElement;
  doc: Doc;
  index: number;
  readonly page: Design;
  readonly sel: El[];
  images: Images;
  brand: Brand;
  uploads: string[];
  busy: boolean;
  /** Dessin à la main : l'outil en cours, ou null. */
  pen: { kind: "pen" | "marker" | "eraser"; color: string; width: number } | null;
  /** Éléments glissés depuis un panneau. */
  drag: (() => El[]) | null;
  select(ids: string[]): void;
  /** Ajoute au centre de la page, sauf si les éléments ont déjà une place. */
  add(...els: El[]): void;
  /** Change la sélection ; `live` = pendant un glissement, sans historique. */
  patch(change: Partial<El> | ((el: El) => Partial<El>), live?: boolean): void;
  commit(): void;
  draw(): void;
  refresh(): void;
  say(message: string): void;
  importFiles(files: Blob[], replace?: El): Promise<void>;
  /** Garde une image dans le projet sans la poser ; renvoie son adresse. */
  keepImage(source: Blob): Promise<string>;
  placeImage(src: string, replace?: El): void;
  forget(src: string): Promise<void>;
  cutOut(el: El): Promise<void>;
  remove(): void;
  duplicate(): void;
  copy(): void;
  paste(): void;
  order(to: "front" | "back" | "up" | "down"): void;
  align(to: Align2): void;
  group(): void;
  goto(index: number): void;
  addPage(page?: Design): void;
  dropPage(index: number): void;
  movePage(from: number, to: number): void;
  setPages(pages: Design[]): Promise<void>;
  resizeAll(format: string, w: number, h: number): void;
  open(doc: Doc): Promise<void>;
  saveBrand(): void;
  showTab(tab: string, query?: string): void;
  /** Joue les animations de la page. */
  play(): void;
  /** Range les éléments à intervalles égaux. */
  spread(way: "x" | "y"): void;
  /** Copie du projet dans un autre format ; l'original ne change pas. */
  copyAs(format: string): Promise<void>;
  /** Nouvelle page : le design en cours, posé dans une maquette. */
  mock(id: string): void;
  /** Un pas de l'aide est fait. */
  step(step: "text" | "look" | "save"): void;
  pop: Pop;
}
export type Align2 = "left" | "centerX" | "right" | "top" | "centerY" | "bottom";

const PALETTE = ["#131a33", "#535d78", "#ffffff", "#f4e9cd", "#2546eb", "#17255c", "#1aa7c4", "#0b7a55", "#ffd23f", "#ffb627", "#ff6a3d", "#d7263d", "#d1397c", "#ffe3ea", "#7a22c9", "#3a1a10"];
/** Couleurs vraiment utilisées dans le projet, de la plus fréquente à la moins fréquente. */
export function usedColors(doc: Doc): string[] {
  const count = new Map<string, number>();
  const see = (c?: string) => { if (c && /^#[0-9a-f]{6}$/i.test(c)) count.set(c.toLowerCase(), (count.get(c.toLowerCase()) ?? 0) + 1); };
  for (const p of doc.pages) { see(p.bg); see(p.bg2); for (const el of p.els) { if (el.type !== "image") { see(el.fill); see(el.fill2); } if (el.strokeW && el.type !== "draw") see(el.stroke); if (el.fx && el.fx !== "lift") see(el.fxColor); } }
  return [...count].sort((a, b) => b[1] - a[1]).map(([c]) => c);
}
export function colors(ed: Ed, label: string, value: string, set: (color: string) => void, done: () => void): HTMLElement {
  const input = h("input", { type: "color", value, oninput: () => set(input.value), onchange: done });
  input.dataset.k = label;
  const row = (name: string, list: string[]) => (list.length ? [h("p.st-small", {}, name), h("div.st-swatches", {}, ...list.map((c) => swatch(c, label, () => { set(c); done(); }, c === value.toLowerCase())))] : []);
  return h("div.st-colors", {}, h("label.st-field.st-pick", {}, label, input), ...row(tr("Dans ce projet", "In this project"), usedColors(ed.doc).slice(0, 12)), ...row(tr("Ma marque", "My brand"), ed.brand.colors), ...row(tr("Palette", "Palette"), PALETTE));
}
