import { describe, expect, it } from "vitest";
import { adresse, auj, bilan, classer, commun, compte, csv, cvId, ecart, echeances, lundi, migre, neuve, passe, vueDe } from "../../src/front/suivi.js";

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
    expect(compte(echeances(l), T)).toBe(3);
    expect(JSON.stringify(echeances(l))).not.toMatch(/Libraire|Moka/);
    expect(l.map(vueDe)).toEqual(["preparer", "envoyees", "envoyees", "envoyees", "entretiens", "entretiens", "refus"]);
  });
  it("résultats : jour, semaine, mois et année, comparés à la période d'avant", () => {
    const l = [c({ etat: "attente", d: T, h: "09:10" }), c({ etat: "attente", d: "2026-12-30", h: "21:00" }), c({ etat: "refus", d: "2026-12-22", rdate: "2026-12-29", ent: "2026-12-24" }), c({ etat: "entretien", d: "2026-12-28", rdate: T }), c({ etat: "sans", d: "2026-11-30" }), c({})];
    expect(bilan(l, "jour", T)).toMatchObject({ envoyees: 1, avant: 1, entretiens: 1, refus: 0 });
    expect(bilan(l, "jour", T).barres.find((x) => x[0] === 9)).toEqual([9, 1]);
    const s = bilan(l, "semaine", T); expect(s).toMatchObject({ envoyees: 3, avant: 1, entretiens: 1, refus: 1, attente: 2 });
    expect(s.barres.map((x) => x[1])).toEqual([1, 0, 1, 1, 0, 0, 0]);
    const m = bilan(l, "mois", T); expect(m).toMatchObject({ envoyees: 4, avant: 1, entretiens: 2 }); // l'entretien compte encore après un refus
    expect(m.barres).toEqual([["1-7", 0], ["8-14", 0], ["15-21", 0], ["22-28", 2], ["29-31", 2]]);
    expect(bilan([], "mois", "2027-02-10").barres.length).toBe(4);
    expect(bilan(l, "annee", T).barres.map((x) => x[1])).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 4]);
    expect(bilan(l, "semaine", T).journal[0]).toMatchObject({ d: T, quoi: "entretien" });
    expect(bilan(l, "mois", "2027-01-05")).toMatchObject({ envoyees: 0, avant: 4 });
  });
  it("offres : seulement ce que l'offre et le CV ont en commun", () => {
    const o = (id: string, ad: string, comp: string[] = [], date = T) => ({ id, poste: "Offre", ad, comp, date });
    expect(commun(o("1", "Requêtes SQL. Du C++ et du java", ["Utiliser Excel", "SQL"]), ["sql", "C", "C++", "Java", "Accueil"])).toEqual({ oui: ["sql", "C++", "Java"], demandes: [{ k: "Utiliser Excel", ok: false }, { k: "SQL", ok: true }] });
    expect(commun(o("1", "javascript"), ["Java"]).oui).toEqual([]);
    expect(classer([o("a", "rien"), o("b", "SQL et Python"), o("c", "SQL"), o("d", "SQL")], ["SQL", "Python"], ["d"]).map((x) => x.id)).toEqual(["b", "c", "a"]);
    expect(cvId("1b4e28ba-2fa1-11d2-883f-0016d3cca427")).toBe("o1b4e28ba2fa111");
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
