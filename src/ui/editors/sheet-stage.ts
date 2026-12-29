import { domToPdf, PAGE_W, paginate } from "../../core/export/dom-to-pdf.ts";
import { h, saveFile } from "../dom.ts";

export const fileName = (title: string): string => title.replace(/[^\p{L}\d]+/gu, "-").replace(/^-|-$/g, "") || "document";

/** Aperçu d'une feuille A4 : taille réelle en mémoire, réduite à l'écran, et vrai PDF. */
export function sheetStage(blocks: string, maxZoom = 1) {
  const el = h("div.ed-stage");
  let sheet: HTMLElement | null = null;

  /** La feuille garde sa taille A4 réelle ; seul l'affichage est réduit. */
  function fit(): void {
    const holder = el.firstElementChild as HTMLElement | null;
    if (!holder || !sheet) return;
    const zoom = Math.min(maxZoom, el.clientWidth / PAGE_W);
    sheet.style.transform = `scale(${zoom})`;
    holder.style.width = `${PAGE_W * zoom}px`;
    holder.style.height = `${sheet.offsetHeight * zoom}px`;
  }
  new ResizeObserver(fit).observe(el);

  return {
    el,
    fit,
    /** Affiche une nouvelle feuille et rend son nombre de pages. `cut: false` : la feuille gère ses pages elle-même. */
    show(next: HTMLElement, cut = true): number {
      sheet = next;
      el.replaceChildren(h("div.ed-sheet", {}, sheet));
      const pages = cut ? paginate(sheet, blocks) : 1;
      fit();
      return pages;
    },
    async pdf(title: string): Promise<Uint8Array> {
      await document.fonts.ready;
      return domToPdf(sheet!, title);
    },
    async download(title: string): Promise<void> {
      saveFile((await this.pdf(title)) as BlobPart, `${fileName(title)}.pdf`, "application/pdf");
    },
  };
}
