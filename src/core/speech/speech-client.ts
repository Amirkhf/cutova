/** Écoute un son et rend les mots avec leur moment. Le worker est fermé à la fin : le modèle ne reste pas en mémoire. */
import { getSpeechModelInfo } from "../model/model-source.ts";
import type { SpeechMessage, SpeechRequest } from "./speech-worker.ts";
import type { Word } from "./words.ts";

/** Petit modèle sur téléphone et sur les appareils qui annoncent peu de mémoire. */
export const light = (): boolean => matchMedia("(pointer:coarse)").matches || ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) < 8;
/** Téléchargement de la première fois, en octets. */
export const weight = (): number => getSpeechModelInfo(light()).bytes;

/** `step` : "load" pendant le téléchargement, puis les secondes restantes (null tant qu'on ne sait pas). */
export function transcribe(pcm: Float32Array, { lang = "", signal, progress }: { lang?: string; signal?: AbortSignal; progress?: (part: number, step: "load" | number | null) => void } = {}): Promise<{ words: Word[]; lang: string }> {
  return new Promise((resolve, reject) => {
    signal?.throwIfAborted();
    const worker = new Worker(new URL("./speech-worker.ts", import.meta.url), { type: "module" }), files = new Map<string, [number, number]>(), stop = () => { worker.terminate(); reject(new DOMException("", "AbortError")); };
    const end = (f: () => void) => { signal?.removeEventListener("abort", stop); worker.terminate(); f(); };
    let started = 0;
    signal?.addEventListener("abort", stop, { once: true });
    worker.onerror = (e) => end(() => reject(new Error(e.message || "speech worker")));
    worker.onmessage = ({ data: m }: MessageEvent<SpeechMessage>) => {
      if (m.type === "progress") {
        files.set(m.file, [m.loaded, m.total]);
        const got = [...files.values()].reduce((n, [l]) => n + l, 0), all = weight();
        progress?.(Math.min(1, got / all), "load");
      } else if (m.type === "part") {
        started ||= performance.now();
        progress?.(m.done / m.total, m.done ? Math.ceil((((performance.now() - started) / m.done) * (m.total - m.done)) / 1000) : null);
      }
      else if (m.type === "error") end(() => reject(new Error(m.message)));
      else end(() => resolve({ words: m.words, lang: m.lang }));
    };
    worker.postMessage({ pcm, light: light(), lang } satisfies SpeechRequest);
  });
}
