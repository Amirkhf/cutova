import { tr } from "../../../i18n/tr.ts";
import { element, newId } from "./element.ts";
import { DESIGN_FORMATS } from "./formats.ts";
import type { Design, Doc, El } from "./scene.ts";
import { socialPage, SOCIAL, WIDE_LIST } from "./social.ts";
import { BLOB, BURST, CIRCLE, HEART, SPARK, star, TREE } from "./shapes.ts";

export { element, newId } from "./element.ts";

/** Positions en pour cent de la page (coin haut gauche) ; tailles de texte en pour cent de la largeur. */
type Item = (w: number, h: number) => El;
const text = (value: string, x: number, y: number, w: number, size: number, fill: string, props: Partial<El> = {}): Item => (W, H) => {
  const px = (size * W) / 100;
  const lines = value.split("\n").length;
  const height = px * (props.lineHeight ?? 1.15) * lines;
  return element("text", { text: value, fill, size: px, w: (w * W) / 100, h: height, x: ((x + w / 2) * W) / 100, y: (y * H) / 100 + height / 2, ...props, strokeW: ((props.strokeW ?? 0) * W) / 100 });
};
const shape = (type: "rect" | "ellipse" | "image" | "shape" | "table" | "chart", x: number, y: number, w: number, h: number, props: Partial<El>): Item => (W, H) => element(type, { x: ((x + w / 2) * W) / 100, y: ((y + h / 2) * H) / 100, w: (w * W) / 100, h: (h * H) / 100, ...props, radius: ((props.radius ?? 0) * W) / 100 });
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

const form = (d: string, x: number, y: number, w: number, h: number, fill: string, props: Partial<El> = {}) => shape("shape", x, y, w, h, { d, fill, ...props });
/** Données d'un tableau ou d'un graphique ; `size` en pixels d'une page de 1920. */
const data = (type: "table" | "chart", x: number, y: number, w: number, h: number, rows: string[][], props: Partial<El>) => shape(type, x, y, w, h, { rows, size: 30, font: "Schibsted Grotesk", fill: "#131a33", stroke: "#d5dbe8", ...props });

interface Slide { bg: string; bg2?: string; items: Item[] }
interface Template { id: string; format: string; name: string; keys: string; bg?: string; bg2?: string; items?: Item[]; pages?: Slide[] }

/* ── Présentations ────────────────────────────────────────────────────────── */
const [NIGHT, PAPER, BLUE, GREY] = ["#17255c", "#ffffff", "#2546eb", "#535d78"];
const soft: Partial<El> = { bold: false, lineHeight: 1.4 };
const head = (title: string, color = NIGHT, font = "Schibsted Grotesk") => text(title, 6, 8, 88, 4.6, color, { font });
const internship: Slide[] = [
  { bg: "#eaf0ff", items: [box(62, 0, 38, 100, BLUE), photo(PERSON, 54, 16, 36, 68, { radius: 2 }), text(tr("Rapport\nde stage", "Internship\nreport"), 6, 24, 46, 8, NIGHT, { lineHeight: 1.05 }), text(tr("Prénom Nom\nEntreprise, du 6 janvier au 3 juillet", "First Last\nCompany, 6 January to 3 July"), 6, 62, 44, 2.1, GREY, soft)] },
  { bg: PAPER, items: [head(tr("Au programme", "Agenda")), ...[tr("L'entreprise et son métier", "The company and what it does"), tr("Ma mission et mes outils", "My assignment and tools"), tr("Les résultats obtenus", "What we achieved"), tr("Ce que j'ai appris", "What I learned")].flatMap((s, i) => [form(CIRCLE, 6, 27 + i * 16, 5.5, 9.8, [BLUE, "#ffb627", "#0b7a55", "#d1397c"][i]), text(String(i + 1), 6, 29 + i * 16, 5.5, 2.8, i === 1 ? NIGHT : PAPER, { align: "center" }), text(s, 14, 29 + i * 16, 74, 2.8, NIGHT, { bold: false })])] },
  { bg: PAPER, items: [photo("/backgrounds/city.webp", 0, 0, 42, 100), text(tr("L'entreprise", "The company"), 48, 14, 46, 4.6, NIGHT), text(tr("Une phrase pour dire ce qu'elle fait, pour qui, et depuis quand.", "One sentence on what it does, for whom, and since when."), 48, 28, 46, 2.4, GREY, soft), ...[["120", tr("salariés", "employees")], ["3", tr("sites en France", "sites in France")], ["1998", tr("création", "founded")]].flatMap(([a, b], i) => [text(a, 48 + i * 16, 60, 16, 4.6, BLUE), text(b, 48 + i * 16, 71, 15, 1.8, GREY, soft)])] },
  { bg: "#eaf0ff", items: [head(tr("Ma mission", "My assignment")), ...[[tr("Comprendre", "Understand"), tr("Rencontrer l'équipe et relever les besoins.", "Meet the team and list what they need.")], [tr("Construire", "Build"), tr("Préparer une première version et la tester.", "Prepare a first version and test it.")], [tr("Transmettre", "Hand over"), tr("Écrire le guide et former les collègues.", "Write the guide and train colleagues.")]].flatMap(([a, b], i) => [box(6 + i * 30, 30, 28, 48, PAPER, { radius: 1.4 }), box(6 + i * 30, 30, 28, 1.6, [BLUE, "#ffb627", "#0b7a55"][i]), text(a, 8.5 + i * 30, 38, 23, 2.7, NIGHT), text(b, 8.5 + i * 30, 48, 23, 2, GREY, soft)])] },
  { bg: PAPER, items: [head(tr("Les résultats", "Results")), data("chart", 6, 26, 52, 62, [[tr("Janv.", "Jan"), "12"], [tr("Févr.", "Feb"), "18"], [tr("Mars", "Mar"), "27"], [tr("Avril", "Apr"), "31"], [tr("Mai", "May"), "44"]], { chart: "bars", fill: BLUE }), text(tr("Remplacez ces chiffres par les vôtres : double-cliquez sur le graphique.", "Replace these figures with yours: double-click the chart."), 64, 32, 30, 2.3, GREY, soft), text(tr("Ce qu'il faut retenir, en une phrase.", "The one thing to remember."), 64, 60, 30, 2.8, NIGHT, { lineHeight: 1.25 })] },
  { bg: BLUE, items: [form(BLOB, 62, -20, 56, 90, "#3d5bf0"), text(tr("Merci de votre\nattention", "Thank you for\nlistening"), 6, 30, 80, 7.4, PAPER, { lineHeight: 1.1 }), text(tr("Avez-vous des questions ?", "Any questions?"), 6, 64, 70, 2.8, "#dfe6ff", soft)] },
];
const pitch: Slide[] = [
  { bg: "#ff6a3d", items: [form(BURST, 60, 8, 47, 84, "#ffd23f"), photo(BAG, 64, 18, 34, 62), text(tr("Votre\nprojet", "Your\nproject"), 6, 18, 56, 13, PAPER, { font: "Poppins", lineHeight: 1 }), text(tr("Une idée simple, expliquée en cinq minutes.", "One simple idea, explained in five minutes."), 6, 72, 46, 2.5, PAPER, { ...soft, font: "Poppins" })] },
  { bg: "#fff6e6", items: [text(tr("Le problème", "The problem"), 6, 10, 80, 2.4, "#c23c12", { font: "Poppins" }), text(tr("Décrivez en une phrase ce qui énerve vos clients aujourd'hui.", "In one sentence, describe what annoys your customers today."), 6, 24, 84, 6, "#3a1a10", { font: "Poppins", lineHeight: 1.18 }), box(6, 80, 14, 1.4, "#ff6a3d")] },
  { bg: "#ffd23f", items: [text(tr("Notre solution", "Our solution"), 6, 10, 80, 2.4, "#3a1a10", { font: "Poppins" }), photo(CAR, 52, 14, 42, 72, { radius: 2 }), text(tr("Plus vite, moins cher, et sans effort.", "Faster, cheaper and effortless."), 6, 26, 42, 5, "#3a1a10", { font: "Poppins", lineHeight: 1.15 }), text(tr("Ajoutez votre photo de produit à droite.", "Add your product photo on the right."), 6, 74, 40, 2, "#3a1a10", { ...soft, font: "Poppins" })] },
  { bg: "#fff6e6", items: [text(tr("Nos tarifs", "Pricing"), 6, 8, 80, 4.6, "#3a1a10", { font: "Poppins" }), data("table", 6, 28, 88, 58, [[tr("Formule", "Plan"), tr("Prix", "Price"), tr("Pour qui", "Best for")], [tr("Découverte", "Starter"), "0 €", tr("Essayer sans risque", "Trying it out")], ["Pro", "19 €", tr("Travailler chaque jour", "Everyday work")], [tr("Équipe", "Team"), "49 €", tr("Partager à plusieurs", "Sharing with others")]], { fill2: "#ff6a3d", fill: "#3a1a10", size: 38, font: "Poppins", strokeW: 2, stroke: "#f1dcc0" })] },
  { bg: "#3a1a10", items: [form(SPARK, 74, 12, 20, 35, "#ffd23f"), text(tr("On commence\nquand ?", "When do\nwe start?"), 6, 26, 80, 9, PAPER, { font: "Poppins", lineHeight: 1.08 }), text(tr("prenom@exemple.fr\n00 00 00 00 00", "name@example.com\n+33 0 00 00 00 00"), 6, 70, 60, 2.6, "#ffd23f", { ...soft, font: "Poppins" })] },
];
const lesson: Slide[] = [
  { bg: "#0b5d46", items: [form(BLOB, -14, 48, 48, 86, "#14785b"), photo("/backgrounds/field.webp", 56, 0, 44, 100), text(tr("Exposé", "Class talk"), 6, 16, 40, 2.4, "#ffd98a", { font: "Lora" }), text(tr("Le climat\nautour de nous", "The climate\naround us"), 6, 28, 48, 6.6, "#fffaf0", { font: "Playfair Display", lineHeight: 1.12 }), text(tr("Prénom Nom, classe", "First Last, class"), 6, 78, 44, 2, "#cfe9dd", { ...soft, font: "Lora" })] },
  { bg: "#fffaf0", items: [head(tr("La question", "The question"), "#0b5d46", "Playfair Display"), form(BLOB, 58, 20, 36, 64, "#dcefe4"), text("?", 58, 26, 36, 22, "#0b5d46", { font: "Playfair Display", align: "center", lineHeight: 1.05 }), text(tr("Écrivez ici la question à laquelle votre exposé répond.", "Write the question your talk answers."), 6, 34, 46, 3.4, "#24453a", { font: "Lora", bold: false, lineHeight: 1.35 })] },
  { bg: "#dcefe4", items: [head(tr("Trois idées à retenir", "Three things to remember"), "#0b5d46", "Playfair Display"), ...[tr("La première idée, avec un exemple.", "First idea, with an example."), tr("La deuxième idée, avec un chiffre.", "Second idea, with a figure."), tr("La troisième idée, avec une image.", "Third idea, with a picture.")].flatMap((s, i) => [text(String(i + 1), 6 + i * 30, 28, 20, 9, "#e08a00", { font: "Playfair Display" }), text(s, 6 + i * 30, 50, 25, 2.5, "#24453a", { font: "Lora", bold: false, lineHeight: 1.35 })])] },
  { bg: "#fffaf0", items: [head(tr("Les parts", "The shares"), "#0b5d46", "Playfair Display"), data("chart", 6, 28, 60, 56, [["Transport", "38"], [tr("Logement", "Housing"), "27"], [tr("Industrie", "Industry"), "21"], [tr("Autre", "Other"), "14"]], { chart: "ring", fill: "#0b7a55", size: 38 }), text(tr("Exemple : mettez vos chiffres et votre source.", "Example: add your figures and your source."), 70, 38, 24, 2.2, "#24453a", { ...soft, font: "Lora" })] },
  { bg: "#0b5d46", items: [text(tr("Merci !", "Thank you!"), 6, 34, 88, 11, "#fffaf0", { font: "Playfair Display", align: "center" }), text(tr("Sources : ajoutez vos liens ici", "Sources: add your links here"), 6, 62, 88, 2.2, "#ffd98a", { ...soft, font: "Lora", align: "center" })] },
];

const snow = (color: string, spots: [number, number, number][], ratio: number) => spots.map(([x, y, s]) => form(SPARK, x, y, s, s * ratio, color));
const LIST: Template[] = [
  { id: "deck-internship", format: "presentation", name: tr("Rapport de stage", "Internship report"), keys: "stage ecole entreprise oral soutenance", pages: internship },
  { id: "deck-pitch", format: "presentation", name: tr("Présenter un projet", "Pitch a project"), keys: "pitch entreprise projet startup client", pages: pitch },
  { id: "deck-lesson", format: "presentation", name: tr("Exposé", "Class talk"), keys: "ecole cours expose college lycee", pages: lesson },
  { id: "card-christmas", format: "card", name: tr("Carte de Noël", "Christmas card"), keys: "noel fete voeux hiver", bg: "#a3142b", bg2: "#7c0d22", items: [
    ...snow("#f7c9b4", [[8, 12, 5], [86, 10, 6], [78, 66, 4], [14, 72, 6], [92, 40, 3]], 1.55), form(TREE, 41, 9, 18, 34, "#ffe9c9"), form(star(5, 21), 46.5, 3, 7, 11, "#ffc94d"), text(tr("Joyeux Noël", "Merry Christmas"), 5, 46, 90, 9.4, "#ffffff", { font: "Pacifico", bold: false, align: "center" }), text(tr("De la part de toute la famille", "From the whole family"), 5, 76, 90, 4, "#ffe9c9", { align: "center", bold: false })] },
  { id: "new-year", format: "square", name: tr("Bonne année", "Happy new year"), keys: "nouvel an voeux fete 2027", bg: "#17255c", bg2: "#3a2a8c", items: [
    ...snow("#ffc94d", [[8, 8, 10], [80, 12, 13], [12, 78, 8], [84, 80, 9], [46, 6, 5]], 1), text("2027", 5, 26, 90, 32, "#ffc94d", { font: "Abril Fatface", align: "center", lineHeight: 1.05 }), text(tr("Bonne année", "Happy new year"), 5, 62, 90, 11, "#ffffff", { font: "Pacifico", align: "center" })] },
  { id: "gift-card", format: "card", name: tr("Carte cadeau", "Gift card"), keys: "cadeau bon boutique offrir", bg: "#ffe3ea", items: [
    box(0, 0, 34, 100, "#d1397c"), form(HEART, 9, 28, 16, 27, "#ffe3ea"), text(tr("Bon cadeau", "Gift voucher"), 40, 14, 56, 8.4, "#5c1034", { font: "Playfair Display" }), text(tr("Pour :\nDe la part de :", "To:\nFrom:"), 40, 42, 54, 4.2, "#5c1034", { bold: false, lineHeight: 1.6 }), text("50 €", 40, 72, 54, 9, "#d1397c", { font: "Poppins" })] },
  { id: "concert", name: tr("Concert", "Concert"), keys: "musique soiree fete", format: "poster", bg: "#ffd23f", items: [
    photo(CUTOUT, 8, 24, 92, 65), box(0, 82, 100, 18, "#d7263d"),
    text(tr("NUIT\nSOUL", "SOUL\nNIGHT"), 6, 3, 88, 27, "#d7263d", { font: A, lineHeight: 1.05 }), text(tr("Samedi 14 mars, 20 h", "Saturday 14 March, 8 pm"), 6, 84.5, 88, 6, "#ffffff"), text(tr("Salle des Tanneurs, entrée 8 €", "Tanners Hall, entry €8"), 6, 90.5, 88, 4.2, "#ffffff", { bold: false })] },
  { id: "market", name: tr("Brocante", "Flea market"), keys: "marche evenement quartier", format: "poster", bg: "#0b4f3c", items: [
    shape("ellipse", 16, 27, 68, 48, { fill: "#f4e9cd" }), photo(CAR, 22, 38, 56, 26, { radius: 3 }),
    text(tr("Brocante\ndu quartier", "Neighbourhood\nflea market"), 5, 5, 90, 12, "#f4e9cd", { font: P, align: "center", lineHeight: 1.1 }), text(tr("Dimanche 7 juin", "Sunday 7 June"), 5, 79, 90, 8, "#ffb627", { font: P, align: "center" }), text(tr("De 8 h à 18 h, place du Marché\nVenez chiner, chanter, goûter", "8 am to 6 pm, Market Square\nCome to browse, sing and taste"), 5, 86.5, 90, 4, "#f4e9cd", { align: "center", bold: false, lineHeight: 1.4 })] },
  { id: "class", name: tr("Cours de yoga", "Yoga class"), keys: "sport cours bien-etre", format: "poster", bg: "#ffffff", items: [
    box(0, 0, 100, 46, "#2546eb"), photo("/backgrounds/dusk.webp", 8, 26, 84, 38, { radius: 2 }),
    text(tr("Yoga du soir", "Evening yoga"), 8, 7, 84, 12.5, "#ffffff"), text(tr("Pour débuter en douceur", "A gentle start"), 8, 16, 84, 5, "#dfe6ff", { bold: false }), text(tr("Mardi et jeudi\n19 h à 20 h", "Tuesday and Thursday\n7 pm to 8 pm"), 8, 68, 84, 8, "#131a33"), text(tr("Première séance offerte. Inscription : 00 00 00 00 00", "First class free. Sign up: 00 00 00 00 00"), 8, 85, 84, 4, "#535d78", { bold: false, lineHeight: 1.35 })] },
  { id: "sale", name: tr("Promotion", "Sale"), keys: "boutique vente solde commerce", format: "square", bg: "#ff5a36", items: [
    shape("ellipse", 35, 12, 78, 78, { fill: "#ffd9cf" }), photo(BAG, 48, 12, 48, 72),
    text(tr("Nouvelle\ncollection", "New\ncollection"), 6, 8, 60, 11, "#ffffff"), text("-30 %", 6, 62, 50, 17, "#131a33", { font: A }), text(tr("Jusqu'à dimanche soir", "Until Sunday night"), 6, 86, 60, 4.4, "#ffffff")] },
  { id: "quote", name: tr("Citation", "Quote"), keys: "phrase motivation", format: "square", bg: "#17324d", bg2: "#2f6f73", items: [
    box(8, 10, 12, 1.4, "#ffb627"), text(tr("On avance\nmieux avec\nun petit pas\nqu'avec un\ngrand projet.", "One small\nstep takes you\nfurther than\none big plan."), 8, 16, 86, 10.6, "#ffffff", { font: P, lineHeight: 1.18 }), text(tr("@votrecompte", "@youraccount"), 8, 86, 80, 4.4, "#ffb627")] },
  { id: "tips", name: tr("Conseils en liste", "List of tips"), keys: "astuces liste idees", format: "square", bg: "#eef2ff", items: [
    text(tr("3 idées pour\nmieux dormir", "3 ideas to\nsleep better"), 7, 7, 86, 10, "#131a33"),
    ...[tr("Éteindre l'écran 1 h avant", "Screens off 1 hour before"), tr("Garder la même heure", "Keep the same bedtime"), tr("Aérer la chambre", "Air the bedroom")].flatMap((s, i) => [box(7, 40 + i * 18, 86, 15, "#ffffff", { radius: 2.5 }), shape("ellipse", 10, 42.5 + i * 18, 10, 10, { fill: ["#2546eb", "#d1397c", "#0b7a55"][i] }), text(String(i + 1), 10, 44.1 + i * 18, 10, 5.6, "#ffffff", { align: "center" }), text(s, 24, 45 + i * 18, 66, 4.4, "#131a33")])] },
  { id: "portrait", name: tr("Présenter quelqu'un", "Meet the team"), keys: "equipe portrait commerce", format: "portrait", bg: "#f6d8cf", items: [
    photo(PERSON, 10, 8, 80, 62, { radius: 40 }), text(tr("Rencontre avec Inès", "Meet Inès"), 5, 74, 90, 9.5, "#5c1a33", { font: P, align: "center" }), text(tr("Notre nouvelle coiffeuse vous attend\ndu mardi au samedi", "Our new hairdresser welcomes you\nTuesday to Saturday"), 5, 85, 90, 4.2, "#5c1a33", { align: "center", bold: false, lineHeight: 1.4 })] },
  { id: "story-open", name: tr("Ouverture", "Opening"), keys: "evenement boutique soiree", format: "story", bg: "#131a33", items: [
    photo("/backgrounds/bokeh.webp", 0, 0, 100, 100, { opacity: 0.75 }), text(tr("On ouvre\nles portes", "Doors are\nopen"), 7, 30, 86, 17, "#ffffff", { font: A, lineHeight: 1.12 }), box(7, 55, 62, 7, "#ffd23f", { radius: 2 }), text(tr("Vendredi, 18 h", "Friday, 6 pm"), 11, 56.8, 60, 5.8, "#131a33"), text(tr("Venez comme vous êtes", "Come as you are"), 7, 66, 86, 9, "#ffffff", { font: C })] },
  { id: "story-pet", name: tr("Adoption", "Adoption"), keys: "animal chat refuge", format: "story", bg: "#0b7a55", items: [
    photo(CAT, 7, 26, 86, 42, { radius: 5 }), text(tr("Moka cherche\nune famille", "Moka needs\na family"), 7, 11, 86, 11.5, "#ffffff"), text(tr("2 ans, câlin et bavard.\nContactez le refuge pour le rencontrer.", "2 years old, cuddly and chatty.\nContact the shelter to meet him."), 7, 71, 86, 5, "#dff5ec", { bold: false, lineHeight: 1.4 })] },
  { id: "thumb-reaction", name: tr("Test et bilan", "Test and review"), keys: "youtube video reaction", format: "thumbnail", bg: "#7a22c9", bg2: "#d1397c", items: [
    photo(CUTOUT, 50, 4, 54, 96), text(tr("J'AI TESTÉ\n30 JOURS", "I TRIED IT\n30 DAYS"), 4, 14, 58, 13, "#ffffff", { font: A, strokeW: 0.5, stroke: "#131a33", lineHeight: 1.15 }), box(4, 72, 36, 15, "#ffd23f", { radius: 1.2, r: -2 }), text(tr("LE BILAN", "THE RESULT"), 4, 74.6, 36, 5.6, "#131a33", { font: A, align: "center", r: -2 })] },
  { id: "thumb-tuto", name: tr("Tutoriel", "Tutorial"), keys: "youtube video bricolage", format: "thumbnail", bg: "#131a33", items: [
    photo(CAR, 45, 0, 55, 100), box(0, 0, 49, 100, "#ffb627"), text(tr("Rénover\nune vieille\nvoiture", "Restoring\nan old\ncar"), 4, 13, 44, 8.6, "#131a33", { lineHeight: 1.08 }), text(tr("Budget : 900 €", "Budget: €900"), 4, 77, 42, 4.6, "#131a33", { bold: false })] },
  { id: "card-clean", name: tr("Carte sobre", "Simple card"), keys: "professionnel entreprise contact", format: "card", bg: "#ffffff", items: [
    box(0, 0, 3, 100, "#2546eb"), text("Camille Martin", 10, 16, 80, 8.4, "#131a33"), text(tr("Architecte d'intérieur", "Interior architect"), 10, 34, 80, 4.2, "#2546eb"), text(tr("06 00 00 00 00\ncamille@exemple.fr\ncamillemartin.example", "+33 6 00 00 00 00\ncamille@example.com\ncamillemartin.example"), 10, 60, 80, 3.7, "#535d78", { bold: false, lineHeight: 1.5 })] },
  { id: "card-dark", name: tr("Carte de boutique", "Shop card"), keys: "fleuriste boutique commerce", format: "card", bg: "#0b4f3c", items: [
    shape("ellipse", 62, -28, 62, 96, { fill: "#12684f" }), text("Lison", 9, 20, 80, 15, "#f4e9cd", { font: P }), text(tr("Fleurs de saison", "Seasonal flowers"), 9, 48, 80, 4.4, "#ffb627"), text(tr("8 rue des Lilas, Lyon\nOuvert du mardi au dimanche", "8 Lilac Street, Lyon\nOpen Tuesday to Sunday"), 9, 72, 80, 3.4, "#f4e9cd", { bold: false, lineHeight: 1.45 })] },
  { id: "certificate-classic", format: "certificate", name: tr("Diplôme classique", "Classic certificate"), keys: "ecole diplome formation sport award", bg: "#fffaf0", items: [
    box(3, 4.2, 94, 91.6, "#fffaf0", { stroke: "#a4512f", strokeW: 8, radius: 0.6 }), box(4.4, 6.2, 91.2, 87.6, "#fffaf0", { stroke: "#d9b98a", strokeW: 3 }), text(tr("Diplôme", "Certificate"), 10, 13, 80, 9, "#5b2d18", { font: "Abril Fatface", align: "center" }), text(tr("est remis à", "is awarded to"), 10, 34, 80, 2, "#6b5a48", { font: "Lora", bold: false, align: "center" }), text(tr("Prénom Nom", "First Last"), 10, 41, 80, 6.4, "#a4512f", { font: "Dancing Script", align: "center" }), box(25, 56.5, 50, 0.3, "#d9b98a"), text(tr("pour avoir terminé la formation « Titre de la formation »\navec sérieux et bonne humeur", "for completing the course “Course title”\nwith care and good humour"), 10, 60, 80, 2, "#2a2118", { font: "Lora", bold: false, align: "center", lineHeight: 1.5 }), form(BURST, 45, 72, 10, 14.1, "#a4512f"), form(star(5, 21), 47.4, 75.4, 5.2, 7.3, "#fffaf0"), text(tr("Date", "Date"), 12, 84, 24, 1.7, "#6b5a48", { font: "Lora", bold: false, align: "center" }), box(12, 83, 24, 0.2, "#6b5a48"), text("Signature", 64, 84, 24, 1.7, "#6b5a48", { font: "Lora", bold: false, align: "center" }), box(64, 83, 24, 0.2, "#6b5a48")] },
  { id: "certificate-kids", format: "certificate", name: tr("Diplôme pour enfant", "Kids' certificate"), keys: "ecole enfant bravo diplome kids", bg: "#dcecff", items: [
    form(BLOB, -8, -14, 36, 50, "#ffd23f"), form(BLOB, 78, 66, 34, 48, "#ff7ac0"), form(CIRCLE, 84, 6, 9, 12.7, "#2546eb"), form(star(5, 24), 8, 76, 11, 15.5, "#ff5a45"), text("Bravo !", 10, 14, 80, 13, "#122a5c", { font: "Fredoka", align: "center" }), text(tr("Prénom", "First name"), 10, 43, 80, 7, "#2546eb", { font: "Fredoka", align: "center" }), text(tr("a réussi son défi avec courage", "met the challenge bravely"), 10, 60, 80, 2.8, "#122a5c", { font: "Fredoka", bold: false, align: "center" }), text(tr("Le ....................   Signé ....................", "Date ....................   Signed ...................."), 20, 82, 60, 2, "#3d5587", { font: "Fredoka", bold: false, align: "center" })] },
  { id: "certificate-modern", format: "certificate", name: tr("Attestation sobre", "Modern certificate"), keys: "entreprise formation attestation stage work", bg: "#ffffff", items: [
    box(0, 0, 26, 100, "#0b3f30"), form(SPARK, 7, 10, 12, 17, "#f2b544"), text(tr("ATTESTATION\nDE FORMATION", "CERTIFICATE\nOF TRAINING"), 32, 14, 62, 5.6, "#0b3f30", { font: "Oswald", lineHeight: 1.1 }), text(tr("Prénom Nom", "First Last"), 32, 42, 62, 4.4, "#15181f", { font: "Poppins" }), text(tr("a suivi la formation « Titre de la formation »,\nd'une durée de 14 heures.", "attended the course “Course title”,\nfor a total of 14 hours."), 32, 54, 62, 2.1, "#535d78", { font: "Poppins", bold: false, lineHeight: 1.5 }), text(tr("Fait à Ville, le JJ/MM/AAAA", "Issued in City, on DD/MM/YYYY"), 32, 76, 30, 1.6, "#535d78", { font: "Poppins", bold: false }), box(68, 86, 24, 0.2, "#535d78"), text(tr("Signature et cachet", "Signature and stamp"), 68, 87, 24, 1.5, "#535d78", { font: "Poppins", bold: false })] },
];

export const blankDesign = (format: string): Design => ({ format, w: DESIGN_FORMATS[format].w, h: DESIGN_FORMATS[format].h, bg: "#ffffff", bg2: "", els: [] });
/** Un modèle social existe dans tous les formats droits : du carré à la story. */
const upright = Object.keys(DESIGN_FORMATS).filter((id) => { const { w, h } = DESIGN_FORMATS[id]; return h / w >= 1 && h / w < 1.9; });
const wide = Object.keys(DESIGN_FORMATS).filter((id) => { const { w, h } = DESIGN_FORMATS[id]; return h < w && !["presentation", "card", "certificate"].includes(id); });
const shapesOf = (id: string) => (SOCIAL.some((x) => x.id === id) ? upright : wide);
export interface TemplateInfo { id: string; format: string; formats: string[]; name: string; keys: string; count: number }
export const TEMPLATES: TemplateInfo[] = [
  ...LIST.map(({ id, format, name, keys, pages }) => ({ id, format, formats: [format], name, keys, count: pages?.length ?? 1 })),
  ...SOCIAL.map(({ id, name, keys }) => ({ id, format: "square", formats: upright, name, keys, count: 1 })),
  ...WIDE_LIST.map(({ id, name, keys }) => ({ id, format: "x-post", formats: wide, name, keys, count: 1 })),
];
export function fromTemplate(id: string, format?: string): Design[] {
  const t = LIST.find((item) => item.id === id);
  if (!t) return [socialPage(id, format && shapesOf(id).includes(format) ? format : shapesOf(id) === wide ? "x-post" : "square")];
  const { w, h } = DESIGN_FORMATS[t.format];
  return (t.pages ?? [t as Slide]).map(({ bg, bg2 = "", items }) => ({ format: t.format, w, h, bg, bg2, els: items.map((make) => make(w, h)) }));
}
/** Premier modèle proposé quand on ouvre un format. */
export const firstFor = (format: string): Design[] => { const t = TEMPLATES.find((x) => x.format === format) ?? TEMPLATES.find((x) => x.formats.includes(format)); return t ? fromTemplate(t.id, format) : [blankDesign(format)]; };
export const newDoc = (pages: Design[], name = ""): Doc => ({ id: newId(), name, pages });
