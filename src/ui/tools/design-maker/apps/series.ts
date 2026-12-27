/** Création en série : un tableau collé devient une page par ligne. */
import type { Design } from "../scene.ts";
import { newId } from "../element.ts";

export const plain = (s: string): string => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
/** Tableau collé depuis Excel ou un fichier CSV ; les guillemets protègent les séparateurs. */
export function readRows(text: string): string[][] {
  const mark = ["\t", ";", ","].find((s) => text.split("\n")[0].includes(s)) ?? "\t";
  const rows: string[][] = [[""]];
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    const row = rows.at(-1)!;
    if (c === '"' && quoted && text[i + 1] === '"') { row[row.length - 1] += c; i++; }
    else if (c === '"') quoted = !quoted;
    else if (c === mark && !quoted) row.push("");
    else if (c === "\n" && !quoted) rows.push([""]);
    else if (c !== "\r") row[row.length - 1] += c;
  }
  return rows.map((r) => r.map((c) => c.trim())).filter((r) => r.some(Boolean));
}
/** Une page par ligne : {nom} prend la valeur de la colonne « nom ». */
export function fillPages(page: Design, rows: string[][]): Design[] {
  const [head, ...lines] = rows;
  const at = new Map(head.map((name, i) => [plain(name), i]));
  return lines.map((line) => ({ ...page, els: page.els.map((el) => ({ ...el, id: newId(), text: el.text?.replace(/\{([^{}]+)\}/g, (all, name: string) => { const i = at.get(plain(name.trim())); return i === undefined ? all : (line[i] ?? ""); }) })) }));
}
