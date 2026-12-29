/** Contrôles communs aux textes écrits par le modèle : ni adresse web, ni balise, ni longueur sans fin. */
import { text } from "../http.ts";

/** Texte de la personne ou d'une annonce, avant l'envoi : sans chevrons, il ne peut ni fermer ni imiter nos balises. */
export const data = (s: string): string => s.replace(/[<>]/g, " ");
/** Un lien ou une adresse glissés par une annonce piégée ne passent pas. Les tirets longs deviennent des virgules. */
export const bare = (v: unknown, max: number): string => text(v, max).replace(/(?:https?:\/\/|www\.)\S+|[\w.+-]+@[\w-]+(?:\.[\w-]+)+|\b(?:[\w-]+\.)+(?:com|fr|net|org|io|app|example|co|ru|info|biz)\b(?:\/\S*)?/gi, "").replace(/(?<=\D) [—–] | [—–] (?=\D)/g, ", ").replace(/[<>]/g, "").replace(/[ \t]{2,}/g, " ").replace(/ +([.,])/g, "$1").trim();
export const lines = (v: unknown, count: number, max: number): string[] => (Array.isArray(v) ? v : []).slice(0, count).map((x) => bare(x, max)).filter(Boolean);
/** Le modèle remet parfois la formule d'appel ou de fin, que la page ajoute elle-même. */
export const body = (v: unknown): string[] => lines(v, 7, 900).filter((p, i, l) => !(i === 0 && /^(madame|monsieur|bonjour|dear)\b[^.]{0,40}$/i.test(p)) && !(i >= l.length - 2 && i > 0 && p.length < 170 && /salutations|cordialement|^yours |^sincerely|^kind regards|^best regards/i.test(p)));
/** Début montré avant l'ouverture : la première idée seulement. */
export const start = (paragraphs: string[]): string => { const p = paragraphs[0] ?? ""; return p.length > 260 ? `${p.slice(0, 260).replace(/\s+\S*$/, "")}…` : p; };
