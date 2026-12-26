import { expect, test } from "vitest";
import { num, totals } from "../../src/ui/tools/invoice/totals.ts";

test("num : virgule, espaces, texte invalide", () => {
  expect([num("1 250,50"), num("1250.5"), num("abc"), num("")]).toEqual([1250.5, 1250.5, 0, 0]);
});

test("totals : taxe par taux, arrondi au centime", () => {
  expect(totals([{ label: "", qty: 3, price: 19.99, rate: 20 }, { label: "", qty: 1, price: 10, rate: 5.5 }, { label: "", qty: 1, price: 1.005, rate: 0 }]))
    .toEqual({ net: 70.98, taxes: [[5.5, 0.55], [20, 11.99]], gross: 83.52 });
  expect(totals([])).toEqual({ net: 0, taxes: [], gross: 0 });
});
