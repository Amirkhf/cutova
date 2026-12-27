import { tr } from "../../../i18n/tr.ts";
import { h } from "../../dom.ts";
import { icon, type IconName } from "./icons.ts";
import type { Design, Doc, El, Images } from "./scene.ts";
import type { Brand } from "./store.ts";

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

type ButtonProps = { onclick?: (e: MouseEvent) => void; pressed?: boolean; disabled?: boolean; text?: boolean; cls?: string; k?: string };
/** Bouton à icône ; `text: true` affiche aussi son nom. */
export function button(label: string, name: IconName | null, { onclick, pressed, disabled = false, text = !name, cls = "", k }: ButtonProps = {}): HTMLButtonElement {
  const b = h("button", { type: "button", onclick: onclick ?? null, disabled, className: `st-btn ${cls}`, title: text ? "" : label, aria: { ...(label && (name || !text) ? { label } : {}), ...(pressed === undefined ? {} : { pressed: String(pressed) }) } }, name ? (icon(name) as unknown as Node) : null, text ? h("span", {}, label) : null);
  b.dataset.k = k ?? label;
  return b;
}

/** Bouton sous le doigt : quitter un champ redessine sa zone, il ne faut pas retirer le bouton avant son clic. */
let pressed: Node | null = null;
const waiting = new Map<HTMLElement, () => void>();
addEventListener("pointerdown", (e) => { pressed = e.target as Node; }, true);
for (const type of ["pointerup", "pointercancel"]) addEventListener(type, () => setTimeout(() => { pressed = null; const jobs = [...waiting.values()]; waiting.clear(); for (const job of jobs) job(); }), true);

/** Reconstruit une zone sans perdre le champ actif ni le défilement. */
export function redraw(zone: HTMLElement, ...nodes: (Node | null | false)[]): void {
  if (pressed && zone.contains(pressed)) { waiting.set(zone, () => redraw(zone, ...nodes)); return; }
  const key = zone.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.k : undefined;
  const top = zone.scrollTop;
  zone.replaceChildren(...nodes.filter((n): n is Node => !!n));
  zone.scrollTop = top;
  if (key) [...zone.querySelectorAll<HTMLElement>("[data-k]")].find((n) => n.dataset.k === key)?.focus({ preventScroll: true });
}

/** Petite fenêtre accrochée à un bouton. Une seule ouverte à la fois. */
export interface Pop { button(label: string, name: IconName | null, build: () => (Node | null | false)[], props?: ButtonProps): HTMLButtonElement; open(key: string): void; update(): void; close(): void; el: HTMLElement }
export function createPop(root: HTMLElement): Pop {
  const el = h("div.st-pop", { hidden: true, role: "dialog" });
  const builds = new Map<string, () => (Node | null | false)[]>();
  let current: string | null = null;
  const anchor = () => [...root.querySelectorAll<HTMLElement>("[data-pop]")].find((n) => n.dataset.pop === current && n.offsetParent);
  const close = () => { anchor()?.setAttribute("aria-expanded", "false"); current = null; el.hidden = true; };
  function update(): void {
    if (!current) return;
    const a = anchor();
    if (!a) { close(); return; }
    a.setAttribute("aria-expanded", "true");
    el.setAttribute("aria-label", current);
    // Contenu calculé avant l'affichage : une fenêtre rouverte repart de zéro.
    const nodes = builds.get(current)!();
    el.hidden = false;
    redraw(el, ...nodes);
    const r = a.getBoundingClientRect();
    // Sous le bouton ; au-dessus s'il est dans la moitié basse de l'écran.
    const up = r.top > innerHeight / 2;
    el.style.maxHeight = `${Math.max(180, up ? r.top - 20 : innerHeight - r.bottom - 20)}px`;
    el.style.left = `${Math.max(8, Math.min(r.left, innerWidth - el.offsetWidth - 8))}px`;
    el.style.top = `${up ? r.top - el.offsetHeight - 8 : r.bottom + 8}px`;
  }
  const open = (key: string) => { current = key; update(); };
  root.addEventListener("pointerdown", (e) => { const t = e.target as HTMLElement; if (current && !el.contains(t) && !t.closest("[data-pop]")) close(); });
  root.addEventListener("keydown", (e) => { if (e.key === "Escape" && current) { const a = anchor(); close(); a?.focus(); e.stopPropagation(); } }, true);
  return {
    el, open, update, close,
    button(label, name, build, props = {}) {
      builds.set(label, build);
      const b = button(label, name, { ...props, onclick: () => (current === label ? close() : open(label)) });
      b.dataset.pop = label;
      b.setAttribute("aria-expanded", String(current === label));
      b.setAttribute("aria-haspopup", "dialog");
      return b;
    },
  };
}

export const title = (text: string): HTMLElement => h("h3.st-title", {}, text);

export function range(label: string, value: number, min: number, max: number, set: (value: number) => void, done: () => void): HTMLElement {
  const input = h("input", { type: "range", min: String(min), max: String(max), step: "any", value: String(value), oninput: () => set(Number(input.value)), onchange: done });
  input.dataset.k = label;
  return h("label.st-field", {}, label, input);
}

const PALETTE = ["#131a33", "#535d78", "#ffffff", "#f4e9cd", "#2546eb", "#17255c", "#1aa7c4", "#0b7a55", "#ffd23f", "#ffb627", "#ff6a3d", "#d7263d", "#d1397c", "#ffe3ea", "#7a22c9", "#3a1a10"];
/** Couleurs vraiment utilisées dans le projet, de la plus fréquente à la moins fréquente. */
export function usedColors(doc: Doc): string[] {
  const count = new Map<string, number>();
  const see = (c?: string) => { if (c && /^#[0-9a-f]{6}$/i.test(c)) count.set(c.toLowerCase(), (count.get(c.toLowerCase()) ?? 0) + 1); };
  for (const p of doc.pages) { see(p.bg); see(p.bg2); for (const el of p.els) { if (el.type !== "image") { see(el.fill); see(el.fill2); } if (el.strokeW && el.type !== "draw") see(el.stroke); if (el.fx && el.fx !== "lift") see(el.fxColor); } }
  return [...count].sort((a, b) => b[1] - a[1]).map(([c]) => c);
}
export function swatch(color: string, label: string, onclick: () => void, on = false): HTMLButtonElement {
  const b = h("button.st-swatch", { type: "button", onclick, title: color, aria: { label: `${label} ${color}`, pressed: String(on) } });
  b.style.background = color;
  b.dataset.k = `${label}${color}`;
  return b;
}
export function colors(ed: Ed, label: string, value: string, set: (color: string) => void, done: () => void): HTMLElement {
  const input = h("input", { type: "color", value, oninput: () => set(input.value), onchange: done });
  input.dataset.k = label;
  const row = (name: string, list: string[]) => (list.length ? [h("p.st-small", {}, name), h("div.st-swatches", {}, ...list.map((c) => swatch(c, label, () => { set(c); done(); }, c === value.toLowerCase())))] : []);
  return h("div.st-colors", {}, h("label.st-field.st-pick", {}, label, input), ...row(tr("Dans ce projet", "In this project"), usedColors(ed.doc).slice(0, 12)), ...row(tr("Ma marque", "My brand"), ed.brand.colors), ...row(tr("Palette", "Palette"), PALETTE));
}
