/** DELETE /api/auth/link : dissocie Google. Refusé sans mot de passe : la personne ne pourrait plus entrer. */
import { all, HttpError, json, route, run, signedIn } from "../../../edge/http.ts";

export const onRequest = route(async (ctx) => {
  if (ctx.request.method !== "DELETE") throw new HttpError(405, "method_not_allowed");
  const { user, db, now } = await signedIn(ctx);
  const done = await all(db, "UPDATE users SET google_off = 1, updated_at = ? WHERE id = ? AND password_hash IS NOT NULL RETURNING id", now, user.id);
  if (!done.length) throw new HttpError(409, "no_password");
  await run(db, "DELETE FROM linked_accounts WHERE user_id = ? AND provider = 'google'", user.id);
  return json({ ok: true });
});
