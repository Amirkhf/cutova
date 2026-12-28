import { defineConfig, devices } from "@playwright/test";

/**
 * Les 50 outils et les modèles dans WebKit (moteur de Safari) à la taille d'un iPhone, et dans Firefox.
 *   npx playwright install webkit firefox
 *   npx playwright test -c playwright.browsers.config.ts                              # site construit (npm run build)
 *   BASE_URL=https://cutova.app npx playwright test -c playwright.browsers.config.ts  # site en ligne
 * Ce n'est pas un vrai iPhone : ni clavier, ni barres de Safari, ni navigateur de TikTok ou d'Instagram.
 */
const baseURL = process.env.BASE_URL ?? "http://localhost:4173";

export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: /(front|templates|phone)\.spec\.ts/,
  fullyParallel: true,
  workers: 3,
  reporter: "list",
  use: { baseURL, screenshot: "only-on-failure" },
  webServer: process.env.BASE_URL ? undefined : { command: "npm run preview -- --port 4173", url: baseURL, reuseExistingServer: true },
  projects: [
    { name: "iphone", use: { ...devices["iPhone 15"] } },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
  ],
});
