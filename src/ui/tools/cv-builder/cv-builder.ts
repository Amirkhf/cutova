import "./cv-builder.css";
import { tr } from "../../../i18n/tr.ts";
import { filePicker, h } from "../../dom.ts";
import { choices, COLORS, inputs, lines, rowList, sheetEditor, type Field, type Row } from "../../editors/sheet-editor.ts";

export interface Cv {
  template: string;
  color: string;
  photo: string;
  fields: Row;
  exp: Row[];
  edu: Row[];
}

export const CV_KEY = "cutova-cv";
export const EMPTY_CV: Cv = { template: "colonne", color: "#16204a", photo: "", fields: {}, exp: [{}], edu: [{}] };
const TEMPLATES = { colonne: tr("Colonne", "Column"), classique: tr("Classique", "Classic"), bandeau: tr("Bandeau", "Banner"), minimal: tr("Minimal", "Minimal") };
const EXAMPLE: Cv = {
  ...EMPTY_CV,
  fields: {
    prenom: "Camille", nom: "Martin", titre: tr("Chargée de clientèle", "Customer success manager"), email: "camille.martin@exemple.fr", tel: "06 12 34 56 78", ville: "Lyon", lien: "linkedin.com/in/camille-martin",
    profil: tr("Cinq ans d'expérience dans la relation client. À l'aise au téléphone comme en boutique, j'aime résoudre les problèmes vite et bien.", "Five years of experience with customers. At ease on the phone and in store, I like solving problems quickly and well."),
    skills: tr("Relation client, Vente, Excel, Gestion des litiges, Travail en équipe", "Customer care, Sales, Excel, Dispute handling, Teamwork"), langs: tr("Français (langue maternelle), Anglais (B2)", "French (native), English (B2)"), hobbies: tr("Course à pied, Photographie", "Running, Photography"),
  },
  exp: [
    { a: tr("Chargée de clientèle", "Customer success manager"), b: "Assurances Rivage, Lyon", c: tr("2023 à aujourd'hui", "2023 to present"), d: tr("Suivi de 300 clients particuliers\nTraitement des réclamations en moins de 48 h\nFormation de deux nouveaux collègues", "Follow-up of 300 private customers\nComplaints handled within 48 hours\nTraining of two new colleagues") },
    { a: tr("Vendeuse", "Sales assistant"), b: "Maison Alba, Villeurbanne", c: tr("2021 à 2023", "2021 to 2023"), d: tr("Accueil et conseil en boutique\nTenue de la caisse et des stocks", "Customer welcome and advice in store\nCash desk and stock keeping") },
  ],
  edu: [{ a: tr("BTS Négociation et digitalisation de la relation client", "Two-year degree in sales and customer relations"), b: "Lycée Lamartine, Lyon", c: tr("2019 à 2021", "2019 to 2021") }],
};

const FIELDS: Field[] = [["prenom", tr("Prénom", "First name")], ["nom", tr("Nom", "Last name")], ["titre", tr("Métier ou poste visé", "Job title"), "wide"], ["email", "E-mail", "email"], ["tel", tr("Téléphone", "Phone"), "tel"], ["ville", tr("Ville", "City")], ["lien", tr("Lien (LinkedIn, site)", "Link (LinkedIn, website)")]];
const EXP: Field[] = [["a", tr("Poste", "Position")], ["b", tr("Entreprise, ville", "Company, city")], ["c", "Dates", "wide"], ["d", tr("Missions (une par ligne)", "Tasks (one per line)"), "area"]];
const EDU: Field[] = [["a", tr("Diplôme", "Degree")], ["b", tr("École, ville", "School, city")], ["c", "Dates", "wide"]];

/** Photo recadrée en rond (PNG 320 px) : même rendu à l'écran et dans le PDF. */
async function roundPhoto(file: File): Promise<string> {
  const image = await createImageBitmap(file);
  const side = Math.min(image.width, image.height);
  const canvas = h("canvas", { width: 320, height: 320 });
  const ctx = canvas.getContext("2d")!;
  ctx.arc(160, 160, 160, 0, 2 * Math.PI);
  ctx.clip();
  // Un peu plus de haut que de bas : les visages sont dans le tiers supérieur.
  ctx.drawImage(image, (image.width - side) / 2, (image.height - side) / 4, side, side, 0, 0, 320, 320);
  return canvas.toDataURL("image/png");
}

const list = (text = "") => text.split(/[,\n]/).map((s) => s.trim()).filter(Boolean);

function sheet(cv: Cv): HTMLElement {
  const f = cv.fields;
  const section = (title: string, ...content: (Node | false | "")[]) => (content.some(Boolean) ? [h("h2", {}, title), h("div", {}, ...content)] : []);
  const bullets = (items: string[]) => items.length > 0 && h("ul", {}, ...items.map((s) => h("li", {}, s)));
  const entries = (rows: Row[]) => rows.filter((r) => r.a || r.b).map((r) => h("div.cv-item", {}, h("h3", {}, r.a ?? ""), h("p.cv-meta", {}, [r.b, r.c].filter(Boolean).join(" | ")), ...lines(r.d).map((s) => h("p", {}, s))));
  const el = h(`div.cv.cv--${cv.template}` as "div", {},
    h("div.cv-head", {}, cv.photo ? h("img", { src: cv.photo, alt: "" }) : null, h("div", {}, h("p.cv-name", {}, [f.prenom, f.nom].filter(Boolean).join(" ") || tr("Votre nom", "Your name")), f.titre ? h("p", {}, f.titre) : null)),
    h("div.cv-side", {}, ...section("Contact", ...[f.email, f.tel, f.ville, f.lien].filter(Boolean).map((s) => h("p", {}, s!))), ...section(tr("Compétences", "Skills"), bullets(list(f.skills))), ...section(tr("Langues", "Languages"), bullets(list(f.langs))), ...section(tr("Centres d'intérêt", "Interests"), bullets(list(f.hobbies)))),
    h("div.cv-body", {}, ...section(tr("Profil", "Profile"), ...lines(f.profil).map((s) => h("p", {}, s))), ...section(tr("Expériences", "Experience"), ...entries(cv.exp)), ...section(tr("Formation", "Education"), ...entries(cv.edu))));
  el.style.setProperty("--cv", cv.color);
  return el;
}

export function mount(): HTMLElement {
  return sheetEditor<Cv>({
    key: CV_KEY, empty: EMPTY_CV, example: EXAMPLE, sheet, blocks: "h2, .cv-item",
    title: (cv) => ["CV", cv.fields.prenom, cv.fields.nom].filter(Boolean).join(" "),
    hasContent: (cv) => Object.values(cv.fields).some(Boolean),
    form: (tools) => {
      const { state: cv, update, refresh, notify } = tools;
      return [
        h("fieldset", {}, h("legend", {}, tr("Modèle", "Template")), choices(TEMPLATES, cv.template, (v) => { cv.template = v; refresh(); }), choices(COLORS, cv.color, (v) => { cv.color = v; refresh(); }, true)),
        h("fieldset", {}, h("legend", {}, tr("Vous", "You")), inputs(FIELDS, cv.fields, update),
          h("div.ed-row-actions", {}, filePicker(cv.photo ? tr("Changer la photo", "Change photo") : tr("Ajouter une photo", "Add a photo"), "image/*", ([file]) => void roundPhoto(file).then((photo) => { cv.photo = photo; refresh(); }, () => notify(tr("Cette photo ne peut pas être lue. Essayez en JPG ou PNG.", "This photo cannot be read. Try JPG or PNG.")))),
            cv.photo ? h("button.ed-small", { type: "button", onclick: () => { cv.photo = ""; refresh(); } }, tr("Retirer la photo", "Remove photo")) : null),
          inputs([["profil", tr("Profil (2 ou 3 phrases)", "Profile (2 or 3 sentences)"), "area"]], cv.fields, update)),
        rowList(tr("Expériences", "Experience"), cv.exp, EXP, tools, tr("Ajouter une expérience", "Add experience")),
        rowList(tr("Formation", "Education"), cv.edu, EDU, tools, tr("Ajouter une formation", "Add education")),
        h("fieldset", {}, h("legend", {}, tr("Le reste", "Everything else")), inputs([["skills", tr("Compétences (séparées par une virgule)", "Skills (separated by commas)"), "area"], ["langs", tr("Langues", "Languages"), "wide"], ["hobbies", tr("Centres d'intérêt", "Interests"), "wide"]], cv.fields, update)),
      ];
    },
  });
}
