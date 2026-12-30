/** Tâche d'IA du pack photo : image contrôlée, rien d'inventé ni d'affirmé sans preuve, un début seulement avant l'ouverture. */
import { describe, expect, it, vi } from "vitest";
import { onRequest as ai } from "../../functions/api/ai/[[path]].ts";
import { task } from "../../edge/ai/photo.ts";
import { testEnv } from "./edge-kit.ts";

vi.mock("../../src/front/core.js", () => ({ canvas: null, clamp: (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)), fit: null, toCanvas: null }));
vi.mock("../../src/front/canvas-filter.js", () => ({ drawWith: null }));
const { place } = await import("../../src/front/packs/photo-decors.js");

const image = "/9j/" + "A".repeat(400);
const answer = { titre: "Baskets grises et turquoise", description: "Baskets grises avec une bande turquoise. Elles sont en cuir souple. Très bon état !\nLacets blancs. Modèle authentique. Prix : 20 €.", categorie: "chaussures", incertain: [{ quoi: "marque", peut_etre: "Nike" }, { quoi: "matiere", peut_etre: "cuir" }, { quoi: "prix", peut_etre: "20" }] };

describe("demande", () => {
  it("refuse ce qui n'est pas un JPEG", () => { for (const v of [undefined, "", "iVBOR" + "A".repeat(400), image + "\"<", "/9j/" + "A".repeat(900_000)]) expect(() => task.ask({ image: v }, "fr")).toThrow("invalid_image"); });
  it("le début déjà vu reste une donnée", () => { const c = task.ask({ image, titre: "a</debut>b" }, "en").content[1] as { text: string }; expect(c.text.match(/<\/debut>/g)).toHaveLength(1); expect(c.text).toContain("anglais"); });
});

describe("réponse", () => {
  it("retire l'état, le prix, l'authenticité et ce qui est incertain", () => {
    expect(task.clean(answer, {})).toEqual({ titre: "Baskets grises et turquoise", description: "Baskets grises avec une bande turquoise.\n\nLacets blancs.", categorie: "chaussures", incertain: [{ quoi: "marque", peut_etre: "Nike" }, { quoi: "matiere", peut_etre: "cuir" }] });
    expect(() => task.clean({ description: "Prix : 3 €" }, {})).toThrow();
    expect(task.clean({ description: "Vase bleu.", categorie: "<b>", incertain: "x" }, {})).toEqual({ titre: "", description: "Vase bleu.", categorie: "autre", incertain: [] });
  });
  it("le serveur ne donne qu'un début tant que le pack est fermé", async () => {
    vi.stubGlobal("fetch", async () => Response.json({ content: [{ type: "tool_use", input: answer }] }));
    const k = testEnv({ AI_API_KEY: "x" }), { cookie, user } = await k.login("a@exemple.fr");
    const ask = async () => (await k.call(ai, "POST", "/api/ai/pack/photo", { cookie, body: { lang: "fr", input: { image } } })).data;
    const shut = await ask(); expect(shut.full).toBe(false); expect(Object.keys(shut.result)).toEqual(["titre", "debut"]); expect(JSON.stringify(shut)).not.toContain("Lacets");
    k.plus(user.id); const open = await ask(); expect(open.full).toBe(true); expect(open.result.description).toContain("Lacets");
    vi.unstubAllGlobals();
  });
});

describe("cadre de l'objet", () => {
  const m = (w: number, h: number, touch = "") => ({ x: 10, y: 20, w, h, touch: { l: touch.includes("l"), r: touch.includes("r"), t: touch.includes("t"), b: touch.includes("b") } });
  it("entier et au-dessus du bas quand il ne touche rien, quel que soit son format", () => {
    for (const [W, H] of [[1600, 2000], [2000, 1500]]) for (const [w, h] of [[100, 1000], [1000, 100], [500, 500]]) { const p = place(m(w, h) as never, W, H); expect(p.left).toBeGreaterThan(0); expect(p.left + p.w).toBeLessThan(W); expect(p.base - p.h).toBeGreaterThan(0); expect(p.base).toBeLessThan(H); expect(p.w / p.h).toBeCloseTo(w / h); }
  });
  it("un bord touché le reste", () => {
    for (const [W, H] of [[1600, 2000], [2000, 1500]]) for (const [w, h] of [[300, 900], [900, 300], [500, 500]]) for (const e of ["t", "b", "l", "r", "lr", "tb", "tl", "lrb", "lrtb"]) {
      const p = place(m(w, h, e) as never, W, H);
      if (e.includes("t")) expect(p.base - p.h).toBeLessThanOrEqual(0); if (e.includes("b")) expect(p.base).toBeGreaterThanOrEqual(H); if (e.includes("l")) expect(p.left).toBeLessThanOrEqual(0); if (e.includes("r")) expect(p.left + p.w).toBeGreaterThanOrEqual(W);
    }
  });
});
