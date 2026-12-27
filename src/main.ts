import "./styles/base.css";
import "./styles/site.css";
import "./seo/seo.css";
import "./ui/editors/editors.css";
import { ACCOUNT, HOME, INDEX, resolveRoute, toolById, toolPath, type Lang, type Tool } from "./catalog.ts";
import { initGallery } from "./ui/home/gallery.ts";
import { initDropdowns } from "./ui/menu/dropdown.ts";
import { initHome, initIndex } from "./ui/site/site.ts";
import { accountHtml, headerHtml, homeHtml, indexHtml, toolPageHtml } from "./ui/site/views.ts";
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
  /** Langue complète de la page (pt-br, es et id pour le détourage). */
  locale: string;
  mode: string;
  /** Fichier déjà choisi sur l'accueil. */
  file?: File;
}
export type Mount = (options: MountOptions) => HTMLElement;

const route = resolveRoute(location.pathname);
const { lang } = route;
const languages = (["fr", "en"] as const).map((l) => ({ href: route.tool ? toolPath(route.tool, l) : route.index ? INDEX[l] : route.account ? ACCOUNT[l] : HOME[l], label: l === "fr" ? "Français" : "English", lang: l, hreflang: l, current: l === lang }));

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

// Anciennes adresses : /?tool=… et /?editor=…
const params = new URLSearchParams(location.search);
const legacy: Record<string, string> = { upscale: "upscale", compress: "compress-image", blur: "blur", text: "photo-text", enhance: "enhance", logo: "logo", signature: "signature", id: "profile-photo", cv: "cv", pdf: "pdf-merge", video: "video-trim", chart: "chart", design: "poster" };
const old = legacy[params.get("tool") ?? params.get("editor") ?? ""] ?? (params.has("bg") ? "remove-bg" : undefined);

if (!route.tool && old) {
  location.replace(`${toolPath(toolById(old), lang)}${params.has("bg") ? `?bg=${encodeURIComponent(params.get("bg")!)}` : ""}`);
} else if (route.tool) {
  ensureShell(toolPageHtml(route.tool, lang));
  void openTool(route.tool);
} else if (route.account) {
  ensureShell(accountHtml(lang));
  void import("./ui/cloud/account-page.ts").then(({ mountAccount }) => mountAccount(document.querySelector<HTMLElement>("#account")!));
} else if (route.index) {
  ensureShell(indexHtml(lang));
  initIndex(lang);
} else {
  ensureShell(homeHtml(lang));
  initHome(lang, (tool, file) => {
    // Le fichier ne survit pas à un changement de page : l'outil s'ouvre ici, à sa vraie adresse.
    history.pushState({}, "", toolPath(tool, lang));
    document.title = `${tool[lang].title} | Cutova`;
    document.querySelector("main")!.outerHTML = toolPageHtml(tool, lang);
    window.scrollTo(0, 0);
    void openTool(tool, file);
  });
  window.addEventListener("popstate", () => location.reload());
}
initDropdowns();
initGallery();
// Mesure anonyme (aucune donnée personnelle ; rien si Do Not Track / Global Privacy Control).
track({ type: "page_view" });
