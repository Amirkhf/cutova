/** /api/auth/photo : photo de profil de la personne connectée. GET la lit, POST { image } (JPG en base64) la remplace, DELETE la retire. */
import { files, first, HttpError, json, readJson, route, run, signedIn, type UserCtx } from "../../../edge/http.ts";

/** 512 × 512 en JPG pèse moins de 150 Ko ; le reste est refusé. */
const MAX = 400_000;

async function replace({ db, env, user, now }: UserCtx, key: string): Promise<void> {
  const old = await first<{ photo: string }>(db, "SELECT photo FROM users WHERE id = ?", user.id);
  await run(db, "UPDATE users SET photo = ?, updated_at = ? WHERE id = ?", key, now, user.id);
  if (old?.photo) await files(env).delete(old.photo);
}

export const onRequest = route(async (ctx) => {
  const me = await signedIn(ctx);
  const { method } = ctx.request;
  if (method === "GET") {
    const row = await first<{ photo: string }>(me.db, "SELECT photo FROM users WHERE id = ?", me.user.id);
    const file = row?.photo ? await files(me.env).get(row.photo) : null;
    if (!file) throw new HttpError(404, "not_found");
    return new Response(file.body, { headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "Cross-Origin-Resource-Policy": "same-origin", "Content-Security-Policy": "default-src 'none'; sandbox" } });
  }
  if (method === "DELETE") { await replace(me, ""); return json({ ok: true }); }
  if (method !== "POST") throw new HttpError(405, "method_not_allowed");
  const { image } = await readJson(ctx.request, MAX * 1.4);
  let bytes: Uint8Array;
  try { bytes = Uint8Array.from(atob(typeof image === "string" ? image : ""), (c) => c.charCodeAt(0)); } catch { throw new HttpError(400, "bad_image"); }
  if (bytes.length > MAX) throw new HttpError(413, "too_large", { max: MAX });
  if (bytes.length < 100 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) throw new HttpError(400, "bad_image");
  const key = `photos/${me.user.id}/${crypto.randomUUID()}`;
  await files(me.env).put(key, bytes.buffer as ArrayBuffer);
  await replace(me, key);
  return json({ ok: true });
});
