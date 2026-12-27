/**
 * Photos libres : recherche dans Openverse, limitée au domaine public et à CC0 (aucune mention obligatoire). Le serveur
 * relaie les images pour que le navigateur ne parle à aucun site tiers.
 */
import { HttpError, json } from "./http.ts";
import { clientKey, RateLimiter } from "./ratelimit.ts";
import type { EdgeEnv, PagesContext } from "./types.ts";

const API = "https://api.openverse.org/v1";
const UUID = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/;
/** Seuls hébergeurs d'images acceptés : le serveur ne va jamais chercher une adresse quelconque. */
const HOSTS = ["live.staticflickr.com", "upload.wikimedia.org", "images.rawpixel.com", "img.rawpixel.com", "cdn.stocksnap.io", "pd.w.org", "images.metmuseum.org", "openaccess-cdn.clevelandart.org"];
const TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX = 20 * 1024 * 1024;

export const allowedImage = (address: string): URL | null => {
  try {
    const url = new URL(address);
    return url.protocol === "https:" && !url.port && !url.username && HOSTS.includes(url.hostname) ? url : null;
  } catch { return null; }
};

let token: { value: string; until: number } | null = null;
async function headers(env: EdgeEnv, now: number): Promise<Record<string, string>> {
  const base = { "User-Agent": "Cutova (https://cutova.app)", Accept: "application/json" };
  if (!env.OPENVERSE_CLIENT_ID || !env.OPENVERSE_CLIENT_SECRET) return base;
  if (!token || token.until < now) {
    const res = await fetch(`${API}/auth_tokens/token/`, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "client_credentials", client_id: env.OPENVERSE_CLIENT_ID, client_secret: env.OPENVERSE_CLIENT_SECRET }) });
    if (!res.ok) return base;
    const data = (await res.json()) as { access_token: string; expires_in: number };
    token = { value: data.access_token, until: now + (data.expires_in - 60) * 1000 };
  }
  return { ...base, Authorization: `Bearer ${token.value}` };
}

interface Found { id: string; title?: string; creator?: string; url: string; width?: number; height?: number; license: string; mature?: boolean }

async function openverse<T>(env: EdgeEnv, path: string, now: number): Promise<T> {
  const res = await fetch(`${API}/${path}`, { headers: await headers(env, now), signal: AbortSignal.timeout(12_000) });
  if (res.status === 429) throw new HttpError(429, "photos_busy");
  if (!res.ok) throw new HttpError(502, "photos_unavailable");
  return res.json() as Promise<T>;
}

/** Coupe une image qui dépasse `MAX`, même si sa taille n'est pas annoncée. */
function capped(body: ReadableStream<Uint8Array> | null): ReadableStream | null {
  let size = 0;
  return body && body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({ transform(part, out) { if ((size += part.byteLength) > MAX) out.error(new Error("too_large")); else out.enqueue(part); } }));
}

async function image(address: URL, seconds: number): Promise<Response> {
  const res = await fetch(address, { redirect: "manual", headers: { "User-Agent": "Cutova (https://cutova.app)" }, signal: AbortSignal.timeout(20_000) });
  const type = (res.headers.get("Content-Type") ?? "").split(";")[0].trim();
  if (res.status !== 200 || !TYPES.includes(type) || Number(res.headers.get("Content-Length") ?? 0) > MAX) throw new HttpError(502, "photos_unavailable");
  return new Response(capped(res.body), { headers: { "Content-Type": type, "Cache-Control": `public, max-age=${seconds}, immutable`, "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; sandbox", "Cross-Origin-Resource-Policy": "same-origin" } });
}

const limiter = new RateLimiter(300, 60_000);
interface EdgeCache { match(r: Request): Promise<Response | undefined>; put(r: Request, res: Response): Promise<void> }

/** GET /api/photos?q=…&page=…, /api/photos/thumb/:id, /api/photos/full/:id */
export async function photos({ request, env, params }: PagesContext, now = Date.now()): Promise<Response> {
  try {
    if (request.method !== "GET") throw new HttpError(405, "method_not_allowed");
    const cache = (globalThis as { caches?: { default?: EdgeCache } }).caches?.default;
    const url = new URL(request.url);
    const [kind, id] = [params?.path ?? []].flat();
    // Clé de cache réduite aux paramètres utiles : on ne peut pas la remplir avec des adresses au hasard.
    const q = (url.searchParams.get("q") ?? "").toLowerCase().replace(/[^\p{L}\p{N} '-]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 80);
    const page = Math.min(10, Math.max(1, Math.floor(Number(url.searchParams.get("page"))) || 1));
    const key = new Request(kind ? `${url.origin}/api/photos/${kind}/${id}` : `${url.origin}/api/photos?q=${encodeURIComponent(q)}&page=${page}`);
    const hit = await cache?.match(key);
    if (hit) return hit;
    if (!limiter.allow(clientKey(request), now)) throw new HttpError(429, "too_many");

    let out: Response;
    if (!kind) {
      if (q.length < 2) throw new HttpError(400, "empty");
      const { results } = await openverse<{ results: Found[] }>(env, `images/?q=${encodeURIComponent(q)}&license=cc0,pdm&category=photograph&mature=false&page_size=20&page=${page}`, now);
      out = json({ photos: results.filter((r) => !r.mature && UUID.test(r.id) && allowedImage(r.url)).map((r) => ({ id: r.id, title: (r.title ?? "").slice(0, 120), by: (r.creator ?? "").slice(0, 80), w: r.width ?? 0, h: r.height ?? 0 })) }, 200, { "Cache-Control": "public, max-age=86400" });
    } else {
      if ((kind !== "thumb" && kind !== "full") || !UUID.test(id ?? "")) throw new HttpError(404, "not_found");
      if (kind === "thumb") {
        const res = await fetch(`${API}/images/${id}/thumb/`, { headers: { ...(await headers(env, now)), Accept: "image/*" }, signal: AbortSignal.timeout(12_000) });
        const type = (res.headers.get("Content-Type") ?? "").split(";")[0].trim();
        if (!res.ok || !TYPES.includes(type)) throw new HttpError(502, "photos_unavailable");
        out = new Response(capped(res.body), { headers: { "Content-Type": type, "Cache-Control": "public, max-age=2592000, immutable", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; sandbox", "Cross-Origin-Resource-Policy": "same-origin" } });
      } else {
        const found = await openverse<Found>(env, `images/${id}/`, now);
        const address = allowedImage(found.url);
        if (!address || !["cc0", "pdm"].includes(found.license)) throw new HttpError(404, "not_found");
        out = await image(address, 2_592_000);
      }
    }
    if (cache) await cache.put(key, out.clone());
    return out;
  } catch (error) {
    if (error instanceof HttpError) return json({ error: error.message }, error.status);
    console.error("photos", (error as Error).name);
    return json({ error: "photos_unavailable" }, 502);
  }
}
