/** Anciens éditeurs : la page espagnole du détourage et les archives /classic/, qui ouvrent les projets et les liens de partage déjà créés. */
import "./styles/base.css";
import "./styles/site.css";
import "./seo/seo.css";
import "./ui/editors/editors.css";
import { classicPath, HOME, resolveRoute, type Lang, type Tool } from "./catalog.ts";
import { initGallery } from "./ui/home/gallery.ts";
import { initDropdowns } from "./ui/menu/dropdown.ts";
import { headerHtml, toolPageHtml } from "./ui/site/views.ts";
import { track } from "./core/analytics/analytics.ts";

/** Chaque outil est chargé seulement quand on l'ouvre : l'accueil reste léger. */
const LOADERS: Record<Tool["app"], () => Promise<{ mount: Mount }>> = {
  "remove-bg": () => import("./ui/home/remove-bg.ts"),
  image: () => import("./ui/tools/tools.ts"),
  convert: () => import("./ui/tools/convert/convert.ts"),
  pdf: () => import("./ui/tools/pdf-editor/pdf-editor.ts"),
  "pdf-lock": () => import("./ui/tools/pdf-lock/pdf-lock.ts"),
  cv: () => import("./ui/tools/cv-builder/cv-builder.ts"),
  document: () => import("./ui/tools/document/document.ts"),
  letter: () => import("./ui/tools/letter/letter.ts"),
  invoice: () => import("./ui/tools/invoice/invoice.ts"),
  design: () => import("./ui/tools/design-maker/design-maker.ts"),
  qr: () => import("./ui/tools/qr/qr.ts"),
  chart: () => import("./ui/tools/chart-editor/chart-editor.ts"),
  montage: () => import("./ui/tools/montage/montage.ts"),
  video: () => import("./ui/tools/video-trimmer/video-trimmer.ts"),
};

export interface MountOptions {
  lang: Lang;
  /** Langue complète de la page (es pour le détourage). */
  locale: string;
  mode: string;
  /** Fichier déjà choisi sur l'accueil. */
  file?: File;
}
export type Mount = (options: MountOptions) => HTMLElement;

const route = resolveRoute(location.pathname);
const { lang } = route;
const languages = (["fr", "en"] as const).map((l) => ({ href: route.tool ? classicPath(route.tool, l) : HOME[l], label: l === "fr" ? "Français" : "English", lang: l, hreflang: l, current: l === lang }));

/** Les pages publiées contiennent déjà leur HTML (seo/build.mjs) ; en dev, on le crée ici. */
function ensureShell(html: string): void {
  const slot = document.querySelector("#site");
  if (slot) slot.outerHTML = `${headerHtml(lang, languages, route.tool?.group)}${html}`;
  document.documentElement.lang = route.locale ?? lang;
}

async function openTool(tool: Tool, file?: File): Promise<void> {
  const app = document.querySelector<HTMLElement>("#app")!;
  // Un fichier déposé pendant le chargement attend l'outil, au lieu de s'ouvrir à la place de la page.
  const hold = (e: DragEvent) => { e.preventDefault(); if (e.type === "drop") file ??= e.dataTransfer?.files[0]; };
  addEventListener("dragover", hold);
  addEventListener("drop", hold);
  try {
    const { mount } = await LOADERS[tool.app]();
    removeEventListener("dragover", hold);
    removeEventListener("drop", hold);
    app.replaceChildren(mount({ lang, locale: route.locale ?? lang, mode: tool.mode ?? "", file }));
    app.dataset.ready = tool.id;
  } catch (error) {
    console.error(error);
    app.textContent = lang === "fr" ? "Cet outil n'a pas pu se charger. Vérifiez votre connexion, puis rechargez la page." : "This tool could not load. Check your connection, then reload the page.";
  }
}

if (route.tool) {
  ensureShell(toolPageHtml(route.tool, lang));
  void openTool(route.tool);
}
initDropdowns();
initGallery();
// Mesure anonyme (aucune donnée personnelle ; rien si Do Not Track / Global Privacy Control).
track({ type: "page_view" });
