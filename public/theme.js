/* Apparence posée avant l'affichage : clair ou sombre, contraste, animations. Toujours clair à l'arrivée ; seul le choix de la personne (menu du compte ou « Accessibilité ») le change. */
(() => {
  const root = document.documentElement;
  const night = matchMedia("(prefers-color-scheme: dark)"), still = matchMedia("(prefers-reduced-motion: reduce)");
  const apply = () => {
    let mode = null, more = {};
    try { mode = localStorage.getItem("cutova-mode"); more = JSON.parse(localStorage.getItem("cutova-reglages")) || {}; } catch { /* navigation privée */ }
    const dark = mode === "dark" || (mode === "auto" && night.matches);
    root.dataset.theme = dark ? "dark" : "light";
    root.dataset.contrast = more.contrast === true ? "more" : "normal";
    root.dataset.motion = more.motion === "reduce" || (more.motion !== "full" && still.matches) ? "reduce" : "full";
    // Volet du menu gardé ouvert (src/front/chrome.js) : la page laisse sa place dès l'affichage.
    try { const v = localStorage.getItem("cutova-volet"); if (/^[0-4]$/.test(v ?? "") && !root.dataset.volet) root.dataset.volet = v; } catch { /* navigation privée */ }
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#131113" : "#fefefb");
  };
  apply();
  addEventListener("DOMContentLoaded", apply);
  for (const name of ["storage", "cutova-mode"]) addEventListener(name, apply);
  for (const query of [night, still]) query.addEventListener?.("change", apply);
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
