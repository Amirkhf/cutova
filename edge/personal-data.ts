/** Tout ce que Cutova sait d'une personne (RGPD, articles 15 et 20). Le contenu des projets se télécharge depuis « Mes projets ». */
import { getUserSessions } from "./auth.ts";
import { all, first } from "./http.ts";
import type { D1Database, User } from "./types.ts";

const iso = (ms: number): string => new Date(ms).toISOString();

export async function personalData(db: D1Database, user: User, now: number) {
  const sessions = await getUserSessions(db, user.id, now);
  return {
    exported_at: iso(now),
    user: { id: user.id, email: user.email, name: user.name, created_at: user.created_at },
    active_sessions: sessions.map((s) => ({ id: s.id, created_at: iso(s.created_at), last_seen_at: iso(s.last_seen_at), ip: s.ip, user_agent: s.user_agent })),
    projects: await all(db, "SELECT id, kind, title, size, created_at, updated_at FROM projects WHERE owner_id = ?", user.id),
    shares: await all(db, "SELECT s.id, s.project_id, s.role, s.email, s.created_at FROM shares s JOIN projects p ON p.id = s.project_id WHERE p.owner_id = ?", user.id),
    joined_projects: await all(db, "SELECT project_id, created_at FROM project_members WHERE user_id = ?", user.id),
    comments: await all(db, "SELECT project_id, body, created_at FROM comments WHERE user_id = ?", user.id),
    subscription: (await first(db, "SELECT status, period_end FROM subscriptions WHERE user_id = ?", user.id)) ?? null,
    passes: await all(db, "SELECT until, created_at FROM passes WHERE user_id = ?", user.id),
    gift: (await first(db, "SELECT pack, until FROM gifts WHERE user_id = ?", user.id)) ?? null,
    ai_usage: await all(db, "SELECT month, count FROM ai_usage WHERE user_id = ?", user.id),
  };
}
