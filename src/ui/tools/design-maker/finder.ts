/** « Que voulez-vous faire ? » : une seule recherche pour les actions, les modèles, les éléments et les autres outils (Ctrl K). */
import { searchTools, toolPath } from "../../../catalog.ts";
import { isFrench, tr } from "../../../i18n/tr.ts";
import { h } from "../../dom.ts";
import { button, type Ed } from "./ed.ts";
import { icon, type IconName } from "../../editors/icons.ts";
import { loadLibrary, matches } from "./panels.ts";

export interface Action { name: string; keys: string; icon: IconName; run: () => void }

export function openFinder(ed: Ed, actions: Action[]): void {
  const input = h("input", { type: "search", placeholder: tr("Exemple : ajouter un titre, sapin, PDF…", "Example: add a title, tree, PDF…"), aria: { label: tr("Que voulez-vous faire ?", "What do you want to do?") }, oninput: () => void fill() });
  const list = h("div.st-found");
  const row = (name: string, image: IconName, run: () => void, note = "") => h("button.st-hit", { type: "button", onclick: () => { dialog.close(); run(); } }, icon(image) as unknown as Node, h("span", {}, name), note ? h("small", {}, note) : null);
  const fill = async () => {
    const query = input.value.trim();
    const found = query ? actions.filter((a) => matches(`${a.name} ${a.keys}`, query)) : actions.slice(0, 7);
    const nodes: Node[] = found.slice(0, 7).map((a) => row(a.name, a.icon, a.run));
    // Les actions s'affichent tout de suite : taper vite puis Entrée lance toujours le bon résultat.
    list.replaceChildren(...nodes);
    if (query.length > 1) {
      const lib = await loadLibrary().catch(() => null);
      if (input.value.trim() !== query) return;
      const elements = lib ? [...Object.values(lib.stickers).flat(), ...lib.icons].filter(([k]) => matches(k, query)).length : 0;
      if (elements) nodes.push(row(`${tr("Voir les éléments", "Show elements")} « ${query} »`, "shapes", () => ed.showTab("elements", query), String(elements)));
      nodes.push(...searchTools(query, isFrench ? "fr" : "en").filter((x) => x.app !== "design").slice(0, 3).map((x) => row(x[isFrench ? "fr" : "en"].name, "squares-four", () => window.open(toolPath(x, isFrench ? "fr" : "en"), "_blank"), tr("nouvel onglet", "new tab"))));
    }
    const at = [...list.children].indexOf(document.activeElement!);
    list.replaceChildren(...(nodes.length ? nodes : [h("p.st-small", {}, tr("Rien trouvé. Essayez un mot plus simple.", "Nothing found. Try a simpler word."))]));
    if (at >= 0) (list.children[at] as HTMLElement).focus();
  };
  const dialog = h("dialog.st-finder", {
    aria: { label: tr("Recherche", "Search") }, onclose: () => dialog.remove(), onclick: (e) => { if (e.target === dialog) dialog.close(); },
    onkeydown: (e) => {
      e.stopPropagation();
      // Échap ferme tout de suite, même s'il reste du texte.
      if (e.key === "Escape") { e.preventDefault(); dialog.close(); return; }
      const items = [input, ...list.querySelectorAll<HTMLElement>("button")];
      const i = items.indexOf(document.activeElement as HTMLInputElement);
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); items[(i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length].focus(); }
      if (e.key === "Enter" && document.activeElement === input) { e.preventDefault(); list.querySelector<HTMLElement>("button")?.click(); }
    },
  }, h("div.st-finder-top", {}, icon("magnifying-glass") as unknown as Node, input, button(tr("Fermer", "Close"), "x", { onclick: () => dialog.close() })), list);
  // Dans l'éditeur, pour rester visible en plein écran.
  ed.pop.close();
  ed.root.append(dialog);
  dialog.showModal();
  input.focus();
  void fill();
}
