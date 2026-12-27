import type { Look } from "./cv-look.ts";
import type { Cv } from "./cv-model.ts";
import type { Row } from "../../editors/sheet-editor.ts";

/** Une ligne lue dans l'ancien CV, avec ce que le fichier dit de sa mise en forme (longueurs en px, feuille de 794). */
export interface Line {
  text: string; size?: number; x?: number; y?: number; w?: number; font?: string; bold?: boolean; color?: string; bg?: string; col?: "side" | "main";
  align?: string; border?: string; page?: number;
  /** Deux lignes réunies (nom sur deux lignes). */
  split?: boolean;
  /** Distance entre le début de la ligne et son deuxième morceau (« dates | poste »). */
  gap?: number;
  /** Ce deuxième morceau est-il en gras ? */
  gapBold?: boolean;
  /** Une partie de la ligne est en gras, l'autre non. */
  mixed?: boolean;
  /** Écrite lettre par lettre. */
  spaced?: boolean;
}
export type Imported = Pick<Cv, "fields" | "exp" | "edu" | "projects"> & {
  /** Lignes qu'on n'a pas su ranger. */
  rest: string[];
  /** Lignes repères, pour relever le style. */
  marks: { lines: Line[]; heads: [string, Line][]; name?: Line; job?: Line; contact?: Line };
  /** Présentation des listes : « text » (virgules), « bullets » (puces), sinon une par ligne. */
  lists: Record<string, string>;
};

export const plain = (s: string): string => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[’]/g, "'").trim();

const HEADINGS: [string, RegExp][] = [
  ["exp", /^(mes )?(experiences?|parcours|stages?|emplois?|work|employment|professional)( et stages?| professionnel(le)?s?| history| experiences?| background)*$/],
  ["edu", /^(mes |ma )?(formations?|diplomes?|etudes|scolarite|cursus|education|academic|parcours scolaire|training)( (et|and|&) (diplomes?|formations?|certifications?|training))?( scolaires?| background)?$/],
  ["projects", /^(mes )?(projets?|projects?|realisations?|portfolio)( personnels?| scolaires?| academiques?| personal)?$/],
  ["skills", /^(mes )?(competences?|skills?|savoir[- ]?faire|savoir[- ]?etre|logiciels?|informatique|outils?|atouts?|qualites?|technologies|expertise|soft skills|hard skills|technical skills|key skills)( (et|and|&) .{3,20}| cles?| techniques?| professionnelles?| informatiques?)?$/],
  ["langs", /^(mes )?(langues?|languages?)( etrangeres?| parlees?)?$/],
  ["certs", /^(certifications?|certificats?|habilitations?|permis|licen[cs]es)( (et|and|&) .{3,20})?$/],
  ["hobbies", /^(mes )?(centres? d'interets?|loisirs?|interets?|passions?|hobbies|interests?|activites?|divers)( (et|and|&) .{3,20}| extra-professionnelles?)?$/],
  ["profil", /^(mon |a )?(profil|propos|a propos( de moi)?|resume|presentation|objectifs?|accroche|about( me)?|summary|profile|objective|personal statement)( professionnel)?$/],
  ["contact", /^(contacts?|coordonnees|me contacter|informations?( personnelles)?|personal (details|information))$/],
];

const headingOf = (text: string): string | null => {
  const t = plain(text).replace(/[:•|_\-–—]+$/g, "").replace(/^[^a-z]+/, "").trim();
  return t.length > 40 ? null : (HEADINGS.find(([, re]) => re.test(t))?.[0] ?? null);
};
/** Titres écrits « C O N T A C T » : l'espace entre les mots est perdu, on le remet pour les titres courants. */
const WORDS = ["centres d'interets", "centres d'interet", "centre d'interet", "experiences professionnelles", "experience professionnelle", "parcours professionnel", "a propos de moi", "a propos", "savoir faire", "savoir etre", "work experience", "about me"];
function unspace(text: string): { text: string; spaced?: boolean } {
  if (!/^(\S ){3,}\S$/.test(text)) return { text };
  const joined = text.replaceAll(" ", "");
  const words = WORDS.find((w) => w.replaceAll(" ", "") === plain(joined))?.split(" ") ?? [joined];
  let at = 0;
  return { text: words.map((w) => joined.slice(at, (at += w.length))).join(" "), spaced: true };
}

const EMAIL = /[\w.+-]+@[\w-]+\.[\w.-]+\w/;
const PHONE = /(?:\+\d{1,3}[\s.-]?)?(?:\(0\)\s?)?\(?\d{1,4}\)?(?:[\s.-]?\d{2,4}){3,5}/;
const LINK = /(?:https?:\/\/)?(?:www\.)?(?:[a-z]{2}\.)?(?:linkedin\.com|github\.com|gitlab\.com|behance\.net)\/[\w\-/%.]+|https?:\/\/\S+/i;
const CITY = /\b\d{5},?\s+(\p{Lu}[\p{L}' -]{2,40})/u;

const MONTH = "(?:janv(?:ier)?|f[ée]vr?(?:ier)?|mars|avr(?:il)?|mai|juin|juil(?:let)?|ao[uû]t|sept(?:embre)?|oct(?:obre)?|nov(?:embre)?|d[ée]c(?:embre)?|jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|december|[ée]t[ée]|summer)\\.?";
const POINT = `(?:(?:\\d{1,2}[/.])?(?:\\d{1,2}[/.])?(?:${MONTH}\\s+)?(?:19|20)\\d{2})`;
const NOW = "(?:aujourd['’]hui|ce jour|pr[ée]sent|actuel(?:lement)?|en cours|now|today|current)";
export const DATES = new RegExp(`(?:(?:depuis|since|de|du|from|from the)\\s+)?(?:${MONTH}\\s*)?${POINT}(?:\\s*(?:-|–|—|à|a|au|to|until|/|>|→)\\s*(?:${MONTH}\\s*)?(?:${POINT}|${NOW}))?`, "i");
const BULLET = /^\s*[\ue000-\uf8ff•●▪◦‣∙·*✓➢►–—-]\s+/;

const trimEdges = (s: string) => s.replace(/^[\s|,;:•·()–—-]+|[\s|,;:•·(–—-]+$/g, "").replace(/\s{2,}/g, " ");

/** « Vendeuse, Maison Alba » ou « Vendeuse | Maison Alba » → poste et entreprise. */
function splitTitle(text: string): [string, string] {
  const m = /^(.+?)(?:\s+[|–—-]\s+|\s*\|\s*|\s+(?:chez|at|@)\s+|\s*,\s+)(.+)$/.exec(text);
  return m ? [trimEdges(m[1]), trimEdges(m[2])] : [trimEdges(text), ""];
}

/** Range les lignes d'une rubrique en blocs (poste, entreprise, dates, missions). */
export function entries(input: string[]): Row[] {
  const dated = input.map((l) => !BULLET.test(l) && DATES.test(l) && l.length < 140);
  const first = dated.indexOf(true);
  if (first < 0) return input.length ? [{ a: trimEdges(input[0]), d: input.slice(1).map((l) => l.replace(BULLET, "")).join("\n") }] : [];
  // Le titre est-il écrit avant la date ? On garde la même habitude pour tous les blocs.
  const lead = Math.min(first, 2);
  const starts = dated.flatMap((d, i) => (d ? [Math.max(0, i - lead)] : []));
  const rows: Row[] = [];
  starts.forEach((start, n) => {
    const end = starts[n + 1] ?? input.length;
    if (end <= start) return;
    const block = input.slice(start, end);
    const at = block.findIndex((l) => !BULLET.test(l) && DATES.test(l));
    const date = DATES.exec(block[at])![0].trim();
    const heads: string[] = [];
    const tasks: string[] = [];
    let bullet = false;
    block.forEach((l, i) => {
      const text = trimEdges(i === at ? l.replace(date, " ") : l.replace(BULLET, ""));
      if (!text) return;
      if (BULLET.test(l)) { tasks.push(text); bullet = true; }
      // Suite d'une ligne trop longue.
      else if (bullet) tasks[tasks.length - 1] += ` ${text}`;
      else if (heads.length && i !== at && /^\p{Ll}/u.test(text) && !tasks.length) heads[heads.length - 1] += ` ${text}`;
      else if (i <= at || (heads.length < 2 && !tasks.length && text.length < 80)) heads.push(text);
      else if (tasks.length && /^\p{Ll}/u.test(text)) tasks[tasks.length - 1] += ` ${text}`;
      else tasks.push(text);
    });
    const [a, b] = heads.length > 1 ? [heads[0], heads.slice(1).join(", ")] : splitTitle(heads[0] ?? "");
    rows.push({ a, b, c: date, d: tasks.join("\n") });
  });
  return rows;
}

/** Relit un ancien CV. Rien n'est inventé : ce qui n'est pas reconnu est rendu dans `rest`. */
export function parseCv(lines: Line[]): Imported {
  let heading = false;
  const clean = lines.map((l) => ({ ...l, ...unspace(l.text.slice(0, 2000).replace(/\s+/g, " ").trim()) })).filter((l) => l.text)
    // En haut du CV, « Nom | e-mail | ville » sur une ligne sont des informations séparées.
    .flatMap((l) => { heading ||= !!headingOf(l.text); return heading ? [l] : l.text.split(" | ").map((text) => ({ ...l, text })); });
  // « LINA » puis « MOREL » : le plus gros texte du CV, sur deux lignes, est le nom.
  const max = Math.max(0, ...clean.map((l) => l.size ?? 0));
  const at = clean.findIndex((l, i) => max > 0 && l.size === max && clean[i + 1]?.size === max && [l, clean[i + 1]].every((x) => /^\p{L}[\p{L}'’-]+$/u.test(x.text) && !headingOf(x.text)));
  if (at >= 0) clean.splice(at, 2, { ...clean[at], text: `${clean[at].text} ${clean[at + 1].text}`, split: true });
  const all = clean.map((l) => l.text).join("\n");
  const fields: Row = {};
  const found = { email: EMAIL.exec(all)?.[0], lien: LINK.exec(all)?.[0], ville: CITY.exec(all)?.[1]?.trim() };
  for (const [k, v] of Object.entries(found)) if (v) fields[k] = v.replace(/^https?:\/\/(www\.)?/, "");
  const phone = clean.map((l) => l.text).filter((t) => !DATES.test(t) || /\+?\d{2}[ .]\d{2}[ .]\d{2}/.test(t)).map((t) => PHONE.exec(t)?.[0]).find((p) => p && p.replace(/\D/g, "").length >= 9);
  if (phone) fields.tel = phone.trim();

  const sections: Record<string, string[]> = { top: [] };
  const top: Line[] = [];
  const heads: [string, Line][] = [];
  let current = "top";
  // Deux colonnes : le nom peut arriver après la dernière rubrique de la première colonne. Il ouvre un nouvel en-tête.
  const second = Math.max(0, ...clean.filter((l) => l.size !== max).map((l) => l.size ?? 0));
  const big = max > second * 1.2 ? clean.find((l) => l.size === max && /^\p{L}[\p{L}'’.-]*(\s+\p{L}[\p{L}'’.-]*){1,3}$/u.test(l.text) && !headingOf(l.text)) : undefined;
  // Puces dessinées et non écrites : on les reconnaît au retrait.
  const startOf = (l: Line) => (l.gap && DATES.test(l.text.split(" | ")[0]) ? l.x! + l.gap : l.x!);
  const indent = (section: string, line: Line): string => {
    if (!/^(exp|edu|projects)$/.test(section) || line.x === undefined || BULLET.test(line.text) || DATES.test(line.text)) return line.text;
    const near = clean.filter((l) => l.page === line.page && !headingOf(l.text) && Math.abs(startOf(l) - line.x!) < 40 && Math.abs(l.y! - line.y!) < 200);
    const dx = line.x - Math.min(...near.map(startOf));
    return dx > 6 && dx < 40 && !line.bold ? `• ${line.text}` : line.text;
  };
  for (const line of clean) {
    const heading = headingOf(line.text);
    if (line === big) current = "top";
    if (heading) { if (!heads.some(([id]) => id === heading)) heads.push([heading, line]); current = heading; sections[current] ??= []; continue; }
    (sections[current] ??= []).push(indent(current, line));
    if (current === "top" || current === "contact") top.push(line);
  }

  const contactLine = (t: string) => EMAIL.test(t) || LINK.test(t) || CITY.test(t) || (!!phone && t.includes(phone)) || /^(curriculum vitae|cv|n[ée]e? le|\d+ ans|permis|adresse|t[ée]l)/i.test(t);
  const isName = (t: string) => /^\p{L}[\p{L}'’.-]*(\s+\p{L}[\p{L}'’.-]*){1,3}$/u.test(t) && t.length < 45 && !contactLine(t);
  const candidates = [...top, ...clean].filter((l) => isName(l.text) && !headingOf(l.text));
  const biggest = Math.max(0, ...candidates.map((l) => l.size ?? 0));
  const nameLine = (biggest ? candidates.find((l) => l.size === biggest) : candidates[0]);
  const name = nameLine?.text;
  if (name) {
    const words = name.split(" ");
    // « Camille MARTIN » ou « MARTIN Camille » : le nom est souvent en majuscules.
    const isUpper = (w: string) => w.length > 1 && w === w.toUpperCase();
    const upper = words.filter(isUpper);
    const mixed = upper.length > 0 && upper.length < words.length;
    const nice = (w: string) => w.toLowerCase().replace(/(^|[-' ])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());
    fields.prenom = nice((mixed ? words.filter((w) => !isUpper(w)) : words.slice(0, 1)).join(" "));
    fields.nom = nice((mixed ? upper : words.slice(1)).join(" "));
  }
  // Lignes libres du haut : un métier, parfois une ville. La ville est écrite près de l'e-mail ou du téléphone, avec
  // une majuscule à chaque mot ; le métier suit le nom.
  const near = [...sections.top, ...(sections.contact ?? [])];
  // Un monogramme (« LM ») n'est pas un métier.
  const left = sections.top.filter((t) => t !== name && !contactLine(t) && !/^\p{Lu}{1,3}$/u.test(t));
  const isPlace = (t: string) => /^\p{Lu}[\p{L}'-]+( \p{Lu}[\p{L}'-]+){0,2}$/u.test(t) && t !== name;
  const touches = (i: number) => [i - 2, i - 1, i + 1].some((j) => near[j] && (EMAIL.test(near[j]) || (!!phone && near[j].includes(phone))));
  if (!fields.ville) {
    const places = near.filter((t, i) => isPlace(t) && touches(i));
    // S'il n'y a qu'une ligne libre, c'est le métier.
    const place = places.findLast((t) => !left.includes(t) || left.length > 1);
    if (place) fields.ville = place;
  }
  const free = left.filter((t) => t !== fields.ville);
  left.length = 0;
  left.push(...free);
  if (left[0] && left[0].length < 90) fields.titre = trimEdges(left.shift()!);
  const only = (t: string) => t.length < 60 && contactLine(t) && !DATES.test(t);
  const flat = (key: string) => (sections[key] ?? []).filter((t) => !contactLine(t) || key === "certs").flatMap((t) => t.split(" | ")).map((t) => trimEdges(t.replace(BULLET, ""))).filter(Boolean);
  if (sections.profil) fields.profil = sections.profil.filter((t) => !only(t)).join(" ");
  else if (left.length && left.join(" ").length > 60) fields.profil = left.splice(0).join(" ");
  const lists: Record<string, string> = {};
  for (const key of ["skills", "langs", "certs", "hobbies"]) if (sections[key]) {
    fields[key] = flat(key).join(", ").replace(/,\s*,/g, ",");
    lists[key] = sections[key].every((t) => BULLET.test(t)) ? "bullets" : sections[key].some((t) => t.includes(",")) ? "text" : "list";
  }
  return {
    fields,
    exp: entries((sections.exp ?? []).filter((t) => !only(t))),
    edu: entries((sections.edu ?? []).filter((t) => !only(t))),
    projects: entries((sections.projects ?? []).filter((t) => !only(t))),
    rest: left,
    lists,
    marks: { lines: clean, heads, name: nameLine, job: fields.titre ? top.find((l) => l !== nameLine && l.text.includes(fields.titre)) : undefined, contact: clean.find((l) => EMAIL.test(l.text)) ?? clean.find((l) => !!phone && l.text.includes(phone)) },
  };
}

interface Piece { x: number; y: number; w: number; size: number; text: string; font?: string; bold?: boolean }

/** Morceaux d'une même hauteur réunis en lignes ; un grand vide devient « | ». */
function rowsOf(list: Piece[]): Line[] {
  const rows: Piece[][] = [];
  for (const p of [...list].sort((a, b) => a.y - b.y || a.x - b.x)) {
    const row = rows.at(-1);
    if (row && Math.abs(row[0].y - p.y) < Math.max(2, p.size * 0.45)) row.push(p); else rows.push([p]);
  }
  return rows.map((row) => {
    row.sort((a, b) => a.x - b.x);
    let text = "";
    let end = 0;
    for (const p of row) { const gap = p.x - end; text += !text ? "" : gap > p.size * 1.1 ? " | " : gap > p.size * 0.12 ? " " : ""; text += p.text; end = p.x + p.w; }
    // La mise en forme est celle du premier vrai mot (pas celle de la puce).
    const lead = row.find((p) => /[\p{L}\d]/u.test(p.text)) ?? row[0];
    const second = row.find((p, i) => i > 0 && p.x - row[i - 1].x - row[i - 1].w > p.size * 1.1 && /[\p{L}\d]/u.test(p.text));
    return { text: text.replace(/^([\ue000-\uf8ff•●▪◦‣·–-])\s*(?:\|\s*)?/, "$1 "), size: Math.round(Math.max(...row.map((p) => p.size)) * 10) / 10, x: lead.x, y: lead.y, w: end - lead.x, font: lead.font, bold: lead.bold, gap: second && second.x - lead.x, gapBold: second?.bold, mixed: !lead.bold && row.some((p) => p.bold && p.text.length > 1) };
  });
}

/** Vide vertical que rien ne traverse, avec un vrai texte de chaque côté (pas seulement des dates ou des puces). */
export function gutter(items: Piece[]): number | null {
  const sorted = [...items].sort((a, b) => a.x - b.x);
  const size = sorted[Math.floor(sorted.length / 2)]?.size ?? 10;
  const top = Math.min(...items.map((p) => p.y));
  const real = (side: Piece[]) => new Set(side.filter((p) => p.text.trim().length > 2 && !DATES.test(p.text)).map((p) => Math.round(p.y / 4))).size;
  let best: { x: number; gap: number } | null = null;
  let end = -Infinity;
  sorted.forEach((p, i) => {
    const gap = p.x - end;
    if (i && gap > size * 1.4 && gap > (best?.gap ?? 0) && real(sorted.slice(0, i)) > 1 && real(sorted.slice(i)) > 1) best = { x: p.x - gap / 2, gap };
    end = Math.max(end, p.x + p.w);
  });
  const x = (best as { x: number } | null)?.x ?? null;
  // Des dates à droite, sans rien d'autre avant plus bas : ce n'est pas encore une colonne.
  const right = x === null ? [] : items.filter((p) => p.x >= x && p.text.trim());
  const text = Math.min(...right.filter((p) => !DATES.test(p.text)).map((p) => p.y));
  if (right.some((p) => DATES.test(p.text) && p.y < text - 40)) return null;
  // Première ligne « titre … date » : elle est encore au-dessus des colonnes.
  const head = items.filter((p) => p.y - top < 3 && x !== null && p.x >= x);
  return head.length && head.every((p) => DATES.test(p.text) && p.text.length < 30) ? null : x;
}

/** Remet les morceaux d'une page de PDF en lignes : d'abord ce qui prend toute la largeur, puis colonne par colonne. */
export function toLines(pieces: Piece[]): Line[] {
  const items = pieces.filter((p) => p.text.trim()).sort((a, b) => a.y - b.y);
  if (items.length < 4) return rowsOf(items);
  const heights = [...new Set(items.map((p) => p.y))];
  for (const y of heights) {
    const below = items.filter((p) => p.y >= y - 1);
    const x = gutter(below);
    if (x === null) continue;
    return [...rowsOf(items.filter((p) => p.y < y - 1)), ...toLines(below.filter((p) => p.x < x)), ...toLines(below.filter((p) => p.x >= x))];
  }
  return rowsOf(items);
}

/** Lit un fichier PDF, DOCX ou texte sur l'appareil : contenu, photo et style. Lance « scan » si le PDF ne contient que des images. */
export async function readCvFile(file: File): Promise<{ found: Imported; look?: Look; photo?: Blob }> {
  const kind = String.fromCharCode(...new Uint8Array(await file.slice(0, 4).arrayBuffer()));
  if (kind === "%PDF") {
    const [{ openPdf }, { fontLike, isBoldName }, { scanPage }] = await Promise.all([import("../../../core/pdf/open-pdf.ts"), import("./cv-look.ts"), import("./cv-scan.ts")]);
    const pdf = await openPdf(await file.arrayBuffer(), undefined, true);
    try {
      const lines: Line[] = [];
      for (let i = 1; i <= Math.min(pdf.numPages, 8); i++) {
        const page = await pdf.getPage(i);
        // Longueurs ramenées à la largeur de notre feuille.
        const view = page.getViewport({ scale: 794 / page.getViewport({ scale: 1 }).width });
        const { items, styles } = await page.getTextContent();
        await page.getOperatorList();
        const names = new Map<string, string>();
        const nameOf = (id: string) => { if (!names.has(id)) names.set(id, page.commonObjs.has(id) ? String(page.commonObjs.get(id)?.name ?? "") : ""); return names.get(id)!; };
        lines.push(...toLines(items.flatMap((it) => {
          if (!("str" in it)) return [];
          const [x, y] = view.convertToViewportPoint(it.transform[4], it.transform[5]);
          const name = nameOf(it.fontName);
          return [{ text: it.str, x, y, w: it.width * view.scale, size: Math.hypot(it.transform[2], it.transform[3]) * view.scale, font: fontLike(name, styles[it.fontName]?.fontFamily === "serif"), bold: isBoldName(name) }];
        })).map((l) => ({ ...l, page: i })));
      }
      if (!lines.length) throw new Error("scan");
      const found = parseCv(lines);
      // Le style est un plus : s'il ne peut pas être lu, le contenu est importé quand même.
      return { found, ...(await scanPage(await pdf.getPage(1), found).catch((error) => { console.error(error); return {}; })) };
    } finally { await pdf.loadingTask.destroy(); }
  }
  if (kind.startsWith("PK")) {
    try {
      const { lines, look, photo } = await (await import("./cv-docx.ts")).readDocx(await file.arrayBuffer());
      const found = parseCv(lines);
      return { found, look: look(found), photo };
    } catch (error) { console.error(error); }
    const { default: mammoth } = await import("mammoth");
    const { value } = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
    return { found: parseCv(value.split("\n").map((text) => ({ text }))) };
  }
  if (/\.(txt|md|rtf)$/i.test(file.name) || file.type.startsWith("text/")) return { found: parseCv((await file.text()).split("\n").map((text) => ({ text }))) };
  throw new Error("format");
}
