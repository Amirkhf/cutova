import { expect, test, vi } from "vitest";
vi.stubGlobal("location", { pathname: "/fr/" });
vi.stubGlobal("addEventListener", () => undefined);
const { adjustPixels } = await import("../../src/ui/tools/design-maker/filters.ts");
const { contrast, luminance, PALETTES, paletteMap } = await import("../../src/ui/tools/design-maker/styles.ts");
const { settled, secondsOf } = await import("../../src/ui/tools/design-maker/scene.ts");
const { blankDesign, element } = await import("../../src/ui/tools/design-maker/templates.ts");
const { clipAt, slotAt, splitAt, totalOf } = await import("../../src/ui/tools/montage/timeline.ts");

test("filtres : noir et blanc sans couleur, pixels transparents intacts", () => {
  const data = new Uint8ClampedArray([200, 40, 90, 255, 10, 20, 30, 0]);
  adjustPixels(data, { color: -1 });
  expect(data[0]).toBe(data[1]);
  expect(data[1]).toBe(data[2]);
  expect([...data.slice(4)]).toEqual([10, 20, 30, 0]);
});
test("palettes : texte foncé sur fond clair reste lisible dans chaque palette", () => {
  for (const [name, list] of PALETTES) {
    const map = paletteMap(["#17255c", "#ffffff", "#2546eb"], list);
    expect(contrast(luminance(map.get("#17255c")!), luminance(map.get("#ffffff")!)), name).toBeGreaterThan(7);
  }
});
test("durée d'une page : les animations ont le temps de finir", () => {
  const page = blankDesign("square");
  expect([settled(page), secondsOf(page)]).toEqual([0, 4]);
  page.els = Array.from({ length: 20 }, () => element("rect", { anim: "pop" }));
  expect(secondsOf(page)).toBeGreaterThan(settled(page) + 1.9);
});
test("montage : durée, plan à l'écran, coupe et ordre", () => {
  const clips = [{ id: "a", from: 0, to: 4, speed: 2 }, { id: "b", from: 1, to: 4, speed: 1 }];
  expect(totalOf(clips)).toBe(5);
  expect(clipAt(clips, 2.5)).toMatchObject({ index: 1, start: 2 });
  const cut = splitAt(clips, 1, "c");
  expect(cut.map((c) => [c.id, c.from, c.to])).toEqual([["a", 0, 2], ["c", 2, 4], ["b", 1, 4]]);
  expect(totalOf(cut)).toBe(5);
  expect(splitAt(clips, 0.01, "x")).toBe(clips);
  expect([slotAt(clips, 0.2), slotAt(clips, 1.5), slotAt(clips, 9)]).toEqual([0, 1, 2]);
});
