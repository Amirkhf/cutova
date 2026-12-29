/**
 * Vue navigateur de la source unique `models.json` (aussi lue par Node via
 * `scripts/model-manifest.mjs`). Pour changer le modèle d'un moteur : modifier
 * `models.json` > `engines`, rien d'autre.
 *
 * `repoId` est l'identifiant transmis à `AutoModel.from_pretrained` / `AutoProcessor.from_pretrained`.
 * Avec `env.allowRemoteModels = false` et `env.allowLocalModels = true`, transformers.js résout
 * les fichiers sous `${env.localModelPath}${repoId}/...`, soit `/models/<repoId>/...`, exactement
 * l'arborescence écrite par `scripts/fetch-model.mjs` dans `public/models/`.
 */
import catalog from "./models.json";

export type EngineFamily = "webgpu" | "wasm";

export interface ModelInfo {
  id: string;
  repoId: string;
  revision: string;
  license: string;
  inputSize: number;
  /** Besoins WebGPU (limites minimales de l'adaptateur), voir engine-selection.ts. */
  webgpu: { minStorageBuffersPerShaderStage?: number };
}

export function getModelForEngine(engine: EngineFamily): ModelInfo {
  const id = catalog.engines[engine];
  const model = (catalog.models as Record<string, { repoId: string; revision: string; license: string; inputSize: number; webgpu?: { minStorageBuffersPerShaderStage?: number } }>)[id];
  if (!model) throw new Error(`models.json : modèle "${id}" introuvable pour le moteur ${engine}`);
  return { id, repoId: model.repoId, revision: model.revision, license: model.license, inputSize: model.inputSize, webgpu: model.webgpu ?? {} };
}

/** Taille de l'aperçu provisoire (tous les modèles retenus travaillent en 1024×1024). */
export const MODEL_INPUT_SIZE = 1024;

export interface UpscaleModelInfo {
  id: string;
  repoId: string;
  revision: string;
  weightsPath: string;
}

export function getUpscaleModelInfo(): UpscaleModelInfo {
  const engines = catalog.engines as Record<string, string>;
  const id = engines.upscale;
  if (!id) throw new Error('models.json : pas de moteur "upscale"');
  const models = catalog.models as object as Record<string, { repoId: string; revision: string; weights: { fp32: { path: string } } }>;
  const model = models[id];
  if (!model) throw new Error(`models.json : modèle "${id}" introuvable`);
  return { id, repoId: model.repoId, revision: model.revision, weightsPath: model.weights.fp32.path };
}

export interface SpeechModelInfo {
  repoId: string;
  revision: string;
  /** Poids à télécharger la première fois, en octets. */
  bytes: number;
}

/** Reconnaissance vocale. `light` : petit modèle, pour les téléphones et les appareils avec peu de mémoire. */
export function getSpeechModelInfo(light: boolean): SpeechModelInfo {
  const { repoId, revision, weights } = catalog.models[(light ? catalog.engines.speechLight : catalog.engines.speech) as "whisper-small"];
  return { repoId, revision, bytes: weights.encoder.size + weights.decoder.size };
}
