/** /api/packs/open : ouverture d'un pack (il faut un Pass). */
import { route } from "../../../edge/http.ts";
import { packs } from "../../../edge/packs.ts";
export const onRequest = route(packs);
