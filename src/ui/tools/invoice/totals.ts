export interface Line {
  label: string;
  qty: number;
  price: number;
  /** Taux en pour cent ; 0 sans taxe. */
  rate: number;
}

/** Lit un nombre saisi à la française ou à l'anglaise (« 1 250,50 » ou « 1250.50 »). */
export const num = (text = ""): number => {
  const value = Number(text.replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(value) ? value : 0;
};

const cents = (value: number) => Math.round((value + Number.EPSILON * Math.sign(value)) * 100) / 100;

/** Totaux arrondis au centime : hors taxe par ligne, puis taxe calculée une fois par taux. */
export function totals(lines: Line[]): { net: number; taxes: [rate: number, amount: number][]; gross: number } {
  const byRate = new Map<number, number>();
  for (const line of lines) byRate.set(line.rate, cents((byRate.get(line.rate) ?? 0) + cents(line.qty * line.price)));
  const net = cents([...byRate.values()].reduce((a, b) => a + b, 0));
  const taxes = [...byRate].filter(([rate]) => rate > 0).sort(([a], [b]) => a - b).map(([rate, base]): [number, number] => [rate, cents((base * rate) / 100)]);
  return { net, taxes, gross: cents(taxes.reduce((sum, [, amount]) => sum + amount, net)) };
}
