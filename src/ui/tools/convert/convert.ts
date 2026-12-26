import type { MountOptions } from "../../../main.ts";
import { createZip } from "../../../core/export/zip.ts";
import { tr } from "../../../i18n/tr.ts";
import { dropZone, editorBar, filePicker, h, saveFile } from "../../dom.ts";
import { choices } from "../../editors/sheet-editor.ts";
import "./convert.css";

export interface ConvertSettings {
  type: string;
  fit: string;
  size: number;
}

/** Rectangle de l'image dans la sortie : jamais agrandie en mode « côté max ». */
export function placement(w: number, h0: number, { fit, size }: ConvertSettings): { width: number; height: number; x: number; y: number; w: number; h: number } {
  if (fit === "original") return { width: w, height: h0, x: 0, y: 0, w, h: h0 };
  if (fit === "max") {
    const k = Math.min(1, size / Math.max(w, h0));
    const [width, height] = [Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h0 * k))];
    return { width, height, x: 0, y: 0, w: width, h: height };
  }
  const k = fit === "cover" ? size / Math.min(w, h0) : size / Math.max(w, h0);
  return { width: size, height: size, x: (size - w * k) / 2, y: (size - h0 * k) / 2, w: w * k, h: h0 * k };
}

const ext = (type: string) => (type === "image/jpeg" ? "jpg" : type.slice(6));

export function mount({ file }: MountOptions): HTMLElement {
  const settings: ConvertSettings = { type: "image/jpeg", fit: "original", size: 1600 };
  let quality = 85;
  let items: { file: File; url: string }[] = [];
  const status = h("p.ed-note", { role: "status" });
  const panel = h("div.ed-panel");
  const stage = h("div");
  const button = h("button.btn.btn-primary", { type: "button", onclick: () => void exportAll() });

  async function convert(source: File): Promise<Blob> {
    const image = await createImageBitmap(source);
    const p = placement(image.width, image.height, settings);
    const canvas = h("canvas", { width: p.width, height: p.height });
    const ctx = canvas.getContext("2d")!;
    // JPG n'a pas de transparence, et un carré « image entière » a des marges : fond blanc.
    if (settings.type === "image/jpeg" || settings.fit === "contain") { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, p.width, p.height); }
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, p.x, p.y, p.w, p.h);
    image.close();
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, settings.type, quality / 100));
    if (blob?.type !== settings.type) throw new Error("format");
    return blob;
  }

  async function exportAll(): Promise<void> {
    button.disabled = true;
    const out: { name: string; data: Uint8Array }[] = [];
    const failed: string[] = [];
    let before = 0;
    const used = new Set<string>();
    for (const [i, { file: source }] of items.entries()) {
      status.textContent = `${tr("Conversion", "Converting")} ${i + 1} / ${items.length}…`;
      try {
        const data = new Uint8Array(await (await convert(source)).arrayBuffer());
        const base = source.name.replace(/\.[^.]+$/, "");
        let name = `${base}.${ext(settings.type)}`;
        for (let n = 2; used.has(name); n++) name = `${base}-${n}.${ext(settings.type)}`;
        used.add(name);
        out.push({ name, data });
        before += source.size;
      } catch { failed.push(source.name); }
    }
    if (out.length === 1) saveFile(out[0].data as BlobPart, out[0].name, settings.type);
    else if (out.length) saveFile(createZip(out) as BlobPart, "images-cutova.zip", "application/zip");
    const kb = (n: number) => `${Math.round(n / 1024).toLocaleString()} ${tr("Ko", "KB")}`;
    status.textContent = [out.length && `${kb(before)} → ${kb(out.reduce((s, o) => s + o.data.length, 0))}.`, failed.length && `${tr("Impossible de convertir :", "Could not convert:")} ${failed.join(", ")}.`].filter(Boolean).join(" ");
    button.disabled = false;
  }

  function add(files: File[]): void {
    items.push(...files.filter((f) => f.type.startsWith("image/") || /\.hei[cf]$/i.test(f.name)).map((f) => ({ file: f, url: URL.createObjectURL(f) })));
    render();
  }

  const picker = (label: string, main = false) => filePicker(label, "image/*,.heic,.heif", add, { multiple: true, main });

  function render(): void {
    root.classList.toggle("ed--empty", !items.length);
    button.textContent = items.length > 1 ? tr(`Convertir ${items.length} images`, `Convert ${items.length} images`) : tr("Convertir et télécharger", "Convert and download");
    if (!items.length) { stage.replaceChildren(dropZone(tr("Déposez vos images ici", "Drop your images here"), tr("JPG, PNG, WebP, AVIF. Les photos HEIC s'ouvrent dans Safari.", "JPG, PNG, WebP, AVIF. HEIC photos open in Safari."), picker(tr("Choisir des images", "Choose images"), true))); return; }
    stage.replaceChildren(h("ul.conv-list", {}, ...items.map((item) => h("li", {}, h("img", { src: item.url, alt: "" }), h("span", {}, item.file.name), h("button.ed-small", { type: "button", onclick: () => { URL.revokeObjectURL(item.url); items = items.filter((i) => i !== item); render(); }, aria: { label: `${tr("Retirer", "Remove")} ${item.file.name}` } }, "✕")))));
    panel.replaceChildren(
      picker(tr("+ Ajouter des images", "+ Add images")),
      h("fieldset", {}, h("legend", {}, tr("Format", "Format")), choices({ "image/jpeg": "JPG", "image/png": "PNG", "image/webp": "WebP" }, settings.type, (v) => { settings.type = v; render(); }),
        settings.type === "image/png" ? null : h("div.ed-grid", {}, h("label.ed-wide", {}, tr("Qualité", "Quality"), h("input", { type: "range", min: "40", max: "100", value: String(quality), oninput: (e) => { quality = Number((e.target as HTMLInputElement).value); } })))),
      h("fieldset", {}, h("legend", {}, tr("Taille", "Size")), choices({ original: tr("D'origine", "Original"), max: tr("Côté maximum", "Longest side"), contain: tr("Carré, image entière", "Square, whole image"), cover: tr("Carré, recadré", "Square, cropped") }, settings.fit, (v) => { settings.fit = v; render(); }),
        settings.fit === "original" ? null : h("div.ed-grid", {}, h("label.ed-wide", {}, tr("Taille en pixels", "Size in pixels"), h("input", { type: "number", min: "16", max: "8000", value: String(settings.size), oninput: (e) => { settings.size = Math.min(8000, Math.max(16, Math.round(Number((e.target as HTMLInputElement).value)) || 1600)); } })))));
  }

  const root: HTMLElement = h("div.ed", {
    ondragover: (e) => e.preventDefault(),
    ondrop: (e) => { e.preventDefault(); add([...(e.dataTransfer?.files ?? [])]); },
  }, editorBar(status, button), h("div.ed-body", {}, panel, h("div.ed-view", {}, stage)));
  if (file) add([file]); else render();
  return root;
}
