import { FORMATS_MAX, type Design, type Doc, type El } from "./scene.ts";
import { get, put } from "./store.ts";

/** Projet tel qu'il part en ligne : les images importées voyagent avec lui. */
export interface Packed { doc: Doc; files: Record<string, string> }

/** Image déjà lue ou reçue : son contenu, pour ne pas la relire à chaque enregistrement. */
const known = new Map<string, string>();
const byContent = new Map<string, string>();
const remember = (src: string, data: string) => { known.set(src, data); byContent.set(data, src); };

const toText = (blob: Blob) => new Promise<string>((ok, ko) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = ko; r.readAsDataURL(blob); });
function toBlob(data: string): Blob {
  const [head, body] = data.split(",");
  return new Blob([Uint8Array.from(atob(body), (c) => c.charCodeAt(0))], { type: head.slice(5, head.indexOf(";")) });
}

export async function pack(doc: Doc): Promise<Packed> {
  const files: Record<string, string> = {};
  for (const src of new Set(doc.pages.flatMap((p) => p.els.map((el) => el.src)))) {
    if (!src?.startsWith("img:")) continue;
    if (!known.has(src)) { const blob = await get<Blob>(src).catch(() => undefined); if (blob) remember(src, await toText(blob)); }
    if (known.has(src)) files[src] = known.get(src)!;
  }
  return { doc, files };
}

const TYPES = ["text", "rect", "ellipse", "image", "shape", "draw", "table", "chart"];
/** Images du site seulement, jamais une adresse extérieure. */
const OWN = /^(sticker:[\w-]+|\/(photos|backgrounds|elements|examples|showcase|templates)\/[\w./-]+)$/;

/** Projet reçu : tailles raisonnables, éléments connus, images rangées sous un nouveau nom pour ne rien écraser ici. */
export async function unpack(data: Packed): Promise<Doc> {
  const names = new Map<string, string>();
  for (const [src, content] of Object.entries(data.files ?? {})) {
    if (typeof content !== "string" || !content.startsWith("data:image/")) continue;
    let mine = byContent.get(content);
    if (!mine) { mine = `img:${crypto.randomUUID()}`; remember(mine, content); await put(mine, toBlob(content)).catch(() => undefined); }
    names.set(src, mine);
  }
  const num = (v: unknown, d: number) => (Number.isFinite(v) ? (v as number) : d);
  const pages = (Array.isArray(data.doc?.pages) ? data.doc.pages : []).slice(0, 200).map((p): Design => ({
    ...p, w: Math.min(FORMATS_MAX, Math.max(20, num(p.w, 1080))), h: Math.min(FORMATS_MAX, Math.max(20, num(p.h, 1080))),
    els: (Array.isArray(p.els) ? p.els : []).slice(0, 2000).filter((el) => el && TYPES.includes(el.type)).flatMap((el): El[] => {
      const src = el.src && (names.get(el.src) ?? (OWN.test(el.src) && !el.src.includes("..") ? el.src : undefined));
      if (el.src && !src) return [];
      return [{ ...el, ...(src ? { src } : {}), id: String(el.id), x: num(el.x, 0), y: num(el.y, 0), w: num(el.w, 100), h: num(el.h, 100), r: num(el.r, 0), opacity: num(el.opacity, 1), ...(el.type === "text" ? { text: String(el.text ?? ""), size: Math.min(4000, num(el.size, 40)), font: String(el.font ?? "Schibsted Grotesk").replace(/["\\]/g, "") } : {}) }];
    }),
  }));
  if (!pages.length) throw new Error("empty");
  return { id: String(data.doc.id), name: String(data.doc.name ?? "").slice(0, 120), pages };
}
