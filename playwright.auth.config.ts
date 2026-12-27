/**
 * Config Playwright dédiée aux tests e2e d'authentification.
 * Lance `wrangler pages dev` sur le port 8788 avec la D1 locale.
 *
 * Usage :
 *   npm run build
 *   npx playwright test --config playwright.auth.config.ts
 */
import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testMatch: ["tests/e2e/auth.spec.ts", "tests/e2e/cloud.spec.ts"],
  timeout: 30_000,
  use: {
    baseURL: "http://localhost:8788",
    ...devices["Desktop Chrome"],
  },
  webServer: {
    command: "npx wrangler pages dev dist/ --port 8788",
    url: "http://localhost:8788/",
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
    stdout: "pipe",
    stderr: "pipe",
  },
  projects: [
    {
      name: "auth-chromium",
      use: { ...devices["Desktop Chrome"], launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH || undefined } },
    },
  ],
});
