/** GET /api/offres : offres d'emploi de France Travail. */
import { offres } from "../../edge/offres.ts";
import type { PagesContext } from "../../edge/types.ts";
export const onRequest = (ctx: PagesContext): Promise<Response> => offres(ctx);
