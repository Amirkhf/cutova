/** POST /api/ai/cv : réécriture de CV (Cutova Plus). */
import { aiCv } from "../../../edge/ai-cv.ts";
import { route } from "../../../edge/http.ts";
export const onRequest = route(aiCv);
