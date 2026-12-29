/** Panneau « Applis » : une galerie avec recherche, puis l'écran de l'appli choisie. Tout fonctionne ici, sans compte à relier. */
import { encode } from "uqr";
import { TOOLS, toolPath } from "../../../../catalog.ts";
import { isFrench, tr } from "../../../../i18n/tr.ts";
import { icon, type IconName } from "../../../editors/icons.ts";
import { photoPanel } from "../../../editors/photo-search.ts";
import { filePicker, h } from "../../../dom.ts";
import { qrPayload, type QrKind } from "../../qr/payload.ts";
import { button, colors, range, title, type Ed } from "../ed.ts";
import { element, newId } from "../element.ts";
import { MOCKUPS } from "../mockups.ts";
import type { PanelTools } from "../panels.ts";
import { fontOf, FONTS, reformat, type ChartKind, type Design, type El } from "../scene.ts";
import { CIRCLE, HEART, SPARK, SQUARE, star } from "../shapes.ts";
import { barsPath, code128, ean13 } from "./barcode.ts";
import * as make from "./make.ts";
import { applyEffect, EFFECTS } from "./photo-effects.ts";
import { fillPages, plain, readRows } from "./series.ts";

interface Ctx { ed: Ed; tools: PanelTools; lang: "fr" | "en"; /** Redessine l'écran de l'appli. */ again: () => void }
type Node_ = Node | null | false;
interface App { id: string; name: string; desc: string; keys: string; icon: IconName; group: Group; open: (c: Ctx) => Node_[] }
type Group = "create" | "import" | "look" | "photo" | "auto";
const GROUPS: [Group, string][] = [["create", tr("Créer", "Create")], ["import", tr("Importer", "Import")], ["photo", "Photos"], ["look", tr("Décorer", "Decorate")], ["auto", tr("Gagner du temps", "Save time")]];

/* Ce qui est écrit dans une appli y reste quand on y revient. */
const kept = new Map<string, string>();
const keep = (key: string, first = "") => kept.get(key) ?? first;
const field = (key: string, label: string, first = "", props: Record<string, unknown> = {}) => { const i = h("input", { value: keep(key, first), oninput: () => { kept.set(key, i.value); }, ...props }); i.dataset.k = key; return h("label.st-field", {}, label, i); };
const area = (key: string, label: string, first: string, rows = 5) => { const i = h("textarea", { rows, value: keep(key, first), oninput: () => { kept.set(key, i.value); } }); i.dataset.k = key; return h("label.st-field", {}, label, i); };
const choice = (c: Ctx, key: string, label: string, list: [string, string][]) => { const value = keep(key, list[0][0]); return h("div.st-chips", { role: "group", aria: { label } }, ...list.map(([id, name]) => button(name, null, { pressed: id === value, k: `${key}-${id}`, onclick: () => { kept.set(key, id); c.again(); } }))); };
const color = (c: Ctx, key: string, label: string, first: string) => colors(c.ed, label, keep(key, first), (v) => { kept.set(key, v); }, c.again);
const go = (label: string, onclick: () => void, name: IconName = "plus") => button(label, name, { text: true, cls: "st-key", onclick });
const small = (text: string) => h("p.st-small", {}, text);
const seed = (key: string) => Number(keep(key, "3"));
const shuffle = (c: Ctx, key: string, run: () => void) => button(tr("Autre version", "Another version"), "shuffle", { text: true, cls: "st-soft", onclick: () => { kept.set(key, String(seed(key) + 1)); if (last.length && last.every((id) => c.ed.page.els.some((el) => el.id === id))) c.ed.page.els = c.ed.page.els.filter((el) => !last.includes(el.id)); run(); } });
/** Derniers éléments posés : « Autre version » les remplace au lieu de les empiler. */
let last: string[] = [];
const put = (c: Ctx, els: El[], back = false) => {
  if (!els.length) return;
  last = els.map((el) => el.id);
  c.ed.add(...els);
  if (back) { c.ed.order("back"); }
};
const tints = (c: Ctx, key: string) => h("div.st-tints", { role: "group", aria: { label: tr("Couleurs", "Colours") } }, ...palettes(c).map((t, i) => { const b = h("button", { type: "button", aria: { label: `${tr("Couleurs", "Colours")} ${i + 1}`, pressed: String(keep(key, "0") === String(i)) }, onclick: () => { kept.set(key, String(i)); c.again(); } }, ...t.map((x) => { const s = h("i"); s.style.background = x; return s; })); return b; }));
const palettes = (c: Ctx) => [...(c.ed.brand.colors.length > 1 ? [c.ed.brand.colors.slice(0, 4)] : []), ...make.TINTS];
const tint = (c: Ctx, key: string) => palettes(c)[Number(keep(key, "0"))] ?? make.TINTS[0];
const lines = (key: string, first: string) => keep(key, first).split("\n").map((l) => l.trim()).filter(Boolean);
const link = (c: Ctx, tab: string, label: string, name: IconName) => button(label, name, { text: true, cls: "st-soft", onclick: () => c.ed.showTab(tab) });

async function readPdf(c: Ctx, file: File, say: (m: string) => void): Promise<void> {
  const { openPdf } = await import("../../../../core/pdf/open-pdf.ts");
  const pdf = await openPdf(await file.arrayBuffer());
  const count = Math.min(pdf.numPages, 30);
  const { w, h: height, format } = c.ed.page;
  const pages: Design[] = [];
  for (let i = 1; i <= count; i++) {
    say(`${tr("Page", "Page")} ${i} / ${count}`);
    const page = await pdf.getPage(i);
    const size = page.getViewport({ scale: 1 });
    const view = page.getViewport({ scale: Math.min(3, 2000 / Math.max(size.width, size.height)) });
    const canvas = h("canvas", { width: Math.round(view.width), height: Math.round(view.height) });
    await page.render({ canvas, viewport: view }).promise;
    const blob = await new Promise<Blob>((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error("pdf"))), "image/jpeg", 0.92));
    const src = await c.ed.keepImage(blob);
    const k = Math.min(w / view.width, height / view.height);
    pages.push({ format, w, h: height, bg: "#ffffff", bg2: "", els: [element("image", { src, x: w / 2, y: height / 2, w: view.width * k, h: view.height * k })] });
  }
  await pdf.loadingTask.destroy();
  const blank = c.ed.doc.pages.every((p) => !p.els.length);
  await c.ed.setPages(blank ? pages : [...c.ed.doc.pages, ...pages]);
  say(`${count} ${tr("pages ajoutées.", "pages added.")}${pdf.numPages > count ? ` ${tr("Seules les 30 premières sont importées.", "Only the first 30 are imported.")}` : ""}`);
}

const DATA = tr("Mois\tVentes\nJanvier\t12\nFévrier\t18\nMars\t27\nAvril\t31", "Month\tSales\nJanuary\t12\nFebruary\t18\nMarch\t27\nApril\t31");
const APPS: App[] = [
  { id: "qr", name: tr("Code QR", "QR code"), desc: tr("Lien, Wi-Fi, contact", "Link, Wi-Fi, contact"), keys: "qrcode lien wifi contact vcard menu", icon: "qr-code", group: "create", open: (c) => {
    const kind = keep("qr-kind", "url") as QrKind;
    const fields: Record<QrKind, HTMLElement[]> = {
      url: [field("qr-url", tr("Adresse du site", "Website address"), "", { placeholder: "https://", inputMode: "url" })], text: [area("qr-text", tr("Texte", "Text"), "", 3)],
      wifi: [field("qr-ssid", tr("Nom du Wi-Fi", "Wi-Fi name")), field("qr-password", tr("Mot de passe du Wi-Fi", "Wi-Fi password"))],
      contact: [field("qr-name", tr("Nom", "Name")), field("qr-org", tr("Entreprise", "Company")), field("qr-tel", tr("Téléphone", "Phone"), "", { type: "tel" }), field("qr-email", "E-mail", "", { type: "email" }), field("qr-site", tr("Site", "Website"))],
    };
    return [choice(c, "qr-kind", tr("Contenu", "Content"), [["url", tr("Lien", "Link")], ["wifi", "Wi-Fi"], ["contact", "Contact"], ["text", tr("Texte", "Text")]]), ...fields[kind], color(c, "qr-color", tr("Couleur du code", "Code colour"), "#131a33"), go(tr("Ajouter le code QR", "Add QR code"), () => {
      const value = qrPayload(kind, Object.fromEntries(["url", "text", "ssid", "password", "name", "org", "tel", "email", "site"].map((k) => [k, keep(`qr-${k}`)])));
      if (!value) { c.ed.say(tr("Remplissez d'abord le contenu.", "Fill in the content first.")); return; }
      const { data, size } = encode(value, { border: 2 });
      const { w, h: height } = c.ed.page;
      const at = { x: w / 2, y: height / 2, w: Math.min(w, height) * 0.3, h: Math.min(w, height) * 0.3, group: newId() };
      put(c, [element("rect", { ...at, fill: "#ffffff" }), element("shape", { ...at, d: data.map((row, y) => row.map((on, x) => (on ? `M${x} ${y}h1v1h-1z` : "")).join("")).join(""), box: size, fill: keep("qr-color", "#131a33") })]);
    }), small(tr("Gardez une couleur foncée et testez avec votre téléphone avant d'imprimer.", "Keep a dark colour and test with your phone before printing."))];
  } },
  { id: "barcode", name: tr("Code-barres", "Barcode"), desc: tr("Produit ou référence", "Product or reference"), keys: "ean gtin code 128 etiquette produit", icon: "barcode", group: "create", open: (c) => {
    const ean = keep("bar-kind", "ean") === "ean";
    return [choice(c, "bar-kind", tr("Type", "Type"), [["ean", tr("Produit (EAN-13)", "Product (EAN-13)")], ["128", tr("Référence (Code 128)", "Reference (Code 128)")]]), field(ean ? "bar-ean" : "bar-128", ean ? tr("12 ou 13 chiffres", "12 or 13 digits") : tr("Lettres sans accent et chiffres", "Letters and digits"), ean ? "400638133393" : "REF-0001", ean ? { inputMode: "numeric" } : {}), go(tr("Ajouter le code-barres", "Add barcode"), () => {
      const code = ean ? ean13(keep("bar-ean", "400638133393")) : code128(keep("bar-128", "REF-0001"));
      if (!code) { c.ed.say(ean ? tr("Il faut 12 chiffres, ou 13 avec la bonne clé de contrôle.", "Enter 12 digits, or 13 with a valid check digit.") : tr("Seulement des lettres sans accent, des chiffres et des signes simples.", "Only plain letters, digits and simple signs.")); return; }
      const { w, h: height } = c.ed.page;
      const n = code.bars.length;
      const bw = Math.min(w, height) * 0.46;
      const bh = bw * 0.42;
      const at = { x: w / 2, y: height / 2, group: newId() };
      // Le tracé est dans un carré de n × n, étiré au rectangle voulu.
      put(c, [element("rect", { ...at, y: height / 2 + bh * 0.1, w: bw * 1.2, h: bh * 1.5, fill: "#ffffff" }), element("shape", { ...at, w: bw, h: bh, box: n, d: barsPath(code.bars, n), fill: "#131a33" }), element("text", { ...at, y: height / 2 + bh * 0.63, w: bw, h: bw * 0.08, text: code.text, size: bw * 0.07, font: "Space Grotesk", bold: false, align: "center", spacing: 0.12, fill: "#131a33" })]);
    }), ean && small(tr("Le 13e chiffre est calculé tout seul. Pour vendre en magasin, le numéro s'achète auprès de GS1.", "The 13th digit is calculated for you. To sell in shops, buy the number from GS1."))];
  } },
  { id: "chart", name: tr("Tableau ou graphique", "Table or chart"), desc: tr("Collez depuis Excel ou Sheets", "Paste from Excel or Sheets"), keys: "excel google sheets csv donnees graphique tableau camembert courbe chart table", icon: "chart-bar", group: "import", open: (c) => [
    area("data", tr("Collez vos cellules ici", "Paste your cells here"), DATA, 7), filePicker(tr("Ou choisir un fichier CSV", "Or choose a CSV file"), ".csv,.tsv,.txt,text/csv", ([f]) => void f.text().then((t) => { kept.set("data", t.slice(0, 100_000)); c.again(); })),
    choice(c, "data-kind", tr("Résultat", "Result"), [["bars", tr("Barres", "Bars")], ["line", tr("Courbe", "Line")], ["ring", tr("Anneau", "Ring")], ["table", tr("Tableau", "Table")]]), color(c, "data-color", tr("Couleur", "Colour"), "#2546eb"), go(tr("Ajouter à la page", "Add to page"), () => {
      const rows = readRows(keep("data", DATA)).slice(0, 40).map((r) => r.slice(0, 8));
      const kind = keep("data-kind", "bars");
      const { w, h: height } = c.ed.page;
      const base = { font: "Schibsted Grotesk", w: w * 0.78, size: w * 0.024 };
      if (!rows.length) return;
      if (kind === "table") { const cols = Math.max(...rows.map((r) => r.length)); put(c, [element("table", { ...base, h: Math.min(height * 0.84, w * 0.07 * rows.length), size: Math.min(w * 0.026, (height * 0.84) / rows.length * 0.4), fill: "#131a33", fill2: keep("data-color", "#2546eb"), stroke: "#cdd5e6", strokeW: w * 0.001, rows: rows.map((r) => Array.from({ length: cols }, (_, i) => r[i] ?? "")) })]); return; }
      const number = (v = "") => v.replace(/[\s\u00a0€$%]/g, "").replace(",", ".");
      const pairs = rows.map(([name, v]) => [name, number(v)]).filter(([, v]) => v !== "" && Number.isFinite(Number(v))).slice(0, 16);
      if (!pairs.length) { c.ed.say(tr("Il faut des noms dans la première colonne et des nombres dans la deuxième.", "Put names in the first column and numbers in the second.")); return; }
      put(c, [element("chart", { ...base, chart: kind as ChartKind, h: Math.min(height * 0.6, w * 0.46), fill: keep("data-color", "#2546eb"), rows: pairs })]);
    })] },
  { id: "pdf", name: tr("Importer un PDF", "Import a PDF"), desc: tr("Chaque page devient une page", "Each page becomes a page"), keys: "pdf document page import", icon: "file-pdf", group: "import", open: (c) => { const note = h("p.st-small", { role: "status" }); return [filePicker(tr("Choisir un PDF", "Choose a PDF"), "application/pdf,.pdf", ([f]) => void readPdf(c, f, (m) => { note.textContent = m; }).catch(() => { note.textContent = tr("Ce PDF ne peut pas être ouvert. Il est peut-être protégé par un mot de passe.", "This PDF cannot be opened. It may be password protected."); }), { main: true }), note, small(tr("Les pages arrivent comme des images : ajoutez du texte, une signature ou des formes par-dessus. Le fichier reste sur votre appareil.", "Pages come in as pictures: add text, a signature or shapes on top. The file stays on your device."))]; } },
  { id: "drives", name: "Drive, Dropbox, iCloud", desc: tr("Prendre un fichier dans votre nuage", "Pick a file from your cloud"), keys: "google drive dropbox icloud onedrive nuage cloud fichier", icon: "cloud", group: "import", open: (c) => [filePicker(tr("Ouvrir mes fichiers", "Open my files"), "image/*", (files) => void c.ed.importFiles(files), { multiple: true, main: true }),
    small(tr("Sur téléphone : touchez « Parcourir », puis choisissez Drive, Dropbox ou iCloud dans la liste.", "On a phone: tap “Browse”, then pick Drive, Dropbox or iCloud from the list.")), small(tr("Sur ordinateur : vos dossiers synchronisés apparaissent à gauche de la fenêtre.", "On a computer: your synced folders appear on the left of the window.")), small(tr("Cutova ne demande aucun accès à votre compte : seul le fichier choisi est ouvert.", "Cutova never asks for access to your account: only the file you choose is opened."))] },
  { id: "photos", name: tr("Photos libres", "Free photos"), desc: tr("Recherche en ligne", "Online search"), keys: "photo image openverse banque stock", icon: "images-square", group: "photo", open: (c) => photoPanel((photo, name) => void c.ed.importFiles([new File([photo], name, { type: photo.type })])) },
  { id: "collage", name: "Collage", desc: tr("Vos photos, bien rangées", "Your photos, neatly arranged"), keys: "photos grille album mosaique collage", icon: "grid-four", group: "photo", open: (c) => {
    const lay = (srcs: string[]) => { const { w, h: height } = c.ed.page; put(c, make.collage(c.ed.page, srcs.length, (Number(keep("col-gap", "2")) / 100) * Math.min(w, height), seed("col-seed")).map((r, i) => element("image", { ...r, src: srcs[i], d: SQUARE, zoom: 1 }))); };
    return [filePicker(tr("Choisir de 2 à 16 photos", "Choose 2 to 16 photos"), "image/*", (files) => void (async () => { collage = []; for (const f of files.slice(0, 16)) { try { collage.push(await c.ed.keepImage(f)); } catch { c.ed.say(tr("Une image n'a pas pu être lue.", "One picture could not be read.")); } } if (collage.length) lay(collage); c.again(); })(), { multiple: true, main: true }),
      range(tr("Espace entre les photos", "Space between photos"), Number(keep("col-gap", "2")), 0, 6, (v) => { kept.set("col-gap", String(v)); }, () => undefined), collage.length > 0 && shuffle(c, "col-seed", () => lay(collage)), small(tr("Glissez ensuite une photo pour changer son cadrage.", "Then drag a photo to change its crop."))];
  } },
  { id: "effects", name: tr("Effets photo", "Photo effects"), desc: tr("BD, deux couleurs, glitch…", "Comic, duotone, glitch…"), keys: "effet filtre photo duotone glitch pixel croquis bd dessin halftone", icon: "magic-wand", group: "photo", open: (c) => {
    const el = c.ed.sel.find((x) => x.type === "image" && x.src && c.ed.images.has(x.src));
    if (!el) return [small(tr("Sélectionnez d'abord une photo sur la page, puis revenez ici.", "First select a photo on the page, then come back here.")), button(tr("J'ai choisi ma photo", "I selected my photo"), "check", { text: true, cls: "st-key", onclick: c.again }), link(c, "uploads", tr("Ajouter une photo", "Add a photo"), "image")];
    const image = c.ed.images.get(el.src!)!;
    const [dark, light] = [keep("fx-dark", "#3b1d8f"), keep("fx-light", "#ffd9a8")];
    return [h("div.st-tiles.st-tiles--two", {}, ...EFFECTS.map(([id, name]) => { const view = applyEffect(image, id, dark, light, 220); return h("button.st-tile.st-tile--photo.st-tile--named", { type: "button", onclick: () => applyEffect(image, id, dark, light, 2400).toBlob((b) => { if (b) void c.ed.importFiles([b], el); }, "image/png") }, view, h("span", {}, name)); })), color(c, "fx-dark", tr("Couleur foncée", "Dark colour"), "#3b1d8f"), color(c, "fx-light", tr("Couleur claire", "Light colour"), "#ffd9a8"), small(tr("La photo d'origine reste dans « Importer ».", "The original photo stays in “Uploads”."))];
  } },
  { id: "calendar", name: tr("Calendrier", "Calendar"), desc: tr("Le mois de votre choix", "Any month you like"), keys: "calendrier mois date planning agenda annee", icon: "calendar-blank", group: "create", open: (c) => {
    const now = new Date();
    const value = keep("cal", `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`);
    const add = (year: number, month: number, page = c.ed.page) => make.calendar(page, year, month, c.lang, keep("cal-first", c.lang === "fr" ? "1" : "0") === "1", keep("cal-color", "#2546eb"));
    const parts = () => { const [y, m] = keep("cal", value).split("-").map(Number); return [y || now.getFullYear(), (m || 1) - 1]; };
    return [field("cal", tr("Mois", "Month"), value, { type: "month" }), choice(c, "cal-first", tr("Premier jour", "First day"), c.lang === "fr" ? [["1", "Lundi en premier"], ["0", "Dimanche en premier"]] : [["0", "Sunday first"], ["1", "Monday first"]]), color(c, "cal-color", tr("Couleur", "Colour"), "#2546eb"), go(tr("Ajouter ce mois", "Add this month"), () => put(c, add(parts()[0], parts()[1]))),
      button(tr("Créer les 12 mois, une page chacun", "Create 12 months, one page each"), "stack", { text: true, cls: "st-soft", onclick: () => { const [y] = parts(); const { format, w, h: height, bg, bg2 } = c.ed.page; void c.ed.setPages([...c.ed.doc.pages.filter((p) => p.els.length), ...Array.from({ length: 12 }, (_, m) => ({ format, w, h: height, bg, bg2, els: add(y, m) }))]); } })];
  } },
  { id: "cloud", name: tr("Nuage de mots", "Word cloud"), desc: tr("À partir de votre texte", "From your own text"), keys: "nuage mots texte wordcloud", icon: "cloud", group: "create", open: (c) => {
    const first = tr("équipe idées projet client idées équipe qualité écoute équipe énergie partage projet curiosité confiance soin humour idées réussite", "team ideas project customer ideas team quality listening team energy sharing project curiosity trust care humour ideas success");
    const run = () => { const font = keep("cloud-font", "Poppins"); void c.tools.loadFonts([font]).then(() => { const x = h("canvas").getContext("2d")!; x.font = fontOf({ font, bold: true, size: 100 }); put(c, make.wordCloud(c.ed.page, make.wordCounts(keep("cloud", first)), tint(c, "cloud-tint"), font, (word) => x.measureText(word).width / 100, seed("cloud-seed"))); }); };
    const font = h("select", { onchange: () => { kept.set("cloud-font", font.value); } }, ...Object.keys(FONTS).map((f) => h("option", { value: f, selected: f === keep("cloud-font", "Poppins") }, f)));
    return [area("cloud", tr("Collez un texte ou une liste de mots", "Paste some text or a list of words"), first, 6), h("label.st-field", {}, tr("Police", "Font"), font), tints(c, "cloud-tint"), go(tr("Créer le nuage", "Create the cloud"), run), shuffle(c, "cloud-seed", run), small(tr("Un mot répété est plus gros. Les petits mots (le, de, et…) sont retirés.", "A repeated word gets bigger. Small words (the, of, and…) are removed."))];
  } },
  { id: "timeline", name: tr("Frise", "Timeline"), desc: tr("Des dates sur une ligne", "Dates along a line"), keys: "frise chronologique dates etapes histoire timeline planning", icon: "path", group: "create", open: (c) => { const first = tr("2023 : l'idée\n2024 : premier atelier\n2025 : ouverture de la boutique\n2026 : deuxième adresse", "2023: the idea\n2024: first workshop\n2025: the shop opens\n2026: second address"); return [area("time", tr("Une étape par ligne : date, deux-points, texte", "One step per line: date, colon, text"), first), tints(c, "time-tint"), go(tr("Ajouter la frise", "Add timeline"), () => put(c, make.timeline(c.ed.page, make.readSteps(keep("time", first)), tint(c, "time-tint"))))]; } },
  { id: "org", name: tr("Organigramme", "Org chart"), desc: tr("Équipe, idées, arbre", "Team, ideas, tree"), keys: "organigramme equipe arbre carte mentale hierarchie genealogique mind map", icon: "tree-structure", group: "create", open: (c) => { const first = tr("Directrice\n  Vente\n    Boutique\n    En ligne\n  Atelier\n  Administration", "Director\n  Sales\n    Shop\n    Online\n  Workshop\n  Office"); return [area("org", tr("Une case par ligne. Deux espaces devant = en dessous", "One box per line. Two spaces in front = below"), first, 8), tints(c, "org-tint"), go(tr("Ajouter l'organigramme", "Add org chart"), () => put(c, make.orgChart(c.ed.page, make.readTree(keep("org", first)), tint(c, "org-tint")))), small(tr("Pratique aussi pour une carte mentale ou un arbre de famille.", "Also handy for a mind map or a family tree."))]; } },
  { id: "list", name: tr("Liste à cocher", "Checklist"), desc: tr("Courses, valise, tâches", "Shopping, packing, tasks"), keys: "liste taches courses todo checklist cases", icon: "list-checks", group: "create", open: (c) => { const first = tr("Passeport\nChargeur\nBrosse à dents\nMaillot de bain", "Passport\nCharger\nToothbrush\nSwimsuit"); return [area("list", tr("Un élément par ligne", "One item per line"), first, 7), color(c, "list-color", tr("Couleur des cases", "Box colour"), "#2546eb"), go(tr("Ajouter la liste", "Add list"), () => put(c, make.checklist(c.ed.page, lines("list", first).slice(0, 24), keep("list-color", "#2546eb"))))]; } },
  { id: "gauge", name: tr("Pourcentage", "Percentage"), desc: tr("Anneau, barre ou points", "Ring, bar or dots"), keys: "pourcentage jauge anneau barre progression chiffre gauge percent", icon: "gauge", group: "create", open: (c) => [range(tr("Valeur", "Value"), Number(keep("gauge", "72")), 0, 100, (v) => { kept.set("gauge", String(Math.round(v))); }, () => undefined), choice(c, "gauge-kind", "Style", [["ring", tr("Anneau", "Ring")], ["bar", tr("Barre", "Bar")], ["dots", tr("100 points", "100 dots")]]), color(c, "gauge-color", tr("Couleur", "Colour"), "#2546eb"), go(tr("Ajouter", "Add"), () => put(c, make.gauge(c.ed.page, Number(keep("gauge", "72")), keep("gauge-kind", "ring") as "ring" | "bar" | "dots", keep("gauge-color", "#2546eb"))))] },
  { id: "stamp", name: tr("Tampon", "Stamp"), desc: tr("Rond, avec texte en cercle", "Round, with curved text"), keys: "tampon sceau logo cachet badge stamp", icon: "stamp", group: "create", open: (c) => [field("stamp-a", tr("Texte autour", "Text around"), tr("Fait à la main avec soin", "Handmade with care")), field("stamp-b", tr("Au centre", "In the centre"), "2026"), color(c, "stamp-color", tr("Couleur de l'encre", "Ink colour"), "#a3142b"), go(tr("Ajouter le tampon", "Add stamp"), () => put(c, make.stamp(c.ed.page, keep("stamp-a", tr("Fait à la main avec soin", "Handmade with care")).slice(0, 34), keep("stamp-b", "2026").slice(0, 14), keep("stamp-color", "#a3142b"))))] },
  { id: "price", name: tr("Étiquette de prix", "Price tag"), desc: tr("Prix, ancien prix, mention", "Price, old price, note"), keys: "prix etiquette promo solde price tag boutique", icon: "currency-eur", group: "create", open: (c) => [field("price", tr("Prix", "Price"), "19,90 €"), field("price-old", tr("Ancien prix (facultatif)", "Old price (optional)"), "29,90 €"), field("price-note", tr("Mention (facultatif)", "Note (optional)"), tr("Jusqu'à dimanche", "Until Sunday")), color(c, "price-color", tr("Couleur", "Colour"), "#ffd23f"), go(tr("Ajouter l'étiquette", "Add tag"), () => put(c, make.price(c.ed.page, keep("price", "19,90 €"), keep("price-old", "29,90 €"), keep("price-note", tr("Jusqu'à dimanche", "Until Sunday")), keep("price-color", "#ffd23f")))), small(tr("Pour une vraie promotion en France, l'ancien prix est le plus bas des 30 derniers jours.", "For a real sale in the EU, the old price is the lowest of the last 30 days."))] },
  { id: "pattern", name: tr("Motifs", "Patterns"), desc: tr("Pois, vagues, damier…", "Dots, waves, checks…"), keys: "motif fond pois rayures damier vagues pattern background", icon: "dots-nine", group: "look", open: (c) => {
    const n = Number(keep("pat-n", "8"));
    const fill = keep("pat-color", "#2546eb");
    return [h("div.st-tiles", {}, ...make.PATTERNS.map((kind, i) => { const view = document.createElementNS("http://www.w3.org/2000/svg", "svg"); view.setAttribute("viewBox", "0 0 100 100"); const p = document.createElementNS("http://www.w3.org/2000/svg", "path"); p.setAttribute("d", make.pattern(kind, 5)); p.setAttribute("fill", fill); view.append(p); return h("button.st-tile", { type: "button", aria: { label: `${tr("Motif", "Pattern")} ${i + 1}` }, onclick: () => { const { w, h: height } = c.ed.page; const s = Math.max(w, height); put(c, [element("shape", { d: make.pattern(kind, n), w: s, h: s, x: w / 2, y: height / 2, fill, opacity: Number(keep("pat-alpha", "30")) / 100 })], true); } }, view as unknown as Node); })),
      range(tr("Finesse", "Density"), n, 3, 16, (v) => { kept.set("pat-n", String(Math.round(v))); }, () => undefined), range(tr("Force", "Strength"), Number(keep("pat-alpha", "30")), 5, 100, (v) => { kept.set("pat-alpha", String(Math.round(v))); }, () => undefined), color(c, "pat-color", tr("Couleur", "Colour"), "#2546eb"), small(tr("Le motif se place derrière le reste.", "The pattern goes behind everything else."))];
  } },
  { id: "gradient", name: tr("Dégradés", "Gradients"), desc: tr("Un fond en un clic", "A background in one click"), keys: "degrade fond couleur gradient background", icon: "gradient", group: "look", open: (c) => [h("div.st-tiles", {}, ...GRADIENTS.map(([a, b], i) => { const t = h("button.st-tile", { type: "button", aria: { label: `${tr("Dégradé", "Gradient")} ${i + 1}` }, onclick: () => { Object.assign(c.ed.page, { bg: a, bg2: b }); c.ed.commit(); } }); t.style.background = `linear-gradient(${a}, ${b})`; return t; })), button(tr("Retirer le dégradé", "Remove gradient"), null, { cls: "st-soft", onclick: () => { c.ed.page.bg2 = ""; c.ed.commit(); } })] },
  { id: "waves", name: tr("Vagues", "Waves"), desc: tr("Un bord doux pour la page", "A soft page edge"), keys: "vague courbe bord decor waves", icon: "waves", group: "look", open: (c) => { const run = () => put(c, make.waves(c.ed.page, tint(c, "wave-tint"), seed("wave-seed"), keep("wave-at", "bottom") as "top" | "bottom"), true); return [choice(c, "wave-at", tr("Place", "Place"), [["bottom", tr("En bas", "Bottom")], ["top", tr("En haut", "Top")]]), tints(c, "wave-tint"), go(tr("Ajouter les vagues", "Add waves"), run), shuffle(c, "wave-seed", run)]; } },
  { id: "confetti", name: "Confettis", desc: tr("Fête, cœurs, étoiles", "Party, hearts, stars"), keys: "confetti fete coeur etoile party anniversaire", icon: "confetti", group: "look", open: (c) => { const sets: Record<string, string[]> = { mix: [CIRCLE, SQUARE, star(5, 21)], hearts: [HEART], stars: [star(5, 21), SPARK] }; const run = () => put(c, make.confetti(c.ed.page, tint(c, "conf-tint"), seed("conf-seed"), Math.round(Number(keep("conf-n", "60"))), sets[keep("conf-kind", "mix")])); return [choice(c, "conf-kind", tr("Formes", "Shapes"), [["mix", "Confettis"], ["hearts", tr("Cœurs", "Hearts")], ["stars", tr("Étoiles", "Stars")]]), range(tr("Quantité", "Amount"), Number(keep("conf-n", "60")), 10, 160, (v) => { kept.set("conf-n", String(v)); }, () => undefined), tints(c, "conf-tint"), go(tr("Lancer les confettis", "Throw confetti"), run, "confetti"), shuffle(c, "conf-seed", run)]; } },
  { id: "mockups", name: tr("Maquettes", "Mockups"), desc: tr("Votre design sur un objet", "Your design on an object"), keys: "maquette telephone ordinateur tee shirt affiche mockup", icon: "device-mobile", group: "look", open: (c) => [small(tr("Choisissez un objet : une page est ajoutée avec votre design posé dessus.", "Pick an object: a page is added with your design on it.")), h("div.st-chips", {}, ...MOCKUPS.map((m) => button(m.name, null, { onclick: () => c.ed.mock(m.id) })))] },
  { id: "series", name: tr("Créer en série", "Bulk create"), desc: tr("Badges, diplômes, invitations", "Badges, diplomas, invitations"), keys: "serie masse excel liste noms badge diplome bulk", icon: "stack", group: "auto", open: (c) => {
    const message = h("p.st-small", { role: "alert" });
    const first = tr("nom\tville\nInès\tLyon\nMalo\tNantes", "name\tcity\nInes\tLeeds\nMax\tYork");
    return [small(tr("1. Dans un texte de la page, écrivez {nom}. 2. Collez votre tableau. 3. Une page est créée par ligne.", "1. In a text on the page, write {name}. 2. Paste your table. 3. One page is made per row.")), area("series", tr("Votre tableau", "Your table"), first), go(tr("Créer les pages", "Create pages"), () => {
      const rows = readRows(keep("series", first)).slice(0, 201);
      const texts = plain(c.ed.page.els.map((el) => el.text ?? "").join(" "));
      if (rows.length < 2) { message.textContent = tr("Collez au moins une ligne de titres et une ligne de données.", "Paste at least a header row and one data row."); return; }
      if (!rows[0].some((name) => texts.includes(`{${plain(name)}}`))) { message.textContent = `${tr("Écrivez d'abord ceci dans un texte de la page :", "First write this in a text on the page:")} {${rows[0][0]}}`; return; }
      void c.ed.setPages([...c.ed.doc.pages.slice(0, c.ed.index + 1), ...fillPages(c.ed.page, rows), ...c.ed.doc.pages.slice(c.ed.index + 1)]);
    }, "stack"), message];
  } },
  { id: "numbers", name: tr("Numéros de page", "Page numbers"), desc: tr("Sur toutes les pages", "On every page"), keys: "numero page pagination", icon: "hash", group: "auto", open: (c) => [small(tr("Ajoute le numéro en bas à droite de chaque page. Recommencez après avoir déplacé des pages.", "Adds the number at the bottom right of each page. Run it again after moving pages.")), go(tr("Numéroter les pages", "Number the pages"), () => { c.ed.doc.pages.forEach((p, i) => { p.els = p.els.filter((el) => !el.id.startsWith("num")); p.els.push(element("text", { id: `num${i}-${newId()}`, text: String(i + 1), size: p.w * 0.018, w: p.w * 0.08, h: p.w * 0.021, x: p.w * 0.94, y: p.h - p.w * 0.03, align: "right", bold: false, fill: "#535d78" })); }); c.ed.commit(); }, "hash")] },
  { id: "formats", name: tr("Une copie par réseau", "One copy per network"), desc: tr("Story, carré, bannière…", "Story, square, banner…"), keys: "format redimensionner story carre tiktok linkedin resize", icon: "resize", group: "auto", open: (c) => [small(tr("Ajoute à la suite de votre projet la page en cours dans d'autres tailles. Vérifiez ensuite chaque page.", "Adds the current page in other sizes to your project. Then check each page.")), h("div.st-chips", {}, ...([["square", 1080, 1080, tr("Carré", "Square")], ["portrait", 1080, 1350, "Portrait"], ["story", 1080, 1920, "Story"], ["x-post", 1600, 900, tr("Large", "Wide")]] as [string, number, number, string][]).map(([id, w, height, name]) => button(name, "plus", { text: true, onclick: () => void c.ed.setPages([...c.ed.doc.pages, { ...reformat(c.ed.page, id, w, height), els: reformat(c.ed.page, id, w, height).els.map((el) => ({ ...el, id: newId() })) }]) })))] },
  { id: "sign", name: "Signature", desc: tr("Dessinez-la au doigt", "Draw it with your finger"), keys: "signature signer dessin stylo", icon: "signature", group: "auto", open: (c) => [small(tr("Choisissez le crayon, puis signez directement sur la page.", "Pick the pen, then sign right on the page.")), go(tr("Prendre le crayon", "Pick up the pen"), () => { c.ed.pen = { kind: "pen", color: "#17255c", width: c.ed.page.w * 0.005 }; c.ed.showTab("draw"); }, "pencil-simple")] },
];
const GRADIENTS: [string, string][] = [["#2546eb", "#7a22c9"], ["#ff5a45", "#ffb627"], ["#ffe3ea", "#d9c7ff"], ["#0b5c74", "#0b2a45"], ["#d9f5e8", "#a8dcff"], ["#fff1c9", "#ffc2a8"], ["#131a33", "#3b1d8f"], ["#ff7ac0", "#ffb99a"], ["#12402f", "#6b8f71"], ["#f6f2ea", "#e2d3bd"], ["#1aa7c4", "#b8f0d8"], ["#7a3b22", "#f2a65a"], ["#eef2ff", "#ffffff"], ["#0e0e10", "#44485a"], ["#ffd23f", "#ff7a3d"], ["#a3142b", "#4d0716"]];

let collage: string[] = [];
let query = "";
let opened = "";
/** Ouvre une appli précise (recherche générale, lien direct). */
export const openApp = (id: string): void => { opened = id; };
export const appList = (): { id: string; name: string; keys: string; icon: IconName }[] => APPS;

export function apps(ed: Ed, body: HTMLElement, tools: PanelTools): void {
  const lang = isFrench ? "fr" : "en";
  const again = () => apps(ed, body, tools);
  const app = APPS.find((a) => a.id === opened);
  if (app) {
    const focus = body.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset?.k : undefined;
    body.replaceChildren(h("div.st-back", {}, button(tr("Toutes les applis", "All apps"), "arrow-left", { onclick: () => { opened = ""; last = []; again(); body.scrollTop = 0; } }), h("h2", {}, app.name)), ...app.open({ ed, tools, lang, again }).filter((n): n is Node => !!n));
    if (focus) body.querySelector<HTMLElement>(`[data-k="${CSS.escape(focus)}"]`)?.focus();
    return;
  }
  const list = h("div");
  const card = (a: App, i: number) => h("button.st-app", { type: "button", onclick: () => { opened = a.id; again(); body.scrollTop = 0; body.querySelector<HTMLElement>("button")?.focus(); } }, h(`span.st-app-icon.st-app-icon--${i % 6}`, {}, icon(a.icon) as unknown as Node), h("strong", {}, a.name), h("small", {}, a.desc));
  const others = () => TOOLS.filter((x) => x.app !== "design");
  const fill = () => {
    const words = plain(query).split(/\s+/).filter(Boolean);
    const hit = (s: string) => words.every((w) => plain(s).includes(w));
    const found = APPS.filter((a) => hit(`${a.name} ${a.desc} ${a.keys}`));
    const tools_ = others().filter((x) => !words.length || hit(`${x[lang].name} ${x[lang].keys}`));
    list.replaceChildren(...(words.length ? [h("div.st-apps", {}, ...found.map((a) => card(a, APPS.indexOf(a))))] : GROUPS.flatMap(([group, name]) => [title(name), h("div.st-apps", {}, ...APPS.filter((a) => a.group === group).map((a) => card(a, APPS.indexOf(a))))])),
      ...(tools_.length ? [title(tr("Autres outils Cutova", "Other Cutova tools")), h("p.st-small", {}, tr("Ils s'ouvrent dans un nouvel onglet. Votre projet reste ici.", "They open in a new tab. Your project stays here.")), h("ul.st-links", {}, ...tools_.map((x) => h("li", {}, h("a", { href: toolPath(x, lang), target: "_blank" }, x[lang].name))))] : []),
      ...(found.length || tools_.length ? [] : [h("p.st-small", {}, tr("Rien trouvé. Essayez un autre mot.", "Nothing found. Try another word."))]));
  };
  const input = h("input", { type: "search", value: query, placeholder: tr("Chercher une appli", "Search apps"), aria: { label: tr("Chercher une appli", "Search apps") }, oninput: () => { query = input.value; fill(); } });
  body.replaceChildren(h("label.st-search", {}, icon("magnifying-glass") as unknown as Node, input), list);
  fill();
}
