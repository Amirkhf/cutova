import type { User } from "../../../edge/types.ts";

export type PlatformPage = "home" | "tools" | "models" | "projects";

export interface PlatformNavOptions {
  activePage: PlatformPage;
  onNavigate: (page: PlatformPage) => void;
  onCreateClick: () => void;
  onLogoClick: () => void;
  user?: User | null;
  onAccountClick?: () => void;
}

export interface PlatformNavHandle {
  element: HTMLElement;
  setActive: (page: PlatformPage) => void;
  setUser: (user: User | null) => void;
}

function icon(path: string, size = 20): string {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${path}</svg>`;
}

const NAV_ITEMS: { page: PlatformPage; label: string; iconPath: string }[] = [
  {
    page: "home",
    label: "Accueil",
    iconPath: '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
  },
  {
    page: "tools",
    label: "Outils",
    iconPath:
      '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  },
  {
    page: "models",
    label: "Modèles",
    iconPath: '<rect x="3" y="4" width="18" height="4" rx="1"/><rect x="3" y="11" width="18" height="4" rx="1"/><rect x="3" y="18" width="11" height="4" rx="1"/>',
  },
  {
    page: "projects",
    label: "Projets",
    iconPath:
      '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>',
  },
];

export function renderPlatformNav({ activePage, onNavigate, onCreateClick, onLogoClick, user = null, onAccountClick }: PlatformNavOptions): PlatformNavHandle {
  const nav = document.createElement("nav");
  nav.className = "plat-nav";
  nav.setAttribute("aria-label", "Navigation principale");

  // Logo
  const logo = document.createElement("button");
  logo.type = "button";
  logo.className = "plat-nav-logo";
  logo.setAttribute("aria-label", "Accueil Cutova");
  logo.textContent = "cutova";
  logo.addEventListener("click", onLogoClick);
  nav.append(logo);

  // Créer button
  const createBtn = document.createElement("button");
  createBtn.type = "button";
  createBtn.className = "plat-nav-create";
  createBtn.setAttribute("aria-label", "Créer un nouveau projet");
  createBtn.innerHTML = `${icon('<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>', 20)}<span>Créer</span>`;
  createBtn.addEventListener("click", onCreateClick);
  nav.append(createBtn);

  // Bouton compte utilisateur (bas de la sidebar)
  const accountBtn = document.createElement("button");
  accountBtn.type = "button";
  accountBtn.className = "plat-nav-account";
  nav.append(accountBtn);

  function renderAccountBtn(u: User | null): void {
    // Vide le bouton via DOM (jamais innerHTML avec données utilisateur)
    while (accountBtn.firstChild) accountBtn.removeChild(accountBtn.firstChild);
    if (u) {
      const avatarSpan = document.createElement("span");
      avatarSpan.className = "plat-nav-avatar";
      avatarSpan.textContent = (u.name || u.email).slice(0, 1).toUpperCase();

      const nameSpan = document.createElement("span");
      nameSpan.className = "plat-nav-account-name";
      nameSpan.textContent = u.name || u.email.split("@")[0];

      accountBtn.append(avatarSpan, nameSpan);
      accountBtn.setAttribute("aria-label", "Mon compte");
      accountBtn.onclick = onAccountClick ?? null;
    } else {
      // SVG statique : innerHTML acceptable ici (pas de données utilisateur)
      accountBtn.innerHTML = `${icon('<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>', 18)}<span>Se connecter</span>`;
      accountBtn.setAttribute("aria-label", "Se connecter");
      accountBtn.onclick = onCreateClick;
    }
  }

  renderAccountBtn(user);

  // Nav items
  const itemEls = new Map<PlatformPage, HTMLButtonElement>();

  for (const item of NAV_ITEMS) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "plat-nav-item";
    if (item.page === activePage) btn.classList.add("plat-nav-item--active");
    btn.setAttribute("aria-current", item.page === activePage ? "page" : "false");
    btn.setAttribute("aria-label", item.label);
    btn.innerHTML = `${icon(item.iconPath)}<span>${item.label}</span>`;
    btn.addEventListener("click", () => onNavigate(item.page));
    nav.append(btn);
    itemEls.set(item.page, btn);
  }

  // ── Bottom nav (mobile) ──────────────────────────────────────────────────
  const bottomNav = document.createElement("nav");
  bottomNav.className = "plat-bottom-nav";
  bottomNav.setAttribute("aria-label", "Navigation mobile");

  const bottomItemEls = new Map<PlatformPage, HTMLButtonElement>();

  for (const item of NAV_ITEMS) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "plat-bottom-nav-item";
    if (item.page === activePage) btn.classList.add("plat-bottom-nav-item--active");
    btn.setAttribute("aria-current", item.page === activePage ? "page" : "false");
    btn.innerHTML = `${icon(item.iconPath, 22)}<span>${item.label}</span>`;
    btn.addEventListener("click", () => onNavigate(item.page));
    bottomNav.append(btn);
    bottomItemEls.set(item.page, btn);
  }

  // Bouton Créer central dans le bottom nav
  const createBtnMobile = document.createElement("button");
  createBtnMobile.type = "button";
  createBtnMobile.className = "plat-bottom-nav-create";
  createBtnMobile.setAttribute("aria-label", "Créer un nouveau projet");
  createBtnMobile.innerHTML = `${icon('<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>', 22)}<span>Créer</span>`;
  createBtnMobile.addEventListener("click", onCreateClick);
  // Insert after Outils (index 1) → position 2 (between Outils and Modèles)
  const outils = bottomItemEls.get("tools");
  if (outils) outils.insertAdjacentElement("afterend", createBtnMobile);
  else bottomNav.append(createBtnMobile);

  function setActive(page: PlatformPage): void {
    for (const [p, btn] of itemEls) {
      btn.classList.toggle("plat-nav-item--active", p === page);
      btn.setAttribute("aria-current", p === page ? "page" : "false");
    }
    for (const [p, btn] of bottomItemEls) {
      btn.classList.toggle("plat-bottom-nav-item--active", p === page);
      btn.setAttribute("aria-current", p === page ? "page" : "false");
    }
  }

  function setUser(u: User | null): void {
    renderAccountBtn(u);
  }

  // Le nav sidebar et le bottom-nav sont deux éléments séparés insérés par platform-layout.
  // On expose un wrapper pour qu'ils puissent être placés indépendamment.
  const wrapper = document.createElement("div");
  wrapper.className = "plat-nav-wrapper";
  wrapper.append(nav, bottomNav);

  return { element: wrapper, setActive, setUser };
}
