-- Ajoute la catégorie de provenance fermée (direct/google/x/...) sans URL ni identifiant.
CREATE TABLE daily_events_v2 (
  day TEXT NOT NULL, type TEXT NOT NULL, page TEXT NOT NULL DEFAULT '', lang TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT '', engine TEXT NOT NULL DEFAULT '', model TEXT NOT NULL DEFAULT '',
  tool TEXT NOT NULL DEFAULT '', format TEXT NOT NULL DEFAULT '', time_bucket TEXT NOT NULL DEFAULT '',
  size_bucket TEXT NOT NULL DEFAULT '', count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, type, page, lang, source, engine, model, tool, format, time_bucket, size_bucket)
) WITHOUT ROWID;
INSERT INTO daily_events_v2 (day,type,page,lang,source,engine,model,tool,format,time_bucket,size_bucket,count)
SELECT day,type,page,lang,'',engine,model,tool,format,time_bucket,size_bucket,count FROM daily_events;
DROP TABLE daily_events;
ALTER TABLE daily_events_v2 RENAME TO daily_events;
CREATE INDEX IF NOT EXISTS daily_events_type_day ON daily_events (type, day);
