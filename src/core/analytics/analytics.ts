/**
 * Envoi des événements anonymes (navigateur) vers `/api/event`, même origine, par
 * `navigator.sendBeacon` (non bloquant, survit à la fermeture de l'onglet). Rien n'est envoyé si le
 * visiteur a activé "Do Not Track" ou "Global Privacy Control", si `sendBeacon` est absent, ou si
 * l'événement ne passe pas la liste blanche (schema.ts). Aucune file, aucun identifiant, aucun cookie.
 * Nos propres essais ne comptent pas : navigateurs pilotés, et appareils où /stats a été ouvert.
 */
import { MAX_SECONDS, pageOf, validateEvent, type AnalyticsEvent } from "./schema.ts";

export const EVENT_ENDPOINT = "/api/event";

interface PrivacySignals {
  doNotTrack?: string | null;
  globalPrivacyControl?: boolean;
}

/** Vrai si le visiteur demande à ne pas être suivi (DNT ou GPC) : on n'envoie alors rien. */
export function privacyOptOut(nav: PrivacySignals | undefined = typeof navigator === "undefined" ? undefined : (navigator as PrivacySignals), win: { doNotTrack?: string | null } | undefined = typeof window === "undefined" ? undefined : (window as { doNotTrack?: string | null })): boolean {
  if (!nav) return true;
  return nav.globalPrivacyControl === true || nav.doNotTrack === "1" || nav.doNotTrack === "yes" || win?.doNotTrack === "1";
}

/** Posé par /stats sur les appareils du propriétaire (src/stats/main.ts) : jamais sur ceux des visiteurs. */
export const OWN_DEVICE_KEY = "cutova-hors-stats";

/** Vrai pour nos essais : navigateur piloté par un programme, ou appareil du propriétaire. */
export function ownVisit(): boolean {
  if (navigator.webdriver) return true;
  try { return localStorage.getItem(OWN_DEVICE_KEY) === "1"; } catch { return false; }
}

const SOURCE_ALIASES: Record<string, string> = {
  google: "google", bing: "bing", duckduckgo: "duckduckgo", ddg: "duckduckgo",
  x: "x", twitter: "x", tiktok: "tiktok", instagram: "instagram", youtube: "youtube",
  reddit: "reddit", producthunt: "producthunt", "product-hunt": "producthunt", github: "github",
};

/** Catégorie de provenance fermée, calculée localement : jamais l'URL ni le domaine brut. */
export function sourceOf(search = location.search, referrer = document.referrer, host = location.hostname, ua = navigator.userAgent): string {
  const utm = new URLSearchParams(search).get("utm_source")?.trim().toLowerCase();
  if (utm) return SOURCE_ALIASES[utm] ?? "other";
  // Les navigateurs intégrés de TikTok et d'Instagram ne disent souvent pas d'où vient la visite.
  if (!referrer) return /musical_ly|Bytedance|TikTok|trill/i.test(ua) ? "tiktok" : /Instagram/.test(ua) ? "instagram" : "direct";
  try {
    const refHost = new URL(referrer).hostname.toLowerCase().replace(/^www\./, "");
    if (refHost === host.toLowerCase().replace(/^www\./, "")) return "internal";
    if (/(^|\.)google\./.test(refHost)) return "google";
    if (refHost.endsWith("bing.com")) return "bing";
    if (refHost.endsWith("duckduckgo.com")) return "duckduckgo";
    if (refHost === "x.com" || refHost.endsWith("twitter.com") || refHost === "t.co") return "x";
    if (refHost.endsWith("tiktok.com")) return "tiktok";
    if (refHost.endsWith("instagram.com")) return "instagram";
    if (refHost.endsWith("youtube.com") || refHost === "youtu.be") return "youtube";
    if (refHost.endsWith("reddit.com")) return "reddit";
    if (refHost.endsWith("producthunt.com")) return "producthunt";
    if (refHost.endsWith("github.com")) return "github";
    return "other";
  } catch { return "other"; }
}

/** Page du site d'où l'on arrive, ou `undefined`. */
export function previousPage(referrer: string | null | undefined, origin = location.origin): string | undefined {
  try {
    const url = new URL(referrer ?? "");
    return url.origin === origin ? pageOf(url.pathname) : undefined;
  } catch { return undefined; }
}

/** Arrivée sur la page. Retour arrière et rechargement continuent la même visite : leur référent est celui de la première fois. */
function arrival(restored: boolean): Pick<AnalyticsEvent, "source" | "from"> {
  const kind = (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined)?.type;
  if (!restored && kind !== "back_forward" && kind !== "reload") {
    const source = sourceOf();
    return source === "internal" ? { source, from: previousPage(document.referrer) } : { source };
  }
  const here = pageOf(location.pathname);
  const before = (window as { navigation?: { activation?: { from?: { url?: string | null } | null } | null } }).navigation?.activation?.from?.url;
  return { source: "internal", from: !restored && kind === "reload" ? here : previousPage(before) };
}

/** Au-delà de ce délai sans un geste, la personne n'est plus devant la page : le temps ne compte plus. */
const IDLE_MS = 120_000;
let watching = false;

/** Temps passé devant la page, envoyé quand elle est quittée ou cachée. Repart de zéro après chaque envoi. */
function watchTime(): void {
  if (watching) return;
  watching = true;
  let active = 0;
  let last = document.visibilityState === "visible" ? performance.now() : null;
  const add = () => {
    const now = performance.now();
    if (last !== null) active += Math.min(now - last, IDLE_MS);
    last = now;
  };
  const send = () => {
    if (last !== null) add();
    last = null;
    const seconds = Math.min(Math.round(active / 1000), MAX_SECONDS);
    if (seconds < 1) return;
    active = 0;
    track({ type: "page_time", page: pageOf(location.pathname), seconds: String(seconds) });
  };
  for (const type of ["pointerdown", "pointermove", "keydown", "scroll", "touchmove"]) addEventListener(type, () => { if (last !== null && performance.now() - last > 1000) add(); }, { passive: true, capture: true });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") send(); else last ??= performance.now(); });
  addEventListener("pagehide", send);
  // Page ressortie telle quelle par le bouton « retour » : aucun script ne se relance, on compte ici.
  window.addEventListener("pageshow", (event) => { if (event.persisted) { last ??= performance.now(); track({ type: "page_view", ...arrival(true) }); } });
}

/** Langue de la page publiée (`<html data-locale>` ou `lang`). */
export function currentLang(): string {
  if (typeof document === "undefined") return "en";
  return document.documentElement.dataset.locale ?? document.documentElement.lang ?? "en";
}

/**
 * Envoie un événement. Renvoie vrai s'il a été confié au navigateur. Les champs `lang` (et `page` pour
 * `page_view`) sont remplis ici ; tout champ non autorisé fait abandonner l'envoi.
 */
export function track(event: AnalyticsEvent): boolean {
  try {
    if (privacyOptOut() || ownVisit()) return false;
    if (typeof navigator === "undefined" || typeof navigator.sendBeacon !== "function") return false;
    const complete: AnalyticsEvent = { ...event, lang: event.lang ?? currentLang() };
    if (event.type === "page_view") {
      if (!event.source) Object.assign(complete, arrival(false));
      if (complete.from === undefined) delete complete.from;
      complete.page = event.page ?? pageOf(location.pathname);
      watchTime();
    }
    const valid = validateEvent(complete);
    if (!valid) return false;
    return navigator.sendBeacon(EVENT_ENDPOINT, new Blob([JSON.stringify(valid)], { type: "application/json" }));
  } catch {
    return false; // la mesure ne doit jamais gêner l'utilisation
  }
}
