/** Codes-barres : EAN-13 (produits) et Code 128 (références). Renvoie une suite de barres noires et blanches, une par module. */
const L = ["0001101", "0011001", "0010011", "0111101", "0100011", "0110001", "0101111", "0111011", "0110111", "0001011"];
const flip = (s: string) => [...s].map((c) => (c === "1" ? "0" : "1")).join("");
const R = L.map(flip);
const G = R.map((s) => [...s].reverse().join(""));
/** Le premier chiffre n'est pas dessiné : il se lit dans l'alternance des six suivants. */
const PARITY = ["LLLLLL", "LLGLGG", "LLGGLG", "LLGGGL", "LGLLGG", "LGGLLG", "LGGGLL", "LGLGLG", "LGLGGL", "LGGLGL"];

export const eanCheck = (first12: string): string => String((10 - ([...first12].reduce((sum, c, i) => sum + Number(c) * (i % 2 ? 3 : 1), 0) % 10)) % 10);

export function ean13(value: string): { bars: string; text: string } | null {
  const digits = value.replace(/\D/g, "");
  if (digits.length !== 12 && digits.length !== 13) return null;
  const text = digits.slice(0, 12) + eanCheck(digits.slice(0, 12));
  if (digits.length === 13 && digits !== text) return null;
  const left = [...text.slice(1, 7)].map((c, i) => (PARITY[Number(text[0])][i] === "L" ? L : G)[Number(c)]).join("");
  return { bars: `101${left}01010${[...text.slice(7)].map((c) => R[Number(c)]).join("")}101`, text };
}

/** Largeurs des 106 signes de Code 128 (norme ISO/IEC 15417), puis l'arrêt. */
const C128 = "212222222122222221121223121322131222122213122312132212221213221312231212112232122132122231113222123122123221223211221132221231213212223112312131311222321122321221312212322112322211212123212321232121111323131123131321112313132113132311211313231113231311112133112331132131113123113321133121313121211331231131213113213311213131311123311321331121312113312311332111314111221411431111111224111422121124121421141122141221112214112412122114122411142112142211241211221114413111241112134111111242121142121241114212124112124211411212421112421211212141214121412121111143111341131141114113114311411113411311113141114131311141411131211412211214211232".match(/.{6}/g)!;
export function code128(value: string): { bars: string; text: string } | null {
  if (!value || value.length > 48 || !/^[\x20-\x7e]+$/.test(value)) return null;
  const codes = [104, ...[...value].map((c) => c.charCodeAt(0) - 32)];
  const check = codes.reduce((sum, c, i) => sum + c * Math.max(1, i), 0) % 103;
  const widths = [...codes, check].map((c) => C128[c]).join("") + "2331112";
  return { bars: [...widths].map((n, i) => (i % 2 ? "0" : "1").repeat(Number(n))).join(""), text: value };
}

/** Tracé des barres dans un rectangle de `bars.length` × `height`. */
export const barsPath = (bars: string, height: number): string => [...bars.matchAll(/1+/g)].map((m) => `M${m.index} 0h${m[0].length}v${height}h-${m[0].length}z`).join("");
