/** Aide sur place : trois petits pas, jamais une visite forcée. Disparaît pour de bon une fois finie ou fermée. */
import { tr } from "../../../i18n/tr.ts";
import { h } from "../../dom.ts";
import { button } from "./ed.ts";

const KEY = "cutova-first-steps";
const read = (): string[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? "[]") as string[]; } catch { return []; } };
type Step = "text" | "look" | "save";

export function createCoach(show: (step: Step) => void): { el: HTMLElement; done(step: Step): void } {
  const el = h("div.st-coach", { hidden: true });
  const steps: [Step, string][] = [["text", tr("Changez un texte", "Change some text")], ["look", tr("Essayez d'autres couleurs", "Try other colours")], ["save", tr("Téléchargez, c'est gratuit", "Download, it's free")]];
  const save = (list: string[]) => { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* navigation privée : l'aide reviendra */ } };
  function render(): void {
    const seen = read();
    el.hidden = seen.includes("end");
    if (el.hidden) return;
    // Le modèle est déjà choisi : on commence avec un pas de fait.
    const count = 1 + steps.filter(([id]) => seen.includes(id)).length;
    const bar = h("i");
    bar.style.width = `${(count / 4) * 100}%`;
    el.replaceChildren(h("div.st-coach-top", {}, h("strong", {}, `${tr("Vos premiers pas", "Your first steps")} ${count}/4`), button(tr("Fermer l'aide", "Close help"), "x", { onclick: () => { save([...read(), "end"]); render(); } })), h("div.st-coach-bar", {}, bar),
      h("ol", {}, h("li.is-done", {}, tr("Un modèle est prêt", "A template is ready")), ...steps.map(([id, label]) => h(seen.includes(id) ? "li.is-done" : "li", {}, seen.includes(id) ? label : h("button", { type: "button", onclick: () => show(id) }, label)))));
  }
  render();
  return { el, done(step) { const seen = read(); if (seen.includes(step) || seen.includes("end")) return; const next = [...seen, step]; if (steps.every(([id]) => next.includes(id))) next.push("end"); save(next); render(); } };
}
