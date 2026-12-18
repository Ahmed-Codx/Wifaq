ALTER TABLE pilot_members ADD COLUMN final_seen INTEGER NOT NULL DEFAULT 0 CHECK(final_seen IN (0,1));
