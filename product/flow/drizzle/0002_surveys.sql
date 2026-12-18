CREATE TABLE demo_surveys(
 id_hash TEXT PRIMARY KEY NOT NULL REFERENCES demo_completions(id_hash),
 enjoyment INTEGER NOT NULL CHECK(enjoyment BETWEEN 1 AND 10),
 community INTEGER NOT NULL CHECK(community BETWEEN 1 AND 10)
) WITHOUT ROWID;
