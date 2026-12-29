import { Extension, Mark, Node } from "@tiptap/core";
import Image from "@tiptap/extension-image";
import { TableKit } from "@tiptap/extension-table";
import Placeholder from "@tiptap/extension-placeholder";
import StarterKit from "@tiptap/starter-kit";
import { tr } from "../../../i18n/tr.ts";

/** Couleurs du texte et du surligneur : des noms, pas des styles écrits dans la page (la CSP les refuse). */
export const INKS = ["accent", "rouge", "vert", "bleu", "gris"] as const;
export const MARKERS = ["jaune", "vert", "rose", "bleu"] as const;

const named = (name: string, attr: string, tag: string, values: readonly string[]) => Mark.create({
  name,
  addAttributes: () => ({ value: { default: values[0], parseHTML: (el: HTMLElement) => (values.includes(el.getAttribute(attr) ?? "") ? el.getAttribute(attr) : values[0]), renderHTML: (a: Record<string, string>) => ({ [attr]: a.value }) } }),
  parseHTML: () => [{ tag: `${tag}[${attr}]` }],
  renderHTML: ({ HTMLAttributes }) => [tag, HTMLAttributes, 0],
});

/** Alignement et rôle d'un paragraphe (sous-titre, légende, encadré). */
const Blocks = Extension.create({
  name: "blocks",
  addGlobalAttributes() {
    const attr = (name: string, values: string[]) => ({ default: null, parseHTML: (el: HTMLElement) => { const v = el.getAttribute(`data-${name}`) ?? (name === "align" ? el.style.textAlign || el.getAttribute("align") : ""); return values.includes(v ?? "") ? v : null; }, renderHTML: (a: Record<string, string>) => (a[name] ? { [`data-${name}`]: a[name] } : {}) });
    return [{ types: ["paragraph", "heading"], attributes: { align: attr("align", ["center", "right", "justify"]) } }, { types: ["paragraph"], attributes: { look: attr("look", ["title", "subtitle", "caption", "note"]) } }];
  },
});

export const PageBreak = Node.create({
  name: "pageBreak", group: "block", atom: true, selectable: true,
  parseHTML: () => [{ tag: "div[data-break]" }],
  renderHTML: () => ["div", { "data-break": "", "data-noprint": "" }, ["span", {}, tr("Saut de page", "Page break")]],
});

/** Sommaire : rempli par la mise en page (pages.ts), qui connaît les numéros. */
export const Toc = Node.create({
  name: "toc", group: "block", atom: true, selectable: true,
  parseHTML: () => [{ tag: "div[data-toc]" }],
  renderHTML: () => ["div", { "data-toc": "" }],
  addNodeView: () => () => {
    const dom = document.createElement("div");
    dom.dataset.toc = "";
    dom.contentEditable = "false";
    return { dom, ignoreMutation: () => true };
  },
});

const DocImage = Image.extend({
  addAttributes() {
    return { ...this.parent?.(), width: { default: 100, parseHTML: (el: HTMLElement) => Math.min(100, Math.max(10, Number(el.dataset.width) || 100)), renderHTML: (a: Record<string, number>) => ({ "data-width": a.width }) }, title: { default: null } };
  },
  addNodeView: () => ({ node }) => {
    const dom = document.createElement("figure");
    const img = document.createElement("img");
    dom.append(img);
    // « data: » d'image seulement : un document reçu ne peut pas faire charger une adresse extérieure.
    const draw = (n: typeof node) => { const src = String(n.attrs.src ?? ""); if (/^data:image\/(png|jpeg|webp|gif);/.test(src)) img.src = src; img.alt = n.attrs.alt ?? ""; img.style.width = `${n.attrs.width}%`; };
    draw(node);
    return { dom, update: (n) => { if (n.type !== node.type) return false; draw(n); return true; } };
  },
}).configure({ allowBase64: true });

export const extensions = [
  StarterKit.configure({ heading: { levels: [1, 2, 3] }, codeBlock: false, code: false, link: { openOnClick: false, protocols: ["mailto"], isAllowedUri: (url) => /^(https?:\/\/|mailto:)/i.test(url), HTMLAttributes: { rel: "noopener noreferrer", target: null } } }),
  Blocks, PageBreak, Toc, DocImage,
  TableKit.configure({ table: { resizable: false, renderWrapper: false } }),
  named("ink", "data-ink", "span", INKS), named("marker", "data-marker", "mark", MARKERS),
  Placeholder.configure({ placeholder: tr("Écrivez ici, ou choisissez un modèle à gauche.", "Write here, or pick a template on the left.") }),
];
