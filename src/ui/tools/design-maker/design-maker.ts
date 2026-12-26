import type { MountOptions } from "../../../main.ts";
import { tr } from "../../../i18n/tr.ts";
import { editorBar, filePicker, h, saveFile } from "../../dom.ts";
import { choices } from "../../editors/sheet-editor.ts";
import { drawDesign, fitText, FONTS, hit, reformat, resize, snap, type Align, type Design, type El, type Images } from "./scene.ts";
import { get, prune, put } from "./store.ts";
import { blankDesign, DESIGN_FORMATS, element, fromTemplate, newId, TEMPLATES } from "./templates.ts";
import "./design-maker.css";

const SWATCHES = ["#131a33", "#ffffff", "#2546eb", "#d7263d", "#ffb627", "#0b7a55", "#7a22c9", "#f4e9cd"];
const HANDLES: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, 0], [1, 0], [0, -1], [0, 1]];
type Tab = "templates" | "add" | "layers";

export function mount({ mode, file }: MountOptions): HTMLElement {
  const format = DESIGN_FORMATS[mode] ? mode : "poster";
  const key = `design:${format}`;
  let design: Design = blankDesign(format);
  let selected: string | null = null;
  let tab: Tab = "templates";
  let busy = false;
  const images: Images = new Map();
  const past: string[] = [];
  let future: string[] = [];
  let saved = "";
  let scale = 1;

  const canvas = h("canvas");
  const ctx = canvas.getContext("2d")!;
  const overlay = h("div.dz-overlay");
  const page = h("div.dz-page", { tabIndex: 0, role: "application", aria: { label: tr("Page : cliquez sur un élément pour le choisir, flèches pour le déplacer, Suppr pour le retirer.", "Page: click an element to select it, arrow keys to move it, Delete to remove it.") } }, canvas, overlay);
  const view = h("div.ed-view.dz-view", {}, page);
  // Caché jusqu'à sa première mesure : rien ne saute au chargement.
  page.hidden = true;
  view.style.setProperty("--dz-ratio", String(design.h / design.w));
  const panel = h("div.ed-panel");
  const status = h("p.ed-note", { role: "status" });
  const current = () => design.els.find((el) => el.id === selected) ?? null;

  /* ── Images ─────────────────────────────────────────────────────────────── */

  async function decode(source: Blob): Promise<HTMLCanvasElement> {
    const bitmap = await createImageBitmap(source);
    // 3000 px suffisent pour l'A4 à 300 points par pouce et ménagent la mémoire du téléphone.
    const k = Math.min(1, 3000 / Math.max(bitmap.width, bitmap.height));
    const out = h("canvas", { width: Math.round(bitmap.width * k), height: Math.round(bitmap.height * k) });
    out.getContext("2d")!.drawImage(bitmap, 0, 0, out.width, out.height);
    bitmap.close();
    return out;
  }

  /** Charge les images manquantes : fichiers du site (modèles) ou images de l'utilisateur (IndexedDB). */
  async function loadImages(from: Design): Promise<void> {
    await Promise.all([...new Set(from.els.map((el) => el.src).filter((src): src is string => !!src && !images.has(src)))].map(async (src) => {
      const blob = src.startsWith("img:") ? await get<Blob>(src).catch(() => undefined) : await (await fetch(src)).blob();
      if (blob) images.set(src, await decode(blob));
    }));
  }

  async function addImageFile(source: File | Blob): Promise<void> {
    try {
      const image = await decode(source);
      const src = `img:${newId()}`;
      images.set(src, image);
      const k = Math.min((design.w * 0.6) / image.width, (design.h * 0.6) / image.height);
      add(element("image", { src, w: image.width * k, h: image.height * k }));
      await put(src, source).catch(() => undefined);
    } catch { status.textContent = tr("Cette image ne peut pas être lue. Essayez en JPG ou PNG.", "This image cannot be read. Try JPG or PNG."); }
  }

  async function cutOut(el: El): Promise<void> {
    const image = images.get(el.src!) as HTMLCanvasElement | undefined;
    if (!image || busy) return;
    busy = true;
    renderPanel();
    status.textContent = tr("Détourage en cours. La première fois, le modèle d'IA se télécharge.", "Removing the background. The first time, the AI model has to download.");
    try {
      const [{ inferenceEngine }, { buildCutout }] = await Promise.all([import("../../../core/inference/engine-client.ts"), import("../../../core/postprocess/cutout.ts")]);
      await inferenceEngine.preload();
      const result = await inferenceEngine.run(await createImageBitmap(image));
      const bitmap = await createImageBitmap(image);
      const { mask } = buildCutout(bitmap, result.mask, result.width, result.height);
      const out = h("canvas", { width: image.width, height: image.height });
      const c = out.getContext("2d")!;
      c.drawImage(bitmap, 0, 0);
      c.globalCompositeOperation = "destination-in";
      c.drawImage(mask, 0, 0, out.width, out.height);
      const src = `img:${newId()}`;
      images.set(src, out);
      const blob = await new Promise<Blob | null>((ok) => out.toBlob(ok, "image/png"));
      if (blob) await put(src, blob).catch(() => undefined);
      const target = design.els.find((e) => e.id === el.id);
      if (target) { target.src = src; target.radius = 0; commit(); }
      status.textContent = tr("Fond supprimé.", "Background removed.");
    } catch (error) {
      console.error(error);
      status.textContent = tr("Le détourage a échoué. Vérifiez votre connexion, puis réessayez.", "Background removal failed. Check your connection, then try again.");
    }
    busy = false;
    renderPanel();
  }

  /* ── Historique et sauvegarde ───────────────────────────────────────────── */

  let saveTimer = 0;
  /** À appeler après chaque changement terminé. */
  function commit(): void {
    const next = JSON.stringify(design);
    if (next !== saved) { if (saved) past.push(saved); if (past.length > 80) past.shift(); future = []; saved = next; }
    clearTimeout(saveTimer);
    saveTimer = window.setTimeout(() => void put(key, JSON.parse(saved)).catch(() => { status.textContent = tr("Sauvegarde impossible sur cet appareil : téléchargez votre travail avant de quitter.", "Cannot save on this device: download your work before leaving."); }), 500);
    refresh();
  }

  function travel(from: string[], to: string[]): void {
    const state = from.pop();
    if (!state) return;
    to.push(saved);
    saved = state;
    design = JSON.parse(state);
    if (!current()) selected = null;
    void put(key, design).catch(() => undefined);
    refresh();
  }

  function add(el: El): void {
    if (!el.x) { el.x = design.w / 2; el.y = design.h / 2; }
    fitText(ctx, el);
    design.els.push(el);
    selected = el.id;
    commit();
  }

  function remove(): void {
    design.els = design.els.filter((el) => el.id !== selected);
    selected = null;
    commit();
  }

  function duplicate(): void {
    const el = current();
    if (el) add({ ...el, id: newId(), x: el.x + design.w * 0.03, y: el.y + design.w * 0.03 });
  }

  function reorder(by: number): void {
    const i = design.els.findIndex((el) => el.id === selected);
    const j = i + by;
    if (i < 0 || j < 0 || j >= design.els.length) return;
    design.els.splice(j, 0, ...design.els.splice(i, 1));
    commit();
  }

  async function replaceDesign(next: Design): Promise<void> {
    design = next;
    selected = null;
    await loadImages(next);
    for (const el of design.els) fitText(ctx, el);
    commit();
  }

  /* ── Page : dessin, sélection, déplacement ──────────────────────────────── */

  function draw(): void {
    drawDesign(ctx, design, images, canvas.width / design.w);
  }

  function layout(): void {
    const room = view.getBoundingClientRect();
    const style = getComputedStyle(view);
    const wide = matchMedia("(min-width: 901px)").matches;
    const maxW = room.width - parseFloat(style.paddingLeft) * 2;
    const maxH = wide ? room.height - 48 : innerHeight * 0.62;
    if (maxW <= 0) return;
    scale = Math.min(maxW / design.w, maxH / design.h);
    page.hidden = false;
    view.style.setProperty("--dz-ratio", String(design.h / design.w));
    page.style.width = `${design.w * scale}px`;
    page.style.height = `${design.h * scale}px`;
    const dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(design.w * scale * dpr);
    canvas.height = Math.round(design.h * scale * dpr);
    draw();
    drawOverlay();
  }

  function drawOverlay(guides: { x?: number; y?: number }[] = []): void {
    const el = current();
    const nodes: HTMLElement[] = guides.map((g) => {
      const line = h(g.x === undefined ? "div.dz-guide.dz-guide--y" : "div.dz-guide");
      if (g.x !== undefined) line.style.left = `${g.x * scale}px`; else line.style.top = `${g.y! * scale}px`;
      return line;
    });
    if (el) {
      const frame = h("div.dz-frame");
      Object.assign(frame.style, { width: `${el.w * scale}px`, height: `${el.h * scale}px`, transform: `translate(${(el.x - el.w / 2) * scale}px, ${(el.y - el.h / 2) * scale}px) rotate(${el.r}deg)` });
      for (const [dx, dy] of HANDLES) {
        // Texte : on règle la largeur ou la taille, la hauteur suit les lignes.
        if (el.type === "text" && !dx) continue;
        const handle = h(dx && dy ? "div.dz-handle" : "div.dz-handle.dz-handle--side");
        Object.assign(handle.style, { left: `${(dx + 1) * 50}%`, top: `${(dy + 1) * 50}%`, cursor: el.r % 90 ? "pointer" : dx && dy ? (dx === dy ? "nwse-resize" : "nesw-resize") : dx ? "ew-resize" : "ns-resize" });
        handle.dataset.handle = `${dx},${dy}`;
        frame.append(handle);
      }
      const turn = h("div.dz-handle.dz-turn");
      turn.dataset.handle = "turn";
      frame.append(turn);
      nodes.push(frame);
    }
    overlay.replaceChildren(...nodes);
  }

  const at = (e: PointerEvent): [number, number] => { const r = page.getBoundingClientRect(); return [(e.clientX - r.left) / scale, (e.clientY - r.top) / scale]; };

  page.onpointerdown = (e) => {
    if (e.button) return;
    const [px, py] = at(e);
    const handle = (e.target as HTMLElement).dataset.handle;
    if (!handle) {
      const under = hit(design, px, py);
      const before = selected;
      selected = under?.id ?? null;
      if (before !== selected) { drawOverlay(); renderPanel(); }
    }
    const el = current();
    page.focus({ preventScroll: true });
    if (!el) return;
    page.setPointerCapture(e.pointerId);
    const from = { ...el };
    let moved = false;
    page.onpointermove = (move) => {
      const [x, y] = at(move);
      if (!moved && Math.hypot(x - px, y - py) * scale < 3) return;
      moved = true;
      let guides: { x?: number; y?: number }[] = [];
      if (handle === "turn") {
        const angle = (Math.atan2(y - from.y, x - from.x) * 180) / Math.PI + 90;
        const near = Math.round(angle / 45) * 45;
        el.r = (Math.round(Math.abs(angle - near) < 4 ? near : angle) + 360) % 360;
      } else if (handle) {
        const [dx, dy] = handle.split(",").map(Number);
        Object.assign(el, resize(from, dx, dy, x, y, design.w * 0.01));
        if (el.type === "text") { const top = { ...el }; fitText(ctx, el); if (dy < 0) Object.assign(el, { x: top.x, y: top.y }); }
      } else {
        el.x = from.x + x - px;
        el.y = from.y + y - py;
        const s = snap(el, design, 7 / scale);
        el.x += s.dx;
        el.y += s.dy;
        guides = s.guides;
      }
      draw();
      drawOverlay(guides);
    };
    page.onpointerup = page.onpointercancel = () => {
      page.onpointermove = page.onpointerup = page.onpointercancel = null;
      if (moved) commit();
    };
  };
  page.ondblclick = () => { const area = panel.querySelector<HTMLTextAreaElement>(".dz-text"); area?.focus(); area?.select(); };

  function onKey(e: KeyboardEvent): void {
    if ((e.target as HTMLElement).closest("input, textarea, select")) return;
    const el = current();
    const command = e.ctrlKey || e.metaKey;
    const letter = e.key.toLowerCase();
    if (command && letter === "z") { e.preventDefault(); if (e.shiftKey) travel(future, past); else travel(past, future); return; }
    if (command && letter === "y") { e.preventDefault(); travel(future, past); return; }
    if (!el || (e.target as HTMLElement).closest("button")) return;
    if (command && letter === "d") { e.preventDefault(); duplicate(); return; }
    if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); remove(); return; }
    if (e.key === "Escape") { selected = null; refresh(); return; }
    const step = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[e.key];
    if (step) { e.preventDefault(); const k = (e.shiftKey ? 0.05 : 0.005) * design.w; el.x += step[0] * k; el.y += step[1] * k; commit(); page.focus(); }
  }

  /* ── Panneau ────────────────────────────────────────────────────────────── */

  const small = (text: string, onclick: () => void, props: { label?: string; pressed?: boolean; disabled?: boolean } = {}) =>
    h("button.ed-small", { type: "button", onclick, disabled: props.disabled ?? false, title: props.label ?? "", aria: { ...(props.label ? { label: props.label } : {}), ...(props.pressed === undefined ? {} : { pressed: String(props.pressed) }) } }, text);

  function colorField(label: string, value: string, set: (value: string) => void): HTMLElement {
    const input = h("input", { type: "color", value, oninput: (e) => { set((e.target as HTMLInputElement).value); draw(); }, onchange: () => commit() });
    return h("div.dz-color", {}, h("label", {}, label, input), h("div.dz-swatches", {}, ...SWATCHES.map((c) => { const b = h("button.dz-swatch", { type: "button", onclick: () => { set(c); commit(); }, aria: { label: `${label} ${c}` } }); b.style.background = c; return b; })));
  }

  const slider = (label: string, value: number, min: number, max: number, set: (value: number) => void) =>
    h("label", {}, label, h("input", { type: "range", min: String(min), max: String(max), step: String((max - min) / 200), value: String(value), oninput: (e) => { set(Number((e.target as HTMLInputElement).value)); draw(); drawOverlay(); }, onchange: () => commit() }));

  function properties(el: El): HTMLElement {
    const set = (patch: Partial<El>) => { Object.assign(el, patch); fitText(ctx, el); };
    const names = { text: tr("Texte", "Text"), image: tr("Image", "Image"), rect: tr("Rectangle", "Rectangle"), ellipse: tr("Ovale", "Oval") };
    return h("fieldset.dz-props", {}, h("legend", {}, names[el.type]),
      el.type === "text" ? h("div.ed-grid", {},
        h("label.ed-wide", {}, tr("Contenu", "Content"), h("textarea.dz-text", { rows: 3, value: el.text ?? "", oninput: (e) => { set({ text: (e.target as HTMLTextAreaElement).value }); draw(); drawOverlay(); }, onchange: () => commit() })),
        h("label", {}, tr("Police", "Font"), h("select", { onchange: (e) => { set({ font: (e.target as HTMLSelectElement).value }); commit(); } }, ...Object.entries(FONTS).map(([value, label]) => h("option", { value, selected: value === el.font }, label)))),
        slider(tr("Taille", "Size"), el.size!, design.w * 0.015, design.w * 0.35, (size) => set({ size })),
        slider(tr("Interligne", "Line spacing"), el.lineHeight!, 0.8, 2, (lineHeight) => set({ lineHeight }))) : null,
      el.type === "text" ? h("div.ed-choices", {},
        ...(["left", "center", "right"] as Align[]).map((align, i) => small(["⇤", "↔", "⇥"][i], () => { set({ align }); commit(); }, { label: [tr("Aligner à gauche", "Align left"), tr("Centrer", "Centre"), tr("Aligner à droite", "Align right")][i], pressed: el.align === align })),
        el.font === "Schibsted Grotesk" ? small(tr("Gras", "Bold"), () => { set({ bold: !el.bold }); commit(); }, { pressed: !!el.bold }) : null) : null,
      el.type === "image" ? h("div.ed-row-actions", {}, h("button.btn.btn-primary", { type: "button", disabled: busy, onclick: () => void cutOut(el) }, busy ? tr("Détourage…", "Working…") : tr("Supprimer le fond", "Remove background"))) : colorField(tr("Couleur", "Colour"), el.fill, (fill) => set({ fill })),
      h("div.ed-grid", {},
        slider(tr("Contour", "Outline"), el.strokeW, 0, design.w * 0.02, (strokeW) => set({ strokeW })),
        h("label", {}, tr("Couleur du contour", "Outline colour"), h("input", { type: "color", value: el.stroke, oninput: (e) => { set({ stroke: (e.target as HTMLInputElement).value }); draw(); }, onchange: () => commit() })),
        el.type === "rect" || el.type === "image" ? slider(tr("Coins arrondis", "Rounded corners"), el.radius, 0, Math.min(el.w, el.h) / 2, (radius) => set({ radius })) : null,
        slider(tr("Opacité", "Opacity"), el.opacity, 0.05, 1, (opacity) => set({ opacity }))),
      h("div.ed-choices", {},
        small(tr("Devant", "Forward"), () => reorder(1)), small(tr("Derrière", "Backward"), () => reorder(-1)),
        small("↔", () => { el.x = design.w / 2; commit(); }, { label: tr("Centrer dans la largeur", "Centre horizontally") }), small("↕", () => { el.y = design.h / 2; commit(); }, { label: tr("Centrer dans la hauteur", "Centre vertically") }),
        small(tr("Dupliquer", "Duplicate"), duplicate), small(tr("Supprimer", "Delete"), remove)));
  }

  const thumbs = new Map<string, HTMLCanvasElement>();
  function thumbnail(id: string): HTMLCanvasElement {
    let small = thumbs.get(id);
    if (small) return small;
    const model = fromTemplate(id);
    const k = 320 / Math.max(model.w, model.h);
    small = h("canvas", { width: Math.round(model.w * k), height: Math.round(model.h * k) });
    thumbs.set(id, small);
    const c = small.getContext("2d")!;
    void Promise.all([loadImages(model), fontsReady]).then(() => { for (const el of model.els) fitText(c, el); drawDesign(c, model, images, k); });
    return small;
  }

  function templates(): HTMLElement {
    // D'abord ceux du format en cours ; les autres s'adaptent à la page.
    const list = [...TEMPLATES].sort((a, b) => Number(b.format === design.format) - Number(a.format === design.format));
    return h("div.dz-templates", {},
      h("button.dz-template.dz-blank", { type: "button", onclick: () => void replaceDesign(blankDesign(design.format)) }, tr("Page vide", "Blank page")),
      ...list.map((t, i) => h("button.dz-template", { type: "button", aria: { label: `${tr("Modèle", "Template")} ${i + 1}, ${DESIGN_FORMATS[t.format].name}` }, onclick: () => { const { format, w, h: height } = design; const next = fromTemplate(t.id); void replaceDesign(next.format === format ? next : reformat(next, format, w, height)); } }, thumbnail(t.id))));
  }

  function adder(): HTMLElement {
    const u = design.w;
    const write = (label: string, props: Partial<El>) => small(label, () => add(element("text", { text: label, w: u * 0.8, align: "center", ...props })));
    return h("fieldset", {}, h("legend", {}, tr("Ajouter", "Add")),
      h("div.ed-choices", {}, write(tr("Grand titre", "Big title"), { size: u * 0.12 }), write(tr("Sous-titre", "Subtitle"), { size: u * 0.06 }), write(tr("Texte courant", "Body text"), { size: u * 0.035, bold: false, lineHeight: 1.4 })),
      h("div.ed-choices", {}, filePicker(tr("Mon image", "My image"), "image/*", (files) => { for (const f of files) void addImageFile(f); }, { multiple: true })),
      h("div.ed-choices", {}, small(tr("Rectangle", "Rectangle"), () => add(element("rect", { w: u * 0.4, h: u * 0.25, fill: "#2546eb" }))), small(tr("Ovale", "Oval"), () => add(element("ellipse", { w: u * 0.3, h: u * 0.3, fill: "#ffb627" }))), small(tr("Ligne", "Line"), () => add(element("rect", { w: u * 0.5, h: u * 0.008 })))),
      colorField(tr("Fond de la page", "Page background"), design.bg, (bg) => { design.bg = bg; }),
      h("label.ed-check", {}, h("input", { type: "checkbox", checked: !!design.bg2, onchange: (e) => { design.bg2 = (e.target as HTMLInputElement).checked ? "#2546eb" : ""; commit(); } }), tr("Dégradé", "Gradient")),
      design.bg2 ? colorField(tr("Bas de la page", "Page bottom"), design.bg2, (bg2) => { design.bg2 = bg2; }) : null);
  }

  function layers(): HTMLElement {
    const label = (el: El) => (el.type === "text" ? (el.text ?? "").replace(/\n/g, " ").slice(0, 34) || tr("Texte vide", "Empty text") : { image: "Image", rect: "Rectangle", ellipse: tr("Ovale", "Oval") }[el.type]);
    return h("fieldset", {}, h("legend", {}, tr("Calques, du dessus au dessous", "Layers, top to bottom")), ...(design.els.length ? [...design.els].reverse().map((el) => h("button.ed-small.dz-layer", { type: "button", onclick: () => { selected = el.id; refresh(); }, aria: { pressed: String(el.id === selected) } }, label(el))) : [h("p.ed-note", {}, tr("La page est vide.", "The page is empty."))]));
  }

  function renderPanel(): void {
    const el = current();
    panel.replaceChildren(...[
      el ? properties(el) : null,
      h("div.ed-grid", {}, h("label.ed-wide", {}, tr("Format de la page", "Page format"), h("select", { onchange: (e) => { const id = (e.target as HTMLSelectElement).value; const f = DESIGN_FORMATS[id]; design = reformat(design, id, f.w, f.h); commit(); } }, ...Object.entries(DESIGN_FORMATS).map(([value, f]) => h("option", { value, selected: value === design.format }, f.name))))),
      choices({ templates: tr("Modèles", "Templates"), add: tr("Ajouter", "Add"), layers: tr("Calques", "Layers") }, tab, (v) => { tab = v as Tab; renderPanel(); }),
      tab === "templates" ? templates() : tab === "add" ? adder() : layers(),
    ].filter((n): n is HTMLElement => !!n));
  }

  function refresh(): void {
    undo.disabled = !past.length;
    redo.disabled = !future.length;
    layout();
    renderPanel();
  }

  /* ── Export ─────────────────────────────────────────────────────────────── */

  async function exportAs(kind: "png" | "jpg" | "pdf"): Promise<void> {
    const out = h("canvas", { width: design.w, height: design.h });
    drawDesign(out.getContext("2d")!, design, images);
    const blob = await new Promise<Blob | null>((ok) => out.toBlob(ok, kind === "png" ? "image/png" : "image/jpeg", 0.95));
    if (!blob) { status.textContent = tr("L'export a échoué : mémoire insuffisante.", "Export failed: not enough memory."); return; }
    const name = `cutova-${design.format}.${kind}`;
    if (kind === "pdf") {
      const { PDFDocument } = await import("pdf-lib");
      const doc = await PDFDocument.create();
      const mm = DESIGN_FORMATS[design.format].mm;
      const size: [number, number] = mm ? [(mm[0] * 72) / 25.4, (mm[1] * 72) / 25.4] : [design.w * 0.75, design.h * 0.75];
      doc.addPage(size).drawImage(await doc.embedJpg(await blob.arrayBuffer()), { x: 0, y: 0, width: size[0], height: size[1] });
      saveFile((await doc.save()) as BlobPart, name, "application/pdf");
    } else saveFile(blob, name, blob.type);
    status.textContent = `${design.w} × ${design.h} px.`;
  }

  const undo = small("↶", () => travel(past, future), { label: tr("Annuler", "Undo") });
  const redo = small("↷", () => travel(future, past), { label: tr("Rétablir", "Redo") });
  const download = (kind: "png" | "jpg" | "pdf", main = false) => h(main ? "button.btn.btn-primary" : "button.btn.btn-secondary", { type: "button", onclick: () => void exportAs(kind) }, main ? `${tr("Télécharger en", "Download")} ${kind.toUpperCase()}` : kind.toUpperCase());
  const root: HTMLElement = h("div.ed.dz", {
    onkeydown: onKey,
    ondragover: (e) => e.preventDefault(),
    ondrop: (e) => { e.preventDefault(); for (const f of e.dataTransfer?.files ?? []) if (f.type.startsWith("image/")) void addImageFile(f); },
    onpaste: (e) => { for (const f of e.clipboardData?.files ?? []) if (f.type.startsWith("image/")) { e.preventDefault(); void addImageFile(f); } },
  }, editorBar(h("div.dz-history", {}, undo, redo, status), ...(DESIGN_FORMATS[format].mm ? [download("jpg"), download("png"), download("pdf", true)] : [download("pdf"), download("jpg"), download("png", true)])), h("div.ed-body", {}, panel, view));

  const fontsReady = Promise.all(Object.keys(FONTS).flatMap((f) => (f === "Schibsted Grotesk" ? [`400 20px "${f}"`, `800 20px "${f}"`] : f === "Caveat" ? [`600 20px "${f}"`] : f === "Anton" ? [`400 20px "${f}"`] : [`700 20px "${f}"`])).map((f) => document.fonts.load(f)));
  new ResizeObserver(layout).observe(view);
  renderPanel();
  void (async () => {
    const previous = await get<Design>(key).catch(() => undefined);
    await fontsReady;
    await replaceDesign(previous?.els?.length ? previous : fromTemplate(TEMPLATES.find((t) => t.format === format)!.id));
    root.dataset.ready = "1";
    if (file) await addImageFile(file);
    // Ménage : ne garder que les images encore utilisées par un design sauvegardé.
    const all = await Promise.all(Object.keys(DESIGN_FORMATS).map((id) => get<Design>(`design:${id}`).catch(() => undefined)));
    await prune(new Set([...all, design].flatMap((d) => d?.els.map((el) => el.src ?? "") ?? []))).catch(() => undefined);
  })();
  return root;
}
