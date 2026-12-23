import { getDictionary, type Locale } from "../../i18n/index.ts";
import { renderHeader } from "./header.ts";
import { renderHero } from "./hero.ts";
import { renderBeforeAfterDemo } from "./before-after-demo.ts";
import { renderUploadCard, type UploadCardHandle } from "./upload-card.ts";
import { renderEditor, type EditorHandle } from "../editor/editor.ts";
import { renderTools, type ToolsHandle } from "../tools/tools.ts";
import { renderSidebar, type SidebarHandle, type SidebarToolId } from "../shell/app-sidebar.ts";

/** Pages d'accueil publiées par langue (seo/build.mjs, content/site.json). */
const LOCALE_HOME_PATHS: Record<Locale, string> = { en: "/", fr: "/fr/", "pt-br": "/pt-br/", es: "/es/", id: "/id/" };

/** Outils gérés par le panneau tools.ts (tous sauf détourage qui a sa propre logique). */
const TOOLS_PANEL_IDS = new Set(["upscale", "logo", "signature", "id", "compress", "blur", "text", "enhance"]);

export function renderHome(root: HTMLElement, initialLocale: Locale): void {
  let locale = initialLocale;
  let selectedFile: File | null = null;
  let uploadCard: UploadCardHandle | null = null;
  let resultPanel: EditorHandle | null = null;
  let toolsHandle: ToolsHandle | null = null;
  let sidebarHandle: SidebarHandle | null = null;

  // Outil actif à conserver lors d'un re-rendu (changement de locale).
  let activeToolId: SidebarToolId = "remove-bg";

  // Lire ?tool= depuis l'URL pour l'outil initial.
  const urlTool = new URLSearchParams(window.location.search).get("tool");
  if (urlTool && TOOLS_PANEL_IDS.has(urlTool)) {
    activeToolId = urlTool as SidebarToolId;
  }

  function switchTool(id: SidebarToolId, detourageSection: HTMLElement, toolsSection: HTMLElement): void {
    activeToolId = id;
    sidebarHandle?.setActive(id);
    if (id === "remove-bg") {
      detourageSection.hidden = false;
      toolsSection.hidden = true;
    } else {
      detourageSection.hidden = true;
      toolsSection.hidden = false;
      toolsHandle?.selectTool(id);
    }
  }

  function build(): void {
    uploadCard?.destroy();
    resultPanel?.destroy();
    root.innerHTML = "";
    document.documentElement.lang = locale;
    const dict = getDictionary(locale);

    const skipLink = document.createElement("a");
    skipLink.className = "skip-link";
    skipLink.href = "#home-main";
    skipLink.textContent = dict.common.skipToContent;

    // Header (devient sticky via app-sidebar.css)
    const header = renderHeader({
      dict,
      locale,
      onLocaleChange: (next) => {
        const path = LOCALE_HOME_PATHS[next];
        if (document.documentElement.dataset.locale && path && path !== window.location.pathname) {
          window.location.assign(path);
          return;
        }
        locale = next;
        build();
      },
    });

    // ── Section détourage (outil principal) ───────────────────────────────
    uploadCard = renderUploadCard({
      dict,
      initialFile: selectedFile,
      onFileAccepted: (file) => {
        selectedFile = file;
      },
    });

    const copy = document.createElement("div");
    copy.className = "home-copy";
    copy.append(renderHero(dict), renderBeforeAfterDemo(dict));

    resultPanel = renderEditor({
      dict,
      onNewImage: () => {
        selectedFile = null;
        build();
        root.querySelector<HTMLElement>(".upload-card button")?.focus();
        root.querySelector(".upload-card")?.scrollIntoView({ block: "center" });
      },
    });

    const main = document.createElement("main");
    main.id = "home-main";
    main.className = "home-main";
    main.append(uploadCard.element, resultPanel.element, copy);

    const detourageSection = document.createElement("div");
    detourageSection.className = "app-detourage";
    detourageSection.append(main);

    // ── Section outils (tools.ts en mode sidebar) ─────────────────────────
    const toolsInitial = activeToolId !== "remove-bg" ? activeToolId : undefined;
    toolsHandle = renderTools(locale, { sidebarMode: true, initialTool: toolsInitial });

    const toolsSection = document.createElement("div");
    toolsSection.className = "app-tools";
    toolsSection.append(toolsHandle.element);

    // Visibilité initiale selon l'outil actif
    detourageSection.hidden = activeToolId !== "remove-bg";
    toolsSection.hidden = activeToolId === "remove-bg";

    // ── Sidebar ───────────────────────────────────────────────────────────
    sidebarHandle = renderSidebar({
      locale,
      activeToolId,
      onSelect: (id) => switchTool(id, detourageSection, toolsSection),
    });

    // ── App shell ─────────────────────────────────────────────────────────
    const appContent = document.createElement("div");
    appContent.className = "app-content";
    appContent.append(detourageSection, toolsSection);

    const appLayout = document.createElement("div");
    appLayout.className = "app-layout";
    appLayout.append(sidebarHandle.element, appContent);

    root.append(skipLink, header, appLayout);

    // Mesure la hauteur du header pour ancrer la sidebar exactement dessous.
    requestAnimationFrame(() => {
      const h = header.getBoundingClientRect().height;
      if (h > 0) document.documentElement.style.setProperty("--header-h", `${h}px`);
    });
  }

  build();
}
