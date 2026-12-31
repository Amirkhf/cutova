/**
 * POST /api/event : reçoit UN événement anonyme, le valide (liste blanche stricte, partagée avec le
 * navigateur : src/core/analytics/schema.ts), puis incrémente un compteur AGRÉGÉ dans D1 (une ligne
 * par jour et par combinaison de dimensions, jamais une ligne par visiteur). Tout le reste est rejeté.
 */
import { MAX_BODY_BYTES, validateEvent, type AnalyticsEvent } from "../src/core/analytics/schema.ts";
import { HttpError, readBody } from "./http.ts";
import { clientKey, RateLimiter } from "./ratelimit.ts";
import { isOurTestOrRobot } from "./robots.ts";
import type { D1Database, EdgeEnv } from "./types.ts";

const limiter = new RateLimiter(120, 60_000);

const NO_STORE = { "Cache-Control": "no-store" };

function reply(status: number, message?: string): Response {
  return message ? new Response(message, { status, headers: { ...NO_STORE, "Content-Type": "text/plain; charset=utf-8" } }) : new Response(null, { status, headers: NO_STORE });
}

const paris = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" });

/** Jour "AAAA-MM-JJ", à l'heure de Paris. */
export function dayOf(now: number): string {
  return paris.format(now);
}

export const UPSERT_SQL = `INSERT INTO visit_events (day, type, page, from_page, lang, source, engine, model, tool, format, time_bucket, size_bucket, seconds, count)
VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
ON CONFLICT (day, type, page, from_page, lang, source, engine, model, tool, format, time_bucket, size_bucket) DO UPDATE SET count = count + 1, seconds = seconds + excluded.seconds`;

export async function recordEvent(db: D1Database, event: AnalyticsEvent, now: number): Promise<void> {
  await db
    .prepare(UPSERT_SQL)
    .bind(dayOf(now), event.type, event.page ?? "", event.from ?? "", event.lang ?? "", event.source ?? "", event.engine ?? "", event.model ?? "", event.tool ?? "", event.format ?? "", event.time ?? "", event.size ?? "", Number(event.seconds ?? 0))
    .run();
}

export async function handleEvent(request: Request, env: EdgeEnv, now = Date.now(), rate: RateLimiter = limiter): Promise<Response> {
  if (request.method !== "POST") return reply(405);
  let body: unknown;
  try {
    body = JSON.parse(new TextDecoder().decode(await readBody(request, MAX_BODY_BYTES)));
  } catch (error) {
    return error instanceof HttpError ? reply(error.status) : reply(400, "invalid json");
  }
  const event = validateEvent(body);
  // Un paiement ou un remboursement ne se déclare pas depuis un navigateur : seul edge/billing.ts les compte.
  if (!event || event.type.startsWith("pass_")) return reply(400, "rejected");
  if (!rate.allow(clientKey(request), now)) return reply(429);
  if (!env.DB) return reply(503, "storage not configured");
  // Même réponse que pour une vraie visite, mais rien n'est compté.
  if (isOurTestOrRobot(request)) return reply(204);
  await recordEvent(env.DB, event, now);
  return reply(204);
}
