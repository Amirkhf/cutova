/** Calculs du montage : où commence chaque plan, couper, déplacer. Aucun accès à la page : testé à part. */
export interface Clip {
  id: string;
  kind: "video" | "image";
  file: File;
  media: HTMLVideoElement | HTMLImageElement;
  w: number;
  h: number;
  /** Durée du fichier ; infinie pour une photo. */
  length: number;
  /** Passage gardé, en secondes du fichier. */
  from: number;
  to: number;
  speed: number;
  volume: number;
  /** Image entière sur bords flous, au lieu de remplir le cadre. */
  whole: boolean;
}

export const lengthOf = (c: Pick<Clip, "from" | "to" | "speed">): number => (c.to - c.from) / c.speed;
export const totalOf = (clips: Pick<Clip, "from" | "to" | "speed">[]): number => clips.reduce((sum, c) => sum + lengthOf(c), 0);

/** Plan à l'écran à l'instant `t`, et son début dans le montage. */
export function clipAt<T extends Pick<Clip, "from" | "to" | "speed">>(clips: T[], t: number): { clip: T; index: number; start: number } | null {
  let start = 0;
  for (const [index, clip] of clips.entries()) {
    const end = start + lengthOf(clip);
    if (t < end || index === clips.length - 1) return { clip, index, start };
    start = end;
  }
  return null;
}

/** Coupe le plan sous le curseur en deux ; rien si on est trop près d'un bord. */
export function splitAt<T extends Pick<Clip, "from" | "to" | "speed" | "id">>(clips: T[], t: number, id: string): T[] {
  const hit = clipAt(clips, t);
  if (!hit) return clips;
  const cut = hit.clip.from + (t - hit.start) * hit.clip.speed;
  if (cut - hit.clip.from < 0.1 || hit.clip.to - cut < 0.1) return clips;
  return clips.flatMap((c) => (c === hit.clip ? [{ ...c, to: cut }, { ...c, id, from: cut }] : [c]));
}

/** Position dans la liste pour un plan lâché à l'instant `t`. */
export function slotAt(clips: Pick<Clip, "from" | "to" | "speed">[], t: number): number {
  let start = 0;
  for (const [i, c] of clips.entries()) { const l = lengthOf(c); if (t < start + l / 2) return i; start += l; }
  return clips.length;
}
