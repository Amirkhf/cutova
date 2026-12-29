/**
 * Comptes, enregistrement en ligne et partage, avec le vrai serveur local (wrangler, D1, R2) :
 *   npm run build && npx playwright test --config playwright.auth.config.ts cloud
 * Les personnes sont ajoutées directement dans la base locale : aucun e-mail ne part.
 */
import { expect, test, type Browser, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { createHash, randomBytes, randomUUID } from "node:crypto";

const BASE = "http://localhost:8788";
const sql = (command: string) => execFileSync("npx", ["wrangler", "d1", "execute", "cutova-stats", "--local", "--command", command], { stdio: "ignore" });

/** Ouvre un navigateur déjà connecté. */
async function person(browser: Browser, name: string, plus = false): Promise<Page> {
  const id = randomUUID();
  const token = randomBytes(32).toString("base64url");
  const now = Date.now();
  sql(`INSERT INTO users (id, email, name, created_at, updated_at) VALUES ('${id}', '${id}@test.fr', '${name}', ${now}, ${now});
    INSERT INTO sessions (id, user_id, token_hash, created_at, expires_at, last_seen_at) VALUES ('${randomUUID()}', '${id}', '${createHash("sha256").update(token).digest("hex")}', ${now}, ${now + 1e9}, ${now});
    ${plus ? `INSERT INTO subscriptions VALUES ('${id}', 'cus_test', 'sub_${id}', 'active', ${now + 1e9}, ${now});` : ""}`);
  const context = await browser.newContext({ permissions: ["clipboard-read", "clipboard-write"] });
  await context.addCookies([{ name: "__Host-session", value: token, domain: "localhost", path: "/", secure: true, httpOnly: true, sameSite: "Lax" }]);
  return context.newPage();
}
const share = async (page: Page, role: "view" | "edit") => {
  await page.getByRole("button", { name: "Partager", exact: true }).click();
  await page.getByLabel("Droit", { exact: true }).selectOption(role);
  await page.getByRole("button", { name: "Créer le lien" }).click();
  const link = await page.getByLabel("Lien de partage").inputValue();
  await page.getByRole("button", { name: "Fermer", exact: true }).click();
  return link;
};

test("rapport de stage : partagé, commenté, modifié à deux", async ({ browser }) => {
  test.setTimeout(120_000);
  const lea = await person(browser, "Léa");
  await lea.goto(`${BASE}/classic/fr/outils/rapport-document/?template=stage`);
  await expect(lea.locator(".dc-plan button")).not.toHaveCount(0);
  const link = await share(lea, "edit");
  expect(link).toContain("#s=");
  await expect(lea).toHaveURL(/\?p=/);

  // Sans compte : lecture seule.
  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto(link);
  await expect(visitor.locator(".dc-text")).toContainText("Remerciements");
  await expect(visitor.locator(".cl-banner")).toContainText("Projet de Léa, en lecture.");
  await expect(visitor.locator(".dc-text")).toHaveAttribute("contenteditable", "false");

  // Compte gratuit : lire et commenter, pas modifier.
  const paul = await person(browser, "Paul");
  await paul.goto(link);
  await expect(paul.getByRole("button", { name: "Modifier ce projet" })).toBeVisible();
  await paul.getByRole("button", { name: "Modifier ce projet" }).click();
  await expect(paul.getByRole("dialog", { name: "Pass Cutova" })).toBeVisible();
  await paul.getByRole("button", { name: "Fermer", exact: true }).click();
  await paul.getByRole("button", { name: "Partager", exact: true }).click();
  await paul.getByLabel("Commentaire", { exact: true }).fill("Très clair. Ajoutez une photo <b>ici</b>.");
  await paul.getByRole("button", { name: "Envoyer" }).click();
  await expect(paul.locator(".cl-talk")).toContainText("<b>ici</b>");

  // Avec Cutova Plus : modifier, et Léa voit le changement arriver.
  const nadia = await person(browser, "Nadia", true);
  await nadia.goto(link);
  await expect(nadia.locator(".dc-text")).toHaveAttribute("contenteditable", "true", { timeout: 30_000 });
  await nadia.locator(".dc-text h1").first().click();
  await nadia.keyboard.press("End");
  await nadia.keyboard.type(" (relu par Nadia)");
  await expect(lea.locator(".dc-text")).toContainText("(relu par Nadia)", { timeout: 15_000 });
  await expect(lea.locator(".cl-banner")).toContainText("Nadia modifie en ce moment");
  await expect(visitor.locator(".dc-text")).toContainText("(relu par Nadia)", { timeout: 15_000 });

  // Léa arrête le partage : l'accès de Nadia s'arrête.
  await lea.getByRole("button", { name: "Partager", exact: true }).click();
  await expect(lea.locator(".cl-talk")).toContainText("Paul");
  await lea.locator(".cl-list").first().getByRole("button", { name: "Arrêter" }).click();
  await lea.getByRole("button", { name: "Fermer", exact: true }).click();
  await expect(nadia.locator(".cl-banner")).toContainText("a été arrêté", { timeout: 15_000 });
});

test("CV et design gardés dans le compte, retrouvés puis supprimés", async ({ browser }) => {
  test.setTimeout(90_000);
  const page = await person(browser, "Amir");
  await page.goto(`${BASE}/classic/fr/outils/creer-cv/`);
  await page.locator(".cv-start .cv-model").nth(2).click();
  await page.getByLabel("Prénom").fill("Amir");
  await page.getByRole("button", { name: "Enregistrer en ligne" }).click();
  await expect(page.getByRole("button", { name: "Enregistré en ligne" })).toBeVisible();
  await page.getByLabel("Nom", { exact: true }).fill("Essai");
  await expect(page.getByRole("button", { name: "Enregistré en ligne" })).toBeVisible({ timeout: 10_000 });

  await page.goto(`${BASE}/classic/fr/outils/creer-affiche/`);
  await page.locator(".dz[data-ready]").waitFor();
  await page.getByLabel("Nom du projet").fill("Ma grande affiche");
  await page.getByLabel("Nom du projet").press("Enter");
  await page.getByRole("button", { name: "Enregistrer en ligne" }).click();
  await expect(page.getByRole("button", { name: "Enregistré en ligne" })).toBeVisible();

  await page.goto(`${BASE}/fr/compte/`);
  await expect(page.locator(".ac-projects li")).toHaveCount(2);
  await page.getByRole("link", { name: /CV Amir Essai/ }).click();
  await expect(page.getByLabel("Nom", { exact: true })).toHaveValue("Essai");
  await page.goto(`${BASE}/fr/compte/`);
  await page.getByRole("link", { name: /Ma grande affiche/ }).click();
  await expect(page.getByLabel("Nom du projet")).toHaveValue("Ma grande affiche");

  await page.goto(`${BASE}/fr/compte/`);
  page.on("dialog", (d) => void d.accept());
  await page.locator(".ac-projects li").first().getByRole("button").click();
  await expect(page.locator(".ac-projects li")).toHaveCount(1);
  await page.getByRole("button", { name: "Mes données" }).click();
  await page.getByRole("button", { name: "Supprimer mon compte" }).click();
  await page.getByRole("button", { name: "Tout supprimer" }).click();
  await page.waitForURL(/\/fr\/$/);
  await page.goto(`${BASE}/fr/compte/`);
  await expect(page.getByLabel("E-mail", { exact: true })).toBeVisible();
});

test("compte : créer, se déconnecter, se tromper, se reconnecter, puis mot de passe oublié", async ({ page }) => {
  test.setTimeout(90_000);
  const email = `${randomUUID()}@test.fr`;
  const bodies: string[] = [];
  page.on("request", (r) => r.url().endsWith("/auth/password") && bodies.push(r.postData() ?? ""));
  const field = (label: RegExp) => page.getByLabel(label);
  const note = page.locator(".cl-form .cl-note").first();
  await page.goto(`${BASE}/fr/compte/`);
  await field(/^E-mail/).fill(email);
  await field(/mot de passe/i).fill("12345678");
  await page.getByRole("button", { name: "Créer mon compte" }).click();
  await expect(note).toContainText("trop facile");
  await field(/mot de passe/i).fill("tramway citron bleu");
  await page.getByRole("button", { name: "Créer mon compte" }).click();
  const code = await page.locator(".cl-code").textContent();
  await page.getByRole("button", { name: "Continuer" }).click();
  // Le Pass est présenté une fois, à la création.
  await page.getByRole("button", { name: "Plus tard" }).click();
  await expect(page.getByText(email)).toBeVisible();

  await page.getByRole("button", { name: "Se déconnecter" }).click();
  await expect(page).toHaveURL(`${BASE}/fr/`);
  await page.goto(`${BASE}/fr/compte/`);
  await page.getByRole("button", { name: "Se connecter", exact: true }).click();
  await field(/^E-mail/).fill(email);
  await field(/^Mot de passe/).fill("mauvais mot de passe");
  await page.getByRole("button", { name: "Me connecter" }).click();
  await expect(note).toContainText("incorrect");
  await field(/^Mot de passe/).fill("tramway citron bleu");
  await page.getByRole("button", { name: "Me connecter" }).click();
  await expect(page.getByText(email)).toBeVisible();

  await page.getByRole("button", { name: "Se déconnecter" }).click();
  await expect(page).toHaveURL(`${BASE}/fr/`);
  await page.goto(`${BASE}/fr/compte/`);
  await page.getByRole("button", { name: "Se connecter", exact: true }).click();
  await page.getByRole("button", { name: "Mot de passe oublié" }).click();
  await field(/^E-mail/).fill(email);
  await field(/^Code de secours/).fill(code!);
  await field(/mot de passe/i).fill("nuage guitare orange");
  await page.getByRole("button", { name: "Changer mon mot de passe" }).click();
  await expect(page.locator(".cl-code")).not.toHaveText(code!);
  await page.getByRole("button", { name: "Continuer" }).click();
  await expect(page.getByText(email)).toBeVisible();
  // Le mot de passe ne quitte jamais le navigateur.
  expect(bodies.length).toBeGreaterThan(3);
  expect(bodies.join()).not.toMatch(/tramway|guitare|12345678/);
});

test("réglages du compte : sombre et anglais choisis, gardés sur tout le site, puis retour au clair et au français", async ({ browser }) => {
  const page = await person(browser, "Zoé");
  await page.goto(`${BASE}/fr/compte/`);
  await page.getByRole("button", { name: "Réglages" }).click();
  const html = page.locator("html");
  await expect(html).toHaveAttribute("data-theme", "light");
  await expect(page.getByRole("button", { name: "Clair" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Sombre" }).click();
  await expect(html).toHaveAttribute("data-theme", "dark");
  await expect(page.getByRole("button", { name: "Sombre" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "English" }).click();
  await page.waitForURL(/\/account\//);
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
  await expect(html).toHaveAttribute("data-theme", "dark");
  await page.goto("about:blank");
  await page.goto(`${BASE}/`);
  await page.waitForTimeout(500);
  await expect(page).toHaveURL(`${BASE}/`);
  await page.goto(`${BASE}/account/?vue=reglages`);
  await page.getByRole("button", { name: "Light" }).click();
  await page.getByRole("button", { name: "Français" }).click();
  await page.waitForURL(/\/fr\/compte\//);
  await expect(html).toHaveAttribute("data-theme", "light");
  await page.goto("about:blank");
  await page.goto(`${BASE}/`);
  await expect(page).toHaveURL(`${BASE}/fr/`);
});

test("compte, e-mails ouverts : lien reçu pour un oubli, adresse confirmée, mot de passe changé", async ({ page }) => {
  test.setTimeout(90_000);
  const id = randomUUID(), email = `${id}@test.fr`;
  // Aucun e-mail ne part : la page croit les envois ouverts, et le lien est posé directement en base.
  await page.route("**/api/auth/password", async (route) => {
    if (route.request().method() === "GET") return route.fulfill({ json: { mail: true } });
    return route.request().postData()!.includes('"forgot"') ? route.fulfill({ json: { ok: true } }) : route.continue();
  });
  await page.route("**/api/auth/me", async (route) => { const res = await route.fetch(); return route.fulfill({ response: res, json: { ...(await res.json()), ...(res.ok() ? { mail: true } : {}) } }); });
  const mailed = (use: string) => { const raw = randomBytes(32).toString("base64url"); sql(`INSERT INTO magic_tokens (id, email, token_hash, created_at, expires_at) VALUES ('${randomUUID()}', '${email}', '${createHash("sha256").update(`${use}|${raw}`).digest("hex")}', ${Date.now()}, ${Date.now() + 6e5})`); return `#t=${raw}&e=${encodeURIComponent(email)}`; };

  await page.goto(`${BASE}/fr/compte/?mode=signup`);
  await page.getByLabel("E-mail", { exact: true }).fill(email);
  await page.getByLabel("Mot de passe", { exact: true }).fill("tramway citron bleu");
  await expect(page.locator(".cl-meter")).toContainText("Solide");
  await page.getByRole("button", { name: "Créer mon compte" }).click();
  await expect(page.getByRole("heading", { name: "Une dernière chose" })).toBeVisible();
  await page.getByRole("button", { name: "Continuer" }).click();
  // Le Pass est présenté une fois, à la création.
  await page.getByRole("button", { name: "Plus tard" }).click();
  await page.getByRole("button", { name: "Profil et connexion" }).click();
  await expect(page.getByText("à confirmer")).toBeVisible();
  const me = await page.evaluate(async () => (await (await fetch("/api/auth/me")).json()).id as string);
  await page.goto(`${BASE}/fr/`);
  await page.goto(`${BASE}/fr/compte/?mode=confirm${mailed(`confirm:${me}`)}`);
  await expect(page.getByText("Votre adresse est confirmée.")).toBeVisible();
  await expect(page).toHaveURL(`${BASE}/fr/compte/`);

  // Changer de mot de passe depuis la page.
  await page.getByRole("button", { name: "Profil et connexion" }).click();
  await page.getByRole("button", { name: "Changer de mot de passe" }).click();
  await page.getByLabel("Mot de passe actuel").fill("pas le bon");
  await page.getByLabel("Nouveau mot de passe").fill("nuage guitare orange");
  await page.getByRole("button", { name: "Changer", exact: true }).click();
  await expect(page.getByText("n'est pas le bon")).toBeVisible();
  await page.getByLabel("Mot de passe actuel").fill("tramway citron bleu");
  await page.getByRole("button", { name: "Changer", exact: true }).click();
  await expect(page.getByText("Mot de passe changé.")).toBeVisible();

  // Oubli : demander le lien, l'ouvrir, choisir un nouveau mot de passe.
  await page.getByRole("button", { name: "Se déconnecter" }).click();
  await page.waitForURL(`${BASE}/fr/`);
  await page.goto(`${BASE}/fr/compte/?mode=login`);
  await page.getByLabel("E-mail", { exact: true }).fill(email);
  await page.getByRole("button", { name: "Mot de passe oublié" }).click();
  await page.getByRole("button", { name: "Recevoir le lien" }).click();
  await expect(page.getByRole("heading", { name: "Regardez vos e-mails" })).toBeVisible();
  await page.goto(`${BASE}/fr/`);
  await page.goto(`${BASE}/fr/compte/?mode=reset${mailed("reset")}`);
  await expect(page.getByLabel("E-mail", { exact: true })).toHaveValue(email);
  expect(page.url()).not.toContain("#t=");
  await page.getByLabel("Nouveau mot de passe").fill("lampe forêt violon");
  await page.getByRole("button", { name: "Changer mon mot de passe" }).click();
  await expect(page.getByText(email)).toBeVisible();
});

/* ── Outils actuels du site ─────────────────────────────────────────────── */
const saved = (page: Page) => expect(page.getByRole("button", { name: "Enregistré en ligne" })).toBeVisible({ timeout: 15_000 });
const ready = (page: Page) => expect(page.locator("#tool[data-ready]")).toBeVisible({ timeout: 30_000 });

test("CV actuel : enregistré, partagé en lecture, repris depuis le compte", async ({ browser }) => {
  test.setTimeout(90_000);
  const lea = await person(browser, "Léa");
  await lea.goto(`${BASE}/fr/outils/creer-cv/`);
  await ready(lea);
  await lea.locator("#cvrail [data-v=infos]").click();
  await lea.getByLabel("Prénom et nom").fill("Inès Morel");
  await lea.getByRole("button", { name: "Enregistrer en ligne" }).click();
  await saved(lea);
  await expect(lea).toHaveURL(/\?online=/);
  await lea.getByLabel("Ville", { exact: true }).fill("Nantes");
  await saved(lea);
  const link = await share(lea, "view");
  expect(link).toContain("#n=");

  // Sans compte : on voit, on ne change rien.
  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto(link);
  await ready(visitor);
  await expect(visitor.locator(".cl-banner")).toContainText("Projet de Léa, en lecture.");
  await expect(visitor.locator("#hold")).toHaveAttribute("inert", "");
  await expect(visitor.getByLabel("Prénom et nom")).toBeHidden();
  // Le brouillon de la personne qui regarde n'est pas remplacé.
  expect(await visitor.evaluate(() => localStorage.getItem("cutova-draft-resume-builder"))).toBeNull();

  await lea.goto(`${BASE}/fr/compte/`);
  await lea.getByRole("link", { name: /CV Inès Morel/ }).click();
  await ready(lea);
  await lea.locator("#cvrail [data-v=infos]").click();
  await expect(lea.getByLabel("Prénom et nom")).toHaveValue("Inès Morel");
  await expect(lea.getByLabel("Ville", { exact: true })).toHaveValue("Nantes");

  // Le Labo de l'accueil le montre aussi.
  await lea.goto(`${BASE}/fr/`);
  await expect(lea.locator("#view")).toContainText("CV Inès Morel");
  await expect(lea.locator("#view a", { hasText: "Reprendre" })).toHaveAttribute("href", /\?online=/);
});

test("lettre et facture : enregistrées en ligne avec leur modèle, vues par lien sans pouvoir changer", async ({ browser }) => {
  test.setTimeout(90_000);
  const lea = await person(browser, "Léa");
  for (const [slug, tpl, path, text] of [["lettre-de-motivation", "rivage", "subj", "Stage de mars"], ["facture-devis", "azur", "rows.0.d", "Pose de carrelage"]]) {
    await lea.goto(`${BASE}/fr/outils/${slug}/`);
    await ready(lea);
    await lea.locator(`[data-a=tpl][data-v=${tpl}]`).click();
    await lea.locator(`#sheet [data-p="${path}"]`).fill(text);
    await lea.getByRole("button", { name: "Enregistrer en ligne" }).click();
    await saved(lea);
    const visitor = await (await browser.newContext()).newPage();
    await visitor.goto(await share(lea, "view"));
    await ready(visitor);
    await expect(visitor.locator(`#sheet [data-p="${path}"]`)).toHaveText(text);
    await expect(visitor.locator("#sheet .bg1 rect").first()).toHaveAttribute("fill", tpl === "rivage" ? "#123a63" : "#2545f0");
    await expect(visitor.locator("#hold")).toHaveAttribute("inert", "");
    await visitor.context().close();
  }
});

test("rapport : page de garde et texte enregistrés en ligne, vus par lien sans pouvoir changer", async ({ browser }) => {
  test.setTimeout(90_000);
  const lea = await person(browser, "Léa");
  await lea.goto(`${BASE}/fr/outils/rapport-document/`);
  await ready(lea);
  await lea.locator("[data-a=tpl][data-v=biais]").click();
  await lea.locator("#garde [data-p=title]").fill("Stage au musée");
  await lea.locator("#corps p").first().fill("Trois mois à l'accueil.");
  await lea.getByRole("button", { name: "Enregistrer en ligne" }).click();
  await saved(lea);
  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto(await share(lea, "view"));
  await ready(visitor);
  await expect(visitor.locator("#garde [data-p=title]")).toHaveText("Stage au musée");
  await expect(visitor.locator("#corps p").first()).toHaveText("Trois mois à l'accueil.");
  await expect(visitor.locator("#hold")).toHaveAttribute("inert", "");
  await expect(visitor.locator("#tb")).toBeHidden();
});

test("design actuel : enregistré puis rouvert à l'identique", async ({ browser }) => {
  test.setTimeout(90_000);
  const page = await person(browser, "Paul");
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${BASE}/fr/outils/creer-affiche/`);
  await ready(page);
  await page.getByRole("button", { name: "Enregistrer en ligne" }).click();
  await saved(page);
  const content = async () => page.evaluate(async () => (await fetch(`/api/projects/${new URLSearchParams(location.search).get("online")}/content`)).text());
  const before = await content();
  expect(before.length).toBeGreaterThan(500);
  await page.reload();
  await ready(page);
  await saved(page);
  await page.waitForTimeout(3000);
  expect(await content()).toBe(before);
  // vu par lien : la création s'affiche, sans outils ni barre de réglages, et rien ne bouge
  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto(await share(page, "view"));
  await ready(visitor);
  await expect(visitor.locator(".cl-banner")).toBeVisible();
  await expect(visitor.locator("#cvrail")).toBeHidden();
  const box = (await visitor.locator("#cv .view canvas").first().boundingBox())!;
  await visitor.mouse.click(box.x + box.width * .4, box.y + box.height * .33);
  await expect(visitor.locator("#tb")).toBeHidden();
  await expect(visitor.locator("#dl")).toBeEnabled();
  expect(errors).toEqual([]);
});

test("lien arrêté ou inventé : message clair", async ({ page }) => {
  await page.goto(`${BASE}/fr/outils/creer-cv/#n=${"a".repeat(43)}`);
  await expect(page.locator(".cl-banner")).toContainText("n'existe plus");
  await page.getByRole("button", { name: "Commencer un nouveau document" }).click();
  await expect(page.getByRole("button", { name: "Modèles" })).toBeVisible({ timeout: 20_000 });
});
