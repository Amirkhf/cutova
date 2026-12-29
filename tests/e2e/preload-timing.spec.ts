import { test, expect, type Page, type ConsoleMessage } from "@playwright/test";

/**
 * Tests de performance du pipeline de détourage.
 *
 * Objectif : < 5 s de traitement visible par l'utilisateur sur appareil avec GPU.
 * En headless (Chromium sans GPU → WASM), l'inférence est plus lente ; les seuils
 * correspondent au moteur WASM.
 *
 * Trois propriétés vérifiées :
 *  1. Le preload démarre IMMÉDIATEMENT (avant toute interaction), pas au hover.
 *  2. Le warm-up se déclenche après le chargement du modèle.
 *  3. Les temps de traitement mesurés sont dans les plafonds attendus par moteur.
 */

test.setTimeout(300_000);

/** Collecte les messages console `[cutova]` pour vérifier les étapes du pipeline. */
function watchCutova(page: Page): string[] {
  const logs: string[] = [];
  page.on("console", (msg: ConsoleMessage) => {
    const text = msg.text();
    if (text.includes("[cutova]")) logs.push(text);
  });
  return logs;
}

/**
 * Attend que `predicate` retourne vrai, en vérifiant toutes les 200 ms.
 * Retourne le nombre de ms écoulées, ou lève une erreur après `timeoutMs`.
 */
async function waitFor(predicate: () => boolean, timeoutMs: number, label: string): Promise<number> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (predicate()) return Date.now() - start;
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Timeout (${timeoutMs} ms) : ${label}`);
}

// ---------------------------------------------------------------------------
// 1. Preload immédiat
// ---------------------------------------------------------------------------

test("le modèle commence à se télécharger avant toute interaction utilisateur", async ({ browser }) => {
  // Contexte isolé (pas de cache OPFS partagé avec d'autres tests) pour forcer un vrai téléchargement.
  const context = await browser.newContext();
  const page = await context.newPage();

  let onnxRequestMs: number | null = null;
  const navigationStart = Date.now();

  page.on("request", (req) => {
    if (req.url().endsWith(".onnx") && onnxRequestMs === null) {
      onnxRequestMs = Date.now() - navigationStart;
    }
  });

  await page.goto("/classic/tools/remove-background/");

  // Le preload doit déclencher la requête ONNX sans qu'on ne touche rien.
  // On attend max 10 s : même sur un réseau lent, le fetch démarre bien avant ça.
  await waitFor(() => onnxRequestMs !== null, 10_000, "requête .onnx non reçue après 10 s sans interaction");

  expect(onnxRequestMs).not.toBeNull();
  // Critère strict : la requête doit partir dans les 5 premières secondes.
  expect(onnxRequestMs!).toBeLessThan(5_000);

  await context.close();
});

// ---------------------------------------------------------------------------
// 2. Warm-up automatique
// ---------------------------------------------------------------------------

test("le warm-up se déclenche après le chargement du modèle (moteur GPU uniquement)", async ({ page }) => {
  const logs = watchCutova(page);
  await page.goto("/classic/tools/remove-background/");

  // On déclenche une inférence pour s'assurer que le modèle se charge et que le warm-up peut s'enchaîner.
  await page.getByRole("button", { name: "Example image 1" }).click();
  const panel = page.locator(".result-panel");
  await expect(panel).toHaveAttribute("data-state", /done|error/, { timeout: 240_000 });

  const engine = await panel.getAttribute("data-engine");
  if (!engine || engine === "wasm") {
    // Headless Playwright → pas de GPU → WASM : le warm-up est intentionnellement désactivé.
    test.skip();
    return;
  }

  // Sur GPU : le warm-up doit avoir été loggué.
  const warmedLog = logs.find((l) => l.includes("Warm-up terminé"));
  expect(warmedLog, "log de warm-up attendu mais absent").toBeTruthy();
});

// ---------------------------------------------------------------------------
// 3. Timing par moteur
// ---------------------------------------------------------------------------

test("inference WASM (headless) : temps < 120 s, panel en état done", async ({ page }) => {
  await page.goto("/classic/tools/remove-background/");
  const t0 = Date.now();
  await page.getByRole("button", { name: "Example image 1" }).click();
  const panel = page.locator(".result-panel");
  await expect(panel).toHaveAttribute("data-state", "done", { timeout: 240_000 });

  const elapsedMs = Number(await panel.getAttribute("data-elapsed-ms"));
  const refineMs = Number(await panel.getAttribute("data-refine-ms") ?? "0");
  const totalMs = Date.now() - t0;

  // Log pour lecture humaine (visible avec --reporter=list ou dans le rapport HTML).
  console.log(`[perf] moteur=${await panel.getAttribute("data-engine")} inférence=${elapsedMs} ms affinement=${refineMs} ms total_mural=${totalMs} ms`);

  // Sur WASM headless, on ne dépasse pas 2 min.
  expect(elapsedMs).toBeLessThan(120_000);
  expect(elapsedMs).toBeGreaterThan(0);
});

test("deuxième inférence (après rechargement avec cache OPFS) : même moteur, plus rapide", async ({ browser }) => {
  // Contexte persistant entre les deux passages pour conserver le cache OPFS.
  const context = await browser.newContext();
  const page = await context.newPage();

  async function runOne(imageLabel: string): Promise<{ engine: string; elapsed: number; total: number }> {
    await page.goto("/classic/tools/remove-background/");
    const panel = page.locator(".result-panel");
    const t0 = Date.now();
    await page.getByRole("button", { name: imageLabel }).click();
    await expect(panel).toHaveAttribute("data-state", "done", { timeout: 240_000 });
    return {
      engine: (await panel.getAttribute("data-engine")) ?? "",
      elapsed: Number(await panel.getAttribute("data-elapsed-ms")),
      total: Date.now() - t0,
    };
  }

  const run1 = await runOne("Example image 1");
  const run2 = await runOne("Example image 2");

  console.log(`[perf] 1re inférence : moteur=${run1.engine} modèle=${run1.elapsed} ms total=${run1.total} ms`);
  console.log(`[perf] 2e inférence  : moteur=${run2.engine} modèle=${run2.elapsed} ms total=${run2.total} ms`);

  // Les deux passages utilisent le même moteur (modèle en cache OPFS, pas de re-téléchargement).
  expect(run2.engine).toBe(run1.engine);

  // La 2e inférence doit être au moins aussi rapide (modèle déjà chargé depuis OPFS).
  // On tolère 20 % d'écart pour absorber la variabilité système.
  expect(run2.total).toBeLessThanOrEqual(run1.total * 1.2);

  await context.close();
});
