import { expect, test, type Page } from "@playwright/test";

/** Assistant du Pass et fenêtre de bienvenue : l'exemple est libre, la demande est réservée au Pass, l'offre se montre une seule fois. */
const account = { id: "1", email: "a@exemple.fr", name: "", plan: "free", used: 0, quota: 1e8, canPay: true, until: 0, gift: null, prices: { 30: 499, 365: 2990 }, ai: true, reserve: false, verified: true, password: true, mail: false, session: "s" };
async function server(page: Page, start: Partial<typeof account> | null) {
  const state = { who: start && { ...account, ...start }, asked: [] as string[] };
  await page.route("**/api/**", (r) => {
    const u = r.request().url(), post = r.request().method() === "POST";
    if (u.includes("/auth/me")) return state.who ? r.fulfill({ json: state.who }) : r.fulfill({ status: 401, json: { error: "unauthenticated" } });
    if (u.includes("/auth/password")) { if (post) state.who = { ...account }; return r.fulfill({ json: post ? { code: "abcde-fghij-klmno-pqrst" } : { mail: false } }); }
    if (u.includes("/ai/pack/assistant")) { const b = r.request().postDataJSON(); state.asked.push(JSON.stringify(b)); return r.fulfill({ json: { full: true, result: { type: "carte", titre: "Carte Malo", message: "Votre carte est prête.", textes: b.input.modeles.carte.map((_: string, i: number) => (i ? "Malo" : "[téléphone]")) } } }); }
    if (u.includes("/packs/open")) return state.who?.plan === "plus" ? r.fulfill({ json: { by: "plus" } }) : r.fulfill({ status: 402, json: { error: "plan_required" } });
    if (u.endsWith("/projects")) return r.fulfill({ json: { projects: [] } });
    if (u.includes("/auth/export")) return r.fulfill({ json: { active_sessions: [] } });
    return r.fulfill({ status: 204 });
  });
  return state;
}
const ready = (page: Page) => page.waitForFunction(() => !!document.getElementById("demande")?.onsubmit);

test("sans Pass : l'exemple s'ouvre avec son prix, la demande mène au Pass", async ({ page }) => {
  const s = await server(page, {});
  await page.goto("/fr/assistant/");
  await ready(page);
  await page.locator("[data-ex=affiche]").click();
  await expect(page.locator(".as-r")).toContainText("4,99", { timeout: 20_000 });
  await expect(page.locator(".as-r").getByRole("button", { name: /Télécharger/ })).toHaveCount(0);
  await page.locator("#dq").fill("Une carte de visite pour Malo, coiffeur");
  await page.locator("#envoyer").click();
  await expect(page.locator("dialog[open]")).toContainText("29,90");
  expect(s.asked).toHaveLength(0);
});

test("avec le Pass : la demande part sans téléphone, le document revient avec", async ({ page }) => {
  const s = await server(page, { plan: "plus" });
  // L'assistant n'a plus de lien sur le site pour l'instant (ASSISTANT_ON) : on ouvre son adresse.
  await page.goto(`/fr/assistant/?demande=${encodeURIComponent("Une carte de visite pour Malo, 06 12 34 56 78")}`);
  await ready(page);
  await page.locator("#envoyer").click();
  await expect(page.locator(".as-r")).toContainText("Votre carte est prête.", { timeout: 20_000 });
  expect(s.asked[0]).not.toContain("06 12");
  const file = page.waitForEvent("download");
  await page.getByRole("button", { name: "Télécharger en PDF" }).click();
  expect((await file).suggestedFilename()).toMatch(/\.pdf$/);
  await page.getByRole("button", { name: "Modifier" }).click();
  await expect(page).toHaveURL(/carte-de-visite\/\?open=/, { timeout: 20_000 });
});

test("compte créé : l'offre se montre une fois, et « Plus tard » la ferme", async ({ page }) => {
  await server(page, null);
  await page.goto("/fr/compte/?mode=signup");
  await page.locator("[name=email]").fill("a@exemple.fr");
  await page.locator("[name=password]").fill("cheval lampe orage 42");
  await page.locator("form.cl-form button[type=submit]").click();
  await page.getByRole("button", { name: "Continuer", exact: true }).click();
  const offer = page.locator("dialog.wl");
  await expect(offer).toContainText("4,99");
  await expect(offer.locator("li")).toHaveCount(5);
  await offer.getByRole("button", { name: "Plus tard" }).click();
  await expect(offer).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Mes créations" })).toBeVisible();
  await expect(offer).toHaveCount(0);
});

test("rien ne dépasse : assistant sur téléphone, cartes de l'accueil et barre de gauche sur petit écran", async ({ page }) => {
  for (const width of [360, 390, 768]) {
    await page.setViewportSize({ width, height: 740 });
    await page.goto("/fr/assistant/");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${width}`).toBeLessThanOrEqual(0);
  }
  for (const [width, height] of [[985, 700], [1000, 800], [1130, 760], [1180, 860], [1440, 900]] as const) {
    await page.setViewportSize({ width, height });
    await page.goto("/fr/");
    const trop = await page.evaluate(() => {
      const bar = document.querySelector("#head > .bar")!;
      return [...document.querySelectorAll<HTMLElement>("#outils .cat")].filter((c) => c.scrollWidth > c.clientWidth).map((c) => c.textContent).concat(bar.scrollHeight > bar.clientHeight ? ["barre"] : []);
    });
    expect(trop, `${width} × ${height}`).toEqual([]);
  }
});

test("barre de gauche : les cinq catégories et « Mes projets », rien d'autre", async ({ page }) => {
  await server(page, null);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/fr/outils/supprimer-fond-image/");
  await expect(page.locator("#head :is(a,button):visible")).toHaveText(["cutova", "Photo", "PDF", "Documents", "Design", "Vidéo", "Mes projets", ""]);
  await expect(page.locator("#nav [aria-current]")).toHaveText("Photo");
  await page.locator("#nav button", { hasText: "Vidéo" }).click();
  await expect(page.locator("#megain").getByRole("link", { name: "Montage" })).toBeVisible();
  await page.locator("#lieux a").click();
  await expect(page).toHaveURL(/\/fr\/compte\//);
  for (const url of ["/fr/", "/fr/tarifs/", "/", "/pricing/"]) {
    await page.goto(url);
    await expect(page.locator('a[href*="assistant"]')).toHaveCount(0);
    expect(await page.locator("body").innerText(), url).not.toMatch(/assistant/i);
  }
});
