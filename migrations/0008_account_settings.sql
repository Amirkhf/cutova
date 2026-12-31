-- Réglages du compte. La migration 0007 (0007_passes.sql) appartient au Pass Cutova, déjà appliquée en base.
ALTER TABLE users ADD COLUMN prefs TEXT NOT NULL DEFAULT '{}';        -- choix de la personne, en JSON (edge/prefs.ts)
ALTER TABLE users ADD COLUMN photo TEXT NOT NULL DEFAULT '';          -- clé R2 de la photo de profil, vide sans photo
ALTER TABLE users ADD COLUMN google_off INTEGER NOT NULL DEFAULT 0;   -- 1 : la personne a dissocié Google, la même adresse ne suffit plus

CREATE TABLE linked_accounts (
  provider   TEXT    NOT NULL,             -- google
  subject    TEXT    NOT NULL,             -- identifiant donné par le service, stable même si l'adresse change
  user_id    TEXT    NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  email      TEXT    NOT NULL,             -- adresse du compte relié, pour la montrer
  created_at INTEGER NOT NULL,
  PRIMARY KEY (provider, subject)
);
CREATE INDEX idx_linked_user ON linked_accounts(user_id);

-- Nouvelle adresse e-mail en attente de confirmation. Le mot de passe est mêlé à l'adresse : sa nouvelle empreinte attend avec elle.
CREATE TABLE email_changes (
  user_id       TEXT    PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  email         TEXT    NOT NULL,
  password_salt TEXT    NOT NULL,
  password_hash TEXT    NOT NULL,
  token_hash    TEXT    NOT NULL UNIQUE,
  created_at    INTEGER NOT NULL,
  expires_at    INTEGER NOT NULL
);
