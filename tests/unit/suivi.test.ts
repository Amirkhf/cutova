import { describe, expect, it } from "vitest";
import { auj, csv, ecart, statut } from "../../src/front/suivi.js";

const c = (o: object) => ({ poste: "Libraire", boite: "", etape: 0, date: "", rdv: "", suite: "", lien: "", note: "", ...o });
describe("suivi des candidatures", () => {
  it("relance dix jours après l'envoi, puis dix jours après la dernière relance", () => {
    expect(statut(c({ etape: 1, date: "2026-12-25" }), "2026-12-30")!.mot[0]).toBe("Relance dans 5 jours");
    expect(statut(c({ etape: 1, date: "2026-12-25" }), "2027-01-04")).toMatchObject({ fort: true, mot: ["À relancer", "Follow up"] });
    expect(statut(c({ etape: 1, date: "2026-12-25", relance: "2027-01-04" }), "2027-01-05")!.mot[0]).toBe("Relance dans 9 jours");
  });
  it("le changement d'heure ne décale pas les jours", () => expect(ecart("2026-03-28", "2026-03-30")).toBe(2));
  it("entretien : passé, aujourd'hui, demain, plus tard", () => {
    const e = (rdv: string) => statut(c({ etape: 2, rdv }), "2026-12-30")!.mot[0];
    expect([e("2026-12-29"), e("2026-12-30"), e("2026-12-31"), e("2027-01-03")]).toEqual(["Entretien passé", "Aujourd’hui", "Demain", "Dans 4 jours"]);
  });
  it("date du jour : celle de l'appareil", () => expect(auj(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05"));
  it("tableau : guillemets doublés, aucune formule", () => {
    const s = csv([c({ poste: '=HYPERLINK("x")', note: "a;b" })]);
    expect(s).toContain(`"'=HYPERLINK(""x"")"`);
    expect(s).toContain('"a;b"');
  });
});
