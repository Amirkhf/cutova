import type { Align, El } from "./scene.ts";

let serial = 0;
export const newId = (): string => `e${Date.now().toString(36)}${serial++}`;
export const element = (type: El["type"], props: Partial<El>): El => ({ id: newId(), type, x: 0, y: 0, w: 100, h: 100, r: 0, opacity: 1, fill: "#131a33", stroke: "#ffffff", strokeW: 0, radius: 0, ...(type === "text" ? { text: "", font: "Schibsted Grotesk", size: 40, bold: true, align: "left" as Align, lineHeight: 1.15 } : {}), ...props });
