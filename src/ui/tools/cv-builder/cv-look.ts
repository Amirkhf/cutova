import { SHEET_FONTS } from "../../../core/export/pdf-fonts.ts";
import { DATES, plain, type Line, type Imported } from "./cv-import.ts";
import { SECTIONS, type PhotoShape } from "./cv-model.ts";
import type { CvTemplate } from "./cv-templates.ts";

/** Style relevé dans l'ancien CV : de quoi le redessiner en vrai texte modifiable. Longueurs en px sur une feuille de 794 px. */
export interface Look {
  accent: string;
  /** Polices : titres de rubrique, texte, nom. */
  fonts: [string, string, string];
  shape: PhotoShape;
  side: "left" | "right" | "none";
  /** Où sont le nom et la photo. */
  head: "full" | "main" | "side";
  photo: "left" | "right" | "top" | "side";
  align: "left" | "center";
  sideAlign: "left" | "center";
  date: "left" | "right" | "over" | "under";
  rule: "none" | "under" | "over" | "beside" | "bar";
  colors: Record<ColorKey, string>;
  px: Record<SizeKey, number>;
  /** Nom en majuscules, nom de famille d'abord, nom sur deux lignes, gras. */
  on: Record<FlagKey, boolean>;
  /** Texte entre le poste et l'entreprise s'ils sont sur la même ligne. */
  sep: string;
  sideIds: string[];
  mainIds: string[];
  /** Titres d'origine ; vide = rubrique sans titre. */
  labels: Record<string, string>;
  lists: Record<string, string>;
}
const COLORS = ["bg", "text", "h2", "name", "job", "date", "rule", "h2bg", "sideBg", "sideText", "sideH2", "headBg", "chipBg", "chip"] as const;
type ColorKey = (typeof COLORS)[number];
/** Valeurs permises : plus petite, plus grande, par défaut. */
const SIZES = { text: [9, 20, 14], line: [1.15, 1.9, 1.45], h2: [10, 40, 18], name: [16, 90, 38], job: [10, 40, 17], sideW: [130, 400, 250], pad: [0, 130, 50], padR: [0, 130, 50], sidePad: [0, 80, 26], top: [0, 160, 48], sideTop: [0, 160, 44], headH: [0, 420, 0], inset: [0, 110, 0], photoW: [50, 420, 130], photoGap: [0, 70, 20], before: [4, 50, 20], after: [1, 26, 8], dateW: [60, 220, 130], ruleW: [1, 6, 1.5], space: [0, 6, 0] } satisfies Record<string, [number, number, number]>;
type SizeKey = keyof typeof SIZES;
const FLAGS = ["upper", "last", "split", "nameBold", "h2Bold", "jobBold", "titleBold", "photoCenter", "capLast", "jobTitle", "nameMix", "pill", "wideH2"] as const;
type FlagKey = (typeof FLAGS)[number];

const oneOf = <T extends string>(v: unknown, values: readonly T[]): T => (values.includes(v as T) ? (v as T) : values[0]);
const SHAPE_NAMES: PhotoShape[] = ["square", "circle", "rounded", "portrait", "arch", "hexagon", "blob", "squircle"];
const map = <K extends string, V>(keys: readonly K[], f: (k: K) => V) => Object.fromEntries(keys.map((k) => [k, f(k)])) as Record<K, V>;

/** Ne garde que des valeurs permises : le style peut venir d'un projet partagé par quelqu'un d'autre. */
export function cleanLook(raw: unknown): Look | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const o = raw as Partial<Look>;
  const sub = (v: unknown) => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});
  const [colors, px, on, labels, lists] = [o.colors, o.px, o.on, o.labels, o.lists].map(sub);
  const hex = (v: unknown, or: string) => (/^#[\da-f]{6}$/i.test(String(v)) ? String(v) : or);
  const ids = (v: unknown) => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === "string" && x in SECTIONS))] : []);
  const texts = (from: Record<string, unknown>) => Object.fromEntries(Object.entries(from).filter(([k, v]) => k in SECTIONS && typeof v === "string").map(([k, v]) => [k, String(v).slice(0, 60)]));
  const font = (i: number) => oneOf(o.fonts?.[i], SHEET_FONTS);
  return {
    accent: hex(o.accent, "#16204a"), fonts: [font(0), font(1), font(2)], shape: oneOf(o.shape, SHAPE_NAMES),
    side: oneOf(o.side, ["none", "left", "right"]), head: oneOf(o.head, ["full", "main", "side"]), photo: oneOf(o.photo, ["left", "right", "top", "side"]),
    align: oneOf(o.align, ["left", "center"]), sideAlign: oneOf(o.sideAlign, ["left", "center"]), date: oneOf(o.date, ["right", "left", "over", "under"]), rule: oneOf(o.rule, ["none", "under", "over", "beside", "bar"]),
    // « headBg » et « h2bg » vides : pas de fond.
    colors: map(COLORS, (k) => hex(colors[k], /^(bg|sideBg)$/.test(k) ? "#ffffff" : /^(headBg|h2bg)$/.test(k) ? "" : "#26272b")),
    px: map(Object.keys(SIZES) as SizeKey[], (k) => { const [min, max, or] = SIZES[k]; const n = Number(px[k] ?? or); return Math.round(Math.min(max, Math.max(min, Number.isFinite(n) ? n : or)) * 100) / 100; }),
    on: map(FLAGS, (k) => on[k] === true), sep: String(o.sep ?? "").slice(0, 6), sideIds: ids(o.sideIds), mainIds: ids(o.mainIds), labels: texts(labels), lists: texts(lists),
  };
}

export const IMPORTED = "import";
/** L'ancien CV se comporte comme un modèle de plus. */
export const lookTemplate = (l: Look, name: string): CvTemplate => ({ id: IMPORTED, name, kinds: [], layout: IMPORTED, color: l.accent, fonts: [l.fonts[0], l.fonts[1]], head: "plain", skills: "list", shape: l.shape, sample: "vente" });

/* ── Polices ───────────────────────────────────────────────────────── */
/** Polices courantes dans les CV et leur équivalent libre ; les trois premières ont exactement les mêmes largeurs. */
const ALIKE: [RegExp, string][] = [
  [/arial ?narrow|roboto ?cond|din|bahnschrift/, "Roboto Condensed"], [/arial|helvet|liberation ?sans|arimo|swiss|nimbus ?sans/, "Arimo"], [/calibri|carlito/, "Carlito"], [/times|liberation ?serif|tinos|nimbus ?rom/, "Tinos"],
  [/open ?sans|segoe|noto ?sans|canva ?sans|tahoma|verdana|dejavu|source ?sans|frutiger|myriad|ubuntu|trebuchet|public ?sans/, "Open Sans"], [/roboto|inter|san ?francisco|sf ?pro|aptos|work ?sans|ibm ?plex ?sans/, "Roboto"],
  [/poppins|garet|gilroy|sofia|quicksand|nunito|comfortaa|dm ?sans/, "Poppins"], [/montserrat|gotham|proxima|glacial|league ?spartan|century ?gothic|futura|avenir|now|codec|telegraf/, "Montserrat"], [/raleway|josefin|didact/, "Raleway"],
  [/oswald|bebas|league ?gothic|anton|impact/, "Oswald"], [/space ?grot/, "Space Grotesk"], [/schibsted/, "Schibsted Grotesk"], [/lato/, "Lato"], [/playfair|bodoni|didot|abril|dm ?serif/, "Playfair Display"], [/merriweather/, "Merriweather"],
  [/lora|georgia|libre ?baskerville|palatino|book ?antiqua/, "Lora"], [/garamond|cambria|source ?serif|serif|baskerville|caslon|roman|constantia|minion/, "Source Serif 4"],
];
export function fontLike(name = "", serif = false): string {
  const n = name.replace(/^[A-Z]{6}\+/, "").replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[-_,]/g, " ").toLowerCase();
  return SHEET_FONTS.find((f) => n.startsWith(f.toLowerCase())) ?? ALIKE.find(([re]) => re.test(n))?.[1] ?? (serif ? "Source Serif 4" : "Open Sans");
}
export const isBoldName = (name = ""): boolean => /bold|black|heavy|semi|demi|extrab/i.test(name);

/* ── Calcul du style ───────────────────────────────────────────────── */
const middle = (list: number[]): number | undefined => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
export function most<T>(list: T[]): T | undefined {
  const n = new Map<T, number>();
  for (const x of list) n.set(x, (n.get(x) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1])[0]?.[0];
}
const rgb = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
export const far = (a: string, b: string): number => { const [x, y] = [rgb(a), rgb(b)]; return Math.max(...x.map((v, i) => Math.abs(v - y[i]))); };
const vivid = (c: string) => { const v = rgb(c); return Math.max(...v) - Math.min(...v); };
const upper = (s: string) => /\p{Lu}/u.test(s) && s === s.toUpperCase();
/** Lignes centrées : même milieu, débuts différents. */
export function centered(lines: Line[]): boolean {
  const known = lines.filter((l) => l.x !== undefined && l.w);
  if (known.length < 2) return false;
  const spread = (v: number[]) => Math.max(...v) - Math.min(...v);
  return spread(known.map((l) => l.x! + l.w! / 2)) < 10 && spread(known.map((l) => l.x!)) > 14;
}

/** Ce que seul le fichier peut dire : colonnes, fonds, photo, marges. */
export type Measured = Partial<Pick<Look, "side" | "head" | "photo" | "align" | "sideAlign" | "rule" | "shape">> & { px?: Partial<Look["px"]>; colors?: Partial<Look["colors"]>; photoCenter?: boolean; pill?: boolean; wideH2?: boolean };

/** Lignes du CV rangées par rôle, et mesures du fichier → style complet. */
export function makeLook(found: Imported, m: Measured): Look | undefined {
  const { lines, heads, name, job, contact } = found.marks;
  if (!heads.length || !lines.some((l) => l.font || l.color)) return undefined;
  const inSide = (l?: Line) => m.side !== undefined && m.side !== "none" && l?.col === "side";
  const special = new Set<Line | undefined>([...heads.map(([, l]) => l), name, job]);
  const bodyLines = lines.filter((l) => !special.has(l));
  const main = bodyLines.filter((l) => !inSide(l));
  const side = bodyLines.filter(inSide);
  const [mainHeads, sideHeads] = [heads.filter(([, l]) => !inSide(l)), heads.filter(([, l]) => inSide(l))].map((list) => list.map(([, l]) => l));
  const head = mainHeads[0] ?? sideHeads[0];
  const val = <K extends "size" | "color" | "font" | "bg">(list: Line[], k: K): Line[K] | undefined => most(list.map((l) => l[k]).filter((v) => v !== undefined));
  const normal = main.filter((l) => !l.bold);
  const text = normal.length > 2 ? normal : main.length ? main : bodyLines;

  const row = [...found.exp, ...found.edu, ...found.projects ?? []].find((r) => r.a && r.b);
  const joined = row && lines.find((l) => l.text.includes(row.a) && l.text.includes(row.b));
  const titleLine = lines.find((l) => found.exp[0]?.a && l.text.includes(found.exp[0].a) && !special.has(l));
  const after = joined ? joined.text.slice(joined.text.indexOf(row.a) + row.a.length) : "";
  const sep = joined ? after.slice(0, after.indexOf(row.b)) : "";

  const datedAt = lines.findIndex((l) => { const c = found.exp[0]?.c ?? found.edu[0]?.c; return !!c && l.text.includes(c); });
  const dated = lines[datedAt];
  const rest = dated ? dated.text.replace(DATES, "").replace(/[\s|:·–—-]/g, "") : "";
  const date = !dated ? "right" : rest.length > 3 ? (DATES.exec(dated.text)!.index < 4 ? (/ \| /.test(dated.text) ? "left" : "over") : "right") : special.has(lines[datedAt - 1]) ? "over" : "under";

  const sideIds = heads.filter(([, l]) => inSide(l)).map(([id]) => id);
  const mainIds = heads.filter(([, l]) => !inSide(l)).map(([id]) => id);
  const labels: Record<string, string> = Object.fromEntries(heads.map(([id, l]) => { const t = l.text.replace(/\s*[:|]\s*$/, "").trim(); return [id, t]; }));
  // Coordonnées sans titre : dans la colonne si elles y étaient, sinon sous le nom.
  if (!heads.some(([id]) => id === "contact") && inSide(contact) && m.head !== "side") { sideIds.unshift("contact"); labels.contact = ""; }
  // Coordonnées sous un bandeau de couleur, et non dedans.
  else if (!heads.some(([id]) => id === "contact") && m.colors?.headBg && contact?.bg !== name?.bg) { mainIds.unshift("contact"); labels.contact = ""; }
  if (found.fields.profil && !heads.some(([id]) => id === "profil")) { mainIds.unshift("profil"); labels.profil = ""; }

  // Compétences posées sur un petit fond : des étiquettes.
  const words = found.fields.skills?.split(", ") ?? [];
  const chip = lines.find((l) => l.bg && words.includes(l.text) && far(l.bg, (inSide(l) ? m.colors?.sideBg : m.colors?.bg) ?? "#ffffff") > 5);
  const lists = chip ? { ...found.lists, skills: "chips" } : found.lists;

  const colors: Partial<Look["colors"]> = {
    text: val(text, "color"), h2: val(mainHeads, "color") ?? head.color, name: name?.color, job: job?.color, date: rest ? val(text, "color") : dated?.color, sideText: val(side.filter((l) => !words.includes(l.text)), "color") ?? val(side, "color"), chipBg: chip?.bg, chip: chip?.color, sideH2: val(sideHeads, "color"),
    bg: "#ffffff", sideBg: "#ffffff", ...m.colors,
  };
  colors.job ??= colors.text;
  colors.name ??= colors.h2;
  // Une seule couleur principale : la changer dans « Style » la change partout.
  const accent = (["sideBg", "headBg", "h2", "name", "rule", "job"] as const).map((k) => colors[k]).filter((c): c is string => !!c && vivid(c) > 40 && far(c, "#ffffff") > 60)[0] ?? colors.h2 ?? "#26272b";
  for (const k of COLORS) if (colors[k] && far(colors[k]!, accent) < 26) colors[k] = accent;

  const size = middle(text.map((l) => l.size ?? 0).filter(Boolean)) ?? 14;
  return cleanLook({
    side: "none", head: "full", photo: "left", rule: "none", align: "left", shape: "square", ...m,
    accent, colors, date, sep, sideIds, mainIds, labels, lists,
    fonts: [val(mainHeads, "font") ?? head.font, val(text, "font"), name?.font ?? head.font].map((f) => f ?? "Arimo"),
    px: { text: size, h2: middle((mainHeads.length ? mainHeads : sideHeads).map((l) => l.size ?? size * 1.25)), name: name?.size ?? size * 2.4, job: job?.size ?? size * 1.2, ...m.px },
    on: { upper: !!name && upper(name.text), last: !!name && plain(name.text).startsWith(plain(found.fields.nom ?? "?")), split: !!name?.split, nameBold: !!name?.bold, h2Bold: !!head.bold, jobBold: !!job?.bold, titleBold: (titleLine && DATES.test(titleLine.text.split(" | ")[0]) && titleLine.gap ? titleLine.gapBold : titleLine?.bold) ?? true, jobTitle: !!job?.font && job.font === name?.font && job.font !== val(text, "font"),
      capLast: !!name && !upper(name.text) && !!found.fields.nom && name.text.includes(found.fields.nom.toUpperCase()), photoCenter: !!m.photoCenter, pill: !!m.pill, wideH2: !!m.wideH2, nameMix: !!name?.mixed },
  });
}
