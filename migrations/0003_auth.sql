-- Phase 1 : authentification sans mot de passe (magic link + Google OAuth).
-- Toutes les données personnelles sont traitées conformément au RGPD.
-- users.deleted_at = soft delete 30 jours avant purge physique.

CREATE TABLE users (
  id         TEXT    PRIMARY KEY,          -- UUID v4
  email      TEXT    NOT NULL UNIQUE,      -- adresse e-mail, lowercase normalisée
  name       TEXT    NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,             -- Unix ms
  updated_at INTEGER NOT NULL,
  deleted_at INTEGER                       -- NULL = actif ; soft delete RGPD
);

CREATE TABLE sessions (
  id           TEXT    PRIMARY KEY,                                     -- UUID v4
  user_id      TEXT    NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash   TEXT    NOT NULL UNIQUE,  -- SHA-256 hex du token brut (cookie __session)
  created_at   INTEGER NOT NULL,
  expires_at   INTEGER NOT NULL,         -- +30 jours
  last_seen_at INTEGER NOT NULL,
  ip           TEXT    NOT NULL DEFAULT '',
  user_agent   TEXT    NOT NULL DEFAULT ''
);

CREATE TABLE magic_tokens (
  id         TEXT    PRIMARY KEY,          -- UUID v4
  email      TEXT    NOT NULL,
  token_hash TEXT    NOT NULL UNIQUE,      -- SHA-256 hex du token brut (URL /api/auth/verify)
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,             -- +15 minutes
  used_at    INTEGER                       -- NULL = pas encore utilisé (single-use)
);

CREATE INDEX idx_sessions_token  ON sessions(token_hash);
CREATE INDEX idx_sessions_user   ON sessions(user_id);
CREATE INDEX idx_magic_email     ON magic_tokens(email, created_at);
