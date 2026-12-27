-- Connexion par mot de passe. Le mot de passe n'arrive jamais ici : le navigateur en tire une clé (PBKDF2, 600 000 tours),
-- et nous gardons l'empreinte salée de cette clé. `verified_at` : adresse prouvée par un lien reçu ou par Google.
ALTER TABLE users ADD COLUMN password_salt TEXT;
ALTER TABLE users ADD COLUMN password_hash TEXT;
ALTER TABLE users ADD COLUMN recovery_hash TEXT;
ALTER TABLE users ADD COLUMN verified_at INTEGER;

-- Essais ratés, gardés 15 minutes, pour ralentir quelqu'un qui devine des mots de passe.
CREATE TABLE login_failures (
  email TEXT    NOT NULL,
  at    INTEGER NOT NULL
);
CREATE INDEX idx_login_failures ON login_failures(email, at);
