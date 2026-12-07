-- D1 database "stylistscenter-testers", bound to the Worker as DB.
CREATE TABLE IF NOT EXISTS testers (
  email      TEXT PRIMARY KEY,           -- lower-cased, trimmed
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  ip_hash    TEXT NOT NULL               -- SHA-256 of the client IP + salt, only for rate limiting
);
CREATE INDEX IF NOT EXISTS testers_ip_created ON testers (ip_hash, created_at);
