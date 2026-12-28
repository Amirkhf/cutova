export interface Dico { a: string[] }
export function decoder(t: string): Dico;
export function trouver(textes: [string, string][], d: Dico, en?: boolean | number): { m: string; j: string; re: RegExp }[];
