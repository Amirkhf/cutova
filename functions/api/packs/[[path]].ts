/** /api/packs/open : ouverture d'un pack (Pass, ou premier pack offert). */
import { route } from "../../../edge/http.ts";
import { packs } from "../../../edge/packs.ts";
export const onRequest = route(packs);
