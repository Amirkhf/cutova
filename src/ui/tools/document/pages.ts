import { Extension } from "@tiptap/core";
import type { Node as PmNode } from "@tiptap/pm/model";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view";
import { PAGE_H, PAGE_W } from "../../../core/export/dom-to-pdf.ts";

/** Marges de la page, en pixels à 96 points par pouce (2 cm environ). */
export const MARGIN = { top: 78, bottom: 84, side: 80 };

const key = new PluginKey<DecorationSet>("pages");
const spacer = (height: number, inline: boolean) => () => {
  const el = document.createElement(inline ? "span" : "div");
  el.className = "dc-space";
  el.style.height = `${height}px`;
  el.contentEditable = "false";
  return el;
};

export interface Heading { level: number; text: string; pos: number; page: number; number: string }
export interface Layout { pages: number; headings: Heading[] }

/** Première position, dans ce bloc de texte, dont la ligne dépasse la limite. */
function splitAt(view: EditorView, dom: HTMLElement, limit: number, scale: number, top0: number): { pos: number; top: number; above: number; below: number } | null {
  const range = document.createRange();
  const walker = document.createTreeWalker(dom, NodeFilter.SHOW_TEXT);
  const tops: number[] = [];
  let hit: { node: Node; offset: number; top: number; line: number } | null = null;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.textContent ?? "";
    for (let i = 0; i < text.length; i++) {
      if (hit && tops.length > hit.line + 2) break;
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const r = range.getClientRects()[0];
      if (!r?.height) continue;
      const top = (r.top - top0) / scale;
      if (!tops.length || top > tops[tops.length - 1] + 3) {
        tops.push(top);
        if (!hit && (r.bottom - top0) / scale > limit) hit = { node, offset: i, top, line: tops.length - 1 };
      }
    }
  }
  return hit && { pos: view.posAtDOM(hit.node, hit.offset), top: hit.top, above: hit.line, below: tops.length - hit.line };
}

/**
 * Découpe le document en vraies pages A4 pendant la frappe : un vide est ajouté avant ce qui dépasse, entre deux blocs ou
 * entre deux lignes d'un paragraphe. L'écran et le PDF ont donc exactement les mêmes pages.
 */
export function pagination(onLayout: (layout: Layout) => void, options: () => { numbered: boolean }) {
  function layout(view: EditorView): void {
    const root = view.dom as HTMLElement;
    if (!root.isConnected || !root.offsetWidth) return;
    // Retirer les vides raccourcit la page : le défilement est remis à sa place à la fin.
    const scroller = root.closest<HTMLElement>("[data-scroll]");
    const scrolled = scroller?.scrollTop ?? 0;
    // Mesure sur le texte sans aucun vide.
    view.dispatch(view.state.tr.setMeta(key, DecorationSet.empty).setMeta("addToHistory", false));
    const doc = view.state.doc;
    const numbers = options().numbered ? numbering(doc) : new Map<number, string>();
    const marks = [...numbers].map(([pos, n]) => Decoration.widget(pos + 1, () => { const s = document.createElement("span"); s.className = "dc-num"; s.contentEditable = "false"; s.textContent = `${n}  `; return s; }, { side: -1, key: `n${n}` }));
    // Copie : ProseMirror vide le tableau qu'on lui donne.
    if (marks.length) view.dispatch(view.state.tr.setMeta(key, DecorationSet.create(doc, [...marks])).setMeta("addToHistory", false));

    const box = root.getBoundingClientRect();
    const scale = box.width / PAGE_W;
    const decorations = [...marks];
    const headings: Heading[] = [];
    const inner = PAGE_H - MARGIN.top - MARGIN.bottom;
    /** Hauteur de vide ajoutée jusqu'ici : les mesures viennent d'une page sans vide. */
    let added = 0;
    let pageEnd = PAGE_H - MARGIN.bottom;
    let forced = false;
    /** Ce qui précède un bloc : bas et marge du bloc d'avant. Un vide empêche les deux marges de se confondre. */
    interface Before { bottom: number; margin: number }
    let before: Before = { bottom: 0, margin: 0 };
    let title: { pos: number; top: number; margin: number; before: Before } | null = null;
    const next = () => { const y = pageEnd + MARGIN.bottom + MARGIN.top; pageEnd += PAGE_H; return y; };
    const push = (pos: number, height: number, inline: boolean) => decorations.push(Decoration.widget(pos, spacer(height, inline), { side: -1, key: `s${pos}-${Math.round(height)}` }));
    /** Coupe un paragraphe : la ligne placée à `top` commence la page suivante. */
    const jumpLine = (pos: number, top: number) => { const height = next() - top; push(pos, height, true); added += height; };
    /** Envoie un bloc entier au début de la page suivante. */
    const jumpBlock = (pos: number, top: number, margin: number, above: Before) => { const y = next(); push(pos, Math.max(0, y - above.bottom - above.margin - margin), false); added += y - top; };
    doc.forEach((node, pos) => {
      const dom = view.nodeDOM(pos) as HTMLElement | null;
      if (!dom?.getBoundingClientRect) return;
      const css = getComputedStyle(dom);
      const r = dom.getBoundingClientRect();
      const measure = () => ({ top: (r.top - box.top) / scale + added, bottom: (r.bottom - box.top) / scale + added });
      const above = before;
      const margin = parseFloat(css.marginTop);
      const seen = () => { before = { bottom: measure().bottom, margin: parseFloat(css.marginBottom) }; };
      if (node.type.name === "pageBreak") { forced = true; seen(); return; }
      if (forced) { forced = false; jumpBlock(pos, measure().top, margin, above); }
      let guard = 0;
      while (measure().bottom > pageEnd + 1 && guard++ < 200) {
        const { top, bottom } = measure();
        const text = node.isTextblock || ["bulletList", "orderedList", "blockquote"].includes(node.type.name);
        // Un titre ne reste jamais seul en bas de page ; une image ou un tableau ne se coupe pas.
        const cut = text && node.type.name !== "heading" ? splitAt(view, dom, pageEnd - added, scale, box.top) : null;
        if (cut && cut.above > 1 && cut.below > 1) jumpLine(cut.pos, cut.top + added);
        else if (cut && cut.above > 0 && bottom - top > inner) jumpLine(cut.pos, cut.top + added);
        else if (bottom - top <= inner) {
          // Un titre juste au-dessus part avec le bloc qu'il annonce.
          if (title) { jumpBlock(title.pos, title.top, title.margin, title.before); headings.at(-1)!.page++; } else jumpBlock(pos, top, margin, above);
          break;
        }
        // Tableau ou image plus haut qu'une page : il déborde, la suite reprend après lui.
        else { while (measure().bottom > pageEnd) pageEnd += PAGE_H; break; }
      }
      if (node.type.name === "heading") headings.push({ level: node.attrs.level, text: node.textContent, pos, page: Math.floor(measure().top / PAGE_H) + 1, number: numbers.get(pos) ?? "" });
      title = node.type.name === "heading" ? { pos, top: measure().top, margin, before: above } : null;
      seen();
    });
    view.dispatch(view.state.tr.setMeta(key, DecorationSet.create(doc, decorations)).setMeta("addToHistory", false));
    if (scroller) scroller.scrollTop = scrolled;
    onLayout({ pages: Math.max(1, Math.round((pageEnd + MARGIN.bottom) / PAGE_H)), headings });
  }

  let current: EditorView | null = null;
  let timer = 0;
  const later = (ms = 180) => { clearTimeout(timer); timer = window.setTimeout(() => { if (current && !current.composing) layout(current); }, ms); };

  const extension = Extension.create({
    name: "pagination",
    addProseMirrorPlugins: () => [new Plugin<DecorationSet>({
      key,
      state: { init: () => DecorationSet.empty, apply: (t, old) => t.getMeta(key) ?? old.map(t.mapping, t.doc) },
      props: { decorations: (state) => key.getState(state) },
      view: (view) => { current = view; later(0); return { update: (v, before) => { if (!v.state.doc.eq(before.doc)) later(); }, destroy: () => { current = null; clearTimeout(timer); } }; },
    })],
  });
  return { extension, refresh: later };
}

/** 1, 1.1, 1.2, 2… */
export function numbering(doc: PmNode): Map<number, string> {
  const count = [0, 0, 0];
  const out = new Map<number, string>();
  doc.forEach((node, pos) => {
    if (node.type.name !== "heading" || !node.textContent.trim()) return;
    const level = node.attrs.level as number;
    count[level - 1]++;
    count.fill(0, level);
    out.set(pos, count.slice(0, level).map((n) => n || 1).join("."));
  });
  return out;
}
