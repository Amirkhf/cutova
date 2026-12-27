/** /api/projects/… : projets en ligne de la personne connectée. */
import { route } from "../../../edge/http.ts";
import { projects } from "../../../edge/projects.ts";
export const onRequest = route(projects);
