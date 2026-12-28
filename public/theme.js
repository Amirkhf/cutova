/* Mode clair ou sombre, posé avant l'affichage pour éviter un éclair blanc. Choix gardé sur l'appareil ; sans choix, on suit le système. */
(() => {
  const root = document.documentElement;
  const system = matchMedia("(prefers-color-scheme: dark)");
  const saved = () => { try { return localStorage.getItem("cutova-theme"); } catch { return null; } };
  const apply = () => {
    const dark = (saved() ?? (system.matches ? "dark" : "light")) === "dark";
    root.dataset.theme = dark ? "dark" : "light";
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#131113" : "#fefefb");
    for (const button of document.querySelectorAll(".site-theme")) button.setAttribute("aria-pressed", String(dark));
  };
  apply();
  addEventListener("DOMContentLoaded", apply);
  addEventListener("storage", apply);
  system.addEventListener("change", apply);
  document.addEventListener("click", (event) => {
    if (!event.target.closest?.(".site-theme")) return;
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    try { localStorage.setItem("cutova-theme", next); } catch { /* navigation privée : le choix dure le temps de la page */ }
    apply();
    if (root.dataset.theme !== next) root.dataset.theme = next;
  });
})();
/* Langue : cutova.app est en anglais ; un appareil réglé en français passe sur /fr/, avant l'affichage. Le choix fait avec le bouton FR / EN l'emporte. */
(() => {
  document.addEventListener("click", (event) => {
    const link = event.target.closest?.("#lang");
    if (link) try { localStorage.setItem("cutova-lang", link.lang); } catch { /* navigation privée */ }
  });
  if (location.pathname !== "/" || document.referrer.startsWith(location.origin + "/")) return;
  let saved = null;
  try { saved = localStorage.getItem("cutova-lang"); } catch { /* navigation privée */ }
  if (!/^fr\b/i.test(saved ?? navigator.language)) return;
  // La provenance (Google, TikTok…) serait perdue au passage : on garde son nom, puis on coupe le référent.
  const to = new URL("/fr/" + location.search + location.hash, location.origin);
  const host = document.referrer && new URL(document.referrer).hostname;
  if (host && !to.searchParams.has("utm_source")) {
    const short = { "t.co": "x", "x.com": "x", "youtu.be": "youtube" };
    to.searchParams.set("utm_source", short[host] ?? /(?:^|\.)(google|bing|duckduckgo|twitter|tiktok|instagram|youtube|reddit|producthunt|github)\./.exec(host)?.[1] ?? "other");
  }
  const meta = document.createElement("meta");
  meta.name = "referrer";
  meta.content = "no-referrer";
  document.head.append(meta);
  document.documentElement.hidden = true; // src/main.ts ne lance alors rien : la visite ne compte qu'une fois
  location.replace(to);
})();
