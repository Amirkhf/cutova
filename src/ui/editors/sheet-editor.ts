import { tr } from "../../i18n/tr.ts";
import { editorBar, h } from "../dom.ts";
import { projectBar, type Kind } from "../cloud/project-bar.ts";
import { sheetStage } from "./sheet-stage.ts";

export type Row = Record<string, string>;
/** [clé, libellé, genre] ; « wide » prend toute la largeur, « area » est un texte long, sinon type d'input. */
export type Field = [key: string, label: string, kind?: string, placeholder?: string];

export const COLORS: Record<string, string> = { "#16204a": tr("Bleu nuit", "Navy"), "#2546eb": tr("Bleu", "Blue"), "#0b7a55": tr("Vert", "Green"), "#b42318": tr("Rouge", "Red"), "#6d2e6f": tr("Prune", "Plum"), "#333333": tr("Gris", "Grey") };

export interface SheetTools<T> {
  state: T;
  /** Redessine la feuille (frappe au clavier). */
  update: () => void;
  /** Redessine aussi le formulaire (ajout, choix, suppression). */
  refresh: () => void;
  notify: (message: string) => void;
}

export interface SheetOptions<T> {
  key: string;
  kind: Kind;
  empty: T;
  example: T;
  form: (tools: SheetTools<T>) => (Node | null)[];
  sheet: (state: T) => HTMLElement;
  /** Blocs à ne pas couper entre deux pages. */
  blocks: string;
  title: (state: T) => string;
  hasContent: (state: T) => boolean;
}

export const lines = (text = ""): string[] => text.split("\n").map((s) => s.trim()).filter(Boolean);

export function loadState<T extends object>(key: string, empty: T): T {
  try {
    return { ...structuredClone(empty), ...JSON.parse(localStorage.getItem(key) ?? "{}") };
  } catch {
    return structuredClone(empty);
  }
}

export function inputs(defs: Field[], target: Row, update: () => void): HTMLElement {
  return h("div.ed-grid", {}, ...defs.map(([key, label, kind, placeholder]) => {
    const props = { value: target[key] ?? "", name: key, placeholder: placeholder ?? "", oninput: (e: Event) => { target[key] = (e.target as HTMLInputElement).value; update(); } };
    return h(kind === "area" || kind === "wide" ? "label.ed-wide" : "label", {}, label, kind === "area" ? h("textarea", { ...props, rows: 4 }) : h("input", { ...props, type: kind && kind !== "wide" ? kind : "text" }));
  }));
}

export function choices(values: Record<string, string>, current: string, pick: (value: string) => void, colors = false): HTMLElement {
  return h("div.ed-choices", {}, ...Object.entries(values).map(([value, label]) => {
    const button = h(colors ? "button.ed-color" : "button.ed-choice", { type: "button", title: label, onclick: () => pick(value), aria: { pressed: String(current === value), label } }, colors ? "" : label);
    if (colors) button.style.background = value;
    return button;
  }));
}

/** Liste de blocs (expériences, lignes de facture…) : ajouter, déplacer, supprimer. */
export function rowList(title: string, items: Row[], defs: Field[], { update, refresh }: Pick<SheetTools<unknown>, "update" | "refresh">, add: string, blank: Row = {}): HTMLElement {
  const small = (text: string, label: string, act: () => void, disabled = false) => h("button.ed-small", { type: "button", onclick: () => { act(); refresh(); }, disabled, aria: { label } }, text);
  const move = (i: number, by: number) => items.splice(i + by, 0, ...items.splice(i, 1));
  return h("fieldset", {}, h("legend", {}, title), ...items.map((row, i) => h("div.ed-row", {}, inputs(defs, row, update), h("div.ed-row-actions", {},
    small("↑", tr("Monter", "Move up"), () => move(i, -1), i === 0),
    small("↓", tr("Descendre", "Move down"), () => move(i, 1), i === items.length - 1),
    small(tr("Supprimer", "Delete"), tr("Supprimer ce bloc", "Delete this block"), () => items.splice(i, 1))))),
  small(`+ ${add}`, add, () => items.push({ ...blank })));
}

/** Garde, dans un contenu reçu d'ailleurs, seulement ce qui a la même forme que le modèle vide. */
export function sameShape<T extends object>(data: T, empty: T): T {
  const text = (r: unknown): Row => Object.fromEntries(Object.entries((r ?? {}) as object).filter(([, v]) => typeof v === "string"));
  return Object.fromEntries(Object.entries(empty).map(([k, v]) => {
    const got = (data as Record<string, unknown>)[k];
    if (Array.isArray(v)) return [k, Array.isArray(got) ? got.slice(0, 300).map(text) : structuredClone(v)];
    if (typeof v === "object") return [k, text(got)];
    return [k, typeof got === typeof v ? got : v];
  })) as T;
}

/** Éditeur de feuille A4 : formulaire, aperçu fidèle, sauvegarde sur l'appareil et vrai PDF. */
export function sheetEditor<T extends object>(o: SheetOptions<T>): HTMLElement {
  const form = h("form.ed-panel", { onsubmit: (e: Event) => e.preventDefault() });
  const stage = sheetStage(o.blocks);
  const status = h("p.ed-note", { role: "status" });
  const download = h("button.btn.btn-primary", { type: "button", onclick: () => void exportPdf() }, tr("Télécharger le PDF", "Download PDF"));
  const tools: SheetTools<T> = { state: loadState(o.key, o.empty), update, refresh, notify: (message) => { status.textContent = message; } };

  const cloud = projectBar<T>({ kind: o.kind, title: () => o.title(tools.state), read: () => tools.state, write: (data) => { tools.state = sameShape(data, o.empty); refresh(); }, readonly: (on) => { form.inert = on; } });
  let last = "";

  function update(): void {
    const pages = stage.show(o.sheet(tools.state));
    let saved = true;
    const now = JSON.stringify(tools.state);
    if (last && now !== last) cloud.changed();
    last = now;
    if (!cloud.remote) try { localStorage.setItem(o.key, now); } catch { saved = false; }
    status.textContent = `${pages} page${pages > 1 ? "s" : ""}. ${cloud.remote ? "" : saved ? tr("Enregistré sur cet appareil.", "Saved on this device.") : tr("Non enregistré : la mémoire du navigateur est pleine ou bloquée.", "Not saved: browser storage is full or blocked.")}`;
  }

  async function exportPdf(): Promise<void> {
    download.disabled = true;
    try {
      await stage.download(o.title(tools.state));
    } catch (error) {
      console.error(error);
      status.textContent = tr("Le PDF n'a pas pu être créé. Rechargez la page, puis réessayez.", "The PDF could not be created. Reload the page, then try again.");
    }
    download.disabled = false;
  }

  function replace(next: T, question: string): void {
    if (o.hasContent(tools.state) && !confirm(question)) return;
    tools.state = structuredClone(next);
    refresh();
  }

  function refresh(): void {
    form.replaceChildren(h("div.ed-row-actions", {},
      h("button.ed-small", { type: "button", onclick: () => replace(o.example, tr("Remplacer votre document par l'exemple ?", "Replace your document with the example?")) }, tr("Voir un exemple", "Show an example")),
      h("button.ed-small", { type: "button", onclick: () => replace(o.empty, tr("Tout effacer ?", "Clear everything?")) }, tr("Tout effacer", "Clear all"))), ...o.form(tools).filter((n): n is Node => !!n));
    update();
  }

  // Les mesures (pages, zoom) demandent que l'éditeur soit déjà dans la page.
  requestAnimationFrame(() => { refresh(); void document.fonts.ready.then(update); });
  return h("div.ed", {}, editorBar(status, ...cloud.nodes, download), cloud.banner, h("div.ed-body", {}, form, h("div.ed-view", { tabIndex: 0, role: "region", aria: { label: tr("Aperçu", "Preview") } }, stage.el)));
}
