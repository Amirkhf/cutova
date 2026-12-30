/** Demandes à l'IA faites par les packs. Chaque tâche décrit sa demande, contrôle la réponse et dit ce qui se voit avant de payer. */
import { first, HttpError, json, readJson, run, signedIn, type Ctx } from "../http.ts";
import { canOpen, type Pack } from "../packs.ts";
import { task as assistant } from "./assistant.ts";
import { task as courrier } from "./courrier.ts";
import { task as cv } from "./cv.ts";
import { lecture, precisions, redaction } from "./guide.ts";
import { task as pdf } from "./pdf.ts";
import { task as photo } from "./photo.ts";
import { task as video } from "./video.ts";

type Block = { type: "text"; text: string } | { type: "image"; source: { type: "base64"; media_type: "image/jpeg"; data: string } };
export interface Task {
  pack: Pack;
  /** Taille maximale de la demande, en octets. */
  max: number;
  /** Essais gratuits par mois, sans le Pass. */
  tries?: number;
  /** Essais gratuits comptés à part, pour ne pas user ceux des autres demandes. */
  compteur?: string;
  /** Limite par mois avec le Pass, comptée à part. Sinon, la limite commune. */
  mois?: number;
  /** Modèle plus fort, pour cette demande seulement. Il ne permet pas d'imposer un outil : la réponse suit alors `output_config`. */
  model?: string;
  /** Prépare la demande. Lève HttpError(400) si elle est inutilisable. `input` vient du navigateur : tout y est à contrôler. */
  ask(input: Record<string, unknown>, lang: "fr" | "en"): { system: string; content: Block[]; schema: Record<string, unknown>; tokens: number };
  /** Contrôle et borne la réponse du modèle. */
  clean(out: Record<string, unknown>, input: Record<string, unknown>): Record<string, unknown>;
  /** Ce que voit une personne qui n'a pas ouvert le pack : un début, jamais le tout. */
  teaser(result: Record<string, unknown>): Record<string, unknown>;
}
const TASKS: Record<string, Task | null> = { assistant, photo, courrier, cv, video, pdf, "cv-lecture": lecture, "cv-precisions": precisions, "cv-redaction": redaction };
const MODEL = "claude-haiku-5-5", PER_MONTH = 200, TRIES = 3;

/** POST /api/ai/{tâche} : corps { lang, input }. Réponse { full, result }. */
export async function aiTask(base: Ctx): Promise<Response> {
  const name = base.path[1] ?? "";
  const task = Object.hasOwn(TASKS, name) ? TASKS[name] : null;
  if (base.request.method !== "POST" || !task) throw new HttpError(404, "not_found");
  const ctx = await signedIn(base);
  const { user, env, db, now } = ctx;
  if (!env.AI_API_KEY) throw new HttpError(503, "ai_not_configured");
  const body = await readJson(base.request, task.max);
  const input = (typeof body.input === "object" && body.input ? body.input : {}) as Record<string, unknown>;
  const lang = body.lang === "en" ? "en" : "fr";
  const { system, content, schema, tokens } = task.ask(input, lang);
  const full = await canOpen(ctx, task.pack);
  if (!full && task.tries === 0) throw new HttpError(402, "plan_required");

  // Le compteur monte avant l'appel : des demandes lancées ensemble ne peuvent pas dépasser la limite.
  const month = (full ? (task.mois ? `${name} ` : "") : `essai ${task.compteur ? `${task.compteur} ` : ""}`) + new Date(now).toISOString().slice(0, 7), limit = full ? task.mois ?? PER_MONTH : task.tries ?? TRIES;
  const used = (await first<{ count: number }>(db, "INSERT INTO ai_usage (user_id, month, count) VALUES (?, ?, 1) ON CONFLICT (user_id, month) DO UPDATE SET count = count + 1 RETURNING count", user.id, month))!.count;
  const refund = () => run(db, "UPDATE ai_usage SET count = count - 1 WHERE user_id = ? AND month = ?", user.id, month);
  if (used > limit) { await refund(); throw full ? new HttpError(429, "ai_quota", { max: limit }) : new HttpError(402, "plan_required"); }

  let answered = false;
  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": env.AI_API_KEY, "anthropic-version": "2023-06-01", "Content-Type": "application/json" },
      body: JSON.stringify({
        model: task.model || env.AI_MODEL || MODEL, max_tokens: tokens, system, messages: [{ role: "user", content }],
        ...(task.model ? { output_config: { effort: "medium", format: { type: "json_schema", schema } } } : { tools: [{ name: "rendre", description: "Rend le résultat.", input_schema: schema }], tool_choice: { type: "tool", name: "rendre" } }),
      }),
      signal: AbortSignal.timeout(task.model ? 120_000 : 60_000),
    });
    if (!res.ok) throw new Error(`ai ${res.status}`);
    answered = true;
    const answer = (await res.json()) as { stop_reason?: string; content?: { type: string; text?: string; input?: Record<string, unknown> }[] };
    if (task.model && answer.stop_reason !== "end_turn") throw new Error(`ai stop ${answer.stop_reason}`);
    const out = task.model ? (JSON.parse(answer.content?.filter((c) => c.type === "text").map((c) => c.text).join("") || "null") as Record<string, unknown> | null) : answer.content?.find((c) => c.type === "tool_use")?.input;
    if (!out) throw new Error("ai empty");
    const result = task.clean(out, input);
    return json({ full, result: full ? result : task.teaser(result) });
  } catch (error) {
    if (!answered) await refund();
    // Jamais le contenu dans le journal.
    console.error((error as Error).message);
    throw new HttpError(502, "ai_failed");
  }
}
