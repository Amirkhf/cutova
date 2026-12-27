/** Mot de passe d'un PDF : chiffrement AES-256 (PDF 2.0) par qpdf, dans le navigateur. Ni le fichier ni le mot de passe ne sont envoyés. */
import wasmUrl from "@neslinesli93/qpdf-wasm/dist/qpdf.wasm?url";
import { openPdf } from "./open-pdf.ts";

export type PdfState = "free" | "locked" | "wrong" | "broken";
interface Qpdf { callMain(args: string[]): number; FS: { writeFile(path: string, data: Uint8Array): void; readFile(path: string): Uint8Array } }

/** Même mot de passe quel que soit l'appareil qui tape l'accent (é peut s'écrire de deux façons). */
const clean = (password: string) => password.normalize("NFKC");

async function qpdf(bytes: Uint8Array, args: string[]): Promise<Uint8Array> {
  const create = (await import("@neslinesli93/qpdf-wasm")).default as unknown as (options: object) => Promise<Qpdf>;
  // Une instance neuve par fichier : rien du fichier précédent ne reste en mémoire.
  const tool = await create({ locateFile: () => wasmUrl, noInitialRun: true });
  tool.FS.writeFile("/in.pdf", bytes);
  // 3 : le fichier avait de petits défauts, qpdf les a réparés.
  const code = tool.callMain([...args, "/in.pdf", "/out.pdf"]);
  if (code !== 0 && code !== 3) throw new Error(`qpdf ${code}`);
  return tool.FS.readFile("/out.pdf");
}

export async function pdfState(bytes: Uint8Array, password?: string): Promise<{ state: PdfState; pages: number }> {
  try {
    const doc = await openPdf(bytes, password === undefined ? undefined : clean(password));
    const pages = doc.numPages;
    await doc.loadingTask.destroy();
    return { state: "free", pages };
  } catch (error) {
    if ((error as Error).name !== "PasswordException") return { state: "broken", pages: 0 };
    return { state: password === undefined ? "locked" : "wrong", pages: 0 };
  }
}

/** Verrouille, puis rouvre le résultat pour vérifier : fermé sans mot de passe, complet avec. */
export async function lockPdf(bytes: Uint8Array, password: string): Promise<Uint8Array> {
  if (!password) throw new Error("password");
  // Le mot de passe « propriétaire » est tiré au hasard et oublié : seul celui de la personne ouvre le fichier.
  const owner = Array.from(crypto.getRandomValues(new Uint8Array(24)), (n) => n.toString(16).padStart(2, "0")).join("");
  const out = await qpdf(bytes, ["--encrypt", `--user-password=${clean(password)}`, `--owner-password=${owner}`, "--bits=256", "--"]);
  const [before, closed, opened] = [await pdfState(bytes), await pdfState(out), await pdfState(out, password)];
  if (closed.state !== "locked" || opened.state !== "free" || opened.pages !== before.pages) throw new Error("check");
  return out;
}

export const unlockPdf = (bytes: Uint8Array, password: string): Promise<Uint8Array> => qpdf(bytes, [`--password=${clean(password)}`, "--decrypt"]);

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
