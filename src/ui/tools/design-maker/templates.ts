import { tr } from "../../../i18n/tr.ts";
import type { Align, Design, El } from "./scene.ts";

/** Formats : dimensions en pixels ; `mm` = taille réelle du PDF. */
export const DESIGN_FORMATS: Record<string, { name: string; w: number; h: number; mm?: [number, number] }> = {
  poster: { name: tr("Affiche A4", "A4 poster"), w: 2480, h: 3508, mm: [210, 297] },
  square: { name: tr("Carré 1080 × 1080", "Square 1080 × 1080"), w: 1080, h: 1080 },
  portrait: { name: tr("Portrait 1080 × 1350", "Portrait 1080 × 1350"), w: 1080, h: 1350 },
  story: { name: "Story 1080 × 1920", w: 1080, h: 1920 },
  thumbnail: { name: tr("Miniature 1280 × 720", "Thumbnail 1280 × 720"), w: 1280, h: 720 },
  card: { name: tr("Carte 85 × 55 mm", "Card 85 × 55 mm"), w: 2008, h: 1299, mm: [85, 55] },
};

let serial = 0;
export const newId = (): string => `e${Date.now().toString(36)}${serial++}`;
export const element = (type: El["type"], props: Partial<El>): El => ({ id: newId(), type, x: 0, y: 0, w: 100, h: 100, r: 0, opacity: 1, fill: "#131a33", stroke: "#ffffff", strokeW: 0, radius: 0, ...(type === "text" ? { text: "", font: "Schibsted Grotesk", size: 40, bold: true, align: "left" as Align, lineHeight: 1.15 } : {}), ...props });

/** Positions en pour cent de la page (coin haut gauche) ; tailles de texte en pour cent de la largeur. */
type Item = (w: number, h: number) => El;
const text = (value: string, x: number, y: number, w: number, size: number, fill: string, props: Partial<El> = {}): Item => (W, H) => {
  const px = (size * W) / 100;
  const lines = value.split("\n").length;
  const height = px * (props.lineHeight ?? 1.15) * lines;
  return element("text", { text: value, fill, size: px, w: (w * W) / 100, h: height, x: ((x + w / 2) * W) / 100, y: (y * H) / 100 + height / 2, ...props, strokeW: ((props.strokeW ?? 0) * W) / 100 });
};
const shape = (type: "rect" | "ellipse" | "image", x: number, y: number, w: number, h: number, props: Partial<El>): Item => (W, H) => element(type, { x: ((x + w / 2) * W) / 100, y: ((y + h / 2) * H) / 100, w: (w * W) / 100, h: (h * H) / 100, ...props, radius: ((props.radius ?? 0) * W) / 100 });
const box = (x: number, y: number, w: number, h: number, fill: string, props: Partial<El> = {}) => shape("rect", x, y, w, h, { fill, ...props });
const photo = (src: string, x: number, y: number, w: number, h: number, props: Partial<El> = {}) => shape("image", x, y, w, h, { src, ...props });

const PERSON = "/examples/person.webp";
const CUTOUT = "/showcase/person-after.webp";
const CAT = "/examples/animal.webp";
const CAR = "/examples/car.webp";
const BAG = "/showcase/products-cutout.webp";
const A = "Anton";
const P = "Playfair Display";
const C = "Caveat";

const LIST: { id: string; format: string; bg: string; bg2?: string; items: Item[] }[] = [
  { id: "concert", format: "poster", bg: "#ffd23f", items: [
    photo(CUTOUT, 8, 24, 92, 65), box(0, 82, 100, 18, "#d7263d"),
    text(tr("NUIT\nSOUL", "SOUL\nNIGHT"), 6, 3, 88, 27, "#d7263d", { font: A, lineHeight: 1.05 }), text(tr("Samedi 14 mars, 20 h", "Saturday 14 March, 8 pm"), 6, 84.5, 88, 6, "#ffffff"), text(tr("Salle des Tanneurs, entrée 8 €", "Tanners Hall, entry €8"), 6, 90.5, 88, 4.2, "#ffffff", { bold: false })] },
  { id: "market", format: "poster", bg: "#0b4f3c", items: [
    shape("ellipse", 16, 27, 68, 48, { fill: "#f4e9cd" }), photo(CAR, 22, 38, 56, 26, { radius: 3 }),
    text(tr("Brocante\ndu quartier", "Neighbourhood\nflea market"), 5, 5, 90, 12, "#f4e9cd", { font: P, align: "center", lineHeight: 1.1 }), text(tr("Dimanche 7 juin", "Sunday 7 June"), 5, 79, 90, 8, "#ffb627", { font: P, align: "center" }), text(tr("De 8 h à 18 h, place du Marché\nVenez chiner, chanter, goûter", "8 am to 6 pm, Market Square\nCome to browse, sing and taste"), 5, 86.5, 90, 4, "#f4e9cd", { align: "center", bold: false, lineHeight: 1.4 })] },
  { id: "class", format: "poster", bg: "#ffffff", items: [
    box(0, 0, 100, 46, "#2546eb"), photo("/backgrounds/dusk.webp", 8, 26, 84, 38, { radius: 2 }),
    text(tr("Yoga du soir", "Evening yoga"), 8, 7, 84, 12.5, "#ffffff"), text(tr("Pour débuter en douceur", "A gentle start"), 8, 16, 84, 5, "#dfe6ff", { bold: false }), text(tr("Mardi et jeudi\n19 h à 20 h", "Tuesday and Thursday\n7 pm to 8 pm"), 8, 68, 84, 8, "#131a33"), text(tr("Première séance offerte. Inscription : 00 00 00 00 00", "First class free. Sign up: 00 00 00 00 00"), 8, 85, 84, 4, "#535d78", { bold: false, lineHeight: 1.35 })] },
  { id: "sale", format: "square", bg: "#ff5a36", items: [
    shape("ellipse", 35, 12, 78, 78, { fill: "#ffd9cf" }), photo(BAG, 48, 12, 48, 72),
    text(tr("Nouvelle\ncollection", "New\ncollection"), 6, 8, 60, 11, "#ffffff"), text("-30 %", 6, 62, 50, 17, "#131a33", { font: A }), text(tr("Jusqu'à dimanche soir", "Until Sunday night"), 6, 86, 60, 4.4, "#ffffff")] },
  { id: "quote", format: "square", bg: "#17324d", bg2: "#2f6f73", items: [
    box(8, 10, 12, 1.4, "#ffb627"), text(tr("On avance\nmieux avec\nun petit pas\nqu'avec un\ngrand projet.", "One small\nstep takes you\nfurther than\none big plan."), 8, 16, 86, 10.6, "#ffffff", { font: P, lineHeight: 1.18 }), text(tr("@votrecompte", "@youraccount"), 8, 86, 80, 4.4, "#ffb627")] },
  { id: "tips", format: "square", bg: "#eef2ff", items: [
    text(tr("3 idées pour\nmieux dormir", "3 ideas to\nsleep better"), 7, 7, 86, 10, "#131a33"),
    ...[tr("Éteindre l'écran 1 h avant", "Screens off 1 hour before"), tr("Garder la même heure", "Keep the same bedtime"), tr("Aérer la chambre", "Air the bedroom")].flatMap((s, i) => [box(7, 40 + i * 18, 86, 15, "#ffffff", { radius: 2.5 }), shape("ellipse", 10, 42.5 + i * 18, 10, 10, { fill: ["#2546eb", "#d1397c", "#0b7a55"][i] }), text(String(i + 1), 10, 44.1 + i * 18, 10, 5.6, "#ffffff", { align: "center" }), text(s, 24, 45 + i * 18, 66, 4.4, "#131a33")])] },
  { id: "portrait", format: "portrait", bg: "#f6d8cf", items: [
    photo(PERSON, 10, 8, 80, 62, { radius: 40 }), text(tr("Rencontre avec Inès", "Meet Inès"), 5, 74, 90, 9.5, "#5c1a33", { font: P, align: "center" }), text(tr("Notre nouvelle coiffeuse vous attend\ndu mardi au samedi", "Our new hairdresser welcomes you\nTuesday to Saturday"), 5, 85, 90, 4.2, "#5c1a33", { align: "center", bold: false, lineHeight: 1.4 })] },
  { id: "story-open", format: "story", bg: "#131a33", items: [
    photo("/backgrounds/bokeh.webp", 0, 0, 100, 100, { opacity: 0.75 }), text(tr("On ouvre\nles portes", "Doors are\nopen"), 7, 30, 86, 17, "#ffffff", { font: A, lineHeight: 1.12 }), box(7, 55, 62, 7, "#ffd23f", { radius: 2 }), text(tr("Vendredi, 18 h", "Friday, 6 pm"), 11, 56.8, 60, 5.8, "#131a33"), text(tr("Venez comme vous êtes", "Come as you are"), 7, 66, 86, 9, "#ffffff", { font: C })] },
  { id: "story-pet", format: "story", bg: "#0b7a55", items: [
    photo(CAT, 7, 26, 86, 42, { radius: 5 }), text(tr("Moka cherche\nune famille", "Moka needs\na family"), 7, 11, 86, 11.5, "#ffffff"), text(tr("2 ans, câlin et bavard.\nContactez le refuge pour le rencontrer.", "2 years old, cuddly and chatty.\nContact the shelter to meet him."), 7, 71, 86, 5, "#dff5ec", { bold: false, lineHeight: 1.4 })] },
  { id: "thumb-reaction", format: "thumbnail", bg: "#7a22c9", bg2: "#d1397c", items: [
    photo(CUTOUT, 50, 4, 54, 96), text(tr("J'AI TESTÉ\n30 JOURS", "I TRIED IT\n30 DAYS"), 4, 14, 58, 13, "#ffffff", { font: A, strokeW: 0.5, stroke: "#131a33", lineHeight: 1.15 }), box(4, 72, 36, 15, "#ffd23f", { radius: 1.2, r: -2 }), text(tr("LE BILAN", "THE RESULT"), 4, 74.6, 36, 5.6, "#131a33", { font: A, align: "center", r: -2 })] },
  { id: "thumb-tuto", format: "thumbnail", bg: "#131a33", items: [
    photo(CAR, 45, 0, 55, 100), box(0, 0, 49, 100, "#ffb627"), text(tr("Rénover\nune vieille\nvoiture", "Restoring\nan old\ncar"), 4, 13, 44, 8.6, "#131a33", { lineHeight: 1.08 }), text(tr("Budget : 900 €", "Budget: €900"), 4, 77, 42, 4.6, "#131a33", { bold: false })] },
  { id: "card-clean", format: "card", bg: "#ffffff", items: [
    box(0, 0, 3, 100, "#2546eb"), text("Camille Martin", 10, 16, 80, 8.4, "#131a33"), text(tr("Architecte d'intérieur", "Interior architect"), 10, 34, 80, 4.2, "#2546eb"), text(tr("06 00 00 00 00\ncamille@exemple.fr\ncamillemartin.example", "+33 6 00 00 00 00\ncamille@example.com\ncamillemartin.example"), 10, 60, 80, 3.7, "#535d78", { bold: false, lineHeight: 1.5 })] },
  { id: "card-dark", format: "card", bg: "#0b4f3c", items: [
    shape("ellipse", 62, -28, 62, 96, { fill: "#12684f" }), text("Lison", 9, 20, 80, 15, "#f4e9cd", { font: P }), text(tr("Fleurs de saison", "Seasonal flowers"), 9, 48, 80, 4.4, "#ffb627"), text(tr("8 rue des Lilas, Lyon\nOuvert du mardi au dimanche", "8 Lilac Street, Lyon\nOpen Tuesday to Sunday"), 9, 72, 80, 3.4, "#f4e9cd", { bold: false, lineHeight: 1.45 })] },
];

export const blankDesign = (format: string): Design => ({ format, w: DESIGN_FORMATS[format].w, h: DESIGN_FORMATS[format].h, bg: "#ffffff", bg2: "", els: [] });
export const TEMPLATES = LIST.map(({ id, format }) => ({ id, format }));
export function fromTemplate(id: string): Design {
  const { format, bg, bg2 = "", items } = LIST.find((item) => item.id === id)!;
  const { w, h } = DESIGN_FORMATS[format];
  return { format, w, h, bg, bg2, els: items.map((make) => make(w, h)) };
}
