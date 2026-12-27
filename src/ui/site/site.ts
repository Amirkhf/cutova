import { INDEX, searchTools, toolPath, TOOLS, type Lang, type Tool } from "../../catalog.ts";
import { h } from "../dom.ts";
import { siteText } from "./views.ts";

export type OpenTool = (tool: Tool, file?: File) => void;

const kindOf = (file: File): Tool["accepts"] => (file.type === "application/pdf" || /\.pdf$/i.test(file.name) ? "pdf" : file.type.startsWith("video/") ? "video" : file.type.startsWith("image/") || /\.(heic|heif)$/i.test(file.name) ? "image" : undefined);

/** « Que faire avec ce fichier ? » : les outils qui acceptent ce type, le fichier est déjà chargé à l'ouverture. */
function askTool(file: File, lang: Lang, open: OpenTool): void {
  const kind = kindOf(file);
  const tools = TOOLS.filter((tool) => tool.accepts === kind && kind);
  const fr = lang === "fr";
  const close = () => dialog.remove();
  const dialog = h("dialog.ask", { onclose: close, onclick: (e) => { if (e.target === dialog) close(); }, aria: { labelledby: "ask-title" } },
    h("h2", { id: "ask-title" }, tools.length ? (fr ? "Que voulez-vous faire ?" : "What do you want to do?") : fr ? "Ce type de fichier n'est pas pris en charge" : "This file type is not supported"),
    h("p", {}, tools.length ? file.name : fr ? "Essayez une image, un PDF ou une vidéo." : "Try an image, a PDF or a video."),
    h("ul", {}, ...tools.map((tool) => h("li", {}, h("button", { type: "button", onclick: () => { close(); open(tool, file); } }, tool[lang].name)))),
    h("button.btn.btn-secondary", { type: "button", onclick: close }, fr ? "Fermer" : "Close"));
  document.body.append(dialog);
  dialog.showModal();
}

/** Projets de l'éditeur de design gardés sur cet appareil : on les reprend depuis l'accueil. */
async function showRecent(lang: Lang): Promise<void> {
  const { allDocs } = await import("../tools/design-maker/store.ts");
  const docs = (await allDocs()).slice(0, 6);
  if (!docs.length) return;
  const fr = lang === "fr";
  const link = (d: (typeof docs)[number]) => {
    const tool = TOOLS.find((x) => x.app === "design" && x.mode === d.pages[0]?.format) ?? TOOLS.find((x) => x.app === "design")!;
    return h("li", {}, h("a", { href: `${toolPath(tool, lang)}?doc=${encodeURIComponent(d.id)}` }, h("img", { src: d.thumb ? URL.createObjectURL(d.thumb) : "", alt: "" }), h("strong", {}, d.name || (fr ? "Sans titre" : "Untitled")), h("span", {}, tool[lang].name)));
  };
  document.querySelector(".h-hero")?.after(h("section.h-group.h-recent", { aria: { labelledby: "recent-title" } }, h("h2", { id: "recent-title" }, fr ? "Reprendre un projet" : "Pick up where you left off"), h("ul", {}, ...docs.map(link))));
}

export function initHome(lang: Lang, open: OpenTool): void {
  void showRecent(lang).catch(() => undefined);
  const form = document.querySelector<HTMLFormElement>(".h-search")!;
  const input = form.querySelector<HTMLInputElement>("#q")!;
  const results = form.querySelector<HTMLElement>(".h-results")!;
  const show = () => {
    const found = searchTools(input.value, lang).slice(0, 6);
    const empty = input.value.trim().length > 1 && !found.length;
    results.replaceChildren(...(found.length ? [h("ul", {}, ...found.map((tool) => h("li", {}, h("a", { href: toolPath(tool, lang) }, h("strong", {}, tool[lang].name), h("span", {}, tool[lang].desc)))))] : empty ? [h("p", {}, siteText(lang).noResult)] : []));
  };
  input.addEventListener("input", show);
  // Flèches : parcourir les résultats ; Entrée dans le champ : ouvrir le premier.
  form.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { results.replaceChildren(); input.focus(); return; }
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const stops = [input, ...results.querySelectorAll<HTMLElement>("a")];
    const next = stops[stops.indexOf(document.activeElement as HTMLInputElement) + (e.key === "ArrowDown" ? 1 : -1)];
    if (next) { e.preventDefault(); next.focus(); }
  });
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const first = searchTools(input.value, lang)[0];
    if (first) location.assign(toolPath(first, lang));
    else if (!input.value.trim()) location.assign(INDEX[lang]);
    else show();
  });
  form.querySelector<HTMLInputElement>("input[type=file]")!.addEventListener("change", (e) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (file) askTool(file, lang, open);
    (e.target as HTMLInputElement).value = "";
  });
  window.addEventListener("dragover", (e) => { if (e.dataTransfer?.types.includes("Files")) { e.preventDefault(); document.body.classList.add("is-dropping"); } });
  window.addEventListener("dragleave", (e) => { if (!e.relatedTarget) document.body.classList.remove("is-dropping"); });
  window.addEventListener("drop", (e) => {
    document.body.classList.remove("is-dropping");
    const file = e.dataTransfer?.files[0];
    if (file && document.querySelector(".h-hero")) { e.preventDefault(); askTool(file, lang, open); }
  });
  document.addEventListener("click", (e) => { if (!form.contains(e.target as Node)) results.replaceChildren(); });
}

/** Page « Tous les outils » : la recherche filtre la grille sur place. */
export function initIndex(lang: Lang): void {
  const input = document.querySelector<HTMLInputElement>("#q")!;
  const count = document.querySelector<HTMLElement>(".h-count")!;
  const filter = () => {
    const query = input.value.trim();
    const found = new Set(searchTools(query, lang).map((tool) => tool.id));
    const active = query.length > 1;
    document.querySelectorAll<HTMLElement>(".t-index .h-group").forEach((group) => {
      const cards = [...group.querySelectorAll<HTMLElement>("[data-tool]")];
      for (const el of cards) el.parentElement!.hidden = active && !found.has(el.dataset.tool!);
      group.hidden = cards.every((el) => el.parentElement!.hidden);
    });
    count.textContent = !active ? "" : found.size ? `${found.size} ${lang === "fr" ? "outils" : "tools"}` : siteText(lang).noResult;
  };
  input.value = new URLSearchParams(location.search).get("q") ?? "";
  input.addEventListener("input", filter);
  input.form!.addEventListener("submit", (e) => e.preventDefault());
  filter();
}
