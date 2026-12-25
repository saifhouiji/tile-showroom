CREATE TABLE tiles (
  id TEXT PRIMARY KEY,
  ref TEXT NOT NULL UNIQUE COLLATE NOCASE,
  data TEXT NOT NULL,
  image BLOB NOT NULL,
  image_type TEXT NOT NULL,
  image_version INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE login_failures (who TEXT NOT NULL, at INTEGER NOT NULL);
CREATE INDEX login_failures_at ON login_failures (at);
