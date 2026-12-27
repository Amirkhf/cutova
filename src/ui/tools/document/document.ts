import { Editor, type JSONContent } from "@tiptap/core";
import { SHEET_FONTS } from "../../../core/export/pdf-fonts.ts";
import { PAGE_H } from "../../../core/export/dom-to-pdf.ts";
import { tr } from "../../../i18n/tr.ts";
import type { MountOptions } from "../../../main.ts";
import { projectBar } from "../../cloud/project-bar.ts";
import { filePicker, h, saveFile } from "../../dom.ts";
import type { IconName } from "../../editors/icons.ts";
import { photoPanel } from "../../editors/photo-search.ts";
import { fileName, sheetStage } from "../../editors/sheet-stage.ts";
import { button, createPop, redraw, swatch, title as heading } from "../../editors/studio.ts";
import { DEFAULT_STYLE, DOC_TEMPLATES, type DocStyle, type DocTemplate } from "./doc-templates.ts";
import { MARGIN, pagination, type Layout } from "./pages.ts";
import { extensions, INKS, MARKERS } from "./schema.ts";
import "../../editors/sheet-fonts.css";
import "./document.css";

interface Saved { name: string; style: DocStyle; doc: JSONContent }
const KEY = "cutova-document";
type Tab = "models" | "plan" | "insert" | "style" | "help";
const TABS: [Tab, string, IconName, string][] = [["models", tr("Modèles", "Templates"), "layout", ""], ["plan", tr("Plan", "Outline"), "list-checks", "st-tab--text"], ["insert", tr("Insérer", "Insert"), "plus", "st-tab--uploads"], ["style", "Style", "palette", "st-tab--style"], ["help", tr("Conseils", "Tips"), "graduation-cap", "st-tab--projects"]];
const INK_NAMES: Record<string, string> = { accent: tr("Couleur du document", "Document colour"), rouge: tr("Rouge", "Red"), vert: tr("Vert", "Green"), bleu: tr("Bleu", "Blue"), gris: tr("Gris", "Grey"), jaune: tr("Jaune", "Yellow"), rose: tr("Rose", "Pink") };
const INK_COLORS: Record<string, string> = { rouge: "#b42318", vert: "#0b7a55", bleu: "#1935c4", gris: "#535d78" };
const MARK_COLORS: Record<string, string> = { jaune: "#ffec99", vert: "#c6f0d2", rose: "#ffd0e0", bleu: "#cfe2ff" };

/** Conseils de rédaction : des questions simples, jamais du texte tout fait à rendre tel quel. */
const TIPS: [string, string[]][] = [
  [tr("Rapport de stage", "Internship report"), [tr("Demandez à votre maître de stage ce que vous pouvez publier : chiffres, noms, photos.", "Ask your supervisor what you may publish: figures, names, photos."), tr("Une mission = une situation, une action, un résultat.", "One task = a situation, an action, a result."), tr("Expliquez chaque mot de métier la première fois.", "Explain each technical word the first time."), tr("Légendez chaque photo et citez-la dans le texte.", "Caption every photo and mention it in the text.")]],
  [tr("Avant de rendre", "Before handing in"), [tr("Relisez à voix haute : on entend les phrases trop longues.", "Read aloud: you hear sentences that are too long."), tr("Vérifiez les noms propres et les dates.", "Check names and dates."), tr("Faites relire par quelqu'un avec « Partager ».", "Have someone proofread it with “Share”.")]],
];

const readFile = (file: Blob) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = no; r.readAsDataURL(file); });

/** Réduit une image à la largeur utile d'une page imprimée : le document reste léger. */
async function lighten(file: Blob): Promise<string> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const k = Math.min(1, 1500 / Math.max(bitmap.width, bitmap.height));
  if (k === 1 && file.size < 300_000 && /png|jpeg/.test(file.type)) return readFile(file);
  const canvas = h("canvas", { width: Math.round(bitmap.width * k), height: Math.round(bitmap.height * k) });
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL(file.type === "image/png" ? "image/png" : "image/jpeg", 0.85);
}

function load(): Saved | null {
  try { const s = JSON.parse(localStorage.getItem(KEY) ?? "null") as Saved | null; return s?.doc ? { ...s, style: { ...DEFAULT_STYLE, ...s.style } } : null; } catch { return null; }
}
function cleanStyle(s: Partial<DocStyle> = {}): DocStyle {
  const font = (f: unknown, d: string) => (SHEET_FONTS.includes(String(f)) ? String(f) : d);
  const num = (n: unknown, min: number, max: number, d: number) => (Number(n) >= min && Number(n) <= max ? Number(n) : d);
  return { title: font(s.title, DEFAULT_STYLE.title), text: font(s.text, DEFAULT_STYLE.text), size: num(s.size, 11, 24, DEFAULT_STYLE.size), line: num(s.line, 1, 2.5, DEFAULT_STYLE.line), accent: /^#[\da-f]{6}$/i.test(String(s.accent)) ? s.accent! : DEFAULT_STYLE.accent, numbered: s.numbered === true, pageNumbers: s.pageNumbers !== false, header: typeof s.header === "string" ? s.header.slice(0, 120) : "" };
}

export function mount({ file: firstFile }: MountOptions): HTMLElement {
  const saved = load();
  let style = cleanStyle(saved?.style);
  let tab: Tab = saved ? "plan" : "models";
  let layout: Layout = { pages: 1, headings: [] };

  const pageLayer = h("div.dc-pages");
  const host = h("div.dc-host");
  const paper = h("div.dc", {}, host, pageLayer);
  const bands = h("div.dc-bands", { aria: { hidden: "true" } });
  const stage = sheetStage("", 1.2);
  const view = h("div.dc-view", {}, stage.el);
  view.dataset.scroll = "";
  const status = h("p.st-status", { role: "status" });
  const bar = h("div.st-tools", { role: "toolbar", aria: { label: tr("Mise en forme", "Formatting") } });
  const rail = h("nav.st-rail", { aria: { label: tr("Outils du document", "Document tools") } });
  const body = h("div.st-panel-body");
  const panel = h("aside.st-panel", {}, body, button(tr("Fermer le panneau", "Close panel"), "caret-left", { cls: "st-close", onclick: () => { panel.hidden = true; drawPanel(); } }));
  const name = h("input.st-name", { value: saved?.name ?? tr("Mon document", "My document"), maxLength: 120, aria: { label: tr("Nom du document", "Document name") }, oninput: () => changed() });
  const say = (m: string) => { status.textContent = m; };

  const pages = pagination(onLayout, () => style);
  const editor = new Editor({
    element: host, injectCSS: false, extensions: [...extensions, pages.extension],
    editorProps: { attributes: { class: "dc-text", "aria-label": tr("Texte du document", "Document text"), role: "textbox", "aria-multiline": "true", spellcheck: "true" }, handlePaste: (_v, e) => takeImages([...(e.clipboardData?.files ?? [])]), handleDrop: (_v, e) => takeImages([...(e.dataTransfer?.files ?? [])]) },
    onUpdate: () => { if (!editor.state.doc.eq(loaded)) changed(); }, onSelectionUpdate: () => drawBar(), onTransaction: () => drawBar(),
  });
  /** Contenu tel qu'il a été ouvert : l'afficher n'est pas une modification. */
  let loaded = editor.state.doc;
  const setContent = (content: JSONContent | string) => { editor.commands.setContent(content, { emitUpdate: false }); loaded = editor.state.doc; };

  const cloud = projectBar<Saved>({
    kind: "doc", title: () => name.value, read: () => ({ name: name.value, style, doc: editor.getJSON() }),
    write: (data) => { name.value = String(data.name ?? "").slice(0, 120); style = cleanStyle(data.style); setContent(data.doc); tab = tab === "models" ? "plan" : tab; applyStyle(); drawPanel(); },
    readonly: (on) => { if (editor.isEditable === on) editor.setEditable(!on, false); panel.inert = rail.inert = bar.inert = name.disabled = on; },
  });
  const downloads = button(tr("Télécharger", "Download"), "download-simple", { cls: "st-key", text: true });
  const root = h("div.dz.dcz", {}, h("header.st-top", {}, h("a.st-logo", { href: tr("/fr/", "/"), title: tr("Accueil", "Home"), aria: { label: tr("Accueil de Cutova", "Cutova home") } }, h("img", { src: "/favicon.svg", alt: "", width: 28, height: 28 })), name, status, h("div.st-actions", {}, ...cloud.nodes, downloads)), rail, panel, h("div.st-main", {}, cloud.banner, bar, view));
  const pop = createPop(root);
  root.append(pop.el);
  downloads.replaceWith(pop.button(tr("Télécharger", "Download"), "download-simple", () => [
    h("button.st-download.is-main", { type: "button", onclick: () => void exportPdf() }, h("strong", {}, "PDF"), h("span", {}, tr("Pour rendre ou imprimer", "To hand in or print"))),
    h("button.st-download", { type: "button", onclick: () => void exportLocked() }, h("strong", {}, tr("PDF protégé", "Protected PDF")), h("span", {}, tr("S'ouvre avec un mot de passe", "Opens with a password"))),
    h("button.st-download", { type: "button", onclick: () => void exportDocx() }, h("strong", {}, "Word (.docx)"), h("span", {}, tr("Pour continuer dans Word ou Google Docs", "To continue in Word or Google Docs"))),
    h("button.st-download", { type: "button", onclick: () => { saveFile(editor.getText({ blockSeparator: "\n\n" }), `${fileName(name.value)}.txt`, "text/plain"); pop.close(); } }, h("strong", {}, tr("Texte simple", "Plain text")), h("span", {}, ".txt")),
  ], { cls: "st-key", text: true }));

  /* ── Pages ─────────────────────────────────────────────────────────── */
  function onLayout(next: Layout): void {
    layout = next;
    paper.style.height = `${next.pages * PAGE_H}px`;
    const at = (i: number, y: number, cls: string, text: string) => { const p = h(`p.${cls}` as "p", {}, text); p.style.top = `${i * PAGE_H + y}px`; return p; };
    // Ni numéro ni en-tête sur la première page, comme sur une couverture.
    pageLayer.replaceChildren(...Array.from({ length: next.pages }, (_, i) => i).filter((i) => i > 0).flatMap((i) => [...(style.pageNumbers ? [at(i, PAGE_H - 52, "dc-folio", String(i + 1))] : []), ...(style.header ? [at(i, 34, "dc-head", style.header)] : [])]));
    bands.replaceChildren(...Array.from({ length: next.pages - 1 }, (_, i) => { const b = h("i" as "span"); b.style.top = `${((i + 1) / next.pages) * 100}%`; return b; }));
    for (const toc of host.querySelectorAll<HTMLElement>("[data-toc]")) {
      const rows = next.headings.filter((x) => x.text.trim()).map((x) => h("button.dc-toc", { type: "button", onclick: () => goTo(x.pos), className: `dc-toc dc-toc${x.level}` }, h("span", {}, `${x.number ? `${x.number}  ` : ""}${x.text}`), h("i.dc-lead" as "i"), h("span", {}, String(x.page))));
      const before = toc.offsetHeight;
      toc.replaceChildren(...(rows.length ? rows : [h("p", {}, tr("Le sommaire se remplit avec vos titres.", "The contents fill in with your headings."))]));
      // Un sommaire plus long peut changer les pages suivantes : une seconde passe suffit.
      if (Math.abs(toc.offsetHeight - before) > 4) pages.refresh(60);
    }
    stage.fit();
    if (tab === "plan" && !panel.hidden) drawPanel();
    count();
  }
  function count(): void {
    const words = editor.getText().split(/\s+/).filter((w) => /[\p{L}\d]/u.test(w)).length;
    say(`${layout.pages} page${layout.pages > 1 ? "s" : ""}, ${words} ${tr(words > 1 ? "mots" : "mot", words === 1 ? "word" : "words")}`);
  }
  const goTo = (pos: number) => { editor.chain().setTextSelection(pos + 1).focus().run(); const dom = editor.view.nodeDOM(pos) as HTMLElement | null; dom?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); };

  function applyStyle(): void {
    const s = paper.style;
    s.setProperty("--dc-accent", style.accent);
    s.setProperty("--dc-title", `"${style.title}"`);
    s.setProperty("--dc-font", `"${style.text}"`);
    s.setProperty("--dc-size", `${style.size}px`);
    s.setProperty("--dc-line", String(style.line));
    pages.refresh(0);
    void document.fonts.ready.then(() => pages.refresh(60));
  }

  let timer = 0;
  function changed(): void {
    cloud.touch();
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      count();
      if (cloud.remote) { cloud.changed(); return; }
      try { localStorage.setItem(KEY, JSON.stringify({ name: name.value, style, doc: editor.getJSON() })); } catch { say(tr("Trop lourd pour être gardé sur cet appareil : cliquez sur « Enregistrer en ligne ».", "Too heavy to keep on this device: click “Save online”.")); }
    }, 400);
  }

  /* ── Images ────────────────────────────────────────────────────────── */
  async function addImage(file: Blob): Promise<void> {
    try { editor.chain().focus().setImage({ src: await lighten(file) }).run(); } catch { say(tr("Cette image ne peut pas être lue. Essayez en JPG ou PNG.", "This image cannot be read. Try JPG or PNG.")); }
  }
  function takeImages(files: File[]): boolean {
    const images = files.filter((f) => f.type.startsWith("image/"));
    for (const f of images) void addImage(f);
    return images.length > 0;
  }

  /* ── Barre de mise en forme ────────────────────────────────────────── */
  const LOOKS: [string, string][] = [["p", tr("Texte", "Text")], ["title", tr("Grand titre", "Big title")], ["subtitle", tr("Sous-titre", "Subtitle")], ["1", tr("Titre 1", "Heading 1")], ["2", tr("Titre 2", "Heading 2")], ["3", tr("Titre 3", "Heading 3")], ["note", tr("Encadré", "Callout")], ["caption", tr("Légende", "Caption")], ["quote", tr("Citation", "Quote")]];
  const lookNow = () => (editor.isActive("heading") ? String(editor.getAttributes("heading").level) : editor.isActive("blockquote") ? "quote" : (editor.getAttributes("paragraph").look ?? "p"));
  function setLook(v: string): void {
    const c = editor.chain().focus();
    if (editor.isActive("blockquote") && v !== "quote") c.lift("blockquote");
    if (/^\d$/.test(v)) c.setHeading({ level: Number(v) as 1 | 2 | 3 }).run();
    else if (v === "quote") c.setParagraph().wrapIn("blockquote").run();
    else c.setParagraph().updateAttributes("paragraph", { look: v === "p" ? null : v }).run();
  }
  const align = (v: string | null) => editor.chain().focus().updateAttributes("paragraph", { align: v }).updateAttributes("heading", { align: v }).run();
  let drawing = 0;
  function drawBar(): void {
    if (drawing) return;
    drawing = requestAnimationFrame(() => {
      drawing = 0;
      const on = (n: string) => editor.isActive(n);
      const act = (label: string, i: IconName, run: () => void, pressed?: boolean, disabled = false) => button(label, i, { onclick: run, pressed, disabled });
      const chain = () => editor.chain().focus();
      const select = h("select.st-font", { aria: { label: tr("Style du paragraphe", "Paragraph style") }, onchange: () => setLook(select.value) }, ...LOOKS.map(([v, l]) => h("option", { value: v, selected: v === lookNow() }, l)));
      select.dataset.k = "look";
      const a = editor.getAttributes(on("heading") ? "heading" : "paragraph").align ?? null;
      const image = on("image");
      redraw(bar,
        act(tr("Annuler", "Undo"), "arrow-u-up-left", () => chain().undo().run(), undefined, !editor.can().undo()), act(tr("Rétablir", "Redo"), "arrow-u-up-right", () => chain().redo().run(), undefined, !editor.can().redo()),
        ...(image ? [
          h("span.st-hint", {}, tr("Largeur de l'image", "Image width")), ...[40, 60, 80, 100].map((w) => button(`${w} %`, null, { pressed: editor.getAttributes("image").width === w, onclick: () => chain().updateAttributes("image", { width: w }).run() })),
          pop.button(tr("Description", "Description"), "text-aa", () => { const f = h("input", { value: editor.getAttributes("image").alt ?? "", oninput: () => editor.commands.updateAttributes("image", { alt: f.value }), aria: { label: tr("Description de l'image", "Image description") } }); return [h("label.st-field", {}, tr("Pour les personnes qui ne voient pas l'image", "For people who cannot see the image"), f)]; }, { text: true }),
          act(tr("Supprimer l'image", "Delete image"), "trash", () => chain().deleteSelection().run()),
        ] : [
          select,
          act(tr("Gras", "Bold"), "text-b", () => chain().toggleBold().run(), on("bold")), act(tr("Italique", "Italic"), "text-italic", () => chain().toggleItalic().run(), on("italic")), act(tr("Souligné", "Underline"), "text-underline", () => chain().toggleUnderline().run(), on("underline")), act(tr("Barré", "Strikethrough"), "text-strikethrough", () => chain().toggleStrike().run(), on("strike")),
          pop.button(tr("Couleur du texte", "Text colour"), "drop-half", () => [
            heading(tr("Texte", "Text")), h("div.st-swatches", {}, ...INKS.map((v) => swatch(v === "accent" ? style.accent : INK_COLORS[v], INK_NAMES[v], () => { chain().setMark("ink", { value: v }).run(); pop.close(); })), button(tr("Noir", "Black"), null, { onclick: () => { chain().unsetMark("ink").run(); pop.close(); } })),
            heading(tr("Surligneur", "Highlighter")), h("div.st-swatches", {}, ...MARKERS.map((v) => swatch(MARK_COLORS[v], INK_NAMES[v], () => { chain().setMark("marker", { value: v }).run(); pop.close(); })), button(tr("Aucun", "None"), null, { onclick: () => { chain().unsetMark("marker").run(); pop.close(); } })),
          ]),
          act(tr("À gauche", "Left"), "text-align-left", () => align(null), !a), act(tr("Centré", "Centre"), "text-align-center", () => align("center"), a === "center"), act(tr("À droite", "Right"), "text-align-right", () => align("right"), a === "right"), act(tr("Justifié", "Justify"), "text-align-justify", () => align("justify"), a === "justify"),
          act(tr("Liste à puces", "Bullet list"), "list-bullets", () => chain().toggleBulletList().run(), on("bulletList")), act(tr("Liste numérotée", "Numbered list"), "list-numbers", () => chain().toggleOrderedList().run(), on("orderedList")),
          pop.button(tr("Lien", "Link"), "link-simple", () => {
            const f = h("input", { type: "url", value: editor.getAttributes("link").href ?? "https://", aria: { label: tr("Adresse du lien", "Link address") } });
            return [h("label.st-field", {}, tr("Sélectionnez un texte, puis collez l'adresse", "Select text, then paste the address"), f), button(tr("Ajouter le lien", "Add link"), null, { cls: "st-key", onclick: () => { chain().extendMarkRange("link").setLink({ href: f.value.trim() }).run(); pop.close(); } }), on("link") && button(tr("Retirer le lien", "Remove link"), null, { onclick: () => { chain().extendMarkRange("link").unsetLink().run(); pop.close(); } })];
          }, { pressed: on("link") }),
          on("table") && pop.button(tr("Tableau", "Table"), "table", () => [
            [tr("Ajouter une ligne", "Add row"), () => chain().addRowAfter().run()], [tr("Ajouter une colonne", "Add column"), () => chain().addColumnAfter().run()], [tr("Supprimer la ligne", "Delete row"), () => chain().deleteRow().run()], [tr("Supprimer la colonne", "Delete column"), () => chain().deleteColumn().run()], [tr("Fusionner les cases", "Merge cells"), () => chain().mergeCells().run()], [tr("Séparer la case", "Split cell"), () => chain().splitCell().run()], [tr("Supprimer le tableau", "Delete table"), () => { chain().deleteTable().run(); pop.close(); }],
          ].map(([l, f]) => button(l as string, null, { onclick: f as () => void })), { text: true, pressed: true }),
        ]));
    });
  }

  /* ── Panneaux ──────────────────────────────────────────────────────── */
  function useTemplate(t: DocTemplate): void {
    if (!editor.isEmpty && !confirm(tr("Remplacer le document actuel par ce modèle ? « Annuler » permet de revenir en arrière.", "Replace the current document with this template? Undo brings it back."))) return;
    style = { ...DEFAULT_STYLE, ...t.style };
    if (t.id !== "vide") name.value = t.name;
    editor.commands.setContent(t.html);
    applyStyle();
    tab = "plan";
    drawPanel();
    view.scrollTop = 0;
    editor.commands.focus("start");
  }
  async function importFile(file: File): Promise<void> {
    try {
      if (/\.docx$/i.test(file.name)) {
        say(tr("Lecture du fichier Word…", "Reading the Word file…"));
        const { default: mammoth } = await import("mammoth");
        const { value } = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() }, { styleMap: ["p[style-name='Title'] => p.title:fresh", "p[style-name='Titre'] => p.title:fresh"] });
        editor.commands.setContent(value.replaceAll('<p class="title">', '<p data-look="title">'));
      } else if (/\.(txt|md)$/i.test(file.name)) {
        const text = await file.text();
        editor.commands.setContent(text.split(/\n{2,}|\r\n\r\n/).map((block): JSONContent => { const m = /^(#{1,3})\s+(.+)$/.exec(block.trim()); const t = (m?.[2] ?? block).trim(); return { type: m ? "heading" : "paragraph", attrs: m ? { level: m[1].length } : {}, content: t ? [{ type: "text", text: t }] : [] }; }));
      } else { say(tr("Choisissez un fichier Word (.docx) ou texte. Un ancien .doc doit d'abord être enregistré en .docx.", "Choose a Word (.docx) or text file. Save an old .doc as .docx first.")); return; }
      name.value = file.name.replace(/\.\w+$/, "");
      tab = "plan";
      drawPanel();
    } catch (error) { console.error(error); say(tr("Ce fichier n'a pas pu être lu.", "This file could not be read.")); }
  }
  const set = (change: Partial<DocStyle>) => { style = { ...style, ...change }; applyStyle(); drawPanel(); changed(); };

  const PANELS: Record<Tab, () => (Node | null | false)[]> = {
    models: () => [h("h2", {}, tr("Commencer", "Start")), filePicker(tr("Ouvrir un fichier Word", "Open a Word file"), ".docx,.txt,.md", ([f]) => void importFile(f), { main: true }), heading(tr("Modèles", "Templates")), h("div.dc-models", {}, ...DOC_TEMPLATES.map((t) => { const b = h("button.dc-model", { type: "button", onclick: () => useTemplate(t) }, h("i" as "span"), h("strong", {}, t.name), h("span", {}, t.note)); (b.firstElementChild as HTMLElement).style.background = t.style.accent ?? DEFAULT_STYLE.accent; b.dataset.k = t.id; return b; }))],
    plan: () => [h("h2", {}, tr("Plan du document", "Document outline")), layout.headings.length ? h("div.dc-plan", {}, ...layout.headings.map((x) => { const b = h("button", { type: "button", className: `dc-plan${x.level}`, onclick: () => goTo(x.pos) }, h("span", {}, `${x.number} ${x.text || "…"}`), h("small", {}, String(x.page))); return b; })) : h("p.st-small", {}, tr("Vos titres apparaîtront ici. Choisissez « Titre 1 » dans la barre du haut.", "Your headings will appear here. Pick “Heading 1” in the top bar."))],
    insert: () => [
      h("h2", {}, tr("Insérer", "Insert")), h("div.st-grid2", {},
        button(tr("Tableau", "Table"), "table", { text: true, onclick: () => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run() }), button(tr("Encadré", "Callout"), "note", { text: true, onclick: () => setLook("note") }),
        button(tr("Sommaire", "Contents"), "list-bullets", { text: true, onclick: () => { editor.chain().focus().insertContent({ type: "toc" }).run(); pages.refresh(0); } }), button(tr("Saut de page", "Page break"), "arrows-split", { text: true, onclick: () => editor.chain().focus().insertContent([{ type: "pageBreak" }, { type: "paragraph" }]).run() }),
        button(tr("Ligne", "Line"), "minus", { text: true, onclick: () => editor.chain().focus().setHorizontalRule().run() }), button(tr("Date du jour", "Today's date"), "calendar-blank", { text: true, onclick: () => editor.chain().focus().insertContent(new Date().toLocaleDateString(tr("fr-FR", "en-GB"), { day: "numeric", month: "long", year: "numeric" })).run() })),
      heading("Images"), filePicker(tr("Mes images", "My images"), "image/*", (files) => { takeImages(files); }, { multiple: true }), ...photoPanel((blob) => void addImage(blob)),
    ],
    style: () => {
      const custom = h("input", { type: "color", value: style.accent, oninput: () => { style.accent = custom.value; applyStyle(); }, onchange: () => set({ accent: custom.value }), aria: { label: tr("Autre couleur", "Other colour") } });
      const fonts = (label: string, k: "title" | "text") => { const s = h("select", { onchange: () => set({ [k]: s.value }) }, ...SHEET_FONTS.map((f) => h("option", { value: f, selected: f === style[k] }, f))); s.dataset.k = k; return h("label.st-field", {}, label, s); };
      const check = (label: string, k: "numbered" | "pageNumbers") => h("label.st-check", {}, h("input", { type: "checkbox", checked: style[k], onchange: () => set({ [k]: !style[k] }) }), label);
      const head = h("input", { value: style.header, maxLength: 120, placeholder: tr("Nom, titre du rapport…", "Name, report title…"), onchange: () => set({ header: head.value }) });
      return [
        h("h2", {}, "Style"), heading(tr("Couleur des titres", "Heading colour")), h("div.st-swatches", {}, ...["#2546eb", "#0b7a55", "#b42318", "#7c3aed", "#d1397c", "#c25a00", "#0e7490", "#1f2937"].map((c) => swatch(c, tr("Couleur", "Colour"), () => set({ accent: c }), c === style.accent)), custom),
        fonts(tr("Police des titres", "Heading font"), "title"), fonts(tr("Police du texte", "Text font"), "text"),
        heading(tr("Taille du texte", "Text size")), h("div.st-chips", {}, ...[[13.3, "10"], [14.7, "11"], [15, "11,3"], [16, "12"], [17.3, "13"]].map(([v, l]) => button(String(l), null, { pressed: style.size === v, onclick: () => set({ size: v as number }) }))),
        heading(tr("Interligne", "Line spacing")), h("div.st-chips", {}, ...[1.15, 1.3, 1.5, 1.7, 2].map((v) => button(v.toLocaleString(tr("fr-FR", "en-GB")), null, { pressed: style.line === v, onclick: () => set({ line: v }) }))),
        heading(tr("Pages", "Pages")), check(tr("Numéros de page", "Page numbers"), "pageNumbers"), check(tr("Numéroter les titres (1, 1.1, 1.2)", "Number headings (1, 1.1, 1.2)"), "numbered"), h("label.st-field", {}, tr("En-tête des pages", "Page header"), head),
      ];
    },
    help: () => [h("h2", {}, tr("Conseils", "Tips")), ...TIPS.flatMap(([t, list]) => [heading(t), h("ul.dc-tips", {}, ...list.map((x) => h("li", {}, x)))])],
  };
  function drawPanel(): void {
    redraw(rail, ...TABS.map(([id, label, i, cls]) => button(label, i, { text: true, pressed: id === tab && !panel.hidden, cls: `st-tab ${cls}`, onclick: () => { panel.hidden = tab === id && !panel.hidden; tab = id; drawPanel(); body.scrollTop = 0; } })));
    redraw(body, ...PANELS[tab]());
  }

  /* ── Télécharger ───────────────────────────────────────────────────── */
  async function exporting(run: () => Promise<void>): Promise<void> {
    pop.close();
    say(tr("Préparation du fichier…", "Preparing the file…"));
    try { await run(); say(tr("Votre document est téléchargé.", "Your document is downloaded.")); } catch (error) { console.error(error); say(tr("Le fichier n'a pas pu être créé.", "The file could not be created.")); }
  }
  const exportPdf = () => exporting(() => stage.download(name.value));
  const exportLocked = async () => {
    pop.close();
    const password = await (await import("../pdf-lock/password.ts")).askPassword();
    if (password) await exporting(async () => { const { lockPdf } = await import("../../../core/pdf/lock.ts"); saveFile(await lockPdf(await stage.pdf(name.value), password) as BlobPart, `${fileName(name.value)}-${tr("protege", "protected")}.pdf`, "application/pdf"); });
  };
  const exportDocx = () => exporting(async () => { const { toDocx } = await import("./docx.ts"); saveFile(await toDocx(editor.getJSON(), style, name.value), `${fileName(name.value)}.docx`, "application/vnd.openxmlformats-officedocument.wordprocessingml.document"); });

  paper.style.setProperty("--dc-top", `${MARGIN.top}px`);
  stage.show(paper, false);
  stage.el.firstElementChild!.append(bands);
  if (saved && !cloud.opening) try { setContent(saved.doc); } catch { /* document abîmé : on repart d'une page blanche */ }
  if (matchMedia("(max-width: 900px)").matches) panel.hidden = !!saved;
  requestAnimationFrame(() => {
    applyStyle();
    drawPanel();
    drawBar();
    root.dataset.ready = "";
    const wanted = DOC_TEMPLATES.find((t) => t.id === new URLSearchParams(location.search).get("template"));
    if (wanted && !cloud.opening) useTemplate(wanted);
    if (firstFile) void importFile(firstFile);
  });
  return root;
}
