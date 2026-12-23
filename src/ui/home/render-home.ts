import { getDictionary, type Locale } from "../../i18n/index.ts";
import { renderHeader } from "./header.ts";
import { renderUploadCard, type UploadCardHandle } from "./upload-card.ts";
import { renderEditor, type EditorHandle } from "../editor/editor.ts";
import { renderTools, type ToolsHandle } from "../tools/tools.ts";
import { renderSidebar, type SidebarHandle, type SidebarToolId } from "../shell/app-sidebar.ts";
import { renderNewHomepage } from "./new-homepage.ts";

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
  let isHomepage = true;

  let activeToolId: SidebarToolId = "remove-bg";

  // Si ?tool= est dans l'URL, aller directement à la vue outil
  const urlTool = new URLSearchParams(window.location.search).get("tool");
  if (urlTool) {
    isHomepage = false;
    if (TOOLS_PANEL_IDS.has(urlTool)) activeToolId = urlTool as SidebarToolId;
  }

  // Input fichier caché pour le bouton "Choisir un fichier" de la page d'accueil
  const fileInput = document.createElement("input");
  fileInput.type = "file";
  fileInput.accept = "image/*";
  fileInput.style.display = "none";
  fileInput.setAttribute("aria-hidden", "true");
  document.body.appendChild(fileInput);

  fileInput.addEventListener("change", () => {
    const file = fileInput.files?.[0];
    if (file) goToTool("remove-bg", file);
    fileInput.value = "";
  });

  function goToTool(id: SidebarToolId, file?: File): void {
    isHomepage = false;
    activeToolId = id;
    if (file) selectedFile = file;
    build();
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
    document.body.classList.toggle("theme-home", isHomepage);
    const dict = getDictionary(locale);

    const skipLink = document.createElement("a");
    skipLink.className = "skip-link";
    skipLink.href = "#home-main";
    skipLink.textContent = dict.common.skipToContent;

    const onLocaleChange = (next: Locale) => {
      const path = LOCALE_HOME_PATHS[next];
      if (document.documentElement.dataset.locale && path && path !== window.location.pathname) {
        window.location.assign(path);
        return;
      }
      locale = next;
      build();
    };

    const header = renderHeader({ dict, locale, onLocaleChange });

    if (isHomepage) {
      const homepage = renderNewHomepage({
        onGoToTool: goToTool,
        onFileDropped: (file) => goToTool("remove-bg", file),
        onChooseFile: () => fileInput.click(),
      });
      root.append(skipLink, header, homepage);

      requestAnimationFrame(() => {
        const h = header.getBoundingClientRect().height;
        if (h > 0) document.documentElement.style.setProperty("--header-h", `${h}px`);
      });
      return;
    }

    // ── Vue outil ────────────────────────────────────────────────────────

    uploadCard = renderUploadCard({
      dict,
      initialFile: selectedFile,
      onFileAccepted: (file) => {
        selectedFile = file;
      },
    });

    resultPanel = renderEditor({
      dict,
      onNewImage: () => {
        selectedFile = null;
        isHomepage = true;
        build();
        root.querySelector<HTMLElement>(".nh-btn-primary")?.focus();
      },
    });

    const main = document.createElement("main");
    main.id = "home-main";
    main.className = "home-main";
    main.append(uploadCard.element, resultPanel.element);

    const detourageSection = document.createElement("div");
    detourageSection.className = "app-detourage";
    detourageSection.append(main);

    const toolsInitial = activeToolId !== "remove-bg" ? activeToolId : undefined;
    toolsHandle = renderTools(locale, { sidebarMode: true, initialTool: toolsInitial });

    const toolsSection = document.createElement("div");
    toolsSection.className = "app-tools";
    toolsSection.append(toolsHandle.element);

    detourageSection.hidden = activeToolId !== "remove-bg";
    toolsSection.hidden = activeToolId === "remove-bg";

    sidebarHandle = renderSidebar({
      locale,
      activeToolId,
      onSelect: (id) => switchTool(id, detourageSection, toolsSection),
    });

    const appContent = document.createElement("div");
    appContent.className = "app-content";
    appContent.append(detourageSection, toolsSection);

    const appLayout = document.createElement("div");
    appLayout.className = "app-layout";
    appLayout.append(sidebarHandle.element, appContent);

    root.append(skipLink, header, appLayout);

    requestAnimationFrame(() => {
      const h = header.getBoundingClientRect().height;
      if (h > 0) document.documentElement.style.setProperty("--header-h", `${h}px`);
    });
  }

  build();
}
