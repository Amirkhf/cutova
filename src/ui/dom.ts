type Child = Node | string | null | undefined | false;

/** Crée un élément : `h("button.btn", { onclick, title }, "OK")`. Le texte n'est jamais lu comme du HTML. */
export function h<K extends keyof HTMLElementTagNameMap>(
  selector: K | `${K}.${string}`,
  props: Partial<Omit<HTMLElementTagNameMap[K], "style">> & { aria?: Record<string, string> } = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const [tag, ...classes] = selector.split(".");
  const el = document.createElement(tag) as HTMLElementTagNameMap[K];
  if (classes.length) el.className = classes.join(" ");
  const { aria, ...rest } = props;
  Object.assign(el, rest);
  for (const [k, v] of Object.entries(aria ?? {})) el.setAttribute(`aria-${k}`, v);
  el.append(...children.filter((c): c is Node | string => !!c));
  return el;
}

/** Propose un fichier au téléchargement. */
export function saveFile(data: BlobPart, name: string, type: string): void {
  const a = h("a", { href: URL.createObjectURL(new Blob([data], { type })), download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}

/** Barre du haut commune aux éditeurs. */
export function editorBar(title: string, onBack: () => void, ...actions: Node[]): HTMLElement {
  return h("header.ed-bar", {}, h("button.ed-back", { type: "button", onclick: onBack }, "← Accueil"), h("h1.ed-title", {}, title), h("div.ed-actions", {}, ...actions));
}
