import { describe, expect, it } from "vitest";
import { barsPath, code128, ean13, eanCheck } from "../../src/ui/tools/design-maker/apps/barcode.ts";
import { calendar, collage, gauge, orgChart, PATTERNS, pattern, readSteps, readTree, timeline, TINTS, wordCloud, wordCounts } from "../../src/ui/tools/design-maker/apps/make.ts";
import { fillPages, readRows } from "../../src/ui/tools/design-maker/apps/series.ts";
import { DESIGN_FORMATS } from "../../src/ui/tools/design-maker/formats.ts";
import { fromTemplate, TEMPLATES } from "../../src/ui/tools/design-maker/templates.ts";
import { TOOLS } from "../../src/catalog.ts";

const page = { w: 1080, h: 1080 };

describe("codes-barres", () => {
  it("calcule la clé EAN et refuse une clé fausse", () => {
    expect(eanCheck("400638133393")).toBe("1");
    expect(ean13("400638133393")!.text).toBe("4006381333931");
    expect(ean13("4006381333932")).toBeNull();
    expect(ean13("123")).toBeNull();
  });
  it("fait 95 modules pour un EAN-13, avec les bonnes gardes", () => {
    const { bars } = ean13("4006381333931")!;
    expect(bars).toHaveLength(95);
    expect(bars.slice(0, 3) + bars.slice(45, 50) + bars.slice(-3)).toBe("10101010101");
  });
  it("code une référence en Code 128 et refuse les accents", () => {
    // Début, 8 signes, clé : 11 modules chacun ; arrêt : 13.
    expect(code128("REF-0001")!.bars).toHaveLength(11 * 10 + 13);
    expect(code128("référence")).toBeNull();
    expect(barsPath("1101", 10)).toBe("M0 0h2v10h-2zM3 0h1v10h-1z");
  });
});

describe("applis qui dessinent", () => {
  it("met chaque jour dans la bonne colonne", () => {
    // 1er février 2027 : un lundi ; 28 jours, quatre semaines pleines.
    const days = calendar(page, 2027, 1, "fr", true, "#2546eb").filter((el) => /^\d+$/.test(el.text!));
    expect(days).toHaveLength(28);
    expect(days[0].x).toBe(days[7].x);
    expect(Math.min(...days.map((d) => d.x))).toBe(days[0].x);
  });
  it("compte les mots et ne les superpose pas", () => {
    const words = wordCounts("chat chat chien le la oiseau poisson lapin tortue cheval");
    expect(words[0]).toEqual(["chat", 2]);
    expect(words.some(([w]) => w === "le")).toBe(false);
    const els = wordCloud(page, words, TINTS[0], "Poppins", (w) => w.length * 0.6);
    expect(els).toHaveLength(words.length);
    const box = (e: (typeof els)[0]) => (e.r ? { w: e.size!, h: e.w / 1.04 } : { w: e.w / 1.04, h: e.size! });
    for (const [i, a] of els.entries()) for (const b of els.slice(i + 1)) expect(Math.abs(a.x - b.x) + 1 >= (box(a).w + box(b).w) / 2 || Math.abs(a.y - b.y) + 1 >= (box(a).h + box(b).h) / 2).toBe(true);
  });
  it("lit les étapes et l'arbre", () => {
    expect(readSteps("2024 : on ouvre\nsans date")).toEqual([["2024", "on ouvre"], ["", "sans date"]]);
    const [root] = readTree("A\n  B\n    C\n  D");
    expect(root.kids.map((k) => k.name)).toEqual(["B", "D"]);
    expect(root.kids[0].kids[0].name).toBe("C");
    expect(orgChart(page, [root], TINTS[0]).filter((el) => el.type === "text")).toHaveLength(4);
    expect(timeline(page, [["2024", "a"]], TINTS[0]).every((el) => Number.isFinite(el.x + el.y + el.w + el.h))).toBe(true);
  });
  it("range les photos dans la page, sans qu'elles se touchent", () => {
    for (let n = 1; n <= 16; n++) {
      const cells = collage(page, n, 20, n);
      expect(cells).toHaveLength(n);
      for (const c of cells) { expect(c.x - c.w / 2).toBeGreaterThanOrEqual(19.9); expect(c.y + c.h / 2).toBeLessThanOrEqual(1060.1); }
    }
  });
  it("trace des motifs et des jauges valides", () => {
    for (const kind of PATTERNS) for (const n of [3, 8, 16]) expect(pattern(kind, n)).toMatch(/^M[^N]*$/);
    expect(gauge(page, 140, "ring", "#2546eb").at(-1)!.text).toBe("100 %");
    expect(gauge(page, 40, "dots", "#2546eb").filter((el) => el.fill === "#2546eb")).toHaveLength(40);
  });
});

describe("création en série", () => {
  it("lit les guillemets et remplit les noms", () => {
    const rows = readRows('nom;ville\n"Dupont; Léa";Lyon');
    expect(rows[1]).toEqual(["Dupont; Léa", "Lyon"]);
    const pages = fillPages({ format: "card", w: 10, h: 10, bg: "", bg2: "", els: [{ text: "{Nom} à {ville}" } as never] }, rows);
    expect(pages[0].els[0].text).toBe("Dupont; Léa à Lyon");
  });
});

describe("modèles", () => {
  it("existent dans tous les formats annoncés, sans rien hors de la page", () => {
    for (const t of TEMPLATES) for (const format of t.formats) for (const p of fromTemplate(t.id, format)) {
      expect([p.w, p.h]).toEqual([DESIGN_FORMATS[format].w, DESIGN_FORMATS[format].h]);
      for (const el of p.els) {
        expect(Number.isFinite(el.x + el.y + el.w + el.h) && el.w > 0 && el.h > 0).toBe(true);
        if (el.type === "text" && el.fx !== "hollow") { expect(el.y - el.h / 2, `${t.id} ${format} ${el.text}`).toBeGreaterThan(-0.03 * p.h); expect(el.y + el.h / 2, `${t.id} ${format} ${el.text}`).toBeLessThan(1.03 * p.h); }
      }
    }
  });
  it("chaque outil de design a au moins un modèle", () => {
    for (const tool of TOOLS.filter((x) => x.app === "design")) { expect(DESIGN_FORMATS[tool.mode!], tool.id).toBeDefined(); expect(TEMPLATES.some((t) => t.formats.includes(tool.mode!)), tool.id).toBe(true); }
  });
});
