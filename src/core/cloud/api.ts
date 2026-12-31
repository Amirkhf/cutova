import type { Prefs } from "../prefs.ts";

/** Appels au serveur de Cutova (comptes, projets, partage). Rien ne part sans une action de la personne connectée ou en train de se connecter. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly data: Record<string, unknown>;
  constructor(status: number, code: string, data: Record<string, unknown> = {}) { super(code); this.status = status; this.code = code; this.data = data; }
}

export async function api<T>(path: string, { method = "GET", body, raw }: { method?: string; body?: unknown; raw?: string } = {}): Promise<T> {
  let res: Response;
  try {
    // L'en-tête maison oblige un site étranger à demander l'autorisation (CORS), que nous ne donnons jamais.
    res = await fetch(`/api${path}`, { method, credentials: "same-origin", cache: "no-store", headers: { "X-Cutova": "1", ...(body !== undefined || raw !== undefined ? { "Content-Type": "application/json" } : {}) }, body: raw ?? (body === undefined ? undefined : JSON.stringify(body)) });
  } catch {
    throw new ApiError(0, "offline");
  }
  const isJson = res.headers.get("Content-Type")?.includes("json");
  const data = isJson ? await res.json().catch(() => ({})) : {};
  if (!res.ok) throw new ApiError(res.status, String(data.error ?? "server"), data);
  // Site ouvert sans son serveur : la page d'accueil répond à la place.
  if (!isJson && res.status !== 204) throw new ApiError(503, "no_server");
  return data as T;
}

export interface Account { id: string; email: string; name: string; plan: "free" | "plus"; used: number; quota: number; canPay: boolean; /** Fin du Pass (Unix ms), 0 sans Pass. */ until: number; /** Un Pass payé depuis moins de 14 jours : la personne peut y renoncer en ligne. */ refundable: boolean; /** Un ancien abonnement existe : ses factures sont chez Stripe. */ portal: boolean; gift: { pack: string; until: number } | null; /** Centimes. */ prices: Record<"30" | "365", number>; ai: boolean; reserve: boolean; verified: boolean; password: boolean; mail: boolean; session: string; prefs: Partial<Prefs>; /** Version de la photo, vide sans photo. */ photo: string; /** Adresse du compte Google relié. */ google: string; googleOpen: boolean; /** Adresse d'essai : le Pass s'ouvre sans payer. */ essai?: boolean }

let account: Promise<Account | null> | null = null;
/** Compte connecté, ou null. Une seule demande par page. */
export function me(fresh = false): Promise<Account | null> {
  if (fresh) account = null;
  return (account ??= api<Account>("/auth/me").catch((e: ApiError) => { if (e.status !== 401) account = null; return null; }));
}
