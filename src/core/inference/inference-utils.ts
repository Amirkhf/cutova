/**
 * Fonctions utilitaires pures du pipeline d'inférence — extractées pour la testabilité.
 * Aucun import de l'environnement navigateur/worker.
 */
import type { EngineKind } from "./protocol.ts";

/**
 * Nombre de threads WASM à allouer. Plafonné à 8 : au-delà, le gain marginal est
 * négligeable et la contention mémoire augmente.
 */
export function wasmThreadCount(hardwareConcurrency: number, crossOriginIsolated: boolean): number {
  if (!crossOriginIsolated) return 1;
  return Math.min(hardwareConcurrency || 4, 8);
}

/**
 * Faut-il déclencher un warm-up automatique ? Oui seulement si :
 * - Moteur GPU (le warm-up WASM dure 20-30 s, trop risqué d'occuper la file)
 * - Aucune vraie requête en attente (ne pas bloquer un utilisateur déjà prêt)
 */
export function shouldAutoWarmup(engine: EngineKind, pendingCount: number): boolean {
  return engine !== "wasm" && pendingCount === 0;
}
