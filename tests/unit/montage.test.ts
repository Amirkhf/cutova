import { describe, expect, it, vi } from "vitest";
vi.stubGlobal("location", { pathname: "/fr/" });
const { parseCues, spread, toSrt } = await import("../../src/ui/tools/montage/subtitles.ts");
const { EMPTY, gainAt } = await import("../../src/ui/tools/montage/model.ts");
type Sound = import("../../src/ui/tools/montage/model.ts").Sound;
let n = 0;
const id = () => `c${n++}`;

describe("sous-titres", () => {
  it("lit un .srt et un .vtt, sans balises ni blocs faux", () => {
    const srt = "\uFEFF1\r\n00:00:01,500 --> 00:00:03,000\r\n<i>Bonjour</i>\r\nà tous\r\n\r\n2\r\n00:00:05,000 --> 00:00:04,000\r\nfaux\r\n";
    expect(parseCues(srt, id).map(({ start, end, text }) => ({ start, end, text }))).toEqual([{ start: 1.5, end: 3, text: "Bonjour\nà tous" }]);
    expect(parseCues("WEBVTT\n\n00:02.000 --> 00:03.250 align:start\nSalut", id)[0]).toMatchObject({ start: 2, end: 3.25, text: "Salut" });
  });
  it("réécrit ce qu'il a lu", () => {
    const cues = [{ id: "a", start: 3661.25, end: 3662, text: "Tard" }];
    expect(toSrt(cues)).toContain("01:01:01,250 --> 01:01:02,000");
    expect(parseCues(toSrt(cues), id)[0]).toMatchObject({ start: 3661.25, end: 3662, text: "Tard" });
  });
  it("répartit un texte sans trou ni ligne trop longue", () => {
    const cues = spread("Bonjour à tous. Voici une phrase vraiment longue qui doit être coupée en plusieurs morceaux pour rester lisible.", 2, 12, id);
    expect(cues[0].start).toBe(2);
    expect(cues.at(-1)!.end).toBeCloseTo(12);
    cues.forEach((c, i) => { expect(c.text.length).toBeLessThanOrEqual(42); if (i) expect(c.start).toBeCloseTo(cues[i - 1].end); });
    expect(cues.map((c) => c.text).join(" ")).toContain("plusieurs morceaux");
  });
});

describe("volume", () => {
  const sound = (props: Partial<Sound>) => ({ id: id(), from: 0, start: 0, volume: 1, loop: false, fadeIn: 0, fadeOut: 0, length: 10, kind: "music", ...props }) as Sound;
  const clips = [{ kind: "image", from: 0, to: 20, speed: 1 }] as never;
  it("baisse la musique pendant la voix, puis la remonte", () => {
    const music = sound({ loop: true });
    const state = { ...EMPTY, clips, sounds: [music, sound({ kind: "voice", start: 5, length: 4 })] };
    expect(gainAt(music, 1, state)).toBe(1);
    expect(gainAt(music, 7, state)).toBeCloseTo(0.28);
    expect(gainAt(music, 15, state)).toBe(1);
    expect(gainAt(music, 7, { ...state, duck: false })).toBe(1);
  });
  it("respecte l'entrée douce et s'arrête à la fin du son", () => {
    const s = sound({ kind: "sfx", fadeIn: 2, start: 3 });
    const state = { ...EMPTY, clips, sounds: [s] };
    expect(gainAt(s, 2, state)).toBe(0);
    expect(gainAt(s, 4, state)).toBeCloseTo(0.5);
    expect(gainAt(s, 14, state)).toBe(0);
  });
});
