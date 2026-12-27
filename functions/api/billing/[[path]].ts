/** /api/billing/checkout et /api/billing/portal. */
import { billing } from "../../../edge/billing.ts";
import { route } from "../../../edge/http.ts";
export const onRequest = route(billing);
