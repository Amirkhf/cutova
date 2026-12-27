import type { Dictionary, Locale } from "./types.ts";
import { en } from "./locales/en.ts";
import { fr } from "./locales/fr.ts";
import { es } from "./locales/es.ts";

/** Toutes les locales prévues pour le sélecteur de langue (voir context.md > Pages SEO). */
export const availableLocales: Locale[] = ["en", "fr", "es"];

/** Un dictionnaire complet par locale publiée. */
const dictionaries: Record<Locale, Dictionary> = { en, fr, es };

export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale] ?? en;
}

export function resolveLocale(input: string | null | undefined): Locale {
  if (!input) return "en";
  const lower = input.toLowerCase();
  const match = availableLocales.find((locale) => lower === locale || lower.startsWith(`${locale}-`));
  if (match) return match;
  return "en";
}

export type { Dictionary, Locale };
