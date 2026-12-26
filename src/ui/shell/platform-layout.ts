import { renderPlatformNav, type PlatformPage, type PlatformNavHandle } from "./platform-nav.ts";
import type { User } from "../../../edge/types.ts";

export type { PlatformPage };

export interface PlatformLayoutOptions {
  activePage: PlatformPage;
  onNavigate: (page: PlatformPage) => void;
  onCreateClick: () => void;
  onLogoClick: () => void;
  user?: User | null;
  onAccountClick?: () => void;
}

export interface PlatformLayoutHandle {
  element: HTMLElement;
  bottomNav: HTMLElement;
  setActivePage: (page: PlatformPage) => void;
  setContent: (el: HTMLElement) => void;
  setUser: (user: User | null) => void;
}

export function renderPlatformLayout({ activePage, onNavigate, onCreateClick, onLogoClick, user, onAccountClick }: PlatformLayoutOptions): PlatformLayoutHandle {
  const layout = document.createElement("div");
  layout.className = "plat-layout";

  const navHandle: PlatformNavHandle = renderPlatformNav({ activePage, onNavigate, onCreateClick, onLogoClick, user, onAccountClick });

  // Le wrapper contient sidebar + bottom-nav ; on les extrait pour les placer séparément.
  const wrapper = navHandle.element;
  const sidebar = wrapper.querySelector<HTMLElement>(".plat-nav")!;
  const bottomNav = wrapper.querySelector<HTMLElement>(".plat-bottom-nav")!;

  const main = document.createElement("div");
  main.className = "plat-main";
  main.id = "home-main";

  layout.append(sidebar, main);

  return {
    element: layout,
    bottomNav,
    setActivePage(page: PlatformPage) {
      navHandle.setActive(page);
    },
    setContent(el: HTMLElement) {
      main.innerHTML = "";
      main.append(el);
    },
    setUser(u: User | null) {
      navHandle.setUser(u);
    },
  };
}
