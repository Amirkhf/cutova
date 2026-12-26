import { getDictionary, type Locale } from "../../i18n/index.ts";
import { renderHeader } from "./header.ts";
import { renderUploadCard, type UploadCardHandle } from "./upload-card.ts";
import { renderEditor, type EditorHandle } from "../editor/editor.ts";
import { renderTools, type ToolsHandle } from "../tools/tools.ts";
import { renderSidebar, type SidebarHandle, type SidebarToolId } from "../shell/app-sidebar.ts";
import { renderPlatformLayout, type PlatformLayoutHandle, type PlatformPage } from "../shell/platform-layout.ts";
import { buildHeader, renderNewHomepage } from "./new-homepage.ts";
import { renderPlatformTools, type ToolCategory } from "./platform-tools.ts";
import { renderEditorShell, type EditorShellType } from "../editors/editor-shell.ts";
import { renderChartEditor } from "../tools/chart-editor/chart-editor.ts";
import { renderCvBuilder } from "../tools/cv-builder/cv-builder.ts";
import { renderDesignMaker } from "../tools/design-maker/design-maker.ts";
import { renderVideoTrimmer } from "../tools/video-trimmer/video-trimmer.ts";
import { renderLoginModal, type LoginModalHandle } from "../auth/login-modal.ts";
import { renderAccountPage } from "../auth/account-page.ts";
import type { User } from "../../../edge/types.ts";

type AppEditorType = EditorShellType | "design";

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
  let platformLayout: PlatformLayoutHandle | null = null;
  let isHomepage = true;
  let isAccountPage = false;
  let platformPage: PlatformPage = "home";

  let activeToolId: SidebarToolId = "remove-bg";
  let editorType: AppEditorType | null = null;
  let currentUser: User | null = null;
  let loginModal: LoginModalHandle | null = null;

  // Vérifie si Google OAuth est disponible (meta tag injecté par le serveur ou config locale)
  const googleEnabled = !!document.querySelector<HTMLMetaElement>('meta[name="google-client-id"]')?.content;

  // Si ?tool= ou ?editor= est dans l'URL, naviguer directement
  const urlParams = new URLSearchParams(window.location.search);
  const urlTool = urlParams.get("tool");
  const urlEditor = urlParams.get("editor") as AppEditorType | null;
  if (urlTool) {
    isHomepage = false;
    if (TOOLS_PANEL_IDS.has(urlTool)) activeToolId = urlTool as SidebarToolId;
  } else if (urlEditor && ["video", "cv", "chart", "design"].includes(urlEditor)) {
    editorType = urlEditor;
    isHomepage = false;
  }

  async function fetchCurrentUser(): Promise<User | null> {
    try {
      const res = await fetch("/api/auth/me");
      if (!res.ok) { currentUser = null; return null; }
      const data = (await res.json()) as User;
      currentUser = data;
      platformLayout?.setUser(data);
      return data;
    } catch {
      currentUser = null;
      return null;
    }
  }

  // Input fichier caché pour ouvrir le sélecteur de fichier natif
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

  // Charge l'utilisateur courant en arrière-plan au premier rendu
  void fetchCurrentUser();

  // Après un login via magic link / OAuth, reprend l'action en attente
  void (async () => {
    const pending = sessionStorage.getItem("pendingAction");
    if (!pending) return;
    const user = await fetchCurrentUser();
    if (user) {
      sessionStorage.removeItem("pendingAction");
      if (pending === "create") fileInput.click();
    }
  })();

  function showLoginModal(): void {
    if (loginModal) return;
    const modal = renderLoginModal({
      onClose: () => {
        loginModal?.destroy();
        loginModal = null;
      },
      returnTo: "/",
      googleEnabled,
    });
    loginModal = modal;
    document.body.append(modal.element);
  }

  function handleCreateClick(): void {
    if (!currentUser) {
      showLoginModal();
    } else {
      fileInput.click();
    }
  }

  function goToEditor(type: AppEditorType): void {
    editorType = type;
    isHomepage = false;
    isAccountPage = false;
    build();
  }

  function goToTool(id: SidebarToolId, file?: File): void {
    isHomepage = false;
    isAccountPage = false;
    activeToolId = id;
    if (file) selectedFile = file;
    build();
  }

  /** Seule la page Outils a son écran ; Modèles et Projets n'existent pas encore et mènent à l'accueil. */
  function goToPlatformPage(page: PlatformPage): void {
    isAccountPage = false;
    isHomepage = true;
    platformPage = page === "tools" ? "tools" : "home";
    build();
    window.scrollTo(0, 0);
  }

  function goToTools(category?: ToolCategory): void {
    goToPlatformPage("tools");
    if (category) root.querySelector(`[data-category="${category}"]`)?.scrollIntoView();
  }

  function goToAccount(): void {
    isAccountPage = true;
    isHomepage = false;
    build();
  }

  async function handleLogout(): Promise<void> {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    currentUser = null;
    isAccountPage = false;
    isHomepage = true;
    platformPage = "home";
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
    document.body.classList.toggle("theme-home", isHomepage || isAccountPage || !editorType);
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

    // ── Page compte ───────────────────────────────────────────────────────
    if (isAccountPage && currentUser) {
      platformLayout = null;
      document.querySelector(".plat-bottom-nav")?.remove();
      const accEl = renderAccountPage({
        user: currentUser,
        onBack: () => {
          isAccountPage = false;
          isHomepage = true;
          platformPage = "home";
          build();
        },
        onLogout: () => void handleLogout(),
      });
      root.append(accEl);
      return;
    }

    if (isHomepage && platformPage === "home") {
      platformLayout = null;
      document.querySelector(".plat-bottom-nav")?.remove();
      root.append(
        skipLink,
        renderNewHomepage({
          onGoToTool: goToTool,
          onGoToEditor: goToEditor,
          onGoToTools: goToTools,
          onFileDropped: (file) => goToTool("remove-bg", file),
          onChooseFile: () => fileInput.click(),
        }),
      );
      return;
    }

    // ── Page Outils ───────────────────────────────────────────────────────
    if (isHomepage) {
      platformLayout = renderPlatformLayout({
        activePage: platformPage,
        onNavigate: goToPlatformPage,
        onCreateClick: handleCreateClick,
        onLogoClick: () => goToPlatformPage("home"),
        user: currentUser,
        onAccountClick: goToAccount,
      });

      platformLayout.setContent(renderPlatformTools({ onGoToTool: goToTool, onGoToEditor: goToEditor }));

      // Sur mobile, le bottom-nav est positionné en fixed — on l'ajoute au body
      // pour qu'il s'affiche par-dessus la zone principale sans perturber le scroll.
      document.querySelector(".plat-bottom-nav")?.remove();
      document.body.append(platformLayout.bottomNav);

      root.append(skipLink, platformLayout.element);
      return;
    }

    // ── Éditeurs ─────────────────────────────────────────────────────────
    if (editorType) {
      platformLayout = null;
      document.querySelector(".plat-bottom-nav")?.remove();

      let noindexMeta = document.querySelector<HTMLMetaElement>('meta[name="robots"][data-editor]');
      if (!noindexMeta) {
        noindexMeta = document.createElement("meta");
        noindexMeta.name = "robots";
        noindexMeta.dataset.editor = "1";
        document.head.append(noindexMeta);
      }
      noindexMeta.content = "noindex, nofollow";

      const goBack = () => {
        document.querySelector('meta[name="robots"][data-editor]')?.remove();
        editorType = null;
        isHomepage = true;
        platformPage = "home";
        build();
      };

      let editorEl: HTMLElement;
      if (editorType === "chart") editorEl = renderChartEditor(goBack);
      else if (editorType === "cv") editorEl = renderCvBuilder(goBack);
      else if (editorType === "design") editorEl = renderDesignMaker(goBack);
      else if (editorType === "video") editorEl = renderVideoTrimmer(goBack);
      else editorEl = renderEditorShell({ type: editorType as EditorShellType, onBack: goBack });

      root.append(editorEl);
      return;
    }
    document.querySelector('meta[name="robots"][data-editor]')?.remove();

    // ── Vue outil ────────────────────────────────────────────────────────
    platformLayout = null;

    // Retirer le bottom-nav du body s'il y était
    document.querySelector(".plat-bottom-nav")?.remove();

    // Même en-tête que l'accueil, avec en plus les menus Outils (mobile) et Langue.
    const header = buildHeader({ onGoToEditor: goToEditor, onGoToTools: goToTools });
    header.classList.add("home-header");
    const menus = renderHeader({ dict, locale, onLocaleChange }).querySelector(".home-nav")!;
    menus.setAttribute("aria-label", dict.header.menuButton);
    header.querySelector(".nh-nav")!.after(menus);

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
        platformPage = "home";
        build();
      },
    });

    const main = document.createElement("main");
    main.id = "home-main";
    main.className = "home-main";
    const intro = document.createElement("div");
    intro.className = "tool-intro";
    intro.innerHTML = `<h1 class="nh-title">${dict.hero.title}</h1><p class="nh-subtitle">${dict.hero.subtitle}</p><p class="tool-intro-note">${dict.hero.reassurance}</p>`;
    main.append(intro, uploadCard.element, resultPanel.element);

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
