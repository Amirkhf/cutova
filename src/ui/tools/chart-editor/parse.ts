export interface ChartData {
  labels: string[];
  series: { name: string; values: number[] }[];
}

const number = (cell: string): number => {
  const raw = cell.replace(/[\s%€$£]/g, "");
  // « 1.250,5 » (européen) et « 1,250.5 » (anglais) : le dernier séparateur est celui des décimales.
  const clean = /,\d{1,2}$|,\d{4,}$/.test(raw) || (raw.includes(",") && raw.lastIndexOf(",") > raw.lastIndexOf(".") && raw.includes(".")) ? raw.replace(/\./g, "").replace(",", ".") : raw.replace(/,/g, "");
  return clean === "" ? NaN : Number(clean);
};

/** Lit un tableau collé (tabulations, points-virgules ou virgules). Première colonne : libellés ; première ligne : titres s'il n'y a pas de chiffres. */
export function parseTable(text: string): ChartData {
  const rows = text.split(/\r?\n/).filter((r) => r.trim());
  const separator = ["\t", ";", ","].find((s) => rows.some((r) => r.includes(s))) ?? "\t";
  const cells = rows.map((r) => r.split(separator).map((c) => c.trim().replace(/^"|"$/g, "")));
  const hasHeader = cells.length > 1 && cells[0].slice(1).every((c) => Number.isNaN(number(c)));
  const body = (hasHeader ? cells.slice(1) : cells).filter((r) => r.length > 1);
  const columns = Math.max(0, ...body.map((r) => r.length)) - 1;
  return { labels: body.map((r) => r[0]), series: Array.from({ length: columns }, (_, i) => ({ name: (hasHeader && cells[0][i + 1]) || "", values: body.map((r) => number(r[i + 1] ?? "") || 0) })) };
}

/** Graduations rondes (1, 2, 2,5 ou 5 × 10ⁿ) qui couvrent les valeurs et zéro. */
export function ticks(min: number, max: number, count = 5): number[] {
  const low = Math.min(0, min);
  const high = Math.max(0, max) || (low ? 0 : 1);
  const raw = (high - low) / count;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= raw * 0.999)!;
  const out: number[] = [];
  for (let i = Math.floor(low / step + 1e-9); i * step < high + step * 0.999; i++) out.push(Number((i * step).toPrecision(12)));
  return out;
}
