export interface Reperes { noms: string; titre: string; seuls: boolean; date: string; heure: string; lieu: string }
export function estNom(s: string): boolean;
export function reperer(heros: string[], infos: string[], et?: string): Reperes;
export function corriger(s: string, paires: [string, string][]): string;
export function separer(s: string): string[];
export function lignes(s: string, max?: number): string[];
