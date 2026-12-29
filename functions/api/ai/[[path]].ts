/** POST /api/ai/cv : réécriture de CV (Cutova Plus). POST /api/ai/pack/{tâche} : demandes des packs. */
import { aiTask } from "../../../edge/ai/run.ts";
import { aiCv } from "../../../edge/ai-cv.ts";
import { route } from "../../../edge/http.ts";
export const onRequest = route((ctx) => (ctx.path[0] === "pack" ? aiTask(ctx) : aiCv(ctx)));
