-- Rackwell now owns the catalogue and sends it here. The tables of the old owner page (tiles, settings) are left as they are, unused.
DROP TABLE login_failures;
CREATE TABLE articles (id TEXT PRIMARY KEY, place INTEGER NOT NULL, data TEXT NOT NULL, image TEXT NOT NULL);
-- Named by the SHA-256 of their content, so a picture is sent once and can be cached for ever.
CREATE TABLE images (hash TEXT PRIMARY KEY, bytes BLOB NOT NULL, at INTEGER NOT NULL);
CREATE TABLE state (key TEXT PRIMARY KEY, value TEXT NOT NULL);
-- What customers show to the seller. No name and no phone number. `secret` lets the same phone change its own project.
CREATE TABLE projects (code TEXT PRIMARY KEY, secret TEXT NOT NULL, data TEXT NOT NULL, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
CREATE INDEX projects_updated ON projects (updated_at);
CREATE TABLE project_writes (who TEXT NOT NULL, at INTEGER NOT NULL);
CREATE INDEX project_writes_at ON project_writes (at);
