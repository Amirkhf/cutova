/**
 * Tests de sécurité Phase 1 — authentification Cutova.
 * Couvre : hachage des jetons, unicité, expiration, CSRF, redirections ouvertes,
 *           rate-limit email, export RGPD, suppression de compte.
 */
import { describe, expect, it, vi, afterEach } from "vitest";
import {
  generateToken,
  hashToken,
  sha256Base64url,
  isSafeReturnTo,
  isSameOriginRequest,
  createMagicToken,
  verifyMagicToken,
  createSession,
  getSessionUser,
  findOrCreateUser,
  isEmailRateLimited,
  sessionCookieHeader,
  clearCookieHeader,
  getSessionTokenFromRequest,
  deleteSessionById,
  getUserSessions,
} from "../../edge/auth.ts";
import type { D1Database, D1PreparedStatement } from "../../edge/types.ts";
import { onRequest as onVerify } from "../../functions/api/auth/verify.ts";
import { onRequest as onLogout } from "../../functions/api/auth/logout.ts";
import { onRequest as onMe } from "../../functions/api/auth/me.ts";
import { onRequest as onExport } from "../../functions/api/auth/export.ts";
import { onRequest as onDelete } from "../../functions/api/auth/delete.ts";
import { onRequest as onSessionDelete } from "../../functions/api/auth/session/[id].ts";

// ── Fake D1 ───────────────────────────────────────────────────────────────────

type MagicRow = { id: string; email: string; hash: string; created_at: number; expires_at: number; used_at: number | null };
type UserRow = { id: string; email: string; name: string; created_at: number; updated_at: number; deleted_at: number | null };
type SessionRow = { id: string; user_id: string; hash: string; created_at: number; expires_at: number; last_seen_at: number; ip: string; ua: string };

function fakeDb() {
  const magic: MagicRow[] = [];
  const users: UserRow[] = [];
  const sessions: SessionRow[] = [];

  const db: D1Database = {
    prepare(sql: string): D1PreparedStatement {
      let vals: unknown[] = [];
      const stmt: D1PreparedStatement = {
        bind(...v) { vals = v; return stmt; },
        async run() {
          if (sql.includes("INSERT INTO magic_tokens")) {
            const [id, email, hash, created_at, expires_at] = vals as [string, string, string, number, number];
            magic.push({ id, email, hash, created_at, expires_at, used_at: null });
          } else if (sql.includes("INSERT INTO users")) {
            const [id, email, , created_at, updated_at] = vals as [string, string, string, number, number];
            users.push({ id, email, name: "", created_at, updated_at, deleted_at: null });
          } else if (sql.includes("INSERT INTO sessions")) {
            const [id, user_id, hash, created_at, expires_at, last_seen_at, ip, ua] = vals as [string, string, string, number, number, number, string, string];
            sessions.push({ id, user_id, hash, created_at, expires_at, last_seen_at, ip, ua });
          } else if (sql.includes("UPDATE sessions SET last_seen_at")) {
            // best-effort, ignore
          } else if (sql.includes("DELETE FROM sessions WHERE token_hash")) {
            const [hash] = vals as [string];
            const i = sessions.findIndex(s => s.hash === hash);
            if (i >= 0) sessions.splice(i, 1);
          } else if (sql.includes("DELETE FROM sessions WHERE id =") || sql.includes("DELETE FROM sessions WHERE id=")) {
            const [id, user_id] = vals as [string, string];
            const i = sessions.findIndex(s => s.id === id && s.user_id === user_id);
            if (i >= 0) sessions.splice(i, 1);
          } else if (sql.includes("DELETE FROM sessions WHERE user_id")) {
            const [user_id] = vals as [string];
            for (let i = sessions.length - 1; i >= 0; i--) {
              if (sessions[i]!.user_id === user_id) sessions.splice(i, 1);
            }
          } else if (sql.includes("DELETE FROM magic_tokens WHERE email")) {
            const [email] = vals as [string];
            for (let i = magic.length - 1; i >= 0; i--) {
              if (magic[i]!.email === email) magic.splice(i, 1);
            }
          } else if (sql.includes("DELETE FROM users WHERE id")) {
            const [id] = vals as [string];
            const i = users.findIndex(u => u.id === id);
            if (i >= 0) users.splice(i, 1);
          } else if (sql.includes("UPDATE users SET name")) {
            const [name, updated_at, id] = vals as [string, number, string];
            const u = users.find(u => u.id === id);
            if (u) { u.name = name; u.updated_at = updated_at; }
          }
          return {};
        },
        async all<T>() {
          if (sql.includes("UPDATE magic_tokens SET used_at") && sql.includes("RETURNING email")) {
            const [used_at, hash, now] = vals as [number, string, number];
            const tok = magic.find(t => t.hash === hash && t.used_at === null && t.expires_at > now);
            if (!tok) return { results: [] as T[] };
            tok.used_at = used_at;
            return { results: [{ email: tok.email }] as T[] };
          }
          if (sql.includes("SELECT id, email, name, created_at FROM users")) {
            const [email] = vals as [string];
            const u = users.find(u => u.email === email && u.deleted_at === null);
            if (!u) return { results: [] as T[] };
            return { results: [{ id: u.id, email: u.email, name: u.name, created_at: u.created_at }] as T[] };
          }
          if (sql.includes("FROM sessions s") && sql.includes("JOIN users")) {
            const [hash, now] = vals as [string, number];
            const s = sessions.find(s => s.hash === hash && s.expires_at > now);
            if (!s) return { results: [] as T[] };
            const u = users.find(u => u.id === s.user_id && u.deleted_at === null);
            if (!u) return { results: [] as T[] };
            return { results: [{ sid: s.id, id: u.id, email: u.email, name: u.name, created_at: u.created_at }] as T[] };
          }
          if (sql.includes("COUNT(*) as n FROM magic_tokens")) {
            const [email, since] = vals as [string, number];
            const n = magic.filter(t => t.email === email && t.created_at > since).length;
            return { results: [{ n }] as T[] };
          }
          if (sql.includes("FROM sessions WHERE user_id")) {
            const [user_id, now] = vals as [string, number];
            const result = sessions
              .filter(s => s.user_id === user_id && s.expires_at > now)
              .sort((a, b) => b.last_seen_at - a.last_seen_at)
              .map(s => ({ id: s.id, created_at: s.created_at, last_seen_at: s.last_seen_at, ip: s.ip, user_agent: s.ua }));
            return { results: result as T[] };
          }
          return { results: [] as T[] };
        },
      };
      return stmt;
    },
  };
  return { db, magic, users, sessions };
}

// ── Helpers ────────────────────────────────────────────────────────────────────

function req(method: string, url: string, opts: { body?: string; headers?: Record<string, string> } = {}): Request {
  return new Request(url, { method, body: opts.body, headers: opts.headers ?? {} });
}

function ctx(request: Request, env: object = {}) {
  return { request, env } as Parameters<typeof onVerify>[0];
}

const NOW = Date.UTC(2026, 11, 26, 12); // 2026-12-26T12:00:00Z
const SITE = "https://cutova.app";

// ── 1. generateToken — non-déterministe ───────────────────────────────────────

describe("generateToken", () => {
  it("produit des jetons distincts à chaque appel", async () => {
    const a = await generateToken();
    const b = await generateToken();
    expect(a).not.toBe(b);
    expect(a.length).toBeGreaterThan(20);
  });
});

// ── 2. hashToken — le jeton brut n'est jamais stocké ──────────────────────────

describe("hashToken", () => {
  it("retourne un hex SHA-256 de 64 caractères", async () => {
    const h = await hashToken("test");
    expect(h).toMatch(/^[0-9a-f]{64}$/);
  });

  it("deux entrées différentes → hashs différents", async () => {
    const h1 = await hashToken("aaa");
    const h2 = await hashToken("bbb");
    expect(h1).not.toBe(h2);
  });

  it("le jeton brut et son hash sont distincts", async () => {
    const raw = await generateToken();
    const hash = await hashToken(raw);
    expect(hash).not.toBe(raw);
  });
});

// ── PKCE — sha256Base64url ─────────────────────────────────────────────────────

describe("sha256Base64url", () => {
  it("produit un résultat base64url sans +, /, =", async () => {
    const out = await sha256Base64url("verifier-test");
    expect(out).not.toMatch(/[+/=]/);
    expect(out.length).toBeGreaterThan(20);
  });

  it("correspond à la valeur attendue pour 'abc'", async () => {
    // sha256('abc') en base64url = ungWv48Bz-pBQUDeXa4iI7ADYaOWF3qctBD_YfIAFa0
    const out = await sha256Base64url("abc");
    expect(out).toBe("ungWv48Bz-pBQUDeXa4iI7ADYaOWF3qctBD_YfIAFa0");
  });
});

// ── 3. isSafeReturnTo — pas de redirection ouverte ───────────────────────────

describe("isSafeReturnTo", () => {
  it.each([
    ["/", true],
    ["/dashboard", true],
    ["/fr/tutoriels/", true],
  ])("accepte '%s'", (val, expected) => {
    expect(isSafeReturnTo(val)).toBe(expected);
  });

  it.each([
    ["//evil.com", false],
    ["http://evil.com", false],
    ["https://evil.com", false],
    ["", false],
    ["evil.com", false],
    ["javascript:alert(1)", false],
  ])("rejette '%s'", (val, expected) => {
    expect(isSafeReturnTo(val)).toBe(expected);
  });
});

// ── 4. isSameOriginRequest — protection CSRF ─────────────────────────────────

describe("isSameOriginRequest", () => {
  it("accepte une requête sans Origin (curl)", () => {
    const r = req("POST", SITE);
    expect(isSameOriginRequest(r, SITE)).toBe(true);
  });

  it("accepte un Origin identique au siteUrl", () => {
    const r = req("POST", SITE, { headers: { Origin: SITE } });
    expect(isSameOriginRequest(r, SITE)).toBe(true);
  });

  it("rejette un Origin étranger", () => {
    const r = req("POST", SITE, { headers: { Origin: "https://evil.com" } });
    expect(isSameOriginRequest(r, SITE)).toBe(false);
  });

  it("rejette un Origin malformé", () => {
    const r = req("POST", SITE, { headers: { Origin: "not-a-url" } });
    expect(isSameOriginRequest(r, SITE)).toBe(false);
  });
});

// ── 5. Cookie helpers ──────────────────────────────────────────────────────────

describe("cookie helpers", () => {
  it("sessionCookieHeader contient HttpOnly, Secure, SameSite=Lax", () => {
    const h = sessionCookieHeader("tok123");
    expect(h).toContain("HttpOnly");
    expect(h).toContain("Secure");
    expect(h).toContain("SameSite=Lax");
    expect(h).toContain("tok123");
  });

  it("clearCookieHeader produit Max-Age=0", () => {
    expect(clearCookieHeader()).toContain("Max-Age=0");
  });

  it("getSessionTokenFromRequest extrait le cookie __session", () => {
    const r = req("GET", SITE, { headers: { Cookie: "__session=mytoken; other=value" } });
    expect(getSessionTokenFromRequest(r)).toBe("mytoken");
  });

  it("getSessionTokenFromRequest retourne null si absent", () => {
    const r = req("GET", SITE);
    expect(getSessionTokenFromRequest(r)).toBeNull();
  });
});

// ── 6. createMagicToken — le jeton brut n'est PAS stocké en base ──────────────

describe("createMagicToken", () => {
  it("stocke le hash SHA-256, pas le jeton brut", async () => {
    const { db, magic } = fakeDb();
    const raw = await createMagicToken(db, "alice@example.com", NOW);
    expect(magic).toHaveLength(1);
    const stored = magic[0]!;
    // Le raw ne doit pas être dans la base
    expect(stored.hash).not.toBe(raw);
    // Le hash stocké doit correspondre au SHA-256 du raw
    expect(stored.hash).toBe(await hashToken(raw));
    expect(stored.email).toBe("alice@example.com");
    expect(stored.used_at).toBeNull();
  });
});

// ── 7. verifyMagicToken — expiration et usage unique ─────────────────────────

describe("verifyMagicToken", () => {
  it("retourne l'e-mail si le jeton est valide", async () => {
    const { db } = fakeDb();
    const raw = await createMagicToken(db, "bob@example.com", NOW);
    const email = await verifyMagicToken(db, raw, NOW + 1);
    expect(email).toBe("bob@example.com");
  });

  it("lève une erreur si le jeton est expiré (> 15 min)", async () => {
    const { db } = fakeDb();
    const raw = await createMagicToken(db, "carol@example.com", NOW);
    const after15min = NOW + 15 * 60 * 1_000 + 1;
    await expect(verifyMagicToken(db, raw, after15min)).rejects.toThrow("invalid_or_expired");
  });

  it("lève une erreur au deuxième usage (usage unique atomique)", async () => {
    const { db } = fakeDb();
    const raw = await createMagicToken(db, "dave@example.com", NOW);
    await verifyMagicToken(db, raw, NOW + 1); // 1er usage : OK
    await expect(verifyMagicToken(db, raw, NOW + 2)).rejects.toThrow("invalid_or_expired");
  });

  it("lève une erreur avec un jeton inconnu", async () => {
    const { db } = fakeDb();
    await expect(verifyMagicToken(db, "unknown-token", NOW)).rejects.toThrow("invalid_or_expired");
  });
});

// ── 8. isEmailRateLimited — 5 par heure ───────────────────────────────────────

describe("isEmailRateLimited", () => {
  it("non-limité sous 5 tokens par heure", async () => {
    const { db } = fakeDb();
    for (let i = 0; i < 4; i++) await createMagicToken(db, "eve@example.com", NOW + i * 1000);
    expect(await isEmailRateLimited(db, "eve@example.com", 5, NOW + 5000)).toBe(false);
  });

  it("limité à partir de 5 tokens dans la même heure", async () => {
    const { db } = fakeDb();
    for (let i = 0; i < 5; i++) await createMagicToken(db, "eve@example.com", NOW + i * 1000);
    expect(await isEmailRateLimited(db, "eve@example.com", 5, NOW + 5000)).toBe(true);
  });

  it("ne compte pas les tokens plus vieux d'une heure", async () => {
    const { db } = fakeDb();
    // 5 anciens tokens (créés > 1h avant now)
    for (let i = 0; i < 5; i++) await createMagicToken(db, "eve@example.com", NOW - 3_700_000 + i * 1000);
    // Pas encore limité maintenant
    expect(await isEmailRateLimited(db, "eve@example.com", 5, NOW)).toBe(false);
  });
});

// ── 9. createSession + getSessionUser — expiration de session ─────────────────

describe("sessions", () => {
  it("retourne l'utilisateur pour une session valide", async () => {
    const { db } = fakeDb();
    const user = await findOrCreateUser(db, "frank@example.com", NOW);
    const raw = await createSession(db, user.id, "1.2.3.4", "Mozilla/5.0", NOW);
    const found = await getSessionUser(db, raw, NOW + 1);
    expect(found?.email).toBe("frank@example.com");
  });

  it("retourne null pour une session expirée (> 30 jours)", async () => {
    const { db } = fakeDb();
    const user = await findOrCreateUser(db, "grace@example.com", NOW);
    const raw = await createSession(db, user.id, "", "", NOW);
    const after30d = NOW + 30 * 24 * 60 * 60 * 1_000 + 1;
    const found = await getSessionUser(db, raw, after30d);
    expect(found).toBeNull();
  });
});

// ── 10. deleteSessionById — isolation entre utilisateurs ──────────────────────

describe("deleteSessionById", () => {
  it("ne supprime pas la session d'un autre utilisateur", async () => {
    const { db, sessions } = fakeDb();
    const u1 = await findOrCreateUser(db, "alice@example.com", NOW);
    const u2 = await findOrCreateUser(db, "bob@example.com", NOW);
    await createSession(db, u1.id, "", "", NOW);
    await createSession(db, u2.id, "", "", NOW);
    const sessionsInitial = sessions.length;

    // u2 tente de révoquer la session de u1
    const u1SessionId = sessions.find(s => s.user_id === u1.id)!.id;
    await deleteSessionById(db, u1SessionId, u2.id); // u2.id ne correspond pas
    expect(sessions.length).toBe(sessionsInitial); // rien de supprimé
  });

  it("supprime correctement la session de l'utilisateur propriétaire", async () => {
    const { db, sessions } = fakeDb();
    const user = await findOrCreateUser(db, "carol@example.com", NOW);
    await createSession(db, user.id, "", "", NOW);
    const sessId = sessions[0]!.id;
    await deleteSessionById(db, sessId, user.id);
    expect(sessions).toHaveLength(0);
  });
});

// ── 11. GET /api/auth/verify — retourne du HTML (pas de redirect) ─────────────

describe("GET /api/auth/verify", () => {
  it("retourne 200 HTML avec le formulaire de confirmation", async () => {
    const { db } = fakeDb();
    // Utilise Date.now() pour que le jeton ne soit pas expiré quand le handler le vérifie
    const raw = await createMagicToken(db, "test@example.com", Date.now());
    const r = req("GET", `https://cutova.app/api/auth/verify?token=${raw}`);
    const res = await onVerify(ctx(r, { DB: db }));
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toContain("text/html");
    const body = await res.text();
    expect(body).toContain("form");
    expect(body).toContain("method=\"POST\"");
  });

  it("ne consomme pas le jeton lors du GET (le POST suivant doit fonctionner)", async () => {
    const { db } = fakeDb();
    const raw = await createMagicToken(db, "test@example.com", Date.now());
    await onVerify(ctx(req("GET", `https://cutova.app/api/auth/verify?token=${raw}`), { DB: db }));
    const postRes = await onVerify(ctx(req("POST", `https://cutova.app/api/auth/verify?token=${encodeURIComponent(raw)}`), { DB: db }));
    expect(postRes.status).toBe(302);
  });

  it("retourne 400 HTML si le token est absent", async () => {
    const { db } = fakeDb();
    const r = req("GET", "https://cutova.app/api/auth/verify");
    const res = await onVerify(ctx(r, { DB: db }));
    expect(res.status).toBe(400);
  });
});

// ── 12. POST /api/auth/verify — consomme le jeton et crée la session ──────────

describe("POST /api/auth/verify", () => {
  it("redirige vers '/' après authentification réussie", async () => {
    const { db } = fakeDb();
    const raw = await createMagicToken(db, "verify@example.com", Date.now());
    const r = req("POST", `https://cutova.app/api/auth/verify?token=${encodeURIComponent(raw)}`);
    const res = await onVerify(ctx(r, { DB: db }));
    expect(res.status).toBe(302);
    expect(res.headers.get("Location")).toBe("/");
    expect(res.headers.get("Set-Cookie")).toContain("__session=");
  });

  it("retourne 400 si le jeton est invalide", async () => {
    const { db } = fakeDb();
    const r = req("POST", "https://cutova.app/api/auth/verify?token=faketoken");
    const res = await onVerify(ctx(r, { DB: db }));
    expect(res.status).toBe(400);
  });

  it("redirige vers returnTo sûr (/dashboard)", async () => {
    const { db } = fakeDb();
    const raw = await createMagicToken(db, "redirect@example.com", Date.now());
    const r = req("POST", `https://cutova.app/api/auth/verify?token=${encodeURIComponent(raw)}&returnTo=%2Fdashboard`);
    const res = await onVerify(ctx(r, { DB: db }));
    expect(res.headers.get("Location")).toBe("/dashboard");
  });

  it("redirige vers '/' si returnTo est dangereux (//evil.com)", async () => {
    const { db } = fakeDb();
    const raw = await createMagicToken(db, "openredirect@example.com", Date.now());
    const r = req("POST", `https://cutova.app/api/auth/verify?token=${encodeURIComponent(raw)}&returnTo=%2F%2Fevil.com`);
    const res = await onVerify(ctx(r, { DB: db }));
    expect(res.headers.get("Location")).toBe("/");
  });
});

// ── 13. POST /api/auth/logout — protection CSRF ───────────────────────────────

describe("POST /api/auth/logout", () => {
  it("retourne 403 si l'Origin est étranger", async () => {
    const r = req("POST", SITE, { headers: { Origin: "https://evil.com" } });
    const res = await onLogout(ctx(r, { SITE_URL: SITE }));
    expect(res.status).toBe(403);
  });

  it("retourne 204 si Origin est absent (curl)", async () => {
    const { db } = fakeDb();
    const r = req("POST", SITE);
    const res = await onLogout(ctx(r, { DB: db, SITE_URL: SITE }));
    expect(res.status).toBe(204);
  });

  it("retourne 204 si Origin correspond au site", async () => {
    const { db } = fakeDb();
    const r = req("POST", SITE, { headers: { Origin: SITE } });
    const res = await onLogout(ctx(r, { DB: db, SITE_URL: SITE }));
    expect(res.status).toBe(204);
  });

  it("efface le cookie de session", async () => {
    const { db } = fakeDb();
    const r = req("POST", SITE, { headers: { Origin: SITE } });
    const res = await onLogout(ctx(r, { DB: db, SITE_URL: SITE }));
    expect(res.headers.get("Set-Cookie")).toContain("Max-Age=0");
  });
});

// ── 14. PATCH /api/auth/me — protection CSRF ─────────────────────────────────

describe("PATCH /api/auth/me", () => {
  it("retourne 403 si l'Origin est étranger", async () => {
    const r = req("PATCH", SITE + "/api/auth/me", {
      body: JSON.stringify({ name: "Eve" }),
      headers: { Origin: "https://evil.com", "Content-Type": "application/json" },
    });
    const res = await onMe(ctx(r, { SITE_URL: SITE }));
    expect(res.status).toBe(403);
  });
});

// ── 15. GET /api/auth/export — pas de token_hash dans la réponse ──────────────

describe("GET /api/auth/export", () => {
  it("ne divulgue aucun token_hash dans les données exportées", async () => {
    const { db } = fakeDb();
    const now = Date.now();
    const user = await findOrCreateUser(db, "export@example.com", now);
    const sessionToken = await createSession(db, user.id, "1.2.3.4", "curl/7", now);
    const r = req("GET", SITE + "/api/auth/export", {
      headers: { Cookie: `__session=${sessionToken}` },
    });
    const res = await onExport(ctx(r, { DB: db, SITE_URL: SITE }));
    expect(res.status).toBe(200);
    const data = JSON.stringify(await res.json());
    expect(data).not.toContain("token_hash");
  });

  it("retourne 401 sans session", async () => {
    const { db } = fakeDb();
    const r = req("GET", SITE + "/api/auth/export");
    const res = await onExport(ctx(r, { DB: db }));
    expect(res.status).toBe(401);
  });
});

// ── 16. POST /api/auth/delete — suppression définitive RGPD ──────────────────

describe("POST /api/auth/delete", () => {
  it("supprime définitivement l'utilisateur (hard delete) : aucune donnée personnelle ne survit", async () => {
    const { db, users, sessions, magic } = fakeDb();
    const now = Date.now();
    const user = await findOrCreateUser(db, "delete@example.com", now);
    const sessionToken = await createSession(db, user.id, "", "", now);
    await createMagicToken(db, "delete@example.com", now);

    const r = req("POST", SITE + "/api/auth/delete", {
      headers: { Origin: SITE, Cookie: `__session=${sessionToken}` },
    });
    const res = await onDelete(ctx(r, { DB: db, SITE_URL: SITE }));

    expect(res.status).toBe(200);
    // Hard delete : la ligne users est supprimée — e-mail, nom, id ne survivent pas
    expect(users.find(u => u.id === user.id)).toBeUndefined();
    expect(users).toHaveLength(0);
    // Sessions purgées
    expect(sessions.filter(s => s.user_id === user.id)).toHaveLength(0);
    // Magic tokens purgés
    expect(magic.filter(t => t.email === "delete@example.com")).toHaveLength(0);
    // Cookie effacé
    expect(res.headers.get("Set-Cookie")).toContain("Max-Age=0");
  });

  it("réinscription avec le même e-mail crée un compte vierge avec un nouvel ID", async () => {
    const { db } = fakeDb();
    const now = Date.now();
    const user1 = await findOrCreateUser(db, "reinscription@example.com", now);
    const sessionToken = await createSession(db, user1.id, "", "", now);

    // Suppression du compte
    await onDelete(ctx(req("POST", SITE + "/api/auth/delete", {
      headers: { Origin: SITE, Cookie: `__session=${sessionToken}` },
    }), { DB: db, SITE_URL: SITE }));

    // Réinscription avec le même e-mail → ne doit pas lever d'erreur UNIQUE
    const user2 = await findOrCreateUser(db, "reinscription@example.com", now + 1000);
    expect(user2.email).toBe("reinscription@example.com");
    // Nouvel identifiant : le compte est vierge
    expect(user2.id).not.toBe(user1.id);
    expect(user2.name).toBe("");
  });

  it("retourne 403 si Origin étranger", async () => {
    const r = req("POST", SITE + "/api/auth/delete", {
      headers: { Origin: "https://evil.com" },
    });
    const res = await onDelete(ctx(r, { SITE_URL: SITE }));
    expect(res.status).toBe(403);
  });

  it("retourne les données exportées dans la réponse", async () => {
    const { db } = fakeDb();
    const now = Date.now();
    const user = await findOrCreateUser(db, "export2@example.com", now);
    const sessionToken = await createSession(db, user.id, "", "", now);
    const r = req("POST", SITE + "/api/auth/delete", {
      headers: { Origin: SITE, Cookie: `__session=${sessionToken}` },
    });
    const res = await onDelete(ctx(r, { DB: db, SITE_URL: SITE }));
    const data = await res.json() as { user: { email: string }; active_sessions: unknown[] };
    expect(data.user.email).toBe("export2@example.com");
    expect(Array.isArray(data.active_sessions)).toBe(true);
  });
});

// ── 17. DELETE /api/auth/session/:id — isolation entre utilisateurs ───────────

describe("DELETE /api/auth/session/:id", () => {
  it("retourne 204 sans supprimer la session si elle appartient à un autre utilisateur", async () => {
    const { db, sessions } = fakeDb();
    const now = Date.now();
    const u1 = await findOrCreateUser(db, "alice@example.com", now);
    const u2 = await findOrCreateUser(db, "bob@example.com", now);
    const tokenU1 = await createSession(db, u1.id, "", "", now);
    const tokenU2 = await createSession(db, u2.id, "", "", now);
    const u1SessId = sessions.find(s => s.user_id === u1.id)!.id;

    // Bob tente de révoquer la session d'Alice
    const r = req("DELETE", `${SITE}/api/auth/session/${u1SessId}`, {
      headers: { Origin: SITE, Cookie: `__session=${tokenU2}` },
    });
    const res = await onSessionDelete({
      request: r,
      env: { DB: db, SITE_URL: SITE },
      params: { id: u1SessId },
    } as Parameters<typeof onSessionDelete>[0]);
    expect(res.status).toBe(204);
    // La session d'Alice doit toujours exister
    expect(sessions.find(s => s.user_id === u1.id)).toBeDefined();
    void tokenU1; // used to generate u1's session
  });
});

// ── 18. getUserSessions — aucun token_hash dans la liste ──────────────────────

describe("getUserSessions", () => {
  it("ne retourne pas de token_hash dans la liste des sessions", async () => {
    const { db } = fakeDb();
    const user = await findOrCreateUser(db, "sessions@example.com", NOW);
    await createSession(db, user.id, "1.2.3.4", "Firefox/120", NOW);
    const list = await getUserSessions(db, user.id, NOW + 1);
    expect(list).toHaveLength(1);
    expect(Object.keys(list[0]!)).not.toContain("token_hash");
  });
});

// ── 19. Jetons de session hachés en base ──────────────────────────────────────

describe("jetons de session — hash only en DB", () => {
  it("le token brut de session n'est JAMAIS stocké dans sessions (seul le SHA-256 est en DB)", async () => {
    const { db, sessions } = fakeDb();
    const user = await findOrCreateUser(db, "hashcheck@example.com", NOW);
    const raw = await createSession(db, user.id, "", "", NOW);
    expect(sessions).toHaveLength(1);
    const stored = sessions[0]!;
    // Le token brut ne doit pas apparaître dans la ligne stockée
    expect(stored.hash).not.toBe(raw);
    // Le hash stocké correspond bien au SHA-256 du token brut
    expect(stored.hash).toBe(await hashToken(raw));
  });

  it("getSessionUser retrouve l'utilisateur via le token brut sans exposer le hash", async () => {
    const { db } = fakeDb();
    const user = await findOrCreateUser(db, "hashcheck2@example.com", NOW);
    const raw = await createSession(db, user.id, "", "", NOW);
    const found = await getSessionUser(db, raw, NOW + 1);
    // L'objet retourné ne contient pas de champ hash ou token_hash
    expect(found).not.toBeNull();
    expect(Object.keys(found!)).not.toContain("hash");
    expect(Object.keys(found!)).not.toContain("token_hash");
  });
});

// ── 20. Avatar Google — pas d'URL externe, COEP/CSP non affaibli ─────────────

describe("avatar Google — pas d'image externe stockée ni affichée", () => {
  it("google/callback.ts ne stocke pas le champ 'picture' de Google", async () => {
    // Vérification statique : le callback ne doit jamais stocker picture dans la DB
    // ni l'inclure dans la réponse. On vérifie que les SQL d'UPDATE n'incluent pas 'picture'.
    const { readFileSync } = await import("node:fs");
    const src = readFileSync(
      new URL("../../functions/api/auth/google/callback.ts", import.meta.url).pathname,
      "utf8",
    );
    // Aucune UPDATE qui référence 'picture'
    expect(src).not.toMatch(/UPDATE.*picture/);
    // 'picture' n'est pas inclus dans le cookie ou la réponse Set-Cookie
    expect(src).not.toMatch(/picture.*Set-Cookie/);
  });

  it("platform-nav renderAccountBtn utilise textContent (pas innerHTML) pour les données utilisateur", async () => {
    const { readFileSync } = await import("node:fs");
    const src = readFileSync(
      new URL("../../src/ui/shell/platform-nav.ts", import.meta.url).pathname,
      "utf8",
    );
    // La fonction renderAccountBtn n'utilise innerHTML qu'avec du SVG statique (pas de données user)
    // On vérifie que textContent est utilisé pour les données user
    expect(src).toContain("avatarSpan.textContent");
    expect(src).toContain("nameSpan.textContent");
    // Le bloc 'if (u)' ne doit pas appeler innerHTML avec les données user
    const userBlock = src.slice(src.indexOf("if (u) {"), src.indexOf("} else {"));
    expect(userBlock).not.toContain("innerHTML");
  });
});
