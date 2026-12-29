/** Packs du Pass Cutova : qui peut ouvrir quoi. Le premier pack de chaque compte est offert, entier, pendant 24 heures. */
import { first, HttpError, json, readJson, run, signedIn, type Ctx, type UserCtx } from "./http.ts";
import type { D1Database } from "./types.ts";

export const PACKS = ["photo", "fete", "cv", "video", "courrier", "pdf"] as const;
export type Pack = (typeof PACKS)[number];
export const isPack = (v: unknown): v is Pack => PACKS.includes(v as Pack);

interface Gift { pack: string; until: number }
export const giftOf = (db: D1Database, userId: string): Promise<Gift | undefined> => first<Gift>(db, "SELECT pack, until FROM gifts WHERE user_id = ?", userId);
export async function canOpen(ctx: UserCtx, pack: Pack): Promise<boolean> {
  if (ctx.plus) return true;
  const gift = await giftOf(ctx.db, ctx.user.id);
  return gift?.pack === pack && gift.until > ctx.now;
}

/** POST /api/packs/open : ouvre un pack. Sans Pass, consomme le pack offert ; ensuite, 402. */
export async function packs(base: Ctx): Promise<Response> {
  if (base.request.method !== "POST" || base.path[0] !== "open") throw new HttpError(404, "not_found");
  const ctx = await signedIn(base);
  const { pack } = await readJson(base.request, 500);
  if (!isPack(pack)) throw new HttpError(400, "unknown_pack");
  if (ctx.plus) return json({ by: "plus" });
  await run(ctx.db, "INSERT INTO gifts (user_id, pack, until) VALUES (?, ?, ?) ON CONFLICT (user_id) DO NOTHING", ctx.user.id, pack, ctx.now + 864e5);
  if (!(await canOpen(ctx, pack))) throw new HttpError(402, "plan_required");
  return json({ by: "gift" });
}
