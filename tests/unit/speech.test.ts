/** Sous-titres : découpe du son et des mots. */
import { describe, expect, it } from "vitest";
import { RATE, retime, slices, toCues, type Word } from "../../src/core/speech/words.ts";

const say = (s: string, from = 0, step = 0.3): Word[] => s.split(" ").map((w, i) => ({ a: from + i * step, e: from + (i + 1) * step, s: " " + w }));

describe("slices", () => {
  it("coupe dans le silence et laisse de côté ce qui est muet", () => {
    const pcm = new Float32Array(70 * RATE).map((_, i) => (i < 40 * RATE && !(i > 24 * RATE && i < 25 * RATE) ? 0.2 * Math.sin(i / 10) : 0)), l = slices(pcm);
    expect(l[0]![1]).toBeGreaterThan(24); expect(l[0]![1]).toBeLessThan(25.2);
    expect(l.every(([a, b]) => b - a <= 28.2)).toBe(true);
    expect(l.length).toBe(2);
    expect(slices(new Float32Array(RATE))).toEqual([]);
  });
});

describe("toCues", () => {
  it("fait des lignes courtes, dans l'ordre, sans se chevaucher ni dépasser la fin", () => {
    const l = toCues([...say("Bonjour à tous et bienvenue dans cette nouvelle vidéo de cuisine."), ...say("On commence ?", 6)], 6.7);
    expect(l.every((c) => c.s.length <= 40)).toBe(true);
    expect(l.at(-1)!.s).toBe("On commence ?"); expect(l.at(-1)!.e).toBeLessThanOrEqual(6.7);
    l.slice(1).forEach((c, i) => expect(c.a).toBeGreaterThanOrEqual(l[i]!.e));
    expect(l.map((c) => c.s).join(" ")).toBe("Bonjour à tous et bienvenue dans cette nouvelle vidéo de cuisine. On commence ?");
  });
  it("recolle les élisions et retire ce que le modèle invente", () => {
    expect(toCues([{ a: 0, e: 0.2, s: " l" }, { a: 0.2, e: 0.6, s: "'été" }], 2)[0]!.s).toBe("l'été");
    expect(toCues([...say("... ..."), ...say("Sous-titres réalisés par la communauté d'Amara.org", 3)], 9)).toEqual([]);
    expect(toCues([{ a: 0, e: 1, s: " " + "la".repeat(40) }], 2)).toEqual([]);
  });
});

it("retime garde les moments quand un mot est corrigé, les répartit sinon", () => {
  const c = toCues(say("Il fait beau"), 3)[0]!;
  expect(retime(c, "Il fait chaud").mots.map((m) => m.a)).toEqual(c.mots.map((m) => m.a));
  const n = retime(c, "Il fait très beau"); expect(n.mots).toHaveLength(4); expect(n.mots.at(-1)!.e).toBeCloseTo(c.e);
});
