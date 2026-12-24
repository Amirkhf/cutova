import type { SidebarToolId } from "../shell/app-sidebar.ts";

export interface PlatformHomeOptions {
  onGoToTool: (id: SidebarToolId) => void;
  onNavigateToTools: () => void;
  onDropFile: (file: File) => void;
  onCreateClick: () => void;
}

function icon(path: string, size = 32): string {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${path}</svg>`;
}

const SEARCH_ICON = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`;

interface CategoryDef {
  label: string;
  subtitle: string;
  bg: string;
  color: string;
  iconPath: string;
}

const CATEGORIES: CategoryDef[] = [
  {
    label: "Image",
    subtitle: "Détourer, retoucher, agrandir",
    bg: "#EDE8FF",
    color: "#5B4BFF",
    iconPath: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L3 21"/>',
  },
  {
    label: "Vidéo",
    subtitle: "Monter, sous-titrer",
    bg: "#FDDEE4",
    color: "#E8445A",
    iconPath: '<rect x="2" y="4" width="20" height="16" rx="3"/><polygon points="10 9 16 12 10 15"/>',
  },
  {
    label: "Design",
    subtitle: "Posts, affiches, logos",
    bg: "#FEF0E0",
    color: "#F5A524",
    iconPath: '<path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>',
  },
  {
    label: "Documents",
    subtitle: "CV, lettres, PDF",
    bg: "#E0EFFD",
    color: "#4285F4",
    iconPath: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>',
  },
  {
    label: "Graphiques",
    subtitle: "Barres, courbes, camemberts",
    bg: "#E0F5EC",
    color: "#34A853",
    iconPath: '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/><line x1="2" y1="20" x2="22" y2="20"/>',
  },
];

interface QuickStartDef {
  label: string;
  subtitle: string;
  bg: string;
  color: string;
  iconPath: string;
  toolId: SidebarToolId | null;
}

const QUICK_START: QuickStartDef[] = [
  {
    label: "CV",
    subtitle: "A4",
    bg: "#EDE8FF",
    color: "#4285F4",
    iconPath: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>',
    toolId: null,
  },
  {
    label: "Post Instagram",
    subtitle: "1080 × 1080",
    bg: "#FEF0E0",
    color: "#F5A524",
    iconPath: '<path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>',
    toolId: null,
  },
  {
    label: "Story",
    subtitle: "1080 × 1920",
    bg: "#FEF0E0",
    color: "#F5A524",
    iconPath: '<path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>',
    toolId: null,
  },
  {
    label: "Vidéo courte",
    subtitle: "9:16",
    bg: "#FDDEE4",
    color: "#E8445A",
    iconPath: '<rect x="2" y="4" width="20" height="16" rx="3"/><polygon points="10 9 16 12 10 15"/>',
    toolId: null,
  },
  {
    label: "Miniature YouTube",
    subtitle: "1280 × 720",
    bg: "#FEF0E0",
    color: "#F5A524",
    iconPath: '<path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>',
    toolId: null,
  },
  {
    label: "Graphique",
    subtitle: "Depuis un tableau",
    bg: "#E0F5EC",
    color: "#34A853",
    iconPath: '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/><line x1="2" y1="20" x2="22" y2="20"/>',
    toolId: null,
  },
  {
    label: "Retirer un fond",
    subtitle: "Depuis une photo",
    bg: "#EDE8FF",
    color: "#5B4BFF",
    iconPath: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L3 21"/>',
    toolId: "remove-bg",
  },
];

function buildCategoryCard(cat: CategoryDef): HTMLElement {
  const card = document.createElement("div");
  card.className = "plat-category-card";
  card.style.setProperty("--cat-bg", cat.bg);
  card.style.setProperty("--cat-color", cat.color);

  const iconEl = document.createElement("span");
  iconEl.className = "plat-category-icon";
  iconEl.style.color = cat.color;
  iconEl.innerHTML = icon(cat.iconPath, 32);

  const title = document.createElement("h3");
  title.className = "plat-category-title";
  title.textContent = cat.label;

  const sub = document.createElement("p");
  sub.className = "plat-category-subtitle";
  sub.textContent = cat.subtitle;

  card.append(iconEl, title, sub);
  return card;
}

function buildQuickCard(item: QuickStartDef, onGoToTool: (id: SidebarToolId) => void): HTMLElement {
  const isActive = item.toolId !== null;
  const card = document.createElement(isActive ? "button" : "div");
  card.className = "plat-quick-card";
  if (!isActive) {
    card.setAttribute("aria-disabled", "true");
  } else {
    (card as HTMLButtonElement).type = "button";
    card.addEventListener("click", () => onGoToTool(item.toolId!));
  }

  const iconWrap = document.createElement("span");
  iconWrap.className = "plat-quick-icon";
  iconWrap.style.color = item.color;
  iconWrap.style.background = item.bg;
  iconWrap.innerHTML = icon(item.iconPath, 36);

  const name = document.createElement("span");
  name.className = "plat-quick-name";
  name.textContent = item.label;

  const sub = document.createElement("span");
  sub.className = "plat-quick-sub";
  sub.textContent = item.subtitle;

  card.append(iconWrap, name, sub);

  if (!isActive) {
    const badge = document.createElement("span");
    badge.className = "plat-quick-badge";
    badge.textContent = "Bientôt";
    badge.setAttribute("aria-hidden", "true");
    card.append(badge);
  }

  return card;
}

export function renderPlatformHome({ onGoToTool, onNavigateToTools, onDropFile }: PlatformHomeOptions): HTMLElement {
  const home = document.createElement("div");
  home.className = "plat-home";

  // ── Logo mobile (masqué sur desktop, visible ≤767px) ─────────────────────
  const mobileLogo = document.createElement("div");
  mobileLogo.className = "plat-mobile-logo";
  mobileLogo.setAttribute("aria-hidden", "true");
  mobileLogo.textContent = "cutova";
  home.append(mobileLogo);

  // ── Titre ────────────────────────────────────────────────────────────────
  const titleWrap = document.createElement("div");
  titleWrap.className = "plat-home-header";

  const h1 = document.createElement("h1");
  h1.className = "plat-home-title";
  h1.textContent = "On commence par quoi ?";
  titleWrap.append(h1);

  // ── Barre de recherche ───────────────────────────────────────────────────
  const searchWrap = document.createElement("div");
  searchWrap.className = "plat-search-wrap";

  const searchLabel = document.createElement("label");
  searchLabel.className = "sr-only";
  searchLabel.htmlFor = "plat-search";
  searchLabel.textContent = "Chercher un outil";

  const searchBar = document.createElement("div");
  searchBar.className = "plat-search-bar";
  searchBar.innerHTML = SEARCH_ICON;

  const searchInput = document.createElement("input");
  searchInput.type = "search";
  searchInput.id = "plat-search";
  searchInput.className = "plat-search-input";
  searchInput.placeholder = 'Essayez « CV », « couper une vidéo », « graphique en barres »…';
  searchInput.setAttribute("autocomplete", "off");

  // Naviguer vers l'écran Outils avec la requête pré-remplie
  searchInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && searchInput.value.trim()) onNavigateToTools();
  });

  searchBar.append(searchInput);
  searchWrap.append(searchLabel, searchBar);

  // ── Catégories ───────────────────────────────────────────────────────────
  const catsSection = document.createElement("section");
  catsSection.className = "plat-categories-section";
  catsSection.setAttribute("aria-label", "Catégories d'outils");

  const catsGrid = document.createElement("div");
  catsGrid.className = "plat-categories";

  for (const cat of CATEGORIES) {
    catsGrid.append(buildCategoryCard(cat));
  }
  catsSection.append(catsGrid);

  // ── Démarrer vite ────────────────────────────────────────────────────────
  const quickSection = document.createElement("section");
  quickSection.className = "plat-quick-section";
  quickSection.setAttribute("aria-label", "Démarrer vite");

  const quickHeader = document.createElement("div");
  quickHeader.className = "plat-section-header";

  const quickTitle = document.createElement("h2");
  quickTitle.className = "plat-section-title";
  quickTitle.textContent = "Démarrer vite";

  const seeAll = document.createElement("button");
  seeAll.type = "button";
  seeAll.className = "plat-see-all";
  seeAll.textContent = "Voir tout";
  seeAll.addEventListener("click", onNavigateToTools);

  quickHeader.append(quickTitle, seeAll);

  const quickRow = document.createElement("div");
  quickRow.className = "plat-quick-row";

  for (const item of QUICK_START) {
    quickRow.append(buildQuickCard(item, onGoToTool));
  }

  quickSection.append(quickHeader, quickRow);

  // ── Reprendre où vous en étiez ───────────────────────────────────────────
  const recentSection = document.createElement("section");
  recentSection.className = "plat-recent-section";
  recentSection.setAttribute("aria-label", "Reprendre où vous en étiez");

  const recentHeader = document.createElement("div");
  recentHeader.className = "plat-section-header";

  const recentTitle = document.createElement("h2");
  recentTitle.className = "plat-section-title";
  recentTitle.textContent = "Reprendre où vous en étiez";

  const projectsLink = document.createElement("button");
  projectsLink.type = "button";
  projectsLink.className = "plat-see-all";
  projectsLink.textContent = "Tous mes projets";

  recentHeader.append(recentTitle, projectsLink);

  // État vide — jamais de faux projets
  const emptyState = document.createElement("div");
  emptyState.className = "plat-recent-empty";
  emptyState.textContent = "Vos projets apparaîtront ici.";

  recentSection.append(recentHeader, emptyState);

  home.append(titleWrap, searchWrap, catsSection, quickSection, recentSection);

  // ── Drag & drop global ───────────────────────────────────────────────────
  home.addEventListener("dragover", (e) => {
    if (e.dataTransfer?.types.includes("Files")) {
      e.preventDefault();
      home.classList.add("plat-drag-active");
    }
  });
  home.addEventListener("dragleave", (e) => {
    if (!home.contains(e.relatedTarget as Node | null)) {
      home.classList.remove("plat-drag-active");
    }
  });
  home.addEventListener("drop", (e) => {
    e.preventDefault();
    home.classList.remove("plat-drag-active");
    const file = e.dataTransfer?.files[0];
    if (file) onDropFile(file);
  });

  return home;
}
