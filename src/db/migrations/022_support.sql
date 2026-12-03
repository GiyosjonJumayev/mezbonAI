-- Questions to the platform's own support team, from the help centre.
CREATE TABLE support_requests (
  id              TEXT PRIMARY KEY,
  name            TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
  email           TEXT NOT NULL,
  lang            TEXT NOT NULL,
  topic           TEXT NOT NULL CHECK (topic IN ('booking','payment','host','safety','other')),
  booking         TEXT,                                -- a booking link the visitor pasted, if any
  text            TEXT NOT NULL CHECK (char_length(text) BETWEEN 5 AND 2000),
  status          TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','done')),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  done_at         TIMESTAMPTZ
);
CREATE INDEX support_requests_open ON support_requests(created_at DESC) WHERE status = 'open';
