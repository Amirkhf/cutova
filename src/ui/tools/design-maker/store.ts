import type { Doc } from "./scene.ts";

/** Sauvegarde du design sur l'appareil (IndexedDB : les images y tiennent, contrairement à localStorage). */
function open(): Promise<IDBDatabase> {
  return new Promise((ok, ko) => {
    const request = indexedDB.open("cutova-design", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("files");
    request.onsuccess = () => ok(request.result);
    request.onerror = () => ko(request.error);
  });
}

async function call<T>(mode: IDBTransactionMode, act: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise((ok, ko) => {
      const request = act(db.transaction("files", mode).objectStore("files"));
      request.onsuccess = () => ok(request.result);
      request.onerror = () => ko(request.error);
    });
  } finally { db.close(); }
}

export const put = (key: string, value: unknown): Promise<unknown> => call("readwrite", (s) => s.put(value, key));
export const get = <T>(key: string): Promise<T | undefined> => call("readonly", (s) => s.get(key) as IDBRequest<T | undefined>);

/** Retire les images que plus aucun design sauvegardé n'utilise. */
export async function prune(used: Set<string>): Promise<void> {
  for (const key of await call("readonly", (s) => s.getAllKeys())) if (String(key).startsWith("img:") && !used.has(String(key))) await call("readwrite", (s) => s.delete(key));
}

/** Projet enregistré, avec sa vignette. */
export interface SavedDoc extends Doc { updated: number; thumb?: Blob }
export interface Brand { colors: string[]; logos: string[]; title: string; body: string }

export const erase = (key: string): Promise<unknown> => call("readwrite", (s) => s.delete(key));
/** Du plus récent au plus ancien. */
export const allDocs = async (): Promise<SavedDoc[]> => ((await call("readonly", (s) => s.getAll(IDBKeyRange.bound("doc:", "doc:\uffff")))) as SavedDoc[]).sort((a, b) => b.updated - a.updated);
