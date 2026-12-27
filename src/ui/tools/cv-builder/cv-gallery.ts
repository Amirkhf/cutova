import { tr } from "../../../i18n/tr.ts";
import { h } from "../../dom.ts";
import { button } from "../../editors/studio.ts";
import { PAGE_H, PAGE_W } from "../../../core/export/dom-to-pdf.ts";
import { cleanCv, EMPTY_CV, hasContent, SAMPLES, type Cv } from "./cv-model.ts";
import { FACE_VIEW, shapePhoto } from "./cv-photo.ts";
import { sheet } from "./cv-sheet.ts";
import { designOf, KINDS, TEMPLATES, type CvTemplate, type Kind } from "./cv-templates.ts";

const faces = new Map<string, Promise<string>>();
const face = (t: CvTemplate, source: string, view = FACE_VIEW): Promise<string> => {
  const key = `${source.length}${source.slice(-40)}|${t.shape}`;
  if (!faces.has(key)) faces.set(key, shapePhoto(source, t.shape, view));
  return faces.get(key)!;
};

/** Vignette : une vraie feuille réduite, avec le contenu de la personne dès qu'il y en a. */
export async function preview(t: CvTemplate, cv: Cv): Promise<HTMLElement> {
  const own = hasContent(cv);
  const source = own ? cv.photoSource : t.face && `/photos/portrait-${t.face}.webp`;
  const photo = source ? await face(t, source, own ? cv.photoView : FACE_VIEW) : "";
  return sheet({ ...(own ? cv : { ...EMPTY_CV, ...SAMPLES[t.sample] }), template: t.id, color: t.color, photo, font: undefined, scale: own ? 1 : 1.14 });
}

/** Pose une feuille réduite dans une vignette déjà affichée. */
function shrink(node: HTMLElement, box: HTMLElement): void {
  node.style.minHeight = `${PAGE_H}px`;
  node.style.transform = `scale(${box.clientWidth / PAGE_W})`;
  // Décor : les liens de la vignette ne doivent pas prendre le focus.
  node.inert = true;
  box.replaceChildren(node);
}
/** Vignette d'un CV enregistré, dessinée quand elle a sa place à l'écran. */
export function cvThumb(cv: Cv): HTMLElement {
  const box = h("span.cv-thumb", { aria: { hidden: "true" } });
  const watch = new ResizeObserver(() => { if (box.clientWidth) { watch.disconnect(); shrink(sheet(cleanCv(cv)), box); } });
  watch.observe(box);
  return box;
}

export function gallery(cv: Cv, choose: (t: CvTemplate) => void): HTMLElement {
  const grid = h("div.cv-gallery");
  const filters = h("div.st-chips");
  let kind: Kind | null = null;
  const current = designOf(cv).id;
  // Le style de l'ancien CV reste le premier choix : on peut y revenir après avoir essayé un modèle.
  const all = cv.look ? [designOf({ template: "import", look: cv.look }), ...TEMPLATES] : TEMPLATES;

  const seen = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      seen.unobserve(e.target);
      const box = e.target as HTMLElement;
      const t = all.find((x) => x.id === box.dataset.t)!;
      void preview(t, cv).then((node) => {
        shrink(node, box);
        if (node.offsetHeight > PAGE_H && t.layout !== "import") node.style.fontSize = "14px";
      });
    }
  }, { rootMargin: "300px" });

  function draw(): void {
    filters.replaceChildren(button(tr("Tous", "All"), null, { pressed: !kind, onclick: () => { kind = null; draw(); } }), ...(Object.entries(KINDS) as [Kind, string][]).map(([k, label]) => button(label, null, { pressed: kind === k, onclick: () => { kind = k; draw(); } })));
    grid.replaceChildren(...all.filter((t) => !kind || t.kinds.includes(kind)).map((t) => {
      const box = h("span.cv-thumb", { aria: { hidden: "true" } });
      box.dataset.t = t.id;
      seen.observe(box);
      const b = h("button.cv-model", { type: "button", onclick: () => choose(t), aria: { pressed: String(t.id === current && hasContent(cv)) } }, box, h("span.sr-only", {}, `${tr("Modèle", "Template")} `), h("span.cv-model-name", {}, t.name));
      b.dataset.k = `t-${t.id}`;
      return b;
    }));
  }
  draw();
  return h("div.cv-models", {}, filters, grid);
}
