/** Maquettes : un objet dessiné par nous, avec un cadre où glisser son image. */
import { tr } from "../../../i18n/tr.ts";
import type { El } from "./scene.ts";
import { SQUARE } from "./shapes.ts";
import { element, newId } from "./templates.ts";

const SHIRT = "M34 4C38 11 62 11 66 4L86 13 100 36 84 45 79 37V98H21V37L16 45 0 36 14 13Z";
type Make = (w: number, x: number, y: number, src?: string) => El[];
/** Pièces en part de la largeur de l'objet, centrées sur lui. */
const build = (parts: (w: number, src?: string) => [type: El["type"], dx: number, dy: number, w: number, h: number, props: Partial<El>][]): Make => (w, x, y, src) => {
  const group = newId();
  return parts(w, src).map(([type, dx, dy, pw, ph, props]) => element(type, { x: x + dx * w, y: y + dy * w, w: pw * w, h: ph * w, group, ...props }));
};
export const MOCKUPS: { id: string; name: string; /** Largeur ÷ hauteur de l'objet. */ ratio: number; make: Make }[] = [
  { id: "phone", name: tr("Téléphone", "Phone"), ratio: 0.49, make: build((w, src) => [["rect", 0, 0, 1, 2.04, { radius: w * 0.15, fill: "#20263d", fx: "lift" }], ["image", 0, 0, 0.92, 1.96, { radius: w * 0.11, src, zoom: 1 }], ["rect", 0, -0.9, 0.28, 0.07, { radius: w * 0.04, fill: "#20263d" }]]) },
  { id: "tablet", name: tr("Tablette", "Tablet"), ratio: 1.38, make: build((w, src) => [["rect", 0, 0, 1, 0.72, { radius: w * 0.05, fill: "#20263d", fx: "lift" }], ["image", 0, 0, 0.94, 0.66, { radius: w * 0.025, src, zoom: 1 }]]) },
  { id: "laptop", name: tr("Ordinateur", "Laptop"), ratio: 1.66, make: build((w, src) => [["rect", 0, -0.03, 0.82, 0.53, { radius: w * 0.022, fill: "#20263d" }], ["image", 0, -0.03, 0.785, 0.49, { radius: w * 0.006, src, zoom: 1 }], ["shape", 0, 0.255, 1, 0.045, { d: "M0 0H100C100 60 97 100 92 100H8C3 100 0 60 0 0Z", fill: "#c4cad8", fx: "lift" }], ["rect", 0, 0.242, 0.14, 0.015, { radius: w * 0.008, fill: "#9aa3b8" }]]) },
  { id: "browser", name: tr("Page web", "Web page"), ratio: 1.5, make: build((w, src) => [["rect", 0, 0, 1, 0.66, { radius: w * 0.022, fill: "#ffffff", fx: "lift" }], ...["#ff6b57", "#ffc94d", "#3fc1a5"].map((fill, i): [El["type"], number, number, number, number, Partial<El>] => ["ellipse", -0.46 + i * 0.03, -0.3, 0.017, 0.017, { fill }]), ["rect", 0.06, -0.3, 0.72, 0.032, { radius: w * 0.016, fill: "#eef1f8" }], ["image", 0, 0.03, 0.98, 0.58, { src, zoom: 1 }]]) },
  { id: "frame", name: tr("Affiche encadrée", "Framed poster"), ratio: 0.74, make: build((_, src) => [["rect", 0, 0, 1, 1.36, { fill: "#8a5a3b", fx: "lift" }], ["rect", 0, 0, 0.93, 1.29, { fill: "#fffdf8" }], ["image", 0, 0, 0.8, 1.13, { src, zoom: 1 }]]) },
  { id: "polaroid", name: tr("Photo instantanée", "Instant photo"), ratio: 0.84, make: build((w, src) => [["rect", 0, 0, 1, 1.18, { radius: w * 0.012, fill: "#ffffff", fx: "lift" }], ["image", 0, -0.09, 0.88, 0.88, { src, zoom: 1 }], ["text", 0, 0.475, 0.88, 0.12, { text: tr("un beau souvenir", "a lovely day"), font: "Caveat", size: w * 0.095, align: "center", fill: "#26335f" }]]) },
  { id: "shirt", name: tr("Tee-shirt", "T-shirt"), ratio: 1, make: build((_, src) => [["shape", 0, 0, 1, 1, { d: SHIRT, fill: "#ffffff", fx: "lift" }], ["image", 0, 0.02, 0.38, 0.44, { d: SQUARE, src, zoom: 1 }]]) },
];
