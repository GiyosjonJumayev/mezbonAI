-- A visit to a provider's home: what they agreed to, in their own signature, and the offer made from it.
CREATE TABLE visits (
  id            TEXT PRIMARY KEY,               -- made on the phone, so that sending twice makes one provider
  host_id       TEXT REFERENCES hosts(id) ON DELETE CASCADE,
  listing_id    TEXT REFERENCES listings(id) ON DELETE SET NULL,
  signed_name   TEXT NOT NULL,
  consent       TEXT NOT NULL,
  consent_hash  TEXT NOT NULL,
  photos_ok     BOOLEAN NOT NULL,
  signature     BYTEA,
  signed_at     TIMESTAMPTZ NOT NULL,
  photos        JSONB NOT NULL DEFAULT '{}',    -- number of the photo on the phone -> stored file
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  published_at  TIMESTAMPTZ,
  withdrawn_at  TIMESTAMPTZ
);
CREATE INDEX visits_time ON visits(created_at DESC);
-- What the pilot aims for. Kept here and not in the code: the goals are the team's own.
CREATE TABLE pilot_goals (
  key           TEXT PRIMARY KEY CHECK (key IN ('offers','visits','agencies','hotels','trained')),
  goal          INTEGER NOT NULL CHECK (goal BETWEEN 1 AND 100000),
  due           DATE NOT NULL
);
