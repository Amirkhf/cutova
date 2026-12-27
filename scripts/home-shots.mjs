#!/usr/bin/env node
/** Grandes captures de l'accueil. Serveur de dev (5174) lancé ; pour « partage », aussi `npx wrangler pages dev dist --port 8788` avec sa base locale. */
import { chromium } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import sharp from "sharp";
import { toolById, toolPath } from "../src/catalog.ts";

const DEV = "http://localhost:5174";
const CLOUD = "http://localhost:8788";
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH || undefined });
const say = (lang, fr, en) => (lang === "fr" ? fr : en);

function person(name, plus) {
  const [id, token, now] = [randomUUID(), randomBytes(32).toString("base64url"), Date.now()];
  execFileSync("npx", ["wrangler", "d1", "execute", "cutova-stats", "--local", "--command", `INSERT INTO users (id, email, name, created_at, updated_at) VALUES ('${id}', '${id}@test.fr', '${name}', ${now}, ${now}); INSERT INTO sessions (id, user_id, token_hash, created_at, expires_at, last_seen_at) VALUES ('${randomUUID()}', '${id}', '${createHash("sha256").update(token).digest("hex")}', ${now}, ${now + 1e9}, ${now}); ${plus ? `INSERT INTO subscriptions VALUES ('${id}', 'cus_test', 'sub_${id}', 'active', ${now + 1e9}, ${now});` : ""}`], { stdio: "ignore" });
  return { name: "__Host-session", value: token, domain: "localhost", path: "/", secure: true, httpOnly: true, sameSite: "Lax" };
}

for (const lang of ["fr", "en"]) {
  const save = async (page, name, clip) => sharp(await page.screenshot({ clip })).resize({ width: 1100 }).webp({ quality: 80 }).toFile(`public/home/${lang}/${name}.webp`);
  const open = async (id, query = "") => { const page = await browser.newPage({ viewport: { width: 1360, height: 860 }, deviceScaleFactor: 1.5 }); await page.goto(`${DEV}${toolPath(toolById(id), lang)}${query}`); await page.waitForTimeout(3500); return page; };

  const cv = await open("cv");
  await save(cv, "cv", { x: 74, y: 316, width: 1212, height: 544 });
  await cv.close();

  const video = await open("video-editor");
  await video.locator(".mt-panel button, .st-panel button").filter({ hasText: say(lang, "Carnet de voyage", "Travel") }).first().click();
  await video.waitForTimeout(6000);
  await video.locator(".mt-ruler").click({ position: { x: 90, y: 8 } });
  await video.waitForTimeout(700);
  await save(video, "video");
  await video.close();

  const a = await browser.newContext({ viewport: { width: 1360, height: 860 }, deviceScaleFactor: 1.5, permissions: ["clipboard-read", "clipboard-write"] });
  await a.addCookies([person("Léa", false)]);
  const lea = await a.newPage();
  await lea.goto(`${CLOUD}${toolPath(toolById("document"), lang)}?template=stage`);
  await lea.waitForSelector(".dc-plan button");
  const shareName = say(lang, "Partager", "Share");
  await lea.getByRole("button", { name: shareName, exact: true }).click();
  await lea.getByLabel(say(lang, "Droit", "Permission"), { exact: true }).selectOption("edit").catch(() => lea.locator("dialog select").first().selectOption("edit"));
  await lea.locator("dialog").getByRole("button", { name: say(lang, "Créer le lien", "Create the link") }).click();
  const link = await lea.locator("dialog input[readonly]").first().inputValue();
  await lea.getByRole("button", { name: say(lang, "Fermer", "Close"), exact: true }).click();
  const b = await browser.newContext({ viewport: { width: 1360, height: 860 } });
  await b.addCookies([person("Paul", false)]);
  const paul = await b.newPage();
  await paul.goto(link);
  await paul.getByRole("button", { name: shareName, exact: true }).click();
  await paul.locator("dialog textarea").fill(say(lang, "Très bon début. Il manque deux ou trois chiffres dans la partie 2.", "Great start. Part 2 needs two or three figures."));
  await paul.locator("dialog").getByRole("button", { name: say(lang, "Envoyer", "Send") }).click();
  await paul.waitForTimeout(800);
  await lea.getByRole("button", { name: shareName, exact: true }).click();
  await lea.waitForTimeout(1500);
  await save(lea, "share", { x: 200, y: 40, width: 960, height: 672 });
  await a.close();
  await b.close();
}
await browser.close();
