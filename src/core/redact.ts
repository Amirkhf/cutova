/** Retire d'un texte libre ce qui n'a pas à partir vers une IA : e-mail, téléphone, IBAN, adresse, et les noms donnés. Appliqué sur l'appareil, puis encore par le serveur. */
const RULES: [RegExp, string, string][] = [
  [/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, "e-mail", "email"],
  [/\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){3,7}(?: ?[A-Z0-9]{1,3})?\b/g, "IBAN", "IBAN"],
  [/(?<![\d/])(?!\d{2}[.-]\d{2}[.-]\d{4}(?!\d))(?:\+\d{1,3}[ .-]?(?:\(0\)[ .-]?)?\d|0\d)(?:[ .-]?\d{2,4}){3,4}(?![\d/])/g, "téléphone", "phone"],
  [/\b\d{1,4}(?: ?(?:bis|ter))?,? (?:rue|avenue|av\.|boulevard|bd|place|chemin|allée|impasse|route|quai)\s[^.,;\n]{2,40}(?:,? \d{5}(?: \p{Lu}[\p{L}-]+)?)?/giu, "adresse", "address"],
  [/\b\d{1,4} (?:\p{Lu}[\p{L}'-]+ ){1,3}(?:Street|Road|Avenue|Lane|Drive|Close)\b/gu, "adresse", "address"],
];
/** Coordonnées remplacées par un champ, avec leur valeur gardée sur l'appareil : { texte, valeurs }. */
export function masquer(text: string, en = false): { texte: string; valeurs: Record<string, string> } {
  const valeurs: Record<string, string> = {};
  let texte = text;
  for (const [re, fr, eng] of RULES) texte = texte.replace(re, (m) => {
    const nom = en ? eng : fr, deja = Object.keys(valeurs).find((k) => valeurs[k] === m);
    let cle = deja ?? nom;
    for (let i = 2; !deja && cle in valeurs; i++) cle = `${nom} ${i}`;
    valeurs[cle] = m;
    return `[${cle}]`;
  });
  return { texte, valeurs };
}
const word = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export function redact(text: string, names: string[] = [], en = false): string {
  let s = text;
  for (const [re, fr, eng] of RULES) s = s.replace(re, `[${en ? eng : fr}]`);
  for (const n of names) if (n.trim().length > 2) s = s.replace(new RegExp(`(?<!\\p{L})${word(n.trim())}(?!\\p{L})`, "giu"), en ? "[name]" : "[nom]");
  return s;
}
