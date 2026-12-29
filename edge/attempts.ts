/** Essais de mot de passe : limités par réseau et par adresse, puis vérification. Commun à la connexion et aux actions sensibles. */
import { hashToken } from "./auth.ts";
import { first, HttpError, run } from "./http.ts";
import type { D1Database } from "./types.ts";

export const WINDOW = 15 * 60_000;
/** Essais ratés par quart d'heure : 10 pour une adresse e-mail depuis un même réseau, 30 pour cette adresse en tout. */
export const PER_NETWORK = 10;
const PER_EMAIL = 30;

/** Compte un essai, sauf si la limite est atteinte. Une seule requête : des essais lancés en même temps ne passent pas à travers. */
export const take = async (db: D1Database, key: string, max: number, now: number): Promise<boolean> =>
  !!(await first(db, "INSERT INTO login_failures (email, at) SELECT ?, ? WHERE (SELECT COUNT(*) FROM login_failures WHERE email = ? AND at >= ?) < ? RETURNING at", key, now, key, now - WINDOW, max));

/** Compte l'essai avant toute vérification. Rend de quoi l'effacer une fois la personne reconnue. */
export async function attempt(db: D1Database, email: string, from: string, now: number): Promise<() => Promise<unknown>> {
  // Le réseau d'abord : une personne qui bloque son propre réseau ne peut pas fermer le compte de quelqu'un d'autre.
  const network = await hashToken(`${email}|${from}`);
  if (!(await take(db, network, PER_NETWORK, now)) || !(await take(db, email, PER_EMAIL, now))) throw new HttpError(429, "too_many");
  return () => run(db, "DELETE FROM login_failures WHERE email IN (?, ?)", email, network);
}

/** La clé vient toujours de notre calcul dans le navigateur : 32 octets en base64url. */
export const isKey = (key: string): boolean => /^[A-Za-z0-9_-]{43}$/.test(key);
export const passes = async (user: { password_salt: string | null; password_hash: string | null } | undefined, key: string): Promise<boolean> =>
  !!user?.password_salt && (await hashToken(user.password_salt + key)) === user.password_hash;
