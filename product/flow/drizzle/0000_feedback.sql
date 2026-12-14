CREATE TABLE feedback(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_utc TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  screen TEXT NOT NULL CHECK(length(screen) BETWEEN 1 AND 60),
  lang TEXT NOT NULL CHECK(lang IN ('en','ar')),
  message TEXT NOT NULL CHECK(length(message) BETWEEN 1 AND 600)
);
--> statement-breakpoint
CREATE TABLE feedback_limits(
  bucket TEXT PRIMARY KEY, hits INTEGER NOT NULL, expires INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX feedback_expiry ON feedback_limits(expires);
