type Lang = 0 | 1;
type Tool = readonly [string, string, string, string, ...unknown[]];
export const tool: (k: string) => Tool | undefined;
export const url: (t: Tool, l: Lang) => string;
export const nm: (t: Tool, l: Lang) => string;
export const imgSrc: (slug: string, l: Lang) => string;
export const PRICING: readonly [string, string];
export const ASSISTANT: readonly [string, string];
export const PASS: string;
