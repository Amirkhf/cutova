import { expect, it } from "vitest";
import { lireDate, lireNombre, sansVide, sommes } from "../../src/front/cv/calculs.js";
import { safeState } from "../../src/front/safe-state.js";

it("nombres écrits sur la page : français, anglais, invalides", () => {
  expect(["1 250,50 €", "1250.5", "1.250,50", "20 %", "abc", ""].map((x) => lireNombre(x, 0))).toEqual([1250.5, 1250.5, 1250.5, 20, null, null]);
  expect(lireNombre("£1,250.50", 1)).toBe(1250.5);
});
it("dates : seulement celles qui existent", () => {
  expect(["31/12/2026", "1.2.2027", "31/02/2026", "demain"].map((x) => lireDate(x))).toEqual(["2026-12-31", "2027-02-01", null, null]);
});
it("totaux : remise avant la taxe, acompte déduit", () => {
  expect(sommes({ vat: true, disc: 10, paid: 50, rows: [{ q: 2, p: 100, v: 20 }, { q: 1, p: 100, v: 5.5 }] })).toMatchObject({ ht: 300, rem: 30, tv: [[5.5, 90, 4.95], [20, 180, 36]].sort(), ttc: 310.95, paid: 50, left: 260.95 });
});
it("projet partagé : réglages de la lettre et de la facture nettoyés", () => {
  const s = safeState("cover-letter", { tpl: "x;y", hf: "../x", mv: { band: { "p:lbl.subj": { c: "red" }, "x{}": {} } }, lbl: { subj: "Sujet ", "a b": "x", inv: { a: 1 } } }, (x: string) => x);
  expect(s).toMatchObject({ own: true, tpl: "band", hf: "", mv: { band: { "p:lbl.subj": {} } }, lbl: { subj: "Sujet ", inv: "" } });
  expect(safeState("invoice-generator", { tpl: "azur", els: [{ k: "img", ref: "https://pirate.example/x.png" }] }, (x: string) => x)).toMatchObject({ tpl: "azur", els: [] });
});
it("blocs vides : retirés du PDF, les colonnes et les cellules restent", () => {
  expect(sansVide({ content: ["", { text: "", margin: [0, 9, 0, 0] }, { stack: ["", "a", null] }, { columns: [null, { text: "" }] }, { table: { body: [["", "b"]] } }] })).toEqual({ content: [{ stack: [], margin: [0, 9, 0, 0] }, { stack: ["a"] }, { columns: [null, { text: "" }] }, { table: { body: [["", "b"]] } }] });
});
