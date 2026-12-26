import type { PDFDocumentProxy } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";
import { createZip } from "../../../core/export/zip.ts";
import { editorBar, h, saveFile } from "../../dom.ts";
import { buildPdf, imageToPdf, type Mark, type PageRef } from "./pdf-export.ts";

interface Page extends PageRef {
  thumb: HTMLCanvasElement;
}

async function openPdf(bytes: Uint8Array): Promise<PDFDocumentProxy> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  // Copie : pdf.js transfère le tableau à son worker, l'original sert à l'export.
  return pdfjs.getDocument({ data: bytes.slice() }).promise;
}

/** Éditeur de PDF : réunir, trier, tourner, supprimer, écrire, signer, numéroter, découper. Tout se passe dans le navigateur. */
export function renderPdfEditor(onBack: () => void): HTMLElement {
  const files: Uint8Array[] = [];
  const docs: PDFDocumentProxy[] = [];
  let pages: Page[] = [];
  let name = "document";
  let open: Page | null = null;
  let selected: Mark | null = null;
  let signature = "";
  const options = { numbers: false, watermark: "" };

  const panel = h("div.ed-panel");
  const stage = h("div");
  const status = h("p.ed-note", { role: "status" });
  const download = h("button.btn.btn-primary", { type: "button", disabled: true, onclick: () => void run("Création du PDF…", async () => saveFile((await buildPdf(files, pages, options)) as BlobPart, `${name}-cutova.pdf`, "application/pdf")) }, "Télécharger le PDF");

  /** Exécute une action longue en affichant son état ; une erreur s'affiche sans perdre le travail. */
  async function run(message: string, task: () => Promise<string | void>): Promise<void> {
    status.textContent = message;
    root.inert = true;
    try {
      status.textContent = (await task()) ?? "";
    } catch (error) {
      console.error(error);
      status.textContent = "Cette action a échoué. Votre document n'a pas changé, vous pouvez réessayer.";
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
    return run("Ouverture…", async () => {
      const refused: string[] = [];
      for (const file of list) {
        try {
          const bytes = file.type.startsWith("image/") ? await imageToPdf(file) : new Uint8Array(await file.arrayBuffer());
          const doc = await openPdf(bytes);
          // pdf-lib refuse les fichiers chiffrés : mieux vaut le dire maintenant qu'au téléchargement.
          await (await import("pdf-lib")).PDFDocument.load(bytes);
          const n = files.push(bytes) - 1;
          docs.push(doc);
          if (n === 0) name = file.name.replace(/\.[^.]+$/, "");
          for (let index = 0; index < doc.numPages; index++) {
            const ref: PageRef = { file: n, index, rotate: (await doc.getPage(index + 1)).rotate, marks: [] };
            pages.push({ ...ref, thumb: await draw(ref, 220) });
          }
        } catch {
          refused.push(file.name);
        }
      }
      render();
      if (refused.length) return `Impossible d'ouvrir : ${refused.join(", ")}. Le fichier est abîmé ou protégé par un mot de passe.`;
    });
  }

  const picker = (label: string, main = false) =>
    h(main ? "label.ed-file.ed-file--main" : "label.ed-file", {}, label, h("input", { type: "file", accept: "application/pdf,image/*", multiple: true, onchange: (e: Event) => void add([...(e.target as HTMLInputElement).files!]) }));
  const small = (text: string, label: string, onclick: () => void, disabled = false) => h("button.ed-small", { type: "button", onclick, disabled, title: label, aria: { label } }, text);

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
      h("button.pdf-thumb", { type: "button", onclick: () => { open = page; selected = null; render(); }, aria: { label: `Ouvrir la ${label}` } }, page.thumb),
      h("span", {}, `${i + 1}${page.marks.length ? " (modifiée)" : ""}`),
      h("div.ed-row-actions", {},
        small("←", `Avancer la ${label}`, () => move(i, -1), i === 0),
        small("→", `Reculer la ${label}`, () => move(i, 1), i === pages.length - 1),
        small("↻", `Tourner la ${label}`, () => void run("", async () => {
          page.rotate = (page.rotate + 90) % 360;
          // Les ajouts suivent la feuille : on les retire plutôt que de les laisser au mauvais endroit.
          const lost = page.marks.length > 0;
          page.marks = [];
          page.thumb = await draw(page, 220);
          render();
          if (lost) return "Page tournée. Les textes et signatures ajoutés sur cette page ont été retirés.";
        })),
        small("✕", `Supprimer la ${label}`, () => { pages.splice(i, 1); render(); })));
    })));
    const zip = (label: string, make: () => Promise<{ name: string; data: Uint8Array }[]>, suffix: string) =>
      h("button.ed-small", { type: "button", onclick: () => void run("Préparation du ZIP…", async () => saveFile(createZip(await make()), `${name}-${suffix}.zip`, "application/zip")) }, label);
    const number = (i: number) => String(i + 1).padStart(3, "0");
    panel.replaceChildren(
      h("fieldset", {}, h("legend", {}, "Fichiers"), picker("+ Ajouter un PDF ou une image"), h("p.ed-note", {}, "Glissez les pages pour changer leur ordre. Cliquez sur une page pour écrire ou signer dessus.")),
      h("fieldset", {}, h("legend", {}, "Sur toutes les pages"),
        h("label.ed-check", {}, h("input", { type: "checkbox", checked: options.numbers, onchange: (e: Event) => { options.numbers = (e.target as HTMLInputElement).checked; } }), "Numéros de page"),
        h("div.ed-grid", {}, h("label.ed-wide", {}, "Filigrane (texte en travers)", h("input", { value: options.watermark, placeholder: "Exemple : BROUILLON", oninput: (e: Event) => { options.watermark = (e.target as HTMLInputElement).value.trim(); } })))),
      h("fieldset", {}, h("legend", {}, "Autres téléchargements"), h("div.ed-row-actions", {},
        zip("Un PDF par page", async () => {
          const out = [];
          for (const [i, page] of pages.entries()) out.push({ name: `page-${number(i)}.pdf`, data: await buildPdf(files, [page], { ...options, numbers: false }) });
          return out;
        }, "pages"),
        zip("Pages en images JPG", async () => {
          // On relit le PDF final : les images contiennent les textes, signatures et numéros.
          const final = await openPdf(await buildPdf(files, pages, options));
          const out = [];
          for (let i = 0; i < pages.length; i++) {
            const page = await final.getPage(i + 1);
            const canvas = h("canvas");
            const viewport = page.getViewport({ scale: 2 });
            canvas.width = Math.round(viewport.width);
            canvas.height = Math.round(viewport.height);
            await page.render({ canvas, viewport }).promise;
            const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", 0.9));
            out.push({ name: `page-${number(i)}.jpg`, data: new Uint8Array(await blob!.arrayBuffer()) });
          }
          return out;
        }, "images"))),
    );
  }

  /* ── Une page : écrire et signer ────────────────────────────────────────── */

  function renderPage(page: Page): void {
    const sheet = h("div.pdf-page");
    const place = (mark: Mark) => { page.marks.push(mark); selected = mark; renderPage(page); };

    function markElement(mark: Mark): HTMLElement {
      const el = h("button.pdf-mark", { type: "button", aria: { pressed: String(mark === selected), label: mark.text ? `Texte : ${mark.text}` : "Signature" } }, mark.image ? h("img", { src: mark.image, alt: "" }) : (mark.text ?? ""));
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

    const width = Math.min(820, stage.clientWidth || 820);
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
      h("button.ed-small", { type: "button", onclick: () => { open = null; selected = null; render(); } }, "← Toutes les pages"),
      h("fieldset", {}, h("legend", {}, `Page ${pages.indexOf(page) + 1}`),
        h("button.btn.btn-primary", { type: "button", onclick: () => place({ x: 0.35, y: 0.4, size: 0.028, text: "Votre texte", color: "#16204a" }) }, "Ajouter du texte")),
      ...(mark ? [h("fieldset", {}, h("legend", {}, mark.image ? "Signature choisie" : "Texte choisi"), h("div.ed-grid", {},
        mark.image ? null : h("label.ed-wide", {}, "Texte", h("textarea", { rows: 3, value: mark.text ?? "", oninput: (e: Event) => change({ text: (e.target as HTMLTextAreaElement).value }) })),
        h("label", {}, "Taille", h("input", { type: "range", min: mark.image ? "0.08" : "0.012", max: mark.image ? "0.7" : "0.12", step: "0.002", value: String(mark.size), oninput: (e: Event) => change({ size: Number((e.target as HTMLInputElement).value) }) })),
        mark.image ? null : h("label", {}, "Couleur", h("input", { type: "color", value: mark.color ?? "#000000", oninput: (e: Event) => change({ color: (e.target as HTMLInputElement).value }) }))),
        h("button.ed-small", { type: "button", onclick: () => { page.marks = page.marks.filter((m) => m !== mark); selected = null; renderPage(page); } }, "Retirer"))] : []),
      signaturePad((image) => place({ x: 0.55, y: 0.8, size: 0.3, image })),
      h("p.ed-note", {}, "Faites glisser un ajout pour le déplacer, ou utilisez les flèches du clavier. Cette signature est une image : elle n'est pas certifiée comme une signature électronique qualifiée."),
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
    const pad = h("canvas.pdf-pad", { width: 720, height: 280, aria: { label: "Zone pour dessiner votre signature" } });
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
      if (x1 <= x0) { status.textContent = "Dessinez d'abord votre signature dans le cadre."; return; }
      const crop = h("canvas", { width: x1 - x0 + 1, height: y1 - y0 + 1 });
      crop.getContext("2d")!.drawImage(pad, -x0, -y0);
      status.textContent = "";
      use(crop.toDataURL("image/png"));
    };
    return h("fieldset", {}, h("legend", {}, "Signature"), pad, h("div.ed-row-actions", {},
      h("button.ed-small", { type: "button", onclick: place }, "Placer la signature"),
      h("button.ed-small", { type: "button", onclick: () => { ctx.clearRect(0, 0, pad.width, pad.height); signature = ""; } }, "Effacer")));
  }

  /* ── Assemblage ─────────────────────────────────────────────────────────── */

  function render(): void {
    download.disabled = pages.length === 0;
    root.classList.toggle("ed--empty", pages.length === 0);
    if (open) return renderPage(open);
    if (pages.length) return renderGrid();
    panel.replaceChildren();
    stage.replaceChildren(h("div.pdf-drop", {}, h("h2", {}, "Déposez vos PDF ou vos images ici"), picker("Choisir des fichiers", true), h("p.ed-note", {}, "Réunir, trier, écrire, signer, numéroter, découper. Vos fichiers restent sur votre appareil.")));
  }

  const root: HTMLElement = h("div.ed", {
    ondragover: (e: DragEvent) => { if (e.dataTransfer?.types.includes("Files")) e.preventDefault(); },
    ondrop: (e: DragEvent) => { if (e.dataTransfer?.files.length) { e.preventDefault(); void add([...e.dataTransfer.files]); } },
  }, editorBar("PDF", onBack, download), h("main.ed-body", { id: "home-main" }, panel, h("div.ed-view", {}, status, stage)));
  render();
  return root;
}
