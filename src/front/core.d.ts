type Doc = { id: string; k: string; name: string; date: number; thumb?: string | null };
export const lab: { all: () => Promise<Doc[]>; del: (id: string) => Promise<void> };
export const pick: (accept: string, multiple?: boolean) => Promise<File[]>;
export const toCanvas: (file: File, max?: number) => Promise<HTMLCanvasElement>;
export const cropper: (stage: HTMLElement, src: HTMLCanvasElement, ratio?: number) => Promise<HTMLCanvasElement | null>;
