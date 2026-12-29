CREATE TABLE IF NOT EXISTS packs (user_id TEXT NOT NULL, id TEXT NOT NULL, body TEXT NOT NULL, PRIMARY KEY (user_id, id));
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS attempts (user_id TEXT NOT NULL, id TEXT NOT NULL, body TEXT NOT NULL, PRIMARY KEY (user_id, id));
