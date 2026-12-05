-- A private link that shows one investor the live numbers, without an admin login.
-- Only the hash of the link's secret is kept. A link expires, can be withdrawn, and counts how often it was opened.
CREATE TABLE investor_links (
  id           TEXT PRIMARY KEY,
  token_hash   BYTEA NOT NULL UNIQUE,
  label        TEXT NOT NULL CHECK (char_length(label) BETWEEN 1 AND 80),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at   TIMESTAMPTZ NOT NULL,
  revoked_at   TIMESTAMPTZ,
  views        INT NOT NULL DEFAULT 0,
  last_seen_at TIMESTAMPTZ
);
