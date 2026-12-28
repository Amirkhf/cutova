export const lab: {
  all: () => Promise<{ id: string; k: string; name: string; date: number; thumb?: string | null }[]>;
  del: (id: string) => Promise<void>;
};
