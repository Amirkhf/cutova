import { editorBar, h, saveFile } from "../../dom.ts";
import { domToPdf, PAGE_W, paginate } from "../../../core/export/dom-to-pdf.ts";

type Row = Record<string, string>;
interface Cv {
  template: string;
  color: string;
  photo: string;
  fields: Row;
  exp: Row[];
  edu: Row[];
}

const STORAGE_KEY = "cutova-cv";
const TEMPLATES = { colonne: "Colonne", classique: "Classique", bandeau: "Bandeau", minimal: "Minimal" };
const COLORS = { "#16204a": "Bleu nuit", "#2b46e0": "Bleu", "#0b7a55": "Vert", "#c93419": "Rouge", "#6d2e6f": "Prune", "#333333": "Gris" };
const EMPTY: Cv = { template: "colonne", color: "#16204a", photo: "", fields: {}, exp: [{}], edu: [{}] };
const EXAMPLE: Cv = {
  ...EMPTY,
  fields: {
    prenom: "Camille", nom: "Martin", titre: "Chargée de clientèle", email: "camille.martin@exemple.fr", tel: "06 12 34 56 78", ville: "Lyon", lien: "linkedin.com/in/camille-martin",
    profil: "Cinq ans d'expérience dans la relation client. À l'aise au téléphone comme en boutique, j'aime résoudre les problèmes vite et bien.",
    skills: "Relation client, Vente, Excel, Gestion des litiges, Travail en équipe", langs: "Français (langue maternelle), Anglais (B2)", hobbies: "Course à pied, Photographie",
  },
  exp: [
    { a: "Chargée de clientèle", b: "Assurances Rivage, Lyon", c: "2023 à aujourd'hui", d: "Suivi de 300 clients particuliers\nTraitement des réclamations en moins de 48 h\nFormation de deux nouveaux collègues" },
    { a: "Vendeuse", b: "Maison Alba, Villeurbanne", c: "2021 à 2023", d: "Accueil et conseil en boutique\nTenue de la caisse et des stocks" },
  ],
  edu: [{ a: "BTS Négociation et digitalisation de la relation client", b: "Lycée Lamartine, Lyon", c: "2019 à 2021" }],
};

const FIELDS: [string, string, string?][] = [
  ["prenom", "Prénom"], ["nom", "Nom"], ["titre", "Métier ou poste visé", "wide"], ["email", "E-mail"], ["tel", "Téléphone"], ["ville", "Ville"], ["lien", "Lien (LinkedIn, site)"],
];
const EXP_FIELDS: [string, string, string?][] = [["a", "Poste"], ["b", "Entreprise, ville"], ["c", "Dates", "wide"], ["d", "Missions (une par ligne)", "area"]];
const EDU_FIELDS: [string, string, string?][] = [["a", "Diplôme"], ["b", "École, ville"], ["c", "Dates", "wide"]];

function load(): Cv {
  try {
    return { ...structuredClone(EMPTY), ...JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}") };
  } catch {
    return structuredClone(EMPTY);
  }
}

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
const lines = (text = "") => text.split("\n").map((s) => s.trim()).filter(Boolean);

function renderSheet(cv: Cv): HTMLElement {
  const f = cv.fields;
  const section = (title: string, ...content: (Node | false | "")[]) => (content.some(Boolean) ? [h("h2", {}, title), h("div", {}, ...content)] : []);
  const bullets = (items: string[]) => items.length > 0 && h("ul", {}, ...items.map((s) => h("li", {}, s)));
  const entries = (rows: Row[]) =>
    rows.filter((r) => r.a || r.b).map((r) => h("div.cv-item", {}, h("h3", {}, r.a ?? ""), h("p.cv-meta", {}, [r.b, r.c].filter(Boolean).join(" | ")), ...lines(r.d).map((s) => h("p", {}, s))));
  const contact = [f.email, f.tel, f.ville, f.lien].filter(Boolean);

  const sheet = h(`div.cv.cv--${cv.template}` as "div",
    { lang: "fr" },
    h("div.cv-head", {}, cv.photo ? h("img", { src: cv.photo, alt: "" }) : null, h("div", {}, h("p.cv-name", {}, [f.prenom, f.nom].filter(Boolean).join(" ") || "Votre nom"), f.titre ? h("p", {}, f.titre) : null)),
    h("div.cv-side", {}, ...section("Contact", ...contact.map((s) => h("p", {}, s))), ...section("Compétences", bullets(list(f.skills))), ...section("Langues", bullets(list(f.langs))), ...section("Centres d'intérêt", bullets(list(f.hobbies)))),
    h("div.cv-body", {}, ...section("Profil", ...lines(f.profil).map((s) => h("p", {}, s))), ...section("Expériences", ...entries(cv.exp)), ...section("Formation", ...entries(cv.edu))),
  );
  sheet.style.setProperty("--cv", cv.color);
  return sheet;
}

export function renderCvBuilder(onBack: () => void): HTMLElement {
  let cv = load();
  const form = h("form.ed-panel", { onsubmit: (e: Event) => e.preventDefault() });
  const stage = h("div.ed-stage");
  const status = h("p.ed-note", { role: "status" });
  const download = h("button.btn.btn-primary", { type: "button", onclick: () => void exportPdf() }, "Télécharger le PDF");

  function preview(): void {
    const sheet = renderSheet(cv);
    stage.replaceChildren(h("div.ed-sheet", {}, sheet));
    const pages = paginate(sheet, "h2, .cv-item");
    fit();
    let saved = true;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cv));
    } catch {
      saved = false;
    }
    status.textContent = `${pages} page${pages > 1 ? "s" : ""}. ${saved ? "Enregistré sur cet appareil uniquement." : "Non enregistré : la mémoire du navigateur est pleine ou bloquée."}`;
  }

  /** La feuille garde sa taille A4 réelle ; seul l'affichage est réduit. */
  function fit(): void {
    const holder = stage.firstElementChild as HTMLElement | null;
    const sheet = holder?.firstElementChild as HTMLElement | undefined;
    if (!holder || !sheet) return;
    const zoom = Math.min(1, (stage.clientWidth - 32) / PAGE_W);
    sheet.style.transform = `scale(${zoom})`;
    holder.style.width = `${PAGE_W * zoom}px`;
    holder.style.height = `${sheet.offsetHeight * zoom}px`;
  }

  async function exportPdf(): Promise<void> {
    download.disabled = true;
    try {
      await document.fonts.ready;
      const name = [cv.fields.prenom, cv.fields.nom].filter(Boolean).join(" ");
      const bytes = await domToPdf(stage.querySelector<HTMLElement>(".cv")!, `CV ${name}`.trim());
      saveFile(bytes as BlobPart, `${["CV", name].filter(Boolean).join(" ").replace(/[^\p{L}\d]+/gu, "-")}.pdf`, "application/pdf");
    } catch {
      status.textContent = "Le PDF n'a pas pu être créé. Vérifiez votre connexion, puis réessayez.";
    }
    download.disabled = false;
  }

  function inputs(defs: [string, string, string?][], target: Row): HTMLElement {
    return h("div.ed-grid", {}, ...defs.map(([key, label, kind]) => {
      const props = { value: target[key] ?? "", name: key, oninput: (e: Event) => { target[key] = (e.target as HTMLInputElement).value; preview(); } };
      return h(kind ? "label.ed-wide" : "label", {}, label, kind === "area" ? h("textarea", { ...props, rows: 4 }) : h("input", props));
    }));
  }

  function rows(title: string, items: Row[], defs: [string, string, string?][]): HTMLElement {
    const small = (text: string, label: string, onclick: () => void, disabled = false) => h("button.ed-small", { type: "button", onclick: () => { onclick(); refresh(); }, disabled, aria: { label } }, text);
    return h("fieldset", {}, h("legend", {}, title),
      ...items.map((row, i) => h("div.ed-row", {}, inputs(defs, row), h("div.ed-row-actions", {},
        small("↑", "Monter", () => items.splice(i - 1, 0, ...items.splice(i, 1)), i === 0),
        small("↓", "Descendre", () => items.splice(i + 1, 0, ...items.splice(i, 1)), i === items.length - 1),
        small("Supprimer", "Supprimer ce bloc", () => items.splice(i, 1))))),
      small("+ Ajouter", `Ajouter : ${title}`, () => items.push({})));
  }

  function refresh(): void {
    const choice = (values: Record<string, string>, key: "template" | "color") => Object.entries(values).map(([value, label]) => {
      const button = h(key === "color" ? "button.ed-color" : "button.ed-choice", { type: "button", title: label, onclick: () => { cv[key] = value; refresh(); }, aria: { pressed: String(cv[key] === value), label } }, key === "color" ? "" : label);
      if (key === "color") button.style.background = value;
      return button;
    });
    form.replaceChildren(
      h("fieldset", {}, h("legend", {}, "Modèle"), h("div.ed-choices", {}, ...choice(TEMPLATES, "template")), h("div.ed-choices", {}, ...choice(COLORS, "color"))),
      h("fieldset", {}, h("legend", {}, "Vous"), inputs(FIELDS, cv.fields),
        h("label.ed-file", {}, cv.photo ? "Changer la photo" : "Ajouter une photo (facultatif)", h("input", { type: "file", accept: "image/*", onchange: async (e: Event) => {
          const file = (e.target as HTMLInputElement).files?.[0];
          if (!file) return;
          try { cv.photo = await roundPhoto(file); refresh(); } catch { status.textContent = "Cette photo ne peut pas être lue. Essayez en JPG ou PNG."; }
        } })),
        cv.photo ? h("button.ed-small", { type: "button", onclick: () => { cv.photo = ""; refresh(); } }, "Retirer la photo") : null,
        inputs([["profil", "Profil (2 ou 3 phrases)", "area"]], cv.fields)),
      rows("Expériences", cv.exp, EXP_FIELDS),
      rows("Formation", cv.edu, EDU_FIELDS),
      h("fieldset", {}, h("legend", {}, "Le reste"), inputs([["skills", "Compétences (séparées par une virgule)", "area"], ["langs", "Langues", "wide"], ["hobbies", "Centres d'intérêt", "wide"]], cv.fields)),
      h("div.ed-row-actions", {},
        h("button.ed-small", { type: "button", onclick: () => replace(EXAMPLE, "Remplacer votre CV par l'exemple ?") }, "Voir un exemple"),
        h("button.ed-small", { type: "button", onclick: () => replace(EMPTY, "Effacer tout le CV ?") }, "Tout effacer")),
    );
    preview();
  }

  function replace(next: Cv, question: string): void {
    if (Object.values(cv.fields).some(Boolean) && !confirm(question)) return;
    cv = structuredClone(next);
    refresh();
  }

  const root = h("div.ed", {}, editorBar("Mon CV", onBack, download), h("main.ed-body", { id: "home-main" }, form, h("div.ed-view", { tabIndex: 0, role: "region", aria: { label: "Aperçu du CV" } }, status, stage)));
  new ResizeObserver(fit).observe(stage);
  // Les mesures (pages, zoom) demandent que l'éditeur soit déjà dans la page.
  requestAnimationFrame(() => { refresh(); void document.fonts.ready.then(preview); });
  return root;
}
