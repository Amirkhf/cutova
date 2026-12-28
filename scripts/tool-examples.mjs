#!/usr/bin/env node
/**
 * Exemples montrés dans l'aide des outils (public/examples/tools/{lang}/{slug}.webp), faits avec nos propres outils et nos images (public/examples/).
 * Serveur de dev lancé (port 5174) : `node scripts/tool-examples.mjs [slug…]`. Il faut `pdftoppm` (poppler) pour les diplômes.
 */
import { execFileSync } from "node:child_process";
import { mkdir, readFile } from "node:fs/promises";
import { chromium } from "@playwright/test";
import sharp from "sharp";
import { tool, url } from "../src/front/views.js";

const SITE = "http://localhost:5174";
const only = process.argv.slice(2);
const wanted = (slug) => !only.length || only.includes(slug);
/** Voiture dessinée et plaque inventée : aucune vraie immatriculation sur le site. */
const CAR = `<svg xmlns="http://www.w3.org/2000/svg" width="1140" height="800" viewBox="0 0 570 400"><rect width="570" height="400" fill="#cfdcf7"/><rect y="300" width="570" height="100" fill="#8e99b3"/><ellipse cx="285" cy="338" rx="220" ry="16" fill="#5d6780"/>
<rect x="92" y="280" width="62" height="60" rx="14" fill="#1b2136"/><rect x="416" y="280" width="62" height="60" rx="14" fill="#1b2136"/><path d="M150 160 182 78q6-14 22-14h162q16 0 22 14l32 82Z" fill="#1c3cc4"/><path d="M172 156l25-66q3-8 12-8h152q9 0 12 8l25 66Z" fill="#26304d"/><path d="M205 90h40l-26 66h-38Z" fill="#fff" opacity=".12"/>
<rect x="78" y="152" width="414" height="156" rx="34" fill="#2546eb"/><rect x="78" y="262" width="414" height="48" rx="20" fill="#1a35b8"/><rect x="92" y="182" width="78" height="36" rx="12" fill="#e0322b"/><rect x="400" y="182" width="78" height="36" rx="12" fill="#e0322b"/><rect x="136" y="182" width="14" height="36" fill="#ffd9d4"/><rect x="420" y="182" width="14" height="36" fill="#ffd9d4"/><path d="M190 168h190" stroke="#1a35b8" stroke-width="4"/>
<rect x="193" y="200" width="184" height="44" rx="6" fill="#fff" stroke="#131a33" stroke-width="2.5"/><rect x="194" y="201" width="18" height="42" rx="5" fill="#1c3cc4"/><text x="294" y="234" text-anchor="middle" font-family="Liberation Sans,Arial,sans-serif" font-weight="700" font-size="32" fill="#131a33">EX-000-PL</text></svg>`;
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH || undefined });

/** Deux images côte à côte, avec une étiquette sous chacune. */
async function pair(file, left, right, labels, fit = "cover") {
  const url = async (data) => `data:image/png;base64,${(await sharp(data).resize(570, 400, { fit, background: "#fff" }).flatten({ background: "#fff" }).png().toBuffer()).toString("base64")}`;
  const page = await browser.newPage({ viewport: { width: 1200, height: 500 } });
  await page.setContent(`<style>body{margin:0;width:1200px;height:500px;background:#e7eacb;font:700 26px system-ui,sans-serif;color:#131113;display:grid;grid-template-columns:1fr 1fr;gap:20px;padding:20px;box-sizing:border-box}img{display:block;width:570px;height:400px;border-radius:14px}p{margin:14px 0 0;text-align:center}</style><div><img src="${await url(left)}"><p>${labels[0]}</p></div><div><img src="${await url(right)}"><p>${labels[1]}</p></div>`);
  await sharp(await page.screenshot()).webp({ quality: 82 }).toFile(file);
  await page.close();
}

/** Trois pages côte à côte, coupées en bas. */
async function pages(file, images) {
  const page = await browser.newPage({ viewport: { width: 1200, height: 500 } });
  await page.setContent(`<style>body{margin:0;width:1200px;height:500px;overflow:hidden;background:#e7eacb;display:grid;grid-template-columns:repeat(3,1fr);gap:24px;padding:28px 28px 0;box-sizing:border-box}img{display:block;width:100%;border-radius:6px}</style>${images.map((data) => `<img src="${data}">`).join("")}`);
  await sharp(await page.screenshot()).webp({ quality: 84 }).toFile(file);
  await page.close();
}

for (const [L, lang] of ["fr", "en"].entries()) {
  const t = (fr, en) => [fr, en][L];
  const out = `public/examples/tools/${lang}`;
  await mkdir(out, { recursive: true });
  const open = async (slug, file) => {
    const page = await browser.newPage({ viewport: { width: 1400, height: 1100 }, acceptDownloads: true });
    await page.goto(`${SITE}${url(tool(slug), L)}`);
    await page.locator(`#tool[data-ready="${slug}"]`).waitFor();
    if (file) {
      const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.getByRole("button", { name: t("Choisir", "Choose") }).first().click()]);
      await chooser.setFiles(file);
    }
    return page;
  };
  const download = async (page) => {
    const [file] = await Promise.all([page.waitForEvent("download"), page.locator(".pill.main").click()]);
    return readFile(await file.path());
  };
  const kb = (data) => `${Math.round(data.length / 1024).toLocaleString(lang)} ${t("Ko", "KB")}`;

  let page;
  // Compression : une vraie photo, puis le bouton « 200 Ko ».
  if (wanted("compress-image")) {
    const photo = await sharp("public/examples/car.webp").jpeg({ quality: 97 }).toBuffer();
    page = await open("compress-image", { name: "photo.jpg", mimeType: "image/jpeg", buffer: photo });
    await page.getByRole("button", { name: t("200 Ko", "200 KB"), exact: true }).click();
    await page.waitForTimeout(3000);
    const small = await download(page);
    await pair(`${out}/compress-image.webp`, photo, small, [`${t("Avant :", "Before:")} ${kb(photo)}`, `${t("Après :", "After:")} ${kb(small)}`]);
    await page.close();
    console.log(lang, kb(photo), kb(small));
  }

  // Flou : un cadre tracé sur la plaque.
  if (wanted("blur-photo")) {
    const car = await sharp(Buffer.from(CAR)).png().toBuffer();
    page = await open("blur-photo", { name: "voiture.png", mimeType: "image/png", buffer: car });
    await page.locator(".view canvas").first().waitFor();
    await page.locator(".box .bx").first().click();
    const box = await page.locator(".view canvas").first().boundingBox();
    const at = (x, y) => [box.x + (x / 570) * box.width, box.y + (y / 400) * box.height];
    await page.mouse.move(...at(190, 197));
    await page.mouse.down();
    await page.mouse.move(...at(380, 247), { steps: 8 });
    await page.mouse.up();
    await pair(`${out}/blur-photo.webp`, car, await download(page), [t("Avant", "Before"), t("Après", "After")]);
    await page.close();
  }

  // Facture sans TVA : l'aperçu de l'outil, cadré sur les lignes et le total.
  if (wanted("invoice-generator")) {
    page = await open("invoice-generator");
    await page.getByText(t("Appliquer la TVA", "Charge VAT")).click();
    await page.getByRole("tab", { name: t("Infos", "Details") }).or(page.getByRole("button", { name: t("Infos", "Details"), exact: true })).first().click();
    await page.getByLabel(t("Date", "Date"), { exact: true }).fill("2027-01-11");
    await page.getByLabel(t("Échéance", "Due date")).fill("2027-02-10");
    await page.waitForTimeout(3000);
    const data = await page.locator(".tl canvas").first().evaluate((c) => c.toDataURL());
    await sharp(Buffer.from(data.split(",")[1], "base64")).extract({ left: 0, top: 455, width: 1061, height: 442 }).resize(1200, 500).webp({ quality: 82 }).toFile(`${out}/invoice-generator.webp`);
    await page.close();
  }

  // Code QR : un Wi-Fi inventé et un site.
  if (wanted("qr-code-generator")) {
    page = await open("qr-code-generator");
    const code = async () => { await page.waitForTimeout(500); return page.locator(".view > svg").evaluate((v) => new XMLSerializer().serializeToString(v)).then((v) => sharp(Buffer.from(v), { density: 200 }).resize(800).png().toBuffer()); };
    const site = await code();
    await page.getByLabel(t("Ce que fait le code", "What the code does")).selectOption("wifi");
    await page.getByLabel(t("Nom du réseau", "Network name")).fill(t("Café des Quais", "Quayside Café"));
    await page.getByLabel(t("Mot de passe", "Password")).fill(t("bienvenue", "welcome1"));
    await pair(`${out}/qr-code-generator.webp`, await code(), site, [t("Le Wi‑Fi du café", "The café's Wi‑Fi"), t("Le site", "The website")], "contain");
    await page.close();
  }

  // Diplômes : la série d'un seul nom, sur deux modèles.
  if (wanted("certificate-maker")) {
    const award = async (template, name) => {
      page = await open("certificate-maker");
      await page.locator(".tpls button", { hasText: template }).or(page.locator(`.tpls button[title="${template}"], .tpls button[aria-label="${template}"]`)).first().click();
      await page.waitForTimeout(1500);
      await page.getByLabel(t("Une liste de noms", "A list of names")).fill(name);
      const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: t("Créer la série", "Create the batch") }).click()]);
      const png = execFileSync("pdftoppm", ["-r", "110", "-png", "-singlefile", await file.path()], { maxBuffer: 5e7 });
      await page.close();
      return png;
    };
    await pair(`${out}/certificate-maker.webp`, await award(t("Attestation", "Attestation"), "Lina Benali"), await award(t("Bravo", "Well done"), "Yanis Morel"), [t("Attestation de formation", "Training certificate"), t("Pour un enfant", "For a child")]);
  }

  // Rapport de stage : garde, sommaire et première page de texte.
  if (wanted("write-document")) {
    page = await open("write-document");
    await page.getByRole("button", { name: t("Voir les pages", "See the pages") }).click();
    await page.waitForTimeout(4000);
    await pages(`${out}/write-document.webp`, await page.locator(".tl canvas").evaluateAll((all) => all.slice(0, 3).map((c) => c.toDataURL())));
    await page.close();
  }
}
await browser.close();
