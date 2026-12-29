import { expect, test, vi } from "vitest";
vi.stubGlobal("location", { pathname: "/fr/" });
const { outputSize } = await import("../../src/ui/tools/video-trimmer/video-trimmer.ts");

test("outputSize : dimensions paires, au plus 1920 après recadrage", () => {
  expect(outputSize(1281, 721, 0)).toEqual([1282, 722]);
  expect(outputSize(1280, 720, 9 / 16)).toEqual([720, 1280]);
  expect(outputSize(3840, 2160, 1)).toEqual([1920, 1920]);
  expect(outputSize(1920, 1080, 0, 480)).toEqual([854, 480]);
  expect(outputSize(640, 360, 0, 720)).toEqual([640, 360]);
});
