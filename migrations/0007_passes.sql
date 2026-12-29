-- Pass Cutova : un paiement unique ouvre tout pendant une durée. Plusieurs Pass s'ajoutent.
CREATE TABLE passes (
  session_id     TEXT    PRIMARY KEY,        -- paiement Stripe : un même message reçu deux fois ne compte qu'une fois
  user_id        TEXT    NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  payment_intent TEXT    NOT NULL DEFAULT '',
  until          INTEGER NOT NULL,           -- Unix ms
  created_at     INTEGER NOT NULL
);
CREATE INDEX idx_passes_user ON passes(user_id, until);

-- Premier pack offert : un seul par compte, ouvert 24 heures.
CREATE TABLE gifts (
  user_id TEXT    PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  pack    TEXT    NOT NULL,
  until   INTEGER NOT NULL
);
