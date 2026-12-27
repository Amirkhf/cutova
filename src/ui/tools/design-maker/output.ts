/** Sorties de l'éditeur : fichiers à télécharger, partage et présentation en plein écran. */
import { createZip } from "../../../core/export/zip.ts";
import { tr } from "../../../i18n/tr.ts";
import { h, saveFile } from "../../dom.ts";
import { button, type Ed } from "./ed.ts";
import { icon } from "./icons.ts";
import { drawDesign, settled, type Design } from "./scene.ts";
import { review } from "./styles.ts";
import { DESIGN_FORMATS } from "./templates.ts";

export type Kind = "png" | "jpg" | "pdf" | "pptx" | "mp4" | "gif";
export interface ExportOptions { kind: Kind; all: boolean; clear: boolean; progress?: (value: number) => void }

async function picture(ed: Ed, page: Design, kind: "png" | "jpg", clear: boolean): Promise<Blob> {
  const out = h("canvas", { width: page.w, height: page.h });
  drawDesign(out.getContext("2d")!, page, ed.images, { final: true, clear: clear && kind === "png" });
  const blob = await new Promise<Blob | null>((ok) => out.toBlob(ok, kind === "png" ? "image/png" : "image/jpeg", 0.95));
  if (!blob) throw new Error("toBlob");
  return blob;
}

export async function makeFile(ed: Ed, { kind, all, clear, progress = () => undefined }: ExportOptions): Promise<File> {
  const pages = all ? ed.doc.pages : [ed.page];
  const name = (ed.doc.name || `cutova-${ed.page.format}`).replace(/[^\p{L}\p{N} _-]+/gu, "").trim() || "cutova";
  const file = (data: Blob) => new File([data], `${name}.${kind}`, { type: data.type });
  if (kind === "mp4" || kind === "gif") { const media = await import("./media.ts"); return file(await (kind === "mp4" ? media.toMp4 : media.toGif)(ed, pages, progress)); }
  if (kind === "pptx") return file(await (await import("./pptx.ts")).toPptx(ed, pages));
  if (kind === "pdf") {
    const { PDFDocument } = await import("pdf-lib");
    const pdf = await PDFDocument.create();
    pdf.setTitle(ed.doc.name || "Cutova");
    for (const [i, page] of pages.entries()) {
      const mm = DESIGN_FORMATS[page.format]?.mm;
      const size: [number, number] = mm ? [(mm[0] * 72) / 25.4, (mm[1] * 72) / 25.4] : [page.w * 0.75, page.h * 0.75];
      pdf.addPage(size).drawImage(await pdf.embedJpg(await (await picture(ed, page, "jpg", false)).arrayBuffer()), { x: 0, y: 0, width: size[0], height: size[1] });
      progress((i + 1) / pages.length);
    }
    return new File([(await pdf.save()) as BlobPart], `${name}.pdf`, { type: "application/pdf" });
  }
  if (pages.length === 1) return file(await picture(ed, pages[0], kind, clear));
  const entries = [];
  for (const [i, page] of pages.entries()) { entries.push({ name: `${name}-${i + 1}.${kind}`, data: new Uint8Array(await (await picture(ed, page, kind, clear)).arrayBuffer()) }); progress((i + 1) / pages.length); }
  return new File([createZip(entries)], `${name}.zip`, { type: "application/zip" });
}

const options = { all: true, clear: false };
let done: File | null = null;
let working = false;
const canShare = (file: File) => !!navigator.canShare?.({ files: [file] });
const weight = (bytes: number) => (bytes > 1e6 ? `${(bytes / 1e6).toFixed(1)} ${tr("Mo", "MB")}` : `${Math.ceil(bytes / 1000)} ${tr("ko", "KB")}`);

export function downloadPanel(ed: Ed, first: Kind): Node[] {
  // Fenêtre rouverte : on repart du choix du format.
  if (ed.pop.el.hidden) done = null;
  if (done) return success(ed, done);
  const many = ed.doc.pages.length > 1;
  const moves = ed.doc.pages.some((p) => p.els.some((el) => el.anim));
  const kinds: [Kind, string, string][] = [["png", "PNG", tr("Image nette, pour le web", "Sharp image, for the web")], ["pdf", "PDF", tr("Pour imprimer ou envoyer", "To print or send")], ["jpg", "JPG", tr("Image légère", "Light image")], ["mp4", "MP4", moves ? tr("Vidéo avec vos animations", "Video with your animations") : tr("Vidéo, page après page", "Video, page after page")], ["gif", "GIF", tr("Petite animation", "Small animation")], ["pptx", "PowerPoint", tr("Textes modifiables", "Editable text")]];
  const main: Kind = moves && first === "png" ? "mp4" : first;
  kinds.sort((a, b) => Number(b[0] === main) - Number(a[0] === main));
  const check = (label: string, key: "all" | "clear") => h("label.st-check", {}, h("input", { type: "checkbox", checked: options[key], onchange: (e) => { options[key] = (e.target as HTMLInputElement).checked; } }), label);
  const bar = h("progress", { max: 1, value: 0, hidden: true, aria: { label: tr("Avancement", "Progress") } });
  const run = async (kind: Kind) => {
    if (working) return;
    working = true;
    for (const b of list) b.disabled = true;
    bar.hidden = false;
    ed.say(tr("Préparation du fichier…", "Preparing your file…"));
    try {
      const file = await makeFile(ed, { ...options, kind, progress: (v) => { bar.value = v; } });
      saveFile(file, file.name, file.type);
      ed.say(tr("Téléchargé.", "Downloaded."));
      ed.step("save");
      done = file;
    } catch (error) {
      console.error(error);
      ed.say(kind === "mp4" ? tr("Votre navigateur ne sait pas créer cette vidéo. Essayez Chrome, Edge ou Safari à jour.", "Your browser cannot create this video. Try an up-to-date Chrome, Edge or Safari.") : tr("L'export a échoué : mémoire insuffisante. Essayez une page à la fois.", "Export failed: not enough memory. Try one page at a time."));
    }
    working = false;
    ed.pop.update();
  };
  const list = kinds.map(([kind, label, note], i) => { const b = h("button.st-download", { type: "button", disabled: working, onclick: () => void run(kind) }, h("strong", {}, i ? label : `${tr("Télécharger en", "Download")} ${label}`), h("span", {}, note)); if (i) b.setAttribute("aria-label", `${tr("Télécharger en", "Download")} ${label}`); b.classList.toggle("is-main", !i); return b; });
  const problems = review(ed.doc, ed.images);
  const show = problems.slice(0, 3).map((p) => h("li", {}, h("button", { type: "button", onclick: () => { ed.goto(p.page); ed.select([p.id]); } }, many ? `Page ${p.page + 1} : ${p.text}` : p.text), p.fix ? button(tr("Corriger", "Fix"), null, { k: `fix${p.id}`, onclick: () => { const el = ed.doc.pages[p.page].els.find((e) => e.id === p.id); if (el) Object.assign(el, p.fix); ed.goto(p.page); ed.commit(); } }) : null));
  return [list[0], h("div.st-grid2", {}, ...list.slice(1)), bar,
    many ? check(`${tr("Toutes les pages", "All pages")} (${ed.doc.pages.length})`, "all") : null, check(tr("PNG sans fond (transparent)", "PNG without background (transparent)"), "clear"),
    problems.length ? h("div.st-review", {}, h("strong", {}, tr("À regarder avant de partir", "Worth a look first")), h("ul", {}, ...show), problems.length > 3 ? h("p.st-small", {}, `+ ${problems.length - 3}`) : null) : null,
    h("p.st-small", {}, tr("Sans filigrane, sans compte, en pleine taille.", "No watermark, no account, full size."))].filter((n) => n !== null);
}

/** Fin réussie : on fête le résultat et on propose la suite la plus utile. */
function success(ed: Ed, file: File): Node[] {
  const party = h("div.st-party", { aria: { hidden: "true" } }, ...Array.from({ length: 14 }, () => h("i")));
  const format = ed.page.format;
  const others = (format === "presentation" ? [] : ["story", "square", "thumbnail", "poster"]).filter((id) => id !== format).slice(0, 2);
  return [h("div.st-success", {}, party, h("span.st-tick", {}, icon("check") as unknown as Node), h("strong", {}, tr("C'est prêt, bravo !", "All done, nice work!")), h("p.st-small", {}, `${file.name}, ${weight(file.size)}`)),
    canShare(file) ? button(tr("Partager", "Share"), "share-network", { text: true, cls: "st-key", onclick: () => void navigator.share({ files: [file] }).catch(() => undefined) }) : null,
    others.length ? h("p.st-small", {}, tr("Et maintenant ? Une copie dans un autre format, en un clic :", "What next? A copy in another format, one click:")) : null,
    others.length ? h("div.st-grid2", {}, ...others.map((id) => button(DESIGN_FORMATS[id].name.split(" ").slice(0, id === "poster" ? 2 : 1).join(" "), "resize", { text: true, onclick: () => { ed.pop.close(); void ed.copyAs(id); } }))) : null,
    button(tr("Choisir un autre type de fichier", "Pick another file type"), "arrow-left", { text: true, onclick: () => { done = null; ed.pop.update(); } })].filter((n) => n !== null);
}

/** Présentation : flèches, espace ou clic pour avancer, Échap pour quitter. */
export function present(ed: Ed): void {
  let index = ed.index;
  const { pages } = ed.doc;
  const start = Date.now();
  let moving = 0;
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
    const context = canvas.getContext("2d")!;
    const begin = performance.now();
    // Mouvement réduit demandé par l'appareil : la page arrive toute prête.
    const end = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : settled(page);
    cancelAnimationFrame(moving);
    const tick = (now: number) => { const t = (now - begin) / 1000; drawDesign(context, page, ed.images, { scale: canvas.width / page.w, final: true, time: t < end ? Math.max(0, t) : undefined }); if (t < end) moving = requestAnimationFrame(tick); };
    tick(begin);
    stage.replaceChildren(canvas);
    notes.textContent = page.notes || tr("Pas de notes sur cette page.", "No notes on this page.");
    tell();
  };
  const go = (by: number) => { const next = Math.max(0, Math.min(pages.length - 1, index + by)); if (next !== index) { index = next; show(); } };
  const timer = setInterval(tell, 1000);
  const dialog = h("dialog.st-show", {
    aria: { label: tr("Présentation", "Presentation") },
    onclose: () => { clearInterval(timer); cancelAnimationFrame(moving); removeEventListener("resize", show); if (document.fullscreenElement) void document.exitFullscreen(); dialog.remove(); ed.goto(index); },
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
