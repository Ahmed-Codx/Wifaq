CREATE TABLE pilot_advisers (
  id TEXT PRIMARY KEY,
  owner TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  user_id TEXT UNIQUE,
  created INTEGER NOT NULL
);
ALTER TABLE pilot_cases ADD COLUMN adviser_id TEXT REFERENCES pilot_advisers(id);
ALTER TABLE pilot_cases ADD COLUMN assignment INTEGER NOT NULL DEFAULT 0;
ALTER TABLE pilot_cases ADD COLUMN reviewed INTEGER NOT NULL DEFAULT 0;
CREATE INDEX pilot_assignment ON pilot_cases(owner, adviser_id);
CREATE TABLE pilot_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  case_id TEXT NOT NULL REFERENCES pilot_cases(id) ON DELETE CASCADE,
  assignment INTEGER NOT NULL,
  kind TEXT NOT NULL,
  created INTEGER NOT NULL,
  actor TEXT,
  seen INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX pilot_inbox ON pilot_events(case_id, assignment, id);
CREATE INDEX pilot_history ON pilot_events(case_id, kind, created);
