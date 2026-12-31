/** Projets en ligne : enregistrer, ouvrir, partager, commenter. Chaque accès repasse par `access()`. */
import { generateToken, hashToken } from "./auth.ts";
import { all, content, currentUser, files, first, HttpError, json, readBody, readJson, run, signedIn, text, type Ctx, type UserCtx } from "./http.ts";
import { clientKey, RateLimiter } from "./ratelimit.ts";
import type { D1Database, EdgeEnv } from "./types.ts";

const KINDS = ["design", "cv", "letter", "invoice", "doc", "video"];
/** Outils actuels du site : `app:` suivi du nom de l'outil. La page d'ouverture ne prend que les noms qu'elle connaît. */
const APP_KIND = /^app:[a-z][a-z0-9-]{1,40}$/;
const MB = 1024 * 1024;
export const LIMITS = { free: { file: 15 * MB, total: 100 * MB }, plus: { file: 40 * MB, total: 5 * 1024 * MB } };
/** Une ancienne version est gardée toutes les dix minutes de travail, vingt au plus. */
const VERSION_EVERY = 10 * 60_000;
const VERSIONS = 20;
/** Durée pendant laquelle une personne garde la main après sa dernière modification. */
const EDITING = 20_000;

interface Project { id: string; owner_id: string; kind: string; title: string; version: number; blob: string; size: number; created_at: number; updated_at: number; updated_by: string; editor_id: string | null; editor_until: number }
type Role = "owner" | "edit" | "view";
interface Access { project: Project; role: Role; /** Le lien permet de modifier, mais la formule gratuite ne le permet pas. */ upgrade: boolean }

/**
 * Seule porte d'entrée vers un projet. Un projet interdit et un projet absent donnent la même réponse : on ne révèle pas
 * qu'il existe.
 */
export async function access(ctx: UserCtx, id: string): Promise<Access> {
  const project = await first<Project>(ctx.db, "SELECT * FROM projects WHERE id = ?", id);
  if (project?.owner_id === ctx.user.id) return { project, role: "owner", upgrade: false };
  const roles = project ? await all<{ role: string }>(ctx.db, "SELECT s.role FROM project_members m JOIN shares s ON s.id = m.share_id WHERE m.project_id = ? AND m.user_id = ? AND (s.expires_at IS NULL OR s.expires_at > ?)", id, ctx.user.id, ctx.now) : [];
  if (!project || !roles.length) throw new HttpError(404, "not_found");
  const may = roles.some((r) => r.role === "edit");
  return { project, role: may && ctx.plus ? "edit" : "view", upgrade: may && !ctx.plus };
}
const owned = async (ctx: UserCtx, id: string): Promise<Project> => {
  const { project, role } = await access(ctx, id);
  if (role !== "owner") throw new HttpError(404, "not_found");
  return project;
};

export const usedBytes = async (db: D1Database, userId: string): Promise<number> => (await first<{ n: number | null }>(db, "SELECT SUM(size) AS n FROM projects WHERE owner_id = ?", userId))?.n ?? 0;

/** Nom montré aux autres. Sans nom choisi, deux lettres seulement : le début d'une adresse suffit souvent à la deviner en entier. */
const displayName = (u?: { name: string; email: string }): string => (u ? u.name || (u.email && `${u.email.split("@")[0].slice(0, 2)}…`) : "");

async function summary({ project: p, role, upgrade }: Access, ctx: Ctx, viewerId?: string) {
  const busy = p.editor_id && p.editor_until > ctx.now && p.editor_id !== viewerId;
  const ids = [p.owner_id, p.updated_by, busy ? p.editor_id! : ""];
  const people = new Map((await all<{ id: string; name: string; email: string }>(ctx.db, "SELECT id, name, email FROM users WHERE id IN (?, ?, ?)", ...ids)).map((u) => [u.id, displayName(u)]));
  return { id: p.id, kind: p.kind, title: p.title, version: p.version, updated: p.updated_at, role, upgrade, owner: people.get(p.owner_id) ?? "", by: people.get(p.updated_by) ?? "", editor: busy ? (people.get(p.editor_id!) ?? "?") : null };
}

/** Le contenu est rangé tel quel et n'est jamais lu comme du code ni comme une page par le serveur. */
async function readContent(ctx: UserCtx, owner: { id: string; plus: boolean }, already: number): Promise<ArrayBuffer> {
  const limit = LIMITS[owner.plus ? "plus" : "free"];
  const body = await readBody(ctx.request, limit.file);
  const bytes = new Uint8Array(body);
  if (body.byteLength < 2 || bytes[0] !== 0x7b || bytes[bytes.length - 1] !== 0x7d) throw new HttpError(400, "invalid_json");
  if ((await usedBytes(ctx.db, owner.id)) + body.byteLength - already > limit.total) throw new HttpError(413, "storage_full", { max: limit.total });
  return body;
}
const titleOf = (request: Request): string => { try { return text(decodeURIComponent(request.headers.get("X-Title") ?? ""), 120); } catch { return ""; } };
const newBlob = (id: string) => `p/${id}/${crypto.randomUUID()}`;

const createLimiter = new RateLimiter(120, 3_600_000);
async function create(ctx: UserCtx): Promise<Response> {
  if (!createLimiter.allow(ctx.user.id, ctx.now)) throw new HttpError(429, "too_many");
  const kind = ctx.url.searchParams.get("kind") ?? "";
  if (!KINDS.includes(kind) && !APP_KIND.test(kind)) throw new HttpError(400, "invalid_kind");
  const { n } = (await first<{ n: number }>(ctx.db, "SELECT COUNT(*) AS n FROM projects WHERE owner_id = ?", ctx.user.id))!;
  if (n >= 1000) throw new HttpError(413, "storage_full");
  const body = await readContent(ctx, { id: ctx.user.id, plus: ctx.plus }, 0);
  const id = crypto.randomUUID();
  const blob = newBlob(id);
  await files(ctx.env).put(blob, body);
  // La place est revérifiée dans la même écriture : des envois lancés ensemble ne peuvent pas la dépasser.
  const made = await first(ctx.db, "INSERT INTO projects (id, owner_id, kind, title, blob, size, created_at, updated_at, updated_by) SELECT ?, ?, ?, ?, ?, ?, ?, ?, ? WHERE (SELECT COALESCE(SUM(size), 0) FROM projects WHERE owner_id = ?) + ? <= ? RETURNING id",
    id, ctx.user.id, kind, titleOf(ctx.request), blob, body.byteLength, ctx.now, ctx.now, ctx.user.id, ctx.user.id, body.byteLength, LIMITS[ctx.plus ? "plus" : "free"].total);
  if (!made) { await files(ctx.env).delete(blob); throw new HttpError(413, "storage_full"); }
  await run(ctx.db, "INSERT INTO project_versions (project_id, version, blob, size, user_id, created_at) VALUES (?, 1, ?, ?, ?, ?)", id, blob, body.byteLength, ctx.user.id, ctx.now);
  return json({ id, version: 1 }, 201);
}

async function save(ctx: UserCtx, id: string): Promise<Response> {
  const { project, role, upgrade } = await access(ctx, id);
  if (role === "view") throw new HttpError(upgrade ? 402 : 403, upgrade ? "plan_required" : "read_only");
  const known = Number(ctx.url.searchParams.get("version"));
  const others = project.editor_id && project.editor_id !== ctx.user.id && project.editor_until > ctx.now;
  if (others) throw new HttpError(423, "someone_is_editing");
  if (known !== project.version) throw new HttpError(409, "newer_version", { version: project.version });
  // La place compte pour la personne propriétaire, quel que soit l'auteur de la modification.
  const ownerPlus = role === "owner" ? ctx.plus : !!(await first(ctx.db, "SELECT 1 AS x FROM subscriptions WHERE user_id = ? AND status IN ('active', 'trialing') AND period_end > ?", project.owner_id, ctx.now));
  const last = await first<{ version: number; blob: string; size: number; user_id: string; created_at: number }>(ctx.db, "SELECT * FROM project_versions WHERE project_id = ? ORDER BY version DESC LIMIT 1", id);
  const before = await first<{ created_at: number }>(ctx.db, "SELECT created_at FROM project_versions WHERE project_id = ? ORDER BY version DESC LIMIT 1 OFFSET 1", id);
  const replace = !!last && last.user_id === ctx.user.id && last.version > 1 && ctx.now - (before?.created_at ?? 0) < VERSION_EVERY;
  const body = await readContent(ctx, { id: project.owner_id, plus: ownerPlus }, replace ? last.size : 0);

  const blob = newBlob(id);
  const store = files(ctx.env);
  await store.put(blob, body);
  // Une seule écriture gagne si deux arrivent ensemble : la version et la main sont revérifiées dans la même requête.
  const done = await first<{ version: number }>(ctx.db, "UPDATE projects SET version = version + 1, size = size + ?, title = ?, blob = ?, updated_at = ?, updated_by = ?, editor_id = ?, editor_until = ? WHERE id = ? AND version = ? AND (editor_id IS NULL OR editor_id = ? OR editor_until <= ?) AND (SELECT COALESCE(SUM(p.size), 0) FROM projects p WHERE p.owner_id = projects.owner_id) + ? <= ? RETURNING version",
    body.byteLength, titleOf(ctx.request) || project.title, blob, ctx.now, ctx.user.id, ctx.user.id, ctx.now + EDITING, id, known, ctx.user.id, ctx.now, body.byteLength - (replace ? last.size : 0), LIMITS[ownerPlus ? "plus" : "free"].total);
  if (!done) { await store.delete(blob); throw new HttpError(409, "newer_version"); }

  await run(ctx.db, "INSERT INTO project_versions (project_id, version, blob, size, user_id, created_at) VALUES (?, ?, ?, ?, ?, ?)", id, done.version, blob, body.byteLength, ctx.user.id, ctx.now);
  const old = replace ? [last] : [];
  old.push(...(await all<typeof last & object>(ctx.db, "SELECT * FROM project_versions WHERE project_id = ? ORDER BY version DESC LIMIT 50 OFFSET ?", id, VERSIONS + old.length)));
  for (const v of old) await run(ctx.db, "DELETE FROM project_versions WHERE project_id = ? AND version = ?", id, v.version);
  if (old.length) await store.delete(old.map((v) => v.blob));
  await run(ctx.db, "UPDATE projects SET size = (SELECT COALESCE(SUM(size), 0) FROM project_versions WHERE project_id = ?) WHERE id = ?", id, id);
  return json({ version: done.version });
}

/** Efface aussi les fichiers : après une suppression, il ne reste rien. */
export async function removeProject(db: D1Database, env: EdgeEnv, id: string): Promise<void> {
  const blobs = await all<{ blob: string }>(db, "SELECT blob FROM project_versions WHERE project_id = ?", id);
  if (blobs.length) await files(env).delete(blobs.map((b) => b.blob));
  for (const table of ["project_members", "shares", "comments", "project_versions"]) await run(db, `DELETE FROM ${table} WHERE project_id = ?`, id);
  await run(db, "DELETE FROM projects WHERE id = ?", id);
}

async function read(ctx: Ctx, blob: string): Promise<Response> {
  const file = await files(ctx.env).get(blob);
  if (!file) throw new HttpError(404, "not_found");
  return content(file.body);
}

/** Sans service d'e-mail ni Google, personne ne peut prouver son adresse : un lien réservé ne s'ouvrirait jamais. */
export const canProveEmail = (env: EdgeEnv): boolean => !!env.RESEND_API_KEY || !!env.GOOGLE_CLIENT_ID;
const shareLimiter = new RateLimiter(60, 3_600_000);
async function shares(ctx: UserCtx, id: string, shareId?: string): Promise<Response> {
  await owned(ctx, id);
  const { method } = ctx.request;
  if (method === "GET") return json({ shares: await all(ctx.db, "SELECT s.id, s.role, s.email, s.created_at, s.expires_at, (SELECT COUNT(*) FROM project_members m WHERE m.share_id = s.id) AS people FROM shares s WHERE s.project_id = ? ORDER BY s.created_at DESC", id) });
  if (method === "DELETE" && shareId) {
    // L'accès des personnes entrées par ce lien part avec lui.
    await run(ctx.db, "DELETE FROM project_members WHERE share_id IN (SELECT id FROM shares WHERE id = ? AND project_id = ?)", shareId, id);
    await run(ctx.db, "DELETE FROM shares WHERE id = ? AND project_id = ?", shareId, id);
    return json({ ok: true });
  }
  if (method !== "POST") throw new HttpError(405, "method_not_allowed");
  if (!shareLimiter.allow(ctx.user.id, ctx.now)) throw new HttpError(429, "too_many");
  const body = await readJson(ctx.request);
  const role = body.role === "edit" ? "edit" : "view";
  const email = text(body.email, 254).toLowerCase() || null;
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new HttpError(400, "invalid_email");
  if (email && !canProveEmail(ctx.env)) throw new HttpError(400, "email_not_configured");
  const days = Number(body.days);
  const { n } = (await first<{ n: number }>(ctx.db, "SELECT COUNT(*) AS n FROM shares WHERE project_id = ?", id))!;
  if (n >= 50) throw new HttpError(413, "too_many");
  const token = await generateToken();
  const share = crypto.randomUUID();
  await run(ctx.db, "INSERT INTO shares (id, project_id, token_hash, role, email, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)", share, id, await hashToken(token), role, email, ctx.now, days > 0 && days <= 365 ? ctx.now + days * 864e5 : null);
  // Le lien complet n'est donné qu'ici : ensuite, seule son empreinte existe.
  return json({ id: share, token, role, email }, 201);
}

const commentLimiter = new RateLimiter(30, 600_000);
async function comments(ctx: UserCtx, id: string, commentId?: string): Promise<Response> {
  const { role } = await access(ctx, id);
  const { method } = ctx.request;
  if (method === "GET") {
    const rows = await all<{ id: string; body: string; created_at: number; user_id: string; name: string; email: string }>(ctx.db, "SELECT c.id, c.body, c.created_at, c.user_id, u.name, u.email FROM comments c JOIN users u ON u.id = c.user_id WHERE c.project_id = ? ORDER BY c.created_at LIMIT 300", id);
    return json({ comments: rows.map((r) => ({ id: r.id, body: r.body, at: r.created_at, by: displayName(r), mine: r.user_id === ctx.user.id || role === "owner" })) });
  }
  if (method === "DELETE" && commentId) {
    await run(ctx.db, "DELETE FROM comments WHERE id = ? AND project_id = ? AND (user_id = ? OR ? = 'owner')", commentId, id, ctx.user.id, role);
    return json({ ok: true });
  }
  if (method !== "POST") throw new HttpError(405, "method_not_allowed");
  if (!commentLimiter.allow(ctx.user.id, ctx.now)) throw new HttpError(429, "too_many");
  const body = text((await readJson(ctx.request)).body, 2000);
  if (!body) throw new HttpError(400, "empty");
  await run(ctx.db, "INSERT INTO comments (id, project_id, user_id, body, created_at) VALUES (?, ?, ?, ?, ?)", crypto.randomUUID(), id, ctx.user.id, body, ctx.now);
  return json({ ok: true }, 201);
}

/** /api/projects/… */
export async function projects(base: Ctx): Promise<Response> {
  const ctx = await signedIn(base);
  const [id, part, extra] = ctx.path;
  const { method } = ctx.request;
  if (!id) {
    if (method === "POST") return create(ctx);
    if (method !== "GET") throw new HttpError(405, "method_not_allowed");
    const mine = await all<Project>(ctx.db, "SELECT * FROM projects WHERE owner_id = ? ORDER BY updated_at DESC LIMIT 500", ctx.user.id);
    const shared = await all<Project & { owner_name: string; owner_email: string }>(ctx.db, "SELECT DISTINCT p.*, u.name AS owner_name, u.email AS owner_email FROM project_members m JOIN projects p ON p.id = m.project_id JOIN shares s ON s.id = m.share_id JOIN users u ON u.id = p.owner_id WHERE m.user_id = ? AND (s.expires_at IS NULL OR s.expires_at > ?) ORDER BY p.updated_at DESC LIMIT 200", ctx.user.id, ctx.now);
    const line = (p: Project, owner: string) => ({ id: p.id, kind: p.kind, title: p.title, updated: p.updated_at, size: p.size, owner });
    return json({ projects: [...mine.map((p) => line(p, "")), ...shared.map((p) => line(p, displayName({ name: p.owner_name, email: p.owner_email })))].sort((a, b) => b.updated - a.updated) });
  }
  if (part === "shares") return shares(ctx, id, extra);
  if (part === "comments") return comments(ctx, id, extra);
  if (part === "content" && method === "GET") return read(ctx, (await access(ctx, id)).project.blob);
  if (part === "versions" && method === "GET") {
    const { project, role } = await access(ctx, id);
    // Une personne en lecture ne voit que la version partagée : les anciennes peuvent contenir ce qui a été retiré avant le partage.
    if (role === "view") throw new HttpError(403, "read_only");
    if (extra) {
      const v = await first<{ blob: string }>(ctx.db, "SELECT blob FROM project_versions WHERE project_id = ? AND version = ?", project.id, Number(extra));
      if (!v) throw new HttpError(404, "not_found");
      return read(ctx, v.blob);
    }
    const rows = await all<{ version: number; created_at: number; name: string; email: string }>(ctx.db, "SELECT v.version, v.created_at, COALESCE(u.name, '') AS name, COALESCE(u.email, '') AS email FROM project_versions v LEFT JOIN users u ON u.id = v.user_id WHERE v.project_id = ? ORDER BY v.version DESC", id);
    return json({ versions: rows.map((r) => ({ version: r.version, at: r.created_at, by: displayName(r) })) });
  }
  if (part) throw new HttpError(404, "not_found");
  if (method === "GET") return json(await summary(await access(ctx, id), ctx, ctx.user.id));
  if (method === "PUT") return save(ctx, id);
  if (method === "DELETE") {
    const { role } = await access(ctx, id);
    if (role === "owner") await removeProject(ctx.db, ctx.env, id);
    // Une personne invitée quitte le projet ; elle ne l'efface pas.
    else await run(ctx.db, "DELETE FROM project_members WHERE project_id = ? AND user_id = ?", id, ctx.user.id);
    return json({ ok: true });
  }
  throw new HttpError(405, "method_not_allowed");
}

/** Une adresse IP ne peut pas essayer des liens au hasard. */
const tokenLimiter = new RateLimiter(240, 60_000);
/** /api/shared et /api/shared/content : ouvre un lien de partage, avec ou sans compte. Le jeton arrive dans le corps, jamais dans l'adresse. */
export async function shared(base: Ctx): Promise<Response> {
  if (base.request.method !== "POST") throw new HttpError(405, "method_not_allowed");
  if (!tokenLimiter.allow(clientKey(base.request), base.now)) throw new HttpError(429, "too_many");
  const token = text((await readJson(base.request, 1000)).token, 100);
  const share = token ? await first<{ id: string; project_id: string; role: "view" | "edit"; email: string | null }>(base.db, "SELECT id, project_id, role, email FROM shares WHERE token_hash = ? AND (expires_at IS NULL OR expires_at > ?)", await hashToken(token), base.now) : undefined;
  if (!share) throw new HttpError(404, "not_found");
  const ctx = await currentUser(base);
  if (share.email && !ctx) throw new HttpError(401, "sign_in_to_open");
  // Un compte par mot de passe n'a pas prouvé son adresse : il ne peut pas ouvrir un lien réservé à cette adresse.
  if (share.email && (ctx!.user.email !== share.email || !ctx!.user.verified)) throw new HttpError(403, "wrong_account");
  const project = (await first<Project>(base.db, "SELECT * FROM projects WHERE id = ?", share.project_id))!;
  if (ctx && project.owner_id !== ctx.user.id) await run(base.db, "INSERT INTO project_members (project_id, user_id, share_id, created_at) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING", project.id, ctx.user.id, share.id, base.now);
  if (base.path[0] === "content") return read(base, project.blob);
  const got: Access = ctx ? await access(ctx, project.id) : { project, role: "view", upgrade: share.role === "edit" };
  return json({ ...(await summary(got, base, ctx?.user.id)), signedIn: !!ctx });
}
