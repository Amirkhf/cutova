-- Projets en ligne, partage, abonnement et suivi de la réécriture par IA.
-- Le contenu des projets est dans R2 (liaison FILES) ; D1 ne garde que ce qu'il faut pour trouver et protéger.

CREATE TABLE projects (
  id           TEXT    PRIMARY KEY,
  owner_id     TEXT    NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind         TEXT    NOT NULL,             -- design, cv, letter, invoice, doc, video
  title        TEXT    NOT NULL DEFAULT '',
  version      INTEGER NOT NULL DEFAULT 1,
  blob         TEXT    NOT NULL,             -- clé R2 de la version en cours
  size         INTEGER NOT NULL,             -- octets, versions gardées comprises
  created_at   INTEGER NOT NULL,
  updated_at   INTEGER NOT NULL,
  updated_by   TEXT    NOT NULL DEFAULT '',
  editor_id    TEXT,                         -- personne en train de modifier
  editor_until INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX idx_projects_owner ON projects(owner_id, updated_at);

CREATE TABLE project_versions (
  project_id TEXT    NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  version    INTEGER NOT NULL,
  blob       TEXT    NOT NULL,
  size       INTEGER NOT NULL,
  user_id    TEXT    NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (project_id, version)
);

CREATE TABLE shares (
  id         TEXT    PRIMARY KEY,
  project_id TEXT    NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  token_hash TEXT    NOT NULL UNIQUE,        -- SHA-256 du lien ; le lien lui-même n'est jamais gardé
  role       TEXT    NOT NULL CHECK (role IN ('view', 'edit')),
  email      TEXT,                           -- lien réservé à cette adresse
  created_at INTEGER NOT NULL,
  expires_at INTEGER
);
CREATE INDEX idx_shares_project ON shares(project_id);

CREATE TABLE project_members (
  project_id TEXT    NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  user_id    TEXT    NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  share_id   TEXT    NOT NULL REFERENCES shares(id) ON DELETE CASCADE, -- retirer le lien retire l'accès
  created_at INTEGER NOT NULL,
  PRIMARY KEY (project_id, user_id, share_id)
);
CREATE INDEX idx_members_user ON project_members(user_id);

CREATE TABLE comments (
  id         TEXT    PRIMARY KEY,
  project_id TEXT    NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  user_id    TEXT    NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body       TEXT    NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_comments_project ON comments(project_id, created_at);

CREATE TABLE subscriptions (
  user_id         TEXT    PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  customer_id     TEXT    NOT NULL,
  subscription_id TEXT    NOT NULL UNIQUE,
  status          TEXT    NOT NULL,          -- état rendu par Stripe
  period_end      INTEGER NOT NULL,          -- Unix ms
  updated_at      INTEGER NOT NULL
);

CREATE TABLE ai_usage (
  user_id TEXT    NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  month   TEXT    NOT NULL,                  -- AAAA-MM
  count   INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, month)
);
