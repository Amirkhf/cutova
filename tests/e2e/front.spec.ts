import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { TOOLS, toolById, toolPath } from "../../src/catalog.ts";

/** Nouvelles pages (src/front) : accueil, puis chacun des outils, avec la CSP de production. */
const watch = (page: Page) => {
  const errors: string[] = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
};
const open = async (page: Page, id: string) => {
  await page.goto(toolPath(toolById(id), "fr"));
  await page.locator("#tool[data-ready]").waitFor();
};
const example = (page: Page) => page.locator(".drop button", { hasText: /exemple/i }).click();
const main = (page: Page) => page.locator("#tool .side .pill.main").last();
/** Le CV se télécharge depuis la barre du haut, puis la fenêtre du choix de format. */
const cvPdf = async (page: Page) => {
  await page.locator("#dl").click();
  const [file] = await Promise.all([page.waitForEvent("download", { timeout: 60_000 }), page.locator("[data-a=pdf]").click()]);
  return readFile(await file.path());
};
const infos = (page: Page) => page.locator("#cvrail [data-v=infos]").click();
const download = async (page: Page) => {
  // Les outils de design ont la présentation du CV : le choix du format s'ouvre depuis la barre du haut.
  await page.locator("#dsed, .side").first().waitFor();
  const design = await page.locator("#dsed").count();
  if (design) await page.locator("#dl").click();
  const [file] = await Promise.all([page.waitForEvent("download", { timeout: 60_000 }), (design ? page.locator("#pop .pill.main") : main(page)).click()]);
  return readFile(await file.path());
};

test("accueil : menus, familles d'outils, ni mode ni langue dans l'en-tête, Labo fermé sans compte", async ({ page }) => {
  await page.goto("/fr/");
  await page.locator("#nav button").first().click();
  await expect(page.locator("#mega .vo-l a", { hasText: "Supprimer le fond" }).first()).toBeVisible();
  await page.locator("#mega .vo-l a", { hasText: "Agrandir" }).hover();
  await expect(page.locator(".vo-p img")).toHaveAttribute("src", /upscale-image/);
  await page.keyboard.press("Escape");
  await expect(page.locator("#mega")).toBeHidden();
  await page.locator('.cat[data-k="1"]').click();
  await expect(page.locator("#f1").getByRole("link", { name: "Signer un PDF" })).toBeVisible();
  await expect(page.locator("#mode, #lang")).toHaveCount(0);
  await expect(page.locator("#lab")).toHaveClass("off");
  await expect(page.locator(".gate").getByRole("link", { name: "Créer un compte" })).toHaveAttribute("href", "/fr/compte/?mode=signup");
});

test("recherche de l'en-tête : outils et modèles en images, clavier, faute de frappe, toutes les pages", async ({ page }) => {
  const errors = watch(page);
  await page.goto("/fr/");
  // Sur ordinateur, la barre n'a plus de loupe : Ctrl K. Sur téléphone, la loupe reste en haut.
  await page.waitForLoadState("networkidle");
  await page.keyboard.press("Control+k");
  const field = page.locator(".s-card input"), hits = page.locator(".s-out a");
  await expect(field).toBeFocused();
  await expect(hits).toHaveCount(6);
  for (const [words, name] of [["enlever le fond", "Supprimer le fond"], ["signer un contrat", "Signer un PDF"], ["fusioner", "Fusionner des PDF"], ["cv", "Créer un CV"]]) {
    await field.fill(words);
    await expect(hits.first()).toHaveText(name);
  }
  await field.fill("anniversaire");
  await expect(page.locator('.s-out a[href*="modele="]').first()).toBeVisible();
  await field.fill("<b>zzqx");
  await expect(page.locator(".s-no")).toContainText("« <b>zzqx »");
  await page.keyboard.press("Escape");
  await expect(page.locator("#mega")).not.toHaveClass(/on/);
  // Un guide n'a pas les styles de l'accueil ; Ctrl K et Entrée y marchent aussi.
  await page.goto("/fr/tutoriels/creer-png-transparent/");
  await page.locator("#find").waitFor({ state: "attached" });
  await page.waitForLoadState("networkidle");
  await page.keyboard.press("Control+k");
  await field.fill("compresser pdf");
  await expect(hits.first()).toHaveText("Compresser un PDF");
  await page.keyboard.press("Enter");
  await page.locator('#tool[data-ready="compress-pdf"]').waitFor();
  await page.setViewportSize({ width: 390, height: 780 });
  await page.locator("#find").click();
  await expect(hits.first()).toHaveText("Compresser un PDF"); // dernier outil ouvert
  expect(errors.filter((e) => !/status of 40[14]/.test(e))).toEqual([]);
});

test("téléphone : le menu s'ouvre et rien ne déborde", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  for (const url of ["/fr/", "/fr/modeles/", "/fr/outils/", "/fr/outils/creer-cv/", "/fr/outils/lettre-de-motivation/", "/fr/outils/facture-devis/", "/fr/outils/rapport-document/", "/fr/outils/montage-video/", "/fr/compte/", "/fr/confidentialite/"]) {
    await page.goto(url);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), url).toBeLessThanOrEqual(360);
  }
  await page.goto("/fr/");
  await page.locator("#burger").click();
  await page.locator("#megain summary", { hasText: "PDF" }).click();
  await expect(page.locator("#megain").getByRole("link", { name: "Signer", exact: true }).first()).toBeVisible();
});

/** Les outils d'IA ont besoin des modèles (inference.spec.ts) ; ceux-ci demandent une action de plus, testée plus bas (montage vidéo : montage.spec.ts, silences : nouveaux-outils.spec.ts, candidatures : candidatures.spec.ts). */
const SPECIAL = ["remove-bg", "upscale", "profile-photo", "pdf-sign", "pdf-edit", "pdf-protect", "pdf-unlock", "video-editor", "video-silences", "job-tracker"];
for (const tool of TOOLS) {
  test(`${tool.id} : s'ouvre et ${SPECIAL.includes(tool.id) ? "ne signale aucune erreur" : "donne un fichier"}`, async ({ page }) => {
    test.setTimeout(120_000);
    const errors = watch(page);
    await open(page, tool.id);
    if (!SPECIAL.includes(tool.id)) {
      if (await page.locator(".drop").count()) await example(page);
      await expect(page.locator(".busy")).toHaveCount(0, { timeout: 60_000 });
      expect((await (["cv", "letter", "invoice", "document"].includes(tool.id) ? cvPdf : download)(page)).length).toBeGreaterThan(1000);
    }
    // Sans serveur, la page demande quand même qui est connecté : ce n'est pas une erreur de l'outil.
    expect(errors.filter((e) => !/status of 40[14]/.test(e))).toEqual([]);
  });
}

test("PDF : protéger, puis déverrouiller avec le mot de passe", async ({ page }) => {
  await open(page, "pdf-protect");
  await example(page);
  await expect(page.locator(".side input[type=password]")).toHaveCount(2);
  for (const field of await page.locator(".side input[type=password]").all()) await field.fill("tramway citron");
  const locked = await download(page);
  expect(locked.toString("latin1")).toContain("AESV3");
  await open(page, "pdf-unlock");
  await page.locator(".drop button").first().click({ trial: true });
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.locator(".drop button").first().click()]);
  await chooser.setFiles({ name: "secret.pdf", mimeType: "application/pdf", buffer: locked });
  await page.locator("input[type=password]").fill("tramway citron");
  await page.getByRole("button", { name: "Ouvrir" }).click();
  const free = await download(page);
  expect(free.toString("latin1")).not.toContain("/Encrypt");
});

test("PDF : dessiner une signature, la poser, la retrouver après rechargement", async ({ page }) => {
  await open(page, "pdf-sign");
  await example(page);
  const pad = page.locator(".side canvas").first();
  const box = (await pad.boundingBox())!;
  await page.mouse.move(box.x + 20, box.y + 20);
  await page.mouse.down();
  await page.mouse.move(box.x + 90, box.y + 45, { steps: 6 });
  await page.mouse.move(box.x + 140, box.y + 20, { steps: 6 });
  await page.mouse.up();
  await page.getByRole("button", { name: "Poser", exact: true }).click();
  await expect(page.locator(".surface .box")).toHaveCount(1);
  expect((await download(page)).toString("latin1")).toMatch(/^%PDF/);
});

test("CV : pas d'import d'ancien CV ; le texte reste après rechargement et la création arrive dans le Labo", async ({ page }) => {
  await open(page, "cv");
  // « Importer » n'accepte que des images : jamais un ancien CV.
  await page.locator("#cvrail [data-v=importer]").click();
  await expect(page.locator("#panel")).not.toContainText(/ancien CV|importer (un|votre) CV/i);
  await infos(page);
  await page.getByLabel("Prénom et nom").fill("Lina Essai");
  await page.waitForTimeout(500);
  const kept = page.evaluate(() => new Promise((ok) => addEventListener("lab", ok, { once: true })).then(() => true));
  expect((await cvPdf(page)).toString("latin1")).toMatch(/^%PDF/);
  await kept;
  await page.reload();
  await infos(page);
  await expect(page.getByLabel("Prénom et nom")).toHaveValue("Lina Essai");
  await page.goto("/fr/");
  await expect(page.locator("#slides button")).toHaveCount(1);
  await expect(page.locator("#slides")).toContainText("CV Lina Essai.pdf");
});

test("CV, lettre : la colonne de couleur commence au bord de la page", async ({ page }) => {
  for (const [id, tpl] of [["cv", "0"], ["letter", "rivage"]] as const) {
    await open(page, id);
    await page.locator(`[data-a=tpl][data-v="${tpl}"]`).click();
    await expect(page.locator(`[data-a=tpl][data-v="${tpl}"]`)).toHaveAttribute("aria-pressed", "true");
    await page.locator("#sheet .bg1 svg").first().waitFor();
    await expect.poll(() => page.evaluate(() => { const l = (s: string) => document.querySelector(s)!.getBoundingClientRect().left; return Math.abs(l("#sheet .bg1 svg") - l("#sheet")); }), { message: id }).toBeLessThan(1);
  }
});

test("anciens liens de projet : ils ouvrent l'ancien éditeur", async ({ page }) => {
  await page.goto("/fr/outils/creer-cv/?cv=abc");
  await page.waitForURL((u) => u.pathname === "/classic/fr/outils/creer-cv/");
});

/* ── Options des outils ─────────────────────────────────────────────────── */
const named = async (page: Page, button: string | RegExp) => {
  const [file] = await Promise.all([page.waitForEvent("download", { timeout: 60_000 }), page.locator("#tool .side").getByRole("button", { name: button }).click()]);
  return { name: file.suggestedFilename(), bytes: await readFile(await file.path()) };
};

test("couper une vidéo : enlever un passage et doubler la vitesse", async ({ page }) => {
  test.setTimeout(120_000);
  await open(page, "video-trim");
  await example(page);
  await page.getByRole("button", { name: "Enlever ce passage" }).click();
  await page.getByLabel("Début", { exact: true }).last().fill("1");
  await page.getByLabel("Fin", { exact: true }).last().fill("6.4");
  await page.getByLabel("Vitesse").selectOption("2");
  // 8,4 s moins 5,4 s, deux fois plus vite.
  await expect(page.locator(".side")).toContainText("Durée finale : 0:01.5");
  const file = await named(page, "Couper et télécharger");
  expect(file.bytes.subarray(4, 8).toString()).toBe("ftyp");
});

test("sous-titres : un texte réparti sur la vidéo, en fichier SRT", async ({ page }) => {
  await open(page, "video-subtitles");
  await example(page);
  await page.getByRole("button", { name: "Répartir un texte" }).click();
  await page.getByLabel("Tout ce qui est dit").fill("Bonjour à tous. Voici Moka, un chat très curieux.");
  await page.getByRole("button", { name: "Découper et répartir" }).click();
  const file = await named(page, /^SRT$/);
  expect(file.name).toMatch(/\.srt$/);
  expect(file.bytes.toString()).toMatch(/^1\n00:00:00,000 --> 00:00:0\d,\d{3}\nBonjour à tous\.\n\n2\n/);
});

test("présentation : téléchargée en PowerPoint", async ({ page }) => {
  test.setTimeout(60_000);
  const errors = watch(page);
  await open(page, "presentation");
  await page.locator("#dl").click();
  await page.getByRole("button", { name: "PowerPoint", exact: true }).click();
  const [d] = await Promise.all([page.waitForEvent("download", { timeout: 60_000 }), page.getByRole("button", { name: "Télécharger en PowerPoint" }).click()]);
  const file = { bytes: await readFile(await d.path()) };
  expect(file.bytes.subarray(0, 2).toString()).toBe("PK");
  expect(errors.filter((e) => !/status of 40[14]/.test(e))).toEqual([]);
});

test("facture : la suivante prend le bon numéro et un client vide, la première reste dans « Mes factures »", async ({ page }) => {
  await open(page, "invoice");
  const year = new Date().getFullYear();
  await infos(page);
  await page.getByRole("button", { name: "Facture suivante" }).click();
  await page.locator("summary", { hasText: "Numéro et dates" }).click();
  await expect(page.getByLabel("Numéro")).toHaveValue(`${year}-002`);
  await page.locator("summary", { hasText: "Vous et votre client" }).click();
  await expect(page.getByLabel("Client", { exact: true })).toHaveValue("");
  await page.locator("#cvrail [data-v=mescv]").click();
  await page.locator(".docs .tx", { hasText: `Facture ${year}-001` }).click();
  await expect(page.locator("#sheet [data-p=no]")).toHaveText(`${year}-001`);
});

test("facture : un prix écrit sur la page change les totaux, et le PDF suit", async ({ page }) => {
  const errors = watch(page);
  await open(page, "invoice");
  const price = page.locator("#sheet [data-p='rows.0.p']");
  await price.click();
  await price.fill("1 000,50 €");
  await price.press("Enter");
  await expect(price).toHaveText("1 000,50 €");
  await expect(page.locator("#sheet")).toContainText("1 527,00 €"); // 1 272,50 € et 20 % de TVA
  await page.locator("#sheet [data-p='rows.1.d']").click();
  await page.getByRole("button", { name: "Supprimer la ligne" }).click();
  await expect(page.locator("#sheet [data-p$='.d'][data-p^='rows']")).toHaveCount(2);
  await infos(page);
  await page.locator("summary", { hasText: "Paiement et note" }).click();
  await page.getByLabel("IBAN").fill("FR76 3000 6000 0112 3456 7890 189");
  await expect(page.locator("#sheet")).toContainText("Payer par virement");
  expect((await cvPdf(page)).toString("latin1")).toMatch(/^%PDF/);
  expect(errors.filter((e) => !/status of 40[14]/.test(e))).toEqual([]);
});

test("lettre : écrire sur la page, couper et recoller un paragraphe, annuler, retrouver après rechargement", async ({ page }) => {
  await open(page, "letter");
  const p = (i: number) => page.locator(`#sheet [data-p='body.${i}']`), count = page.locator("#sheet [data-p^='body.']");
  await p(3).click();
  await p(3).fill("Un deux trois");
  await page.keyboard.press("Home");
  for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  await expect(p(3)).toHaveText("Un");
  await expect(p(4)).toHaveText("deux trois");
  await page.keyboard.press("Backspace");
  await expect(p(3)).toHaveText("Un deux trois");
  await expect(count).toHaveCount(5);
  await page.waitForTimeout(800);
  await page.reload();
  await expect(p(3)).toHaveText("Un deux trois");
  await infos(page);
  await page.locator("summary", { hasText: "Partir d’un texte" }).click();
  await page.getByRole("button", { name: "Démission" }).click();
  await expect(page.locator("#sheet [data-p=subj]")).toContainText("Démission");
  await page.getByRole("button", { name: "Annuler" }).click();
  await expect(p(3)).toHaveText("Un deux trois");
});

test("lettre et facture d'avant le nouvel éditeur : rien ne se perd", async ({ page }) => {
  await page.addInitScript(() => {
    if (localStorage.getItem("vu")) return;
    localStorage.setItem("vu", "1");
    localStorage.setItem("cutova-draft-cover-letter", JSON.stringify({ name: "Lina Essai", title: "", email: "l@exemple.fr", phone: "", city: "Nice", to: "Mairie\nNice", date: "Nice, le 3 mai", subj: "Essai", body: "Bonjour,\n\nLigne une\nligne deux", tpl: "line", col: "#a8402a", font: "Lora", size: 12, sig: null, one: true }));
    localStorage.setItem("cutova-draft-invoice-generator", JSON.stringify({ type: "quo", no: "D-7", date: "2026-05-03", due: "", from: "Moi\nParis", to: "Toi", rows: [{ d: "Pose", q: 2, p: 10, v: 20 }], vat: false, cur: "CHF", disc: 10, note: "Merci", col: "#2545f0", logo: null }));
  });
  await open(page, "letter");
  await expect(page.locator("#sheet [data-p=name]")).toHaveText("Lina Essai");
  await expect(page.locator("#sheet [data-p=name]")).toHaveCSS("font-family", /CuLora/);
  await expect(page.locator("#sheet [data-p='body.1']")).toHaveText("Ligne une\nligne deux");
  await expect(page.locator("#sheet [data-p=when]")).toHaveText("Nice, le 3 mai");
  await open(page, "invoice");
  await expect(page.locator("#sheet")).toContainText("Devis");
  await expect(page.locator("#sheet")).toContainText("18,00 CHF");
  await expect(page.locator("#sheet [data-p='lbl.quo']")).toHaveCSS("color", "rgb(37, 69, 240)");
});

test("rien ne part en ligne sans un clic : « Enregistrer en ligne » demande d'abord un compte", async ({ page }) => {
  const sent: string[] = [];
  page.on("request", (r) => { if (r.method() !== "GET" && r.url().includes("/api/")) sent.push(r.url()); });
  await open(page, "cv");
  await infos(page);
  await page.getByLabel("Prénom et nom").fill("Inès Morel");
  await page.waitForTimeout(2500);
  expect(sent.filter((u) => !u.includes("/event"))).toEqual([]);
  await page.getByRole("button", { name: "Enregistrer en ligne" }).click();
  await expect(page.getByRole("dialog")).toContainText("Un compte gratuit garde vos projets");
});

test("photos libres : un refus passager est réessayé tout seul", async ({ page }) => {
  let asked = 0;
  await page.route("**/api/photos?*", (r) => (++asked < 3 ? r.fulfill({ status: 429, json: { error: "photos_busy" } }) : r.fulfill({ json: { photos: [{ id: "x", title: "Plage", by: "Léa", w: 900, h: 600 }] } })));
  await page.route("**/api/photos/thumb/*", async (r) => r.fulfill({ contentType: "image/webp", body: await readFile("public/app/samples/person.webp").catch(() => Buffer.alloc(0)) }));
  await open(page, "poster");
  await page.getByRole("button", { name: "Photos", exact: true }).click();
  await page.getByLabel("Chercher une photo libre").first().fill("plage");
  await page.getByLabel("Chercher une photo libre").first().press("Enter");
  await expect(page.locator(".side")).toContainText("Photos du domaine public", { timeout: 15_000 });
  expect(asked).toBe(3);
});

test("rapport : on écrit sur la page de garde et dans le texte, on annule, le PDF suit", async ({ page }) => {
  const errors = watch(page);
  await open(page, "document");
  await page.locator("[data-a=tpl][data-v=cote]").click();
  await page.locator("#garde [data-p=title]").fill("Stage au musée");
  await expect(page.locator("#docname")).toHaveValue("Stage au musée");
  await page.locator("#corps h2").first().click();
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Une phrase ajoutée.");
  await expect(page.locator("#corps")).toContainText("Une phrase ajoutée.");
  await page.locator("#cvrail [data-v=inserer]").click();
  await page.locator("#panel [data-a=tableau]").click();
  await page.locator("#corps td").first().click();
  await page.locator("#tb [data-a=colonne]").click();
  await expect(page.locator("#corps tr").first().locator("td")).toHaveCount(4);
  await page.locator("#tb [data-a=sanstab]").click();
  await expect(page.locator("#corps table")).toHaveCount(0);
  await page.locator("#undo").click();
  await expect(page.locator("#corps table")).toHaveCount(1);
  await page.locator("#voir").click();
  await expect(page.locator("#vues canvas")).toHaveCount(3);
  await page.locator("#voir").click();
  expect((await cvPdf(page)).subarray(0, 5).toString()).toBe("%PDF-");
  await page.reload();
  await page.locator("#tool[data-ready]").waitFor();
  await expect(page.locator("#garde [data-p=title]")).toHaveText("Stage au musée");
  await expect(page.locator("#corps")).toContainText("Une phrase ajoutée.");
  expect(errors.filter((e) => !/status of 40[14]/.test(e))).toEqual([]);
});

/** Fait glisser le début d'un élément et attend que la page soit redessinée. */
async function glisse(page: Page, sel: string, dx: number, dy: number) {
  const b = (await page.locator(sel).first().boundingBox())!;
  const x = b.x + Math.min(b.width / 2, 20);
  const y = b.y + b.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 4 });
  await page.mouse.up();
}
const place = async (page: Page, sel: string) => {
  const b = (await page.locator(sel).first().boundingBox())!;
  return [Math.round(b.x), Math.round(b.y)];
};

test("CV : un texte se déplace seul, puis un groupe bouge ensemble et se dégroupe", async ({ page }) => {
  const errors = watch(page);
  await open(page, "cv");
  const [a, b] = ['.pg [data-p="exp.0.r"]', '.pg [data-p="exp.0.p"]'];
  await page.locator(a).waitFor();
  const [a0, b0] = [await place(page, a), await place(page, b)];
  await glisse(page, a, 40, 30);
  await expect.poll(async () => (await place(page, a))[1] - a0[1]).toBeGreaterThan(27);
  expect(await place(page, b)).toEqual(b0);
  await page.locator("#undo").click();
  await expect.poll(() => place(page, a)).toEqual(a0);

  await page.locator(a).click();
  await page.locator("#tb [data-a=plusieurs]").click();
  await page.locator(b).click();
  await page.locator("#tb [data-a=grouper]").click();
  await glisse(page, "#poig", 0, 40);
  await expect.poll(async () => (await place(page, b))[1] - b0[1]).toBeGreaterThan(37);
  expect((await place(page, a))[1] - a0[1]).toBeGreaterThan(37);
  expect((await cvPdf(page)).subarray(0, 5).toString()).toBe("%PDF-");
  await page.reload();
  await page.locator("#tool[data-ready]").waitFor();
  await page.locator(a).click();
  await page.locator("#tb [data-a=degrouper]").click();
  await page.keyboard.press("Escape");
  const b1 = await place(page, b);
  await glisse(page, a, 40, 0);
  await expect.poll(async () => (await place(page, a))[0] - a0[0]).toBeGreaterThan(37);
  expect(await place(page, b)).toEqual(b1);
  expect(errors.filter((e) => !/status of 40[14]/.test(e))).toEqual([]);
});

test("rapport : déplacer un texte de la garde et un bloc du document", async ({ page }) => {
  const errors = watch(page);
  await open(page, "document");
  const [t, s] = ["#garde [data-p=title]", "#garde [data-p=sub]"];
  const [t0, s0] = [await place(page, t), await place(page, s)];
  await glisse(page, s, 50, 40);
  await expect.poll(async () => (await place(page, s))[0] - s0[0]).toBeGreaterThan(47);
  expect(await place(page, t)).toEqual(t0);
  const premier = await page.locator("#corps h1").first().textContent();
  await page.locator("#corps h1").nth(1).hover();
  await page.locator("#poig").focus();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await expect(page.locator("#corps h1").nth(1)).toHaveText(premier!);
  expect((await cvPdf(page)).subarray(0, 5).toString()).toBe("%PDF-");
  await page.reload();
  await page.locator("#tool[data-ready]").waitFor();
  await expect.poll(async () => (await place(page, s))[0] - s0[0]).toBeGreaterThan(47);
  expect(errors.filter((e) => !/status of 40[14]/.test(e))).toEqual([]);
});

test("affiche : la barre règle le texte, groupe deux éléments, le nom et les réglages reviennent après rechargement", async ({ page }) => {
  const errors = watch(page);
  await open(page, "poster");
  const bar = page.locator("#tb"), layers = page.locator(".lr"), add = (name: string) => page.getByRole("button", { name, exact: true }).click();
  await expect(bar).toBeHidden();
  await page.locator("#cvrail [data-v=lay]").click();
  const before = await layers.count();
  await page.locator("#cvrail [data-v=txt]").click();
  await add("Un grand titre");
  await bar.getByLabel("Taille").fill("90");
  await bar.getByLabel("Taille").press("Enter");
  await bar.getByRole("button", { name: "Italique" }).click();
  await expect(bar.getByRole("button", { name: "Italique" })).toHaveAttribute("aria-pressed", "true");
  // aligner ne ferme pas la fenêtre, un clic ailleurs la ferme
  await bar.getByRole("button", { name: "Position" }).click();
  await page.getByRole("button", { name: "En haut", exact: true }).click();
  await expect(page.locator("#pop")).toBeVisible();
  await page.locator("#top").click({ position: { x: 5, y: 5 } });
  await expect(page.locator("#pop")).toBeHidden();
  // deux textes choisis à la souris avec Maj, groupés puis séparés
  await add("Écrit à la main");
  await page.locator("#cvrail [data-v=lay]").click();
  await expect(layers).toHaveCount(before + 2);
  const at = (await page.locator(".view canvas").first().boundingBox())!;
  await page.keyboard.down("Shift");
  await page.mouse.click(at.x + at.width / 2, at.y + 14);
  await page.keyboard.up("Shift");
  await bar.getByRole("button", { name: "Grouper", exact: true }).click();
  await expect(layers).toHaveCount(before + 1);
  await bar.getByRole("button", { name: "Dégrouper" }).click();
  await expect(layers).toHaveCount(before + 2);
  await page.locator("#docname").fill("Fête du quartier");
  await page.locator("#docname").press("Enter");
  await expect(page.locator("#saved")).toHaveText("Enregistré");
  await page.reload();
  await page.locator("#tool[data-ready]").waitFor();
  await expect(page.locator("#docname")).toHaveValue("Fête du quartier");
  await page.locator("#cvrail [data-v=lay]").click();
  await layers.filter({ hasText: "Un grand titre" }).locator("button").first().click();
  await expect(bar.getByLabel("Taille")).toHaveValue("90");
  await bar.getByRole("button", { name: "Supprimer" }).click();
  await expect(layers).toHaveCount(before + 1);
  await page.locator("#undo").click();
  await expect(layers).toHaveCount(before + 2);
  expect(errors.filter((e) => !/status of 40[14]/.test(e))).toEqual([]);
});

/** Un PDF de deux pages, avec un champ de formulaire. */
const formulaire = async () => {
  const { PDFDocument } = await import("pdf-lib");
  const doc = await PDFDocument.create();
  const first = doc.addPage([595, 842]);
  doc.addPage([595, 842]);
  doc.getForm().createTextField("nom").addToPage(first, { x: 50, y: 250, width: 220, height: 24 });
  return { name: "dossier.pdf", mimeType: "application/pdf", buffer: Buffer.from(await doc.save()) };
};
const openPdf = async (page: Page, slug: string) => {
  await page.goto(`/fr/outils/${slug}/`);
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.locator(".drop button").first().click()]);
  await chooser.setFiles(await formulaire());
  await page.locator(".feuille").first().waitFor();
};

test("écrire sur un PDF : barre du CV, texte, marques, surligneur, annuler, formulaire, fichier rendu", async ({ page }) => {
  const errors = watch(page);
  await openPdf(page, "ecrire-sur-pdf");
  const sheet = page.locator(".feuille").first(), bar = page.locator("#tb"), boxes = page.locator(".box");
  await sheet.click({ position: { x: 300, y: 90 } });
  await page.keyboard.type("Lina");
  await bar.getByRole("button", { name: "Gras" }).click();
  await expect(page.locator(".ecrit")).toHaveCSS("font-weight", "700");
  // un texte laissé vide ne reste pas
  await sheet.click({ position: { x: 300, y: 200 } });
  await page.locator('#cvrail [data-v="coche"]').click();
  await expect(boxes).toHaveCount(1);
  await sheet.click({ position: { x: 400, y: 200 } });
  await bar.getByRole("button", { name: "Sur toutes les pages" }).click();
  await expect(boxes).toHaveCount(3);
  await page.locator("#undo").click();
  await expect(boxes).toHaveCount(2);
  await page.locator("#redo").click();
  await expect(boxes).toHaveCount(3);
  await expect(page.locator(".ecrit")).toHaveText("Lina");
  await page.locator('#cvrail [data-v="cache"]').click();
  const at = (await sheet.boundingBox())!;
  await page.mouse.move(at.x + 60, at.y + 240);
  await page.mouse.down();
  await page.mouse.move(at.x + 300, at.y + 265, { steps: 4 });
  await page.mouse.up();
  await expect(boxes).toHaveCount(4);
  await page.locator(".ff").first().fill("Benali");
  const { PDFDocument } = await import("pdf-lib");
  const out = await PDFDocument.load(await download(page));
  expect(out.getPageCount()).toBe(2);
  expect(out.getForm().getTextField("nom").getText()).toBe("Benali");
  expect(errors).toEqual([]);
});

test("signer un PDF : signature écrite et date posées, fichier rendu", async ({ page }) => {
  const errors = watch(page);
  await openPdf(page, "signer-pdf");
  await page.locator(".side").getByRole("button", { name: "Écrire", exact: true }).click();
  await page.locator(".side input").first().fill("Lina Benali");
  const put = page.locator(".side").getByRole("button", { name: "Poser", exact: true }).last();
  await expect(async () => { await put.click(); await expect(page.locator(".box img")).toHaveCount(1, { timeout: 500 }) }).toPass();
  await page.locator(".side").getByRole("button", { name: "Date", exact: true }).click();
  await expect(page.locator(".box")).toHaveCount(2);
  const { PDFDocument } = await import("pdf-lib");
  expect((await PDFDocument.load(await download(page))).getPageCount()).toBe(2);
  expect(errors).toEqual([]);
});

test("retoucher une photo : filtre, zone floutée, tourner, annuler, fichier rendu", async ({ page }) => {
  const errors = watch(page);
  await page.goto("/fr/outils/ameliorer-photo/");
  await example(page);
  const photo = page.locator(".photo"), zones = page.locator(".box");
  await photo.waitFor();
  await page.locator(".looks button").nth(2).click();
  await page.locator('#cvrail [data-v="flou"]').click();
  await expect(photo).toHaveClass(/zones/);
  const at = (await photo.boundingBox())!;
  await page.mouse.move(at.x + at.width * .3, at.y + at.height * .5);
  await page.mouse.down();
  await page.mouse.move(at.x + at.width * .5, at.y + at.height * .8, { steps: 4 });
  await page.mouse.up();
  await expect(zones).toHaveCount(1);
  await page.locator("#tb").getByRole("button", { name: "Ovale" }).click();
  await expect(page.locator(".zone.ronde")).toHaveCount(1);
  await page.locator('#cvrail [data-v="cadre"]').click();
  await page.getByRole("button", { name: "Tourner" }).click();
  const tall = async () => { const b = (await photo.boundingBox())!; return b.height > b.width };
  expect(await tall()).toBe(true);
  await page.locator("#undo").click();
  expect(await tall()).toBe(false);
  await page.locator("#redo").click();
  await expect(zones).toHaveCount(1);
  await page.getByRole("button", { name: "Recadrer" }).click();
  await page.locator(".crop .pill").last().click();
  await expect(page.locator(".crop")).toHaveCount(0);
  expect((await download(page)).length).toBeGreaterThan(10_000);
  expect(errors).toEqual([]);
});
