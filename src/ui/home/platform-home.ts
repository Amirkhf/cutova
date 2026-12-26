import type { SidebarToolId } from "../shell/app-sidebar.ts";

type EditorId = "cv" | "design" | "video" | "chart";
type TemplateFilter = "all" | "cv" | "other";

export interface PlatformHomeOptions {
  onGoToTool: (id: SidebarToolId) => void;
  onGoToEditor: (type: EditorId) => void;
  onNavigateToTools: () => void;
  onDropFile: (file: File) => void;
  onCreateClick: () => void;
}

function icon(path: string, size = 32): string {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${path}</svg>`;
}

const SEARCH_ICON = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`;

/* ── Action chips ─────────────────────────────────────────────────────────── */

interface ActionChipDef {
  label: string;
  iconPath: string;
  action: "image" | EditorId;
}

const ACTION_CHIPS: ActionChipDef[] = [
  {
    label: "Détourer une image",
    iconPath: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L3 21"/>',
    action: "image",
  },
  {
    label: "Créer un CV",
    iconPath: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>',
    action: "cv",
  },
  {
    label: "Sous-titrer une vidéo",
    iconPath: '<rect x="2" y="4" width="20" height="16" rx="3"/><line x1="2" y1="17" x2="22" y2="17"/><path d="M6 21h4M14 21h4"/>',
    action: "video",
  },
  {
    label: "Créer un design",
    iconPath: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.22 4.22l2.12 2.12M17.66 17.66l2.12 2.12M2 12h3M19 12h3M4.22 19.78l2.12-2.12M17.66 6.34l2.12-2.12"/>',
    action: "design",
  },
];

/* ── Catégories ───────────────────────────────────────────────────────────── */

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

/* ── Projets récents (mock) ───────────────────────────────────────────────── */

interface ProjectDef {
  name: string;
  meta: string;
  date: string;
  style: "portrait" | "cv" | "product" | "nuit-jazz";
}

const RECENT_PROJECTS: ProjectDef[] = [
  { name: "Portrait détouré", meta: "1 · 3 outils", date: "Il y a 2 heures", style: "portrait" },
  { name: "CV Camille Martin", meta: "CV", date: "Hier", style: "cv" },
  { name: "Photo produit", meta: "Image", date: "15 décembre", style: "product" },
  { name: "Affiche Nuit Jazz", meta: "Affiche", date: "15 décembre", style: "nuit-jazz" },
];

function buildProjectThumb(style: ProjectDef["style"]): HTMLElement {
  const thumb = document.createElement("div");
  thumb.className = `plat-project-thumb plat-project-thumb--${style}`;

  if (style === "portrait") {
    thumb.innerHTML = `
      <svg class="plat-project-silhouette" viewBox="0 0 80 100" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <ellipse cx="40" cy="30" rx="18" ry="20" fill="rgba(91,75,255,0.7)"/>
        <path d="M10 95 Q10 60 40 60 Q70 60 70 95" fill="rgba(91,75,255,0.5)"/>
      </svg>`;
  } else if (style === "cv") {
    thumb.innerHTML = `
      <div class="plat-project-cv-mini">
        <div class="plat-project-cv-header"></div>
        <div class="plat-project-cv-body">
          <div class="plat-project-cv-name"></div>
          <div class="plat-project-cv-line" style="width:70%"></div>
          <div class="plat-project-cv-line" style="width:55%"></div>
          <div class="plat-project-cv-sep"></div>
          <div class="plat-project-cv-line" style="width:80%"></div>
          <div class="plat-project-cv-line" style="width:60%"></div>
        </div>
      </div>`;
  } else if (style === "product") {
    thumb.innerHTML = `
      <svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style="width:60%;height:60%;margin:auto;display:block">
        <rect x="10" y="20" width="60" height="45" rx="4" fill="#D1D5DB"/>
        <rect x="20" y="10" width="40" height="20" rx="3" fill="#E5E7EB"/>
        <circle cx="40" cy="42" r="10" fill="#9CA3AF"/>
      </svg>`;
  } else {
    thumb.innerHTML = `
      <div class="plat-project-nuit-jazz">
        <span class="plat-project-nj-text">NUIT<br>JAZZ</span>
      </div>`;
  }

  return thumb;
}

/* ── Démarrer vite ────────────────────────────────────────────────────────── */

interface QuickStartDef {
  label: string;
  subtitle: string;
  bg: string;
  color: string;
  iconPath: string;
  action: { type: "tool"; id: SidebarToolId } | { type: "editor"; id: EditorId } | null;
}

const QUICK_START: QuickStartDef[] = [
  {
    label: "CV",
    subtitle: "A4",
    bg: "#EDE8FF",
    color: "#4285F4",
    iconPath: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>',
    action: { type: "editor", id: "cv" },
  },
  {
    label: "Post",
    subtitle: "1080 × 1080",
    bg: "#FEF0E0",
    color: "#F5A524",
    iconPath: '<rect x="2" y="2" width="20" height="20" rx="5"/><circle cx="12" cy="12" r="5"/><circle cx="17.5" cy="6.5" r="1.5"/>',
    action: { type: "editor", id: "design" },
  },
  {
    label: "Story",
    subtitle: "1080 × 1920",
    bg: "#FEF0E0",
    color: "#F5A524",
    iconPath: '<rect x="5" y="2" width="14" height="20" rx="2"/><line x1="12" y1="18" x2="12" y2="18.01"/>',
    action: { type: "editor", id: "design" },
  },
  {
    label: "Vidéo courte",
    subtitle: "9:16",
    bg: "#FDDEE4",
    color: "#E8445A",
    iconPath: '<rect x="2" y="4" width="20" height="16" rx="3"/><polygon points="10 9 16 12 10 15"/>',
    action: { type: "editor", id: "video" },
  },
  {
    label: "Miniature",
    subtitle: "1280 × 720",
    bg: "#FEF0E0",
    color: "#F5A524",
    iconPath: '<rect x="2" y="4" width="20" height="16" rx="3"/><polygon points="10 9 16 12 10 15"/>',
    action: { type: "editor", id: "design" },
  },
  {
    label: "Graphique",
    subtitle: "Depuis un tableau",
    bg: "#E0F5EC",
    color: "#34A853",
    iconPath: '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/><line x1="2" y1="20" x2="22" y2="20"/>',
    action: { type: "editor", id: "chart" },
  },
  {
    label: "Retirer un fond",
    subtitle: "Depuis une photo",
    bg: "#EDE8FF",
    color: "#5B4BFF",
    iconPath: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L3 21"/>',
    action: { type: "tool", id: "remove-bg" },
  },
];

/* ── Templates ────────────────────────────────────────────────────────────── */

interface TemplateDef {
  name: string;
  bg: string;
  headerBg: string;
  headerH: string;
  accentColor: string;
  textColor: string;
  sidebar?: boolean;
}

const CV_TEMPLATES: TemplateDef[] = [
  { name: "Ardoise", bg: "#2D3748", headerBg: "#1A202C", headerH: "40%", accentColor: "#90CDF4", textColor: "#E2E8F0" },
  { name: "Éditorial", bg: "#FFFFFF", headerBg: "#F7FAFC", headerH: "35%", accentColor: "#2D3748", textColor: "#2D3748" },
  { name: "Indigo", bg: "#EEF2FF", headerBg: "#4F46E5", headerH: "38%", accentColor: "#4F46E5", textColor: "#1E1B4B" },
  { name: "Gauge", bg: "#F0FFF4", headerBg: "#2F855A", headerH: "36%", accentColor: "#2F855A", textColor: "#1A202C" },
  { name: "Terracotta", bg: "#FFF5F0", headerBg: "#C05621", headerH: "38%", accentColor: "#C05621", textColor: "#1A202C" },
  { name: "Centré", bg: "#F7FAFC", headerBg: "#4A5568", headerH: "32%", accentColor: "#4A5568", textColor: "#2D3748" },
  { name: "Rosé", bg: "#FFF5F7", headerBg: "#D53F8C", headerH: "36%", accentColor: "#D53F8C", textColor: "#1A202C" },
  { name: "Frise", bg: "#FFFFFF", headerBg: "#2B6CB0", headerH: "30%", accentColor: "#2B6CB0", textColor: "#1A202C" },
  { name: "Encre", bg: "#1A202C", headerBg: "#2D3748", headerH: "40%", accentColor: "#63B3ED", textColor: "#E2E8F0" },
  { name: "Soleil", bg: "#FFFFF0", headerBg: "#D69E2E", headerH: "36%", accentColor: "#D69E2E", textColor: "#1A202C" },
];

interface OtherTemplateDef {
  name: string;
  type: string;
  bg: string;
  textColor: string;
  label?: string;
}

const OTHER_TEMPLATES: OtherTemplateDef[] = [
  { name: "Concert", type: "Affiche", bg: "#0F172A", textColor: "#F1F5F9", label: "CONCERT" },
  { name: "Nouveauté", type: "Post Instagram", bg: "#1E3A5F", textColor: "#BAE6FD", label: "NEW" },
  { name: "Portrait", type: "Story", bg: "#78350F", textColor: "#FEF3C7", label: "PORTRAIT" },
  { name: "Tutoriel", type: "Story", bg: "#14532D", textColor: "#BBF7D0", label: "LEARN" },
  { name: "Miniature YT", type: "YouTube", bg: "#7F1D1D", textColor: "#FEE2E2", label: "VIDEO" },
  { name: "Lettre claire", type: "Lettre", bg: "#F9FAFB", textColor: "#374151", label: "LETTRE" },
];

function buildMiniCv(tpl: TemplateDef): HTMLElement {
  const preview = document.createElement("div");
  preview.className = "plat-cv-mini";
  preview.style.background = tpl.bg;

  const headerEl = document.createElement("div");
  headerEl.className = "plat-cv-mini-header";
  headerEl.style.background = tpl.headerBg;
  headerEl.style.height = tpl.headerH;

  const initials = document.createElement("div");
  initials.className = "plat-cv-mini-avatar";
  initials.style.borderColor = tpl.accentColor;
  initials.style.color = tpl.textColor;
  initials.textContent = "CM";
  headerEl.append(initials);

  const body = document.createElement("div");
  body.className = "plat-cv-mini-body";

  const nameEl = document.createElement("div");
  nameEl.className = "plat-cv-mini-name";
  nameEl.style.color = tpl.textColor;

  const lines = ["experience", "experience", "", "education", "education"].map((type) => {
    const line = document.createElement("div");
    line.className = "plat-cv-mini-line";
    if (type === "") {
      line.className = "plat-cv-mini-sep";
    } else {
      line.style.background = tpl.textColor + "40";
      line.style.width = type === "experience" ? `${65 + Math.floor(Math.random() * 25)}%` : `${50 + Math.floor(Math.random() * 30)}%`;
    }
    return line;
  });

  body.append(nameEl, ...lines);
  preview.append(headerEl, body);
  return preview;
}

function buildMiniOther(tpl: OtherTemplateDef): HTMLElement {
  const preview = document.createElement("div");
  preview.className = "plat-other-mini";
  preview.style.background = tpl.bg;

  const label = document.createElement("span");
  label.className = "plat-other-mini-label";
  label.style.color = tpl.textColor;
  label.textContent = tpl.label ?? tpl.name;
  preview.append(label);
  return preview;
}

/* ── Builders ─────────────────────────────────────────────────────────────── */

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

function buildQuickCard(item: QuickStartDef, options: PlatformHomeOptions): HTMLElement {
  const isActive = item.action !== null;
  const card = document.createElement(isActive ? "button" : "div");
  card.className = "plat-quick-card";

  if (!isActive) {
    card.setAttribute("aria-disabled", "true");
  } else {
    (card as HTMLButtonElement).type = "button";
    card.addEventListener("click", () => {
      if (!item.action) return;
      if (item.action.type === "tool") options.onGoToTool(item.action.id);
      else options.onGoToEditor(item.action.id);
    });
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
  return card;
}

function buildProjectCard(project: ProjectDef): HTMLElement {
  const card = document.createElement("div");
  card.className = "plat-project-card";

  const thumb = buildProjectThumb(project.style);
  const info = document.createElement("div");
  info.className = "plat-project-info";

  const name = document.createElement("span");
  name.className = "plat-project-name";
  name.textContent = project.name;

  const meta = document.createElement("span");
  meta.className = "plat-project-meta";
  meta.textContent = `${project.meta} · ${project.date}`;

  info.append(name, meta);
  card.append(thumb, info);
  return card;
}

function buildTemplateCard(tpl: TemplateDef | OtherTemplateDef, type: "cv" | "other"): HTMLElement {
  const wrap = document.createElement("div");
  wrap.className = "plat-tpl-card";
  wrap.setAttribute("aria-disabled", "true");

  const preview = type === "cv"
    ? buildMiniCv(tpl as TemplateDef)
    : buildMiniOther(tpl as OtherTemplateDef);

  const badge = document.createElement("span");
  badge.className = "plat-tpl-badge";
  badge.textContent = "Bientôt";

  const info = document.createElement("div");
  info.className = "plat-tpl-info";

  const nameEl = document.createElement("span");
  nameEl.className = "plat-tpl-name";
  nameEl.textContent = tpl.name;

  const typeEl = document.createElement("span");
  typeEl.className = "plat-tpl-type";
  typeEl.textContent = type === "cv" ? "CV" : (tpl as OtherTemplateDef).type;

  info.append(nameEl, typeEl);
  wrap.append(preview, badge, info);
  return wrap;
}

/* ── Render principal ─────────────────────────────────────────────────────── */

export function renderPlatformHome(options: PlatformHomeOptions): HTMLElement {
  const { onGoToTool, onGoToEditor, onNavigateToTools, onDropFile } = options;

  const home = document.createElement("div");
  home.className = "plat-home";

  // ── Logo mobile ──────────────────────────────────────────────────────────
  const mobileLogo = document.createElement("div");
  mobileLogo.className = "plat-mobile-logo";
  mobileLogo.setAttribute("aria-hidden", "true");
  mobileLogo.textContent = "cutova";
  home.append(mobileLogo);

  // ── Titre ────────────────────────────────────────────────────────────────
  const h1 = document.createElement("h1");
  h1.className = "plat-home-title";
  h1.textContent = "On commence par quoi ?";
  home.append(h1);

  // ── Barre de recherche + action chips ────────────────────────────────────
  const searchSection = document.createElement("div");
  searchSection.className = "plat-search-section";

  const searchLabel = document.createElement("label");
  searchLabel.className = "sr-only";
  searchLabel.htmlFor = "plat-search";
  searchLabel.textContent = "Chercher un outil ou un modèle";

  const searchBar = document.createElement("div");
  searchBar.className = "plat-search-bar";
  searchBar.innerHTML = SEARCH_ICON;

  const searchInput = document.createElement("input");
  searchInput.type = "search";
  searchInput.id = "plat-search";
  searchInput.className = "plat-search-input";
  searchInput.placeholder = "Essayez « CV », « couper une vidéo », « graphique en barres »…";
  searchInput.setAttribute("autocomplete", "off");
  searchInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && searchInput.value.trim()) onNavigateToTools();
  });
  searchBar.append(searchInput);

  const chips = document.createElement("div");
  chips.className = "plat-action-chips";
  for (const chip of ACTION_CHIPS) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "plat-action-chip";
    btn.innerHTML = `${icon(chip.iconPath, 16)}<span>${chip.label}</span>`;
    btn.addEventListener("click", () => {
      if (chip.action === "image") onGoToTool("remove-bg");
      else onGoToEditor(chip.action);
    });
    chips.append(btn);
  }

  searchSection.append(searchLabel, searchBar, chips);
  home.append(searchSection);

  // ── Catégories ───────────────────────────────────────────────────────────
  const catsSection = document.createElement("section");
  catsSection.className = "plat-categories-section";
  catsSection.setAttribute("aria-label", "Catégories d'outils");

  const catsGrid = document.createElement("div");
  catsGrid.className = "plat-categories";
  for (const cat of CATEGORIES) catsGrid.append(buildCategoryCard(cat));
  catsSection.append(catsGrid);
  home.append(catsSection);

  // ── Projets récents ──────────────────────────────────────────────────────
  const recentSection = document.createElement("section");
  recentSection.className = "plat-recent-section";
  recentSection.setAttribute("aria-label", "Vos projets récents");

  const recentHeader = document.createElement("div");
  recentHeader.className = "plat-section-header";

  const recentTitle = document.createElement("h2");
  recentTitle.className = "plat-section-title";
  recentTitle.textContent = "Vos projets récents";

  const recentAll = document.createElement("button");
  recentAll.type = "button";
  recentAll.className = "plat-see-all";
  recentAll.textContent = "Voir tous vos projets →";
  recentHeader.append(recentTitle, recentAll);

  const projectRow = document.createElement("div");
  projectRow.className = "plat-project-row";
  for (const project of RECENT_PROJECTS) projectRow.append(buildProjectCard(project));

  recentSection.append(recentHeader, projectRow);
  home.append(recentSection);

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
  seeAll.textContent = "Voir tout →";
  seeAll.addEventListener("click", onNavigateToTools);
  quickHeader.append(quickTitle, seeAll);

  const quickRow = document.createElement("div");
  quickRow.className = "plat-quick-row";
  for (const item of QUICK_START) quickRow.append(buildQuickCard(item, options));
  quickSection.append(quickHeader, quickRow);
  home.append(quickSection);

  // ── Modèles sélectionnés ─────────────────────────────────────────────────
  const tplSection = document.createElement("section");
  tplSection.className = "plat-templates-section";
  tplSection.setAttribute("aria-label", "Modèles sélectionnés");

  const tplHeader = document.createElement("div");
  tplHeader.className = "plat-section-header";

  const tplTitle = document.createElement("h2");
  tplTitle.className = "plat-section-title";
  tplTitle.textContent = "Modèles sélectionnés pour vous";

  const tplSeeAll = document.createElement("button");
  tplSeeAll.type = "button";
  tplSeeAll.className = "plat-see-all";
  tplSeeAll.textContent = "Voir tous les modèles →";
  tplHeader.append(tplTitle, tplSeeAll);

  // Filter tabs
  const filterTabs = document.createElement("div");
  filterTabs.className = "plat-filter-tabs";
  filterTabs.setAttribute("role", "tablist");
  filterTabs.setAttribute("aria-label", "Filtrer les modèles");

  const filters: { id: TemplateFilter; label: string }[] = [
    { id: "all", label: "Tout" },
    { id: "cv", label: "CV" },
    { id: "other", label: "Autres créations" },
  ];

  let activeFilter: TemplateFilter = "all";
  const filterBtns = new Map<TemplateFilter, HTMLButtonElement>();

  const tplContent = document.createElement("div");
  tplContent.className = "plat-tpl-content";

  function renderTemplates(): void {
    tplContent.innerHTML = "";

    if (activeFilter === "all" || activeFilter === "cv") {
      const cvRow = document.createElement("div");
      cvRow.className = "plat-tpl-row";
      if (activeFilter === "all") {
        const cvLabel = document.createElement("h3");
        cvLabel.className = "plat-tpl-row-label";
        cvLabel.textContent = "CV";
        tplContent.append(cvLabel);
      }
      for (const tpl of CV_TEMPLATES) cvRow.append(buildTemplateCard(tpl, "cv"));
      tplContent.append(cvRow);
    }

    if (activeFilter === "all" || activeFilter === "other") {
      const otherRow = document.createElement("div");
      otherRow.className = "plat-tpl-row";
      if (activeFilter === "all") {
        const otherLabel = document.createElement("h3");
        otherLabel.className = "plat-tpl-row-label";
        otherLabel.textContent = "Affiches, posts, stories et cartes";
        tplContent.append(otherLabel);
      }
      for (const tpl of OTHER_TEMPLATES) otherRow.append(buildTemplateCard(tpl, "other"));
      tplContent.append(otherRow);
    }
  }

  for (const f of filters) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "plat-filter-tab" + (f.id === activeFilter ? " plat-filter-tab--active" : "");
    btn.role = "tab";
    btn.setAttribute("aria-selected", f.id === activeFilter ? "true" : "false");
    btn.textContent = f.label;
    btn.addEventListener("click", () => {
      activeFilter = f.id;
      filterBtns.forEach((b, id) => {
        b.classList.toggle("plat-filter-tab--active", id === activeFilter);
        b.setAttribute("aria-selected", id === activeFilter ? "true" : "false");
      });
      renderTemplates();
    });
    filterTabs.append(btn);
    filterBtns.set(f.id, btn);
  }

  renderTemplates();
  tplSection.append(tplHeader, filterTabs, tplContent);
  home.append(tplSection);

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
