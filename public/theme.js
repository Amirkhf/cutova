/* Mode clair ou sombre, posé avant l'affichage pour éviter un éclair blanc. Choix gardé sur l'appareil ; sans choix, on suit le système. */
(() => {
  const root = document.documentElement;
  const system = matchMedia("(prefers-color-scheme: dark)");
  const saved = () => { try { return localStorage.getItem("cutova-theme"); } catch { return null; } };
  const apply = () => {
    const dark = (saved() ?? (system.matches ? "dark" : "light")) === "dark";
    root.dataset.theme = dark ? "dark" : "light";
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#0f1424" : "#ffffff");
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
