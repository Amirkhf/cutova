#!/usr/bin/env node
/**
 * Vignettes anglaises des outils dont l'image contient du français (public/app/img/en/{slug}.webp), faites avec nos propres outils en anglais.
 * Serveur de dev lancé (port 5174) : `node scripts/english-thumbs.mjs [slug…]`. Liste lue par le site : `EN_IMG` (src/front/views.js).
 */
import { mkdir, readFile } from "node:fs/promises";
import { chromium } from "@playwright/test";
import sharp from "sharp";
import { EN_IMG, S as HOME, tool, url } from "../src/front/views.js";

// `FR=1` : la même scène avec nos outils en français (vignette de base d'un outil ajouté).
const FR = !!process.env.FR, SITE = "http://localhost:5174", OUT = FR ? "public/app/img" : "public/app/img/en", W = 546, H = 360;
const only = process.argv.slice(2);
if (FR && !only.length) throw new Error("FR=1 : nommer l'outil, les autres vignettes françaises viennent d'ailleurs.");
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH || undefined });
const data = (buffer, type = "image/png") => `data:${type};base64,${buffer.toString("base64")}`;
const made = new Map();
const once = (key, make) => made.get(key) ?? made.set(key, make()).get(key);

async function open(slug) {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 }, acceptDownloads: true });
  await page.goto(SITE + url(tool(slug), FR ? 0 : 1));
  await page.locator(`#tool[data-ready="${slug}"]`).waitFor();
  return page;
}
async function download(page) {
  const [file] = await Promise.all([page.waitForEvent("download"), page.locator("#tool .side .pill.main").last().click()]);
  return readFile(await file.path());
}
/** Un modèle de l'éditeur de design, en PNG. */
const design = (slug, id) => once(`${slug}/${id}`, async () => {
  const page = await open(slug);
  await page.locator(`.tp [aria-label="${id}"] canvas`).waitFor();
  await page.locator(`.tp [aria-label="${id}"]`).click();
  await page.waitForTimeout(1200);
  await page.getByRole("button", { name: "PNG", exact: true }).click();
  const png = await download(page);
  await page.close();
  return data(await sharp(png).resize({ width: 900, withoutEnlargement: true }).png().toBuffer());
});
/** Les trois premières pages de la présentation : le PDF relu par pdf.js. */
const pdfPages = async (page, pdf, count) => page.evaluate(async ([bytes, n]) => {
  const core = await import("/src/front/core.js"), doc = await core.openPdf(Uint8Array.from(atob(bytes), (c) => c.charCodeAt(0)).buffer), out = [];
  for (let i = 1; i <= Math.min(n, doc.numPages); i++) out.push((await core.pageCanvas(await doc.getPage(i), 1200)).toDataURL("image/png"));
  return out;
}, [pdf.toString("base64"), count]);
/** Un document de nos éditeurs (CV avec un modèle, lettre, facture, rapport), page par page. */
const paper = (slug, model) => once(`${slug}/${model}`, async () => {
  const page = await open(slug);
  if (model) await page.locator(".side button", { hasText: model }).first().click();
  await page.waitForTimeout(1500);
  const pages = await pdfPages(page, await download(page), 5);
  await page.close();
  return pages;
});

const photo = async (name) => data(await readFile(`public/app/samples/${name}.webp`), "image/webp");
/** Une carte : image posée à x, y (en pixels de la vignette), largeur w, hauteur h facultative (recadrée par le bas), tournée de r degrés. */
const card = (src, x, y, w, { h, r = 0, radius = 6, at = "top" } = {}) => `<div class="c" style="left:${x}px;top:${y}px;width:${w}px;${h ? `height:${h}px;` : ""}border-radius:${radius}px;transform:rotate(${r}deg)"><img src="${src}" style="width:100%;${h ? `height:100%;object-fit:cover;object-position:${at}` : ""}"></div>`;
const tag = (text, x, y, bg, { size = 19, color = "#fff", extra = "" } = {}) => `<div class="t" style="left:${x}px;top:${y}px;background:${bg};color:${color};font-size:${size}px;${extra}">${text}</div>`;
const arrow = (x, y, color, turn = 0) => `<svg style="left:${x}px;top:${y}px;transform:rotate(${turn}deg)" width="30" height="20" fill="none" stroke="${color}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10h23M19 4l7 6-7 6"/></svg>`;
const box = (x, y, w, h, css, inner = "") => `<div class="b" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;${css}">${inner}</div>`;
/** Trois affiches en éventail. */
const fan = async (slug, [a, b, c], w = 200, side = 172) => {
  const [l, m, r] = await Promise.all([a, b, c].map((id) => design(slug, id))), x = (W - w) / 2;
  return `<div class="fan">${card(l, x - side * 0.72, 62, side, { r: -6 })}${card(r, x + w - side * 0.28, 62, side, { r: 6 })}${card(m, x, 30, w)}</div>`;
};
const letter = async () => (await paper("cover-letter"))[0], invoice = async () => (await paper("invoice-generator"))[0], resume = async () => (await paper("resume-builder", "Rivage"))[0];
const NAVY = "#131a33", BLUE = "#2546eb", RED = "#c8261b", VIOLET = "#7422cf", GREEN = "#0b6b4f";

const SCENES = {
  "flyer-maker": () => fan("flyer-maker", ["arche", "promo", "brocante"]),
  "invitation-maker": () => fan("invitation-maker", ["mariage", "fete", "coeurs"]),
  "pinterest-pin-maker": () => fan("pinterest-pin-maker", ["brocante", "etapes", "citation"], 190),
  "tiktok-cover-maker": () => fan("tiktok-cover-maker", ["etapes", "gros", "photo"], 168, 146),
  "snapchat-story-maker": () => fan("snapchat-story-maker", ["photo", "fete", "coeurs"], 168, 146),
  "instagram-post-maker": () => fan("instagram-post-maker", ["citation", "soldes", "arche"], 226, 190),
  "facebook-post-maker": () => fan("facebook-post-maker", ["recrute", "concert", "promo"], 226, 190),
  "youtube-banner-maker": async () => card(await design("youtube-banner-maker", "chaine"), 112, 88, 322) + card(await design("youtube-banner-maker", "sauge"), 30, 40, 260, { r: -5 }) + card(await design("youtube-banner-maker", "gros"), 256, 170, 262, { r: 6 }) + card(await design("youtube-banner-maker", "chaine"), 112, 88, 322),
  "linkedin-banner-maker": async () => card(await design("linkedin-banner-maker", "rubanphoto"), 60, 48, 420, { r: -2 }) + card(await design("linkedin-banner-maker", "rubansauge"), 76, 214, 420, { r: 3 }) + card(await design("linkedin-banner-maker", "ruban"), 54, 130, 436),
  "certificate-maker": async () => card(await design("certificate-maker", "attestation"), 40, 34, 300, { r: -5 }) + card(await design("certificate-maker", "enfant"), 222, 136, 290, { r: 5 }) + card(await design("certificate-maker", "diplome"), 114, 72, 318),
  "presentation-maker": async () => {
    const pages = await paper("presentation-maker");
    return card(pages[0], 44, 32, 390) + card(pages[2] ?? pages[1], 280, 196, 236) + card(pages[1], 100, 226, 200);
  },
  "cover-letter": async () => card(await letter(), 68, 28, 410),
  "invoice-generator": async () => card(await invoice(), 68, 28, 410),
  "write-document": async () => { const p = await paper("write-document"); return card(p.at(-1), 292, 44, 236, { r: 5 }) + card(p[1] ?? p[0], 18, 44, 236, { r: -5 }) + card(p[0], 143, 16, 260); },
  "edit-pdf": async () => card(await invoice(), 58, 34, 436) + tag("Read and approved", 120, 200, "#fff", { size: 23, color: "#1c2f8f", extra: `border:3px solid ${RED};border-radius:8px;` }),
  "watermark-pdf": async () => card(await letter(), 58, 34, 436) + `<div class="b" style="left:70px;top:170px;font:900 78px Schibsted;letter-spacing:2px;color:#c8261b;opacity:.45;transform:rotate(-24deg);width:410px;text-align:center">DRAFT</div>`,
  "blur-photo": async () => card(await letter(), 52, 32, 442) + [[92, 66, 170, 54], [300, 122, 158, 74]].map(([x, y, w, h]) => box(x, y, w, h, `border:3px solid ${BLUE};border-radius:9px;backdrop-filter:blur(9px)`)).join(""),
  "merge-pdf": async () => card(await letter(), 34, 52, 214, { r: -6 }) + card(await invoice(), 172, 46, 208, { r: 3 }) + arrow(392, 182, RED) + box(438, 124, 84, 112, "background:#fff;border-radius:10px;box-shadow:0 6px 22px #13111322;display:grid;place-items:center;font:900 24px Schibsted;color:#c8261b", "PDF"),
  "split-pdf": async () => (await Promise.all([resume(), letter(), invoice()])).map((p, i) => card(p, 24 + i * 172, 72, 154)).join("") + [186, 358].map((x) => `<div class="b" style="left:${x}px;top:40px;height:280px;border-left:4px dashed ${RED}"></div>`).join(""),
  "organize-pdf": async () => (await Promise.all([resume(), invoice(), letter()])).map((p, i) => card(p, 46 + i * 160, 62, 134, { r: i === 1 ? 90 : 0 }) + tag(i + 1, 96 + i * 160, 276, i === 1 ? RED : NAVY)).join(""),
  "pdf-to-word": async () => card(await letter(), 40, 46, 200, { r: -4 }) + tag("PDF", 58, 262, RED) + arrow(260, 176, NAVY) + card(await letter(), 304, 40, 206) + box(322, 150, 132, 13, "background:#2546eb;opacity:.32") + box(454, 145, 3, 23, "background:#2546eb") + tag("Word", 416, 268, BLUE),
  "pdf-to-jpg": async () => card(await invoice(), 56, 46, 194) + tag("PDF", 74, 262, RED) + arrow(268, 176, RED) + card(await invoice(), 314, 56, 186, { r: 4 }) + tag("JPG", 340, 274, NAVY),
  "compress-pdf": async () => box(78, 46, 194, 270, "background:#fff;border-radius:6px;box-shadow:0 6px 22px #13111322") + card(await photo("person"), 96, 66, 158, { h: 158, radius: 2 }) + tag("1.6 MB", 306, 100, NAVY) + arrow(332, 158, RED, 90) + tag("174 KB", 306, 206, RED),
  "compress-video": async () => card(await photo("animal"), 52, 36, 442, { h: 246, radius: 10 }) + tag("Lighter", 52, 296, VIOLET) + tag("MP4", 428, 296, NAVY),
  "add-text-to-photo": async () => `<img src="${await photo("product")}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">` + tag("−20 %", 350, 18, BLUE, { size: 40, extra: "border-radius:99px;padding:8px 26px;" }) + `<div class="b" style="left:0;width:100%;top:286px;text-align:center;font:900 46px Schibsted;color:#fff;-webkit-text-stroke:9px ${NAVY};paint-order:stroke fill">Trainers, £45</div>`,
};

const wanted = EN_IMG.filter((slug) => !HOME.some(([home]) => home === slug)); // le carrousel : scripts/home-thumbs.mjs
const missing = wanted.filter((slug) => !SCENES[slug]), extra = Object.keys(SCENES).filter((slug) => !wanted.includes(slug));
if (missing.length || extra.length) throw new Error(`EN_IMG et les scènes diffèrent : ${[...missing, ...extra].join(", ")}`);
await mkdir(OUT, { recursive: true });
const slugs = Object.keys(SCENES).filter((slug) => !only.length || only.includes(slug));
const work = async () => {
  for (let slug; (slug = slugs.shift()); ) {
    const html = await SCENES[slug]();
    const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 2, bypassCSP: true });
    await page.route("**/vide", (route) => route.fulfill({ contentType: "text/html", body: "" }));
    await page.goto(`${SITE}/vide`);
    await page.setContent(`<style>@font-face{font-family:Schibsted;font-weight:900;src:url(/app/fonts/Schibsted-900.ttf)}@font-face{font-family:Schibsted;font-weight:700;src:url(/app/fonts/Schibsted-700.ttf)}@font-face{font-family:Anton;src:url(/app/fonts/Anton-400.ttf)}
body{margin:0;width:${W}px;height:${H}px;position:relative;overflow:hidden;background:#e7eacb;font-family:Schibsted}.c,.t,.b,svg{position:absolute}.b svg{position:static;width:100%;height:100%}.c{overflow:hidden;box-shadow:0 6px 22px #13111333;background:#fff}.c img{display:block}.t{font-weight:900;padding:6px 14px;border-radius:9px;white-space:nowrap;line-height:1.25}</style>${html}`);
    await page.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map((i) => i.decode().catch(() => { throw new Error(`Image illisible : ${i.src.slice(0, 60)}`); }))]));
    await sharp(await page.screenshot()).resize(W, H).webp({ quality: 84 }).toFile(`${OUT}/${slug}.webp`);
    await page.close();
    console.log(slug);
  }
};
await Promise.all([work(), work(), work()]);
await browser.close();
