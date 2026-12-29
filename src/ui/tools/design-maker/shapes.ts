/** Formes de l'éditeur : des tracés SVG dans un carré de 100, calculés ici (aucun fichier à charger). */
import { tr } from "../../../i18n/tr.ts";

const n = (v: number) => String(Math.round(v * 100) / 100);
const at = (angle: number, r: number): [number, number] => [50 + r * Math.sin(angle), 50 - r * Math.cos(angle)];
const poly = (points: [number, number][]) => `M${points.map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}Z`;
const regular = (sides: number, turn = 0) => poly(Array.from({ length: sides }, (_, i) => at((i * 2 * Math.PI) / sides + turn, 50)));
export const star = (points: number, inner: number) => poly(Array.from({ length: points * 2 }, (_, i) => at((i * Math.PI) / points, i % 2 ? inner : 50)));
/** Pétales : des arcs qui se suivent, `r` = rayon de l'arc. */
const petals = (count: number, base: number, r: number, sweep = 1) => {
  const p = Array.from({ length: count }, (_, i) => at((i * 2 * Math.PI) / count, base));
  return `M${n(p[0][0])} ${n(p[0][1])}${[...p.slice(1), p[0]].map(([x, y]) => `A${r} ${r} 0 0 ${sweep} ${n(x)} ${n(y)}`).join("")}Z`;
};
const gear = (teeth: number, inner: number) => poly(Array.from({ length: teeth }, (_, i) => { const a = (i * 2 * Math.PI) / teeth; const w = Math.PI / teeth; return [at(a - w * 0.62, inner), at(a - w * 0.4, 50), at(a + w * 0.4, 50), at(a + w * 0.62, inner)]; }).flat());
const rays = (count: number, half: number) => poly(Array.from({ length: count }, (_, i) => { const a = (i * 2 * Math.PI) / count; const inner = half / Math.sin(Math.PI / count); const s = Math.asin(half / 50); return [at(a - s, 50), at(a + s, 50), at(a + Math.PI / count, inner)]; }).flat());

export const HEART = "M50 92C14 64 2 46 2 29 2 15 13 6 26 6c10 0 19 5 24 14C55 11 64 6 74 6c13 0 24 9 24 23 0 17-12 35-48 63Z";
export const CIRCLE = "M50 0a50 50 0 1 1 0 100A50 50 0 1 1 50 0Z";
export const SQUARE = "M0 0H100V100H0Z";
export const ROUND = "M14 0H86A14 14 0 0 1 100 14V86A14 14 0 0 1 86 100H14A14 14 0 0 1 0 86V14A14 14 0 0 1 14 0Z";
export const ARCH = "M0 100V50A50 50 0 0 1 100 50V100Z";
export const BLOB = "M61 4c20 5 38 20 37 42-1 20-14 27-22 39-9 13-27 16-43 9C15 86 1 70 2 49 3 28 13 21 26 11 36 3 48 1 61 4Z";
export const TREE = "M50 0 78 32H64L86 60H68L96 88H56V100H44V88H4L32 60H14L36 32H22Z";
export const SPARK = "M50 0C54 34 66 46 100 50 66 54 54 66 50 100 46 66 34 54 0 50 34 46 46 34 50 0Z";
export const FLOWER = petals(8, 40, 16);
export const BURST = star(16, 40);
export const DROP = "M50 0C66 28 86 46 86 66A36 34 0 0 1 14 66C14 46 34 28 50 0Z";
export const HEXAGON = regular(6, Math.PI / 6);
export const ARROW = "M0 34H58V8L100 50 58 92V66H0Z";
export const BUBBLE = "M12 0H88A12 12 0 0 1 100 12V66A12 12 0 0 1 88 78H46L24 100V78H12A12 12 0 0 1 0 66V12A12 12 0 0 1 12 0Z";

export const SHAPES: { id: string; name: string; keys: string; list: string[] }[] = [
  { id: "base", name: tr("Formes simples", "Basic shapes"), keys: "carre rond cercle triangle square circle", list: [SQUARE, ROUND, CIRCLE, "M50 4 100 96H0Z", "M0 0 100 100H0Z", ARCH, "M0 100A100 100 0 0 1 100 0V100Z", "M50 0 100 50 50 100 0 50Z", "M25 0H100L75 100H0Z", "M20 0H80L100 100H0Z", "M34 0H66V34H100V66H66V100H34V66H0V34H34Z"] },
  { id: "poly", name: tr("Polygones", "Polygons"), keys: "hexagone pentagone polygon", list: [regular(5), HEXAGON, regular(6), regular(8, Math.PI / 8), regular(10)] },
  { id: "stars", name: tr("Étoiles et badges", "Stars and badges"), keys: "etoile promo badge star sticker", list: [star(5, 21), star(4, 18), SPARK, star(6, 29), star(8, 34), star(12, 38), BURST, star(24, 43)] },
  { id: "arrows", name: tr("Flèches", "Arrows"), keys: "fleche arrow", list: [ARROW, "M100 34H42V8L0 50 42 92V66H100Z", "M34 100V42H8L50 0 92 42H66V100Z", "M0 30H70V0L100 50 70 100V70H0Z", "M0 0H70L100 50 70 100H0L30 50Z", "M0 0H70L100 50 70 100H0Z", "M30 0 100 50 30 100 0 100 50 50 0 0Z", "M0 50 24 16V38H76V16L100 50 76 84V62H24V84Z"] },
  { id: "talk", name: tr("Bulles", "Speech bubbles"), keys: "bulle parler texte speech", list: [BUBBLE, "M50 0C78 0 100 17 100 40S78 80 50 80C44 80 38 79 33 78L12 100 14 69C5 62 0 52 0 40 0 17 22 0 50 0Z", "M0 0H100V74H62L50 100 38 74H0Z", "M88 0H12A12 12 0 0 0 0 12V66A12 12 0 0 0 12 78H54L76 100V78H88A12 12 0 0 0 100 66V12A12 12 0 0 0 88 0Z"] },
  { id: "hearts", name: tr("Cœurs et gouttes", "Hearts and drops"), keys: "coeur amour heart drop goutte", list: [HEART, "M50 100 6 50C-8 28 14-6 50 24 86-6 108 28 94 50Z", DROP, "M100 0C100 60 78 100 40 100 14 100 0 82 0 60 0 22 40 0 100 0Z"] },
  { id: "banners", name: tr("Bannières", "Banners"), keys: "ruban etiquette banner ribbon tag", list: ["M0 20H100L86 50 100 80H0L14 50Z", "M10 0H90V100L50 78 10 100Z", "M10 0H90V76L50 100 10 76Z", "M0 25H78L100 50 78 75H0Z", "M12 20H88A12 12 0 0 0 100 32V68A12 12 0 0 0 88 80H12A12 12 0 0 0 0 68V32A12 12 0 0 0 12 20Z"] },
  { id: "clouds", name: tr("Nuages et taches", "Clouds and blobs"), keys: "nuage tache cloud blob", list: ["M26 86A24 24 0 0 1 20 40 30 30 0 0 1 76 30 28 28 0 0 1 76 86Z", BLOB, "M20 12C40-6 74 0 88 20s16 44 2 62-44 22-66 12S-2 66 2 46 8 23 20 12Z", "M50 2c18 0 22 14 34 22s18 22 10 38-20 14-28 26-26 14-38 4S8 74 4 56 8 30 20 22 34 2 50 2Z"] },
  { id: "flowers", name: tr("Fleurs et engrenages", "Flowers and gears"), keys: "fleur engrenage asterisque flower gear", list: [petals(5, 34, 21), petals(6, 36, 19), FLOWER, petals(12, 43, 11.5), petals(8, 50, 24, 0), gear(8, 37), gear(12, 40), rays(6, 8), rays(8, 6), rays(12, 4)] },
  { id: "fun", name: tr("Saisons", "Seasons"), keys: "noel sapin lune hiver christmas tree moon", list: [TREE, "M66 0A50 50 0 1 0 100 72 42 42 0 0 1 66 0Z", rays(6, 4), "M50 0 100 40H88V100H12V40H0Z"] },
];

/** Cadres : la photo prend cette forme. */
export const FRAMES = [SQUARE, ROUND, CIRCLE, ARCH, HEART, star(5, 24), HEXAGON, BLOB, FLOWER, DROP, BURST, "M0 0H70L100 50 70 100H0Z", "M50 0 100 50 50 100 0 50Z", TREE];
/** Grilles de photos : [x, y, largeur, hauteur] en pour cent de la page. */
export const GRIDS: [number, number, number, number][][] = [
  [[0, 0, 50, 100], [50, 0, 50, 100]],
  [[0, 0, 100, 50], [0, 50, 100, 50]],
  [[0, 0, 60, 100], [60, 0, 40, 50], [60, 50, 40, 50]],
  [[0, 0, 50, 50], [50, 0, 50, 50], [0, 50, 50, 50], [50, 50, 50, 50]],
  [[0, 0, 100, 60], [0, 60, 33.33, 40], [33.33, 60, 33.33, 40], [66.66, 60, 33.34, 40]],
  [[0, 0, 33.33, 100], [33.33, 0, 33.33, 100], [66.66, 0, 33.34, 100]],
];
