import { projectTarget } from "../../core/prefs.ts";
import { classicPath, toolById, TOOLS, type Lang } from "../../catalog.ts";
import { h } from "../dom.ts";

/** Projet gardé sur cet appareil : un CV ou un design. */
export interface LocalProject { name: string; tool: string; href: string; updated: number; picture: () => HTMLElement | Promise<HTMLElement>; erase: () => Promise<unknown> }

/** Du plus récent au plus ancien. */
export async function localProjects(lang: Lang): Promise<LocalProject[]> {
  const [designs, cvs] = await Promise.all([import("../tools/design-maker/store.ts"), import("../tools/cv-builder/cv-store.ts")]);
  const cvTool = toolById("cv");
  const none = () => [];
  const [docs, resumes] = await Promise.all([designs.allDocs().catch(none), cvs.allCvs().catch(none)]);
  return [
    ...docs.map((d): LocalProject => {
      const tool = TOOLS.find((x) => x.app === "design" && x.mode === d.pages[0]?.format) ?? TOOLS.find((x) => x.app === "design")!;
      return { name: d.name, tool: tool[lang].name, href: `${classicPath(tool, lang)}?doc=${encodeURIComponent(d.id)}`, updated: d.updated, picture: () => h("img", { src: d.thumb ? URL.createObjectURL(d.thumb) : "", alt: "" }), erase: () => designs.erase(`doc:${d.id}`) };
    }),
    ...resumes.map((c): LocalProject => ({ name: c.name, tool: lang === "fr" ? "CV" : "Resume", href: `${classicPath(cvTool, lang)}?cv=${encodeURIComponent(c.id)}`, updated: c.updated, picture: async () => { const box = (await import("../tools/cv-builder/cv-gallery.ts")).cvThumb(c.cv); return h("span.lp-page", {}, box); }, erase: () => cvs.eraseCv(c.id) })),
  ].sort((a, b) => b.updated - a.updated);
}

/** Carte d'un projet ; l'image se dessine après, pour ne pas retarder la page. */
export function localCard(p: LocalProject, lang: Lang, ...more: Node[]): HTMLElement {
  const picture = h("span.lp-shot", { aria: { hidden: "true" } });
  void Promise.resolve(p.picture()).then((node) => picture.replaceChildren(node));
  return h("li", {}, h("a", { href: p.href, target: projectTarget() }, picture, h("strong", {}, p.name || (lang === "fr" ? "Sans titre" : "Untitled")), h("span", {}, p.tool)), ...more);
}
