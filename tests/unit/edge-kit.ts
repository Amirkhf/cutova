/** Serveur d'essai : vraie base SQLite avec les vraies migrations, et stockage de fichiers en mémoire. */
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { createSession, findOrCreateUser } from "../../edge/auth.ts";
import type { D1Database, EdgeEnv, PagesContext, R2Bucket } from "../../edge/types.ts";

export function testEnv(extra: Partial<EdgeEnv> = {}) {
  const sql = new DatabaseSync(":memory:");
  sql.exec("PRAGMA foreign_keys = ON");
  for (const f of readdirSync("migrations").sort()) sql.exec(readFileSync(`migrations/${f}`, "utf8"));
  const db: D1Database = {
    prepare(query) {
      let values: unknown[] = [];
      const stmt = {
        bind(...v: unknown[]) { values = v; return stmt; },
        async run() { return sql.prepare(query).run(...(values as never[])); },
        async all<T>() { return { results: sql.prepare(query).all(...(values as never[])).map((r) => ({ ...r })) as T[] }; },
      };
      return stmt;
    },
  };
  const store = new Map<string, Uint8Array>();
  const FILES: R2Bucket = {
    async put(k, v) { store.set(k, typeof v === "string" ? new TextEncoder().encode(v) : new Uint8Array(v)); },
    async get(k) { const v = store.get(k); return v ? { body: new Blob([v as BlobPart]).stream(), size: v.length } : null; },
    async delete(k) { for (const x of [k].flat()) store.delete(x); },
  };
  const env: EdgeEnv = { DB: db, FILES, SITE_URL: "https://cutova.app", ...extra };

  const login = async (email: string) => {
    const user = await findOrCreateUser(db, email);
    return { user, cookie: `__Host-session=${await createSession(db, user.id, "1.2.3.4", "test")}` };
  };
  const plus = (userId: string, status = "active", end = Date.now() + 1e9) => sql.prepare("INSERT OR REPLACE INTO subscriptions VALUES (?, 'cus_1', ?, ?, ?, 0)").run(userId, `sub_${userId.slice(0, 8)}`, status, end);

  const call = async (handler: (c: PagesContext) => Promise<Response>, method: string, url: string, { cookie, body, raw, headers = {} }: { cookie?: string; body?: unknown; raw?: string; headers?: Record<string, string> } = {}) => {
    const path = new URL(url, "https://cutova.app").pathname.split("/").slice(3).filter(Boolean);
    const request = new Request(new URL(url, "https://cutova.app"), { method, headers: { Origin: "https://cutova.app", "X-Cutova": "1", ...(cookie ? { Cookie: cookie } : {}), ...headers }, body: raw ?? (body === undefined ? undefined : JSON.stringify(body)) });
    const res = await handler({ request, env, params: { path } });
    const text = await res.text();
    return { status: res.status, headers: res.headers, data: (text ? JSON.parse(text) : null) as any };
  };
  return { env, sql, store, login, plus, call };
}
