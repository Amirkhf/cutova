/** /api/shared… : ouverture d’un lien de partage. */
import { route } from "../../../edge/http.ts";
import { shared } from "../../../edge/projects.ts";
export const onRequest = route(shared);
