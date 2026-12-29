import { expect, test, vi } from "vitest";
vi.stubGlobal("location", { pathname: "/fr/" });
const { hit, reformat, resize, snap } = await import("../../src/ui/tools/design-maker/scene.ts");
const { blankDesign, element } = await import("../../src/ui/tools/design-maker/templates.ts");

const page = () => ({ ...blankDesign("square"), els: [element("rect", { id: "a", x: 540, y: 540, w: 200, h: 100 })] });

test("resize : le côté opposé ne bouge pas, même tourné", () => {
  const [el] = page().els;
  expect(resize(el, 1, 0, 740, 540, 5)).toMatchObject({ w: 300, h: 100, x: 590, y: 540 });
  const turned = resize({ ...el, r: 90 }, 1, 0, 540, 740, 5);
  expect(turned.w).toBeCloseTo(300);
  expect(turned.x).toBeCloseTo(540);
  expect(turned.y).toBeCloseTo(590);
});

test("hit : tient compte de la rotation et de l'ordre", () => {
  const design = page();
  expect(hit(design, 630, 540)?.id).toBe("a");
  design.els[0].r = 90;
  expect(hit(design, 630, 540)).toBeNull();
  expect(hit(design, 540, 630)?.id).toBe("a");
});

test("snap : accroche au centre de la page", () => {
  const design = page();
  Object.assign(design.els[0], { x: 536, y: 300 });
  expect(snap(design.els[0], design, 7)).toEqual({ dx: 4, dy: 0, guides: [{ x: 540 }] });
});

test("reformat : contenu centré, fond pleine page conservé", () => {
  const design = page();
  design.els.unshift(element("rect", { x: 540, y: 540, w: 1080, h: 1080 }));
  const story = reformat(design, "story", 1080, 1920);
  expect(story.els[0]).toMatchObject({ w: 1080, h: 1920 });
  expect(story.els[1]).toMatchObject({ x: 540, y: 960, w: 200 });
});

const { bounds, numberOf, strokeBox } = await import("../../src/ui/tools/design-maker/scene.ts");
test("cadre droit d'éléments tournés", () => {
  const b = bounds([element("rect", { x: 100, y: 100, w: 80, h: 20, r: 90 })]);
  expect([b.x, b.y, Math.round(b.w), Math.round(b.h)]).toEqual([100, 100, 20, 80]);
});
test("un trait à la main garde sa place et ses proportions", () => {
  expect(strokeBox([10, 20, 60, 20, 110, 70])).toEqual({ x: 60, y: 45, w: 100, h: 50, pts: [0, 0, 0.5, 0, 1, 1] });
});
test("valeurs d'un graphique écrites à la française", () => {
  expect(["12", "1 250,5 €", "abc", "-4"].map(numberOf)).toEqual([12, 1250.5, 0, 0]);
});
