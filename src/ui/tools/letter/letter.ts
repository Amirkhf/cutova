import "./letter.css";
import { isFrench, tr } from "../../../i18n/tr.ts";
import { h } from "../../dom.ts";
import { choices, COLORS, inputs, lines, loadState, sheetEditor, type Row } from "../../editors/sheet-editor.ts";
import { CV_KEY, EMPTY_CV } from "../cv-builder/cv-model.ts";

interface Letter {
  color: string;
  fields: Row;
}

const today = () => new Date().toLocaleDateString(isFrench ? "fr-FR" : "en-GB", { day: "numeric", month: "long", year: "numeric" });

function blank(): Letter {
  const cv = loadState(CV_KEY, EMPTY_CV);
  const { prenom = "", nom = "", email = "", tel = "", ville = "" } = cv.fields;
  return { color: cv.color, fields: { nom: [prenom, nom].filter(Boolean).join(" "), contact: [email, tel, ville].filter(Boolean).join("\n"), date: `${ville ? `${ville}, ` : ""}${tr("le ", "")}${today()}`, formule: tr("Madame, Monsieur,", "Dear Hiring Manager,"), fin: tr("Je vous prie d'agréer, Madame, Monsieur, l'expression de mes salutations distinguées.", "Yours faithfully,") } };
}

const EXAMPLE = (): Letter => {
  const letter = blank();
  Object.assign(letter.fields, {
    nom: letter.fields.nom || "Camille Martin", contact: letter.fields.contact || "camille.martin@exemple.fr\n06 12 34 56 78\nLyon",
    dest: tr("Librairie des Quais\nService recrutement\n12 quai de Saône\n69002 Lyon", "Quayside Books\nRecruitment team\n12 River Street\nLyon"),
    objet: tr("Candidature au poste de vendeuse en librairie", "Application for the bookshop assistant position"),
    vous: tr("Votre librairie organise chaque mois des rencontres avec des auteurs de la région. J'y suis venue plusieurs fois, et cette façon de faire vivre la lecture dans le quartier me donne envie de rejoindre votre équipe.", "Every month your bookshop hosts meetings with local authors. I have attended several of them, and this way of bringing reading to life in the neighbourhood makes me want to join your team."),
    moi: tr("Pendant deux ans chez Maison Alba, j'ai accueilli et conseillé les clients, tenu la caisse et suivi les stocks. J'ai appris à écouter avant de proposer, et à rester efficace les jours d'affluence.", "For two years at Maison Alba I welcomed and advised customers, ran the cash desk and tracked stock. I learned to listen before suggesting, and to stay efficient on busy days."),
    nous: tr("Je serais heureuse de vous rencontrer pour parler de vos besoins. Je suis disponible dès le mois prochain.", "I would be glad to meet you and talk about what you need. I am available from next month."),
  });
  return letter;
};

function sheet({ color, fields: f }: Letter): HTMLElement {
  const block = (cls: string, text?: string) => h(`div.${cls}` as "div", {}, ...lines(text).map((s) => h("p", {}, s)));
  const hint = (value: string | undefined, text: string) => lines(value || text).map((s) => h("p", {}, s));
  const el = h("div.letter", {},
    h("div.letter-from", {}, h("p.letter-name", {}, f.nom || tr("Votre nom", "Your name")), ...lines(f.contact).map((s) => h("p", {}, s))),
    h("div.letter-to", {}, ...lines(f.dest || tr("Entreprise\nAdresse", "Company\nAddress")).map((s) => h("p", {}, s)), block("letter-date", f.date)),
    h("p.letter-object", {}, `${tr("Objet :", "Subject:")} ${f.objet || "…"}`),
    h("div.letter-text", {}, h("p", {}, f.formule ?? ""), ...hint(f.vous, tr("[Pourquoi cette entreprise]", "[Why this company]")), ...hint(f.moi, tr("[Ce que vous apportez]", "[What you bring]")), ...hint(f.nous, tr("[Proposition de rendez-vous]", "[Proposal to meet]")), h("p", {}, f.fin ?? ""), h("p.letter-sign", {}, f.nom ?? "")));
  el.style.setProperty("--cv", color);
  return el;
}

export function mount(): HTMLElement {
  return sheetEditor<Letter>({
    key: "cutova-letter", kind: "letter", empty: blank(), example: EXAMPLE(), sheet, blocks: ".letter-text p",
    title: (l) => `${tr("Lettre de motivation", "Cover letter")} ${l.fields.nom ?? ""}`.trim(),
    hasContent: (l) => !!(l.fields.vous || l.fields.moi || l.fields.objet),
    form: ({ state: l, update, refresh }) => [
      h("fieldset", {}, h("legend", {}, tr("Couleur", "Colour")), choices(COLORS, l.color, (v) => { l.color = v; refresh(); }, true)),
      h("fieldset", {}, h("legend", {}, tr("Vous", "You")), inputs([["nom", tr("Prénom et nom", "Full name"), "wide"], ["contact", tr("Coordonnées (une par ligne)", "Contact details (one per line)"), "area"]], l.fields, update)),
      h("fieldset", {}, h("legend", {}, tr("Destinataire", "Recipient")), inputs([["dest", tr("Entreprise et adresse", "Company and address"), "area"], ["date", tr("Lieu et date", "Place and date"), "wide"], ["objet", tr("Objet", "Subject"), "wide"]], l.fields, update)),
      h("fieldset", {}, h("legend", {}, tr("Votre lettre", "Your letter")), inputs([
        ["formule", tr("Formule d'appel", "Greeting"), "wide"],
        ["vous", tr("1. Pourquoi cette entreprise ?", "1. Why this company?"), "area", tr("Un fait précis qui vous plaît chez eux", "One specific thing you like about them")],
        ["moi", tr("2. Qu'apportez-vous ?", "2. What do you bring?"), "area", tr("Une expérience et un résultat concret", "One experience and a concrete result")],
        ["nous", tr("3. Que proposez-vous ?", "3. What do you suggest?"), "area", tr("Un rendez-vous, votre disponibilité", "A meeting, your availability")],
        ["fin", tr("Formule de politesse", "Closing"), "area"]], l.fields, update)),
    ],
  });
}
