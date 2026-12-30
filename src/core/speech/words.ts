/** Découpe du son avant l'écoute et des mots après. Fonctions pures, sans navigateur. */
export interface Word { a: number; e: number; s: string }
export interface Cue { a: number; e: number; s: string; mots: Word[] }

/** Le modèle lit 16 000 échantillons par seconde, 30 secondes au plus à la fois. */
export const RATE = 16000;
const STEP = 0.1, LONG = 28, SEARCH = 9;

/** Niveau du son, tous les dixièmes de seconde. */
export function levels(pcm: Float32Array): Float32Array {
  const n = RATE * STEP, out = new Float32Array(Math.ceil(pcm.length / n));
  for (let i = 0; i < out.length; i++) {
    let sum = 0;
    const end = Math.min(pcm.length, (i + 1) * n);
    for (let j = i * n; j < end; j++) sum += pcm[j]! * pcm[j]!;
    out[i] = Math.sqrt(sum / (end - i * n));
  }
  return out;
}

/** Morceaux de 28 secondes au plus, en secondes, coupés dans un silence. Les morceaux muets sont laissés de côté. */
export function slices(pcm: Float32Array): [from: number, to: number][] {
  const lv = levels(pcm), max = LONG / STEP, out: [number, number][] = [];
  for (let from = 0; from < lv.length; ) {
    let to = Math.min(lv.length, from + max);
    if (to < lv.length) { let best = to; for (let i = to - SEARCH / STEP; i < to; i++) if (lv[i]! < lv[best]!) best = i; to = best + 1; }
    if (lv.subarray(from, to).some((v) => v > 0.004)) out.push([from * STEP, Math.min(to * STEP, pcm.length / RATE)]);
    from = to;
  }
  return out;
}

/** Phrases que le modèle invente sur de la musique ou du bruit (il a appris sur des sous-titres signés). */
const INVENTED = /amara\.org|sous-titr(es|age).{0,30}(par|soustitreur|st'? ?501|radio-canada|soci[ée]t[ée])|subtitles? by|merci d'avoir regard|thanks for watching/i;

/** Range les mots en sous-titres courts : une idée, un silence ou 34 signes au plus. */
export function toCues(words: Word[], end: number, max = 34): Cue[] {
  const kept: Word[] = [];
  for (const w of words) {
    const last = kept.at(-1);
    // « l'été » arrive en deux morceaux : le second n'a pas d'espace devant. « ? » reste avec son mot.
    if (last && (!/^\s/.test(w.s) || /^\s*[?!:;»]+$/.test(w.s))) { last.s += w.s.trimEnd(); last.e = w.e; } else kept.push({ ...w, s: w.s.trim() });
  }
  // Un « mot » très long est une boucle du modèle, pas de la parole.
  const said = kept.filter((w) => /[\p{L}\p{N}]/u.test(w.s) && w.s.length < 36), out: Cue[] = [];
  let run: Word[] = [];
  const text = (l: Word[]) => l.map((w) => w.s).join(" ");
  const close = () => { if (run.length) out.push({ a: run[0]!.a, e: run.at(-1)!.e, s: text(run), mots: run }); run = []; };
  for (const w of said) {
    const last = run.at(-1);
    if (last && (w.a - last.e > 0.6 || /[.!?…]$/.test(last.s) || text([...run, w]).length > max || (/[,;:]$/.test(last.s) && text(run).length > max / 2))) close();
    run.push(w);
  }
  close();
  // Pas de mot seul à la fin d'une phrase : il prend le précédent avec lui.
  out.forEach((c, i) => {
    const next = out[i + 1];
    if (!next || next.mots.length > 1 || c.mots.length < 3 || next.a - c.e > 0.6 || /[.!?…]$/.test(c.s)) return;
    next.mots.unshift(c.mots.pop()!);
    for (const q of [c, next]) Object.assign(q, { a: q.mots[0]!.a, e: q.mots.at(-1)!.e, s: text(q.mots) });
  });
  // Assez long pour être lu, sans déborder sur le suivant ni sur la fin.
  const list = out.filter((c) => !INVENTED.test(c.s));
  list.forEach((c, i) => { c.a = Math.max(0, c.a - 0.05); c.e = Math.max(c.a + 0.2, Math.min(Math.max(c.e + 0.15, c.a + 0.9), list[i + 1] ? list[i + 1]!.a - 0.06 : end)); });
  return list;
}

/** Moment de chaque mot après une correction : même nombre de mots, mêmes moments ; sinon, répartis selon leur longueur. */
export function retime(c: Cue, s: string): Cue {
  const l = s.split(/\s+/).filter(Boolean);
  if (l.length === c.mots.length) return { ...c, s, mots: c.mots.map((m, i) => ({ ...m, s: l[i]! })) };
  const all = l.reduce((n, w) => n + w.length + 1, 0);
  let at = c.a;
  return { ...c, s, mots: l.map((w) => { const a = at; at += ((c.e - c.a) * (w.length + 1)) / all; return { a, e: at, s: w }; }) };
}
