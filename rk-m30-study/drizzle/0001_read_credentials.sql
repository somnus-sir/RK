CREATE TABLE IF NOT EXISTS read_credentials (
  user_id TEXT PRIMARY KEY NOT NULL,
  token_hash TEXT UNIQUE NOT NULL,
  expires_at INTEGER NOT NULL
);
