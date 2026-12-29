/** POST /api/billing/webhook : messages de Stripe. */
import { webhook } from "../../../edge/billing.ts";
import type { PagesContext } from "../../../edge/types.ts";
export const onRequest = (ctx: PagesContext): Promise<Response> => webhook(ctx);
