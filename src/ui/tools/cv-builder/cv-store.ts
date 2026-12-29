import type { Cv } from "./cv-model.ts";

/** CV ouvert dans l'éditeur : son contenu et sa place dans « Mes CV ». */
export const CV_KEY = "cutova-cv";
export const ID_KEY = "cutova-cv-id";

/** CV gardés sur l'appareil (IndexedDB) : chaque import et chaque nouveau CV a sa place, rien n'est écrasé. */
export interface SavedCv { id: string; name: string; updated: number; cv: Cv }

async function call<T>(mode: IDBTransactionMode, act: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await new Promise<IDBDatabase>((ok, ko) => { const r = indexedDB.open("cutova-cv", 1); r.onupgradeneeded = () => r.result.createObjectStore("cv", { keyPath: "id" }); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
  try { return await new Promise((ok, ko) => { const r = act(db.transaction("cv", mode).objectStore("cv")); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); }); } finally { db.close(); }
}
export const saveCv = (item: SavedCv): Promise<unknown> => call("readwrite", (s) => s.put(item));
export const getCv = (id: string): Promise<SavedCv | undefined> => call("readonly", (s) => s.get(id) as IDBRequest<SavedCv | undefined>);
export async function eraseCv(id: string): Promise<void> {
  await call("readwrite", (s) => s.delete(id));
  // S'il était ouvert dans l'éditeur, il ne doit pas revenir tout seul.
  if (localStorage.getItem(ID_KEY) === id) { localStorage.removeItem(ID_KEY); localStorage.removeItem(CV_KEY); }
}
/** Du plus récent au plus ancien. */
export const allCvs = async (): Promise<SavedCv[]> => (await call("readonly", (s) => s.getAll() as IDBRequest<SavedCv[]>)).sort((a, b) => b.updated - a.updated);
