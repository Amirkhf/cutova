import type { Clip, Layer, Sound, State } from "./model.ts";

/** Le montage en cours, gardé sur l'appareil (IndexedDB). Les fichiers sont rangés une fois, à part des réglages. */
type SavedMedia<T> = Omit<T, "media" | "audio" | "file" | "blob">;
interface Saved { state: Omit<State, "clips" | "sounds" | "layers"> & { clips: SavedMedia<Clip>[]; sounds: SavedMedia<Sound>[]; layers: SavedMedia<Layer>[] }; height: number }

async function call<T>(mode: IDBTransactionMode, act: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await new Promise<IDBDatabase>((ok, ko) => { const r = indexedDB.open("cutova-video", 1); r.onupgradeneeded = () => r.result.createObjectStore("kv"); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
  try { return await new Promise((ok, ko) => { const r = act(db.transaction("kv", mode).objectStore("kv")); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); }); } finally { db.close(); }
}

/** Même fichier, même clé : un plan coupé en deux ne le range pas deux fois. */
const keys = new WeakMap<Blob, string>();
async function keep(blob: Blob): Promise<string> {
  let key = keys.get(blob);
  if (!key) { key = `file:${crypto.randomUUID()}`; await call("readwrite", (s) => s.put(blob, key)); keys.set(blob, key); }
  return key;
}

export async function saveMontage(state: State, height: number): Promise<void> {
  const file: Record<string, string> = {};
  for (const x of [...state.clips, ...state.sounds]) file[x.id] = await keep(x.file);
  for (const l of state.layers) if (l.blob) file[l.id] = await keep(l.blob);
  const strip = <T extends object>({ media: _m, audio: _a, file: _f, blob: _b, ...rest }: T & { media?: unknown; audio?: unknown; file?: unknown; blob?: unknown }) => rest;
  const saved = { state: { ...state, clips: state.clips.map(strip), sounds: state.sounds.map(strip), layers: state.layers.map(strip) }, height };
  await call("readwrite", (s) => s.put({ saved, file }, "current"));
  const used = new Set(Object.values(file));
  for (const k of await call("readonly", (s) => s.getAllKeys())) if (String(k).startsWith("file:") && !used.has(String(k))) await call("readwrite", (s) => s.delete(k));
}

export async function loadMontage(): Promise<{ saved: Saved; files: Map<string, Blob> } | null> {
  const got = (await call("readonly", (s) => s.get("current"))) as { saved: Saved; file: Record<string, string> } | undefined;
  if (!got) return null;
  const files = new Map<string, Blob>();
  for (const [id, key] of Object.entries(got.file)) { const blob = (await call("readonly", (s) => s.get(key))) as Blob | undefined; if (blob) { keys.set(blob, key); files.set(id, blob); } }
  return { saved: got.saved, files };
}
export const forgetMontage = (): Promise<unknown> => call("readwrite", (s) => s.clear());
