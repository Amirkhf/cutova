import { expect, test, vi } from "vitest";
// @ts-expect-error — en-têtes partagés avec vite.config.ts.
import { cloudflareHeadersFile, securityHeaders } from "../../security-headers.mjs";

// Le module regarde si le navigateur sait filtrer : ici, comme Safari, non.
vi.stubGlobal("CanvasRenderingContext2D", class {});
// @ts-ignore — modules JS du nouveau front.
const { at, filtre, len, mouvement, startOf, taille, total } = await import("../../src/front/video/dessin.js");
// @ts-ignore
const { parseFilter } = await import("../../src/front/canvas-filter.js");

const D = { clips: [{ id: "a", a: 0, b: 4, sp: 2 }, { id: "b", a: 1, b: 4, sp: 1 }] };
test("durées, début d'un plan et plan à l'écran", () => {
  expect([len(D.clips[0]), total(D), startOf(D, D.clips[1])]).toEqual([2, 5, 2]);
  expect(at(D, 2.5)).toMatchObject({ i: 1, l: 0.5, x: 2 });
  expect(at(D, 99)).toMatchObject({ i: 1, l: 3 });
  expect(at({ clips: [] }, 0)).toBeNull();
});
test("tailles d'export paires dans les quatre formats", () => {
  expect([taille("9:16", 1080), taille("16:9", 720), taille("1:1", 2160), taille("4:5", 1080)]).toEqual([[1080, 1920], [1280, 720], [2160, 2160], [1080, 1350]]);
});
test("tous les filtres se calculent aussi sans filtre du navigateur (Safari)", () => {
  for (const fx of ["", "vif", "chaud", "froid", "nb", "drame", "retro", "clair", "doux", "nuit"]) { const f = filtre({ fx, adj: { lum: -20, con: 10, sat: -100 } }); expect(() => parseFilter(f)).not.toThrow(); }
});
test("un objet est entier au milieu de son temps, caché au début", () => {
  const o = { a: 1, e: 5, in: "monte", out: "fondu", loop: "" };
  expect(mouvement(o, 3)).toMatchObject({ o: 1, x: 0, y: 0, s: 1 });
  expect(mouvement(o, 1).o).toBe(0);
});
test("micro et caméra permis sur le montage vidéo seulement", () => {
  expect(securityHeaders(null, { path: "/fr/outils/montage-video/" })["Permissions-Policy"]).toContain("camera=(self), microphone=(self)");
  expect(securityHeaders()["Permissions-Policy"]).toContain("camera=(), microphone=()");
  expect(cloudflareHeadersFile()).toContain("/tools/video-editor/\n");
});
