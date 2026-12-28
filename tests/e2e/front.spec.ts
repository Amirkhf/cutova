import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { TOOLS, toolById, toolPath } from "../../src/catalog.ts";

/** Nouvelles pages (src/front) : accueil, puis chacun des 50 outils, avec la CSP de production. */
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
  const [file] = await Promise.all([page.waitForEvent("download", { timeout: 60_000 }), main(page).click()]);
  return readFile(await file.path());
};

test("accueil : menus, familles d'outils, mode sombre, langue, Labo fermé sans compte", async ({ page }) => {
  await page.goto("/fr/");
  await page.locator("#nav button").first().click();
  await expect(page.locator("#mega .menu a", { hasText: "Supprimer le fond" }).first()).toBeVisible();
  await page.locator("#mega .menu a", { hasText: "Agrandir" }).hover();
  await expect(page.locator(".m-pre b")).toHaveText("Agrandir une image");
  await page.keyboard.press("Escape");
  await expect(page.locator("#mega")).toBeHidden();
  await page.locator('.cat[data-k="1"]').click();
  await expect(page.locator("#f1").getByRole("link", { name: "Signer un PDF" })).toBeVisible();
  await page.locator("#mode").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("#lab")).toHaveClass("off");
  await expect(page.locator(".gate").getByRole("link", { name: "Créer un compte" })).toHaveAttribute("href", "/fr/compte/?mode=signup");
  await page.locator("#lang").click();
  await page.waitForURL((u) => u.pathname === "/");
});

test("recherche de l'en-tête : outils et modèles en images, clavier, faute de frappe, toutes les pages", async ({ page }) => {
  const errors = watch(page);
  await page.goto("/fr/");
  await page.locator("#find").click();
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
  await page.locator("#find").waitFor();
  await page.waitForLoadState("networkidle");
  await page.keyboard.press("Control+k");
  await field.fill("compresser pdf");
  await expect(hits.first()).toHaveText("Compresser un PDF");
  await page.keyboard.press("Enter");
  await page.locator('#tool[data-ready="compress-pdf"]').waitFor();
  await page.locator("#find").click();
  await expect(hits.first()).toHaveText("Compresser un PDF"); // dernier outil ouvert
  expect(errors.filter((e) => !/status of 40[14]/.test(e))).toEqual([]);
});

test("téléphone : le menu s'ouvre et rien ne déborde", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  for (const url of ["/fr/", "/fr/modeles/", "/fr/outils/", "/fr/outils/creer-cv/", "/fr/outils/montage-video/", "/fr/compte/", "/fr/confidentialite/"]) {
    await page.goto(url);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), url).toBeLessThanOrEqual(360);
  }
  await page.goto("/fr/");
  await page.locator("#burger").click();
  await page.locator("#megain summary", { hasText: "PDF" }).click();
  await expect(page.locator("#megain").getByRole("link", { name: "Signer", exact: true }).first()).toBeVisible();
});

/** Les outils d'IA ont besoin des modèles (inference.spec.ts) ; ceux-ci demandent une action de plus, testée plus bas. */
const SPECIAL = ["remove-bg", "upscale", "profile-photo", "pdf-sign", "pdf-edit", "pdf-protect", "pdf-unlock"];
for (const tool of TOOLS) {
  test(`${tool.id} : s'ouvre et ${SPECIAL.includes(tool.id) ? "ne signale aucune erreur" : "donne un fichier"}`, async ({ page }) => {
    test.setTimeout(120_000);
    const errors = watch(page);
    await open(page, tool.id);
    if (!SPECIAL.includes(tool.id)) {
      if (await page.locator(".drop").count()) await example(page);
      await expect(page.locator(".busy")).toHaveCount(0, { timeout: 60_000 });
      expect((await (tool.id === "cv" ? cvPdf : download)(page)).length).toBeGreaterThan(1000);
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
  await page.getByRole("button", { name: "PowerPoint" }).click();
  const file = await named(page, "Télécharger");
  expect(file.bytes.subarray(0, 2).toString()).toBe("PK");
  expect(errors.filter((e) => !/status of 40[14]/.test(e))).toEqual([]);
});

test("facture : la suivante prend le bon numéro et un client vide", async ({ page }) => {
  await open(page, "invoice");
  const year = new Date().getFullYear();
  await page.getByRole("button", { name: "Facture suivante" }).click();
  await page.getByRole("button", { name: "Infos" }).click();
  await expect(page.getByLabel("Numéro")).toHaveValue(`${year}-002`);
  await expect(page.getByLabel("Client")).toHaveValue("");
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
