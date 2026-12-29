import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { PDFArray, PDFDict, PDFDocument, PDFName, type PDFRef } from "pdf-lib";

/** Pack Dossier : les pièces sont rangées, ce qui manque est dit, aucun fichier ni aucune page ne se perd, et rien ne part de l'appareil. */
type Gift = { pack: string; until: number } | null;
async function start(page: Page, first: Gift) {
  let gift = first; const sent: string[] = [];
  await page.route("**/api/**", (r) => {
    const path = new URL(r.request().url()).pathname; if (r.request().method() === "POST") sent.push(path + " " + r.request().postData());
    if (path.endsWith("/auth/me")) return r.fulfill({ json: { id: "u", email: "a@exemple.fr", name: "", plan: "free", used: 0, quota: 1, canPay: true, until: 0, gift, prices: { 30: 499, 365: 2990 }, ai: true, reserve: false, verified: true, password: true, mail: false, session: "s" } });
    if (!path.endsWith("/packs/open")) return r.fulfill({ json: {} });
    if (gift) return r.fulfill({ status: 402, json: { error: "plan_required" } });
    gift = { pack: "pdf", until: Date.now() + 864e5 }; return r.fulfill({ json: { by: "gift" } });
  });
  await page.goto("/fr/outils/fusionner-pdf/");
  await page.addScriptTag({ url: "/app/lib/pdf-lib.min.js" });
  const make = (name: string, title: string, pages: number, pw?: string) => page.evaluate(async ([title, pages, pw]) => {
    const { PDFDocument } = (window as never as { PDFLib: never })["PDFLib"] as { PDFDocument: { create(): Promise<any> } }; // eslint-disable-line @typescript-eslint/no-explicit-any
    const d = await PDFDocument.create(); for (let i = 0; i < pages; i++) { const p = d.addPage([400 + i, 600]); p.drawText(title, { x: 40, y: 540, size: 22 }); p.drawText("un texte plus petit dessous, et encore un autre", { x: 40, y: 480, size: 10 }); p.drawText("une ligne", { x: 40, y: 460, size: 10 }) }
    if (pw) await d.encrypt({ userPassword: pw, ownerPassword: pw }); return [...await d.save()] as number[];
  }, [title, pages, pw] as const).then((b) => ({ name: name + ".pdf", mimeType: "application/pdf", buffer: Buffer.from(b) }));
  const files = [await make("tarte", "Tarte aux pommes", 1), await make("releve", "Releve de compte", 2), await make("CNI", "Carte", 1), await make("contrat de travail", "Contrat", 1, "soleil"), { name: "casse.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 coupé") }];
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.getByRole("button", { name: "Choisir des fichiers" }).click()]);
  await chooser.setFiles(files);
  await page.getByLabel("Mot de passe du fichier").waitFor(); await page.getByRole("button", { name: "Annuler" }).click();
  await expect(page.locator(".file.lost")).toHaveCount(2);
  await page.getByLabel("Type de dossier").selectOption("pret");
  await expect(page.locator(".do-sum")).toContainText("2 pièces sur 7");
  return sent;
}
const slot = (page: Page, name: string) => page.locator(".do-s").filter({ has: page.locator("h4", { hasText: name }) });

test("offert : range, signale, corrige, puis rend un seul PDF complet", async ({ page }) => {
  test.setTimeout(90_000);
  const sent = await start(page, null);
  await expect(slot(page, "3 derniers relevés de compte")).toContainText("releve.pdf");
  await expect(slot(page, "RIB")).toContainText("Manque");
  await expect(slot(page, "À ranger")).toContainText("tarte.pdf");
  await expect(page.locator(".do-pics canvas")).toHaveCount(2);
  await expect(page.getByRole("button", { name: "Télécharger mon dossier" })).toHaveCount(0);
  // le fichier protégé revient avec son mot de passe
  await page.locator(".lost").getByRole("button", { name: "Mot de passe" }).click();
  await page.getByLabel("Mot de passe du fichier").fill("soleil"); await page.getByRole("button", { name: "Ouvrir" }).click();
  await expect(slot(page, "Contrat de travail")).toContainText("contrat de travail.pdf");
  // correction à la souris, puis au menu
  await page.getByLabel("Place de tarte.pdf").scrollIntoViewIfNeeded();
  const from = (await slot(page, "À ranger").locator(".hdl").boundingBox())!, to = (await slot(page, "Pièce d’identité").locator("h4").boundingBox())!;
  await page.mouse.move(from.x + 10, from.y + 10); await page.mouse.down(); await page.mouse.move(to.x + 20, to.y + 5, { steps: 5 }); await page.mouse.up();
  await expect(slot(page, "Pièce d’identité")).toContainText("tarte.pdf");
  await page.getByLabel("Place de tarte.pdf").selectOption({ label: "RIB" });
  await expect(slot(page, "RIB")).toContainText("tarte.pdf");

  await page.getByRole("button", { name: "Tout récupérer · 0 € la première fois" }).click();
  await page.getByLabel("Votre nom").fill("Camille Exemple");
  await expect(page.getByRole("button", { name: "Copier la liste des pièces manquantes" })).toBeVisible();
  const [file] = await Promise.all([page.waitForEvent("download", { timeout: 60_000 }), page.getByRole("button", { name: "Télécharger mon dossier" }).click()]);
  const d = await PDFDocument.load(await readFile(await file.path())), pages = d.getPages();
  // garde, sommaire, identité, relevé (2 pages), contrat, RIB
  expect(pages.map((p) => Math.round(p.getWidth()))).toEqual([595, 595, 400, 400, 401, 400, 400]);
  const goals = pages[1]!.node.Annots()!.asArray().map((a) => pages.findIndex((p) => p.ref === ((d.context.lookup(a, PDFDict).lookup(PDFName.of("Dest"), PDFArray).get(0)) as PDFRef)) + 1);
  expect(goals).toEqual([3, 4, 6, 7]);
  expect(sent).toEqual(['/api/packs/open {"pack":"pdf"}']);
});

test("à payer : la fenêtre du Pass s'ouvre, rien n'est débloqué, la fusion reste gratuite", async ({ page }) => {
  test.setTimeout(60_000);
  await start(page, { pack: "photo", until: 1 });
  await page.getByRole("button", { name: /^Tout débloquer/ }).click();
  await expect(page.getByRole("dialog")).toContainText("30 jours");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Télécharger mon dossier" })).toHaveCount(0);
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Fusionner", exact: true }).click()]);
  expect((await PDFDocument.load(await readFile(await file.path()))).getPageCount()).toBe(4);
});
