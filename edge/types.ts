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

export interface EdgeEnv {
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
  /** URL canonique du site (ex. "https://cutova.app"). Déjà dans [vars] wrangler.toml. */
  SITE_URL?: string;
}

/** Utilisateur authentifié (retourné par /api/auth/me et les helpers edge). */
export interface User {
  id: string;
  email: string;
  name: string;
  created_at: number;
}

export interface PagesContext {
  request: Request;
  env: EdgeEnv;
}
