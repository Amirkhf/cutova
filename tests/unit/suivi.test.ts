import { describe, expect, it } from "vitest";
import { adresse, aFaire, auj, compte, csv, ecart, echeances, lundi, migre, neuve, passe, semaine } from "../../src/front/suivi.js";

const T = "2026-12-31"; // un jeudi
const c = (o: object) => neuve({ id: "x", poste: "Libraire", boite: "Moka", ...o }, new Date(2026, 11, 31, 9, 5));
describe("suivi des candidatures", () => {
  it("date du jour : celle de l'appareil, et le changement d'heure ne décale rien", () => {
    expect(auj(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
    expect(ecart("2026-03-28", "2026-03-30")).toBe(2);
    expect([lundi(T), lundi("2026-12-28"), lundi("2027-01-03")]).toEqual(["2026-12-28", "2026-12-28", "2026-12-28"]);
  });
  it("à faire : entretien du jour, relance après dix jours, CV à envoyer", () => {
    const l = [c({ id: "a" }), c({ id: "b", etat: "attente", d: "2026-12-21" }), c({ id: "c", etat: "attente", d: "2026-12-22" }), c({ id: "d", etat: "attente", d: "2026-12-01", relance: "2026-12-30" }), c({ id: "e", etat: "entretien", rdv: T }), c({ id: "f", etat: "entretien", rdv: "2027-01-02" }), c({ id: "g", etat: "refus" })];
    expect(aFaire(l, T).map((x) => x.id)).toEqual(["e", "b", "a"]);
    expect(compte(echeances(l), T)).toBe(3); // la pastille dit la même chose que la page
    expect(JSON.stringify(echeances(l))).not.toMatch(/Libraire|Moka/);
  });
  it("bilan : cette semaine, la précédente, hier et les réponses", () => {
    const l = [c({ etat: "attente", d: "2026-12-30" }), c({ etat: "attente", d: "2026-12-30" }), c({ etat: "refus", d: "2026-12-22", rdate: "2026-12-29" }), c({ etat: "entretien", d: "2026-12-28", rdate: T, lettre: { id: "l", nom: "Lettre" } }), c({})];
    expect(semaine(l, "2026-12-28", T)).toMatchObject({ envoyees: 3, avant: 1, premiere: false, hier: 2, reponses: 2, entretiens: 1, refus: 1, avecLettre: 1 });
    expect(semaine(l, "2026-12-28", T).jours.map((x) => x.n)).toEqual([1, 0, 2, 0, 0, 0, 0]);
    expect(semaine(l, "2026-12-21", T)).toMatchObject({ envoyees: 1, reponses: 0, premiere: true });
  });
  it("réponse : l'envoi prend la date du jour, la réponse aussi", () => {
    const x = c({ d: "2026-12-20", h: "10:00" }), now = new Date(2026, 11, 31, 14, 7);
    expect(passe(x, "attente", now)).toMatchObject({ d: T, h: "14:07", rdate: "" });
    expect(passe(x, "entretien", now).rdate).toBe(T);
    expect(passe(x, "sans", now).rdate).toBe("");
  });
  it("ancien tableau : rien n'est perdu", () => {
    const n = new Date(2026, 11, 31), v = (o: object) => migre({ id: "1", poste: "Vendeur", boite: "Alba", note: "Rappeler", ...o }, n);
    expect(v({ etape: 0 })).toMatchObject({ etat: "envoyer", d: T, note: "Rappeler", boite: "Alba" });
    expect(v({ etape: 1, date: "2026-12-20" })).toMatchObject({ etat: "attente", d: "2026-12-20" });
    expect(v({ etape: 2, date: "2026-12-20", rdv: "2027-01-04" })).toMatchObject({ etat: "entretien", rdv: "2027-01-04" });
    expect([v({ etape: 3, suite: "oui" }).etat, v({ etape: 3, suite: "non" }).etat, v({ etape: 3 }).etat]).toEqual(["accepte", "refus", "attente"]);
    const deja = c({}); expect(migre(deja)).toBe(deja);
  });
  it("lien : une adresse web, ou rien", () => {
    expect(adresse("exemple.fr/offre")).toBe("https://exemple.fr/offre");
    expect([adresse("javascript:alert(1)"), adresse("bonjour"), adresse("")]).toEqual(["", "", ""]);
  });
  it("tableau : guillemets doublés, aucune formule", () => {
    const s = csv([c({ poste: '=HYPERLINK("x")', note: "a;b" })]);
    expect(s).toContain(`"'=HYPERLINK(""x"")"`);
    expect(s).toContain('"a;b"');
  });
});
