/** Formulaire « Nous contacter » : contrôle le message, puis le confie au programme d'envoi (mailer/). Rien n'est enregistré ici. */
import { HttpError, json, readJson, text, type Ctx } from "./http.ts";
import { clientKey, RateLimiter } from "./ratelimit.ts";

const EMAIL_RE = /^[^\s@<>(),;:"[\]\\]+@[^\s@<>(),;:"[\]\\]+\.[^\s@<>(),;:"[\]\\]{2,}$/;
const limiter = new RateLimiter(8, 3_600_000);

export async function contact({ request, env, now }: Ctx): Promise<Response> {
  if (request.method !== "POST") throw new HttpError(405, "method_not_allowed");
  if (!env.MAILER) throw new HttpError(503, "email_not_configured");
  const body = await readJson(request, 30_000);
  // Champ caché aux personnes : seul un robot le remplit. On lui répond comme si le message était parti.
  if (text(body.website, 10)) return json({ status: "sent" });
  const from = text(body.email, 255);
  const subject = text(body.subject, 150).replace(/\s+/g, " ");
  const message = text(body.message, 5000);
  if (from.length > 254 || !EMAIL_RE.test(from)) throw new HttpError(400, "bad_email");
  if (!subject || !message) throw new HttpError(400, "missing");
  const client = clientKey(request);
  if (!limiter.allow(client, now)) throw new HttpError(429, "too_many");
  const res = await env.MAILER.fetch("https://mailer/", { method: "POST", body: JSON.stringify({ from, subject: `[Cutova] ${subject}`, text: `${message}\n\n--\nDe : ${from}\nEnvoyé depuis le formulaire de cutova.app. Répondre à cet e-mail écrit directement à cette personne.`, client }) });
  if (!res.ok) throw new HttpError(res.status === 429 ? 429 : 502, res.status === 429 ? "too_many" : "not_sent");
  return json({ status: "sent" });
}
