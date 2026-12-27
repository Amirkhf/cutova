/** CV : lecture d'un ancien CV, comparaison avec une annonce, modèles. */
import { describe, expect, it } from "vitest";
import { entries, parseCv, toLines } from "../../src/ui/tools/cv-builder/cv-import.ts";
import { adTitle, matchAd, review } from "../../src/ui/tools/cv-builder/cv-match.ts";
import { cleanLook, fontLike } from "../../src/ui/tools/cv-builder/cv-look.ts";
import type { Cv } from "../../src/ui/tools/cv-builder/cv-model.ts";

const lines = (text: string) => text.split("\n").map((t) => ({ text: t }));

describe("lecture d'un ancien CV", () => {
  it("une colonne, titres en majuscules, dates avant", () => {
    const cv = parseCv(lines(`Curriculum Vitae
MARTIN Camille
Chargée de clientèle
12 rue des Lilas, 69003 Lyon
camille.martin@exemple.fr | 06 12 34 56 78 | https://www.linkedin.com/in/camille-martin
EXPÉRIENCES PROFESSIONNELLES
Janvier 2023 - Aujourd'hui : Chargée de clientèle - Assurances Rivage
- Suivi de 300 clients
- Traitement des réclamations
2021 – 2023 : Vendeuse - Maison Alba
- Accueil et conseil
FORMATION
2021 : BTS NDRC, Lycée Lamartine
COMPÉTENCES
Vente, Excel ; Gestion des litiges
LANGUES
Anglais (B2)
CENTRES D'INTÉRÊT
Course à pied`));
    expect(cv.fields).toMatchObject({ prenom: "Camille", nom: "Martin", titre: "Chargée de clientèle", email: "camille.martin@exemple.fr", tel: "06 12 34 56 78", ville: "Lyon", lien: "linkedin.com/in/camille-martin", langs: "Anglais (B2)", hobbies: "Course à pied" });
    expect(cv.exp).toEqual([{ a: "Chargée de clientèle", b: "Assurances Rivage", c: "Janvier 2023 - Aujourd'hui", d: "Suivi de 300 clients\nTraitement des réclamations" }, { a: "Vendeuse", b: "Maison Alba", c: "2021 – 2023", d: "Accueil et conseil" }]);
    expect(cv.edu[0]).toMatchObject({ a: "BTS NDRC", b: "Lycée Lamartine", c: "2021" });
  });
  it("en anglais, titre au-dessus de la date", () => {
    const cv = parseCv(lines(`Jane Doe\nProduct manager\njane@example.com\n+44 20 7946 0958\nWork Experience\nProduct manager\nAcme Ltd\nMarch 2020 to present\n• Led a team of five\nJunior PM\nBeta Inc\n2017 - 2020\n• Wrote specs\nEducation\nBSc Physics\nLeeds\n2016\nSkills\nRoadmaps, SQL`));
    expect(cv.fields).toMatchObject({ prenom: "Jane", nom: "Doe", titre: "Product manager", skills: "Roadmaps, SQL" });
    expect(cv.exp.map((e) => [e.a, e.b, e.c])).toEqual([["Product manager", "Acme Ltd", "March 2020 to present"], ["Junior PM", "Beta Inc", "2017 - 2020"]]);
  });
  it("sans date, ne perd pas le texte", () => {
    expect(entries(["Aide à domicile", "Courses et ménage"])).toEqual([{ a: "Aide à domicile", d: "Courses et ménage" }]);
    expect(entries([])).toEqual([]);
  });
  it("ne plante sur rien", () => {
    for (const t of ["", "???", "a\nb\nc", "2020", "Compétences", "|".repeat(500), "x".repeat(20_000)]) expect(() => parseCv(lines(t))).not.toThrow();
  });
  it("nom après la première colonne, titres espacés, puces dessinées", () => {
    const at = (text: string, x: number, y: number, size = 13) => ({ text, x, y, w: text.length * 6, size, page: 1 });
    const cv = parseCv([at("C O N T A C T", 30, 100, 18), at("a@b.fr", 30, 120), at("C E N T R E S D ' I N T É R Ê T", 30, 200, 18), at("Escalade", 30, 220), at("LINA", 300, 60, 40), at("MOREL", 300, 100, 40), at("Graphiste", 300, 130, 20), at("Expérience", 300, 180, 18), at("Graphiste, Agence Bleue", 300, 200), at("2021 - 2023", 300, 215), at("Affiches", 316, 230)]);
    expect(cv.fields).toMatchObject({ prenom: "Lina", nom: "Morel", titre: "Graphiste", hobbies: "Escalade" });
    expect(cv.exp).toEqual([{ a: "Graphiste", b: "Agence Bleue", c: "2021 - 2023", d: "Affiches" }]);
    expect(cv.marks.heads.map(([, l]) => l.text)).toEqual(["CONTACT", "CENTRES D'INTÉRÊT", "Expérience"]);
  });
  it("le style importé ne garde que des valeurs sûres", () => {
    expect(cleanLook("x")).toBeUndefined();
    const look = cleanLook({ accent: "red;}", fonts: ["Comic", "Lato", 3], colors: { bg: "url(x)", h2: "#112233" }, px: { name: 9e9, text: "NaN" }, side: "haut", labels: { exp: "Parcours", pirate: "x" }, sideIds: ["skills", "skills", "x"] })!;
    expect(look).toMatchObject({ accent: "#16204a", side: "none", sideIds: ["skills"], labels: { exp: "Parcours" } });
    expect(look.fonts[1]).toBe("Lato");
    expect([look.colors.bg, look.colors.h2, look.px.name, look.px.text]).toEqual(["#ffffff", "#112233", 90, 14]);
    expect(fontLike("ABCDEF+ArialMT")).toBe("Arimo");
    expect(fontLike("BCDEFG+Calibri-Bold")).toBe("Carlito");
    expect(fontLike("Montserrat-SemiBold")).toBe("Montserrat");
  });
  it("deux colonnes d'un PDF se lisent l'une après l'autre", () => {
    const p = (text: string, x: number, y: number, w = text.length * 5, size = 10) => ({ text, x, y, w, size });
    const got = toLines([p("Camille Martin", 40, 30, 200, 24), p("Contact", 40, 80), p("Expériences", 220, 80), p("a@b.fr", 40, 95), p("Vendeuse chez Alba", 220, 95), p("2021", 520, 95), p("Lyon", 40, 110), p("Accueil des clients", 220, 110)]).map((l) => l.text);
    expect(got).toEqual(["Camille Martin", "Contact", "a@b.fr", "Lyon", "Expériences", "Vendeuse chez Alba | 2021", "Accueil des clients"]);
  });
});

const CV: Cv = { template: "clair", color: "#16204a", photo: "", fields: { titre: "Vendeuse", skills: "Vente, Excel, Encaissement", email: "a@b.fr", tel: "0612345678" }, exp: [{ a: "Vendeuse", b: "Alba", c: "2022", d: "Conseil à 40 clients par jour" }], edu: [] };

describe("comparaison avec une annonce", () => {
  const ad = "Conseiller de vente H/F - CDI\nNous cherchons une personne à l'aise avec Excel et Salesforce. Relation client, encaissement, gestion des stocks. Anglais courant. Le merchandising est un plus. Merchandising vitrine.";
  it("trouve les mots présents et absents", () => {
    const m = Object.fromEntries(matchAd(ad, CV).map((x) => [x.term, x.found]));
    expect(m).toMatchObject({ excel: true, encaissement: true, vente: true, salesforce: false, anglais: false, "gestion des stocks": false, merchandising: false });
  });
  it("ne propose pas de mots vides", () => {
    expect(matchAd(ad, CV).map((x) => x.term).join(" ")).not.toMatch(/\b(nous|avec|une|est|cherchons|personne à)\b/);
  });
  it("lit le titre de l'annonce", () => {
    expect(adTitle(ad)).toBe("Conseiller de vente");
    expect(adTitle("")).toBe("");
  });
  it("vérifie les points de base", () => {
    const failed = review(CV, 1).filter(([ok]) => !ok).map(([, id]) => id);
    expect(failed).toEqual(["profile", "skills"]);
    expect(review(CV, 3).find(([, id]) => id === "length")![0]).toBe(false);
  });
});
