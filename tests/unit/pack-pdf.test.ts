/** Pack Dossier : la liste collée est comprise, chaque fichier va à sa place, le doute est laissé à la personne. */
import { describe, expect, it } from "vitest";
import { lines, optional, place, TYPES, wanted } from "../../src/front/packs/pdf-lists.js";

const list = (key: string) => lines(TYPES.find((t) => t[0] === key)![5]);
const at = (key: string, name: string, title = "", text = "") => { const l = list(key), p = place({ name, title, text }, l); return p.i < 0 ? p.why : l[p.i]; };

describe("liste des pièces", () => {
  it("nettoie une liste collée depuis un e-mail", () => {
    expect(lines("Pièces à fournir :\n\n1. Copie de la carte d’identité ;\n2) RIB\n• 3 derniers bulletins de salaire.\n- RIB\n")).toEqual(["Copie de la carte d’identité", "RIB", "3 derniers bulletins de salaire"]);
    expect(lines("Merci d’envoyer : CV, lettre de motivation, diplômes")).toEqual(["CV", "lettre de motivation", "diplômes"]);
    expect(lines("x".repeat(500) + "\n" + Array.from({ length: 80 }, (_, i) => `pièce ${i}`).join("\n"))).toHaveLength(40);
  });
  it("comprend les nombres et les pièces facultatives", () => {
    expect([wanted("3 derniers bulletins de salaire"), wanted("Deux photos"), wanted("3e trimestre"), wanted("RIB")]).toEqual([3, 2, 1, 1]);
    expect([optional("Jugement de garde, le cas échéant"), optional("Photo (facultatif)"), optional("RIB")]).toEqual([true, true, false]);
  });
  it("retrouve chaque pièce des exemples par son propre nom", () => {
    for (const [key, , , , , fr, en] of TYPES) for (const l of [lines(fr!), lines(en!)]) l.forEach((x, i) => expect(place({ name: x + ".pdf" }, l).i, `${key} : ${x}`).toBe(i));
  });
});

describe("reconnaissance", () => {
  it("par le nom", () => {
    expect(at("pret", "CNI_recto.jpg")).toBe("Pièce d’identité");
    expect(at("pret", "releve-compte-octobre.pdf")).toBe("3 derniers relevés de compte");
    expect(at("pret", "RIB.pdf")).toBe("RIB");
    expect(at("ecole", "justificatif_domicile.pdf")).toBe("Justificatif de domicile");
    expect(at("emploi", "Martin_CV_2026.pdf")).toBe("CV");
  });
  it("par le texte quand le nom ne dit rien", () => {
    expect(at("ecole", "scan0042.pdf", "Bulletin du 2e trimestre", "Collège Jean Moulin Bulletin du 2e trimestre Moyenne générale 14,2")).toBe("Bulletins scolaires de l’année");
    expect(at("pret", "doc1.pdf", "Relevé de compte", "Banque Relevé de compte Ancien solde 120,00 Relevé d’identité bancaire IBAN")).toBe("3 derniers relevés de compte");
    expect(at("pret", "document (3).pdf", "", "Société Dupont période octobre salaire de base 1 900,00 net à payer")).toBe("3 derniers bulletins de salaire");
  });
  it("laisse le doute à la personne", () => {
    expect(at("pret", "IMG_2034.jpg")).toBe("blank");
    expect(at("pret", "scan.pdf", "Recette", "Tarte aux pommes")).toBe("none");
    expect(place({ name: "carte identite.pdf" }, ["Carte d’identité de l’élève", "Carte d’identité du responsable"]).why).toBe("many");
    expect(at("pret", "RIB.pdf", "Bulletin de paie", "Bulletin de paie net à payer")).not.toBe("RIB");
  });
  it("départage grâce aux mots de la ligne et à l’année", () => {
    expect(place({ name: "carte identité responsable.pdf" }, ["Carte d’identité de l’élève", "Carte d’identité du responsable"]).i).toBe(1);
    expect(place({ name: "avis impot 2025.pdf" }, ["Avis d’imposition 2024", "Avis d’imposition 2025"]).i).toBe(1);
    expect(place({ name: "Attestation de ressources CAF.pdf" }, ["RIB", "Attestation de ressources"]).i).toBe(1);
  });
});
