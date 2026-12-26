import type { SidebarToolId } from "../shell/app-sidebar.ts";
import type { EditorRoute, ToolCategory } from "./platform-tools.ts";

export interface NewHomepageOptions {
  onGoToTool: (id: SidebarToolId) => void;
  onGoToEditor: (type: EditorRoute) => void;
  /** Ouvre la page « Tous les outils », directement sur une catégorie si elle est donnée. */
  onGoToTools: (category?: ToolCategory) => void;
  onFileDropped: (file: File) => void;
  onChooseFile: () => void;
}

function svg(
  width: number,
  height: number,
  viewBox: string,
  content: string,
  extraAttrs = "",
): string {
  return `<svg width="${width}" height="${height}" viewBox="${viewBox}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" ${extraAttrs}>${content}</svg>`;
}

const TAB_ICONS = [
  svg(28, 28, "0 0 24 24", '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M21 16l-5-5L6 20"/>'),
  svg(28, 28, "0 0 24 24", '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9l5 3-5 3z"/>'),
  svg(28, 28, "0 0 24 24", '<path d="M6 3h8l5 5v13H6zM14 3v5h5M9 13h7M9 17h5"/>'),
  svg(28, 28, "0 0 24 24", '<path d="M4 20L16 8M14 4v4M12 6h4M19 11v4M17 13h4"/>'),
];

type CardDef = {
  toolId: SidebarToolId | null;
  editor?: EditorRoute;
  label: string;
  iconPath: string;
};

const TABS: {
  label: string;
  /** Libellé des barres sur mobile (maquette mobile). */
  mobileLabel: string;
  cls: string;
  category: ToolCategory;
  allLabel: string;
  cards: CardDef[];
}[] = [
  {
    label: "Une photo",
    mobileLabel: "Image",
    cls: "nh-tab--photo",
    category: "Image",
    allLabel: "Tous les outils photo →",
    cards: [
      {
        toolId: "remove-bg",
        label: "Enlever le fond",
        iconPath:
          '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M8.5 8L20 18M8.5 16L20 6"/>',
      },
      {
        toolId: "upscale",
        label: "La rendre plus nette",
        iconPath:
          '<path d="M4 20L16 8M14 4v4M12 6h4M19 11v4M17 13h4"/>',
      },
      {
        toolId: "blur",
        label: "Cacher un visage",
        iconPath:
          '<path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z"/>',
      },
      {
        toolId: "compress",
        label: "La rendre plus légère",
        iconPath:
          '<path d="M12 3v7M9 7l3 3 3-3M12 21v-7M9 17l3-3 3 3M4 12h16"/>',
      },
    ],
  },
  {
    label: "Une vidéo",
    mobileLabel: "Vidéo",
    cls: "nh-tab--video",
    category: "Vidéo",
    allLabel: "Tous les outils vidéo →",
    cards: [
      {
        toolId: null,
        editor: "video",
        label: "La raccourcir",
        iconPath:
          '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M8.5 8L20 18M8.5 16L20 6"/>',
      },
      {
        toolId: null,
        editor: "video",
        label: "Ajouter des sous-titres",
        iconPath: '<path d="M5 6V4h14v2M12 4v16M9 20h6"/>',
      },
      {
        toolId: null,
        label: "Mettre de la musique",
        iconPath:
          '<path d="M9 18V5l10-2v13"/><circle cx="7" cy="18" r="2.5"/><circle cx="17" cy="16" r="2.5"/>',
      },
      {
        toolId: null,
        editor: "video",
        label: "La rendre verticale",
        iconPath:
          '<path d="M4 14v6h6M20 10V4h-6M4 20l7-7M20 4l-7 7"/>',
      },
    ],
  },
  {
    label: "Un document",
    mobileLabel: "Documents",
    cls: "nh-tab--doc",
    category: "Documents",
    allLabel: "Tous les outils documents →",
    cards: [
      {
        toolId: null,
        editor: "cv",
        label: "Faire mon CV",
        iconPath:
          '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 15-5 16 0"/>',
      },
      {
        toolId: null,
        editor: "pdf",
        label: "Modifier un PDF",
        iconPath:
          '<path d="M4 20l4-1L19 8l-3-3L5 16zM14 7l3 3"/>',
      },
      {
        toolId: null,
        editor: "pdf",
        label: "Réunir des PDF",
        iconPath:
          '<path d="M6 3h8l5 5v13H6zM14 3v5h5M9 13h7M9 17h5"/>',
      },
      {
        toolId: null,
        editor: "pdf",
        label: "Signer",
        iconPath:
          '<path d="M4 20l4-1L19 8l-3-3L5 16zM14 7l3 3"/>',
      },
    ],
  },
  {
    label: "Rien, je veux créer",
    mobileLabel: "Affiches et graphiques",
    cls: "nh-tab--create",
    category: "Design",
    allLabel: "Toutes les créations →",
    cards: [
      {
        toolId: null,
        editor: "design",
        label: "Une affiche",
        iconPath:
          '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M21 16l-5-5L6 20"/>',
      },
      {
        toolId: null,
        label: "Un logo",
        iconPath:
          '<path d="M4 20L16 8M14 4v4M12 6h4M19 11v4M17 13h4"/>',
      },
      {
        toolId: null,
        editor: "design",
        label: "Une miniature",
        iconPath:
          '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9l5 3-5 3z"/>',
      },
      {
        toolId: null,
        editor: "chart",
        label: "Un graphique",
        iconPath:
          '<path d="M4 20V11M10 20V4M16 20v-7M3 21h18"/>',
      },
    ],
  },
];

function buildCardIcon(path: string): string {
  return `<span class="nh-card-icon">${svg(30, 30, "0 0 24 24", path)}</span>`;
}

function buildCard(card: CardDef, options: NewHomepageOptions): HTMLElement {
  const { toolId, editor } = card;
  if (toolId || editor) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "nh-card";
    btn.innerHTML = `${buildCardIcon(card.iconPath)}<span class="nh-card-label">${card.label}</span><span class="nh-card-arrow" aria-hidden="true">→</span>`;
    btn.addEventListener("click", () => {
      if (toolId) options.onGoToTool(toolId);
      else if (editor) options.onGoToEditor(editor);
    });
    return btn;
  }
  const div = document.createElement("div");
  div.className = "nh-card nh-card--coming";
  div.innerHTML = `${buildCardIcon(card.iconPath)}<span class="nh-card-label">${card.label}<small class="nh-card-soon">Bientôt disponible</small></span>`;
  return div;
}

/* ── En-tête ──────────────────────────────────────────────────────────────── */

const LOGO = `<svg width="28" height="28" viewBox="0 0 26 26" aria-hidden="true" focusable="false"><path d="M0 6a6 6 0 0 1 6-6h20L0 26Z" fill="#16204a"/><path d="M26 4v16a6 6 0 0 1-6 6H4Z" fill="#2b46e0"/></svg>`;

const NAV_CATEGORIES: ToolCategory[] = ["Image", "Vidéo", "Design", "Documents", "Graphiques"];

/** En-tête commun à l'accueil et aux outils image. */
export function buildHeader({ onGoToEditor, onGoToTools }: Pick<NewHomepageOptions, "onGoToEditor" | "onGoToTools">): HTMLElement {
  const header = document.createElement("header");
  header.className = "nh-header";

  const logo = document.createElement("a");
  logo.className = "nh-logo";
  logo.href = window.location.pathname;
  logo.setAttribute("aria-label", "cutova, accueil");
  logo.innerHTML = `${LOGO}<span>cutova</span>`;

  const nav = document.createElement("nav");
  nav.className = "nh-nav";
  nav.setAttribute("aria-label", "Univers");
  for (const category of NAV_CATEGORIES) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "nh-nav-link";
    btn.textContent = category;
    btn.addEventListener("click", () => onGoToTools(category));
    nav.append(btn);
  }

  const search = document.createElement("button");
  search.type = "button";
  search.className = "nh-search-link";
  search.textContent = "Chercher un outil";
  search.addEventListener("click", () => onGoToTools());

  const cv = document.createElement("button");
  cv.type = "button";
  cv.className = "nh-cv-link";
  cv.textContent = "Reprendre mon CV";
  cv.addEventListener("click", () => onGoToEditor("cv"));

  header.append(logo, nav, search, cv);
  return header;
}

function buildSlider(): HTMLElement {
  const col = document.createElement("div");
  col.className = "nh-slider-col";

  const wrap = document.createElement("div");
  wrap.className = "nh-slider-wrap";

  const frame = document.createElement("div");
  frame.className = "nh-slider-frame";
  frame.id = "nh-slider-frame";

  const imgAfter = document.createElement("img");
  imgAfter.src = "/showcase/person-after.webp";
  imgAfter.alt = "La même photo, sans son fond";
  imgAfter.className = "nh-slider-after";
  imgAfter.width = 430;
  imgAfter.height = 430;
  imgAfter.decoding = "async";

  const imgBefore = document.createElement("img");
  imgBefore.src = "/showcase/person-before.webp";
  imgBefore.alt = "Photo d'origine, avec son fond";
  imgBefore.className = "nh-slider-before";
  imgBefore.width = 430;
  imgBefore.height = 430;
  imgBefore.decoding = "async";

  const divider = document.createElement("div");
  divider.className = "nh-slider-divider";
  divider.setAttribute("aria-hidden", "true");

  const rangeLabel = document.createElement("label");
  rangeLabel.className = "sr-only";
  rangeLabel.htmlFor = "nh-slider-range";
  rangeLabel.textContent = "Comparer avant et après";

  const range = document.createElement("input");
  range.type = "range";
  range.id = "nh-slider-range";
  range.className = "nh-slider-range";
  range.min = "0";
  range.max = "100";
  range.value = "52";
  range.setAttribute("aria-valuetext", "52%");

  frame.append(imgAfter, imgBefore, divider, rangeLabel, range);

  const yellowBar = document.createElement("div");
  yellowBar.className = "nh-yellow-bar";
  yellowBar.setAttribute("aria-hidden", "true");

  wrap.append(frame, yellowBar);
  col.append(wrap);

  // Floating elements
  const animal = document.createElement("img");
  animal.src = "/showcase/animals-cutout.webp";
  animal.alt = "Un chiot détouré";
  animal.className = "nh-float-animal";
  animal.decoding = "async";

  const product = document.createElement("img");
  product.src = "/showcase/products-cutout.webp";
  product.alt = "Un sac détouré";
  product.className = "nh-float-product";
  product.decoding = "async";

  const hintText = document.createElement("span");
  hintText.className = "nh-hint-text";
  hintText.setAttribute("aria-hidden", "true");
  hintText.textContent = "essayez : tirez la barre !";

  const hintArrow = document.createElement("span");
  hintArrow.className = "nh-hint-arrow";
  hintArrow.setAttribute("aria-hidden", "true");
  hintArrow.innerHTML = `<svg width="80" height="84" viewBox="0 0 80 84" fill="none" stroke="#16204a" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 6C8 40 30 62 68 66M54 56L70 66L55 76"/></svg>`;

  col.append(animal, product, hintText, hintArrow);

  // Slider interaction
  const applySplit = (value: number) => {
    const clamped = Math.min(100, Math.max(0, value));
    frame.style.setProperty("--nh-split", `${clamped}%`);
    range.value = String(clamped);
    range.setAttribute("aria-valuetext", `${Math.round(clamped)}%`);
  };

  range.addEventListener("input", () => applySplit(Number(range.value)));

  const percentFromX = (clientX: number): number => {
    const rect = frame.getBoundingClientRect();
    return Math.round(((clientX - rect.left) / rect.width) * 100);
  };

  let dragging = false;
  frame.addEventListener("pointerdown", (e) => {
    if (e.target === range) return;
    dragging = true;
    frame.setPointerCapture(e.pointerId);
    applySplit(percentFromX(e.clientX));
    e.preventDefault();
  });
  frame.addEventListener("pointermove", (e) => {
    if (dragging) applySplit(percentFromX(e.clientX));
  });
  frame.addEventListener("pointerup", (e) => {
    dragging = false;
    if (frame.hasPointerCapture(e.pointerId)) frame.releasePointerCapture(e.pointerId);
  });
  frame.addEventListener("pointercancel", (e) => {
    dragging = false;
    if (frame.hasPointerCapture(e.pointerId)) frame.releasePointerCapture(e.pointerId);
  });

  return col;
}

export function renderNewHomepage(options: NewHomepageOptions): HTMLElement {
  const { onGoToTools, onFileDropped, onChooseFile } = options;

  const page = document.createElement("div");
  page.className = "nh-page";

  const main = document.createElement("main");
  main.id = "home-main";
  main.className = "nh-main";

  // ── Hero section ────────────────────────────────────────────────────────
  const hero = document.createElement("section");
  hero.className = "nh-hero";
  hero.setAttribute("aria-label", "Accueil Cutova");

  // Left column
  const heroLeft = document.createElement("div");
  heroLeft.className = "nh-hero-left";

  const h1 = document.createElement("h1");
  h1.className = "nh-title";
  h1.innerHTML = `Photos, vidéos, PDF, CV : <span class="nh-title-last">tout se fait ici.<svg class="nh-title-underline" viewBox="0 0 300 16" preserveAspectRatio="none" fill="none" stroke="#2b46e0" stroke-width="5" stroke-linecap="round" aria-hidden="true"><path d="M4 10C70 4 150 3 296 8M40 14C110 10 180 10 250 12"/></svg></span>`;

  const subtitle = document.createElement("p");
  subtitle.className = "nh-subtitle";
  subtitle.textContent =
    "Retirez un fond, montez une vidéo, modifiez un PDF ou préparez votre CV, sans changer de site.";

  const ctaRow = document.createElement("div");
  ctaRow.className = "nh-cta-row";

  const chooseBtn = document.createElement("button");
  chooseBtn.type = "button";
  chooseBtn.className = "nh-btn-primary";
  chooseBtn.textContent = "Choisir un fichier";
  chooseBtn.addEventListener("click", onChooseFile);

  const curlyArrow = document.createElement("span");
  curlyArrow.className = "nh-cta-arrow";
  curlyArrow.setAttribute("aria-hidden", "true");
  curlyArrow.innerHTML = `<svg width="72" height="56" viewBox="0 0 72 56" fill="none" stroke="#16204a" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M66 40C50 52 24 46 8 22M6 36L7 20L22 23"/></svg>`;

  const dragHint = document.createElement("span");
  dragHint.className = "nh-drag-hint";
  dragHint.setAttribute("aria-hidden", "true");
  dragHint.textContent = "ou glissez-le n'importe où sur la page";

  ctaRow.append(chooseBtn, curlyArrow, dragHint);
  heroLeft.append(h1, subtitle, ctaRow);

  // Right column (slider)
  const sliderCol = buildSlider();

  hero.append(heroLeft, sliderCol);

  // ── "Vous avez quoi?" section ────────────────────────────────────────────
  const whatSection = document.createElement("section");
  whatSection.className = "nh-what";
  whatSection.setAttribute("aria-label", "Vous avez quoi ?");

  const whatTitle = document.createElement("h2");
  whatTitle.className = "nh-what-title";
  whatTitle.textContent = "Vous avez quoi ?";
  whatSection.append(whatTitle);

  const tabs: HTMLButtonElement[] = [];
  const panels: HTMLElement[] = [];
  // Mobile : barres repliées (maquette mobile), les actions s'ouvrent sous la barre touchée.
  const mobile = window.matchMedia("(max-width: 767px)");

  const selectTab = (index: number) => {
    tabs.forEach((t, i) => t.setAttribute("aria-expanded", String(i === index)));
    panels.forEach((p, i) => {
      p.hidden = i !== index;
    });
  };

  TABS.forEach((tabDef, i) => {
    const tab = document.createElement("button");
    tab.type = "button";
    tab.className = `nh-tab ${tabDef.cls}`;
    tab.setAttribute("aria-controls", `nh-panel-${i}`);
    tab.innerHTML = `<span class="nh-tab-icon">${TAB_ICONS[i]}</span><span class="nh-tab-label">${tabDef.label}</span><span class="nh-tab-label-mobile">${tabDef.mobileLabel}</span><span class="nh-tab-arrow" aria-hidden="true">→</span>`;
    tab.addEventListener("click", () => {
      const isOpen = tab.getAttribute("aria-expanded") === "true";
      selectTab(mobile.matches && isOpen ? -1 : i);
    });
    tabs.push(tab);

    const panel = document.createElement("div");
    panel.className = `nh-panel ${tabDef.cls.replace("nh-tab--", "nh-panel--")}`;
    panel.id = `nh-panel-${i}`;

    const grid = document.createElement("div");
    grid.className = "nh-cards-grid";
    for (const card of tabDef.cards) grid.append(buildCard(card, options));

    const allBtn = document.createElement("button");
    allBtn.type = "button";
    allBtn.className = "nh-panel-all-link";
    allBtn.textContent = tabDef.allLabel;
    allBtn.addEventListener("click", () => onGoToTools(tabDef.category));

    panel.append(grid, allBtn);
    panels.push(panel);
    whatSection.append(tab, panel);
  });

  selectTab(mobile.matches ? -1 : 0);
  mobile.addEventListener("change", () => {
    if (!mobile.matches && panels.every((p) => p.hidden)) selectTab(0);
  });

  main.append(hero, whatSection);
  page.append(buildHeader(options), main);

  // ── Drag & drop global ───────────────────────────────────────────────────
  const onDragover = (e: DragEvent) => {
    if (e.dataTransfer?.types.includes("Files")) {
      e.preventDefault();
      page.classList.add("nh-drag-active");
    }
  };
  const onDragleave = (e: DragEvent) => {
    if (!page.contains(e.relatedTarget as Node | null)) {
      page.classList.remove("nh-drag-active");
    }
  };
  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    page.classList.remove("nh-drag-active");
    const file = e.dataTransfer?.files[0];
    if (file) onFileDropped(file);
  };

  page.addEventListener("dragover", onDragover);
  page.addEventListener("dragleave", onDragleave);
  page.addEventListener("drop", onDrop);

  return page;
}
