/** CV : comparaison avec une annonce. */
import { describe, expect, it } from "vitest";
import { adTitle, matchAd, review } from "../../src/ui/tools/cv-builder/cv-match.ts";
import type { Cv } from "../../src/ui/tools/cv-builder/cv-model.ts";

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
