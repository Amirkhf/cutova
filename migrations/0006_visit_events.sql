-- Visites réelles seulement (nos essais et les robots sont écartés avant l'écriture, voir edge/robots.ts).
-- Table neuve : daily_events mélangeait nos essais aux visiteurs. Elle est gardée telle quelle, plus rien n'y est écrit.
-- Toujours des totaux : une ligne = un jour (heure de Paris) × une combinaison de dimensions, jamais une ligne par visiteur.
CREATE TABLE IF NOT EXISTS visit_events (
  day TEXT NOT NULL, type TEXT NOT NULL, page TEXT NOT NULL DEFAULT '',
  from_page TEXT NOT NULL DEFAULT '', -- page du site ouverte juste avant (page_view)
  lang TEXT NOT NULL DEFAULT '', source TEXT NOT NULL DEFAULT '', engine TEXT NOT NULL DEFAULT '', model TEXT NOT NULL DEFAULT '',
  tool TEXT NOT NULL DEFAULT '', format TEXT NOT NULL DEFAULT '', time_bucket TEXT NOT NULL DEFAULT '', size_bucket TEXT NOT NULL DEFAULT '',
  seconds INTEGER NOT NULL DEFAULT 0, -- temps passé, additionné (page_time)
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, type, page, from_page, lang, source, engine, model, tool, format, time_bucket, size_bucket)
) WITHOUT ROWID;
