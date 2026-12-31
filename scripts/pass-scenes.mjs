/** Images du Pass (assistant, accueil, tarifs, fenêtre de bienvenue) : de vrais résultats du site, posés comme sur une table. Usage : `npx vite --port 5174`, puis `node scripts/pass-scenes.mjs [nom…]`. */
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || "playwright");
const only = process.argv.slice(2), OUT = "public/app/assistant", W = 960, H = 720;
mkdirSync(OUT, { recursive: true });
/* [fond, [[image, x, y, largeur, angle, ordre]]] ; x et y : centre, en pixels */
const SCENES = {
  photo: ["#e9e6e0", [["marbre", 480, 360, 960, 0]]],
  rapport: ["#cfc6ea", [["rapport2", 716, 388, 330, 8], ["rapport1", 566, 384, 340, 3], ["rapport0", 330, 370, 400, -5]]],
  cv: ["#f0c9b8", [["cv0", 480, 420, 480, -3]]],
  carte: ["#8f9b7e", [["carte1", 590, 470, 520, 7], ["carte0", 380, 270, 540, -6]]],
  affiche: ["#f3c04b", [["affiche0", 480, 420, 460, 3]]],
  lettre: ["#c5d6dd", [["lettre0", 480, 430, 500, 4]]],
  fete: ["#dfe5d0", [["fete2", 800, 500, 400, 7], ["fete1", 640, 300, 330, 4], ["fete0", 270, 370, 420, -5], ["fete3", 690, 520, 230, -4]]],
  candidature: ["#c9b8ae", [["lettreA", 660, 410, 390, 6], ["cvA", 340, 390, 420, -4]]],
  modeles: ["#e7eacb", [["m0", 170, 360, 300, -8], ["m4", 790, 360, 300, 8], ["m1", 310, 372, 320, -4], ["m3", 650, 372, 320, 4], ["m2", 480, 390, 350, 0]]],
  portrait: ["#22384d", [["p0", 180, 380, 250, -5], ["p2", 770, 360, 320, 6], ["p1", 500, 370, 400, 0]]],
  decors: ["#e8e2d6", [["d0", 190, 370, 320, -5], ["d2", 770, 370, 320, 5], ["d1", 480, 360, 380, 0]]],
};
/* Copiées seulement à la fin : chaque écriture dans public/ recharge les pages ouvertes par Vite. */
const faits = [];
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
await Promise.all([["fr", ""], ["en", "en-"]].map(async ([lang, pre]) => {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1.25 });
  const pose = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1.25 });
  await page.route("**/api/**", (r) => r.fulfill({ status: 401, json: {} }));
  await page.goto(`http://localhost:5174${lang === "fr" ? "/fr/tarifs/" : "/pricing/"}`, { waitUntil: "networkidle" });
  const names = Object.keys(SCENES).filter((n) => !only.length || only.includes(n)), need = names.flatMap((n) => SCENES[n][1].map((x) => x[0]));
  const made = await page.evaluate(async (need) => {
    const F = await import("/src/front/assistant/faire.js"), R = (await import("/src/front/assistant/exemples.js")).REPONSES(), C = await import("/src/front/core.js"), out = {}, put = (k, c) => { out[k] = c.toDataURL("image/png"); }, L = C.lang();
    for (const k of ["rapport", "cv", "carte", "affiche", "lettre"]) if (need.some((n) => new RegExp(`^${k}\\d`).test(n))) { const r = await F.faire(R[k], { demande: k === "cv" ? "retro" : "", n: k === "cv" ? 0 : 0, modele: R[k].modele, valeurs: { "Votre nom": L ? "Sam Porter" : "Sacha Perrin", "Your name": "Sam Porter", "e-mail": k === "cv" ? "ines@exemple.fr" : "sacha@exemple.fr", email: k === "cv" ? "me@example.com" : "sam@example.com", téléphone: "06 00 00 00 00", phone: "07700 900123", "Votre ville": "Lille", "Your city": "Leeds", "Classe et année": "3e B, 2026", "Course and year": "Year 10, 2026", "nom de la boulangerie": "Maison Kerval", "bakery name": "Kerval Bakery", "Nom de la clinique": "Clinique des Lilas", "Clinic name": "Lilac Clinic" } }); r.vues.forEach((c, i) => put(k + i, c)); }
    const photo = async (n) => { const [f] = await C.sample(n)(); const c = await C.toCanvas(f), r = await C.cutout(c), M = await import("/src/front/packs/photo-decors.js"); return M.measure(r.cut, c); };
    if (need.includes("marbre") || need.includes("d0")) { const M = await import("/src/front/packs/photo-decors.js"), m = await photo("product.webp"); if (need.includes("marbre")) put("marbre", await M.render(m, "marbre", 1200, 900)); if (need.includes("d0")) for (const [i, d] of ["soleil", "marbre", "sauge"].entries()) put("d" + i, await M.render(m, d, 640, 800)); }
    if (need.includes("p0")) { const P = await import("/src/front/packs/photo-portraits.js"), m = await photo("person.webp"); put("p0", await C.toCanvas((await C.sample("person.webp")())[0]).then((c) => C.crop(c, { x: 0, y: 0, w: c.width, h: Math.min(c.height, c.width * 1.25) }))); for (const [i, d] of ["bureau", "bleu"].entries()) put("p" + (i + 1), await P.portrait(m, d, 720, 900)); }
    if (need.includes("m0")) for (const [i, id] of ["jardin", "affiche", "arche", "medaillon", "metro"].entries()) { const im = new Image(); im.src = `/app/modeles/${L ? "en" : "fr"}/cv-${id}.webp`; await im.decode(); const c = C.canvas(im.width, im.height); c.getContext("2d").drawImage(im, 0, 0); put("m" + i, c); }
    if (need.includes("cvA")) {
      const D = await import("/src/front/docs.js"), p = await D.sampleFor("medaillon"), b = D.cvBase("medaillon"), s = { tpl: "medaillon", photo: true, one: true, col: b.col, f: b.f, hf: b.hf, zoom: 1, ord: "", off: "" }, img = async (u) => { const d = await C.openPdf(u); return C.pageCanvas(await d.getPage(1), 1100); };
      put("cvA", await img(await D.cvFit(p, s))); const G = (await import("/src/front/cv/genres.js")).default["cover-letter"];
      const st = { tpl: "orsay", col: b.col, font: b.f, hf: b.hf, name: p.name, title: p.title, email: p.email, phone: p.phone, city: p.city, one: true, zoom: 1, to: L ? "Maison Alba\nRecruitment" : "Maison Alba\nService recrutement", subj: L ? "Application for the position" : "Candidature au poste proposé", body: (L ? ["Dear Sir or Madam,", ...R.lettre.sections[0].paragraphes.slice(1), "Yours faithfully,"] : ["Madame, Monsieur,", ...R.lettre.sections[0].paragraphes.slice(1), "Je vous prie d’agréer, Madame, Monsieur, mes salutations distinguées."]).join("\n\n") };
      put("lettreA", await img(await D.pdf(G.def({ id: "x", nom: "", ...G.depuis(st) }, 1.1, false, null).def)));
    }
    if (need.includes("fete0")) {
      const I = await import("/src/front/templates/index.js"), K = await import("/src/front/templates/kit.js"), P = await import("/src/front/packs/fete-pieces.js"), D = await import("/src/front/design.js"), f = D.F["invitation-maker"][0]; await D.ready();
      const o = await K.build(I.pagesOf("invitation", "promesse")[0], f.w, f.h), s = new fabric.StaticCanvas(document.createElement("canvas"), { width: f.w, height: f.h, backgroundColor: "#fefefb" }); s.add(...o); const j = s.toObject(["name", "selectable", "evented", "pill"]); put("fete0", await D.shot(j, f.w, f.h, 1.3));
      const S = await P.lire(j, f.w, f.h), T = S.textes, L2 = P.pieces(S, { noms: T.noms || T.titre, date: T.date, heure: T.heure, lieu: T.lieu, menu: L ? [["Starter", ["Salmon tartare"]], ["Main", ["Roast beef and potatoes"]], ["Dessert", ["Berry cake"]]] : [["Entrée", ["Tartare de saumon"]], ["Plat", ["Filet de bœuf, pommes rôties"]], ["Dessert", ["Gâteau aux fruits rouges"]]], invites: ["Jeanne", "Hugo"] });
      const choix = [0, 2, 1]; out.noms = L2.map((x) => x.n).join(" | "); for (const [i, n] of choix.entries()) { const p = L2[n], g = await p.faire(); put("fete" + (i + 1), await D.shot(g[0], p.W, p.H, 900 / Math.max(p.W, p.H))); }
    }
    return out;
  }, need);
  if (made.noms) console.log(made.noms);
  for (const n of names) {
    const [bg, l] = SCENES[n];
    await pose.setContent(`<body style="margin:0;width:${W}px;height:${H}px;overflow:hidden;position:relative;background:${bg}"><div style="position:absolute;inset:0;background:radial-gradient(circle at 25% 10%,#ffffff66,transparent 55%),linear-gradient(160deg,transparent 55%,#1311131f)"></div>${l.map(([k, x, y, w, a]) => `<img src="${made[k]}" style="position:absolute;left:${x}px;top:${y}px;width:${w}px;transform:translate(-50%,-50%) rotate(${a}deg);${w === W ? "" : `border-radius:${/^[pd]/.test(k) ? 14 : 4}px;box-shadow:0 2px 5px #13111340,0 26px 46px -14px #13111373`}">`).join("")}</body>`);
    await pose.waitForTimeout(150); const tmp = `/tmp/scene-${pre}${n}.png`; await pose.screenshot({ path: tmp }); execFileSync("convert", [tmp, "-resize", "960x720", "-quality", "82", `/tmp/scene-${pre}${n}.webp`]); rmSync(tmp); faits.push(`${pre}${n}.webp`);
  }
  await page.close(); await pose.close();
}));
await browser.close();
for (const f of faits) { copyFileSync(`/tmp/scene-${f}`, `${OUT}/${f}`); rmSync(`/tmp/scene-${f}`); }
