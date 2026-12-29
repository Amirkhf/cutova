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

export { MIN_PASSWORD, newPassword, strength } from "../password.ts";
