import "./studio.css";
import { h } from "../dom.ts";
import { icon, type IconName } from "./icons.ts";

/** Briques communes aux éditeurs plein écran (design, vidéo, CV, documents) : boutons, zones redessinées, petites fenêtres. */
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
// Certains tests lisent ces modules sans navigateur.
if (typeof document !== "undefined") {
  addEventListener("pointerdown", (e) => { pressed = e.target as Node; }, true);
  for (const type of ["pointerup", "pointercancel"]) addEventListener(type, () => setTimeout(() => { pressed = null; const jobs = [...waiting.values()]; waiting.clear(); for (const job of jobs) job(); }), true);
}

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

export function swatch(color: string, label: string, onclick: () => void, on = false): HTMLButtonElement {
  const b = h("button.st-swatch", { type: "button", onclick, title: color, aria: { label: `${label} ${color}`, pressed: String(on) } });
  b.style.background = color;
  b.dataset.k = `${label}${color}`;
  return b;
}
