import { h } from "../../dom.ts";
import { tr } from "../../../i18n/tr.ts";
import { lines, type Row } from "../../editors/sheet-editor.ts";
import { list, MAIN_ORDER, SECTIONS, type Cv } from "./cv-model.ts";
import type { Look } from "./cv-look.ts";
import { designOf, type CvTemplate } from "./cv-templates.ts";
import "./cv-sheet.css";
import "../../editors/sheet-fonts.css";

type Item = Node | null | false;
const div = (name: string, ...children: Item[]) => h(`div.${name}` as "div", {}, ...children);

const linkOf = (key: string, value: string): string => (key === "email" ? `mailto:${value}` : key === "tel" ? `tel:${value.replace(/[^\d+]/g, "")}` : `https://${value.replace(/^https?:\/\//, "")}`);

/** « Excel 4/5 » affiche une note, seulement si la personne l'a écrite elle-même. */
function skill(text: string, style: CvTemplate["skills"]): HTMLElement {
  const note = /^(.*?)\s*(\d)\s*\/\s*5$/.exec(text);
  const name = note ? note[1] : text;
  const dots = note && h("span.cv-dots", {}, ...Array.from({ length: 5 }, (_, i) => h(i < Number(note[2]) ? "i.on" : "i")));
  return h(style === "inline" || style === "list" || style === "dots" ? "li" : "li.cv-chip" as "li", {}, h("span", {}, name), dots);
}

class Pieces {
  readonly cv: Cv;
  readonly t: CvTemplate;
  /** Style de l'ancien CV, seulement si c'est lui qui est affiché. */
  readonly look?: Look;
  private rank = 0;
  constructor(cv: Cv, t: CvTemplate) { this.cv = cv; this.t = t; if (t.layout === "import") this.look = cv.look; }

  photo(): Item { return !!this.cv.photo && h("img.cv-photo", { src: this.cv.photo, alt: "" }); }

  name(split = false): HTMLElement {
    const { prenom = "", nom: last = "" } = this.cv.fields;
    const nom = this.look?.on.capLast ? last.toUpperCase() : last;
    if (this.look?.on.last) return h("p.cv-name", {}, `${nom} ${prenom}`.trim() || tr("Votre nom", "Your name"));
    const full = [prenom, nom].filter(Boolean).join(" ") || tr("Votre nom", "Your name");
    return (split || this.look?.on.nameMix) && prenom && nom ? h("p.cv-name", {}, h("span", {}, prenom), " ", h("b", {}, nom)) : h("p.cv-name", {}, full);
  }
  job(): Item { return !!this.cv.fields.titre && h("p.cv-job", {}, this.cv.fields.titre); }
  title(split = false): HTMLElement { return div("cv-title", this.name(split), this.job()); }

  private get contacts(): HTMLElement[] {
    const f = this.cv.fields;
    return (["email", "tel", "ville", "lien"] as const).filter((k) => f[k]).map((k) => (k === "ville" ? h("p", {}, f[k]) : h("p", {}, h("a", { href: linkOf(k, f[k]) }, f[k]))));
  }
  /** Coordonnées sur une ligne. */
  contactLine(): Item { return this.contacts.length > 0 && div("cv-contacts", ...this.contacts); }
  initials(): HTMLElement { const f = this.cv.fields; return h("p.cv-mono", {}, `${f.prenom?.[0] ?? ""}${f.nom?.[0] ?? ""}`.toUpperCase() || "CV"); }

  private entry(r: Row): HTMLElement {
    // Poste et entreprise étaient sur la même ligne : ils y restent.
    const sep = this.look?.sep;
    const what = div("cv-what", h("h3", {}, sep ? [r.a, r.b].filter(Boolean).join(sep) : r.a || r.b || ""), !sep && !!(r.a && r.b) && h("p.cv-where", {}, r.b), lines(r.d).length > 0 && h("ul.cv-tasks", {}, ...lines(r.d).map((s) => h("li", {}, s.replace(/^[-•*]\s*/, "")))));
    return div("cv-item", !!r.c && h("p.cv-date", {}, r.c), h("i.cv-dot"), what);
  }

  private body(id: string): Item[] {
    const { cv, t } = this;
    const rows = { exp: cv.exp, edu: cv.edu, projects: cv.projects }[id];
    if (rows) return rows.filter((r) => r.a || r.b).map((r) => this.entry(r));
    if (id === "contact") return this.contacts;
    if (id === "profil") return lines(cv.fields.profil).map((s) => h("p", {}, s));
    const items = list(cv.fields[id]);
    const style = this.look?.lists[id];
    if (style && items.length) return [style === "text" ? h("p", {}, items.join(", ")) : h((style === "chips" ? "ul.cv-list.sk-chips" : `ul.cv-list.is-${style}`) as "ul", {}, ...items.map((s) => skill(s, style === "chips" ? "chips" : "list")))];
    return items.length ? [h(`ul.cv-list.sk-${id === "skills" ? t.skills : t.skills === "inline" ? "inline" : "list"}` as "ul", {}, ...items.map((s) => skill(s, id === "skills" ? t.skills : "list")))] : [];
  }

  section(id: string): Item {
    if (this.cv.hidden?.includes(id)) return null;
    const body = this.body(id);
    if (!body.length) return null;
    this.rank++;
    const label = this.look?.labels[id] ?? SECTIONS[id];
    return h(`section.cv-sec.sec-${id}` as "section", {}, label !== "" && h("h2", {}, this.t.head === "number" ? h("span.cv-num", {}, String(this.rank).padStart(2, "0")) : null, h("span", {}, label), h("i.cv-rule")), div("cv-content", ...body));
  }
  sections(ids: string[]): Item[] { return ids.map((id) => this.section(id)); }
  /** Rubriques longues, dans l'ordre choisi par la personne. */
  main(): Item[] { return this.sections([...new Set([...(this.cv.order ?? []), ...MAIN_ORDER])].filter((id) => MAIN_ORDER.includes(id))); }
}

const SIDE = ["contact", "skills", "langs", "certs", "hobbies"];
const REST = ["skills", "langs", "certs", "hobbies"];

/** Une mise en page = un ordre et un regroupement des mêmes morceaux ; le texte reste dans un ordre logique pour les robots de tri. */
const LAYOUTS: Record<string, (p: Pieces) => Item[]> = {
  single: (p) => [div("cv-head", p.photo(), div("cv-title", p.name(), p.job(), p.contactLine())), div("cv-main", ...p.main(), ...p.sections(REST))],
  centered: (p) => [div("cv-head", p.photo(), p.title(), p.contactLine()), div("cv-main", ...p.main(), div("cv-pair", ...p.sections(REST)))],
  dates: (p) => [div("cv-head", div("cv-title", p.name(), p.job(), p.contactLine()), p.photo()), div("cv-main", ...p.main(), ...p.sections(REST))],
  side: (p) => [div("cv-side", p.photo(), ...p.sections(SIDE)), div("cv-main", p.title(true), ...p.main())],
  tint: (p) => [div("cv-main", p.title(), ...p.main()), div("cv-side", p.photo(), ...p.sections(SIDE))],
  banner: (p) => [div("cv-head", p.photo(), p.title(true)), div("cv-main", ...p.main()), div("cv-side", ...p.sections(SIDE))],
  minimal: (p) => [div("cv-head", p.title(true), p.photo()), div("cv-main", ...p.main()), div("cv-side", ...p.sections(SIDE))],
  split: (p) => [div("cv-head", p.photo(), p.title(true), p.contactLine()), div("cv-main", ...p.sections(["profil"]), div("cv-half", div("cv-col", ...p.sections(["exp", "projects"])), div("cv-col", ...p.sections(["edu", ...REST]))))],
  swiss: (p) => [div("cv-head", p.name(true), div("cv-line", p.job(), p.contactLine())), div("cv-main", ...p.main()), div("cv-side", p.photo(), ...p.sections(REST))],
  timeline: (p) => [div("cv-head", p.photo(), p.title(true), p.contactLine()), div("cv-main", ...p.main()), div("cv-side", ...p.sections(REST))],
  portrait: (p) => [div("cv-head", p.photo(), div("cv-title", p.name(true), p.job(), ...p.sections(["profil"]))), div("cv-side", ...p.sections(SIDE)), div("cv-main", ...p.sections(["exp", "projects", "edu"]))],
  cards: (p) => [div("cv-head", p.photo(), p.title(), p.contactLine()), div("cv-main", ...p.main()), div("cv-side", ...p.sections(REST))],
  strip: (p) => [div("cv-band", p.initials()), div("cv-page", div("cv-head", p.title(), p.photo()), p.contactLine(), div("cv-main", ...p.main(), div("cv-pair", ...p.sections(REST))))],
  medal: (p) => [div("cv-head", p.title(true)), div("cv-seal", p.photo() || p.initials()), p.contactLine(), div("cv-main", ...p.main()), div("cv-side", ...p.sections(REST))],
  footer: (p) => [div("cv-head", p.photo(), p.title(), p.contactLine()), div("cv-main", ...p.main()), div("cv-foot", ...p.sections(REST))],
  import: (p) => {
    const l = p.look!;
    const at = (where: Look["photo"][]) => where.includes(l.photo) && p.photo();
    const placed = [...l.sideIds, ...l.mainIds];
    // Même ordre que dans l'ancien CV ; la personne peut ensuite déplacer les rubriques principales.
    const main = [...l.mainIds, ...[...MAIN_ORDER, ...REST].filter((id) => !placed.includes(id))];
    const moved = [...new Set([...(p.cv.order ?? []), ...main])].filter((id) => MAIN_ORDER.includes(id) && main.includes(id));
    const head = div(`cv-head.ph-${l.photo}`, at(["left", "right", "top"]), div("cv-title", p.name(l.on.split), p.job(), !placed.includes("contact") && p.contactLine()));
    const mainPart = div("cv-main", l.head === "main" && head, ...p.sections(main.map((id) => (MAIN_ORDER.includes(id) ? moved.shift()! : id))));
    return [l.head === "full" && head, l.side !== "none" ? div("cv-side", at(["side"]), l.head === "side" && head, ...p.sections(l.sideIds)) : false, mainPart];
  },
  frame: (p) => [div("cv-page", div("cv-head", p.photo(), p.title(), p.contactLine()), div("cv-main", ...p.main()), div("cv-pair", ...p.sections(REST)))],
};

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const light = (c: number[]) => c.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
/** Couleur assez foncée pour du texte sur papier blanc (contraste 4,5). */
export function inkOf(hex: string): string {
  let c = rgb(hex);
  while (1.05 / (light(c) + 0.05) < 4.6) c = c.map((v) => v * 0.94);
  return `rgb(${c.map(Math.round).join(", ")})`;
}

/** Applique à la feuille le style relevé dans l'ancien CV. */
function dress(el: HTMLElement, l: Look, accent: string, zoom: number, font?: string): void {
  const kebab = (k: string) => k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
  for (const [k, v] of Object.entries(l.colors)) el.style.setProperty(`--c-${kebab(k)}`, !v ? "transparent" : v === l.accent ? accent : v);
  for (const [k, v] of Object.entries(l.px)) el.style.setProperty(`--p-${kebab(k)}`, ["h2", "name", "job", "before", "after"].includes(k) ? `${v / l.px.text}em` : k === "line" ? String(v) : `${v}px`);
  el.style.setProperty("--name-font", `"${font || l.fonts[2]}"`);
  el.style.fontSize = `${l.px.text * zoom}px`;
  el.classList.add(`side-${l.side}`, `at-${l.head}`, `rule-${l.rule}`, `date-${l.date}`, `align-${l.align}`, `salign-${l.sideAlign}`, ...Object.entries(l.on).filter(([, v]) => v).map(([k]) => `is-${kebab(k)}`));
  if (l.colors.headBg) el.classList.add("has-band");
  if (l.colors.h2bg) el.classList.add("has-h2bg");
}

export function sheet(cv: Cv): HTMLElement {
  const t = designOf(cv);
  const el = h(`div.cv.lay-${t.layout}.head-${t.head}` as "div", {}, ...LAYOUTS[t.layout](new Pieces(cv, t)).filter((n): n is Node => !!n));
  const color = /^#[\da-f]{6}$/i.test(cv.color) ? cv.color : t.color;
  el.style.setProperty("--cv", color);
  el.style.setProperty("--ink", inkOf(color));
  el.style.setProperty("--on", 1.05 / (light(rgb(color)) + 0.05) >= 4.5 ? "#ffffff" : "#17181c");
  el.style.setProperty("--title", `"${cv.font || t.fonts[0]}"`);
  el.style.setProperty("--text", `"${cv.font || t.fonts[1]}"`);
  const zoom = Math.min(1.3, Math.max(0.7, cv.scale ?? 1));
  el.style.fontSize = `${14 * zoom}px`;
  if (t.layout === "import") dress(el, cv.look!, color, zoom, cv.font);
  return el;
}

/** Blocs à ne pas couper entre deux pages. */
export const CV_BLOCKS = "h2, .cv-item";
