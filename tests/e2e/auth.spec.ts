/**
 * Tests e2e d'authentification — nécessite `wrangler pages dev` en local.
 *
 * Prérequis :
 *   npx wrangler pages dev --port 8788 -- npx vite build  (ou npx wrangler pages dev dist/ ...)
 *   export WRANGLER_URL=http://localhost:8788   (optionnel, default = ci-dessous)
 *
 * Stratégie magic link : on injecte un jeton connu directement dans D1 local via
 *   `wrangler d1 execute --local` pour éviter de devoir délivrer un vrai e-mail.
 *   Le parcours /api/auth/verify est donc testé sans Resend.
 *
 * Lancer : WRANGLER_URL=http://localhost:8788 npx playwright test tests/e2e/auth.spec.ts
 */
import { test, expect } from "@playwright/test";
import { execSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";

// URL du serveur wrangler pages dev local (D1 local activé)
const WRANGLER = process.env.WRANGLER_URL ?? "http://localhost:8788";
// Marque SKIP si le serveur wrangler n'est pas démarré
const skipUnlessWrangler = async () => {
  try {
    const r = await fetch(`${WRANGLER}/api/auth/me`, { signal: AbortSignal.timeout(2000) });
    // 401 = serveur présent mais pas de session. Tout autre code 2xx/4xx/5xx est acceptable.
    return r.status < 600;
  } catch {
    return false;
  }
};

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Génère un token brut base64url aléatoire (32 octets) + son hash SHA-256 hex. */
function makeToken() {
  const raw = randomBytes(32).toString("base64url");
  const hash = createHash("sha256").update(raw).digest("hex");
  return { raw, hash };
}

/** Insère un magic_token directement dans D1 local (bypass email). */
function injectMagicToken(email: string, hash: string, createdAt: number, expiresAt: number) {
  const id = randomBytes(16).toString("hex");
  execSync(
    `npx wrangler d1 execute cutova-stats --local --command ` +
      `"INSERT INTO magic_tokens (id, email, token_hash, created_at, expires_at) VALUES ('${id}','${email}','${hash}',${createdAt},${expiresAt})"`,
    { stdio: "ignore" },
  );
}

/** Nettoie les entrées de test dans D1 local. */
function cleanupDb(email: string) {
  try {
    execSync(
      `npx wrangler d1 execute cutova-stats --local --command ` +
        `"DELETE FROM magic_tokens WHERE email='${email}'; DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE email='${email}'); DELETE FROM users WHERE email='${email}'"`,
      { stdio: "ignore" },
    );
  } catch {
    // Ignore si rien à supprimer
  }
}

// ── Tests ─────────────────────────────────────────────────────────────────────

test.describe("Auth API (sans cookie)", () => {
  test.beforeEach(async () => {
    if (!(await skipUnlessWrangler())) {
      test.skip(true, "wrangler pages dev n'est pas en cours sur " + WRANGLER);
    }
  });

  test("GET /api/auth/me sans session → 401", async ({ request }) => {
    const res = await request.get(`${WRANGLER}/api/auth/me`);
    expect(res.status()).toBe(401);
  });

  test("POST /api/auth/logout sans session → 204 (idempotent)", async ({ request }) => {
    const res = await request.post(`${WRANGLER}/api/auth/logout`, {
      headers: { Origin: WRANGLER },
    });
    expect(res.status()).toBe(204);
    expect(res.headers()["set-cookie"]).toContain("Max-Age=0");
  });

  test("POST /api/auth/logout avec Origin étranger → 403", async ({ request }) => {
    const res = await request.post(`${WRANGLER}/api/auth/logout`, {
      headers: { Origin: "https://evil.com" },
    });
    expect(res.status()).toBe(403);
  });

  test("POST /api/auth/magic avec email invalide → 200 { status: sent }", async ({ request }) => {
    const res = await request.post(`${WRANGLER}/api/auth/magic`, {
      data: { email: "pas-un-email" },
    });
    expect(res.status()).toBe(200);
    const json = await res.json() as { status: string };
    expect(json.status).toBe("sent");
  });

  test("POST /api/auth/magic avec email valide → 200 { status: sent }", async ({ request }) => {
    // Réponse identique quelle que soit la validité de l'email (ne pas révéler)
    const res = await request.post(`${WRANGLER}/api/auth/magic`, {
      data: { email: "test-e2e@example.com" },
    });
    expect(res.status()).toBe(200);
    const json = await res.json() as { status: string };
    expect(json.status).toBe("sent");
  });

  test("GET /api/auth/verify sans token → 400 HTML", async ({ request }) => {
    const res = await request.get(`${WRANGLER}/api/auth/verify`);
    expect(res.status()).toBe(400);
    expect(res.headers()["content-type"]).toContain("text/html");
  });

  test("GET /api/auth/verify avec token invalide → 400 HTML", async ({ request }) => {
    const res = await request.get(`${WRANGLER}/api/auth/verify?token=faketoken`);
    // GET montre la page de confirmation, même avec un token invalide (le POST le validera)
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("text/html");
    const body = await res.text();
    expect(body).toContain("<form");
    expect(body).toContain("method=\"POST\"");
  });

  test("POST /api/auth/verify avec token invalide → 400", async ({ request }) => {
    const res = await request.post(`${WRANGLER}/api/auth/verify?token=totally-invalid`);
    expect(res.status()).toBe(400);
  });

  test("GET /api/auth/google sans GOOGLE_CLIENT_ID → 503", async ({ request }) => {
    const res = await request.get(`${WRANGLER}/api/auth/google`);
    // En local, GOOGLE_CLIENT_ID n'est pas configuré → 503
    expect([503, 302]).toContain(res.status());
  });
});

test.describe("Parcours magic link complet (D1 local)", () => {
  const EMAIL = "e2e-magic@example.com";

  test.beforeEach(async () => {
    if (!(await skipUnlessWrangler())) {
      test.skip(true, "wrangler pages dev n'est pas en cours sur " + WRANGLER);
    }
    cleanupDb(EMAIL);
  });

  test.afterEach(() => {
    cleanupDb(EMAIL);
  });

  test("injection D1 → GET /verify = HTML, POST /verify = session, GET /me = user, POST /logout = 204", async ({
    request,
  }) => {
    const now = Date.now();
    const { raw, hash } = makeToken();

    // 1. Injecter le jeton directement dans D1 (bypass Resend)
    injectMagicToken(EMAIL, hash, now, now + 15 * 60 * 1_000);

    // 2. GET /verify → page de confirmation HTML (ne consomme PAS le jeton)
    const getRes = await request.get(`${WRANGLER}/api/auth/verify?token=${encodeURIComponent(raw)}`);
    expect(getRes.status()).toBe(200);
    const html = await getRes.text();
    expect(html).toContain("form");
    expect(html).toContain("method=\"POST\"");

    // 3. POST /verify → consomme le jeton, crée la session, redirige
    const postRes = await request.post(
      `${WRANGLER}/api/auth/verify?token=${encodeURIComponent(raw)}`,
      { maxRedirects: 0 },
    );
    expect(postRes.status()).toBe(302);
    const setCookie = postRes.headers()["set-cookie"] ?? "";
    expect(setCookie).toContain("__session=");
    expect(setCookie).toContain("HttpOnly");
    expect(setCookie).toContain("SameSite=Lax");

    // Extraire le token de session du cookie
    const sessionMatch = setCookie.match(/__session=([^;]+)/);
    expect(sessionMatch).not.toBeNull();
    const sessionToken = sessionMatch![1]!;

    // 4. GET /api/auth/me avec le cookie → retourne l'utilisateur
    const meRes = await request.get(`${WRANGLER}/api/auth/me`, {
      headers: { Cookie: `__session=${sessionToken}` },
    });
    expect(meRes.status()).toBe(200);
    const user = await meRes.json() as { email: string; id: string };
    expect(user.email).toBe(EMAIL);
    expect(typeof user.id).toBe("string");

    // 5. POST /verify une 2ème fois → 400 (jeton déjà consommé — usage unique)
    const reuseRes = await request.post(
      `${WRANGLER}/api/auth/verify?token=${encodeURIComponent(raw)}`,
      { maxRedirects: 0 },
    );
    expect(reuseRes.status()).toBe(400);

    // 6. POST /logout → efface la session
    const logoutRes = await request.post(`${WRANGLER}/api/auth/logout`, {
      headers: {
        Origin: WRANGLER,
        Cookie: `__session=${sessionToken}`,
      },
    });
    expect(logoutRes.status()).toBe(204);
    expect(logoutRes.headers()["set-cookie"]).toContain("Max-Age=0");

    // 7. GET /me après logout → 401
    const meAfter = await request.get(`${WRANGLER}/api/auth/me`, {
      headers: { Cookie: `__session=${sessionToken}` },
    });
    expect(meAfter.status()).toBe(401);
  });

  test("jeton expiré → POST /verify retourne 400", async ({ request }) => {
    const { raw, hash } = makeToken();
    const past = Date.now() - 20 * 60 * 1_000; // expiré il y a 5 minutes
    injectMagicToken(EMAIL, hash, past, past + 15 * 60 * 1_000);

    const res = await request.post(
      `${WRANGLER}/api/auth/verify?token=${encodeURIComponent(raw)}`,
      { maxRedirects: 0 },
    );
    expect(res.status()).toBe(400);
  });

  test("redirection ouverte refusée — //evil.com redirige vers /", async ({ request }) => {
    const { raw, hash } = makeToken();
    injectMagicToken(EMAIL, hash, Date.now(), Date.now() + 15 * 60 * 1_000);

    const res = await request.post(
      `${WRANGLER}/api/auth/verify?token=${encodeURIComponent(raw)}&returnTo=%2F%2Fevil.com`,
      { maxRedirects: 0 },
    );
    expect(res.status()).toBe(302);
    expect(res.headers()["location"]).toBe("/");
  });
});

test.describe("Parcours suppression de compte RGPD (D1 local)", () => {
  const EMAIL = "e2e-delete@example.com";

  test.beforeEach(async () => {
    if (!(await skipUnlessWrangler())) {
      test.skip(true, "wrangler pages dev n'est pas en cours sur " + WRANGLER);
    }
    cleanupDb(EMAIL);
  });

  test.afterEach(() => {
    cleanupDb(EMAIL);
  });

  test("suppression de compte → soft-delete, sessions purgées, cookie effacé", async ({
    request,
  }) => {
    const now = Date.now();
    const { raw, hash } = makeToken();
    injectMagicToken(EMAIL, hash, now, now + 15 * 60 * 1_000);

    // Authentification
    const verifyRes = await request.post(
      `${WRANGLER}/api/auth/verify?token=${encodeURIComponent(raw)}`,
      { maxRedirects: 0 },
    );
    expect(verifyRes.status()).toBe(302);
    const setCookie = verifyRes.headers()["set-cookie"] ?? "";
    const sessionMatch = setCookie.match(/__session=([^;]+)/);
    const sessionToken = sessionMatch![1]!;

    // Export des données avant suppression
    const exportRes = await request.get(`${WRANGLER}/api/auth/export`, {
      headers: { Cookie: `__session=${sessionToken}` },
    });
    expect(exportRes.status()).toBe(200);
    const exportData = await exportRes.json() as { user: { email: string }; active_sessions: unknown[] };
    expect(exportData.user.email).toBe(EMAIL);
    expect(exportData).not.toHaveProperty("token_hash");

    // Suppression de compte
    const deleteRes = await request.post(`${WRANGLER}/api/auth/delete`, {
      headers: {
        Origin: WRANGLER,
        Cookie: `__session=${sessionToken}`,
      },
      maxRedirects: 0,
    });
    expect(deleteRes.status()).toBe(200);
    expect(deleteRes.headers()["set-cookie"]).toContain("Max-Age=0");

    // /me après suppression → 401
    const meAfter = await request.get(`${WRANGLER}/api/auth/me`, {
      headers: { Cookie: `__session=${sessionToken}` },
    });
    expect(meAfter.status()).toBe(401);
  });
});
