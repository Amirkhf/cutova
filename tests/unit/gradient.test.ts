import { expect, test, vi } from "vitest";

vi.mock("../../src/front/core.js", () => ({ h: null, t: null, I: null, ibtn: null, range: null, seg: null }));
const { css, ends, fromFabric, toFabric } = await import("../../src/front/gradient.js");
vi.stubGlobal("fabric", { Gradient: class { constructor(o: object) { Object.assign(this, o); } } });

test("direction : les couleurs du bout tombent sur les bords ou dans les coins", () => {
  expect(ends(0)).toEqual({ x1: 0, y1: 0.5, x2: 1, y2: 0.5 });
  expect(ends(90)).toEqual({ x1: 0.5, y1: 0, x2: 0.5, y2: 1 });
  expect(ends(45)).toEqual({ x1: 0, y1: 0, x2: 1, y2: 1 });
});

test("un dégradé posé puis relu garde couleurs, places, direction et forme", () => {
  for (const a of [0, 45, 90, 135, 200, 355]) expect(fromFabric(toFabric({ c: ["#ff0000", "#0000ff"], a }, 1080, 1350))).toEqual({ c: ["#ff0000", "#0000ff"], at: [0, 1], a });
  const round = { c: ["#ff0000", "#00ff00", "#0000ff00"], at: [0, 0.3, 1], a: 0, r: [0.5, 0.5, 0.71] };
  expect(fromFabric(toFabric(round))).toEqual(round);
});

test("anciens fonds écrits en pixels : relus en diagonale ; le reste n'est pas pris pour un dégradé", () => {
  const old = { type: "linear", gradientUnits: "pixels", coords: { x1: 0, y1: 0, x2: 1080, y2: 1920 }, colorStops: [{ offset: 0, color: "#ff0000" }, { offset: 1, color: "#0000ff" }] };
  expect(fromFabric(old, 1080, 1920)!.a).toBe(45);
  expect(fromFabric("#ff0000")).toBeNull();
  expect(fromFabric(null)).toBeNull();
});

test("aperçu CSS : même direction que le dessin", () => {
  expect(css({ c: ["#ff0000", "#0000ff"], a: 90 })).toBe("linear-gradient(180deg,#ff0000 0%,#0000ff 100%)");
});
