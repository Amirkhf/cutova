import "./home.css";
import "../result/result.css";
import "../editor/editor.css";
import { getDictionary, resolveLocale } from "../../i18n/index.ts";
import type { MountOptions } from "../../main.ts";
import { inferenceEngine } from "../../core/inference/engine-client.ts";
import { h } from "../dom.ts";
import { renderEditor } from "../editor/editor.ts";
import { renderUploadCard, type UploadCardHandle } from "./upload-card.ts";

/** Détourage : carte d'envoi, puis éditeur de résultat. */
export function mount({ locale, file }: MountOptions): HTMLElement {
  const dict = getDictionary(resolveLocale(locale));
  // Le modèle se télécharge pendant que la page est lue ; appel répété sans effet.
  inferenceEngine.preload().catch(() => undefined);
  const main = h("div.home-main");
  let card: UploadCardHandle;
  const start = () => {
    card = renderUploadCard({ dict, initialFile: null, onFileAccepted: () => undefined });
    const editor = renderEditor({ dict, onNewImage: () => { card.destroy(); editor.destroy(); start(); } });
    main.replaceChildren(card.element, editor.element);
  };
  start();
  if (file) {
    // Même chemin qu'un choix dans la carte : vérification du fichier comprise.
    requestAnimationFrame(() => {
      const input = main.querySelector<HTMLInputElement>('.upload-card input[type="file"]')!;
      const data = new DataTransfer();
      data.items.add(file);
      input.files = data.files;
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });
  }
  return main;
}
