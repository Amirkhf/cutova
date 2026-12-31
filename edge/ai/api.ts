/**
 * Appel au fournisseur d'IA. DeepSeek (choix du propriétaire, 31/12/2026) parle le même langage que l'API d'Anthropic, à trois différences près :
 * l'adresse, les noms de modèles, et la réflexion, à couper pour pouvoir imposer un outil. La clé dit chez qui aller : celles d'Anthropic commencent par « sk-ant- ».
 * Docs : https://api-docs.deepseek.com/guides/anthropic_api et https://api-docs.deepseek.com/quick_start/pricing
 */
import type { EdgeEnv } from "../types.ts";

const MODELES = { deepseek: { simple: "deepseek-flash", fort: "deepseek-v4-pro" }, anthropic: { simple: "claude-haiku-5-5", fort: "claude-sonnet-5-6" } };
export interface Demande { system: string; content: unknown; schema: Record<string, unknown>; tokens: number; /** Le texte est vendu : modèle plus fort. */ fort?: boolean }

/** Rend l'objet demandé par `schema`. `recu` est appelé dès qu'une réponse, donc payée, arrive. Lève une erreur sans jamais citer le contenu. */
export async function demander(env: EdgeEnv, { system, content, schema, tokens, fort }: Demande, recu: () => void): Promise<Record<string, unknown>> {
  const key = env.AI_API_KEY!.trim(), chez = key.startsWith("sk-ant-") ? "anthropic" : "deepseek", libre = fort && chez === "anthropic";
  const res = await fetch(chez === "anthropic" ? "https://api.anthropic.com/v1/messages" : "https://api.deepseek.com/anthropic/v1/messages", {
    method: "POST",
    headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "Content-Type": "application/json" },
    body: JSON.stringify({
      model: (!fort && env.AI_MODEL) || MODELES[chez][fort ? "fort" : "simple"], max_tokens: tokens, system, messages: [{ role: "user", content }],
      // Sonnet 5.6 refuse un outil imposé : sa réponse suit alors `output_config`.
      ...(libre ? { output_config: { effort: "medium", format: { type: "json_schema", schema } } } : { tools: [{ name: "rendre", description: "Rend le résultat.", input_schema: schema }], tool_choice: { type: "tool", name: "rendre" } }),
      ...(chez === "deepseek" && { thinking: { type: "disabled" } }),
    }),
    signal: AbortSignal.timeout(fort ? 120_000 : 60_000),
  });
  if (!res.ok) throw new Error(`ai ${chez} ${res.status}`);
  recu();
  const answer = (await res.json()) as { stop_reason?: string; content?: { type: string; text?: string; input?: Record<string, unknown> }[] };
  // Une réponse coupée donnerait un CV incomplet.
  if (libre ? answer.stop_reason !== "end_turn" : answer.stop_reason === "max_tokens") throw new Error(`ai stop ${answer.stop_reason}`);
  const out = libre ? (JSON.parse(answer.content?.filter((c) => c.type === "text").map((c) => c.text).join("") || "null") as Record<string, unknown> | null) : answer.content?.find((c) => c.type === "tool_use")?.input;
  if (!out || typeof out !== "object") throw new Error("ai empty");
  return out;
}
