import { expect, test } from "vitest";
import { toPdfPoint } from "../../src/ui/tools/pdf-editor/pdf-export.ts";

// Page de 600 × 800 : le coin haut gauche affiché correspond à un coin différent du PDF selon la rotation.
test.each([
  [0, [0, 800]],
  [90, [0, 0]],
  [180, [600, 0]],
  [270, [600, 800]],
])("toPdfPoint : coin haut gauche, rotation %i", (rotate, expected) => {
  expect(toPdfPoint(0, 0, rotate, 600, 800)).toEqual(expected);
});
