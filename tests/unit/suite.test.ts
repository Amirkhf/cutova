import { expect, test } from "vitest";
import { TOOLS } from "../../src/catalog.ts";
// @ts-expect-error module du front, sans types
import { choices } from "../../src/front/suite-list.js";

const PDF = "application/pdf";
test("la suite dépend de ce que l'on vient de faire", () => {
  expect(choices({ from: "cover-letter", type: PDF, size: 1e6 })[0]).toBe("sign-pdf");
  expect(choices({ from: "resume-builder", type: PDF, size: 1e6 })[0]).toBe("merge-pdf");
  expect(choices({ from: "remove-background", type: "image/png", size: 1e6 })[0]).toBe("add-text-to-photo");
});
test("un fichier léger n'est pas à compresser, un fichier lourd l'est d'abord", () => {
  expect(choices({ from: "invoice-generator", type: PDF, size: 5e4 })).not.toContain("compress-pdf");
  expect(choices({ from: "invoice-generator", type: PDF, size: 9e6 })[0]).toBe("compress-pdf");
});
test("ni l'outil quitté, ni ceux déjà passés, ni un outil inutile", () => {
  expect(choices({ from: "sign-pdf", type: PDF, size: 1e6, via: ["write-document", "compress-pdf"] })).toEqual(["protect-pdf", "merge-pdf"]);
  expect(choices({ from: "merge-pdf", type: PDF, size: 1e6, pages: 1 })).not.toContain("organize-pdf");
  expect(choices({ from: "protect-pdf", type: PDF, size: 1e6 })).toEqual([]);
  for (const type of ["image/gif", "audio/mpeg", "text/plain"]) expect(choices({ from: "x", type, size: 1e6 })).toEqual([]);
});
test("plusieurs fichiers : seulement les outils qui les prennent ensemble", () => {
  expect(choices({ from: "compress-image", type: "image/jpeg", size: 1e6, count: 3 })).toEqual(["jpg-to-pdf"]);
  expect(choices({ from: "split-pdf", type: PDF, size: 1e6, count: 3 })).toEqual(["merge-pdf"]);
});
test("chaque outil proposé existe", () => {
  const known = TOOLS.map((t) => t.en.slug);
  for (const from of known) for (const type of [PDF, "image/png", "video/mp4"]) for (const s of choices({ from, type, size: 1e6 })) expect(known).toContain(s);
});
