import { expect, test, vi } from "vitest";

/** Calcul de secours pour Safari, qui n'a pas `ctx.filter`. */
test("filtres CSS : flou et couleurs lus dans l'ordre", async () => {
  vi.stubGlobal("CanvasRenderingContext2D", class {});
  const { parseFilter } = await import("../../src/front/canvas-filter.js");
  expect(parseFilter("blur(12.5px)")).toEqual({ blur: 12.5, m: null, o: [0, 0, 0] });
  expect(parseFilter("blur(4px) brightness(.75)").m).toEqual([0.75, 0, 0, 0, 0.75, 0, 0, 0, 0.75]);
  const grey = parseFilter("grayscale(1)").m!;
  expect(grey.slice(0, 3)).toEqual(grey.slice(3, 6));
  const { m, o } = parseFilter("saturate(1.5) contrast(1.08)");
  expect(m!.slice(0, 3).reduce((a: number, b: number) => a + b)).toBeCloseTo(1.08);
  expect(o[0]).toBeCloseTo(-10.2);
  expect(() => parseFilter("invert(1)")).toThrow();
});
