import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LIST, PER } from "../../src/front/fonts-list.js";

const DIR = "public/app/fonts";
const list = LIST.split("\n").map((l: string) => {
  const [name, key, kind, weights] = l.split("|") as [string, string, string, string];
  return { name, key: key || name.replace(/\W/g, ""), kind: kind[0]!, weights: weights ? weights.split(",") : [] };
});

describe("catalogue de polices", () => {
  it("plus de mille polices, chacune avec une clé unique, même sur un disque qui ignore les majuscules", () => {
    expect(list.length).toBeGreaterThan(1000);
    expect(new Set(list.map((f) => f.key.toLowerCase())).size).toBe(list.length);
    for (const f of list) {
      expect(f.key).toMatch(/^[A-Za-z]\w{0,40}$/);
      expect("srdhm").toContain(f.kind);
    }
  });

  it("chaque graisse a son fichier, sans fichier en trop ni trop lourd", () => {
    const wanted = list.flatMap((f) => f.weights.map((w) => `${f.key}-${w}.ttf`)).sort();
    expect(readdirSync(`${DIR}/g`).sort()).toEqual(wanted);
    for (const f of wanted) expect(statSync(`${DIR}/g/${f}`).size, f).toBeLessThan(200_001);
    for (const f of list.filter((f) => !f.weights.length)) expect(readdirSync(DIR).some((n) => n.startsWith(`${f.key}-`)), f.key).toBe(true);
  });

  it("chaque police a son nom dessiné, au bon rang", () => {
    for (const kind of "srdhm") {
      const n = list.filter((f) => f.kind === kind).length;
      for (let i = 0; i * PER < n; i++) expect(JSON.parse(readFileSync(`${DIR}/noms/${kind}${i}.json`, "utf8"))).toHaveLength(Math.min(PER, n - i * PER));
      expect(existsSync(`${DIR}/noms/${kind}${Math.ceil(n / PER)}.json`)).toBe(false);
    }
  });

  it("chaque police ajoutée a sa licence écrite", () => {
    const text = readFileSync(`${DIR}/LICENCES.txt`, "utf8");
    for (const f of list.filter((f) => f.weights.length)) expect(text.includes(`\n${f.name} (OFL-1.1) : `) || text.includes(`\n${f.name} (Apache-2.0) : `), f.name).toBe(true);
    expect(text).toContain("SIL OPEN FONT LICENSE Version 1.1");
    expect(text).toContain("Apache License");
  });
});
