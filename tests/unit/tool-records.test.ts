import { existsSync, readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TOOLS } from "../../src/catalog.ts";
import { TOOLS as MENU } from "../../src/front/views.js";
import { noVat } from "../../src/front/mentions.js";
import { hasTemplates, HEAD } from "../../src/front/templates/page.js";

const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const ids = new Set(TOOLS.map((t) => t.id));

/** Règles de chaque fiche d'outil : une fiche qui les casse ne doit pas être mise en ligne. */
describe("fiches des outils", () => {
  it("le menu et le catalogue ont les mêmes outils et les mêmes adresses", () => {
    expect((MENU as string[][]).map((t) => `${t[1]} ${t[3]}`).sort()).toEqual(TOOLS.map((t) => `${t.fr.slug} ${t.en.slug}`).sort());
  });

  it("titres et descriptions Google : uniques et assez courts", () => {
    for (const lang of ["fr", "en"] as const) {
      expect(new Set(TOOLS.map((t) => t[lang].title)).size).toBe(TOOLS.length);
      expect(new Set(TOOLS.map((t) => t.h1[lang === "fr" ? 0 : 1])).size).toBe(TOOLS.length);
      for (const tool of TOOLS) {
        expect(`${tool[lang].title} | Cutova`.length, tool.id).toBeLessThanOrEqual(62);
        expect(`${tool[lang].desc} ${lang === "fr" ? "Gratuit et sans compte." : "Free, no account."}`.length, tool.id).toBeLessThanOrEqual(160);
      }
    }
    for (const h of HEAD) expect(h.title.length).toBeLessThanOrEqual(62);
  });

  it("guides : titres et descriptions assez courts", () => {
    for (const file of readdirSync("content").filter((f) => f !== "site.json")) {
      const locales = JSON.parse(readFileSync(`content/${file}`, "utf8")).locales as Record<string, { title: string; description: string }>;
      for (const page of Object.values(locales)) {
        expect(page.title.length, file).toBeLessThanOrEqual(62);
        expect(page.description.length, file).toBeLessThanOrEqual(160);
      }
    }
  });

  it("chaque outil vise sa propre recherche", () => {
    expect(new Set(TOOLS.map((t) => plain(t.queries[0]))).size).toBe(TOOLS.length);
  });

  it("quatre outils proches, tous connus, et aucun outil oublié", () => {
    for (const tool of TOOLS) {
      expect(new Set(tool.related).size, tool.id).toBe(4);
      expect(tool.related.every((id) => ids.has(id) && id !== tool.id), tool.id).toBe(true);
      expect(TOOLS.filter((t) => t.related.includes(tool.id)).length, `${tool.id} : liens reçus`).toBeGreaterThanOrEqual(2);
    }
  });

  it("guides et images cités : ils existent", () => {
    for (const tool of TOOLS) {
      for (const guide of tool.guides ?? []) expect(existsSync(`content/${guide}.json`), guide).toBe(true);
      if (tool.example) for (const lang of ["fr", "en"]) expect(existsSync(`public/examples/tools/${lang}/${tool.en.slug}.webp`), tool.id).toBe(true);
    }
    expect(hasTemplates("resume-builder")).toBe(true);
    expect(hasTemplates("merge-pdf")).toBe(false);
  });

  it("usages et limites : les deux ensemble, dans les deux langues", () => {
    for (const tool of TOOLS) {
      expect(!!tool.uses, tool.id).toBe(!!tool.limits);
      for (const both of [tool.uses, tool.limits]) if (both) expect(both[0].length, tool.id).toBe(both[1].length);
    }
  });

  it("facture sans TVA : la mention suit la date de la facture", () => {
    expect(noVat("2026-12-31")).toBe("TVA non applicable, art. 293 B du CGI.");
    expect(noVat("2027-01-01")).toBe("TVA non applicable, art. L. 233-3 du CIBS.");
    expect(noVat("")).toContain("293 B");
  });
});
