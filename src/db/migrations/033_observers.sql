-- Read-only links for public bodies (the Tourism Committee, a regional tourism department): the regional report
-- without an admin login. Only the hash of the secret is kept. A link can be limited to one region, expires, can be
-- withdrawn, and counts how often it was opened.
CREATE TABLE observer_links (
  id           TEXT PRIMARY KEY,
  token_hash   BYTEA NOT NULL UNIQUE,
  label        TEXT NOT NULL CHECK (char_length(label) BETWEEN 1 AND 80),
  region       TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at   TIMESTAMPTZ NOT NULL,
  revoked_at   TIMESTAMPTZ,
  views        INT NOT NULL DEFAULT 0,
  last_seen_at TIMESTAMPTZ
);
