/**
 * Types minimaux de l'environnement Cloudflare (Pages Functions + D1), déclarés ici plutôt que via
 * @cloudflare/workers-types : seules les méthodes réellement utilisées.
 */
export interface D1Result<T> {
  results: T[];
}

export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  run(): Promise<unknown>;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
}

export interface D1Database {
  prepare(query: string): D1PreparedStatement;
}

export interface R2Object {
  body: ReadableStream;
  size: number;
}
/** Stockage de fichiers R2 : contenu des projets. */
export interface R2Bucket {
  put(key: string, value: ArrayBuffer | string): Promise<unknown>;
  get(key: string): Promise<R2Object | null>;
  delete(keys: string | string[]): Promise<void>;
}

export interface EdgeEnv {
  /** Programme d'envoi des messages du formulaire de contact (liaison de service, mailer/). */
  MAILER?: { fetch(url: string, init: RequestInit): Promise<Response> };
  /** Contenu des projets en ligne (liaison R2 "FILES"). */
  FILES?: R2Bucket;
  /** Stripe : clé secrète, secret du webhook et tarif de l'abonnement. Secrets CF Pages. */
  STRIPE_SECRET_KEY?: string;
  STRIPE_WEBHOOK_SECRET?: string;
  /** Réécriture de CV par IA : clé Anthropic et modèle. */
  AI_API_KEY?: string;
  AI_MODEL?: string;
  /** Recherche de photos libres (Openverse) : identifiants facultatifs, pour plus de demandes par jour. */
  OPENVERSE_CLIENT_ID?: string;
  OPENVERSE_CLIENT_SECRET?: string;
  /** Offres d'emploi (francetravail.io, API « Offres d'emploi » v2). Sans eux, la rubrique reste cachée. */
  FRANCE_TRAVAIL_CLIENT_ID?: string;
  FRANCE_TRAVAIL_CLIENT_SECRET?: string;
  /** Base D1 des compteurs agrégés (liaison "DB", voir wrangler.toml). */
  DB?: D1Database;
  /** Cloudflare Access : domaine de l'équipe (ex. "monequipe.cloudflareaccess.com"). */
  ACCESS_TEAM_DOMAIN?: string;
  /** Cloudflare Access : "Application Audience (AUD) Tag" de l'application protégeant /stats. */
  ACCESS_AUD?: string;
  /** Dev local uniquement (.dev.vars) : "1" ouvre /api/stats sans Cloudflare Access. */
  STATS_DEV_OPEN?: string;
  /** Resend API key (magic link email). Secret CF Pages : RESEND_API_KEY. */
  RESEND_API_KEY?: string;
  /** Google OAuth 2.0 client ID. Secret CF Pages : GOOGLE_CLIENT_ID. */
  GOOGLE_CLIENT_ID?: string;
  /** Google OAuth 2.0 client secret. Secret CF Pages : GOOGLE_CLIENT_SECRET. */
  GOOGLE_CLIENT_SECRET?: string;
  /** Adresse d'essai seulement (jamais dans [vars] de production) : "1" ouvre le Pass sans paiement, dans le seul navigateur qui le demande. */
  ESSAI?: string;
  /** URL canonique du site (ex. "https://cutova.app"). Déjà dans [vars] wrangler.toml. */
  SITE_URL?: string;
}

/** Utilisateur authentifié (retourné par /api/auth/me et les helpers edge). */
export interface User {
  id: string;
  email: string;
  name: string;
  created_at: number;
  /** Adresse prouvée (lien reçu ou Google). */
  verified?: boolean;
  /** Session de cet appareil, pour la reconnaître dans la liste. */
  session?: string;
}

export interface PagesContext {
  request: Request;
  env: EdgeEnv;
  params?: Record<string, string | string[]>;
  /** Fonction suivante (dans `_middleware.ts` seulement). */
  next?: () => Promise<Response>;
}
