type Page = [key: string, fr: string, en: string, nameFr: string, nameEn: string, icon: string];
export const GROUPS: { n: [string, string]; pages: Page[] }[];
export const PAGES: Page[];
export const pageUrl: (key: string, L: number) => string;
export const pageAt: (path: string) => string | undefined;
