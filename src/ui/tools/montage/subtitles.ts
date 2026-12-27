import type { Cue } from "./model.ts";

/** Lecture des fichiers .srt et .vtt : les deux s'écrivent presque pareil. */
export function parseCues(text: string, id: () => string): Cue[] {
  const time = (s: string) => { const p = s.trim().split(/[ \t]/)[0].replace(",", ".").split(":").map(Number); return p.reduce((sum, n) => sum * 60 + n, 0); };
  return text.replace(/^\uFEFF/, "").replace(/\r/g, "").split(/\n\s*\n/).flatMap((block) => {
    const lines = block.split("\n");
    const at = lines.findIndex((l) => l.includes("-->"));
    if (at < 0) return [];
    const [start, end] = lines[at].split("-->").map(time);
    const words = lines.slice(at + 1).join("\n").replace(/<[^>]*>|\{\\[^}]*\}/g, "").trim();
    return Number.isFinite(start) && end > start && words ? [{ id: id(), start, end, text: words }] : [];
  });
}

export function toSrt(cues: Cue[]): string {
  const time = (s: number) => { const ms = Math.round(s * 1000); const p = (n: number, l = 2) => String(n).padStart(l, "0"); return `${p(Math.floor(ms / 3_600_000))}:${p(Math.floor(ms / 60_000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`; };
  return [...cues].sort((a, b) => a.start - b.start).map((c, i) => `${i + 1}\n${time(c.start)} --> ${time(c.end)}\n${c.text}\n`).join("\n");
}

/** Coupe un texte en sous-titres courts et les répartit sur la durée, selon leur longueur. */
export function spread(text: string, start: number, end: number, id: () => string, max = 42): Cue[] {
  const parts: string[] = [];
  for (const sentence of text.replace(/\s+/g, " ").match(/[^.!?…]+[.!?…]*\s*/g) ?? []) {
    let line = "";
    for (const word of sentence.trim().split(" ")) { const next = line ? `${line} ${word}` : word; if (line && next.length > max) { parts.push(line); line = word; } else line = next; }
    if (line) parts.push(line);
  }
  const all = parts.reduce((n, p) => n + p.length + 6, 0);
  let at = start;
  return parts.map((p) => { const length = ((p.length + 6) / all) * (end - start); const cue = { id: id(), start: at, end: at + length, text: p }; at += length; return cue; });
}
