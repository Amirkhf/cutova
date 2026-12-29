// Image d'aperçu des liens partagés (WhatsApp, iMessage, X...) : public/app/img/share-fr.jpg et share-en.jpg.
// Le logo et le titre restent au centre : certaines messageries ne gardent que le carré du milieu.
import { readFileSync } from "node:fs";
import { chromium } from "playwright";

const root = new URL("../public/", import.meta.url);
const data = (path, type) => `data:${type};base64,${readFileSync(new URL(path, root)).toString("base64")}`;
const TEXT = {
  fr: { dir: "", title: "Photo, PDF, CV, vidéo.", sub: "50 outils gratuits, sans compte" },
  en: { dir: "en/", title: "Photo, PDF, resume, video.", sub: "50 free tools, no account" },
};
const CARDS = ["poster-maker", "resume-builder", "remove-background", "youtube-thumbnail-maker", "story-maker"];

const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {});
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
for (const [lang, t] of Object.entries(TEXT)) {
  const img = (slug) => {
    // La photo sans texte n'existe qu'une fois, dans le dossier commun.
    const dir = slug === "remove-background" ? "" : t.dir;
    return `<img src="${data(`app/img/${dir}${slug}.webp`, "image/webp")}">`;
  };
  await page.setContent(`<style>
    @font-face{font-family:S;font-weight:400;src:url(${data("app/fonts/Schibsted-400.ttf", "font/ttf")})}
    @font-face{font-family:S;font-weight:700;src:url(${data("app/fonts/Schibsted-700.ttf", "font/ttf")})}
    *{margin:0;box-sizing:border-box}
    body{width:1200px;height:630px;overflow:hidden;background:#fefefb;color:#131113;font-family:S;text-align:center}
    .brand{display:flex;align-items:center;justify-content:center;gap:16px;padding-top:50px;font-size:46px;font-weight:700;letter-spacing:-.03em}
    .brand img{width:50px}
    h1{margin-top:26px;font-size:${lang === "fr" ? 78 : 70}px;line-height:1.05;letter-spacing:-.045em;white-space:nowrap}
    p{margin-top:14px;font-size:32px;color:#565e50}
    .row{position:absolute;left:50%;top:340px;display:flex;gap:22px;align-items:flex-start;transform:translateX(-50%)}
    .row img{display:block;width:330px;height:218px;border-radius:22px;margin-top:36px}
    .row img:nth-child(3){width:440px;height:290px;margin-top:0;border-radius:26px}
  </style>
  <div class="brand"><img src="${data("cutova-icon.svg", "image/svg+xml")}">Cutova</div>
  <h1>${t.title}</h1><p>${t.sub}</p><div class="row">${CARDS.map(img).join("")}</div>`);
  await page.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map((i) => i.decode())); });
  await page.screenshot({ path: new URL(`app/img/share-${lang}.jpg`, root).pathname, type: "jpeg", quality: 88 });
}
await browser.close();
