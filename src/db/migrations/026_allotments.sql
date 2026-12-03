-- Held places: a provider keeps some places at each time of an offer for one agency, over a range of dates.
-- Nobody else can take them; whatever the agency has not used goes back on sale `release_days` before the visit.
CREATE TABLE allotments (
  id           TEXT PRIMARY KEY,
  listing_id   TEXT NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  reseller_id  TEXT NOT NULL REFERENCES resellers(id) ON DELETE CASCADE,
  date_from    DATE NOT NULL,
  date_to      DATE NOT NULL,
  places       INT NOT NULL CHECK (places BETWEEN 1 AND 100),
  release_days INT NOT NULL CHECK (release_days BETWEEN 0 AND 60),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  ended_at     TIMESTAMPTZ,
  CHECK (date_to >= date_from AND date_to <= date_from + 366)
);
CREATE INDEX allotments_live ON allotments (listing_id, date_to) WHERE ended_at IS NULL;
CREATE INDEX allotments_reseller ON allotments (reseller_id) WHERE ended_at IS NULL;
