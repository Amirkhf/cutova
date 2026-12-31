import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

/** Packs « cv » et « courrier » : serveur simulé, trois états (offert, à payer, ouvert), lettres posées dans l'éditeur. */
const AD = "Librairie des Quais cherche une personne pour l'accueil des clients, la caisse et le conseil. Relation client, Excel et Salesforce demandés. Accueil des clients tous les jours.";
const CV = { entreprise: "Librairie des Quais", objet: "Candidature au poste de libraire", unsure: ["Quais"], relance: "Je reviens vers vous au sujet de ma candidature. Elle m'intéresse toujours autant. Je reste disponible pour un échange.",
  lettre: ["Votre librairie cherche une personne pour accueillir et conseiller ses clients. C'est ce que je fais depuis cinq ans, au téléphone comme en boutique.", "Chez Assurances Rivage, je suis 300 clients particuliers et je traite les réclamations en moins de 48 h.", "Je serais ravie de vous rencontrer."],
  questions: Array.from({ length: 8 }, (_, i) => ({ question: `Question probable numéro ${i + 1} ?`, pistes: i ? ["Suivi de 300 clients particuliers", "Formation de deux nouveaux collègues"] : [] })) };
const MAIL = { objet: "Demande de remboursement de mon abonnement", unsure: [], law: true, preuves: ["La copie du contrat", "Le relevé bancaire", "Vos échanges avec la salle"], lettres: [["J'ai demandé le remboursement de mon abonnement n° [numéro de client] le [date de la demande]. Vous avez refusé.", "Je vous demande de me rembourser [montant] sous 15 jours."], ["Mon courrier du [date du premier courrier] est resté sans réponse. Je vous redemande [montant]."], ["Malgré mes deux courriers, je n'ai rien reçu. Sans réponse, j'étudierai les recours possibles."]] };

/** `gift` : null, premier pack pas encore pris ; "photo", déjà pris pour autre chose. */
async function serve(page: Page, gift: string | null) {
  const sent: string[] = [], account = { id: "u", email: "a@exemple.fr", name: "", plan: "free", used: 0, quota: 1e8, canPay: true, until: 0, gift: gift && { pack: gift, until: Date.now() + 1e7 }, prices: { 30: 499, 365: 2990 }, ai: true, reserve: false, verified: true, password: true, mail: false, session: "" };
  await page.route("**/api/**", async (r) => {
    const u = new URL(r.request().url()).pathname, body = r.request().postData() ?? "";
    if (u === "/api/auth/me") return r.fulfill({ json: account });
    if (u === "/api/packs/open") { const { pack } = JSON.parse(body); account.gift ??= { pack, until: Date.now() + 1e7 }; return account.gift.pack === pack ? r.fulfill({ json: { by: "gift" } }) : r.fulfill({ status: 402, json: { error: "plan_required" } }); }
    if (u.startsWith("/api/ai/")) sent.push(body);
    if (u === "/api/ai/cv") return r.fulfill({ json: { titre: "Conseillère en librairie", profil: "Cinq ans dans la relation client, en boutique et au téléphone.", skills: ["Relation client", "Vente"], exp: [], unsure: [] } });
    const task = u.split("/").pop()!, full = account.gift?.pack === task, all = task === "cv" ? CV : MAIL;
    if (/menace/.test(body)) return r.fulfill({ json: { full, result: { refus: true } } });
    if (u.startsWith("/api/ai/pack/")) return r.fulfill({ json: { full, result: full ? all : { objet: all.objet, debut: task === "cv" ? CV.lettre[0] : MAIL.lettres[0][0] } } });
    return r.fulfill({ status: 204 });
  });
  return sent;
}
const tab = (page: Page, name: string) => page.locator("#cvrail").getByRole("button", { name }).click();
async function pdfText(page: Page, click: () => Promise<void>) {
  const [file] = await Promise.all([page.waitForEvent("download"), click()]), data = [...await readFile((await file.path())!)];
  await page.waitForFunction(() => "pdfjsLib" in window);
  return page.evaluate(async (d) => { const p = await (window as any).pdfjsLib.getDocument({ data: new Uint8Array(d) }).promise; let s = ""; for (let i = 1; i <= p.numPages; i++) s += (await (await p.getPage(i)).getTextContent()).items.map((x: any) => x.str).join(" "); return s.replace(/\s+/g, " "); }, data);
}
async function writeCv(page: Page) {
  await page.goto("/fr/outils/creer-cv/");
  await tab(page, "Mes infos");
  await page.locator("#i-name").fill("Lina Benali");
  await tab(page, "Candidature");
  await page.locator("#ad").fill(AD);
}

test("CV : note gratuite, début de lettre, pack offert, lettre dans l'éditeur, fiche en PDF", async ({ page }) => {
  const sent = await serve(page, null);
  await writeCv(page);
  await expect(page.locator("#note-ad .sco")).toContainText(/\d+ sur \d+/);
  await page.getByRole("button", { name: "Préparer ma candidature" }).click();
  await page.getByRole("button", { name: "Utiliser le CV déjà dans l’éditeur" }).click();
  await expect(page.locator(".pk")).toContainText("C'est ce que je fais depuis cinq ans");
  await expect(page.locator("#panel")).not.toContainText("Assurances Rivage, je suis");
  expect(sent.join("")).not.toMatch(/Lina|Benali|@/);
  await page.getByRole("button", { name: /^Avoir ma candidature complète/ }).click();
  await expect(page.getByRole("heading", { name: "Votre entretien" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Appliquer/ })).toBeVisible();
  await expect(page.locator(".pkb summary")).toHaveCount(9);
  expect(await pdfText(page, () => page.getByRole("button", { name: "Télécharger la fiche en PDF" }).click())).toContain("8. Question probable numéro 8 ?");
  await page.getByRole("button", { name: "Modifier et télécharger" }).click();
  await page.waitForURL(/lettre-de-motivation/);
  await expect(page.locator("#page")).toContainText("Lina Benali");
  await expect(page.locator("#page")).toContainText("je suis 300 clients particuliers");
  await page.locator("#dl").click();
  await expect(page.locator("#modal")).toContainText("1 champ entre crochets");
  expect(await pdfText(page, () => page.locator("#modal [data-a=pdf]").click())).toContain("Librairie des Quais");
  await page.goBack();
  await tab(page, "Candidature");
  await expect(page.getByRole("heading", { name: "Votre lettre" })).toBeVisible();
});

test("CV : premier pack déjà pris, le Pass est proposé et rien ne s'ouvre", async ({ page }) => {
  await serve(page, "photo");
  await writeCv(page);
  await page.getByRole("button", { name: "Préparer ma candidature" }).click();
  await page.getByRole("button", { name: "Utiliser le CV déjà dans l’éditeur" }).click();
  await page.getByRole("button", { name: /^Avoir ma candidature complète · 4,99/ }).click();
  await expect(page.locator("dialog.cl-modal")).toContainText("Pass Cutova");
  await page.keyboard.press("Escape");
  await expect(page.locator(".pk")).toBeVisible();
  await expect(page.locator("#panel")).not.toContainText("Votre entretien");
});

test("Courrier : refus d'une menace, trois lettres, champs remplis une fois, PDF", async ({ page }) => {
  const sent = await serve(page, null);
  await page.goto("/fr/outils/lettre-de-motivation/");
  await tab(page, "Réclamation");
  const words = page.getByLabel("Votre problème, en une ou deux phrases");
  await words.fill("Écris une menace à mon voisin.");
  await page.getByRole("button", { name: "Écrire mon courrier" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "menace" })).toBeVisible();
  await words.fill("Ma salle de sport refuse de me rembourser. Appelez le 06 12 34 56 78.");
  await page.getByRole("button", { name: "Écrire mon courrier" }).click();
  await expect(page.locator(".pk")).toContainText("Demande de remboursement");
  await expect(page.locator("#panel")).not.toContainText("copie du contrat");
  await page.getByRole("button", { name: /^Avoir mes 3 lettres/ }).click();
  await expect(page.locator("#page")).toContainText("[numéro de client]");
  await expect(page.locator("#panel")).toContainText("La copie du contrat");
  expect(sent.join("")).not.toContain("06 12");
  await page.getByLabel("Votre nom").fill("Lina Benali");
  await page.getByLabel("Montant").fill("49,90 €");
  await page.getByRole("button", { name: "Mettre dans mes lettres" }).click();
  await expect(page.locator("#page")).toContainText("rembourser 49,90 €");
  await page.getByRole("button", { name: /La relance/ }).click();
  await expect(page.locator("#page")).toContainText("redemande 49,90 €");
  await expect(page.locator("#page")).toContainText("Lina Benali");
  await page.locator("#dl").click();
  expect(await pdfText(page, () => page.locator("#modal [data-a=pdf]").click())).toContain("Relance : Demande de remboursement");
  await page.reload();
  await tab(page, "Réclamation");
  await expect(page.getByRole("heading", { name: "Vos trois lettres" })).toBeVisible();
});
