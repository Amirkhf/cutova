/** Assistant du Pass : réservé au Pass, sans coordonnées envoyées, sans fait inventé. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { task } from "../../edge/ai/assistant.ts";
import { onRequest as ai } from "../../functions/api/ai/[[path]].ts";
import { masquer } from "../../src/core/redact.ts";
import { testEnv } from "./edge-kit.ts";

afterEach(() => vi.unstubAllGlobals());
const modeles = { carte: ["Rasoir", "Barbier", "Sami", "06 00 00 00 00"], affiche: [], post: [], invitation: [] };
const input = { demande: "Une carte de visite pour Malo, coiffeur, 06 12 34 56 78, malo@exemple.fr", modeles, outils: ["merge-pdf"] };

describe("assistant du Pass", () => {
  it("garde les coordonnées sur l'appareil", () => {
    const { texte, valeurs } = masquer(input.demande, false);
    expect(texte).not.toMatch(/06 12|malo@/);
    expect(Object.values(valeurs)).toEqual(expect.arrayContaining(["06 12 34 56 78", "malo@exemple.fr"]));
  });
  it("sans Pass, aucune demande ne part ; avec, le serveur retire lui aussi les coordonnées", async () => {
    const k = testEnv({ AI_API_KEY: "k" }), { user, cookie } = await k.login("a@exemple.fr");
    let sent = "";
    vi.stubGlobal("fetch", async (_: string, o: RequestInit) => { sent = String(o.body); return Response.json({ content: [{ type: "tool_use", input: { type: "carte", message: "Prête.", textes: ["Chez Malo", "Coiffeur", "Malo", "01 99 88 77 66"] } }] }); });
    const ask = () => k.call(ai, "POST", "/api/ai/pack/assistant", { cookie, body: { lang: "fr", input } });
    expect((await ask()).status).toBe(402);
    expect(sent).toBe("");
    k.plus(user.id);
    const { data } = await ask();
    expect(sent).not.toMatch(/06 12|malo@/);
    expect(data.result.textes.slice(0, 3)).toEqual(["Chez Malo", "Coiffeur", "Malo"]);
    // Numéro que la personne n'a pas donné : il redevient un champ à remplir.
    expect(data.result.textes[3]).toMatch(/^\[.+\]$/);
  });
  it("refuse un type inconnu, un outil absent du site et une création incomplète", () => {
    for (const out of [{ type: "autre" }, { type: "outil", outil: "pirate", message: "x" }, { type: "carte", textes: ["un"] }, { type: "rapport", sections: [] }]) expect(() => task.clean(out, { ...input })).toThrow();
    expect(task.clean({ type: "photo", fond: "javascript:" }, { ...input }).fond).toBe("transparent");
  });
});
