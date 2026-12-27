#!/usr/bin/env node
/** Vignettes des modèles et aperçus d'outils de l'accueil. Serveur de dev lancé (port 5174) : `node scripts/template-shots.mjs`. */
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import sharp from "sharp";
import { toolById, toolPath } from "../src/catalog.ts";
import { HOME_TEMPLATES } from "../src/ui/site/views.ts";

const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH || undefined });
for (const lang of ["fr", "en"]) {
  await mkdir(`public/templates/${lang}`, { recursive: true });
  const page = await browser.newPage({ viewport: { width: 1500, height: 1000 } });
  for (const [id, tool] of HOME_TEMPLATES) {
    await page.goto(`http://localhost:5174${toolPath(toolById(tool), lang)}?template=${id}`);
    await page.waitForSelector("[data-ready='1']");
    await page.waitForTimeout(500);
    const data = await page.locator(".dz-page > canvas").evaluate((c) => c.toDataURL("image/png"));
    await sharp(Buffer.from(data.split(",")[1], "base64")).resize({ width: 400, height: 400, fit: "inside" }).webp({ quality: 80 }).toFile(`public/templates/${lang}/${id}.webp`);
  }
  await page.close();
}
await browser.close();
