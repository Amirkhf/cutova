/** Base commune des fonctions du serveur : réponses, erreurs, contrôles d'entrée et personne connectée. */
import { getSessionTokenFromRequest, getSessionUser, isSameOriginRequest } from "./auth.ts";
import { essaiUntil, isPlus } from "./billing.ts";
import type { D1Database, EdgeEnv, PagesContext, R2Bucket, User } from "./types.ts";

/** Une réponse de l'API n'est jamais une page : rien ne s'y exécute, rien n'est mis en cache. */
const SAFE = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'; sandbox", "Referrer-Policy": "no-referrer", "Cross-Origin-Resource-Policy": "same-origin" };

export const json = (data: unknown, status = 200, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json", ...SAFE, ...headers } });
export const content = (body: ReadableStream | null): Response => new Response(body, { headers: { "Content-Type": "application/json", ...SAFE } });

export class HttpError extends Error {
  readonly status: number;
  readonly data: Record<string, unknown>;
  constructor(status: number, code: string, data: Record<string, unknown> = {}) { super(code); this.status = status; this.data = data; }
}

export interface Ctx { request: Request; env: EdgeEnv; url: URL; path: string[]; now: number; db: D1Database }
export interface UserCtx extends Ctx { user: User; plus: boolean }

export const files = (env: EdgeEnv): R2Bucket => { if (!env.FILES) throw new HttpError(503, "storage_not_configured"); return env.FILES; };
export const siteUrl = (env: EdgeEnv): string => (env.SITE_URL ?? "https://cutova.app").replace(/\/$/, "");

/** Lit le corps sans dépasser `max` octets, quoi que dise l'en-tête Content-Length. */
export async function readBody(request: Request, max: number): Promise<ArrayBuffer> {
  if (Number(request.headers.get("Content-Length") ?? 0) > max) throw new HttpError(413, "too_large", { max });
  const reader = request.body?.getReader();
  if (!reader) return new ArrayBuffer(0);
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) { await reader.cancel(); throw new HttpError(413, "too_large", { max }); }
    parts.push(value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.byteLength; }
  return out.buffer;
}

export async function readJson(request: Request, max = 20_000): Promise<Record<string, unknown>> {
  const text = new TextDecoder().decode(await readBody(request, max));
  try {
    const data: unknown = JSON.parse(text);
    if (typeof data === "object" && data && !Array.isArray(data)) return data as Record<string, unknown>;
  } catch { /* réponse commune ci-dessous */ }
  throw new HttpError(400, "invalid_json");
}

export const text = (value: unknown, max: number): string => (typeof value === "string" ? value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim().slice(0, max) : "");

/**
 * Enveloppe d'une fonction : contrôle l'origine de toute écriture (Origin + en-tête maison, qu'un autre site ne peut
 * pas envoyer sans notre accord), ouvre la base et transforme les erreurs en réponses sans détail interne.
 */
export function route(handler: (ctx: Ctx) => Promise<Response>): (ctx: PagesContext) => Promise<Response> {
  return async ({ request, env, params }) => {
    try {
      if (request.method !== "GET" && (!isSameOriginRequest(request, siteUrl(env)) || request.headers.get("X-Cutova") !== "1")) throw new HttpError(403, "forbidden");
      if (!env.DB) throw new HttpError(503, "storage_not_configured");
      const path = params?.path ?? [];
      return await handler({ request, env, url: new URL(request.url), path: Array.isArray(path) ? path : [path], now: Date.now(), db: env.DB });
    } catch (error) {
      if (error instanceof HttpError) return json({ error: error.message, ...error.data }, error.status);
      console.error(error);
      return json({ error: "server" }, 500);
    }
  };
}

export async function currentUser(ctx: Ctx): Promise<UserCtx | null> {
  const token = getSessionTokenFromRequest(ctx.request);
  const user = token ? await getSessionUser(ctx.db, token, ctx.now) : null;
  return user && { ...ctx, user, plus: essaiUntil(ctx.env, ctx.request, ctx.now) > 0 || (await isPlus(ctx.db, user.id, ctx.now)) };
}
export async function signedIn(ctx: Ctx): Promise<UserCtx> {
  const user = await currentUser(ctx);
  if (!user) throw new HttpError(401, "unauthenticated");
  return user;
}

/** Première ligne d'une requête, ou undefined. */
export async function first<T>(db: D1Database, sql: string, ...values: unknown[]): Promise<T | undefined> {
  return (await db.prepare(sql).bind(...values).all<T>()).results[0];
}
export async function all<T>(db: D1Database, sql: string, ...values: unknown[]): Promise<T[]> {
  return (await db.prepare(sql).bind(...values).all<T>()).results;
}
export const run = (db: D1Database, sql: string, ...values: unknown[]): Promise<unknown> => db.prepare(sql).bind(...values).run();
