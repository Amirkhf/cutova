/**
 * Tests e2e d'authentification — lancés via `playwright.auth.config.ts`.
 *
 *   npm run build
 *   npx playwright test --config playwright.auth.config.ts
 *
 * Stratégie magic link : injection directe dans D1 locale via `wrangler d1 execute --local`
 * pour bypasser Resend. POST /api/auth/magic testé indépendamment (réponse identique
 * que le compte existe ou non, même si l'envoi e-mail échoue silencieusement avec la
 * fausse clé de .dev.vars).
 */
import { test, expect } from "@playwright/test";
import { execSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";

const BASE = "http://localhost:8788";

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeToken() {
  const raw = randomBytes(32).toString("base64url");
  const hash = createHash("sha256").update(raw).digest("hex");
  return { raw, hash };
}

function injectMagicToken(email: string, hash: string, createdAt: number, expiresAt: number) {
  const id = randomBytes(16).toString("hex");
  execSync(
    `npx wrangler d1 execute cutova-stats --local --command ` +
      `"INSERT INTO magic_tokens (id, email, token_hash, created_at, expires_at) VALUES ('${id}','${email}','${hash}',${createdAt},${expiresAt})"`,
    { stdio: "ignore", cwd: process.cwd() },
  );
}

function cleanupDb(email: string) {
  try {
    execSync(
      `npx wrangler d1 execute cutova-stats --local --command ` +
        `"DELETE FROM magic_tokens WHERE email='${email}'; DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE email='${email}'); DELETE FROM users WHERE email='${email}'"`,
      { stdio: "ignore", cwd: process.cwd() },
    );
  } catch { /* rien à supprimer */ }
}

// ── Groupe 1 — API sans cookie ────────────────────────────────────────────────

test.describe("API sans cookie", () => {
  test("GET /api/auth/me → 401", async ({ request }) => {
    const res = await request.get(`${BASE}/api/auth/me`);
    expect(res.status()).toBe(401);
  });

  test("POST /api/auth/logout sans session → 204 idempotent, efface cookie", async ({ request }) => {
    const res = await request.post(`${BASE}/api/auth/logout`, {
      headers: { "X-Cutova": "1", Origin: BASE },
    });
    expect(res.status()).toBe(204);
    expect(res.headers()["set-cookie"] ?? "").toContain("Max-Age=0");
  });

  test("POST /api/auth/logout avec Origin étranger → 403", async ({ request }) => {
    const res = await request.post(`${BASE}/api/auth/logout`, {
      headers: { Origin: "https://evil.com" },
    });
    expect(res.status()).toBe(403);
  });

  test("toute écriture sans l'en-tête maison → 403, et réponses jamais lues comme une page", async ({ request }) => {
    for (const path of ["auth/logout", "auth/delete", "auth/magic", "auth/password", "projects"]) expect((await request.post(`${BASE}/api/${path}`, { data: {} })).status()).toBe(403);
    expect((await request.post(`${BASE}/api/event`, { headers: { Origin: "https://evil.com" }, data: { type: "page_view", page: "/", lang: "fr" } })).status()).toBe(403);
    const { "x-content-type-options": sniff, "content-security-policy": csp } = (await request.get(`${BASE}/api/auth/me`)).headers();
    expect(sniff).toBe("nosniff");
    expect(csp).toContain("sandbox");
  });

  test("POST /api/auth/magic email invalide → 200 {status:sent} (réponse identique)", async ({ request }) => {
    const res = await request.post(`${BASE}/api/auth/magic`, {
      headers: { "X-Cutova": "1" },
      data: { email: "pas-un-email" },
    });
    expect(res.status()).toBe(200);
    expect((await res.json() as { status: string }).status).toBe("sent");
  });

  test("POST /api/auth/magic email valide → 200 {status:sent} (réponse identique, envoi silencieux)", async ({
    request,
  }) => {
    const res = await request.post(`${BASE}/api/auth/magic`, {
      headers: { "X-Cutova": "1" },
      data: { email: "magic-test@example.com" },
    });
    expect(res.status()).toBe(200);
    expect((await res.json() as { status: string }).status).toBe("sent");
  });

  test("GET /api/auth/verify sans token → 400", async ({ request }) => {
    const res = await request.get(`${BASE}/api/auth/verify`);
    expect(res.status()).toBe(400);
    expect(res.headers()["content-type"]).toContain("text/html");
  });

  test("GET /api/auth/verify avec token → 200 HTML formulaire (ne consomme pas le jeton)", async ({
    request,
  }) => {
    const { raw, hash } = makeToken();
    injectMagicToken("get-verify@example.com", hash, Date.now(), Date.now() + 15 * 60_000);
    try {
      const res = await request.get(`${BASE}/api/auth/verify?token=${encodeURIComponent(raw)}`);
      expect(res.status()).toBe(200);
      expect(res.headers()["content-type"]).toContain("text/html");
      const html = await res.text();
      expect(html).toContain('<form');
      expect(html).toContain('method="POST"');
      // Le jeton n'est pas consommé : un POST doit encore fonctionner
      const postRes = await request.post(
        `${BASE}/api/auth/verify?token=${encodeURIComponent(raw)}`,
        { maxRedirects: 0 },
      );
      expect(postRes.status()).toBe(302);
    } finally {
      cleanupDb("get-verify@example.com");
    }
  });

  test("POST /api/auth/verify avec token invalide → 400", async ({ request }) => {
    const res = await request.post(`${BASE}/api/auth/verify?token=totally-invalid`, {
      maxRedirects: 0,
    });
    expect(res.status()).toBe(400);
  });
});

// ── Groupe 2 — Parcours magic link complet ────────────────────────────────────

test.describe("Parcours magic link complet", () => {
  const EMAIL = "e2e-magic@example.com";
  test.afterEach(() => cleanupDb(EMAIL));

  test("injection D1 → GET HTML → POST session → GET /me → usage unique → logout → 401", async ({
    request,
  }) => {
    const now = Date.now();
    const { raw, hash } = makeToken();
    injectMagicToken(EMAIL, hash, now, now + 15 * 60_000);

    // GET /verify → HTML de confirmation (ne consomme pas le jeton)
    const getRes = await request.get(`${BASE}/api/auth/verify?token=${encodeURIComponent(raw)}`);
    expect(getRes.status()).toBe(200);
    expect(await getRes.text()).toContain('<form');

    // POST /verify → crée la session, redirige
    const postRes = await request.post(
      `${BASE}/api/auth/verify?token=${encodeURIComponent(raw)}`,
      { maxRedirects: 0 },
    );
    expect(postRes.status()).toBe(302);
    const setCookie = postRes.headers()["set-cookie"] ?? "";
    expect(setCookie).toContain("__Host-session=");
    expect(setCookie).toContain("HttpOnly");
    expect(setCookie).toContain("SameSite=Lax");

    const sessionToken = setCookie.match(/__Host-session=([^;]+)/)![1]!;

    // GET /me → retourne l'utilisateur
    const meRes = await request.get(`${BASE}/api/auth/me`, {
      headers: { Cookie: `__Host-session=${sessionToken}` },
    });
    expect(meRes.status()).toBe(200);
    const user = await meRes.json() as { email: string; id: string };
    expect(user.email).toBe(EMAIL);
    expect(typeof user.id).toBe("string");

    // Deuxième POST avec le même jeton → 400 (usage unique)
    const reuseRes = await request.post(
      `${BASE}/api/auth/verify?token=${encodeURIComponent(raw)}`,
      { maxRedirects: 0 },
    );
    expect(reuseRes.status()).toBe(400);

    // POST /logout → efface la session
    const logoutRes = await request.post(`${BASE}/api/auth/logout`, {
      headers: { "X-Cutova": "1", Origin: BASE, Cookie: `__Host-session=${sessionToken}` },
    });
    expect(logoutRes.status()).toBe(204);
    expect(logoutRes.headers()["set-cookie"] ?? "").toContain("Max-Age=0");

    // GET /me après logout → 401
    const meAfter = await request.get(`${BASE}/api/auth/me`, {
      headers: { Cookie: `__Host-session=${sessionToken}` },
    });
    expect(meAfter.status()).toBe(401);
  });

  test("jeton expiré → POST /verify 400", async ({ request }) => {
    const { raw, hash } = makeToken();
    const past = Date.now() - 20 * 60_000;
    injectMagicToken(EMAIL, hash, past, past + 15 * 60_000);
    const res = await request.post(
      `${BASE}/api/auth/verify?token=${encodeURIComponent(raw)}`,
      { maxRedirects: 0 },
    );
    expect(res.status()).toBe(400);
  });

  test("redirection ouverte refusée — //evil.com → Location: /", async ({ request }) => {
    const { raw, hash } = makeToken();
    injectMagicToken(EMAIL, hash, Date.now(), Date.now() + 15 * 60_000);
    const res = await request.post(
      `${BASE}/api/auth/verify?token=${encodeURIComponent(raw)}&returnTo=%2F%2Fevil.com`,
      { maxRedirects: 0 },
    );
    expect(res.status()).toBe(302);
    expect(res.headers()["location"]).toBe("/");
  });
});

// ── Groupe 3 — Export RGPD sans token_hash ────────────────────────────────────

test.describe("Export RGPD", () => {
  const EMAIL = "e2e-export@example.com";
  test.afterEach(() => cleanupDb(EMAIL));

  test("GET /api/auth/export → aucun token_hash dans les données, sessions listées", async ({
    request,
  }) => {
    const { raw, hash } = makeToken();
    injectMagicToken(EMAIL, hash, Date.now(), Date.now() + 15 * 60_000);
    const verifyRes = await request.post(
      `${BASE}/api/auth/verify?token=${encodeURIComponent(raw)}`,
      { maxRedirects: 0 },
    );
    const sessionToken = verifyRes.headers()["set-cookie"]!.match(/__Host-session=([^;]+)/)![1]!;

    const exportRes = await request.get(`${BASE}/api/auth/export`, {
      headers: { Cookie: `__Host-session=${sessionToken}` },
    });
    expect(exportRes.status()).toBe(200);
    const body = await exportRes.text();
    expect(body).not.toContain("token_hash");
    const data = JSON.parse(body) as { user: { email: string }; active_sessions: unknown[] };
    expect(data.user.email).toBe(EMAIL);
    expect(Array.isArray(data.active_sessions)).toBe(true);
  });
});

// ── Groupe 4 — Suppression de compte RGPD ────────────────────────────────────

test.describe("Suppression de compte RGPD", () => {
  const EMAIL = "e2e-delete@example.com";
  test.afterEach(() => cleanupDb(EMAIL));

  test("POST /api/auth/delete → soft-delete, sessions purgées, cookie effacé, /me → 401", async ({
    request,
  }) => {
    const { raw, hash } = makeToken();
    injectMagicToken(EMAIL, hash, Date.now(), Date.now() + 15 * 60_000);
    const verifyRes = await request.post(
      `${BASE}/api/auth/verify?token=${encodeURIComponent(raw)}`,
      { maxRedirects: 0 },
    );
    const sessionToken = verifyRes.headers()["set-cookie"]!.match(/__Host-session=([^;]+)/)![1]!;

    const deleteRes = await request.post(`${BASE}/api/auth/delete`, {
      headers: { "X-Cutova": "1", Origin: BASE, Cookie: `__Host-session=${sessionToken}` },
      maxRedirects: 0,
    });
    expect(deleteRes.status()).toBe(200);
    expect(deleteRes.headers()["set-cookie"] ?? "").toContain("Max-Age=0");
    const deleteBody = await deleteRes.text();
    expect(deleteBody).not.toContain("token_hash");
    const data = JSON.parse(deleteBody) as { user: { email: string } };
    expect(data.user.email).toBe(EMAIL);

    // /me après suppression → 401 (sessions purgées)
    const meAfter = await request.get(`${BASE}/api/auth/me`, {
      headers: { Cookie: `__Host-session=${sessionToken}` },
    });
    expect(meAfter.status()).toBe(401);
  });

  test("POST /api/auth/delete avec Origin étranger → 403", async ({ request }) => {
    const res = await request.post(`${BASE}/api/auth/delete`, {
      headers: { Origin: "https://evil.com" },
    });
    expect(res.status()).toBe(403);
  });
});
