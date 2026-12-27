import { tr } from "../../../i18n/tr.ts";
import { IMPORTED, lookTemplate } from "./cv-look.ts";
import type { Cv, PhotoShape, SAMPLES } from "./cv-model.ts";

export type Kind = "simple" | "modern" | "elegant" | "creative" | "student" | "ats";

export interface CvTemplate {
  id: string;
  name: string;
  kinds: Kind[];
  /** Mise en page (fonction dans cv-sheet.ts, style dans cv-sheet.css). */
  layout: string;
  color: string;
  /** Police des titres, puis du texte. */
  fonts: [string, string];
  /** Titres de rubrique. */
  head: "plain" | "line" | "bar" | "pill" | "caps" | "rule" | "box" | "number";
  skills: "list" | "chips" | "outline" | "inline" | "dots";
  shape: PhotoShape;
  sample: keyof typeof SAMPLES;
  /** Portrait d'exemple dans la galerie. */
  face?: 1 | 2;
}

export const KINDS: Record<Kind, string> = {
  simple: tr("Simple", "Simple"), modern: tr("Moderne", "Modern"), elegant: tr("Élégant", "Elegant"), creative: tr("Créatif", "Creative"), student: tr("Étudiant et stage", "Student"), ats: tr("Sans photo, lu par les robots", "No photo, ATS friendly"),
};

const S = "Schibsted Grotesk";
const make = (id: string, name: string, kinds: string, layout: string, color: string, fonts: [string, string], head: CvTemplate["head"], skills: CvTemplate["skills"], shape: PhotoShape, sample: CvTemplate["sample"], face?: 1 | 2): CvTemplate =>
  ({ id, name, kinds: kinds.split(" ") as Kind[], layout, color, fonts, head, skills, shape, sample, face });

/** Les 50 modèles. Chacun a sa propre combinaison de mise en page, titres, polices et compétences. */
export const TEMPLATES: CvTemplate[] = [
  make("clair", tr("Clair", "Clear"), "simple ats", "single", "#16204a", [S, S], "line", "inline", "circle", "vente"),
  make("rivage", tr("Rivage", "Shore"), "modern", "side", "#12355b", ["Montserrat", "Lato"], "caps", "list", "circle", "vente", 1),
  make("menthe", tr("Menthe", "Mint"), "modern student", "tint", "#0b7a55", ["Poppins", "Poppins"], "plain", "chips", "rounded", "stage", 2),
  make("banniere", tr("Bannière", "Banner"), "modern", "banner", "#2546eb", ["Poppins", "Lato"], "bar", "chips", "circle", "tech"),
  make("orsay", "Orsay", "elegant", "centered", "#3a3a3a", ["Playfair Display", "Lato"], "rule", "inline", "circle", "cadre"),
  make("terminal", "Terminal", "modern", "split", "#0f766e", ["Space Grotesk", S], "number", "outline", "square", "tech"),
  make("affiche", tr("Affiche", "Poster"), "creative", "swiss", "#e0391f", ["Oswald", "Roboto Condensed"], "plain", "list", "square", "design"),
  make("ligne", tr("Ligne du temps", "Timeline"), "modern", "timeline", "#7c3aed", ["Raleway", "Lato"], "caps", "dots", "circle", "sante", 2),
  make("harvard", tr("Université", "University"), "simple ats elegant", "dates", "#1f2937", ["Source Serif 4", "Source Serif 4"], "line", "inline", "square", "cadre"),
  make("galerie", tr("Galerie", "Gallery"), "creative", "portrait", "#b4532a", ["Playfair Display", "Raleway"], "plain", "outline", "portrait", "design", 1),
  make("cartes", tr("Cartes", "Cards"), "modern creative", "cards", "#4f46e5", ["Poppins", "Poppins"], "plain", "chips", "squircle", "tech"),
  make("ruban", tr("Ruban", "Ribbon"), "simple modern", "strip", "#be123c", ["Lato", "Lato"], "bar", "list", "circle", "vente"),
  make("medaillon", tr("Médaillon", "Medallion"), "elegant", "medal", "#7a5c2e", ["Lora", "Lato"], "rule", "inline", "circle", "sante", 2),
  make("trio", "Trio", "simple", "footer", "#0e7490", ["Raleway", "Raleway"], "line", "list", "rounded", "metier"),
  make("cadre", tr("Cadre", "Frame"), "elegant", "frame", "#5b2333", ["Playfair Display", "Lora"], "caps", "inline", "arch", "cadre"),
  make("campus", "Campus", "student", "side", "#ea580c", ["Poppins", "Lato"], "pill", "list", "circle", "stage", 2),
  make("premier", tr("Premier emploi", "First job"), "student simple ats", "single", "#0b7a55", ["Lato", "Lato"], "bar", "inline", "circle", "stage"),
  make("corail", tr("Corail", "Coral"), "creative student", "banner", "#f0563d", ["Raleway", "Raleway"], "pill", "outline", "rounded", "stage", 1),
  make("nordique", tr("Nordique", "Nordic"), "simple", "minimal", "#334155", ["Montserrat", "Montserrat"], "caps", "list", "square", "design"),
  make("atelier", "Atelier", "creative", "cards", "#c2410c", ["Oswald", "Lato"], "caps", "outline", "hexagon", "metier"),
  make("lavande", tr("Lavande", "Lavender"), "modern elegant", "tint", "#6d5bd0", ["Raleway", "Lato"], "rule", "dots", "circle", "sante", 1),
  make("signature", "Signature", "elegant", "minimal", "#7f1d1d", ["Playfair Display", "Source Serif 4"], "plain", "list", "portrait", "cadre"),
  make("chantier", tr("Chantier", "Workshop"), "modern", "side", "#92400e", ["Oswald", "Roboto Condensed"], "bar", "list", "square", "metier"),
  make("code", "Code", "modern ats", "dates", "#1d4ed8", ["Space Grotesk", "Space Grotesk"], "number", "outline", "square", "tech"),
  make("jardin", tr("Jardin", "Garden"), "creative elegant", "portrait", "#3f6212", ["Lora", "Lato"], "line", "chips", "arch", "sante", 2),
  make("metro", tr("Métro", "Metro"), "creative modern", "timeline", "#db2777", ["Montserrat", S], "pill", "outline", "circle", "design", 1),
  make("notaire", tr("Notaire", "Classic serif"), "elegant ats", "single", "#292524", ["Merriweather", "Merriweather"], "rule", "inline", "circle", "cadre"),
  make("marine", tr("Marine", "Navy"), "modern", "split", "#1e3a8a", ["Raleway", "Lato"], "bar", "list", "circle", "cadre"),
  make("soleil", tr("Soleil", "Sunshine"), "creative student", "medal", "#ca8a04", ["Poppins", "Poppins"], "pill", "chips", "blob", "stage", 1),
  make("gazette", tr("Gazette", "Gazette"), "creative elegant", "centered", "#111111", ["Playfair Display", "Source Serif 4"], "line", "inline", "square", "design"),
  make("clinique", tr("Clinique", "Clinic"), "simple modern", "strip", "#0284c7", ["Lato", "Lato"], "caps", "dots", "rounded", "sante", 2),
  make("bloc", tr("Bloc", "Block"), "creative modern", "swiss", "#111827", ["Montserrat", "Montserrat"], "box", "outline", "square", "tech"),
  make("olive", tr("Olive", "Olive"), "elegant", "tint", "#4d5b2a", ["Lora", "Lora"], "caps", "list", "arch", "design", 1),
  make("express", "Express", "simple ats", "footer", "#374151", ["Roboto Condensed", "Roboto Condensed"], "bar", "inline", "square", "metier"),
  make("rose", tr("Rose poudré", "Dusty rose"), "elegant creative", "side", "#9d4b63", ["Playfair Display", "Lato"], "rule", "list", "arch", "sante", 2),
  make("horizon", tr("Horizon", "Horizon"), "modern", "banner", "#0f3d3e", ["Lora", "Lato"], "line", "list", "square", "cadre"),
  make("pixel", "Pixel", "creative student", "cards", "#0891b2", ["Space Grotesk", "Space Grotesk"], "box", "chips", "square", "tech"),
  make("lettres", tr("Belles lettres", "Letters"), "elegant simple", "dates", "#6b2737", ["Lora", "Source Serif 4"], "plain", "inline", "circle", "design"),
  make("equilibre", tr("Équilibre", "Balance"), "simple modern", "split", "#475569", ["Poppins", "Poppins"], "line", "dots", "circle", "vente", 1),
  make("vinyle", tr("Vinyle", "Vinyl"), "creative", "portrait", "#18181b", ["Oswald", "Lato"], "box", "list", "circle", "design", 2),
  make("stagiaire", tr("Stage", "Internship"), "student", "timeline", "#2563eb", ["Poppins", "Poppins"], "plain", "chips", "circle", "stage", 2),
  make("alternance", tr("Alternance", "Apprenticeship"), "student modern", "tint", "#c026d3", ["Montserrat", "Lato"], "bar", "chips", "squircle", "stage", 1),
  make("boutique", "Boutique", "elegant", "frame", "#0f766e", ["Raleway", "Raleway"], "rule", "outline", "circle", "vente", 1),
  make("ingenieur", tr("Ingénieur", "Engineer"), "simple ats modern", "single", "#0369a1", ["Space Grotesk", S], "box", "inline", "square", "tech"),
  make("bistro", "Bistro", "creative", "centered", "#9a3412", ["Oswald", "Lora"], "pill", "inline", "circle", "metier"),
  make("direction", "Direction", "elegant modern", "side", "#1c1917", ["Source Serif 4", "Lato"], "line", "dots", "square", "cadre"),
  make("papier", tr("Papier", "Paper"), "simple elegant", "strip", "#57534e", ["Source Serif 4", "Source Serif 4"], "plain", "inline", "portrait", "sante", 2),
  make("festival", "Festival", "creative", "swiss", "#6d28d9", ["Poppins", "Poppins"], "pill", "chips", "blob", "design", 1),
  make("diagonale", tr("Contraste", "Contrast"), "creative modern", "medal", "#065f46", ["Montserrat", "Montserrat"], "box", "list", "hexagon", "metier"),
  make("robot", tr("Texte pur", "Plain text"), "ats simple", "minimal", "#000000", ["Lato", "Lato"], "line", "inline", "square", "vente"),
];

/** Anciens modèles déjà enregistrés sur les appareils. */
const RENAMED: Record<string, string> = { colonne: "rivage", classique: "clair", bandeau: "banniere", minimal: "nordique" };
export const templateOf = (id: string): CvTemplate => TEMPLATES.find((t) => t.id === (RENAMED[id] ?? id)) ?? TEMPLATES[0];
/** Le modèle d'un CV : celui de la galerie, ou le style de l'ancien CV importé. */
export const designOf = (cv: Pick<Cv, "template" | "look">): CvTemplate => (cv.template === IMPORTED && cv.look ? lookTemplate(cv.look, tr("Mon ancien CV", "My old resume")) : templateOf(cv.template));
