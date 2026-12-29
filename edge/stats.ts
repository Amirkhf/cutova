/**
 * GET /api/stats?period=today|7|30|90 : chiffres agrégés pour le tableau de bord privé /stats.
 * Accès : Cloudflare Access protège /stats et /api/stats, ET cette fonction vérifie elle-même le jeton
 * (`Cf-Access-Jwt-Assertion`) avec ACCESS_TEAM_DOMAIN et ACCESS_AUD. Variables absentes → 403
 * (production fermée par défaut). Dev local seulement : STATS_DEV_OPEN=1 (fichier .dev.vars).
 */
import { SOURCES } from "../src/core/analytics/schema.ts";
import { verifyAccessJwt, fetchTeamKeys, type JwksFetcher } from "./access.ts";
import { dayOf } from "./event.ts";
import type { EdgeEnv } from "./types.ts";

export const PERIODS = { today: 1, "7": 7, "30": 30, "90": 90 } as const;
export type Period = keyof typeof PERIODS;

export interface Row {
  day: string;
  type: string;
  page: string;
  from_page: string;
  source: string;
  lang: string;
  engine: string;
  model: string;
  tool: string;
  format: string;
  time_bucket: string;
  size_bucket: string;
  seconds: number;
  count: number;
}

export interface DayRange {
  start: string;
  end: string;
  days: string[];
}

const DAY_MS = 86_400_000;
const dayString = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** Période courante (se terminant aujourd'hui, à Paris) et période précédente de même durée. */
export function periodRanges(period: Period, now: number): { current: DayRange; previous: DayRange } {
  const length = PERIODS[period];
  const today = Date.parse(dayOf(now));
  const range = (endMs: number): DayRange => {
    const days = Array.from({ length }, (_, i) => dayString(endMs - (length - 1 - i) * DAY_MS));
    return { start: days[0]!, end: days.at(-1)!, days };
  };
  return { current: range(today), previous: range(today - length * DAY_MS) };
}

export interface Totals {
  /** Arrivées sur le site : une page ouverte sans venir d'une autre page du site. */
  visits: number;
  views: number;
  seconds: number;
  /** Temps moyen et nombre de pages par visite. */
  secondsPerVisit: number | null;
  pagesPerVisit: number | null;
  cutouts: number;
  failures: number;
  downloads: number;
  successRate: number | null;
}

const sum = (rows: Row[], pred: (r: Row) => boolean) => rows.reduce((n, r) => (pred(r) ? n + r.count : n), 0);
const arrived = (r: Row) => r.type === "page_view" && r.source !== "internal";
const per = (n: number, total: number) => (total > 0 ? n / total : null);

export function totalsOf(rows: Row[]): Totals {
  const cutouts = sum(rows, (r) => r.type === "cutout_done");
  const failures = sum(rows, (r) => r.type === "cutout_failed");
  const visits = sum(rows, arrived);
  const views = sum(rows, (r) => r.type === "page_view");
  const seconds = rows.reduce((n, r) => n + r.seconds, 0);
  return {
    visits,
    views,
    seconds,
    secondsPerVisit: per(seconds, visits),
    pagesPerVisit: per(views, visits),
    cutouts,
    failures,
    downloads: sum(rows, (r) => r.type === "download"),
    successRate: per(cutouts, cutouts + failures),
  };
}

export interface PageStats {
  page: string;
  views: number;
  /** Visites commencées ici. */
  entries: number;
  secondsPerView: number;
  /** Visites terminées ici : vues sans page suivante sur le site. Calculé sur les totaux, aucun visiteur n'est suivi. */
  exits: number;
  downloads: number;
}

export function pagesOf(rows: Row[]): PageStats[] {
  const map = new Map<string, PageStats & { seconds: number; next: number }>();
  const at = (page: string) => {
    let p = map.get(page);
    if (!p) map.set(page, (p = { page, views: 0, entries: 0, secondsPerView: 0, exits: 0, downloads: 0, seconds: 0, next: 0 }));
    return p;
  };
  for (const r of rows) {
    if (!r.page) continue;
    if (r.type === "page_view") {
      at(r.page).views += r.count;
      if (arrived(r)) at(r.page).entries += r.count;
      if (r.from_page) at(r.from_page).next += r.count;
    } else if (r.type === "page_time") at(r.page).seconds += r.seconds;
    else if (r.type === "download") at(r.page).downloads += r.count;
  }
  return [...map.values()]
    .filter((p) => p.views > 0)
    .map(({ seconds, next, ...p }) => ({ ...p, secondsPerView: seconds / p.views, exits: Math.max(0, p.views - next) }))
    .sort((a, b) => b.views - a.views || a.page.localeCompare(b.page));
}

/** Passages d'une page à une autre, les plus fréquents d'abord. */
function pathsOf(rows: Row[], limit = 10): { from: string; to: string; count: number }[] {
  const map = new Map<string, { from: string; to: string; count: number }>();
  for (const r of rows) {
    if (r.type !== "page_view" || !r.from_page || r.from_page === r.page) continue;
    const key = `${r.from_page} ${r.page}`;
    const path = map.get(key) ?? { from: r.from_page, to: r.page, count: 0 };
    path.count += r.count;
    map.set(key, path);
  }
  return [...map.values()].sort((a, b) => b.count - a.count || a.from.localeCompare(b.from)).slice(0, limit);
}

/** Classement décroissant d'une dimension pour un type d'événement. */
function top(rows: Row[], type: string, key: keyof Row, limit = 10): { key: string; count: number }[] {
  const map = new Map<string, number>();
  for (const r of rows) if (r.type === type && r[key] !== "") map.set(String(r[key]), (map.get(String(r[key])) ?? 0) + r.count);
  return [...map].map(([k, count]) => ({ key: k, count })).sort((a, b) => b.count - a.count || a.key.localeCompare(b.key)).slice(0, limit);
}

const PASS_STEPS = ["offer_view", "offer_click", "pay_open", "pass_paid", "pass_refunded"] as const;

export function aggregate(rows: Row[], period: Period, now: number, since: string | null = null) {
  const { current, previous } = periodRanges(period, now);
  const inRange = (r: Row, range: DayRange) => r.day >= range.start && r.day <= range.end;
  const cur = rows.filter((r) => inRange(r, current));
  const prev = rows.filter((r) => inRange(r, previous));
  const series = (pred: (r: Row) => boolean) => current.days.map((day) => sum(cur, (r) => r.day === day && pred(r)));
  const timeByEngine: Record<string, Record<string, number>> = {};
  for (const r of cur) {
    if (r.type !== "cutout_done" || !r.engine || !r.time_bucket) continue;
    timeByEngine[r.engine] ??= {};
    timeByEngine[r.engine]![r.time_bucket] = (timeByEngine[r.engine]![r.time_bucket] ?? 0) + r.count;
  }
  return {
    period,
    /** Premier jour compté. Sans période précédente complète, pas de comparaison. */
    since,
    comparable: since !== null && since <= previous.start,
    range: { start: current.start, end: current.end },
    previousRange: { start: previous.start, end: previous.end },
    days: current.days,
    totals: totalsOf(cur),
    previousTotals: totalsOf(prev),
    series: {
      visits: series(arrived),
      views: series((r) => r.type === "page_view"),
      downloads: series((r) => r.type === "download"),
    },
    pages: pagesOf(cur),
    paths: pathsOf(cur),
    tools: top(cur, "tool_used", "tool"),
    /** Le chemin du Pass, du premier regard au remboursement. */
    pass: PASS_STEPS.map((key) => ({ key, count: sum(cur, (r) => r.type === key) })),
    offersSeen: top(cur, "offer_view", "tool"),
    offersClicked: top(cur, "offer_click", "tool"),
    formats: top(cur, "download", "format"),
    langs: top(cur, "page_view", "lang"),
    sources: top(cur.filter(arrived), "page_view", "source", SOURCES.length),
    timeByEngine,
  };
}

export type StatsPayload = ReturnType<typeof aggregate>;

export const SELECT_SQL = `SELECT day, type, page, from_page, lang, source, engine, model, tool, format, time_bucket, size_bucket, seconds, count
FROM visit_events WHERE day BETWEEN ? AND ?`;
export const SINCE_SQL = "SELECT MIN(day) AS since FROM visit_events";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });

/** Autorisé ? Dev local ouvert explicitement, sinon jeton Access obligatoire et vérifié. */
export async function authorized(request: Request, env: EdgeEnv, fetchKeys: JwksFetcher = fetchTeamKeys, now = Date.now()): Promise<boolean> {
  // Même si la variable arrivait en production par erreur, elle n'ouvre rien ailleurs que sur l'ordinateur local.
  if (env.STATS_DEV_OPEN === "1" && ["localhost", "127.0.0.1"].includes(new URL(request.url).hostname)) return true;
  if (!env.ACCESS_TEAM_DOMAIN || !env.ACCESS_AUD) return false;
  return verifyAccessJwt(request.headers.get("Cf-Access-Jwt-Assertion"), { teamDomain: env.ACCESS_TEAM_DOMAIN, aud: env.ACCESS_AUD }, fetchKeys, now);
}

export async function handleStats(request: Request, env: EdgeEnv, now = Date.now(), fetchKeys: JwksFetcher = fetchTeamKeys): Promise<Response> {
  if (request.method !== "GET") return json(405, { error: "method" });
  if (!(await authorized(request, env, fetchKeys, now))) return json(403, { error: "forbidden" });
  const requested = new URL(request.url).searchParams.get("period") ?? "7";
  if (!(requested in PERIODS)) return json(400, { error: "period" });
  const period = requested as Period;
  if (!env.DB) return json(503, { error: "storage not configured" });
  const { current, previous } = periodRanges(period, now);
  const { results } = await env.DB.prepare(SELECT_SQL).bind(previous.start, current.end).all<Row>();
  const first = await env.DB.prepare(SINCE_SQL).all<{ since: string | null }>();
  return json(200, aggregate(results, period, now, first.results[0]?.since ?? null));
}
