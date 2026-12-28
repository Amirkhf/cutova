/** Cloudflare Pages Function : POST /api/contact (logique : edge/contact.ts). */
import { contact } from "../../edge/contact.ts";
import { route } from "../../edge/http.ts";

export const onRequest = route(contact);
