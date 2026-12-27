import { createZip } from "../../../core/export/zip.ts";
import { lockPdf, pdfState, unlockPdf } from "../../../core/pdf/lock.ts";
import { tr } from "../../../i18n/tr.ts";
import type { MountOptions } from "../../../main.ts";
import { dropZone, filePicker, h, saveFile } from "../../dom.ts";
import { imageToPdf } from "../pdf-editor/pdf-export.ts";
import { passwordField, REMINDER } from "./password.ts";

interface Item { name: string; bytes: Uint8Array }

/** Mettre ou retirer le mot de passe d'un ou plusieurs PDF. Tout se passe dans le navigateur. */
export function mount({ mode, file: firstFile }: MountOptions): HTMLElement {
  const lock = mode !== "unlock";
  const root = h("div.pl");
  let items: Item[] = [];
  let busy = false;
  const status = h("p.pl-status", { role: "status" });
  const go = h("button.btn.btn-primary", { type: "submit" }, lock ? tr("Protéger et télécharger", "Protect and download") : tr("Retirer le mot de passe", "Remove password"));
  const ready = () => { go.disabled = busy || !items.length || !(lock ? field.ok() : field.input.value); };
  const field = lock ? passwordField(() => ready()) : (() => { const input = h("input", { type: "password", autocomplete: "off", maxLength: 120, aria: { label: tr("Mot de passe actuel", "Current password") }, oninput: () => ready() }); return { input, el: input as HTMLElement, ok: () => !!input.value }; })();

  async function add(files: File[]): Promise<void> {
    const refused: string[] = [];
    for (const file of files) {
      const image = lock && file.type.startsWith("image/");
      const bytes = image ? await imageToPdf(file).catch(() => null) : new Uint8Array(await file.arrayBuffer());
      const state = bytes ? (await pdfState(bytes)).state : "broken";
      if (bytes && state === (lock ? "free" : "locked")) items.push({ name: file.name.replace(/\.[^.]+$/, ""), bytes });
      else refused.push(`${file.name} : ${state === "locked" ? tr("déjà protégé par un mot de passe", "already protected by a password") : state === "free" ? tr("s'ouvre déjà sans mot de passe", "already opens without a password") : tr("ce fichier n'est pas un PDF lisible. Pour un fichier Word, enregistrez-le d'abord en PDF", "not a readable PDF. For a Word file, save it as PDF first")}.`);
    }
    render();
    status.textContent = refused.join(" ");
  }

  async function run(): Promise<void> {
    const password = field.input.value;
    busy = true;
    ready();
    status.textContent = lock ? tr("Chiffrement…", "Encrypting…") : tr("Ouverture…", "Opening…");
    // Laisse le message s'afficher avant le calcul.
    await new Promise((next) => setTimeout(next, 30));
    try {
      if (!lock) for (const item of items) if ((await pdfState(item.bytes, password)).state !== "free") { status.textContent = `${item.name} : ${tr("mot de passe incorrect.", "wrong password.")}`; field.input.select(); return; }
      const out: { name: string; data: Uint8Array }[] = [];
      for (const [i, item] of items.entries()) {
        const name = `${item.name}-${lock ? tr("protege", "protected") : tr("ouvert", "unlocked")}`;
        out.push({ name: `${out.some((o) => o.name === `${name}.pdf`) ? `${name}-${i + 1}` : name}.pdf`, data: lock ? await lockPdf(item.bytes, password) : await unlockPdf(item.bytes, password) });
      }
      if (out.length === 1) saveFile(out[0].data as BlobPart, out[0].name, "application/pdf");
      else saveFile(createZip(out) as BlobPart, lock ? tr("pdf-proteges.zip", "protected-pdfs.zip") : tr("pdf-ouverts.zip", "unlocked-pdfs.zip"), "application/zip");
      status.textContent = lock ? tr("C'est fait. Nous avons vérifié : le fichier refuse de s'ouvrir sans le mot de passe. L'original, sur votre appareil, n'est pas protégé.", "Done. We checked: the file refuses to open without the password. The original on your device is not protected.") : tr("C'est fait. Le nouveau fichier s'ouvre sans mot de passe.", "Done. The new file opens without a password.");
    } catch (error) {
      console.error(error);
      status.textContent = tr("Cette action a échoué. Votre fichier n'a pas changé.", "This action failed. Your file has not changed.");
    } finally { busy = false; ready(); }
  }

  const picker = (label: string, main = false) => filePicker(label, lock ? "application/pdf,.pdf,image/*" : "application/pdf,.pdf", (files) => void add(files), { multiple: true, main });
  function render(): void {
    if (!items.length) {
      root.replaceChildren(dropZone(lock ? tr("Déposez le fichier à protéger", "Drop the file to protect") : tr("Déposez le PDF verrouillé", "Drop the locked PDF"), lock ? tr("PDF ou photo d'un document. Rien n'est envoyé.", "PDF or photo of a document. Nothing is uploaded.") : tr("Il faut connaître son mot de passe.", "You need to know its password."), picker(tr("Choisir un fichier", "Choose a file"), true)), status);
      return;
    }
    root.replaceChildren(h("form.pl-card", { onsubmit: (e: Event) => { e.preventDefault(); void run(); } },
      h("ul.pl-files", {}, ...items.map((item) => h("li", {}, h("span", {}, item.name), h("button.ed-small", { type: "button", aria: { label: `${tr("Retirer", "Remove")} ${item.name}` }, onclick: () => { items = items.filter((x) => x !== item); status.textContent = ""; render(); } }, "✕")))),
      picker(tr("+ Ajouter un fichier", "+ Add a file")),
      h("h2", {}, lock ? tr("Choisissez un mot de passe", "Choose a password") : tr("Entrez le mot de passe", "Enter the password")), field.el, lock ? h("p.ed-note", {}, REMINDER) : null, go, status));
    ready();
  }
  root.addEventListener("dragover", (e) => { if (e.dataTransfer?.types.includes("Files")) e.preventDefault(); });
  root.addEventListener("drop", (e) => { if (e.dataTransfer?.files.length) { e.preventDefault(); void add([...e.dataTransfer.files]); } });
  render();
  if (firstFile) void add([firstFile]);
  return root;
}
