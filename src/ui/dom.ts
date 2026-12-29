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

/** Barre du haut commune aux éditeurs : état à gauche, actions à droite. */
export function editorBar(status: Node, ...actions: Node[]): HTMLElement {
  return h("div.ed-bar", {}, status, h("div.ed-actions", {}, ...actions));
}

/** Bouton de choix de fichiers, utilisable au clavier. */
export function filePicker(label: string, accept: string, onFiles: (files: File[]) => void, { multiple = false, main = false } = {}): HTMLElement {
  return h(main ? "label.ed-file.ed-file--main" : "label.ed-file", {}, label, h("input", { type: "file", accept, multiple, onchange: (e) => {
    const input = e.target as HTMLInputElement;
    const files = [...input.files!];
    input.value = "";
    if (files.length) onFiles(files);
  } }));
}

/** Zone de dépôt affichée tant qu'aucun fichier n'est ouvert. */
export function dropZone(title: string, note: string, picker: HTMLElement): HTMLElement {
  return h("div.ed-drop", {}, h("h2", {}, title), picker, h("p.ed-note", {}, note));
}
