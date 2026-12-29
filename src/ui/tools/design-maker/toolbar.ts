/** Barre d'options au-dessus de la page, mini-barre de la sélection et menu du clic droit. */
import { tr } from "../../../i18n/tr.ts";
import { filePicker, h } from "../../dom.ts";
import { button, colors, range, title, type Align2, type Ed } from "./ed.ts";
import { FILTERS, filtered, type Adjust } from "./filters.ts";
import type { IconName } from "../../editors/icons.ts";
import { FONTS, secondsOf, type Align, type Anim, type ChartKind, type Effect, type El } from "./scene.ts";
import { DESIGN_FORMATS } from "./formats.ts";

const cmd = /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘" : "Ctrl ";
/** Taille affichée : points pour l'imprimé, pixels pour l'écran. */
export const unit = (ed: Ed): number => { const mm = DESIGN_FORMATS[ed.page.format]?.mm; return mm ? ((mm[0] / 25.4) * 72) / ed.page.w : 1; };

const colorChip = (name: string, color: string, build: () => (Node | null | false)[], ed: Ed): HTMLElement => {
  const b = ed.pop.button(name, null, build, { text: false, cls: "st-chip" });
  const dot = h("i");
  dot.style.background = color;
  b.append(dot);
  return b;
};

const EFFECTS: [Effect | "", string][] = [["", tr("Aucun", "None")], ["shadow", tr("Ombre nette", "Hard shadow")], ["lift", tr("Relief", "Lift")], ["neon", tr("Néon", "Neon")], ["hollow", tr("Creux", "Hollow")], ["box", tr("Fond", "Background")], ["echo", tr("Écho", "Echo")]];
const ALIGN: [Align2, string, IconName][] = [["left", tr("À gauche", "Left"), "align-left"], ["centerX", tr("Au centre", "Centre"), "align-center-horizontal"], ["right", tr("À droite", "Right"), "align-right"], ["top", tr("En haut", "Top"), "align-top"], ["centerY", tr("Au milieu", "Middle"), "align-center-vertical"], ["bottom", tr("En bas", "Bottom"), "align-bottom"]];

const ANIMS: [Anim | "", string][] = [["", tr("Aucune", "None")], ["fade", tr("Fondu", "Fade")], ["rise", tr("Monter", "Rise")], ["slide", tr("Glisser", "Slide")], ["pop", tr("Rebond", "Pop")], ["zoom", "Zoom"], ["type", tr("Écriture", "Typing")]];
/** Animation adaptée à chaque élément ; un fond pleine page ne bouge pas. */
const suits = (ed: Ed, el: El, text: Anim, other: Anim): Anim | undefined => (el.w > ed.page.w * 0.95 && el.h > ed.page.h * 0.95 ? undefined : el.type === "text" ? text : other);
const MOODS: [string, Anim, Anim][] = [[tr("Douce", "Gentle"), "rise", "fade"], [tr("Joyeuse", "Playful"), "pop", "pop"], [tr("Élégante", "Elegant"), "fade", "zoom"], [tr("Dynamique", "Dynamic"), "slide", "rise"]];
export function animate(ed: Ed): (Node | null | false)[] {
  const { sel, page } = ed;
  const all = (text?: Anim, other?: Anim) => { for (const p of ed.doc.pages) for (const el of p.els) el.anim = text && other ? suits(ed, el, text, other) : undefined; ed.commit(); ed.play(); };
  const time = h("input", { type: "number", min: "1", max: "60", step: "0.5", value: String(secondsOf(page)), onchange: () => { page.seconds = Math.max(1, Math.min(60, Number(time.value) || 4)); ed.commit(); } });
  time.dataset.k = "seconds";
  return [
    sel.length > 0 && title(tr("Cet élément", "This element")),
    sel.length > 0 && h("div.st-grid3", {}, ...ANIMS.filter(([id]) => id !== "type" || sel.every((el) => el.type === "text")).map(([id, label]) => button(label, null, { k: `anim-${id}`, pressed: (sel[0].anim ?? "") === id, onclick: () => { ed.patch({ anim: id || undefined }); ed.play(); } }))),
    title(tr("Tout le projet, en un clic", "Whole project, one click")),
    h("div.st-grid2", {}, ...MOODS.map(([label, text, other]) => button(label, null, { onclick: () => all(text, other) }))),
    h("div.st-grid2", {}, button(tr("Rejouer", "Replay"), "play", { text: true, onclick: () => ed.play() }), button(tr("Tout enlever", "Remove all"), null, { onclick: () => all() })),
    h("label.st-field", {}, tr("Durée de cette page dans la vidéo (secondes)", "Time of this page in the video (seconds)"), time),
    h("p.st-small", {}, tr("Les animations jouent en présentation, en vidéo MP4 et en GIF.", "Animations play in presentations, MP4 videos and GIFs."))];
}

function filters(ed: Ed, el: El): Node[] {
  const image = ed.images.get(el.src!);
  const set = (key: keyof Adjust) => (value: number) => ed.patch({ adjust: { ...el.adjust, [key]: Math.abs(value) < 0.02 ? 0 : value } }, true);
  const same = (a: Adjust) => JSON.stringify(a) === JSON.stringify(el.adjust ?? {});
  return [h("div.st-filters", {}, ...FILTERS.map(([name, adjust]) => {
    const small = h("canvas", { width: 88, height: 66 });
    if (image) { const look = filtered(image, adjust, 130); const k = Math.max(88 / look.width, 66 / look.height); small.getContext("2d")!.drawImage(look, 44 - (look.width * k) / 2, 33 - (look.height * k) / 2, look.width * k, look.height * k); }
    const b = h("button.st-filter", { type: "button", aria: { pressed: String(same(adjust)) }, onclick: () => ed.patch({ adjust: { ...adjust } }) }, small, name);
    b.dataset.k = `filter-${name}`;
    return b;
  })), ...([["light", tr("Lumière", "Light"), -1], ["contrast", tr("Contraste", "Contrast"), -1], ["color", tr("Couleurs", "Colours"), -1], ["warm", tr("Chaleur", "Warmth"), -1], ["fade", tr("Voile", "Fade"), 0], ["blur", tr("Flou", "Blur"), 0], ["dark", tr("Bords sombres", "Dark edges"), 0]] as const).map(([key, label, min]) => range(label, (el.adjust?.[key] as number) ?? 0, min, 1, set(key), () => ed.commit()))];
}

function position(ed: Ed): Node[] {
  return [title(tr("Aligner sur la page", "Align to page")), h("div.st-grid3", {}, ...ALIGN.map(([to, label, name]) => button(label, name, { text: true, onclick: () => ed.align(to) }))),
    ...(ed.sel.length > 2 ? [title(tr("Répartir", "Spread")), h("div.st-grid2", {}, button(tr("En largeur", "Across"), null, { onclick: () => ed.spread("x") }), button(tr("En hauteur", "Down"), null, { onclick: () => ed.spread("y") }))] : []),
    title(tr("Ordre", "Order")), h("div.st-grid2", {}, button(tr("Premier plan", "To front"), null, { onclick: () => ed.order("front") }), button(tr("Avancer", "Forward"), null, { onclick: () => ed.order("up") }), button(tr("Arrière-plan", "To back"), null, { onclick: () => ed.order("back") }), button(tr("Reculer", "Backward"), null, { onclick: () => ed.order("down") })),
    button(tr("Voir les calques", "Show layers"), "stack", { text: true, onclick: () => ed.showTab("layers") })];
}

/** Cases d'un tableau ou valeurs d'un graphique. */
function cells(ed: Ed, el: El): Node[] {
  const rows = el.rows!;
  const set = (next: string[][]) => { ed.patch({ rows: next, h: el.type === "table" ? (el.h / rows.length) * next.length : el.h }); ed.commit(); };
  const grid = h("div.st-cells", {}, ...rows.flatMap((row, r) => row.map((value, c) => {
    const input = h("input", { value, aria: { label: `${tr("Ligne", "Row")} ${r + 1}, ${tr("colonne", "column")} ${c + 1}` }, oninput: () => { rows[r][c] = input.value; ed.draw(); }, onchange: () => ed.commit() });
    input.dataset.k = `cell${r}-${c}`;
    return input;
  })));
  grid.style.gridTemplateColumns = `repeat(${rows[0].length}, minmax(76px, 1fr))`;
  return [grid, h("div.st-grid2", {},
    button(tr("Ligne en plus", "Add row"), null, { onclick: () => set([...rows, rows[0].map(() => (el.type === "chart" ? "10" : ""))]), disabled: rows.length > 19 }), button(tr("Ligne en moins", "Remove row"), null, { onclick: () => set(rows.slice(0, -1)), disabled: rows.length < 2 }),
    ...(el.type === "table" ? [button(tr("Colonne en plus", "Add column"), null, { onclick: () => set(rows.map((r) => [...r, ""])), disabled: rows[0].length > 7 }), button(tr("Colonne en moins", "Remove column"), null, { onclick: () => set(rows.map((r) => r.slice(0, -1))), disabled: rows[0].length < 2 })] : []))];
}

export function toolbar(ed: Ed): (Node | null | false)[] {
  const { sel, page } = ed;
  const live = (change: Partial<El>) => ed.patch(change, true);
  const done = () => ed.commit();
  const now = (change: Partial<El>) => { ed.patch(change); };
  if (!sel.length) {
    return [colorChip(tr("Fond de la page", "Page background"), page.bg, () => [colors(ed, tr("Fond", "Background"), page.bg, (c) => { page.bg = c; ed.draw(); }, done),
      h("label.st-check", {}, h("input", { type: "checkbox", checked: !!page.bg2, onchange: (e) => { page.bg2 = (e.target as HTMLInputElement).checked ? "#2546eb" : ""; done(); } }), tr("Dégradé", "Gradient")),
      !!page.bg2 && colors(ed, tr("Bas de la page", "Page bottom"), page.bg2, (c) => { page.bg2 = c; ed.draw(); }, done)], ed),
      ed.pop.button(tr("Animer", "Animate"), "film-strip", () => animate(ed), { text: true }),
      h("span.st-hint", {}, matchMedia("(pointer: coarse)").matches ? tr("Touchez deux fois un texte.", "Tap text twice to edit.") : tr("Double-cliquez sur un texte pour l'écrire.", "Double-click text to edit it."))];
  }
  const el = sel[0];
  const one = sel.length === 1;
  const same = (type: El["type"]) => sel.every((e) => e.type === type);
  const text = same("text");
  const image = one && el.type === "image";
  const data = one && (el.type === "table" || el.type === "chart");
  const paintable = sel.every((e) => e.type !== "image");
  const out: (Node | null | false)[] = [];
  if (text) {
    const k = unit(ed);
    const size = h("input.st-size", { inputMode: "decimal", value: String(Math.round(el.size! * k * 10) / 10), aria: { label: tr("Taille du texte", "Text size") }, onchange: () => { const v = parseFloat(size.value.replace(",", ".")); if (v > 0) ed.patch({ size: Math.min(v / k, page.w) }); else ed.refresh(); } });
    size.dataset.k = "size";
    const by = (f: number) => ed.patch((e) => ({ size: e.size! * f }));
    const font = h("select.st-font", { aria: { label: tr("Police", "Font") }, onchange: () => now({ font: font.value }) }, ...Object.keys(FONTS).map((f) => h("option", { value: f, selected: f === el.font }, f)));
    font.dataset.k = "font";
    out.push(font, h("div.st-sizer", {}, button(tr("Plus petit", "Smaller"), "minus", { onclick: () => by(1 / 1.1) }), size, button(tr("Plus grand", "Larger"), "plus", { onclick: () => by(1.1) })));
  }
  if (paintable) out.push(colorChip(tr("Couleur", "Colour"), el.fill, () => [colors(ed, tr("Couleur", "Colour"), el.fill, (fill) => live({ fill }), done),
    el.type !== "draw" && !data && h("label.st-check", {}, h("input", { type: "checkbox", checked: !!el.fill2, onchange: (e) => now({ fill2: (e.target as HTMLInputElement).checked ? "#d1397c" : "" }) }), tr("Dégradé", "Gradient")),
    !!el.fill2 && el.type !== "chart" && colors(ed, el.type === "table" ? tr("En-tête", "Header") : tr("Deuxième couleur", "Second colour"), el.fill2, (fill2) => live({ fill2 }), done)], ed));
  if (text) {
    const next: Record<Align, Align> = { left: "center", center: "right", right: "left" };
    out.push(
      button(tr("Gras", "Bold"), "text-b", { pressed: !!el.bold, disabled: FONTS[el.font!]?.[0] === FONTS[el.font!]?.[1], onclick: () => now({ bold: !el.bold }) }),
      button(tr("Italique", "Italic"), "text-italic", { pressed: !!el.italic, onclick: () => now({ italic: !el.italic }) }),
      button(tr("Souligné", "Underline"), "text-underline", { pressed: !!el.underline, onclick: () => now({ underline: !el.underline }) }),
      button(tr("Barré", "Strikethrough"), "text-strikethrough", { pressed: !!el.strike, onclick: () => now({ strike: !el.strike }) }),
      button(tr("Majuscules", "Capitals"), "text-aa", { pressed: !!el.caps, onclick: () => now({ caps: !el.caps }) }),
      button({ left: tr("Aligné à gauche", "Aligned left"), center: tr("Centré", "Centred"), right: tr("Aligné à droite", "Aligned right") }[el.align!], `text-align-${el.align!}`, { k: "align", onclick: () => now({ align: next[el.align!] }) }),
      button(tr("Liste à puces", "Bulleted list"), "list-bullets", { pressed: !!el.list, onclick: () => now({ list: !el.list }) }),
      ed.pop.button(tr("Espacement", "Spacing"), "arrows-vertical", () => [range(tr("Entre les lettres", "Letter spacing"), el.spacing ?? 0, -0.1, 0.6, (spacing) => live({ spacing }), done), range(tr("Entre les lignes", "Line spacing"), el.lineHeight!, 0.7, 2.4, (lineHeight) => live({ lineHeight }), done)]));
  }
  if (data) {
    out.push(ed.pop.button(tr("Données", "Data"), "table", () => cells(ed, el), { text: true }),
      ed.pop.button(tr("Taille du texte", "Text size"), "text-aa", () => [range(tr("Taille du texte", "Text size"), el.size!, page.w * 0.006, page.w * 0.05, (size) => live({ size }), done)]));
    if (el.type === "chart") for (const [kind, label] of [["bars", tr("Barres", "Bars")], ["line", tr("Courbe", "Line")], ["ring", tr("Anneau", "Ring")]] as [ChartKind, string][]) out.push(button(label, null, { pressed: el.chart === kind, onclick: () => now({ chart: kind }) }));
  }
  if (image) {
    out.push(button(ed.busy ? tr("Détourage…", "Working…") : tr("Supprimer le fond", "Remove background"), "magic-wand", { text: true, cls: "st-key", disabled: ed.busy || !el.src, onclick: () => void ed.cutOut(el) }),
      filePicker(tr("Remplacer", "Replace"), "image/*", (files) => void ed.importFiles(files, el)),
      !!el.src && ed.pop.button(tr("Filtres", "Filters"), "sliders-horizontal", () => filters(ed, el), { text: true }),
      !!el.src && ed.pop.button(tr("Cadrer", "Crop"), "crop", () => [
        range("Zoom", el.zoom ?? 1, 1, 4, (zoom) => live({ zoom }), done), range(tr("Gauche, droite", "Left, right"), el.px ?? 0, -1, 1, (px) => live({ px }), done), range(tr("Haut, bas", "Up, down"), el.py ?? 0, -1, 1, (py) => live({ py }), done),
        h("p.st-small", {}, tr("Tirez aussi les côtés de l'image pour couper.", "You can also drag the image's sides to crop."))], { text: true }));
  }
  if (sel.some((e) => e.type === "image" || e.type === "shape")) out.push(button(tr("Retourner", "Flip"), "flip-horizontal", { onclick: () => ed.patch((e) => ({ flipX: !e.flipX })) }), button(tr("Retourner de haut en bas", "Flip vertically"), "flip-vertical", { onclick: () => ed.patch((e) => ({ flipY: !e.flipY })) }));
  if (el.type === "draw") out.push(ed.pop.button(tr("Épaisseur", "Thickness"), "pencil-simple", () => [range(tr("Épaisseur", "Thickness"), el.strokeW, page.w * 0.001, page.w * 0.04, (strokeW) => live({ strokeW }), done)], { text: true }));
  else if (el.type !== "chart") out.push(ed.pop.button(tr("Contour", "Outline"), "note-blank", () => [range(tr("Épaisseur", "Thickness"), el.strokeW, 0, page.w * 0.02, (strokeW) => live({ strokeW }), done),
    (el.type === "rect" || (el.type === "image" && !el.d)) && range(tr("Coins arrondis", "Rounded corners"), el.radius, 0, Math.min(el.w, el.h) / 2, (radius) => live({ radius }), done),
    colors(ed, tr("Couleur du contour", "Outline colour"), el.stroke, (stroke) => live({ stroke }), done)], { text: !text }));
  if (!data && el.type !== "draw") out.push(ed.pop.button(tr("Effets", "Effects"), "sparkle", () => [
    h("div.st-grid2", {}, ...EFFECTS.filter(([fx]) => text || !["neon", "hollow", "box", "echo"].includes(fx)).map(([fx, label]) => button(label, null, { pressed: (el.fx ?? "") === fx, onclick: () => now({ fx: fx || undefined, fxColor: el.fxColor ?? (fx === "box" ? "#ffd23f" : fx === "neon" ? "#2546eb" : "#131a33") }) }))),
    text && range(tr("Courber le texte", "Curve text"), el.curve ?? 0, -0.95, 0.95, (curve) => live({ curve: Math.abs(curve) < 0.04 ? 0 : curve }), done),
    !!el.fx && !["lift", "hollow"].includes(el.fx) && colors(ed, tr("Couleur de l'effet", "Effect colour"), el.fxColor ?? "#131a33", (fxColor) => live({ fxColor }), done)], { text: true }));
  out.push(ed.pop.button(tr("Animer", "Animate"), "film-strip", () => animate(ed), { text: true }));
  out.push(ed.pop.button(tr("Opacité", "Opacity"), "drop-half", () => [range(tr("Opacité", "Opacity"), el.opacity, 0.05, 1, (opacity) => live({ opacity }), done)]),
    ed.pop.button(tr("Position", "Position"), "stack", () => position(ed), { text: true }));
  if (!one) out.push(button(el.group ? tr("Dégrouper", "Ungroup") : tr("Grouper", "Group"), null, { onclick: () => ed.group() }));
  return out;
}

export function miniBar(ed: Ed, openMenu: (x: number, y: number) => void): HTMLElement {
  const locked = ed.sel.every((el) => el.locked);
  return h("div.st-mini", {},
    button(locked ? tr("Déverrouiller", "Unlock") : tr("Verrouiller", "Lock"), locked ? "lock-simple" : "lock-simple-open", { pressed: locked, onclick: () => { for (const el of ed.sel) el.locked = !locked; ed.commit(); } }),
    ...(locked ? [] : [button(tr("Dupliquer", "Duplicate"), "copy", { onclick: () => ed.duplicate() }), button(tr("Supprimer", "Delete"), "trash", { onclick: () => ed.remove() })]),
    button(tr("Autres actions", "More actions"), "dots-three", { onclick: (e) => { const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); openMenu(r.left, r.bottom + 6); } }));
}

export function contextMenu(ed: Ed): (HTMLElement | null)[] {
  const { sel, page } = ed;
  const el = sel[0];
  const item = (label: string, key: string, onclick: () => void, disabled = false) => h("button", { type: "button", role: "menuitem", onclick, disabled }, label, key ? h("kbd", {}, key) : null);
  if (!el) return [item(tr("Coller", "Paste"), `${cmd}V`, () => ed.paste()), item(tr("Tout sélectionner", "Select all"), `${cmd}A`, () => ed.select(page.els.map((e) => e.id))), h("hr"), item(tr("Ajouter une page", "Add a page"), "", () => ed.addPage()), item(tr("Dupliquer la page", "Duplicate page"), "", () => ed.addPage(page))];
  const image = sel.length === 1 && el.type === "image" && !!el.src;
  return [item(tr("Copier", "Copy"), `${cmd}C`, () => ed.copy()), item(tr("Coller", "Paste"), `${cmd}V`, () => ed.paste()), item(tr("Dupliquer", "Duplicate"), `${cmd}D`, () => ed.duplicate()), item(tr("Supprimer", "Delete"), "Suppr", () => ed.remove(), sel.every((e) => e.locked)), h("hr"),
    item(tr("Premier plan", "Bring to front"), "", () => ed.order("front")), item(tr("Arrière-plan", "Send to back"), "", () => ed.order("back")), item(tr("Centrer sur la page", "Centre on page"), "", () => { ed.align("centerX"); ed.align("centerY"); }),
    sel.length > 1 ? item(el.group ? tr("Dégrouper", "Ungroup") : tr("Grouper", "Group"), `${cmd}G`, () => ed.group()) : null,
    item(sel.every((e) => e.locked) ? tr("Déverrouiller", "Unlock") : tr("Verrouiller", "Lock"), "", () => { const on = !sel.every((e) => e.locked); for (const e of sel) e.locked = on; ed.commit(); }),
    ed.doc.pages.length > 1 ? item(tr("Mettre sur toutes les pages", "Put on every page"), "", () => { for (const p of ed.doc.pages) if (p !== page) p.els.push(...structuredClone(sel).map((e, i) => ({ ...e, id: `${e.id}-${ed.doc.pages.indexOf(p)}-${i}-${Date.now().toString(36)}` }))); ed.commit(); }) : null,
    image ? h("hr") : null,
    image && el.d ? item(tr("Sortir l'image du cadre", "Take image out of frame"), "", () => { const src = el.src!; el.src = undefined; const i = ed.images.get(src)!; const k = el.w / i.width; ed.add({ ...el, id: `${el.id}o`, src, d: undefined, box: undefined, h: i.height * k, zoom: 1, px: 0, py: 0, x: el.x + page.w * 0.04, y: el.y + page.w * 0.04 }); }) : null,
    image ? item(tr("Mettre en fond de page", "Set as page background"), "", () => { Object.assign(el, { x: page.w / 2, y: page.h / 2, w: page.w, h: page.h, r: 0, d: undefined, radius: 0, strokeW: 0, fx: undefined, locked: true }); ed.order("back"); }) : null];
}
