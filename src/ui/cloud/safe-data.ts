/**
 * Un projet partagé vient d'une autre personne : son contenu est traité comme une donnée inconnue. On ne garde que des
 * objets simples, sans clé piégée, et aucune adresse vers un autre site.
 */
const BAD_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const MAX_DEPTH = 40;
const MAX_NODES = 400_000;

export function safeData(value: unknown): unknown {
  let nodes = 0;
  const walk = (v: unknown, depth: number): unknown => {
    if (depth > MAX_DEPTH || ++nodes > MAX_NODES) throw new Error("unsafe");
    if (typeof v === "string") return safeText(v);
    if (typeof v === "number") return Number.isFinite(v) ? v : 0;
    if (typeof v === "boolean" || v === null) return v;
    if (Array.isArray(v)) return v.map((x) => walk(x, depth + 1));
    if (typeof v === "object") return Object.fromEntries(Object.entries(v as object).filter(([k]) => !BAD_KEYS.has(k)).map(([k, x]) => [k, walk(x, depth + 1)]));
    return null;
  };
  if (typeof value !== "object" || !value || Array.isArray(value)) throw new Error("unsafe");
  return walk(value, 0);
}

/** « data: » : images seulement, et jamais de SVG (il peut contenir du code). « javascript: » et « blob: » : jamais. */
function safeText(s: string): string {
  // Les espaces et caractères invisibles sont ignorés par les navigateurs : on les saute tous, sans relire une image entière.
  let start = "";
  for (let i = 0; i < s.length && start.length < 60; i++) if (s.charCodeAt(i) > 32) start += s[i];
  start = start.toLowerCase();
  if (start.startsWith("data:")) return /^data:image\/(png|jpeg|webp|gif);base64,/.test(start) ? s : "";
  return /^(javascript|vbscript|blob|file):/.test(start) ? "" : s;
}
