import { domToPdf, PAGE_W, paginate } from "../../core/export/dom-to-pdf.ts";
import { tr } from "../../i18n/tr.ts";
import { editorBar, h, saveFile } from "../dom.ts";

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

/** Éditeur de feuille A4 : formulaire, aperçu fidèle, sauvegarde sur l'appareil et vrai PDF. */
export function sheetEditor<T extends object>(o: SheetOptions<T>): HTMLElement {
  const form = h("form.ed-panel", { onsubmit: (e: Event) => e.preventDefault() });
  const stage = h("div.ed-stage");
  const status = h("p.ed-note", { role: "status" });
  const download = h("button.btn.btn-primary", { type: "button", onclick: () => void exportPdf() }, tr("Télécharger le PDF", "Download PDF"));
  const tools: SheetTools<T> = { state: loadState(o.key, o.empty), update, refresh, notify: (message) => { status.textContent = message; } };

  function update(): void {
    const sheet = o.sheet(tools.state);
    stage.replaceChildren(h("div.ed-sheet", {}, sheet));
    const pages = paginate(sheet, o.blocks);
    fit();
    let saved = true;
    try { localStorage.setItem(o.key, JSON.stringify(tools.state)); } catch { saved = false; }
    status.textContent = `${pages} page${pages > 1 ? "s" : ""}. ${saved ? tr("Enregistré sur cet appareil.", "Saved on this device.") : tr("Non enregistré : la mémoire du navigateur est pleine ou bloquée.", "Not saved: browser storage is full or blocked.")}`;
  }

  /** La feuille garde sa taille A4 réelle ; seul l'affichage est réduit. */
  function fit(): void {
    const holder = stage.firstElementChild as HTMLElement | null;
    const sheet = holder?.firstElementChild as HTMLElement | undefined;
    if (!holder || !sheet) return;
    const zoom = Math.min(1, stage.clientWidth / PAGE_W);
    sheet.style.transform = `scale(${zoom})`;
    holder.style.width = `${PAGE_W * zoom}px`;
    holder.style.height = `${sheet.offsetHeight * zoom}px`;
  }

  async function exportPdf(): Promise<void> {
    download.disabled = true;
    try {
      await document.fonts.ready;
      const title = o.title(tools.state);
      saveFile((await domToPdf(stage.querySelector<HTMLElement>(".ed-sheet > *")!, title)) as BlobPart, `${title.replace(/[^\p{L}\d]+/gu, "-").replace(/^-|-$/g, "")}.pdf`, "application/pdf");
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

  new ResizeObserver(fit).observe(stage);
  // Les mesures (pages, zoom) demandent que l'éditeur soit déjà dans la page.
  requestAnimationFrame(() => { refresh(); void document.fonts.ready.then(update); });
  return h("div.ed", {}, editorBar(status, download), h("div.ed-body", {}, form, h("div.ed-view", { tabIndex: 0, role: "region", aria: { label: tr("Aperçu", "Preview") } }, stage)));
}
