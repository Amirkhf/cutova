import { tr } from "../../../i18n/tr.ts";
import type { Anim, El } from "../design-maker/scene.ts";
import { totalOf, type Clip as Base } from "./timeline.ts";

export type Transition = "fade" | "black" | "flash" | "left" | "up" | "zoom" | "wipe" | "circle";
export interface Clip extends Base {
  /** Retouche : une clé de FILTERS. */
  filter: string;
  zoom: number;
  /** Partie visible quand l'image dépasse du cadre, de 0 à 1. */
  px: number;
  py: number;
  turn: 0 | 90 | 180 | 270;
  flip: boolean;
  /** Zoom lent pendant tout le plan. */
  drift: boolean;
  /** Passage depuis le plan précédent. */
  enter: Transition | "";
}
/** Texte, image ou autocollant posé sur la vidéo. `el.x` et `el.y` vont de 0 à 1 : ils suivent le format. */
export interface Layer { id: string; el: El; start: number; end: number; name?: string; blob?: Blob }
export interface Sound { id: string; file: Blob; name: string; audio: HTMLAudioElement; length: number; from: number; start: number; volume: number; loop: boolean; fadeIn: number; fadeOut: number; kind: "music" | "sfx" | "voice" }
export interface Cue { id: string; start: number; end: number; text: string }
export interface State { clips: Clip[]; layers: Layer[]; sounds: Sound[]; cues: Cue[]; cueLook: string; cueY: number; cueSize: number; format: string; duck: boolean }

export const EMPTY: State = { clips: [], layers: [], sounds: [], cues: [], cueLook: "band", cueY: 0.8, cueSize: 1, format: "vertical", duck: true };
export const newClip = { from: 0, speed: 1, whole: false, filter: "", zoom: 1, px: 0.5, py: 0.5, turn: 0 as const, flip: false, drift: false, enter: "" as const };

export const FORMATS: Record<string, [name: string, ratio: number, use: string]> = {
  vertical: ["Vertical 9:16", 9 / 16, "TikTok, Reels, Shorts, Snapchat"], wide: [tr("Paysage 16:9", "Landscape 16:9"), 16 / 9, "YouTube, TV"], portrait: ["Portrait 4:5", 4 / 5, tr("Fil Instagram et Facebook", "Instagram and Facebook feed")], square: [tr("Carré 1:1", "Square 1:1"), 1, tr("Publications, annonces", "Posts, ads")], tall: ["Portrait 3:4", 3 / 4, tr("Grille Instagram", "Instagram grid")], cinema: [tr("Cinéma 21:9", "Cinema 21:9"), 21 / 9, tr("Bandes-annonces", "Trailers")],
};

/** Réglages lus par le navigateur (ctx.filter) : rapides, même image par image. */
export const FILTERS: Record<string, [name: string, css: string]> = {
  "": [tr("Aucun", "None"), "none"], vivid: [tr("Vif", "Vivid"), "saturate(1.45) contrast(1.08)"], warm: [tr("Chaud", "Warm"), "sepia(.22) saturate(1.3) hue-rotate(-8deg)"], cold: [tr("Froid", "Cold"), "saturate(.95) hue-rotate(12deg) brightness(1.03) contrast(1.05)"], film: [tr("Pellicule", "Film"), "contrast(.92) saturate(.8) sepia(.18) brightness(1.06)"], bw: [tr("Noir et blanc", "Black and white"), "grayscale(1) contrast(1.12)"],
  noir: [tr("Drame", "Drama"), "grayscale(1) contrast(1.5) brightness(.88)"], retro: [tr("Rétro", "Retro"), "sepia(.55) contrast(1.05) saturate(1.2)"], light: [tr("Lumineux", "Bright"), "brightness(1.16) saturate(1.06)"], night: [tr("Nuit", "Night"), "brightness(.74) contrast(1.15) saturate(.85) hue-rotate(14deg)"], soft: [tr("Pastel", "Pastel"), "saturate(.72) brightness(1.12) contrast(.9)"], pop: ["Pop", "saturate(2) contrast(1.15)"], blur: [tr("Flou", "Blur"), "blur(9px)"],
};

export const TRANSITIONS: Record<Transition | "", string> = { "": tr("Aucun", "None"), fade: tr("Fondu", "Crossfade"), black: tr("Par le noir", "Through black"), flash: "Flash", left: tr("Pousser", "Push"), up: tr("Vers le haut", "Slide up"), zoom: "Zoom", wipe: tr("Volet", "Wipe"), circle: tr("Cercle", "Circle") };
/** Durée d'un passage, en secondes. */
export const PASS = 0.5;

/** Styles de texte ; `size` = part de la largeur de l'image. */
export const LOOKS: [name: string, props: Partial<El>][] = [
  [tr("Simple", "Simple"), { font: "Schibsted Grotesk", fill: "#ffffff", fx: "lift", size: 0.07 }],
  [tr("Titre choc", "Bold title"), { font: "Anton", fill: "#ffd23f", fx: "shadow", fxColor: "#131a33", size: 0.14 }],
  [tr("Bandeau", "Band"), { font: "Schibsted Grotesk", fill: "#ffffff", fx: "box", fxColor: "#131a33", size: 0.055, lineHeight: 1.4 }],
  [tr("Surligné", "Highlighted"), { font: "Poppins", fill: "#131a33", fx: "box", fxColor: "#ffd23f", size: 0.065, lineHeight: 1.4 }],
  [tr("Néon", "Neon"), { font: "Pacifico", fill: "#ffffff", fx: "neon", fxColor: "#ff4fa3", size: 0.11 }],
  [tr("Doux", "Soft"), { font: "Playfair Display", fill: "#ffffff", fx: "lift", size: 0.085 }],
  [tr("Contour", "Outline"), { font: "Bebas Neue", fill: "#ffffff", fx: "hollow", fxColor: "#ffffff", size: 0.15 }],
  [tr("Manuscrit", "Handwritten"), { font: "Caveat", fill: "#ffffff", fx: "lift", size: 0.115 }],
  [tr("Machine", "Tech"), { font: "Space Grotesk", fill: "#7dffb0", fx: "box", fxColor: "#0c1a14", size: 0.05, lineHeight: 1.5 }],
  [tr("Générique", "Credits"), { font: "Oswald", fill: "#ffffff", caps: true, spacing: 0.16, size: 0.055 }],
  [tr("Corail", "Coral"), { font: "Poppins", bold: true, fill: "#ffffff", fx: "box", fxColor: "#ff5a45", size: 0.06, lineHeight: 1.45 }],
  [tr("Élégant", "Elegant"), { font: "Abril Fatface", fill: "#fff3df", fx: "shadow", fxColor: "#26335f", size: 0.115 }],
];
export const ENTRIES: [Anim | "", string][] = [["", tr("Aucune", "None")], ["fade", tr("Fondu", "Fade")], ["rise", tr("Monter", "Rise")], ["slide", tr("Glisser", "Slide")], ["pop", tr("Rebond", "Pop")], ["zoom", "Zoom"], ["type", tr("Écriture", "Typing")]];

export const total = (s: State): number => totalOf(s.clips);
export const copy = (s: State): State => ({ ...s, clips: s.clips.map((c) => ({ ...c })), layers: s.layers.map((l) => ({ ...l, el: { ...l.el } })), sounds: s.sounds.map((x) => ({ ...x })), cues: s.cues.map((c) => ({ ...c })) });

export const soundLength = (s: Sound, all: number): number => Math.max(0.05, Math.min(s.loop ? Infinity : s.length - s.from, Math.max(all - s.start, 0.05)));

/** Volume d'un son à l'instant `t` : entrée et sortie douces, et musique baissée quand une voix parle. */
export function gainAt(sound: Sound, t: number, state: State): number {
  const all = total(state);
  const at = t - sound.start;
  const length = soundLength(sound, all);
  if (at < 0 || at > length) return 0;
  const inn = sound.fadeIn ? Math.min(1, at / sound.fadeIn) : 1;
  const out = sound.fadeOut ? Math.min(1, (length - at) / sound.fadeOut) : 1;
  return sound.volume * inn * out * (state.duck && sound.kind === "music" ? 1 - 0.72 * speech(state, t) : 1);
}
/** 0 = personne ne parle, 1 = une voix parle ; montée et descente en un tiers de seconde. */
function speech(state: State, t: number): number {
  let most = 0;
  for (const v of state.sounds) {
    if (v.kind !== "voice") continue;
    const end = v.start + soundLength(v, total(state));
    most = Math.max(most, Math.min(1, Math.max(0, Math.min(t - v.start + 0.35, end + 0.35 - t) / 0.35)));
  }
  return most;
}
