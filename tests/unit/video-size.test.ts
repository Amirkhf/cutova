import { expect, test } from "vitest";
import { outputSize } from "../../src/ui/tools/video-trimmer/video-trimmer.ts";

test("outputSize : dimensions paires, au plus 1920 après recadrage", () => {
  expect(outputSize(1281, 721, 0)).toEqual([1282, 722]);
  expect(outputSize(1280, 720, 9 / 16)).toEqual([720, 1280]);
  expect(outputSize(3840, 2160, 1)).toEqual([1920, 1920]);
});
