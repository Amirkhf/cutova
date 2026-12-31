/// <reference lib="webworker" />
/**
 * Reconnaissance vocale dans un Web Worker : Whisper en WASM, un morceau de son à la fois. Le son ne quitte pas l'appareil.
 * Même chargement que `inference/worker.ts` : fichiers du site en local, stockage externe en production, gardés dans OPFS.
 */
import { env, pipeline, Tensor, type AutomaticSpeechRecognitionPipeline } from "@huggingface/transformers";
import wasmModule from "onnxruntime-web/ort-wasm-simd-threaded.mjs?url";
import { getSpeechModelInfo } from "../model/model-source.ts";
import { createOpfsCache } from "../model/opfs-cache.ts";
import { MODEL_BASE_URL, REMOTE_PATH_TEMPLATE, remoteOrtDir } from "../model/remote.ts";
import { wasmThreadCount } from "../inference/inference-utils.ts";
import { RATE, slices, type Word } from "./words.ts";

export interface SpeechRequest { pcm: Float32Array; light: boolean; /** Code de la langue parlée, ou vide pour la reconnaître. */ lang: string }
export type SpeechMessage =
  | { type: "progress"; file: string; loaded: number; total: number }
  | { type: "part"; done: number; total: number }
  | { type: "done"; words: Word[]; lang: string }
  | { type: "error"; message: string };

const scope = self as DedicatedWorkerGlobalScope, post = (m: SpeechMessage) => scope.postMessage(m);
env.allowRemoteModels = !!MODEL_BASE_URL;
env.allowLocalModels = !MODEL_BASE_URL;
if (MODEL_BASE_URL) { env.remoteHost = `${MODEL_BASE_URL}/`; env.remotePathTemplate = REMOTE_PATH_TEMPLATE; }
env.useWasmCache = false; // voir inference/worker.ts

async function load(light: boolean): Promise<AutomaticSpeechRecognitionPipeline> {
  const cache = await createOpfsCache(), dir = remoteOrtDir(), wasm = env.backends.onnx.wasm!, { repoId, revision } = getSpeechModelInfo(light);
  if (cache) { env.useCustomCache = true; env.customCache = cache; }
  wasm.numThreads = wasmThreadCount(navigator.hardwareConcurrency, scope.crossOriginIsolated);
  wasm.wasmPaths = { mjs: wasmModule, wasm: dir ? `${dir}ort-wasm-simd-threaded.wasm` : (await import("onnxruntime-web/ort-wasm-simd-threaded.wasm?url")).default };
  return pipeline("automatic-speech-recognition", repoId, {
    revision, device: "wasm", dtype: { encoder_model: "q8", decoder_model_merged: "q8" }, local_files_only: !MODEL_BASE_URL,
    session_options: { executionProviders: ["wasm"], enableCpuMemArena: false, enableMemPattern: false },
    progress_callback: (p) => { if (p.status === "progress") post({ type: "progress", file: p.file, loaded: p.loaded, total: p.total }); },
  });
}

/** Langues reconnues d'office. Sur de la musique, le modèle hésite entre des langues rares : aucune ne dépasse la moitié. */
const LANGS = ["fr", "en", "es", "it", "de", "pt", "nl", "ar", "tr", "pl", "ro", "ru", "uk", "zh", "ja", "ko", "hi", "vi"];
interface Config { decoder_start_token_id: number; no_timestamps_token_id: number; lang_to_id: Record<string, number> }
interface Heard { silence: number; langs: Map<string, number> }
/** Une seule lecture : y a-t-il quelqu'un qui parle, et dans quelle langue ? */
async function probe(asr: AutomaticSpeechRecognitionPipeline, pcm: Float32Array): Promise<Heard> {
  const g = (asr.model as unknown as { generation_config: Config }).generation_config, { input_features } = await asr.processor!(pcm);
  const { logits: { data } } = (await asr.model({ input_features, decoder_input_ids: new Tensor("int64", [BigInt(g.decoder_start_token_id)], [1, 1]) })) as { logits: { data: Float32Array } };
  const top = data.reduce((a, b) => Math.max(a, b), -Infinity), part = (id: number) => Math.exp(data[id]! - top), langs = Object.entries(g.lang_to_id).map(([k, id]) => [k.slice(2, -2), part(id)] as const), all = langs.reduce((n, [, p]) => n + p, 0);
  return { silence: part(g.no_timestamps_token_id - 1) / data.reduce((a, b) => a + Math.exp(b - top), 0), langs: new Map(langs.filter(([k]) => LANGS.includes(k)).map(([k, p]) => [k, p / all])) };
}

scope.onmessage = async ({ data: { pcm, light, lang } }: MessageEvent<SpeechRequest>) => {
  try {
    const parts = slices(pcm), words: Word[] = [], chosen = !!lang;
    if (!parts.length) return post({ type: "done", words, lang });
    const asr = await load(light), votes = new Map<string, number>(), heard: Heard[] = [];
    post({ type: "part", done: 0, total: parts.length });
    const cut = ([a, b]: [number, number]) => pcm.subarray(Math.round(a * RATE), Math.round(b * RATE)), listen = async (i: number) => (heard[i] ??= await probe(asr, cut(parts[i]!)));
    // La langue se décide sur les trois premiers morceaux où elle est nette. Aucun : personne ne parle.
    for (let i = 0, n = 0; !chosen && i < parts.length && n < 3; i++) {
      const { silence, langs } = await listen(i), best = [...langs].sort((a, b) => b[1] - a[1])[0]!;
      if (silence < 0.6 && best[1] > 0.5) { n++; votes.set(best[0], (votes.get(best[0]) ?? 0) + best[1]); }
    }
    lang ||= [...votes].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
    for (const [i, part] of parts.entries()) {
      const { silence, langs } = await listen(i);
      if (lang && (chosen ? silence < 0.9 : silence < 0.6 && langs.get(lang)! > 0.3)) {
        const { chunks = [] } = (await asr(cut(part), { return_timestamps: "word", language: lang, task: "transcribe", no_repeat_ngram_size: 8 } as object)) as { chunks?: { text: string; timestamp: [number, number | null] }[] };
        for (const { text, timestamp: [a, e] } of chunks) words.push({ a: part[0] + a, e: Math.min(part[1], part[0] + (e ?? a + 0.3)), s: text });
      }
      post({ type: "part", done: i + 1, total: parts.length });
    }
    post({ type: "done", words, lang });
  } catch (e) { post({ type: "error", message: e instanceof Error ? e.message : String(e) }); }
};
