import type { SidebarToolId } from "../shell/app-sidebar.ts";

export type EditorRoute = "chart" | "cv" | "design" | "pdf" | "video";
export type ToolCategory = "Image" | "Documents" | "Vidéo" | "Design" | "Graphiques";

export interface PlatformToolsOptions {
  onGoToTool: (id: SidebarToolId) => void;
  onGoToEditor: (type: EditorRoute) => void;
}

function icon(path: string, size = 28): string {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${path}</svg>`;
}

interface ToolCardDef {
  toolId: SidebarToolId | null;
  editorRoute?: EditorRoute;
  label: string;
  description: string;
  iconPath: string;
  badge?: string;
}

interface CategoryDef {
  label: ToolCategory;
  bg: string;
  color: string;
  tools: ToolCardDef[];
}

const TOOL_CATEGORIES: CategoryDef[] = [
  {
    label: "Image",
    bg: "#EDE8FF",
    color: "#5B4BFF",
    tools: [
      {
        toolId: "remove-bg",
        label: "Supprimer le fond",
        description: "Retirez l'arrière-plan en 1 clic",
        iconPath: '<circle cx="6" cy="6" r="2.3"/><circle cx="6" cy="18" r="2.3"/><path d="M8 7.5 19 17"/><path d="M8 16.5 19 7"/>',
      },
      {
        toolId: "upscale",
        label: "Agrandir ×4",
        description: "Haute résolution sans perte",
        iconPath: '<path d="M14 3h7v7"/><path d="M21 3l-9 9"/><path d="M10 21H3v-7"/><path d="M3 21l9-9"/>',
        badge: "IA",
      },
      {
        toolId: "logo",
        label: "Logo transparent",
        description: "Isolez votre logo sur fond transparent",
        iconPath: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L3 21"/>',
      },
      {
        toolId: "signature",
        label: "Signature transparente",
        description: "Retirez le fond de votre signature",
        iconPath: '<path d="M19 10l-9 9H4v-6l9-9"/><path d="M14 5l5 5"/>',
      },
      {
        toolId: "compress",
        label: "Compresser",
        description: "Réduisez le poids sans perte visible",
        iconPath: '<path d="M4 14v6h6"/><path d="M4 20l7-7"/><path d="M20 10V4h-6"/><path d="M20 4l-7 7"/>',
      },
      {
        toolId: "blur",
        label: "Flouter des zones",
        description: "Flouté sélectif pour la vie privée",
        iconPath: '<circle cx="12" cy="12" r="2.5"/><circle cx="12" cy="12" r="6" stroke-dasharray="3 2"/><circle cx="12" cy="12" r="9" stroke-dasharray="2 3"/>',
      },
      {
        toolId: "text",
        label: "Texte + badge",
        description: "Ajoutez du texte sur vos images",
        iconPath: '<path d="M4 7h16"/><path d="M12 7v11"/><path d="M8 18h8"/>',
      },
      {
        toolId: "enhance",
        label: "Améliorer",
        description: "Luminosité, contraste, couleurs",
        iconPath: '<circle cx="12" cy="12" r="3.5"/><path d="M12 2.5V5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/>',
      },
    ],
  },
  {
    label: "Documents",
    bg: "#E0EFFD",
    color: "#4285F4",
    tools: [
      {
        toolId: "id",
        label: "Photo CV / LinkedIn",
        description: "Photo professionnelle recadrée",
        iconPath: '<rect x="2" y="6" width="20" height="13" rx="2"/><circle cx="8" cy="13" r="2.5"/><path d="M14 11h6"/><path d="M14 15h4"/>',
      },
      {
        toolId: null,
        editorRoute: "cv",
        label: "CV",
        description: "Créez un CV moderne",
        iconPath: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>',
      },
      {
        toolId: null,
        editorRoute: "pdf",
        label: "PDF",
        description: "Réunir, trier, annoter, signer",
        iconPath: '<path d="M6 3h8l5 5v13H6zM14 3v5h5M9 13h7M9 17h5"/>',
      },
      {
        toolId: null,
        label: "Lettre de motivation",
        description: "Rédigez une lettre percutante",
        iconPath: '<path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/>',
        badge: "Bientôt",
      },
    ],
  },
  {
    label: "Vidéo",
    bg: "#FDDEE4",
    color: "#E8445A",
    tools: [
      {
        toolId: null,
        editorRoute: "video",
        label: "Couper une vidéo",
        description: "Rogner et assembler des clips",
        iconPath: '<line x1="6" y1="3" x2="6" y2="15"/><circle cx="3" cy="15" r="3"/><circle cx="3" cy="3" r="3"/><line x1="18" y1="9" x2="18" y2="21"/><circle cx="21" cy="21" r="3"/><circle cx="21" cy="9" r="3"/><line x1="6" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="18" y2="18"/>',
      },
      {
        toolId: null,
        label: "Sous-titrer une vidéo",
        description: "Texte incrusté dans l'image",
        iconPath: '<rect x="2" y="4" width="20" height="16" rx="3"/><polygon points="10 9 16 12 10 15"/>',
        editorRoute: "video",
      },
      {
        toolId: null,
        label: "Supprimer le fond vidéo",
        description: "Chroma key automatique par IA",
        iconPath: '<path d="M22.54 6.42a2.78 2.78 0 0 0-1.95-1.96C18.88 4 12 4 12 4s-6.88 0-8.59.46a2.78 2.78 0 0 0-1.95 1.96A29 29 0 0 0 1 12a29 29 0 0 0 .46 5.58A2.78 2.78 0 0 0 3.41 19.6C5.12 20 12 20 12 20s6.88 0 8.59-.46a2.78 2.78 0 0 0 1.95-1.95A29 29 0 0 0 23 12a29 29 0 0 0-.46-5.58z"/><polygon points="9.75 15.02 15.5 12 9.75 8.98 9.75 15.02"/>',
        badge: "Bientôt",
      },
    ],
  },
  {
    label: "Design",
    bg: "#FEF0E0",
    color: "#F5A524",
    tools: [
      {
        toolId: null,
        editorRoute: "design",
        label: "Post Instagram",
        description: "1080 × 1080 — carré parfait",
        iconPath: '<path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>',
      },
      {
        toolId: null,
        editorRoute: "design",
        label: "Story / Réels",
        description: "1080 × 1920 — format vertical",
        iconPath: '<rect x="5" y="2" width="14" height="20" rx="2"/><line x1="12" y1="18" x2="12" y2="18"/>',
      },
      {
        toolId: null,
        editorRoute: "design",
        label: "Miniature YouTube",
        description: "1280 × 720 — clics assurés",
        iconPath: '<path d="M22.54 6.42a2.78 2.78 0 0 0-1.95-1.96C18.88 4 12 4 12 4s-6.88 0-8.59.46a2.78 2.78 0 0 0-1.95 1.96A29 29 0 0 0 1 12a29 29 0 0 0 .46 5.58A2.78 2.78 0 0 0 3.41 19.6C5.12 20 12 20 12 20s6.88 0 8.59-.46a2.78 2.78 0 0 0 1.95-1.95A29 29 0 0 0 23 12a29 29 0 0 0-.46-5.58z"/>',
      },
      {
        toolId: null,
        editorRoute: "design",
        label: "Affiche / Flyer",
        description: "Format A4 imprimable",
        iconPath: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>',
      },
    ],
  },
  {
    label: "Graphiques",
    bg: "#E0F5EC",
    color: "#34A853",
    tools: [
      {
        toolId: null,
        editorRoute: "chart",
        label: "Graphique en barres",
        description: "Visualisez vos données simplement",
        iconPath: '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/><line x1="2" y1="20" x2="22" y2="20"/>',
      },
      {
        toolId: null,
        editorRoute: "chart",
        label: "Graphique circulaire",
        description: "Camembert et anneau",
        iconPath: '<path d="M21.21 15.89A10 10 0 1 1 8 2.83"/><path d="M22 12A10 10 0 0 0 12 2v10z"/>',
      },
      {
        toolId: null,
        editorRoute: "chart",
        label: "Courbe",
        description: "Évolution et tendances",
        iconPath: '<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>',
      },
    ],
  },
];

function buildToolCard(tool: ToolCardDef, categoryColor: string, categoryBg: string, onGoToTool: (id: SidebarToolId) => void, onGoToEditor: (type: EditorRoute) => void): HTMLElement {
  const isActive = (tool.toolId !== null || tool.editorRoute !== undefined) && tool.badge !== "Bientôt";
  const card = document.createElement(isActive ? "button" : "div");
  card.className = "ptools-card";
  if (!isActive) card.setAttribute("aria-disabled", "true");
  else {
    (card as HTMLButtonElement).type = "button";
    if (tool.editorRoute) card.addEventListener("click", () => onGoToEditor(tool.editorRoute!));
    else card.addEventListener("click", () => onGoToTool(tool.toolId!));
  }

  const iconWrap = document.createElement("span");
  iconWrap.className = "ptools-card-icon";
  iconWrap.style.background = categoryBg;
  iconWrap.style.color = categoryColor;
  iconWrap.innerHTML = icon(tool.iconPath, 26);

  const info = document.createElement("span");
  info.className = "ptools-card-info";

  const name = document.createElement("span");
  name.className = "ptools-card-name";
  name.textContent = tool.label;

  const desc = document.createElement("span");
  desc.className = "ptools-card-desc";
  desc.textContent = tool.description;

  info.append(name, desc);
  card.append(iconWrap, info);

  if (tool.badge) {
    const badge = document.createElement("span");
    badge.className = `ptools-card-badge${tool.badge === "IA" ? " ptools-card-badge--ia" : ""}`;
    badge.textContent = tool.badge;
    badge.setAttribute("aria-hidden", "true");
    card.append(badge);
  }

  return card;
}

export function renderPlatformTools({ onGoToTool, onGoToEditor }: PlatformToolsOptions): HTMLElement {
  const page = document.createElement("div");
  page.className = "ptools-page";

  const header = document.createElement("div");
  header.className = "ptools-header";

  const title = document.createElement("h1");
  title.className = "ptools-title";
  title.textContent = "Tous les outils";
  header.append(title);

  page.append(header);

  for (const cat of TOOL_CATEGORIES) {
    const section = document.createElement("section");
    section.className = "ptools-section";
    section.setAttribute("aria-label", cat.label);
    section.dataset.category = cat.label;

    const catHeader = document.createElement("div");
    catHeader.className = "ptools-cat-header";

    const dot = document.createElement("span");
    dot.className = "ptools-cat-dot";
    dot.style.background = cat.color;
    dot.setAttribute("aria-hidden", "true");

    const catTitle = document.createElement("h2");
    catTitle.className = "ptools-cat-title";
    catTitle.textContent = cat.label;

    catHeader.append(dot, catTitle);

    const grid = document.createElement("div");
    grid.className = "ptools-grid";

    for (const tool of cat.tools) {
      grid.append(buildToolCard(tool, cat.color, cat.bg, onGoToTool, onGoToEditor));
    }

    section.append(catHeader, grid);
    page.append(section);
  }

  return page;
}
