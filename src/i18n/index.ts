import type { Dictionary, Locale } from "./types.ts";
import { en } from "./locales/en.ts";
import { fr } from "./locales/fr.ts";

/** Un dictionnaire complet par langue publiée. */
const dictionaries: Record<Locale, Dictionary> = { en, fr };

export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale];
}

export type { Dictionary, Locale };
