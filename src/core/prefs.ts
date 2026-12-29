/**
 * Réglages de la personne. Toujours gardés sur l'appareil (ils marchent sans compte), et copiés dans le compte quand il y en a un.
 * `cutova-mode`, `cutova-langue` et `cutova-reglages` sont lus par public/theme.js avant l'affichage.
 */
import { api, me, type Account } from "./cloud/api.ts";

export interface Prefs {
  mode: "light" | "dark" | "auto";
  lang: "fr" | "en";
  /** À quoi sert Cutova : change l'ordre des outils de l'accueil. */
  usage: "" | "study" | "work" | "business" | "charity" | "personal";
  /** Ouvrir les projets dans un nouvel onglet. */
  newTab: boolean;
  /** Les raccourcis d'une seule lettre demandent Alt ou Option. */
  altKeys: boolean;
  contrast: boolean;
  motion: "auto" | "reduce" | "full";
  /** Durée des messages qui disparaissent seuls. */
  messages: "normal" | "long" | "stay";
}
export const DEFAULTS: Prefs = { mode: "light", lang: "fr", usage: "", newTab: false, altKeys: false, contrast: false, motion: "auto", messages: "normal" };

const KEY = "cutova-reglages";
/** Ce qui est vraiment enregistré ici : rien pour un réglage jamais touché. */
function stored(): Partial<Prefs> {
  try {
    const more: unknown = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    const mode = localStorage.getItem("cutova-mode"), lang = localStorage.getItem("cutova-langue");
    return { ...(more && typeof more === "object" ? more : {}), ...(mode ? { mode: mode as Prefs["mode"] } : {}), ...(lang ? { lang: lang as Prefs["lang"] } : {}) };
  } catch { return {}; }
}
export const prefs = (): Prefs => ({ ...DEFAULTS, ...stored() });

/** Écrit sur l'appareil, puis le fait savoir à la page. Une erreur (navigation privée) remonte à l'appelant. */
function write(all: Partial<Prefs>): void {
  const { mode, lang, ...more } = all;
  localStorage.setItem(KEY, JSON.stringify(more));
  if (mode) localStorage.setItem("cutova-mode", mode); else localStorage.removeItem("cutova-mode");
  if (lang) localStorage.setItem("cutova-langue", lang); else localStorage.removeItem("cutova-langue");
  dispatchEvent(new Event("cutova-mode"));
}

let touched = false;
/** Change un réglage tout de suite. Si le compte ne peut pas le garder, l'ancien choix revient et l'erreur remonte. */
export async function setPref(change: Partial<Prefs>): Promise<void> {
  const before = stored();
  touched = true;
  write({ ...before, ...change });
  try {
    if (await me()) await api("/auth/me", { method: "PATCH", body: { prefs: change } });
  } catch (error) {
    const undo = { ...stored() };
    for (const k of Object.keys(change) as (keyof Prefs)[]) { if (k in before) Object.assign(undo, { [k]: before[k] }); else delete undo[k]; }
    write(undo);
    throw error;
  }
}

/** À la connexion : les réglages du compte prennent la suite. Un compte qui n'en a pas encore reçoit ceux de l'appareil. */
export async function adopt(account: Account | null): Promise<void> {
  if (!account || touched) return;
  const here = stored(), there = account.prefs ?? {};
  try {
    if (Object.keys(there).length) { if (JSON.stringify({ ...here, ...there }) !== JSON.stringify(here)) write({ ...here, ...there }); }
    else if (Object.keys(here).length) await api("/auth/me", { method: "PATCH", body: { prefs: here } });
  } catch { /* les réglages de l'appareil restent */ }
}

/** Efface de l'écran après le temps choisi. `stay` : la personne ferme elle-même. */
export const messageTime = (normal: number): number => ({ normal, long: Math.max(normal, 10_000), stay: Infinity })[prefs().messages];
/** Attribut `target` des liens qui ouvrent un projet. */
export const projectTarget = (): string => (prefs().newTab ? "_blank" : "");
