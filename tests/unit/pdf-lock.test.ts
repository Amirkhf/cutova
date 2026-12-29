import { expect, it, vi } from "vitest";
vi.mock("../../src/core/pdf/open-pdf.ts", () => ({ openPdf: vi.fn() }));
const { newPassword, strength } = await import("../../src/core/pdf/lock.ts");

it("juge un mot de passe sans se laisser tromper par une date ou une suite", () => {
  expect(strength("abc123")).toBe(0);
  for (const weak of ["01012005", "aaaaaaaaaaaaaaaa", "motdepasse2026!", "Azerty123456", "abcabcabcabc"]) expect(strength(weak), weak).toBe(1);
  expect(strength("lampadaire vert")).toBe(2);
  expect(strength("tramway-citron-bleu-lune")).toBe(3);
});
it("propose des mots de passe différents, solides et faciles à dicter", () => {
  const all = new Set(Array.from({ length: 200 }, newPassword));
  expect(all.size).toBe(200);
  for (const p of all) { expect(p).toMatch(/^[a-hjkmnp-z2-9]{4}(-[a-hjkmnp-z2-9]{4}){3}$/); expect(strength(p)).toBe(3); }
});
