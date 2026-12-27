/** GET /api/photos… : photos libres de droits. */
import { photos } from "../../../edge/photos.ts";
import type { PagesContext } from "../../../edge/types.ts";
export const onRequest = (ctx: PagesContext): Promise<Response> => photos(ctx);
