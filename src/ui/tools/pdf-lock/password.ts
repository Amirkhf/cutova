import { MIN_PASSWORD, newPassword, strength } from "../../../core/pdf/lock.ts";
import { tr } from "../../../i18n/tr.ts";
import { h } from "../../dom.ts";
import "./pdf-lock.css";

export interface PasswordField { el: HTMLElement; input: HTMLInputElement; ok(): boolean }

/** Choix d'un mot de passe : œil, proposition toute faite, copie, et avis honnête sur sa solidité. */
export function passwordField(changed: () => void = () => undefined): PasswordField {
  const input = h("input", { type: "password", autocomplete: "new-password", spellcheck: false, maxLength: 120, aria: { label: tr("Mot de passe du fichier", "File password") } });
  const eye = h("button.ed-small", { type: "button", onclick: () => show(input.type === "password") });
  const copy = h("button.ed-small", { type: "button", hidden: true, onclick: () => void navigator.clipboard.writeText(input.value).then(() => { copy.textContent = tr("Copié", "Copied"); }, () => show(true)) }, tr("Copier", "Copy"));
  const meter = h("meter", { min: 0, max: 3, low: 2, high: 3, optimum: 3, aria: { hidden: "true" } });
  const advice = h("p.ed-note", { role: "status" });
  const show = (on: boolean) => { input.type = on ? "text" : "password"; eye.textContent = on ? tr("Cacher", "Hide") : tr("Voir", "Show"); };
  const update = () => {
    const level = strength(input.value);
    meter.value = input.value ? Math.max(0.3, level) : 0;
    copy.hidden = !input.value;
    copy.textContent = tr("Copier", "Copy");
    advice.textContent = !input.value ? tr(`Au moins ${MIN_PASSWORD} caractères.`, `At least ${MIN_PASSWORD} characters.`) : [
      tr(`Trop court : il faut au moins ${MIN_PASSWORD} caractères.`, `Too short: use at least ${MIN_PASSWORD} characters.`),
      tr("Facile à deviner. Évitez une date, un prénom ou une suite de chiffres.", "Easy to guess. Avoid a date, a first name or a run of digits."),
      tr("Correct. Plus long, il serait plus solide.", "Fair. A longer one would be stronger."), tr("Solide.", "Strong.")][level];
  };
  input.addEventListener("input", () => { update(); changed(); });
  show(false);
  update();
  return { input, ok: () => strength(input.value) > 0, el: h("div.pl-password", {}, h("div.pl-row", {}, input, eye, copy), meter, advice,
    h("button.ed-small", { type: "button", onclick: () => { input.value = newPassword(); show(true); update(); changed(); } }, tr("Proposer un mot de passe solide", "Suggest a strong password"))) };
}

export const REMINDER = tr("Envoyez le mot de passe autrement que le fichier : par SMS ou de vive voix, pas dans le même e-mail. Notez-le aussi : si vous le perdez, personne ne pourra rouvrir le fichier, même pas nous.", "Send the password separately from the file: by text or in person, not in the same email. Write it down too: if you lose it, nobody can open the file again, not even us.");

/** Petite fenêtre : demande un mot de passe avant un téléchargement. Rend null si la personne renonce. */
export function askPassword(): Promise<string | null> {
  return new Promise((done) => {
    const go = h("button.btn.btn-primary", { type: "submit" as const, disabled: true }, tr("Télécharger le PDF protégé", "Download protected PDF"));
    const field = passwordField(() => { go.disabled = !field.ok(); });
    let answer: string | null = null;
    const dialog = h("dialog.pl-dialog", { aria: { labelledby: "pl-title" }, onclose: () => { dialog.remove(); done(answer); } },
      h("form", { onsubmit: (e: Event) => { e.preventDefault(); answer = field.input.value; dialog.close(); } }, h("h2", { id: "pl-title" }, tr("Protéger par mot de passe", "Protect with a password")), field.el, h("p.ed-note", {}, REMINDER),
        h("div.pl-row", {}, go, h("button.btn.btn-secondary", { type: "button" as const, onclick: () => dialog.close() }, tr("Annuler", "Cancel")))));
    document.body.append(dialog);
    dialog.showModal();
    field.input.focus();
  });
}
