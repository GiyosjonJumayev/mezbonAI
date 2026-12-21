-- An agency's offer to its own client: our experiences at the agency's price, together with services of its own.
CREATE TABLE quotes (
  id            TEXT PRIMARY KEY,
  token         TEXT NOT NULL UNIQUE,
  reseller_id   TEXT NOT NULL REFERENCES resellers(id) ON DELETE CASCADE,
  client        TEXT NOT NULL,
  title         TEXT NOT NULL,
  lang          TEXT NOT NULL,
  guests        INTEGER NOT NULL CHECK (guests BETWEEN 1 AND 100),
  margin_pct    INTEGER NOT NULL CHECK (margin_pct BETWEEN 0 AND 100),
  note          TEXT,
  valid_until   DATE NOT NULL,
  items         JSONB NOT NULL,
  net_uzs       BIGINT NOT NULL CHECK (net_uzs >= 0),
  total_uzs     BIGINT NOT NULL CHECK (total_uzs >= 0),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  opened_at     TIMESTAMPTZ,
  accepted_at   TIMESTAMPTZ,
  accepted_name TEXT,
  withdrawn_at  TIMESTAMPTZ
);
CREATE INDEX quotes_reseller ON quotes(reseller_id, created_at DESC);
