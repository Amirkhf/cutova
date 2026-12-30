import { expect, test } from "vitest";
// @ts-expect-error module du front, sans types
import { nettoie, traits } from "../../src/front/traits.js";

const W = 80, H = 60;
const image = (f: (x: number, y: number) => number) => Float32Array.from({ length: W * H }, (_, i) => f(i % W, Math.floor(i / W)));

test("un aplat reste blanc", () => {
  expect(traits(image(() => 120), W, H).every((v: number) => v === 255)).toBe(true);
});
test("un bord net donne un trait, au bord et pas ailleurs", () => {
  const d = traits(image((x) => (x < 40 ? 30 : 220)), W, H, { sigma: 2 });
  const ligne = [...d.slice(30 * W, 31 * W)] as number[];
  expect(Math.min(...ligne.slice(34, 44))).toBeLessThan(60);
  expect(ligne.slice(0, 28).every((v) => v === 255)).toBe(true);
  expect(ligne.slice(52).every((v) => v === 255)).toBe(true);
});
test("les petites taches s'effacent, les vrais traits restent", () => {
  const d = new Uint8ClampedArray(W * H).fill(255);
  d[5 * W + 5] = 0;
  for (let x = 0; x < W; x++) d[20 * W + x] = 0;
  nettoie(d, W, H, 10);
  expect(d[5 * W + 5]).toBe(255);
  expect(d[20 * W + 5]).toBe(0);
});
