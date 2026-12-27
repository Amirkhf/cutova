/** Panneaux de gauche : un par bouton du menu à icônes. */
import { isFrench, tr } from "../../../i18n/tr.ts";
import { TOOLS, toolPath } from "../../../catalog.ts";
import { filePicker, h } from "../../dom.ts";
import { encode } from "uqr";
import { button, colors, range, swatch, title, usedColors, type Ed } from "./ed.ts";
import { icon, svg, type IconName } from "./icons.ts";
import { drawDesign, fitText, FONTS, fontOf, reformat, type Design, type El } from "./scene.ts";
import { mainColors } from "./filters.ts";
import { MOCKUPS } from "./mockups.ts";
import { luminance, mapColors, PAIRS, PALETTES, paletteMap } from "./styles.ts";
import { CIRCLE, FRAMES, GRIDS, SHAPES } from "./shapes.ts";
import { allDocs, erase, get, type SavedDoc } from "./store.ts";
import { blankDesign, DESIGN_FORMATS, element, fromTemplate, newDoc, newId, TEMPLATES } from "./templates.ts";

export interface PanelTools { loadImages(pages: Design[]): Promise<void>; loadFonts(names: Iterable<string>): Promise<unknown> }
type Panel = (ed: Ed, body: HTMLElement, tools: PanelTools) => void;
export const TABS: [id: string, label: string, icon: IconName][] = [
  ["templates", tr("Modèles", "Templates"), "layout"], ["elements", tr("Éléments", "Elements"), "shapes"], ["text", tr("Texte", "Text"), "text-t"], ["style", "Style", "palette"], ["uploads", tr("Importer", "Uploads"), "upload-simple"],
  ["draw", tr("Dessin", "Draw"), "pencil-line"], ["projects", tr("Projets", "Projects"), "folder"], ["apps", tr("Applis", "Apps"), "squares-four"], ["layers", tr("Calques", "Layers"), "stack"],
];

const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
export const matches = (keys: string, query: string) => plain(query).split(/\s+/).every((word) => plain(keys).includes(word.replace(/s$/, "")));
function search(label: string, value: string, set: (value: string) => void): HTMLElement {
  const input = h("input", { type: "search", placeholder: label, value, aria: { label }, oninput: () => set(input.value) });
  input.dataset.k = label;
  return h("label.st-search", {}, icon("magnifying-glass") as unknown as Node, input);
}
const chips = (list: [string, string][], value: string, set: (value: string) => void) => h("div.st-chips", {}, ...list.map(([id, label]) => button(label, null, { pressed: id === value, onclick: () => set(id) })));

/** Tuile à cliquer ou à glisser sur la page. */
function tile(ed: Ed, label: string, content: Node, make: () => El[], cls = ""): HTMLElement {
  return h("button.st-tile", { type: "button", draggable: true, className: `st-tile ${cls}`, title: label, aria: { label }, onclick: () => { ed.add(...make()); remember(label, content, make); }, ondragstart: (e) => { ed.drag = make; e.dataTransfer!.setData("text/plain", label); e.dataTransfer!.effectAllowed = "copy"; }, ondragend: () => { ed.drag = null; } }, content);
}
const recent: { label: string; content: Node; make: () => El[] }[] = [];
function remember(label: string, content: Node, make: () => El[]): void {
  const i = recent.findIndex((r) => r.label === label);
  if (i >= 0) recent.splice(i, 1);
  recent.unshift({ label, content: content.cloneNode(true), make });
  recent.length = Math.min(recent.length, 8);
}

/* ── Modèles ──────────────────────────────────────────────────────────────── */
const thumbs = new Map<string, HTMLCanvasElement>();
function thumb(ed: Ed, tools: PanelTools, key: string, make: () => Design): HTMLCanvasElement {
  const known = thumbs.get(key);
  if (known) return known;
  const page = make();
  const k = 340 / Math.max(page.w, page.h);
  const small = h("canvas", { width: Math.round(page.w * k), height: Math.round(page.h * k) });
  thumbs.set(key, small);
  const c = small.getContext("2d")!;
  void Promise.all([tools.loadImages([page]), tools.loadFonts(page.els.map((el) => el.font ?? ""))]).then(() => { for (const el of page.els) fitText(c, el); drawDesign(c, page, ed.images, { scale: k }); });
  return small;
}
const fit = (ed: Ed, pages: Design[]) => { const { format, w, h: height } = ed.page; return pages.map((p) => (p.format === format ? p : reformat(p, format, w, height))); };
let templateQuery = "";
let templateFormat = "";
const templates: Panel = (ed, body, tools) => {
  const list = h("div.st-templates");
  const chosen = () => templateFormat || ed.page.format;
  /** Un modèle remplace la page en cours ; s'il a plusieurs pages, on choisit d'abord. */
  const use = async (pages: Design[], all: boolean) => {
    await tools.loadImages(pages);
    const blank = ed.doc.pages.every((p) => !p.els.length);
    if (all) await ed.setPages(blank ? fit(ed, pages) : [...ed.doc.pages, ...fit(ed, pages)]);
    else await ed.setPages(ed.doc.pages.map((p, i) => (i === ed.index ? { ...fit(ed, pages)[0], notes: p.notes } : p)));
  };
  const detail = (id: string) => {
    const t = TEMPLATES.find((x) => x.id === id)!;
    const pages = () => fromTemplate(id);
    const count = t.count;
    body.replaceChildren(h("div.st-back", {}, button(tr("Retour", "Back"), "arrow-left", { onclick: () => templates(ed, body, tools) }), h("h2", {}, t.name)),
      button(`${tr("Ajouter les", "Add all")} ${count} pages`, "plus", { text: true, cls: "st-key", onclick: () => void use(pages(), true) }),
      h("p.st-small", {}, tr("Ou cliquez sur une page pour remplacer celle que vous voyez.", "Or click a page to replace the one you see.")),
      h("div.st-templates", {}, ...pages().map((_, i) => h("button.st-template", { type: "button", aria: { label: `${t.name}, page ${i + 1}` }, onclick: () => void use([pages()[i]], false) }, thumb(ed, tools, `${id}:${i}`, () => pages()[i])))));
  };
  const fill = () => {
    const found = TEMPLATES.filter((t) => (templateQuery ? matches(`${t.name} ${t.keys} ${DESIGN_FORMATS[t.format].name}`, templateQuery) : chosen() === "all" || t.format === chosen()));
    list.replaceChildren(...(templateQuery ? [] : [h("button.st-template.st-blank", { type: "button", onclick: () => void ed.setPages(ed.doc.pages.map((p, i) => (i === ed.index ? { ...blankDesign(p.format), w: p.w, h: p.h, notes: p.notes } : p))) }, tr("Page vide", "Blank page"))]),
      ...found.map((t) => h("button.st-template", { type: "button", aria: { label: `${tr("Modèle", "Template")} ${t.name}` }, onclick: () => (t.count > 1 ? detail(t.id) : void use(fromTemplate(t.id), false)) }, thumb(ed, tools, `${t.id}:0`, () => fromTemplate(t.id)[0]), h("span", {}, t.name, t.count > 1 ? h("small", {}, `${t.count} pages`) : null))),
      ...(found.length ? [] : [h("p.st-small", {}, tr("Aucun modèle trouvé. Essayez un autre mot.", "No template found. Try another word."))]));
  };
  const top = () => redraw2(body, search(tr("Chercher un modèle", "Search templates"), templateQuery, (v) => { templateQuery = v.trim(); fill(); }), chips([...Object.entries(DESIGN_FORMATS).filter(([id]) => TEMPLATES.some((t) => t.format === id)).map(([id, f]): [string, string] => [id, f.name.split(" ")[0]]), ["all", tr("Tous", "All")]], chosen(), (v) => { templateFormat = v; top(); fill(); }), list);
  top();
  fill();
};
const redraw2 = (body: HTMLElement, ...nodes: (Node | null | false)[]) => body.replaceChildren(...nodes.filter((n): n is Node => !!n));

/* ── Éléments ─────────────────────────────────────────────────────────────── */
interface Library { icons: [string, string][]; stickers: Record<string, [string, string][]> }
let library: Promise<Library> | null = null;
export const loadLibrary = () => (library ??= fetch("/elements/library.json").then((r) => r.json() as Promise<Library>).catch((e) => { library = null; throw e; }));
export const stickerFile = (markup: string) => new Blob([`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 32 32">${markup}</svg>`], { type: "image/svg+xml" });
const STICKER_GROUPS: Record<string, string> = { fetes: tr("Fêtes", "Holidays"), nature: "Nature", animaux: tr("Animaux", "Animals"), nourriture: tr("Nourriture", "Food"), objets: tr("Objets", "Objects"), visages: tr("Visages et signes", "Faces and signs") };
const stickerUrls = new Map<string, string>();
const PHOTOS = ["dusk", "sea", "city", "field", "sky", "bokeh"].map((n) => [`/backgrounds/${n}.webp`, `/backgrounds/${n}-thumb.webp`]);

let elementQuery = "";
export const searchElements = (query: string): void => { elementQuery = query; };
const elements: Panel = (ed, body) => {
  const w = ed.page.w;
  const out = h("div.st-sections");
  const shape = (d: string, i: number, name: string, box = 100, size = 0.22) => tile(ed, `${name} ${i + 1}`, svg(d, box) as unknown as Node, () => [element("shape", { d, box, w: w * size, h: w * size, fill: "#2546eb" })]);
  const image = (small: string, label: string, make: () => El[]) => tile(ed, label, h("img", { src: small, alt: "", loading: "lazy" }), make, "st-tile--photo");
  const sections: { id: string; name: string; icon: IconName; tiles: () => HTMLElement[]; wide?: boolean }[] = [];
  const row = (name: string, tiles: HTMLElement[], more?: () => void, wide = false) => h("section", {}, h("div.st-head", {}, title(name), more ? button(tr("Tout voir", "See all"), null, { k: `more-${name}`, onclick: more }) : null), h(wide ? "div.st-tiles.st-tiles--wide" : "div.st-tiles", {}, ...tiles));
  const sticker = ([keys, markup]: [string, string]) => {
    let url = stickerUrls.get(keys);
    if (!url) stickerUrls.set(keys, (url = URL.createObjectURL(stickerFile(markup))));
    const src = `sticker:${keys}`;
    const img = h("img", { src: url, alt: "", loading: "lazy" });
    return tile(ed, keys.split(" ").slice(0, 2).join(" "), img, () => [element("image", { src, w: w * 0.2, h: w * 0.2 })]);
  };
  const frames = () => FRAMES.map((d, i) => tile(ed, `${tr("Cadre", "Frame")} ${i + 1}`, svg(d, 100) as unknown as Node, () => [element("image", { d, w: w * 0.36, h: w * 0.36, zoom: 1 })], "st-tile--frame"));
  const grids = () => GRIDS.map((cells, i) => { const box = h("span.st-gridview"); for (const [x, y, cw, ch] of cells) { const c = h("i"); Object.assign(c.style, { left: `${x}%`, top: `${y}%`, width: `${cw}%`, height: `${ch}%` }); box.append(c); } return tile(ed, `${tr("Grille", "Grid")} ${i + 1}`, box, () => { const { w: pw, h: ph } = ed.page; const g = pw * 0.012; return cells.map(([x, y, cw, ch]) => element("image", { w: (cw / 100) * pw - g, h: (ch / 100) * ph - g, x: ((x + cw / 2) / 100) * pw, y: ((y + ch / 2) / 100) * ph, zoom: 1 })); }); });
  const table = (rows: number, cols: number) => tile(ed, `${tr("Tableau", "Table")} ${cols} × ${rows}`, icon("table") as unknown as Node, () => [element("table", { w: w * 0.7, h: w * 0.075 * rows, size: w * 0.022, font: "Schibsted Grotesk", fill: "#131a33", fill2: "#2546eb", stroke: "#cdd5e6", strokeW: w * 0.001, rows: Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (_, c) => (r ? "" : `${tr("Titre", "Heading")} ${c + 1}`))) })]);
  const chart = (kind: "bars" | "line" | "ring", label: string) => { const text = h("span", {}, label); return tile(ed, label, text, () => [element("chart", { chart: kind, w: w * 0.6, h: w * 0.34, size: w * 0.02, fill: "#2546eb", rows: [["A", "12"], ["B", "24"], ["C", "18"], ["D", "30"]] })], "st-tile--word"); };
  const lines = () => [tile(ed, tr("Ligne", "Line"), svg("M0 46H100V54H0Z", 100) as unknown as Node, () => [element("rect", { w: w * 0.5, h: w * 0.005 })]), tile(ed, tr("Flèche fine", "Thin arrow"), svg("M0 46H86L70 32 76 26 100 50 76 74 70 68 86 54H0Z", 100) as unknown as Node, () => [element("shape", { d: "M0 46H86L70 32 76 26 100 50 76 74 70 68 86 54H0Z", w: w * 0.3, h: w * 0.3 })]), tile(ed, tr("Pastille", "Dot"), svg(CIRCLE, 100) as unknown as Node, () => [element("ellipse", { w: w * 0.2, h: w * 0.2, fill: "#ffb627" })])];
  const mockups = () => MOCKUPS.map((m) => {
    // L'aperçu est dessiné par le même code que la page.
    const small = h("canvas", { width: 140, height: 140 });
    const size = m.ratio > 1 ? 122 : 122 * m.ratio;
    drawDesign(small.getContext("2d")!, { ...blankDesign("square"), w: 140, h: 140, bg: "#e4eafb", els: m.make(size, 70, 70) }, ed.images);
    return tile(ed, m.name, small, () => m.make(ed.page.w * (m.ratio > 1 ? 0.6 : 0.6 * m.ratio), ed.page.w / 2, ed.page.h / 2), "st-tile--mock");
  });
  sections.push(
    { id: "shapes", name: tr("Formes", "Shapes"), icon: "shapes", tiles: () => [...lines(), ...SHAPES.flatMap((g) => g.list.map((d, i) => shape(d, i, g.name)))] },
    { id: "frames", name: tr("Cadres photo", "Photo frames"), icon: "image", tiles: frames },
    { id: "grids", name: tr("Grilles de photos", "Photo grids"), icon: "layout", tiles: grids },
    { id: "mockups", name: tr("Maquettes", "Mockups"), icon: "device-mobile", tiles: mockups },
    { id: "photos", name: "Photos", icon: "image", wide: true, tiles: () => PHOTOS.map(([src, small], i) => image(small, `Photo ${i + 1}`, () => { ed.placeImage(src); return []; })) },
    { id: "charts", name: tr("Graphiques", "Charts"), icon: "chart-bar", wide: true, tiles: () => [chart("bars", tr("Barres", "Bars")), chart("line", tr("Courbe", "Line")), chart("ring", tr("Anneau", "Ring"))] },
    { id: "tables", name: tr("Tableaux", "Tables"), icon: "table", tiles: () => [table(3, 2), table(4, 3), table(5, 4)] });
  const draw = async (open = "") => {
    const lib = await loadLibrary().catch(() => ({ icons: [], stickers: {} }) as Library);
    const all = [...sections.slice(0, 1),
      { id: "stickers", name: "Illustrations", icon: "star" as IconName, tiles: () => Object.values(lib.stickers).flat().map(sticker) },
      { id: "icons", name: tr("Icônes", "Icons"), icon: "sparkle" as IconName, tiles: () => lib.icons.map(([keys, d], i) => shape(d, i, keys.split(" ")[0], 256, 0.14)) }, ...sections.slice(1)] as typeof sections;
    if (elementQuery) {
      const icons = lib.icons.filter(([k]) => matches(k, elementQuery)).map(([keys, d], i) => shape(d, i, keys.split(" ")[0], 256, 0.14));
      const stickers = Object.values(lib.stickers).flat().filter(([k]) => matches(k, elementQuery)).map(sticker);
      const shapes = SHAPES.filter((g) => matches(`${g.name} ${g.keys}`, elementQuery)).flatMap((g) => g.list.map((d, i) => shape(d, i, g.name)));
      const named = sections.slice(1).filter((s) => matches(s.name, elementQuery));
      redraw2(out, stickers.length > 0 && row("Illustrations", stickers), icons.length > 0 && row(tr("Icônes", "Icons"), icons), shapes.length > 0 && row(tr("Formes", "Shapes"), shapes), ...named.map((s) => row(s.name, s.tiles(), undefined, s.wide)),
        !(stickers.length + icons.length + shapes.length + named.length) && h("p.st-small", {}, tr("Rien trouvé. Essayez un mot plus simple : cœur, fête, flèche…", "Nothing found. Try a simpler word: heart, party, arrow…")));
      return;
    }
    const section = all.find((s) => s.id === open);
    if (section) {
      const back = h("div.st-back", {}, button(tr("Retour", "Back"), "arrow-left", { onclick: () => void draw() }), h("h2", {}, section.name));
      if (open === "stickers") redraw2(out, back, ...Object.entries(lib.stickers).map(([g, list]) => row(STICKER_GROUPS[g] ?? g, list.map(sticker))));
      else if (open === "shapes") redraw2(out, back, row(tr("Lignes", "Lines"), lines()), ...SHAPES.map((g) => row(g.name, g.list.map((d, i) => shape(d, i, g.name)))));
      else redraw2(out, back, h(section.wide ? "div.st-tiles.st-tiles--wide" : "div.st-tiles", {}, ...section.tiles()));
      body.scrollTop = 0;
      return;
    }
    redraw2(out, recent.length > 0 && row(tr("Utilisés récemment", "Recently used"), recent.slice(0, 4).map((r) => tile(ed, r.label, r.content.cloneNode(true), r.make))),
      h("div.st-cats", {}, ...all.map((s, i) => { const b = button(s.name, s.icon, { text: true, cls: `st-cat st-cat${i % 4}`, onclick: () => void draw(s.id) }); return b; })),
      ...all.map((s) => row(s.name, s.tiles().slice(0, s.wide ? 3 : 8), () => void draw(s.id), s.wide)));
  };
  redraw2(body, search(tr("Chercher : sapin, cœur, flèche…", "Search: tree, heart, arrow…"), elementQuery, (v) => { elementQuery = v.trim(); void draw(); }), out);
  void draw();
};

/* ── Texte ────────────────────────────────────────────────────────────────── */
const COMBOS: { name: string; bg: string; els: (Partial<El> & { text: string; size: number })[] }[] = [
  { name: tr("Affiche", "Poster"), bg: "#fff3d6", els: [{ text: tr("GRANDE FÊTE", "BIG PARTY"), size: 0.13, font: "Anton", fill: "#d7263d" }, { text: tr("samedi soir au village", "Saturday night in town"), size: 0.055, font: "Caveat", fill: "#131a33" }] },
  { name: tr("Élégant", "Elegant"), bg: "#f4ece4", els: [{ text: tr("Camille & Paul", "Camille & Paul"), size: 0.1, font: "Playfair Display", fill: "#3a1a10" }, { text: tr("LE 12 JUIN", "12 JUNE"), size: 0.032, font: "Lora", spacing: 0.3, fill: "#8a5a3b" }] },
  { name: tr("Néon", "Neon"), bg: "#17255c", els: [{ text: tr("Ouvert", "Open"), size: 0.16, font: "Pacifico", bold: false, fill: "#ffffff", fx: "neon", fxColor: "#ff4fa3" }, { text: tr("toute la nuit", "all night long"), size: 0.05, font: "Poppins", bold: false, fill: "#ffffff" }] },
  { name: tr("Surligné", "Highlighted"), bg: "#e9eeff", els: [{ text: tr("À ne pas rater", "Don't miss it"), size: 0.09, font: "Poppins", fill: "#131a33", fx: "box", fxColor: "#ffd23f", lineHeight: 1.3 }] },
  { name: tr("Écho", "Echo"), bg: "#ffe3ea", els: [{ text: "PROMO", size: 0.17, font: "Bebas Neue", fill: "#ffffff", fx: "echo", fxColor: "#d1397c" }, { text: tr("jusqu'à dimanche", "until Sunday"), size: 0.045, font: "Space Grotesk", fill: "#5c1034" }] },
  { name: tr("Magazine", "Magazine"), bg: "#dcefe4", els: [{ text: tr("Voyages", "Travel"), size: 0.14, font: "Abril Fatface", fill: "#0b5d46" }, { text: tr("CARNET DE ROUTE", "ROAD DIARY"), size: 0.035, font: "Oswald", spacing: 0.2, fill: "#0b5d46" }] },
];
const texts: Panel = (ed, body, tools) => {
  const w = ed.page.w;
  const write = (label: string, size: number, props: Partial<El> = {}) => {
    const b = h("button.st-write", { type: "button", draggable: true, onclick: () => ed.add(make()[0]), ondragstart: (e) => { ed.drag = make; e.dataTransfer!.setData("text/plain", label); }, ondragend: () => { ed.drag = null; } }, label);
    const make = () => [element("text", { text: label, w: w * 0.8, align: "center", size: w * size, font: props.bold === false ? ed.brand.body : ed.brand.title, ...props })];
    b.dataset.size = size > 0.1 ? "l" : size > 0.05 ? "m" : "s";
    return b;
  };
  const combo = (c: (typeof COMBOS)[number]) => {
    const make = () => {
      const group = newId();
      const list = c.els.map((props) => element("text", { w: w * 0.84, align: "center", lineHeight: 1.15, ...props, size: props.size * w, group: c.els.length > 1 ? group : undefined }));
      const ctx = document.createElement("canvas").getContext("2d")!;
      for (const el of list) fitText(ctx, el);
      const total = list.reduce((sum, el) => sum + el.h, 0);
      let y = ed.page.h / 2 - total / 2;
      for (const el of list) { el.x = w / 2; el.y = y + el.h / 2; y += el.h; }
      return list;
    };
    const canvas = h("canvas", { width: 320, height: 176 });
    void tools.loadFonts(c.els.map((e) => e.font!)).then(() => {
      const page: Design = { ...blankDesign("square"), w: 1000, h: 550, bg: c.bg };
      const x = canvas.getContext("2d")!;
      let y = 0;
      page.els = c.els.map((props) => { const el = element("text", { w: 960, align: "center", lineHeight: 1.15, ...props, size: props.size * 1000 * 1.1 }); fitText(x, el); el.x = 500; el.y = y + el.h / 2; y += el.h; return el; });
      for (const el of page.els) el.y += (550 - y) / 2;
      drawDesign(x, page, ed.images, { scale: 0.32 });
    });
    return tile(ed, c.name, canvas, () => { void tools.loadFonts(c.els.map((e) => e.font!)).then(() => ed.draw()); return make(); }, "st-tile--photo");
  };
  void tools.loadFonts(Object.keys(FONTS));
  redraw2(body, button(tr("Ajouter une zone de texte", "Add a text box"), "text-t", { text: true, cls: "st-key", onclick: () => ed.add(element("text", { text: tr("Votre texte", "Your text"), w: w * 0.7, align: "center", size: w * 0.045, font: ed.brand.body })) }),
    title(tr("Styles", "Styles")), write(tr("Grand titre", "Big title"), 0.12), write(tr("Sous-titre", "Subtitle"), 0.06), write(tr("Texte courant", "Body text"), 0.035, { bold: false, lineHeight: 1.4 }), write(tr("Une idée\nUne autre\nLa dernière", "First idea\nSecond idea\nLast one"), 0.04, { bold: false, list: true, align: "left", lineHeight: 1.5 }),
    title(tr("Assemblages prêts", "Ready-made pairs")), h("div.st-tiles.st-tiles--two", {}, ...COMBOS.map(combo)),
    title(tr("Polices", "Fonts")), ...Object.keys(FONTS).map((font) => { const b = h("button.st-font-row", { type: "button", onclick: () => { void tools.loadFonts([font]).then(() => { if (ed.sel.some((e) => e.type === "text")) ed.patch((e) => (e.type === "text" ? { font } : {})); else ed.add(element("text", { text: font, font, w: w * 0.8, size: w * 0.08, align: "center" })); }); } }, font); b.style.font = fontOf({ font, size: 21, bold: true }); return b; }));
};

/* ── Style ─────────────────────────────────────────────────────────────────── */
/** Couleurs d'avant le premier essai : essayer dix palettes ne perd aucune nuance. */
let before: { doc: string; look: string; pages: string } | null = null;
const lookOf = (ed: Ed) => usedColors(ed.doc).join();
export function applyPalette(ed: Ed, palette: string[]): void {
  if (!before || before.doc !== ed.doc.id || before.look !== lookOf(ed)) before = { doc: ed.doc.id, look: "", pages: JSON.stringify(ed.doc.pages.map((p) => ({ bg: p.bg, bg2: p.bg2, els: p.els.map(({ id, fill, fill2, stroke, fxColor }) => ({ id, fill, fill2, stroke, fxColor })) }))) };
  const origin = JSON.parse(before.pages) as Design[];
  ed.doc.pages.forEach((p, i) => { const o = origin[i]; if (!o) return; Object.assign(p, { bg: o.bg, bg2: o.bg2 }); for (const el of p.els) { const was = o.els.find((x) => x.id === el.id); if (was) Object.assign(el, was); } });
  const map = paletteMap(usedColors(ed.doc), palette);
  mapColors(ed.doc.pages, (c) => map.get(c) ?? c);
  before.look = lookOf(ed);
  ed.commit();
  ed.step("look");
}
export async function applyFonts(ed: Ed, loadFonts: PanelTools["loadFonts"], [big, small]: [string, string]): Promise<void> {
  await loadFonts([big, small]);
  const ctx = document.createElement("canvas").getContext("2d")!;
  for (const p of ed.doc.pages) for (const el of p.els) if (el.type === "text" && !el.locked) { el.font = el.size! > Math.min(p.w, p.h) * 0.055 ? big : small; fitText(ctx, el); }
  ed.commit();
}
const style: Panel = (ed, body, tools) => {
  const surprise = () => { const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)]; applyPalette(ed, pick(PALETTES)[1]); void applyFonts(ed, tools.loadFonts, pick(PAIRS)); };
  const photo = ed.page.els.find((el) => el.type === "image" && el.src && ed.images.has(el.src));
  const own = h("div.st-brandbox");
  const cell = ([name, list]: [string, string[]]) => { const row = h("span.st-palette", {}, ...list.map((c) => { const i = h("i"); i.style.background = c; return i; })); return h("button.st-look", { type: "button", onclick: () => applyPalette(ed, list) }, row, name); };
  const pair = (p: [string, string]) => { const [a, b] = p.map((font, i) => { const s = h("span", {}, i ? tr("et son texte", "and its text") : tr("Un titre", "A title")); s.style.font = fontOf({ font, size: i ? 14 : 23, bold: !i }); return s; }); return h("button.st-look.st-look--font", { type: "button", aria: { label: p.join(" + ") }, onclick: () => void applyFonts(ed, tools.loadFonts, p) }, a, b); };
  void tools.loadFonts(PAIRS.flat());
  redraw2(body, button(tr("Surprenez-moi", "Surprise me"), "shuffle", { text: true, cls: "st-key", onclick: surprise }), h("p.st-small", {}, tr("Un clic change tout le projet. Vous pouvez toujours annuler.", "One click changes the whole project. You can always undo.")),
    title(tr("Couleurs", "Colours")), h("div.st-grid2", {}, ...PALETTES.map(cell)),
    !!photo && button(tr("Prendre les couleurs de la photo", "Use the photo's colours"), "eyedropper", { text: true, onclick: () => { const list = mainColors(ed.images.get(photo.src!)!, 5); applyPalette(ed, [...new Set([...list, "#131a33", "#ffffff"])].sort((a, b) => luminance(a) - luminance(b))); } }),
    title(tr("Polices", "Fonts")), h("div.st-grid2", {}, ...PAIRS.map(pair)), h("h2", {}, tr("Ma marque", "My brand")), own);
  brand(ed, own, tools);
};

/* ── Marque ───────────────────────────────────────────────────────────────── */
const brand: Panel = (ed, body, tools) => {
  const again = () => { ed.saveBrand(); brand(ed, body, tools); };
  const { brand: b } = ed;
  const add = h("input", { type: "color", value: "#2546eb", aria: { label: tr("Nouvelle couleur de marque", "New brand colour") }, onchange: () => { if (!b.colors.includes(add.value)) b.colors.push(add.value); again(); } });
  const font = (label: string, key: "title" | "body") => { const s = h("select", { onchange: () => { b[key] = s.value; void tools.loadFonts([s.value]); again(); } }, ...Object.keys(FONTS).map((f) => h("option", { value: f, selected: f === b[key] }, f))); s.dataset.k = key; return h("label.st-field", {}, label, s); };
  redraw2(body, h("p.st-small", {}, tr("Vos couleurs, vos polices et vos logos, prêts dans tous vos projets. Gratuit, gardé sur cet appareil.", "Your colours, fonts and logos, ready in every project. Free, kept on this device.")),
    title(tr("Couleurs", "Colours")), h("div.st-swatches", {}, ...b.colors.map((c) => swatch(c, tr("Retirer", "Remove"), () => { b.colors = b.colors.filter((x) => x !== c); again(); })), h("label.st-add", { title: tr("Ajouter une couleur", "Add a colour") }, "+", add)),
    button(tr("Prendre les couleurs du projet", "Use this project's colours"), null, { onclick: () => { b.colors = [...new Set([...b.colors, ...usedColors(ed.doc)])].slice(0, 16); again(); } }),
    title(tr("Polices", "Fonts")), h("div.st-grid2", {}, font(tr("Titres", "Titles"), "title"), font(tr("Textes", "Body"), "body")),
    button(tr("Appliquer les polices au projet", "Apply fonts to the project"), null, { onclick: () => void applyFonts(ed, tools.loadFonts, [b.title, b.body]) }),
    title("Logos"), h("div.st-tiles", {}, ...b.logos.map((src) => uploadTile(ed, src, () => { b.logos = b.logos.filter((x) => x !== src); again(); }))),
    filePicker(tr("Ajouter un logo", "Add a logo"), "image/*", (files) => { const before = ed.uploads.length; void ed.importFiles(files).then(() => { b.logos.push(...ed.uploads.slice(0, ed.uploads.length - before)); again(); }); }, { multiple: true }),
    title(tr("Changer une couleur partout", "Change a colour everywhere")), h("p.st-small", {}, tr("Touchez une couleur : elle change sur toutes les pages.", "Pick a colour: it changes on every page.")),
    h("div.st-swatches", {}, ...usedColors(ed.doc).slice(0, 14).map((from) => { const input = h("input", { type: "color", value: from, aria: { label: `${tr("Remplacer", "Replace")} ${from}` }, onchange: () => { mapColors(ed.doc.pages, (c) => (c === from ? input.value : c)); ed.commit(); brand(ed, body, tools); } }); return input; })));
};

/* ── Importer ─────────────────────────────────────────────────────────────── */
function uploadTile(ed: Ed, src: string, drop: () => void): HTMLElement {
  const image = ed.images.get(src) as HTMLCanvasElement | undefined;
  const small = h("canvas", { width: 160, height: 160 });
  const show = (i: CanvasImageSource & { width: number; height: number }) => { const k = Math.min(160 / i.width, 160 / i.height); small.getContext("2d")!.drawImage(i, 80 - (i.width * k) / 2, 80 - (i.height * k) / 2, i.width * k, i.height * k); };
  if (image) show(image); else void get<Blob>(src).then(async (blob) => { if (blob) { const i = await createImageBitmap(blob); show(i); i.close(); } }).catch(() => undefined);
  const add = h("button.st-tile", { type: "button", draggable: true, aria: { label: tr("Ajouter cette image", "Add this image") }, onclick: () => ed.placeImage(src), ondragstart: (e) => { ed.drag = () => { ed.placeImage(src); return []; }; e.dataTransfer!.setData("text/plain", src); }, ondragend: () => { ed.drag = null; } }, small);
  return h("div.st-upload", {}, add, button(tr("Retirer", "Remove"), "x", { onclick: drop }));
}
const uploads: Panel = (ed, body, tools) => {
  redraw2(body, filePicker(tr("Choisir des images", "Choose images"), "image/*", (files) => void ed.importFiles(files), { multiple: true, main: true }),
    h("p.st-small", {}, tr("Vous pouvez aussi les glisser sur la page ou les coller. Elles restent sur votre appareil.", "You can also drop them on the page or paste them. They stay on your device.")),
    ed.uploads.length > 0 && title(tr("Vos images", "Your images")), h("div.st-tiles.st-tiles--wide", {}, ...ed.uploads.map((src) => uploadTile(ed, src, () => void ed.forget(src).then(() => uploads(ed, body, tools))))),
    title("Photos"), h("div.st-tiles.st-tiles--wide", {}, ...PHOTOS.map(([src, small], i) => tile(ed, `Photo ${i + 1}`, h("img", { src: small, alt: "", loading: "lazy" }), () => { ed.placeImage(src); return []; }, "st-tile--photo"))));
};

/* ── Dessin ───────────────────────────────────────────────────────────────── */
const draw: Panel = (ed, body, tools) => {
  const w = ed.page.w;
  const again = () => draw(ed, body, tools);
  const tool = (kind: "pen" | "marker" | "eraser", label: string, name: IconName) => button(label, name, { text: true, pressed: ed.pen?.kind === kind, onclick: () => { ed.pen = ed.pen?.kind === kind ? null : { kind, color: ed.pen?.color ?? (kind === "marker" ? "#ffd23f" : "#131a33"), width: kind === "marker" ? w * 0.024 : w * 0.005 }; ed.select([]); again(); } });
  redraw2(body, h("div.st-grid2", {}, button(tr("Choisir", "Select"), "cursor", { text: true, pressed: !ed.pen, onclick: () => { ed.pen = null; ed.select([]); again(); } }), tool("pen", tr("Crayon", "Pen"), "pencil-simple"), tool("marker", tr("Surligneur", "Highlighter"), "highlighter"), tool("eraser", tr("Gomme", "Eraser"), "eraser")),
    ed.pen && ed.pen.kind !== "eraser" && range(tr("Épaisseur", "Thickness"), ed.pen.width, w * 0.001, w * 0.05, (v) => { ed.pen!.width = v; }, () => undefined),
    ed.pen && ed.pen.kind !== "eraser" && colors(ed, tr("Couleur", "Colour"), ed.pen.color, (c) => { ed.pen!.color = c; }, again),
    h("p.st-small", {}, ed.pen?.kind === "eraser" ? tr("Passez sur un trait pour l'effacer.", "Move over a stroke to erase it.") : ed.pen ? tr("Dessinez sur la page. Échap pour arrêter.", "Draw on the page. Esc to stop.") : tr("Signez, entourez, soulignez : choisissez un outil puis dessinez sur la page.", "Sign, circle, underline: pick a tool, then draw on the page.")),
    title(tr("Ajouter vite", "Quick add")), h("div.st-tiles", {}, ...["#ffe169", "#ffc2d4", "#bfe3ff", "#c8f0d2"].map((fill, i) => { const note = svg("M0 0H100V72L72 100H0Z", 100); note.classList.add(`st-note${i}`); return tile(ed, `Note ${i + 1}`, note as unknown as Node, () => { const group = newId(); const { h: ph } = ed.page; return [element("shape", { d: "M0 0H100V72L72 100H0Z", fill, w: w * 0.24, h: w * 0.24, x: w / 2, y: ph / 2, group, fx: "lift" }), element("text", { text: "Note", w: w * 0.2, size: w * 0.03, bold: true, font: "Caveat", x: w / 2, y: ph / 2 - w * 0.07, align: "left", group })]; }); })));
};

/* ── Projets ──────────────────────────────────────────────────────────────── */
const projects: Panel = (ed, body, tools) => {
  const format = h("select", { aria: { label: "Format" } }, ...Object.entries(DESIGN_FORMATS).map(([id, f]) => h("option", { value: id, selected: id === ed.page.format }, f.name)));
  const list = h("div.st-projects");
  const fill = async () => {
    const docs = await allDocs().catch((): SavedDoc[] => []);
    list.replaceChildren(...docs.map((d) => {
      const img = h("img", { alt: "", src: d.thumb ? URL.createObjectURL(d.thumb) : "", onload: () => URL.revokeObjectURL(img.src) });
      const name = d.name || tr("Sans titre", "Untitled");
      const open = h("button.st-project", { type: "button", aria: { label: `${tr("Ouvrir", "Open")} ${name}`, current: String(d.id === ed.doc.id) }, onclick: () => void ed.open({ id: d.id, name: d.name, pages: d.pages }) }, img, h("strong", {}, name), h("span", {}, `${DESIGN_FORMATS[d.pages[0]?.format]?.name ?? tr("Taille libre", "Custom size")}, ${new Date(d.updated).toLocaleDateString(isFrench ? "fr-FR" : "en-GB", { day: "numeric", month: "short" })}`));
      let sure = false;
      const drop = button(tr("Supprimer", "Delete"), "trash", { k: `drop${d.id}`, disabled: d.id === ed.doc.id, onclick: () => { if (sure) { void erase(`doc:${d.id}`).then(fill); return; } sure = true; drop.replaceChildren(tr("Sûr ?", "Sure?")); drop.classList.add("is-sure"); } });
      return h("div.st-upload", {}, open, drop);
    }));
  };
  redraw2(body, h("div.st-new", {}, format, button(tr("Nouveau projet", "New project"), "plus", { text: true, cls: "st-key", onclick: () => void ed.open(newDoc([blankDesign(format.value)])).then(() => ed.showTab("templates")) })),
    h("p.st-small", {}, tr("Enregistrés tout seuls sur cet appareil. Si vous videz les données du navigateur, ils disparaissent : téléchargez ceux qui comptent.", "Saved automatically on this device. Clearing browser data deletes them: download the ones that matter.")), list);
  void fill();
  void tools;
};

/* ── Applis ───────────────────────────────────────────────────────────────── */
let qrText = "";
let series = "";
/** Tableau collé depuis Excel ou un fichier CSV ; les guillemets protègent les séparateurs. */
export function readRows(text: string): string[][] {
  const mark = ["\t", ";", ","].find((s) => text.split("\n")[0].includes(s)) ?? "\t";
  const rows: string[][] = [[""]];
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    const row = rows.at(-1)!;
    if (c === '"' && quoted && text[i + 1] === '"') { row[row.length - 1] += c; i++; }
    else if (c === '"') quoted = !quoted;
    else if (c === mark && !quoted) row.push("");
    else if (c === "\n" && !quoted) rows.push([""]);
    else if (c !== "\r") row[row.length - 1] += c;
  }
  return rows.map((r) => r.map((c) => c.trim())).filter((r) => r.some(Boolean));
}
/** Une page par ligne : {nom} prend la valeur de la colonne « nom ». */
export function fillPages(page: Design, rows: string[][]): Design[] {
  const [head, ...lines] = rows;
  const at = new Map(head.map((name, i) => [plain(name), i]));
  return lines.map((line) => ({ ...page, els: page.els.map((el) => ({ ...el, id: newId(), text: el.text?.replace(/\{([^{}]+)\}/g, (all, name: string) => { const i = at.get(plain(name.trim())); return i === undefined ? all : (line[i] ?? ""); }) })) }));
}
const apps: Panel = (ed, body) => {
  const lang = isFrench ? "fr" : "en";
  const w = ed.page.w;
  const input = h("input", { value: qrText, placeholder: "https://", oninput: () => { qrText = input.value; } });
  const addQr = () => {
    if (!input.value.trim()) { input.focus(); return; }
    const { data, size } = encode(input.value.trim(), { border: 2 });
    const d = data.map((row, y) => row.map((on, x) => (on ? `M${x} ${y}h1v1h-1z` : "")).join("")).join("");
    const group = newId();
    const at = { x: w / 2, y: ed.page.h / 2, w: w * 0.24, h: w * 0.24, group };
    ed.add(element("rect", { ...at, fill: "#ffffff" }), element("shape", { ...at, d, box: size, fill: "#131a33" }));
  };
  const number = () => { ed.doc.pages.forEach((p, i) => { p.els = p.els.filter((el) => !el.id.startsWith("num")); p.els.push(element("text", { id: `num${i}-${newId()}`, text: String(i + 1), size: p.w * 0.018, w: p.w * 0.08, h: p.w * 0.021, x: p.w * 0.94, y: p.h - p.w * 0.03, align: "right", bold: false, fill: "#535d78" })); }); ed.commit(); };
  const paste = h("textarea", { rows: 4, value: series, placeholder: tr("nom\tville\nInès\tLyon\nMalo\tNantes", "name\tcity\nInes\tLeeds\nMax\tYork"), oninput: () => { series = paste.value; } });
  paste.dataset.k = "series";
  const message = h("p.st-small", { role: "alert" });
  const makeSeries = () => {
    const rows = readRows(series).slice(0, 201);
    const texts = ed.page.els.map((el) => el.text ?? "").join(" ");
    if (rows.length < 2) { message.textContent = tr("Collez au moins une ligne de titres et une ligne de données.", "Paste at least a header row and one data row."); return; }
    if (!rows[0].some((name) => plain(texts).includes(`{${plain(name)}}`))) { message.textContent = `${tr("Écrivez d'abord ceci dans un texte de la page :", "First write this in a text on the page:")} {${rows[0][0]}}`; return; }
    void ed.setPages([...ed.doc.pages.slice(0, ed.index + 1), ...fillPages(ed.page, rows), ...ed.doc.pages.slice(ed.index + 1)]);
  };
  redraw2(body, title(tr("Créer en série", "Bulk create")), h("p.st-small", {}, tr("Badges, invitations, diplômes : écrivez {nom} dans un texte, puis collez votre tableau. Une page est créée par ligne.", "Badges, invitations, diplomas: write {name} in a text, then paste your table. One page is made per row.")), h("label.st-field", {}, tr("Votre tableau", "Your table"), paste), button(tr("Créer les pages", "Create pages"), "stack", { text: true, cls: "st-key", onclick: makeSeries }), message,
    title(tr("Voir dans une maquette", "See it in a mockup")), h("div.st-chips", {}, ...MOCKUPS.map((m) => button(m.name, null, { onclick: () => ed.mock(m.id) }))),
    title(tr("Code QR", "QR code")), h("label.st-field", {}, tr("Lien ou texte", "Link or text"), input), button(tr("Ajouter le code QR", "Add QR code"), "qr-code", { text: true, cls: "st-key", onclick: addQr }),
    title(tr("Numéros de page", "Page numbers")), button(tr("Numéroter les pages", "Number the pages"), "hash", { text: true, onclick: number }),
    title(tr("Autres outils Cutova", "Other Cutova tools")), h("p.st-small", {}, tr("Ils s'ouvrent dans un nouvel onglet. Votre projet reste ici.", "They open in a new tab. Your project stays here.")),
    h("ul.st-links", {}, ...TOOLS.filter((x) => x.app !== "design").map((x) => h("li", {}, h("a", { href: toolPath(x, lang), target: "_blank" }, x[lang].name)))));
};

/* ── Calques ──────────────────────────────────────────────────────────────── */
const layers: Panel = (ed, body) => {
  const names: Record<El["type"], string> = { text: "", image: "Image", rect: "Rectangle", ellipse: tr("Ovale", "Oval"), shape: tr("Forme", "Shape"), draw: tr("Dessin", "Drawing"), table: tr("Tableau", "Table"), chart: tr("Graphique", "Chart") };
  redraw2(body, h("p.st-small", {}, tr("Du dessus au dessous.", "Top to bottom.")), ...(ed.page.els.length ? [...ed.page.els].reverse().map((el) => button(el.type === "text" ? (el.text ?? "").replace(/\n/g, " ").slice(0, 34) || tr("Texte vide", "Empty text") : el.type === "image" && !el.src ? tr("Cadre vide", "Empty frame") : names[el.type], el.locked ? "lock-simple" : null, { text: true, k: el.id, cls: "dz-layer", pressed: ed.sel.includes(el), onclick: () => ed.select([el.id]) })) : [h("p.st-small", {}, tr("La page est vide.", "The page is empty."))]));
};

export const PANELS: Record<string, Panel> = { templates, elements, text: texts, style, uploads, draw, projects, apps, layers };
/** Panneaux à refaire quand la sélection ou la page change. */
export const LIVE = new Set(["layers"]);
