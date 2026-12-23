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

      const label = document.createElement("span");
      label.className = "app-sidebar-label";
      label.textContent = isFr ? item.fr : item.en;
      btn.append(label);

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
