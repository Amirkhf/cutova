import { api, me, type ApiError } from "../../../core/cloud/api.ts";
import { isFrench, tr } from "../../../i18n/tr.ts";
import { needPlus, signIn } from "../../cloud/account.ts";
import { h } from "../../dom.ts";
import { button, title } from "../../editors/studio.ts";
import { list, type Cv } from "./cv-model.ts";
import { adTitle, matchAd, review, type Check } from "./cv-match.ts";

interface Tools { cv: () => Cv; pages: () => number; update: () => void; refresh: () => void; say: (m: string) => void }
/** Proposition de l'IA : jamais appliquée sans l'accord de la personne. */
interface Proposal { titre: string; profil: string; skills: string[]; exp: { i: number; d: string }[]; unsure: string[] }

let ad = "";
let proposal: Proposal | null = null;

const CHECKS: Record<Check[1], [string, string]> = {
  contact: [tr("E-mail et téléphone indiqués", "Email and phone given"), tr("Ajoutez votre e-mail et votre téléphone.", "Add your email and phone.")],
  title: [tr("Poste visé indiqué", "Target job given"), tr("Écrivez le poste visé, comme dans l'annonce.", "Write the job title, as in the ad.")],
  dates: [tr("Chaque expérience a ses dates", "Every job has dates"), tr("Ajoutez les dates à chaque expérience.", "Add dates to every job.")],
  profile: [tr("Profil rédigé", "Profile written"), tr("Écrivez deux ou trois phrases de profil.", "Write a two or three sentence profile.")],
  tasks: [tr("Missions décrites", "Tasks described"), tr("Décrivez vos missions pour chaque expérience.", "Describe your tasks for every job.")],
  numbers: [tr("Des résultats chiffrés", "Results with figures"), tr("Ajoutez un chiffre vrai : clients suivis, durée, quantité.", "Add a true figure: customers, duration, quantity.")],
  skills: [tr("Compétences listées", "Skills listed"), tr("Listez au moins quatre compétences.", "List at least four skills.")],
  length: [tr("Une ou deux pages", "One or two pages"), tr("Votre CV dépasse deux pages : raccourcissez-le.", "Your resume is over two pages: shorten it.")],
};

export function adPanel(t: Tools): Node[] {
  const result = h("div.cv-ad", { aria: { live: "polite" } });
  const field = h("textarea", { rows: 9, value: ad, placeholder: tr("Collez ici tout le texte de l'annonce", "Paste the whole job ad here"), oninput: () => { ad = field.value; proposal = null; draw(); }, aria: { label: tr("Texte de l'annonce", "Job ad text") } });

  const addSkill = (term: string) => { const f = t.cv().fields; f.skills = [...list(f.skills), term[0].toUpperCase() + term.slice(1)].join(", "); t.update(); draw(); };

  function draw(): void {
    const cv = t.cv();
    const nodes: (Node | null)[] = [];
    if (ad.trim().length > 60) {
      const match = matchAd(ad, cv);
      const missing = match.filter((m) => !m.found);
      const found = match.length - missing.length;
      const job = adTitle(ad);
      nodes.push(
        h("p.cv-score", {}, h("strong", {}, `${found} / ${match.length}`), tr(" mots importants de l'annonce sont dans votre CV.", " key words of the ad are in your resume.")),
        job && job.toLowerCase() !== (cv.fields.titre ?? "").toLowerCase() ? h("div.cv-tip", {}, h("p", {}, tr("Titre de l'annonce : ", "Title in the ad: "), h("strong", {}, job)), button(tr("L'utiliser comme titre du CV", "Use it as my resume title"), null, { onclick: () => { cv.fields.titre = job; t.update(); draw(); } })) : null,
        missing.length ? title(tr("Il manque dans votre CV", "Missing from your resume")) : null,
        missing.length ? h("p.st-small", {}, tr("Ajoutez seulement ce que vous savez vraiment faire. On vous posera la question en entretien.", "Only add what you can really do. You will be asked about it in the interview.")) : null,
        missing.length ? h("div.st-chips", {}, ...missing.map((m) => button(m.term, "plus", { text: true, onclick: () => addSkill(m.term), k: `kw-${m.term}` }))) : null,
        found ? title(tr("Déjà présents", "Already there")) : null,
        found ? h("p.cv-have", {}, match.filter((m) => m.found).map((m) => m.term).join(", ")) : null,
        aiBox(),
      );
    }
    nodes.push(title(tr("Ce que lisent les logiciels de tri", "What screening software reads")), h("ul.cv-checks", {}, ...review(cv, t.pages()).map(([ok, id]) => h(ok ? "li.is-ok" : "li" as "li", {}, CHECKS[id][ok ? 0 : 1]))));
    result.replaceChildren(...nodes.filter((n): n is Node => !!n));
  }

  /* ── Rédaction par l'IA (formule Plus) ─────────────────────────────── */
  const note = h("p.st-small", { role: "status" });
  function aiBox(): HTMLElement {
    if (proposal) return proposalBox(proposal);
    const go = button(tr("Réécrire mon CV pour cette annonce", "Rewrite my resume for this ad"), "sparkle", { text: true, cls: "st-key", onclick: () => void ask(go) });
    return h("div.cv-ai", {}, h("strong", {}, tr("Laisser l'IA le faire", "Let AI do it")), h("p.st-small", {}, tr("Elle reformule votre titre, votre profil et vos missions avec les mots de l'annonce. Elle n'invente ni diplôme, ni employeur, ni date, et vous relisez tout avant.", "It rewrites your title, profile and tasks using the words of the ad. It never invents a degree, employer or date, and you review everything first.")), go, note, h("p.st-small", {}, tr("Au clic, le texte du CV et l'annonce sont envoyés à notre service d'IA. Votre nom, vos coordonnées et votre photo ne partent pas.", "When you click, your resume text and the ad are sent to our AI service. Your name, contact details and photo are not.")));
  }
  async function ask(go: HTMLButtonElement): Promise<void> {
    const account = await me();
    if (!account && !(await signIn(tr("Connectez-vous pour utiliser la réécriture par IA.", "Sign in to use the AI rewrite.")))) return;
    go.disabled = true;
    note.textContent = tr("Réécriture en cours, environ 20 secondes…", "Rewriting, about 20 seconds…");
    const { fields, exp, edu, projects } = t.cv();
    try {
      proposal = await api<Proposal>("/ai/cv", { method: "POST", body: { ad: ad.slice(0, 12_000), lang: isFrench ? "fr" : "en", cv: { titre: fields.titre ?? "", profil: fields.profil ?? "", skills: fields.skills ?? "", langs: fields.langs ?? "", certs: fields.certs ?? "", exp, edu, projects: projects ?? [] } } });
      note.textContent = "";
      draw();
    } catch (error) {
      const { code } = error as ApiError;
      go.disabled = false;
      note.textContent = "";
      if (code === "plan_required") { void needPlus(tr("La réécriture par IA fait partie du Pass Cutova.", "The AI rewrite is part of the Cutova Pass.")); return; }
      note.textContent = code === "ai_not_configured" || code === "no_server" ? tr("La réécriture par IA n'est pas encore ouverte. La comparaison ci-dessus fonctionne déjà.", "The AI rewrite is not open yet. The comparison above already works.")
        : code === "ai_quota" ? tr("Vous avez utilisé toutes vos réécritures du mois.", "You have used all your rewrites this month.")
          : tr("La réécriture n'a pas abouti. Votre CV n'a pas changé. Réessayez dans un instant.", "The rewrite did not work. Your resume has not changed. Try again in a moment.");
    }
  }
  function proposalBox(p: Proposal): HTMLElement {
    const cv = t.cv();
    const parts: { label: string; before: string; after: string; apply: () => void }[] = [
      { label: tr("Titre", "Title"), before: cv.fields.titre ?? "", after: p.titre, apply: () => { cv.fields.titre = p.titre; } },
      { label: tr("Profil", "Profile"), before: cv.fields.profil ?? "", after: p.profil, apply: () => { cv.fields.profil = p.profil; } },
      { label: tr("Compétences", "Skills"), before: cv.fields.skills ?? "", after: p.skills.join(", "), apply: () => { cv.fields.skills = p.skills.join(", "); } },
      ...p.exp.filter((e) => cv.exp[e.i]).map((e) => ({ label: cv.exp[e.i].a || tr("Expérience", "Job"), before: cv.exp[e.i].d ?? "", after: e.d, apply: () => { cv.exp[e.i].d = e.d; } })),
    ].filter((x) => x.after && x.after !== x.before);
    const boxes = parts.map((x) => h("input", { type: "checkbox", checked: true, aria: { label: `${tr("Garder", "Keep")} : ${x.label}` } }));
    return h("div.cv-ai", {}, h("strong", {}, tr("Proposition de l'IA", "AI suggestion")), h("p.st-small", {}, tr("Décochez ce que vous ne voulez pas.", "Untick what you do not want.")),
      p.unsure.length ? h("p.cv-warn", {}, `${tr("À vérifier, absent de votre CV :", "Check, not in your resume:")} ${p.unsure.join(", ")}`) : null,
      ...parts.map((x, i) => h("label.cv-change", {}, h("span", {}, boxes[i], h("strong", {}, x.label)), x.before ? h("del", {}, x.before) : null, h("ins", {}, x.after))),
      h("div.st-chips", {}, button(tr("Appliquer", "Apply"), "check", { text: true, cls: "st-key", onclick: () => { parts.forEach((x, i) => { if (boxes[i].checked) x.apply(); }); proposal = null; t.refresh(); t.say(tr("Modifications appliquées. « Annuler » les retire.", "Changes applied. Undo removes them.")); } }), button(tr("Tout refuser", "Discard"), null, { onclick: () => { proposal = null; draw(); } })));
  }

  draw();
  return [h("h2", {}, tr("Adapter à une annonce", "Match a job ad")), h("p.st-small", {}, tr("Collez l'annonce : on compare ses mots avec ceux de votre CV, sur votre appareil.", "Paste the ad: its words are compared with your resume, on your device.")), field, result];
}
