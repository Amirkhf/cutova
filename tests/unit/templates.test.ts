import { existsSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LIST, match, ofType, STYLES, thumb, TYPES, words } from "../../src/front/templates/list.js";
import { TOTAL } from "../../src/front/templates/page-url.js";
import { FAMILIES, familyHtml } from "../../src/front/templates/family.js";
import { templatesHtml } from "../../src/front/templates/page.js";
import { TOOLS } from "../../src/catalog.ts";

type Model = { id: string; type: string; types: string[]; n: string[]; st: string[] };
const list = LIST as Model[];
const types = Object.keys(TYPES) as (keyof typeof TYPES)[];
const find = (q: string) => list.filter((m) => match(words(m), q)).map((m) => `${m.type}/${m.id}`);

describe("modèles", () => {
  it("chaque modèle a un nom, un style connu et une adresse unique", () => {
    expect(list).toHaveLength(TOTAL);
    expect(new Set(list.map((m) => `${m.type}/${m.id}`)).size).toBe(TOTAL);
    for (const m of list) {
      expect(m.n.every(Boolean), m.id).toBe(true);
      expect(m.st.length > 0 && m.st.every((s) => s in STYLES), m.id).toBe(true);
    }
  });

  it("chaque modèle a ses miniatures en français et en anglais, sans fichier en trop", () => {
    const wanted = [...types.filter((k) => !("as" in TYPES[k])).flatMap((k) => ofType(k).map((m: Model) => [k, m.id])), ...ofType("post").map((m: Model) => ["carre", m.id])];
    for (const [L, dir] of ["fr", "en"].entries()) {
      for (const [k, id] of wanted) expect(existsSync(`public${thumb(k, id, L)}`), `${dir} ${k} ${id}`).toBe(true);
      expect(readdirSync(`public/app/modeles/${dir}`)).toHaveLength(wanted.length);
    }
  });

  it("chaque type ouvre un vrai outil", () => {
    for (const k of types) expect(TOOLS.some((t) => t.en.slug === TYPES[k].tool), k).toBe(true);
  });

  it("la recherche ignore les accents, les pluriels et la langue", () => {
    expect(find("étudiant")).toEqual(find("ETUDIANTS"));
    expect(find("restaurant").length).toBeGreaterThan(4);
    expect(find("wedding")).toContain("invitation/esperluette");
    expect(find("cv cuisine")).toEqual(["cv/bistro"]);
    expect(find("zzz")).toEqual([]);
  });

  it("pages par type : chaque modèle est rangé une seule fois, titres et descriptions assez courts", () => {
    for (const [k, f] of Object.entries(FAMILIES)) {
      expect((f.groups as [string, string[], string[]][]).flatMap((g) => g[2]).sort(), k).toEqual(list.filter((m) => m.type === k).map((m) => m.id).sort());
      for (const L of [0, 1]) {
        expect(`${f.title[L]} | Cutova`.length, k).toBeLessThanOrEqual(62);
        expect(f.desc[L]!.length, k).toBeLessThanOrEqual(160);
        expect(familyHtml(k, L).match(/<h1/g)).toHaveLength(1);
      }
    }
  });

  it("la page contient un lien par modèle", () => {
    for (const L of [0, 1]) expect(templatesHtml(L).match(/data-m="/g)).toHaveLength(TOTAL);
  });
});
