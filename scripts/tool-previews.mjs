#!/usr/bin/env node
/** Images d'aperçu des outils (cartes et accueil), faites avec nos propres modèles. Serveur de dev lancé (port 5174) : `node scripts/tool-previews.mjs [id…]`. */
import { chromium } from "@playwright/test";
import sharp from "sharp";
import { toolById, toolPath } from "../src/catalog.ts";

const SITE = "http://localhost:5174";
const SOFT = { doc: "#cdeedd", design: "#ffd9a3", video: "#d9c2f7" };
/** Outil : format, puis trois modèles (gauche, droite, devant). */
const DESIGN = {
  instagram: ["square", "s-citation", "s-degustation", "s-soldes"], story: ["story", "s-ouverture", "s-coiffure", "s-noel"], tiktok: ["tiktok", "s-erreurs", "s-chiot", "s-motivation"], snapchat: ["snapchat", "s-souvenirs", "s-fete-meres", "s-anniversaire"],
  pinterest: ["pinterest", "s-atelier", "s-livre", "s-recette"], "facebook-post": ["facebook", "s-recrute", "s-asso", "s-evenement"], "linkedin-banner": ["linkedin-banner", "s-w-etudiant", "s-w-boutique", "s-w-metier"], "youtube-banner": ["youtube-banner", "s-w-annonce", "s-w-voyage", "s-w-chaine"],
  flyer: ["flyer", "s-yoga", "s-menu", "s-promo"], invitation: ["invitation", "s-mariage", "s-valentin", "s-anniversaire"], certificate: ["certificate", "certificate-modern", "certificate-kids", "certificate-classic"],
};
const wanted = process.argv.slice(2);
const want = (id) => !wanted.length || wanted.includes(id);
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH || undefined });

for (const lang of ["fr", "en"]) {
  const page = await browser.newPage({ viewport: { width: 600, height: 400 }, deviceScaleFactor: 2 });
  const save = async (id) => { await page.waitForTimeout(250); await sharp(await page.screenshot()).resize(600, 400).webp({ quality: 82 }).toFile(`public/previews/${lang}/${id}.webp`); };
  await page.goto(`${SITE}${lang === "fr" ? "/fr/" : "/"}`);
  await page.waitForTimeout(2000);
  for (const [id, [format, ...ids]] of Object.entries(DESIGN)) {
    if (!want(id)) continue;
    await page.evaluate(async ({ format, ids, bg }) => {
      const T = await import("/src/ui/tools/design-maker/templates.ts");
      const S = await import("/src/ui/tools/design-maker/scene.ts");
      await import("/src/ui/tools/design-maker/fonts.css");
      document.body.replaceChildren();
      document.body.style.cssText = `position:relative;width:600px;height:400px;margin:0;overflow:hidden;background:${bg}`;
      for (const [i, id] of ids.entries()) {
        const [d] = T.fromTemplate(id, format);
        const images = new Map();
        await Promise.all(d.els.filter((e) => e.src).map(async (e) => { const img = new Image(); img.src = e.src; await img.decode(); images.set(e.src, img); }));
        await Promise.all(d.els.filter((e) => e.font).map((e) => document.fonts.load(S.fontOf({ ...e, size: 20 }))));
        const flat = d.h / d.w < 0.5;
        const wide = d.h < d.w;
        const w = flat ? 430 : wide ? 330 : Math.min(230, (330 / d.h) * d.w);
        const h = (w * d.h) / d.w;
        const c = document.createElement("canvas");
        c.width = w * 2; c.height = h * 2;
        const x = c.getContext("2d");
        for (const e of d.els) S.fitText(x, e);
        S.drawDesign(x, d, images, { scale: (w * 2) / d.w });
        const spread = Math.min(165, (560 - w) / 2);
        const at = i === 2 ? [0, 0, 0, 1.04] : wide ? [i ? spread * 0.7 : -spread * 0.7, i ? h * (flat ? 0.85 : 0.36) : -h * (flat ? 0.85 : 0.36), i ? 4 : -4, 0.86] : [i ? spread : -spread, 8, i ? 7 : -7, 0.88];
        c.style.cssText = `position:absolute;left:${300 - w / 2}px;top:${200 - h / 2}px;width:${w}px;height:${h}px;border-radius:9px;box-shadow:0 10px 26px #13192e33;transform:translate(${at[0]}px,${at[1]}px) rotate(${at[2]}deg) scale(${at[3]})`;
        document.body.append(c);
      }
    }, { format, ids, bg: SOFT[toolById(id).group] });
    await save(id);
  }
  if (want("cv")) {
    await page.evaluate(async (bg) => {
      const M = await import("/src/ui/tools/cv-builder/cv-model.ts");
      const T = await import("/src/ui/tools/cv-builder/cv-templates.ts");
      const { sheet } = await import("/src/ui/tools/cv-builder/cv-sheet.ts");
      await Promise.all([import("/src/ui/tools/cv-builder/cv-sheet.css"), import("/src/ui/editors/sheet-fonts.css")]);
      document.body.replaceChildren();
      document.body.style.cssText = `position:relative;width:600px;height:400px;margin:0;overflow:hidden;background:${bg}`;
      const picks = [T.TEMPLATES[7], T.TEMPLATES[22], T.TEMPLATES[1]];
      for (const [i, t] of picks.entries()) {
        const el = sheet({ ...M.cleanCv(Object.values(M.SAMPLES)[i % Object.values(M.SAMPLES).length]), template: t.id, color: t.color });
        const k = 0.36;
        const at = [[-165, 14, -6], [165, 14, 6], [0, 0, 0]][i];
        el.style.cssText += `;min-height:1123px;position:absolute;left:0;top:0;transform-origin:0 0;transform:translate(${300 - 397 * k + at[0]}px,${26 + at[1]}px) rotate(${at[2]}deg) scale(${k});box-shadow:0 14px 60px #13192e44;border-radius:12px;overflow:hidden`;
        document.body.append(el);
      }
      await document.fonts.ready;
    }, SOFT.doc);
    await page.waitForTimeout(900);
    await save("cv");
  }
  for (const [id, open] of [["pdf-protect", false], ["pdf-unlock", true]]) {
    if (!want(id)) continue;
    await page.evaluate((open) => {
      const lines = Array.from({ length: 9 }, (_, i) => `<rect x="196" y="${112 + i * 24}" width="${[150, 208, 190, 208, 120, 200, 208, 176, 90][i]}" height="9" rx="4.5" fill="${open ? "#c9d2ea" : "#e3e8f5"}"/>`).join("");
      document.body.replaceChildren();
      document.body.style.cssText = "width:600px;height:400px;margin:0;overflow:hidden;background:#ffd6d2";
      document.body.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400" viewBox="0 0 600 400"><rect x="166" y="34" width="268" height="380" rx="8" fill="#fff"/><rect x="196" y="68" width="96" height="18" rx="6" fill="#c4231a"/>${lines}
        <path d="${open ? "M262 196v-34a38 38 0 0 1 74-12" : "M262 196v-30a38 38 0 0 1 76 0v30"}" fill="none" stroke="#131a33" stroke-width="15" stroke-linecap="round"/><rect x="240" y="190" width="120" height="94" rx="20" fill="${open ? "#0a6e4c" : "#131a33"}"/><circle cx="300" cy="230" r="11" fill="#fff"/><rect x="295" y="234" width="10" height="24" rx="5" fill="#fff"/>
        <rect x="190" y="310" width="220" height="50" rx="14" fill="#fff" stroke="#131a33" stroke-width="3"/>${Array.from({ length: 8 }, (_, i) => `<circle cx="${222 + i * 22}" cy="335" r="6" fill="#131a33"/>`).join("")}</svg>`;
    }, open);
    await save(id);
  }
  if (want("document")) {
    const doc = await browser.newPage({ viewport: { width: 1500, height: 1100 } });
    await doc.goto(`${SITE}${toolPath(toolById("document"), lang)}?template=stage`);
    await doc.waitForSelector(".dc h1");
    await doc.waitForTimeout(2500);
    const all = await doc.locator(".dc").screenshot();
    const { width, height } = await sharp(all).metadata();
    const tall = Math.round((width * 297) / 210);
    const step = (height - tall) / (Math.round(height / tall) - 1);
    const pages = await Promise.all([2, 3, 0].map((n) => sharp(all).extract({ left: 0, top: Math.min(height - tall, Math.round(n * step)), width, height: tall }).resize(560).png().toBuffer()));
    await doc.close();
    await page.evaluate(async ({ pages, bg }) => {
      document.body.replaceChildren();
      document.body.style.cssText = `position:relative;width:600px;height:400px;margin:0;overflow:hidden;background:${bg}`;
      for (const [i, data] of pages.entries()) {
        const img = new Image();
        img.src = `data:image/png;base64,${data}`;
        await img.decode();
        const at = [[-165, 22, -6], [165, 22, 6], [0, 0, 0]][i];
        img.style.cssText = `position:absolute;left:${160 + at[0]}px;top:${26 + at[1]}px;width:280px;height:auto;transform:rotate(${at[2]}deg);border-radius:4px;box-shadow:0 5px 22px #13192e44`;
        document.body.append(img);
      }
    }, { pages: pages.map((x) => x.toString("base64")), bg: SOFT.doc });
    await save("document");
  }
  await page.close();
}
await browser.close();
