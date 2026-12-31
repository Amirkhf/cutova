import { expect, test } from "vitest";
// @ts-expect-error module du front, sans types
import { blancs, restes } from "../../src/front/video/blancs.js";

const PAS = 0.02;
/** [durée, volume] bout à bout. */
const son = (...l: [number, number][]) => l.flatMap(([d, v]) => Array.from({ length: Math.round(d / PAS) }, () => v));
const rond = (l: number[][]) => l.map((r) => r.map((x) => +x.toFixed(2)));

test("trouve les blancs, garde un souffle autour des phrases", () => {
  const v = son([2, 0.2], [1, 0.001], [2, 0.2], [0.3, 0.001], [2, 0.2]);
  expect(rond(blancs(v, PAS, { min: 0.6, souffle: 0.1 }))).toEqual([[2.1, 2.9]]);
  expect(blancs(v, PAS, { min: 0.2, souffle: 0.1 })).toHaveLength(2);
});
test("au début et à la fin, le blanc est coupé jusqu'au bord", () => {
  expect(rond(blancs(son([1, 0.001], [3, 0.2], [1, 0.001]), PAS, { souffle: 0.1 }))).toEqual([[0, 0.9], [4.1, 5]]);
});
test("son presque constant : rien n'est coupé", () => {
  expect(blancs(son([5, 0.2]), PAS)).toEqual([]);
  expect(blancs(son([2, 0.1], [2, 0.13]), PAS)).toEqual([]);
  expect(blancs([], PAS)).toEqual([]);
});
test("ce qui reste", () => {
  expect(restes([[2, 3], [4, 5]], 6)).toEqual([[0, 2], [3, 4], [5, 6]]);
  expect(restes([[0, 1]], 4)).toEqual([[1, 4]]);
  expect(restes([], 4)).toEqual([[0, 4]]);
});
