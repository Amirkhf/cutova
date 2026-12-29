/** Mots de passe : solidité, proposition, et clé envoyée au serveur à la place du mot de passe d'un compte. */

/** Sans caractères qui se ressemblent (0 et o, 1 et l) : facile à dicter au téléphone. */
const LETTERS = "abcdefghjkmnpqrstuvwxyz23456789";
export function newPassword(): string {
  const out: string[] = [];
  while (out.length < 16) for (const n of crypto.getRandomValues(new Uint8Array(24))) if (n < LETTERS.length * 8 && out.length < 16) out.push(LETTERS[n % LETTERS.length]);
  return out.join("").replace(/(.{4})(?=.)/g, "$1-");
}

export const MIN_PASSWORD = 8;
/** 0 : trop court. 1 : facile à deviner. 2 : correct. 3 : solide. */
export function strength(password: string): 0 | 1 | 2 | 3 {
  if (password.length < MIN_PASSWORD) return 0;
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^a-zA-Z\d]/].filter((r) => r.test(password)).length;
  const varied = new Set(password.toLowerCase()).size;
  if (varied < 5 || /^\d+$/.test(password) || /^(.+)\1+$/.test(password) || /azerty|qwerty|motdepasse|password|12345|abcdef/i.test(password)) return 1;
  return password.length >= 16 || (password.length >= 12 && kinds >= 3) ? 3 : password.length >= 11 || kinds >= 3 ? 2 : 1;
}

/** Le mot de passe reste dans le navigateur : seule cette clé, longue à calculer exprès, part vers le serveur. */
export async function accountKey(email: string, password: string): Promise<string> {
  const bytes = new TextEncoder();
  const base = await crypto.subtle.importKey("raw", bytes.encode(password.normalize("NFKC")), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", iterations: 600_000, salt: bytes.encode(`cutova:v1:${email.trim().toLowerCase()}`) }, base, 256);
  return btoa(String.fromCharCode(...new Uint8Array(bits))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
}
