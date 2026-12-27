import type { PDFDocumentProxy } from "pdfjs-dist";
import { openPdf } from "../../../core/pdf/open-pdf.ts";
import { createZip } from "../../../core/export/zip.ts";
import type { MountOptions } from "../../../main.ts";
import { tr } from "../../../i18n/tr.ts";
import { dropZone, editorBar, filePicker, h, saveFile } from "../../dom.ts";
import { choices } from "../../editors/sheet-editor.ts";
import { askPassword } from "../pdf-lock/password.ts";
import "./pdf-editor.css";
import { buildPdf, imageToPdf, type Mark, type PageRef } from "./pdf-export.ts";

interface Page extends PageRef {
  thumb: HTMLCanvasElement;
}

/** Éditeur de PDF : réunir, trier, tourner, supprimer, écrire, signer, numéroter, découper. Tout se passe dans le navigateur. */
export function mount({ mode, file: firstFile }: MountOptions): HTMLElement {
  const files: Uint8Array[] = [];
  const docs: PDFDocumentProxy[] = [];
  let pages: Page[] = [];
  let name = "document";
  let weight = 0;
  let open: Page | null = null;
  let selected: Mark | null = null;
  let signature = "";
  const options = { numbers: false, watermark: "", compress: mode === "compress" ? 2 : 0 };

  const panel = h("div.ed-panel");
  const stage = h("div");
  const status = h("p.ed-note", { role: "status" });
  const size = (bytes: number) => (bytes < 1e6 ? `${Math.max(1, Math.round(bytes / 1e3))} ${tr("Ko", "KB")}` : `${(bytes / 1e6).toFixed(1)} ${tr("Mo", "MB")}`);
  const savePdf = () => run(tr("Création du PDF…", "Creating the PDF…"), async () => {
    const bytes = await buildPdf(files, pages, options);
    saveFile(bytes as BlobPart, `${name}-cutova.pdf`, "application/pdf");
    return `${size(weight)} → ${size(bytes.length)}. ${options.compress && bytes.length > weight * 0.95 ? tr("Ce PDF contient peu de photos : il n'y a presque rien à gagner.", "This PDF has few photos: there is almost nothing to gain.") : ""}`;
  });
  const download = h("button.btn.btn-primary", { type: "button", disabled: true, onclick: () => void (mode === "jpg" ? saveJpg() : savePdf()) }, mode === "jpg" ? tr("Télécharger en JPG", "Download as JPG") : mode === "compress" ? tr("Compresser et télécharger", "Compress and download") : tr("Télécharger le PDF", "Download PDF"));

  /** Exécute une action longue en affichant son état ; une erreur s'affiche sans perdre le travail. */
  async function run(message: string, task: () => Promise<string | void>): Promise<void> {
    status.textContent = message;
    root.inert = true;
    try {
      status.textContent = (await task()) ?? "";
    } catch (error) {
      console.error(error);
      status.textContent = tr("Cette action a échoué. Votre document n'a pas changé, vous pouvez réessayer.", "This action failed. Your document has not changed, you can try again.");
    }
    root.inert = false;
  }

  async function draw(page: PageRef, width: number): Promise<HTMLCanvasElement> {
    const source = await docs[page.file].getPage(page.index + 1);
    const base = source.getViewport({ scale: 1, rotation: page.rotate });
    const viewport = source.getViewport({ scale: width / base.width, rotation: page.rotate });
    const canvas = h("canvas", { width: Math.round(viewport.width), height: Math.round(viewport.height) });
    await source.render({ canvas, viewport }).promise;
    return canvas;
  }

  function add(list: Iterable<File>): Promise<void> {
    return run(tr("Ouverture…", "Opening…"), async () => {
      const refused: string[] = [];
      for (const file of list) {
        try {
          const bytes = file.type.startsWith("image/") ? await imageToPdf(file) : new Uint8Array(await file.arrayBuffer());
          const doc = await openPdf(bytes);
          // pdf-lib refuse les fichiers chiffrés : mieux vaut le dire maintenant qu'au téléchargement.
          await (await import("pdf-lib")).PDFDocument.load(bytes);
          const n = files.push(bytes) - 1;
          docs.push(doc);
          weight += file.size;
          if (n === 0) name = file.name.replace(/\.[^.]+$/, "");
          for (let index = 0; index < doc.numPages; index++) {
            const ref: PageRef = { file: n, index, rotate: (await doc.getPage(index + 1)).rotate, marks: [] };
            pages.push({ ...ref, thumb: await draw(ref, 220) });
          }
        } catch {
          refused.push(file.name);
        }
      }
      // Signer ou écrire : on arrive directement sur la première page.
      if ((mode === "sign" || mode === "edit") && pages.length && !open) open = pages[0];
      render();
      if (refused.length) return `${tr("Impossible d'ouvrir :", "Could not open:")} ${refused.join(", ")}. ${tr("Le fichier est abîmé ou protégé : dans ce cas, passez d'abord par « Déverrouiller un PDF ».", "The file is damaged or protected: if so, use “Unlock a PDF” first.")}`;
    });
  }

  const picker = (label: string, main = false) => filePicker(label, "application/pdf,image/*", (list) => void add(list), { multiple: true, main });
  const small = (text: string, label: string, onclick: () => void, disabled = false) => h("button.ed-small", { type: "button", onclick, disabled, title: label, aria: { label } }, text);

  const number = (i: number) => String(i + 1).padStart(3, "0");
  const saveLocked = async () => {
    const password = await askPassword();
    if (password) await run(tr("Chiffrement…", "Encrypting…"), async () => {
      const { lockPdf } = await import("../../../core/pdf/lock.ts");
      saveFile(await lockPdf(await buildPdf(files, pages, options), password) as BlobPart, `${name}-${tr("protege", "protected")}.pdf`, "application/pdf");
      return tr("PDF protégé téléchargé. Il ne s'ouvre qu'avec le mot de passe.", "Protected PDF downloaded. It only opens with the password.");
    });
  };
  const saveZip = (suffix: string, make: () => Promise<{ name: string; data: Uint8Array }[]>) =>
    run(tr("Préparation du ZIP…", "Preparing the ZIP…"), async () => saveFile(createZip(await make()) as BlobPart, `${name}-${suffix}.zip`, "application/zip"));
  const savePages = () => saveZip("pages", async () => {
    const out = [];
    for (const [i, page] of pages.entries()) out.push({ name: `page-${number(i)}.pdf`, data: await buildPdf(files, [page], { ...options, numbers: false }) });
    return out;
  });
  const saveJpg = () => saveZip("images", async () => {
    // On relit le PDF final : les images contiennent les textes, signatures et numéros.
    const final = await openPdf(await buildPdf(files, pages, options));
    const out = [];
    for (let i = 0; i < pages.length; i++) {
      const page = await final.getPage(i + 1);
      const viewport = page.getViewport({ scale: 2 });
      const canvas = h("canvas", { width: Math.round(viewport.width), height: Math.round(viewport.height) });
      await page.render({ canvas, viewport }).promise;
      const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", 0.9));
      out.push({ name: `page-${number(i)}.jpg`, data: new Uint8Array(await blob!.arrayBuffer()) });
    }
    return out;
  });

  /* ── Vue d'ensemble : toutes les pages ──────────────────────────────────── */

  function renderGrid(): void {
    const move = (i: number, by: number) => { pages.splice(i + by, 0, ...pages.splice(i, 1)); render(); };
    let dragged = -1;
    stage.replaceChildren(h("ol.pdf-pages", {}, ...pages.map((page, i) => {
      const label = `page ${i + 1}`;
      return h("li.pdf-card", {
        draggable: true,
        ondragstart: () => { dragged = i; },
        ondragover: (e: DragEvent) => { if (dragged >= 0) e.preventDefault(); },
        ondrop: (e: DragEvent) => { if (dragged < 0) return; e.preventDefault(); e.stopPropagation(); move(dragged, i - dragged); },
        ondragend: () => { dragged = -1; },
      },
      h("button.pdf-thumb", { type: "button", onclick: () => { open = page; selected = null; render(); }, aria: { label: `${tr("Ouvrir la", "Open")} ${label}` } }, page.thumb),
      h("span", {}, `${i + 1}${page.marks.length ? tr(" (modifiée)", " (edited)") : ""}`),
      h("div.ed-row-actions", {},
        small("←", `${tr("Avancer la", "Move forward")} ${label}`, () => move(i, -1), i === 0),
        small("→", `${tr("Reculer la", "Move back")} ${label}`, () => move(i, 1), i === pages.length - 1),
        small("↻", `${tr("Tourner la", "Rotate")} ${label}`, () => void run("", async () => {
          page.rotate = (page.rotate + 90) % 360;
          // Les ajouts suivent la feuille : on les retire plutôt que de les laisser au mauvais endroit.
          const lost = page.marks.length > 0;
          page.marks = [];
          page.thumb = await draw(page, 220);
          render();
          if (lost) return tr("Page tournée. Les textes et signatures ajoutés sur cette page ont été retirés.", "Page rotated. Text and signatures added to this page were removed.");
        })),
        small("✕", `${tr("Supprimer la", "Delete")} ${label}`, () => { pages.splice(i, 1); render(); })));
    })));
    panel.replaceChildren(
      h("fieldset", {}, h("legend", {}, tr("Fichiers", "Files")), picker(tr("+ Ajouter un PDF ou une image", "+ Add a PDF or image")), h("p.ed-note", {}, tr("Glissez les pages pour changer leur ordre. Cliquez sur une page pour écrire ou signer dessus.", "Drag pages to change their order. Click a page to write or sign on it."))),
      h("fieldset", {}, h("legend", {}, tr("Sur toutes les pages", "On every page")),
        h("label.ed-check", {}, h("input", { type: "checkbox", checked: options.numbers, onchange: (e: Event) => { options.numbers = (e.target as HTMLInputElement).checked; } }), tr("Numéros de page", "Page numbers")),
        h("div.ed-grid", {}, h("label.ed-wide", {}, tr("Filigrane (texte en travers)", "Watermark (diagonal text)"), h("input", { value: options.watermark, placeholder: tr("Exemple : BROUILLON", "Example: DRAFT"), oninput: (e: Event) => { options.watermark = (e.target as HTMLInputElement).value.trim(); } })))),
      h("fieldset", {}, h("legend", {}, tr("Poids", "File size")), choices({ 0: tr("D'origine", "Original"), 1: tr("Léger", "Light"), 2: tr("Équilibré", "Balanced"), 3: tr("Fort", "Strong") }, String(options.compress), (v) => { options.compress = Number(v); render(); }), h("p.ed-note", {}, tr("Seules les photos sont allégées. Le texte reste net.", "Only photos are lightened. Text stays sharp."))),
      h("fieldset", {}, h("legend", {}, tr("Autres téléchargements", "Other downloads")), h("div.ed-row-actions", {},
        h("button.ed-small", { type: "button", onclick: () => void saveLocked() }, tr("PDF avec mot de passe", "PDF with a password")),
        h("button.ed-small", { type: "button", onclick: () => void savePages() }, tr("Un PDF par page", "One PDF per page")),
        mode === "jpg" ? h("button.ed-small", { type: "button", onclick: () => void savePdf() }, "PDF") : h("button.ed-small", { type: "button", onclick: () => void saveJpg() }, tr("Pages en images JPG", "Pages as JPG images")))),
    );
  }

  /* ── Une page : écrire et signer ────────────────────────────────────────── */

  function renderPage(page: Page): void {
    const sheet = h("div.pdf-page");
    const place = (mark: Mark) => { page.marks.push(mark); selected = mark; renderPage(page); };

    function markElement(mark: Mark): HTMLElement {
      const el = h("button.pdf-mark", { type: "button", aria: { pressed: String(mark === selected), label: mark.text ? `${tr("Texte :", "Text:")} ${mark.text}` : "Signature" } }, mark.image ? h("img", { src: mark.image, alt: "" }) : (mark.text ?? ""));
      const update = () => {
        el.style.left = `${mark.x * 100}%`;
        el.style.top = `${mark.y * 100}%`;
        if (mark.image) el.style.width = `${mark.size * 100}%`;
        else { el.style.fontSize = `${mark.size * sheet.clientWidth}px`; el.style.color = mark.color ?? "#000000"; }
      };
      const shift = (dx: number, dy: number) => {
        mark.x = Math.min(0.98, Math.max(0, mark.x + dx / sheet.clientWidth));
        mark.y = Math.min(0.98, Math.max(0, mark.y + dy / sheet.clientHeight));
        update();
      };
      el.onpointerdown = (e) => { el.setPointerCapture(e.pointerId); if (selected !== mark) { selected = mark; sheet.querySelectorAll(".pdf-mark").forEach((m) => m.setAttribute("aria-pressed", String(m === el))); renderPagePanel(page, place); } };
      el.onpointermove = (e) => { if (el.hasPointerCapture(e.pointerId)) shift(e.movementX, e.movementY); };
      el.onclick = () => { if (selected !== mark) { selected = mark; renderPage(page); } };
      el.onkeydown = (e) => {
        const step = ({ ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -5], ArrowDown: [0, 5] } as Record<string, [number, number]>)[e.key];
        if (step) { e.preventDefault(); shift(...step); }
      };
      requestAnimationFrame(update);
      return el;
    }

    const width = Math.min(820, stage.clientWidth || 780);
    void draw(page, width * Math.min(2, devicePixelRatio)).then((canvas) => {
      canvas.style.width = `${width}px`;
      sheet.replaceChildren(canvas, ...page.marks.map(markElement));
    });
    stage.replaceChildren(sheet);
    renderPagePanel(page, place);
  }

  function renderPagePanel(page: Page, place: (mark: Mark) => void): void {
    const mark = selected;
    const change = (patch: Partial<Mark>) => { Object.assign(mark!, patch); renderSheetOnly(page); };
    panel.replaceChildren(
      h("button.ed-small", { type: "button", onclick: () => { open = null; selected = null; render(); } }, tr("← Toutes les pages", "← All pages")),
      h("fieldset", {}, h("legend", {}, `Page ${pages.indexOf(page) + 1}`),
        h("button.btn.btn-primary", { type: "button", onclick: () => place({ x: 0.35, y: 0.4, size: 0.028, text: tr("Votre texte", "Your text"), color: "#16204a" }) }, tr("Ajouter du texte", "Add text"))),
      ...(mark ? [h("fieldset", {}, h("legend", {}, mark.image ? tr("Signature choisie", "Selected signature") : tr("Texte choisi", "Selected text")), h("div.ed-grid", {},
        mark.image ? null : h("label.ed-wide", {}, tr("Texte", "Text"), h("textarea", { rows: 3, value: mark.text ?? "", oninput: (e: Event) => change({ text: (e.target as HTMLTextAreaElement).value }) })),
        h("label", {}, tr("Taille", "Size"), h("input", { type: "range", min: mark.image ? "0.08" : "0.012", max: mark.image ? "0.7" : "0.12", step: "0.002", value: String(mark.size), oninput: (e: Event) => change({ size: Number((e.target as HTMLInputElement).value) }) })),
        mark.image ? null : h("label", {}, tr("Couleur", "Colour"), h("input", { type: "color", value: mark.color ?? "#000000", oninput: (e: Event) => change({ color: (e.target as HTMLInputElement).value }) }))),
        h("button.ed-small", { type: "button", onclick: () => { page.marks = page.marks.filter((m) => m !== mark); selected = null; renderPage(page); } }, tr("Retirer", "Remove")))] : []),
      signaturePad((image) => place({ x: 0.55, y: 0.8, size: 0.3, image })),
      h("p.ed-note", {}, tr("Faites glisser un ajout pour le déplacer, ou utilisez les flèches du clavier. Cette signature est une image : elle n'est pas certifiée comme une signature électronique qualifiée.", "Drag an item to move it, or use the arrow keys. This signature is an image: it is not a certified electronic signature.")),
    );
  }

  /** Redessine les ajouts sans recalculer la page ni perdre le curseur dans le champ de texte. */
  function renderSheetOnly(page: Page): void {
    const sheet = stage.querySelector<HTMLElement>(".pdf-page")!;
    const el = sheet.querySelectorAll<HTMLElement>(".pdf-mark")[page.marks.indexOf(selected!)];
    if (!el || !selected) return;
    if (selected.image) el.style.width = `${selected.size * 100}%`;
    else { el.textContent = selected.text ?? ""; el.style.fontSize = `${selected.size * sheet.clientWidth}px`; el.style.color = selected.color ?? "#000000"; }
  }

  function signaturePad(use: (image: string) => void): HTMLElement {
    const pad = h("canvas.pdf-pad", { width: 720, height: 280, aria: { label: tr("Zone pour dessiner votre signature", "Area to draw your signature") } });
    const ctx = pad.getContext("2d", { willReadFrequently: true })!;
    Object.assign(ctx, { lineWidth: 6, lineCap: "round", lineJoin: "round", strokeStyle: "#16204a" });
    if (signature) { const image = new Image(); image.onload = () => ctx.drawImage(image, 0, 0); image.src = signature; }
    const point = (e: PointerEvent): [number, number] => [(e.offsetX * pad.width) / pad.clientWidth, (e.offsetY * pad.height) / pad.clientHeight];
    pad.onpointerdown = (e) => { pad.setPointerCapture(e.pointerId); ctx.beginPath(); ctx.moveTo(...point(e)); };
    pad.onpointermove = (e) => { if (pad.hasPointerCapture(e.pointerId)) { ctx.lineTo(...point(e)); ctx.stroke(); } };
    pad.onpointerup = () => { signature = pad.toDataURL("image/png"); };

    const place = () => {
      // Recadre la signature sur son tracé.
      const { data, width, height } = ctx.getImageData(0, 0, pad.width, pad.height);
      let [x0, y0, x1, y1] = [width, height, 0, 0];
      for (let i = 3; i < data.length; i += 4) {
        if (!data[i]) continue;
        const x = ((i - 3) / 4) % width;
        const y = Math.floor((i - 3) / 4 / width);
        [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
      }
      if (x1 <= x0) { status.textContent = tr("Dessinez d'abord votre signature dans le cadre.", "Draw your signature in the box first."); return; }
      const crop = h("canvas", { width: x1 - x0 + 1, height: y1 - y0 + 1 });
      crop.getContext("2d")!.drawImage(pad, -x0, -y0);
      status.textContent = "";
      use(crop.toDataURL("image/png"));
    };
    return h("fieldset", {}, h("legend", {}, "Signature"), pad, h("div.ed-row-actions", {},
      h("button.ed-small", { type: "button", onclick: place }, tr("Placer la signature", "Place signature")),
      h("button.ed-small", { type: "button", onclick: () => { ctx.clearRect(0, 0, pad.width, pad.height); signature = ""; } }, tr("Effacer", "Clear"))));
  }

  /* ── Assemblage ─────────────────────────────────────────────────────────── */

  function render(): void {
    download.disabled = pages.length === 0;
    root.classList.toggle("ed--empty", pages.length === 0);
    if (open) return renderPage(open);
    if (pages.length) return renderGrid();
    panel.replaceChildren();
const images = mode === "images";
    stage.replaceChildren(dropZone(images ? tr("Déposez vos images ici", "Drop your images here") : tr("Déposez votre PDF ici", "Drop your PDF here"), tr("Vous pouvez en ajouter plusieurs, PDF et images mélangés.", "You can add several, mixing PDFs and images."), picker(images ? tr("Choisir des images", "Choose images") : tr("Choisir un fichier", "Choose a file"), true)));
  }

  const root: HTMLElement = h("div.ed", {
    ondragover: (e: DragEvent) => { if (e.dataTransfer?.types.includes("Files")) e.preventDefault(); },
    ondrop: (e: DragEvent) => { if (e.dataTransfer?.files.length) { e.preventDefault(); void add([...e.dataTransfer.files]); } },
  }, editorBar(status, download), h("div.ed-body", {}, panel, h("div.ed-view", {}, stage)));
  render();
  if (firstFile) void add([firstFile]);
  return root;
}
