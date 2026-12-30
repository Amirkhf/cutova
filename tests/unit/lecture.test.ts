import { describe, expect, it } from "vitest";
import { duree, mots } from "../../src/front/video/lecture.js";

describe("téléprompteur : temps de lecture", () => {
  it("compte les mots, pas la ponctuation", () => {
    expect(mots("")).toBe(0);
    expect(mots("Bonjour ! L’été, c'est bien : 12 jours.")).toBe(6);
  });
  it("140 mots font une minute, deux fois moins à double vitesse", () => {
    const s = "mot ".repeat(140);
    expect(duree(s)).toBe(60);
    expect(duree(s, 2)).toBe(30);
  });
});
