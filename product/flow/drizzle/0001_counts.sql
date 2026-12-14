CREATE TABLE demo_registrations(
  id_hash TEXT PRIMARY KEY NOT NULL CHECK(length(id_hash)=64)
) WITHOUT ROWID;
--> statement-breakpoint
CREATE TABLE demo_completions(
  id_hash TEXT PRIMARY KEY NOT NULL REFERENCES demo_registrations(id_hash)
) WITHOUT ROWID;
