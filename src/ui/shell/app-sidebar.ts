/**
 * Barre latérale de navigation — tous les outils de Cutova, organisés par catégorie.
 * Desktop : sidebar à gauche (220px). Mobile : barre horizontale scrollable sous le header.
 */

export type SidebarToolId =
  | "remove-bg"
  | "upscale"
  | "logo"
  | "signature"
  | "id"
  | "compress"
  | "blur"
  | "text"
  | "enhance";

interface SidebarItemDef {
  id: SidebarToolId;
  fr: string;
  en: string;
  badge?: string;
}

interface SidebarCategoryDef {
  fr: string;
  en: string;
  items: SidebarItemDef[];
}

const CATEGORIES: SidebarCategoryDef[] = [
  {
    fr: "IA",
    en: "AI",
    items: [
      { id: "remove-bg", fr: "Supprimer le fond", en: "Remove background" },
      { id: "upscale", fr: "Upscaling IA 4×", en: "AI Upscale 4×", badge: "IA" },
    ],
  },
  {
    fr: "Préparer",
    en: "Prepare",
    items: [
      { id: "logo", fr: "Logo transparent", en: "Transparent logo" },
      { id: "signature", fr: "Signature transparente", en: "Transparent signature" },
    ],
  },
  {
    fr: "Publier",
    en: "Publish",
    items: [
      { id: "id", fr: "Photo CV / LinkedIn", en: "CV / LinkedIn photo" },
      { id: "text", fr: "Texte + badge prix", en: "Text + price badge" },
    ],
  },
  {
    fr: "Optimiser",
    en: "Optimize",
    items: [
      { id: "compress", fr: "Compresser / convertir", en: "Compress / convert" },
      { id: "enhance", fr: "Améliorer une photo", en: "Enhance a photo" },
      { id: "blur", fr: "Flouter des zones", en: "Blur areas" },
    ],
  },
];

function toolIcon(path: string): string {
  return `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${path}</svg>`;
}

const TOOL_ICONS: Record<SidebarToolId, string> = {
  "remove-bg": toolIcon(
    '<circle cx="6" cy="6" r="2.3"/><circle cx="6" cy="18" r="2.3"/><path d="M8 7.5 19 17"/><path d="M8 16.5 19 7"/>',
  ),
  "upscale": toolIcon(
    '<path d="M14 3h7v7"/><path d="M21 3l-9 9"/><path d="M10 21H3v-7"/><path d="M3 21l9-9"/>',
  ),
  "logo": toolIcon(
    '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L3 21"/>',
  ),
  "signature": toolIcon(
    '<path d="M19 10l-9 9H4v-6l9-9"/><path d="M14 5l5 5"/>',
  ),
  "id": toolIcon(
    '<rect x="2" y="6" width="20" height="13" rx="2"/><circle cx="8" cy="13" r="2.5"/><path d="M14 11h6"/><path d="M14 15h4"/>',
  ),
  "compress": toolIcon(
    '<path d="M4 14v6h6"/><path d="M4 20l7-7"/><path d="M20 10V4h-6"/><path d="M20 4l-7 7"/>',
  ),
  "blur": toolIcon(
    '<circle cx="12" cy="12" r="2.5"/><circle cx="12" cy="12" r="6" stroke-dasharray="3 2"/><circle cx="12" cy="12" r="9" stroke-dasharray="2 3"/>',
  ),
  "text": toolIcon(
    '<path d="M4 7h16"/><path d="M12 7v11"/><path d="M8 18h8"/>',
  ),
  "enhance": toolIcon(
    '<circle cx="12" cy="12" r="3.5"/><path d="M12 2.5V5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/>',
  ),
};

export interface SidebarOptions {
  locale: string;
  activeToolId: SidebarToolId;
  onSelect: (id: SidebarToolId) => void;
}

export interface SidebarHandle {
  element: HTMLElement;
  setActive: (id: SidebarToolId) => void;
}

export function renderSidebar({ locale, activeToolId, onSelect }: SidebarOptions): SidebarHandle {
  const isFr = locale === "fr";
  const nav = document.createElement("nav");
  nav.className = "app-sidebar";
  nav.setAttribute("aria-label", isFr ? "Outils" : "Tools");

  const buttons = new Map<SidebarToolId, HTMLButtonElement>();

  for (const cat of CATEGORIES) {
    const catEl = document.createElement("div");
    catEl.className = "app-sidebar-category";
    catEl.setAttribute("aria-hidden", "true");
    catEl.textContent = isFr ? cat.fr : cat.en;
    nav.append(catEl);

    for (const item of cat.items) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "app-sidebar-item";
      btn.dataset.toolId = item.id;
      btn.setAttribute("aria-current", item.id === activeToolId ? "page" : "false");

      const icon = document.createElement("span");
      icon.className = "app-sidebar-icon";
      icon.setAttribute("aria-hidden", "true");
      icon.innerHTML = TOOL_ICONS[item.id];

      const label = document.createElement("span");
      label.className = "app-sidebar-label";
      label.textContent = isFr ? item.fr : item.en;

      btn.append(icon, label);

      if (item.badge) {
        const badge = document.createElement("span");
        badge.className = "app-sidebar-badge";
        badge.setAttribute("aria-hidden", "true");
        badge.textContent = item.badge;
        btn.append(badge);
      }

      btn.addEventListener("click", () => onSelect(item.id));
      nav.append(btn);
      buttons.set(item.id, btn);
    }
  }

  function setActive(id: SidebarToolId): void {
    for (const [tid, btn] of buttons) {
      btn.setAttribute("aria-current", tid === id ? "page" : "false");
    }
    // Sur mobile, scroll l'élément actif dans la vue
    buttons.get(id)?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
  }

  return { element: nav, setActive };
}
