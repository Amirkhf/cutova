/* Mode clair ou sombre, posé avant l'affichage. Toujours clair à l'arrivée, sans regarder les réglages du navigateur ; seul le choix fait dans « Mon compte », Réglages, le change. */
(() => {
  const root = document.documentElement;
  const saved = () => { try { return localStorage.getItem("cutova-mode"); } catch { return null; } };
  const apply = () => {
    const dark = saved() === "dark";
    root.dataset.theme = dark ? "dark" : "light";
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#131113" : "#fefefb");
  };
  apply();
  addEventListener("DOMContentLoaded", apply);
  addEventListener("storage", apply);
  addEventListener("cutova-mode", apply);
})();
/* Langue : cutova.app s'ouvre en français pour tout le monde, sans regarder la langue du navigateur. Seul l'anglais choisi dans « Mon compte », Réglages, laisse l'accueil anglais. */
(() => {
  if (location.pathname !== "/" || document.referrer.startsWith(location.origin + "/")) return;
  let saved = null;
  try { saved = localStorage.getItem("cutova-langue"); } catch { /* navigation privée */ }
  if (saved === "en") return;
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
