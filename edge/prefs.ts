/** Réglages gardés dans le compte. Tout champ ou valeur absent de cette liste est refusé. */
import { HttpError } from "./http.ts";

const ALLOWED: Record<string, readonly unknown[]> = {
  mode: ["light", "dark", "auto"],
  lang: ["fr", "en"],
  usage: ["", "study", "work", "business", "charity", "personal"],
  newTab: [true, false],
  altKeys: [true, false],
  contrast: [true, false],
  motion: ["auto", "reduce", "full"],
  messages: ["normal", "long", "stay"],
};

export function checkPrefs(value: unknown): Record<string, unknown> {
  if (typeof value !== "object" || !value || Array.isArray(value)) throw new HttpError(400, "invalid_prefs");
  for (const [key, v] of Object.entries(value)) if (!Object.hasOwn(ALLOWED, key) || !ALLOWED[key].includes(v)) throw new HttpError(400, "invalid_prefs");
  return value as Record<string, unknown>;
}
