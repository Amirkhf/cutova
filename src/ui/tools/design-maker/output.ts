/** Sorties de l'éditeur : fichiers à télécharger, partage et présentation en plein écran. */
import { createZip } from "../../../core/export/zip.ts";
import { tr } from "../../../i18n/tr.ts";
import { h, saveFile } from "../../dom.ts";
import { button, type Ed } from "./ed.ts";
import { drawDesign, type Design } from "./scene.ts";
import { DESIGN_FORMATS } from "./templates.ts";

export type Kind = "png" | "jpg" | "pdf";
export interface ExportOptions { kind: Kind; all: boolean; clear: boolean }

async function picture(ed: Ed, page: Design, kind: Kind, clear: boolean): Promise<Blob> {
  const out = h("canvas", { width: page.w, height: page.h });
  drawDesign(out.getContext("2d")!, page, ed.images, { final: true, clear: clear && kind === "png" });
  const blob = await new Promise<Blob | null>((ok) => out.toBlob(ok, kind === "png" ? "image/png" : "image/jpeg", 0.95));
  if (!blob) throw new Error("toBlob");
  return blob;
}

export async function makeFile(ed: Ed, { kind, all, clear }: ExportOptions): Promise<File> {
  const pages = all ? ed.doc.pages : [ed.page];
  const name = (ed.doc.name || `cutova-${ed.page.format}`).replace(/[^\p{L}\p{N} _-]+/gu, "").trim() || "cutova";
  if (kind === "pdf") {
    const { PDFDocument } = await import("pdf-lib");
    const pdf = await PDFDocument.create();
    pdf.setTitle(ed.doc.name || "Cutova");
    for (const page of pages) {
      const mm = DESIGN_FORMATS[page.format]?.mm;
      const size: [number, number] = mm ? [(mm[0] * 72) / 25.4, (mm[1] * 72) / 25.4] : [page.w * 0.75, page.h * 0.75];
      pdf.addPage(size).drawImage(await pdf.embedJpg(await (await picture(ed, page, "jpg", false)).arrayBuffer()), { x: 0, y: 0, width: size[0], height: size[1] });
    }
    return new File([(await pdf.save()) as BlobPart], `${name}.pdf`, { type: "application/pdf" });
  }
  if (pages.length === 1) { const blob = await picture(ed, pages[0], kind, clear); return new File([blob], `${name}.${kind}`, { type: blob.type }); }
  const entries = [];
  for (const [i, page] of pages.entries()) entries.push({ name: `${name}-${i + 1}.${kind}`, data: new Uint8Array(await (await picture(ed, page, kind, clear)).arrayBuffer()) });
  return new File([createZip(entries)], `${name}.zip`, { type: "application/zip" });
}

const options: ExportOptions = { kind: "png", all: true, clear: false };
export function downloadPanel(ed: Ed, first: Kind): Node[] {
  const many = ed.doc.pages.length > 1;
  const kinds: [Kind, string, string][] = [["png", "PNG", tr("Image nette, pour le web", "Sharp image, for the web")], ["jpg", "JPG", tr("Image légère", "Light image")], ["pdf", "PDF", tr("Pour imprimer ou envoyer", "To print or send")]];
  if (first === "pdf") kinds.unshift(kinds.pop()!);
  const check = (label: string, key: "all" | "clear") => h("label.st-check", {}, h("input", { type: "checkbox", checked: options[key], onchange: (e) => { options[key] = (e.target as HTMLInputElement).checked; } }), label);
  const run = async (kind: Kind, share = false) => {
    ed.say(tr("Préparation du fichier…", "Preparing your file…"));
    try {
      const file = await makeFile(ed, { ...options, kind });
      if (share) await navigator.share({ files: [file] }).catch(() => undefined); else saveFile(file, file.name, file.type);
      ed.say(share ? "" : tr("Téléchargé.", "Downloaded."));
    } catch (error) { console.error(error); ed.say(tr("L'export a échoué : mémoire insuffisante. Essayez une page à la fois.", "Export failed: not enough memory. Try one page at a time.")); }
  };
  const canShare = !!navigator.canShare?.({ files: [new File([""], "a.png", { type: "image/png" })] });
  return [...kinds.map(([kind, label, note], i) => { const b = h("button.st-download", { type: "button", onclick: () => void run(kind) }, h("strong", {}, `${tr("Télécharger en", "Download")} ${label}`), h("span", {}, note)); b.classList.toggle("is-main", !i); return b; }),
    many ? check(`${tr("Toutes les pages", "All pages")} (${ed.doc.pages.length})`, "all") : null, check(tr("PNG sans fond (transparent)", "PNG without background (transparent)"), "clear"),
    canShare ? button(tr("Partager", "Share"), "share-network", { text: true, onclick: () => void run(first, true) }) : null,
    h("p.st-small", {}, tr("Sans filigrane, sans compte, en pleine taille.", "No watermark, no account, full size."))].filter((n) => n !== null);
}

/** Présentation : flèches, espace ou clic pour avancer, Échap pour quitter. */
export function present(ed: Ed): void {
  let index = ed.index;
  const { pages } = ed.doc;
  const start = Date.now();
  const stage = h("div.st-slide");
  const info = h("p.st-show-info");
  const notes = h("p.st-show-notes", { hidden: true });
  const tell = () => { const s = Math.floor((Date.now() - start) / 1000); info.textContent = `${index + 1} / ${pages.length}   ${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
  const show = () => {
    const page = pages[index];
    const k = Math.min(innerWidth / page.w, innerHeight / page.h);
    const dpr = Math.min(2, devicePixelRatio || 1);
    const canvas = h("canvas", { width: Math.round(page.w * k * dpr), height: Math.round(page.h * k * dpr) });
    canvas.style.width = `${page.w * k}px`;
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", `Page ${index + 1}. ${page.els.map((el) => el.text ?? "").filter(Boolean).join(". ")}`);
    drawDesign(canvas.getContext("2d")!, page, ed.images, { scale: canvas.width / page.w, final: true });
    stage.replaceChildren(canvas);
    notes.textContent = page.notes || tr("Pas de notes sur cette page.", "No notes on this page.");
    tell();
  };
  const go = (by: number) => { const next = Math.max(0, Math.min(pages.length - 1, index + by)); if (next !== index) { index = next; show(); } };
  const timer = setInterval(tell, 1000);
  const dialog = h("dialog.st-show", {
    aria: { label: tr("Présentation", "Presentation") },
    onclose: () => { clearInterval(timer); removeEventListener("resize", show); if (document.fullscreenElement) void document.exitFullscreen(); dialog.remove(); ed.goto(index); },
    onkeydown: (e) => {
      e.stopPropagation();
      if (["ArrowRight", "ArrowDown", "PageDown", " "].includes(e.key) && !(e.key === " " && (e.target as HTMLElement).closest("button"))) { e.preventDefault(); go(1); }
      else if (["ArrowLeft", "ArrowUp", "PageUp"].includes(e.key)) { e.preventDefault(); go(-1); }
      else if (e.key.toLowerCase() === "n") notes.hidden = !notes.hidden;
    },
    onclick: (e) => { if (!(e.target as HTMLElement).closest("button")) go(e.clientX < innerWidth / 4 ? -1 : 1); },
  }, stage, notes, h("div.st-show-bar", {}, button(tr("Page précédente", "Previous page"), "caret-left", { onclick: () => go(-1) }), info, button(tr("Page suivante", "Next page"), "caret-right", { onclick: () => go(1) }), button("Notes", "note", { onclick: () => { notes.hidden = !notes.hidden; } }), button(tr("Quitter", "Exit"), "x", { onclick: () => dialog.close() })));
  document.body.append(dialog);
  dialog.showModal();
  addEventListener("resize", show);
  // Quitter le plein écran avec Échap ferme aussi la présentation.
  void dialog.requestFullscreen?.().then(() => dialog.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement && dialog.open) dialog.close(); })).catch(() => undefined);
  show();
}
